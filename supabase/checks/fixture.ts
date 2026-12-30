import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";
import { createServer } from "vite";

// Never follow links outside the disposable Supabase instance.
export async function mailLink(email: string, type: "signup" | "recovery") {
  const inbox = "http://127.0.0.1:54324/api/v1/";
  for (let i = 0; i < 30; i++) {
    const result = await (await fetch(inbox + "messages")).json();
    for (const mail of result.messages ?? []) {
      if (!mail.To?.some((r: any) => r.Address === email)) continue;
      const message = await (await fetch(inbox + "message/" + mail.ID)).json();
      const link = message.HTML.match(
        /href="([^"]*\/auth\/v1\/verify[^"]*)"/,
      )?.[1]?.replaceAll("&amp;", "&");
      if (!link) continue;
      const parsed = new URL(link);
      assert.equal(parsed.origin, "http://127.0.0.1:54321");
      assert.equal(parsed.pathname, "/auth/v1/verify");
      if (parsed.searchParams.get("type") === type) return parsed.href;
    }
    await delay(200);
  }
  throw Error("Missing " + type + " link in the disposable inbox");
}

// Only a fresh, local Supabase project can be populated by this fixture.
export async function fixture() {
  const local = JSON.parse(
    execFileSync("supabase", ["status", "-o", "json"], { encoding: "utf8" }),
  );
  const url = "http://127.0.0.1:54321";
  assert.equal(local.API_URL, url);
  const key = local.PUBLISHABLE_KEY;
  assert.ok(
    key?.startsWith("sb_publishable_"),
    "Expected a local publishable key",
  );
  const db = postgres({
    host: "127.0.0.1",
    port: 54322,
    database: "postgres",
    username: "postgres",
    password: "postgres",
    max: 3,
  });

  try {
    const [empty] =
      await db`select count(*)::int as count from aangan.households`;
    assert.equal(empty.count, 0, "Use a fresh disposable Supabase stack");
    const password = crypto.randomUUID() + "Aa1!";
    for (const name of ["anaya", "ma", "kabir", "mira", "appa", "riya"]) {
      const setup = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await setup.auth.signUp({
        email: name + "@aangan.test",
        password,
      });
      assert.ifError(error);
      assert.equal(data.session, null);
      const link = await mailLink(name + "@aangan.test", "signup");
      const verified = await fetch(link, { redirect: "manual" });
      assert.ok([302, 303].includes(verified.status));
    }
    await db.unsafe(
      await readFile(new URL("../seed.sql", import.meta.url), "utf8"),
    );

    const vite = await createServer({
      server: { host: "127.0.0.1", port: 5173, strictPort: true },
      define: {
        "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(url),
        "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(key),
      },
    });

    return { db, vite, url, key, password };
  } catch (error) {
    await db.end({ timeout: 2 });
    throw error;
  }
}

if (import.meta.main) {
  const { db, vite, password } = await fixture();
  await db.end();
  await vite.listen();
  console.log("Open http://127.0.0.1:5173/handoffs in separate tabs.");
  console.log(
    "Use anaya@aangan.test, ma@aangan.test, kabir@aangan.test or mira@aangan.test.",
  );
  console.log("Keep the local test password private.", password);
}
