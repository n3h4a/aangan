import postgres from "npm:postgres@3.4.7";
import { SignJWT, generateKeyPair, exportJWK, importJWK } from "npm:jose@6.1.0";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, {
  max: 1, prepare: false, idle_timeout: 10, connect_timeout: 8,
});
const provider = /^https:\/\/(fcm\.googleapis\.com\/(fcm\/send|wp)\/|updates\.push\.services\.mozilla\.com\/wpush\/v[12]\/|([a-z0-9-]+\.)?push\.apple\.com\/|[a-z0-9.-]+\.notify\.windows\.com\/)[A-Za-z0-9_:/=-]+$/;
const encode = (data: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(data))).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");

// Only a short-lived database-issued ticket can start a batch. Neither the
// caller nor the network request selects a recipient or supplies any copy.
Deno.serve(async (request) => {
  const ticket = request.headers.get("x-aangan-ticket") || "";
  if (request.method !== "POST" || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(ticket))
    return new Response(null, { status: 403 });
  try {
    const [job] = await sql`update aangan.push_config set ticket=null, valid_until=null
      where singleton and ticket=${ticket}::uuid and valid_until>now() returning secret_id`;
    if (!job) return new Response(null, { status: 403 });
    if (!job.secret_id) {
      const keys = await generateKeyPair("ES256", { extractable: true });
      const publicKey = encode(await crypto.subtle.exportKey("raw", keys.publicKey));
      const secret = JSON.stringify(await exportJWK(keys.privateKey));
      await sql`update aangan.push_config set application_key=${publicKey},
          secret_id=vault.create_secret(${secret}::text,'aangan_push_signer')
          where singleton and secret_id is null`;
    }
    const [signer] = await sql`select application_key, decrypted_secret from aangan.push_config c
      join vault.decrypted_secrets v on v.id=c.secret_id where c.singleton`;
    const privateKey = await importJWK(JSON.parse(signer.decrypted_secret), "ES256");
    // A retry lease prevents a slow worker from sending the same batch twice.
    const devices = await sql`update aangan.devices d set alert_after=now()+interval '3 minutes'
      from aangan.due_devices(now()) q where q.device=d.id and d.alert_after<=now()
      returning d.id, d.endpoint, now()::text as watermark`;
    const auth = new Map<string, Promise<string>>();
    await Promise.all(devices.map(async (d) => {
      try {
        if (!provider.test(d.endpoint)) return;
        const origin = new URL(d.endpoint).origin;
        if (!auth.has(origin)) auth.set(origin, new SignJWT({})
          .setProtectedHeader({ alg: "ES256", typ: "JWT" })
          .setAudience(origin).setSubject("https://github.com/n3h4a/aangan")
          .setExpirationTime("1h").sign(privateKey));
        const token = await auth.get(origin);
        // An empty push carries no household data. The worker supplies the text.
        const result = await fetch(d.endpoint, {
          method: "POST", redirect: "error", signal: AbortSignal.timeout(6000),
          body: new Uint8Array(0),
          headers: { Authorization: "vapid t=" + token + ", k=" + signer.application_key,
            TTL: "60", Urgency: "normal" },
        });
        await result.body?.cancel();
        if (result.ok)
          await sql`update aangan.devices set sent_until=${d.watermark}::timestamptz where id=${d.id}`;
        else if ([404,410].includes(result.status))
          await sql`delete from aangan.devices where id=${d.id}`;
        else if (result.status===429)
          await sql`update aangan.devices set alert_after=now()+interval '1 hour' where id=${d.id}`;
        if (!result.ok) console.warn("push provider status", result.status);
      } catch { console.warn("push deferred"); }
    }));
    await sql`update aangan.push_config set last_run=now() where singleton`;
    return new Response(null, { status: 204 });
  } catch {
    console.error("alert batch unavailable");
    return new Response(null, { status: 503 });
  }
});
