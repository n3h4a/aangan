import { test } from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/[[path]].ts";

test("invalid preview bindings fail closed without logging user content", async (t) => {
  const logs = t.mock.method(console, "error", () => {});
  const request = new Request("https://preview.pages.dev/api/v1/session", {
    method: "POST",
    body: JSON.stringify({ email: "fiction@example.test", password: "fixture" }),
  });
  const config = {
    PREVIEW_SUPABASE_URL: "https://example.supabase.co",
    PREVIEW_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
  };
  for (const env of [
    {},
    { ...config, PREVIEW_SUPABASE_URL: "https://example.supabase.co.invalid" },
    { ...config, PREVIEW_SUPABASE_PUBLISHABLE_KEY: "sb_secret_fixture" },
  ]) {
    const res = await onRequest({ request, env });
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { error: "preview_unavailable" });
    assert.equal(res.headers.get("cache-control"), "no-store");
  }
  assert.deepEqual(logs.mock.calls.map((entry) => entry.arguments),
    Array(3).fill(["preview_unconfigured"]));
});
