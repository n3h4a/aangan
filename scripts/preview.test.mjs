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

const env = {
  PREVIEW_SUPABASE_URL: "https://example.supabase.co",
  PREVIEW_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
};
const origin = "https://preview.pages.dev";
function send(action, body = {}, headers = {}) {
  return onRequest({
    env,
    request: new Request(origin + "/api/v1/account/" + action, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    }),
  });
}

test("account endpoints reject bad origins and invalid input before delivery", async () => {
  assert.equal((await send("signup", {}, { Origin: "https://other.example" })).status, 403);
  assert.equal((await send("signup", { email: "fiction@example.test", password: "123" })).status, 400);
  assert.equal((await send("phone", { phone: "not a phone" })).status, 400);
  assert.equal((await send("exchange", { code: "ignored" })).status, 400);
  assert.equal((await send("renew", {})).status, 401);
  assert.equal((await send("others")).status, 401);
});

test("browser receives a scoped cookie and a handle, never a refresh token in JSON", async (t) => {
  const token = crypto.randomUUID();
  let count = 0;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (count++) {
      assert.match(url, /grant_type=refresh_token/);
      assert.equal(JSON.parse(init.body).refresh_token, token);
    }
    return Response.json({ user: { id: "founder" }, access_token: "access", refresh_token: token, expires_in: 3600 });
  });
  const res = await send("login", { email:"fiction@example.test",password:"fixture" });
  const cookie = res.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=Lax/);
  assert.equal(res.headers.get("cache-control"), "no-store");
  const body = await res.json();
  assert.ok(!JSON.stringify(body).includes(token));
  const renew = await send("renew", { handle:body.handle }, { cookie: cookie.split(";")[0] });
  assert.equal((await renew.json()).user, "founder");
  assert.equal(count, 2);
});

test("recovery uses the original browser and a fixed same-site return", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const path = new URL(url);
    const data = JSON.parse(init.body);
    if (path.pathname.endsWith("/recover")) {
      assert.equal(path.searchParams.get("redirect_to"), origin + "/join/");
      assert.equal(data.code_challenge_method, "s256");
      assert.ok(data.code_challenge);
      return Response.json({});
    }
    assert.equal(data.auth_code, "test-return");
    assert.ok(data.code_verifier);
    return Response.json({ user: { id:"founder" }, access_token:"access", refresh_token:"fixture", expires_in:3600 });
  });
  const start = await send("recover", { email:"fiction@example.test", redirect_to:"https://elsewhere.example" });
  const cookie = start.headers.get("set-cookie").split(";")[0];
  const next = await send("exchange", { code:"test-return" }, { cookie });
  assert.equal((await next.json()).reset, true);
});

test("provider choices reflect settings and external URLs are fixed", async t => {
  t.mock.method(globalThis, "fetch", async () => Response.json({disable_signup:true,external:{google:true,phone:false}}));
  const options = await (await send("options")).json();
  assert.deepEqual(options, {signup:false,google:true,phone:false,confirm:true});
  const google = new URL((await (await send("google")).json()).redirect);
  assert.equal(google.origin, env.PREVIEW_SUPABASE_URL);
  assert.equal(google.searchParams.get("redirect_to"), origin + "/join/");
  assert.equal(google.searchParams.get("provider"), "google");
});
