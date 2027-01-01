// Check public service behaviour only. Never use a real account or log a body.
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";

const origin = "https://aangan-d38.pages.dev";
async function check(path, status, validate, options = {}) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const started = Date.now();
    try {
      const r = await fetch(origin + path, {
        ...options,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      });
      assert.equal(r.status, status);
      await validate(r);
      if (!r.bodyUsed) await r.body?.cancel();
      console.log(path, status, Date.now() - started, "ms");
      return;
    } catch {
      if (attempt === 3) throw Error("Service check failed for " + path);
      await wait(2500 * attempt);
    }
  }
}
const privateResponse = r => assert.match(r.headers.get("cache-control") || "", /no-store/);
await check("/join/", 200, privateResponse);
await check("/app/", 200, r => {
  assert.match(r.headers.get("content-security-policy") || "", /frame-ancestors 'none'/);
});
await check("/api/v1/health", 200, async r => assert.equal((await r.json()).mode, "supabase"));
await check("/api/v1/households", 401, privateResponse);
await check("/api/v1/account/options", 200, async r => {
  privateResponse(r);
  const options = await r.json();
  assert.equal(options.confirm, true);
}, { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: "{}" });
