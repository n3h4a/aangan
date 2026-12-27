import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApi } from "./index.ts";
import { localServer } from "./server.ts";

import { testAccounts } from "./identity.ts";
const root = "http://localhost/api/v1/";
async function setup() {
  let time = Date.parse("2026-12-27T04:30Z");
  const accounts = testAccounts();
  const handle = createApi(accounts, () => time);
  const headers: Record<string, string> = {};
  async function signIn(user: string) {
    const res = await handle(
      new Request(root + "session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: accounts.get(user) }),
      }),
    );
    assert.equal(res.status, 201);
    return "Bearer " + (await res.json()).token;
  }
  function auth(user: string) {
    return {
      authorization: headers[user] ?? "",
      "content-type": "application/json",
    };
  }
  async function send(
    user: string,
    path: string,
    status: number,
    body?: unknown,
    method = body === undefined ? "GET" : "POST",
  ) {
    if (user && !Object.hasOwn(headers, user))
      headers[user] = await signIn(user);
    // These sequential cases exercise domain rules on a fresh copy. Race
    // tests send their own stale versions over the real HTTP adapter.
    const requestHeaders = new Headers(auth(user));
    if (method !== "GET") {
      requestHeaders.set("Idempotency-Key", crypto.randomUUID());
      const match = path.match(/^households\/[^/]+\/tasks\/[^/]+/);
      if (match) {
        const snapshot = await handle(
          new Request(root + match[0], { headers: auth(user) }),
        );
        const tag = snapshot.headers.get("etag");
        if (tag) requestHeaders.set("If-Match", tag);
      }
    }
    const res = await handle(
      new Request(root + path, {
        method,
        headers: requestHeaders,
        body: JSON.stringify(body),
      }),
    );
    const data = await res.json();
    assert.equal(res.headers.get("cache-control"), "no-store");
    assert.equal(
      res.status,
      status,
      method + " " + path + " returned " + JSON.stringify(data),
    );
    return data;
  }
  const created = await send("anaya", "households", 201, { name: "Home" });
  const home = "households/" + created.id;
  async function invite(recipient: string, role = "helper") {
    const invitation = await send("anaya", home + "/invitations", 201, {
      recipient,
      role,
    });
    return "invitations/" + invitation.id + "/accept";
  }
  async function join(id: string, role = "helper") {
    await send(id, await invite(id, role), 200, { consent: true });
  }
  const tasks = home + "/tasks";
  return {
    home,
    tasks,
    send,
    invite,
    join,
    handle,
    auth,
    signIn,
    accounts,
    renew: async (user: string) => {
      headers[user] = await signIn(user);
    },
    advance: (ms: number) => {
      time += ms;
    },
  };
}

test("the local adapter serves JSON over HTTP, refuses foreign origins and shares state between requests", async (t) => {
  const accounts = testAccounts();
  const server = localServer(accounts).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const url = "http://127.0.0.1:" + address.port + "/api/v1/";
  assert.equal((await fetch(url + "health")).status, 200);
  assert.equal((await fetch(url + "households")).status, 401);
  assert.equal(
    (
      await fetch(url + "households", {
        headers: { origin: "https://example.org" },
      })
    ).status,
    403,
  );
  const legacy = await fetch(url + "households", {
    headers: { "x-demo-user": "neha" },
  });
  assert.equal(legacy.status, 400);
  const auth = await fetch(url + "session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code: accounts.get("neha") }),
  });
  const headers = {
    authorization: "Bearer " + (await auth.json()).token,
    "content-type": "application/json",
  };
  const response = await fetch(url + "households", {
    method: "POST",
    headers,
    body: JSON.stringify({ name: "आँगन" }),
  });
  assert.equal(response.status, 201);
  const { id } = await response.json();
  assert.deepEqual(
    await (await fetch(url + "households", { headers })).json(),
    [{ id, name: "आँगन" }],
  );
});

test("membership is scoped to one household and cannot be provided in the JSON body", async () => {
  const { home, send, join } = await setup();
  await send("", home, 401);
  await send("kabir", home, 404);
  await send("kabir", "households", 201, { name: "Other home" });
  await send("kabir", home + "/tasks", 404, { title: "Tea", time: "13:00" });
  await join("kabir");
  await send("kabir", home + "/invitations", 403, {
    recipient: "riya",
    role: "helper",
  });
  await send("kabir", home + "/tasks", 400, {
    actor: "anaya",
    title: "Tea",
    time: "13:00",
  });
  assert.equal((await send("anaya", "households", 200)).length, 1);
  assert.equal((await send("kabir", "households", 200)).length, 2);
  assert.deepEqual(await send("riya", "households", 200), []);
});

test("invites are single use, addressed, replaceable and expire after one day", async () => {
  const { invite, send, advance } = await setup();
  const old = await invite("ma");
  const fresh = await invite("ma", "parent");
  await send("ma", old, 404, {});
  await send("riya", fresh, 404, {});
  assert.equal(
    (await send("ma", fresh, 200, { consent: true })).members.ma,
    "parent",
  );
  await send("ma", fresh, 404, {});
  const expired = await invite("kabir");
  advance(86400000);
  await send("kabir", expired, 410, {});
});

test("one owner until acceptance, completion closes the offer, late decisions fail", async () => {
  const { tasks, send, join } = await setup();
  await join("kabir");
  await join("riya");
  const task = await send("anaya", tasks, 201, {
    title: "Book cab",
    time: "14:30",
  });
  const path = tasks + "/" + task.id;
  await send("anaya", path + "/actions", 200, { action: "claim" });
  await send("kabir", path + "/actions", 409, { action: "claim" });
  const transfers = path + "/transfers";
  const pending = await send("anaya", transfers, 201, { to: "kabir" });
  assert.equal(pending.owner, "anaya");
  const decide = transfers + "/" + pending.transferId;
  await send("riya", decide, 403, { action: "accept" });
  await send("kabir", path + "/actions", 403, { action: "complete" });
  assert.equal(
    (await send("kabir", decide, 200, { action: "accept" })).owner,
    "kabir",
  );
  await send("anaya", path + "/actions", 403, { action: "complete" });
  const another = await send("kabir", transfers, 201, { to: "riya" });
  const done = await send("kabir", path + "/actions", 200, {
    action: "complete",
  });
  assert.equal(done.done, true);
  assert.equal(done.offer, undefined);
  await send("riya", transfers + "/" + another.transferId, 409, {
    action: "accept",
  });
  assert.equal(
    (await send("kabir", path + "/actions", 200, { action: "reopen" })).done,
    false,
  );
});

test("cancelled, declined and expired handoffs leave the first helper in charge", async () => {
  const { tasks, send, join, advance, renew } = await setup();
  await join("kabir");
  const item = await send("anaya", tasks, 201, {
    title: "Tea",
    time: "16:00",
    owner: "anaya",
  });
  const url = tasks + "/" + item.id + "/transfers";
  const offer = async () =>
    url + "/" + (await send("anaya", url, 201, { to: "kabir" })).transferId;
  const first = await offer();
  await send("anaya", first, 200, { action: "cancel" });
  const second = await offer();
  await send("kabir", first, 409, { action: "accept" });
  await send("kabir", second, 200, { action: "decline" });
  const last = await offer();
  advance(3600000);
  await renew("kabir");
  await renew("anaya");
  await send("kabir", last, 409, { action: "accept" });
  const current = await send("kabir", tasks + "/" + item.id, 200);
  assert.equal(current.owner, "anaya");
  assert.equal(current.offer, undefined);
  assert.equal(current.version, 7); // Creation, three offers, two decisions and one expiry.
});

test("retry receipts survive session renewal but expire after 24 hours", async () => {
  const { auth, tasks, handle, renew, advance } = await setup();
  const create = async () => {
    const response = await handle(
      new Request(root + tasks, {
        method: "POST",
        headers: { ...auth("anaya"), "Idempotency-Key": "one-trip" },
        body: JSON.stringify({ title: "Book cab", time: "14:30" }),
      }),
    );
    assert.equal(response.status, 201);
    return (await response.json()).id;
  };
  const first = await create();
  advance(86_399_999);
  await renew("anaya");
  assert.equal(await create(), first);
  advance(1);
  assert.notEqual(await create(), first);
});

test("parents can check in, request a call or cancel it, but cannot manage helper tasks", async () => {
  const { home, tasks, send, join } = await setup();
  await join("ma", "parent");
  const notes = home + "/check-ins";
  await send("anaya", notes, 403, { kind: "okay" });
  await send("ma", tasks, 403, { title: "Tea", time: "16:00" });
  await send("anaya", tasks, 400, { title: "Tea", time: "16:00", owner: "ma" });
  await send("ma", notes, 201, { kind: "okay" });
  await send("ma", notes, 201, { kind: "note", note: "मैं ठीक हूँ" });
  const request = await send("ma", notes, 201, { kind: "call" });
  await send("ma", notes, 409, { kind: "call" });
  const path = tasks + "/" + request.taskId;
  assert.equal((await send("anaya", path, 200)).time, "10:00");
  await send("ma", path + "/actions", 403, { action: "claim" });
  await send("anaya", path + "/actions", 200, { action: "claim" });
  await send("anaya", path, 403, undefined, "DELETE");
  await send("ma", path, 200, undefined, "DELETE");
  assert.deepEqual(await send("anaya", tasks, 200), []);
  assert.equal((await send("anaya", notes, 200))[1].note, "मैं ठीक हूँ");
  const next = await send("ma", notes, 201, { kind: "call" });
  const action = tasks + "/" + next.taskId + "/actions";
  await send("anaya", action, 200, { action: "claim" });
  await send("anaya", action, 200, { action: "complete" });
  await send("anaya", action, 409, { action: "reopen" });
});

test("reject malformed, oversized or invalid data before changing state", async () => {
  const { send, tasks, handle, auth } = await setup();
  for (const [body, type, status] of [
    ["{", "application/json", 400],
    ["{}", "text/plain", 415],
    ["x".repeat(8193), "application/json", 413],
  ] as const) {
    const res = await handle(
      new Request(root + tasks, {
        method: "POST",
        headers: { ...auth("anaya"), "content-type": type },
        body,
      }),
    );
    assert.equal(res.status, status);
  }
  for (const body of [
    null,
    [],
    { time: "25:00", title: "Tea" },
    { time: "10:30", title: "   " },
    { title: "a".repeat(81), time: "12:00" },
  ])
    await send("anaya", tasks, 400, body);
  assert.deepEqual(await send("anaya", tasks, 200), []);
});
test("sessions expire, reject fabricated identities and revoke only the signed-out token", async () => {
  const { send, handle, signIn, auth, advance, home, accounts } = await setup();
  await send("", "session", 401, { code: "anaya" });
  await send("", "session", 400, { code: accounts.get("anaya"), actor: "ma" });
  async function get(headers: HeadersInit) {
    return (await handle(new Request(root + home, { headers }))).status;
  }
  assert.equal(await get({ authorization: "Bearer made-up" }), 401);
  assert.equal(await get({ ...auth("anaya"), "x-demo-user": "ma" }), 400);
  const other = await signIn("anaya");
  assert.equal((await send("anaya", "session", 200)).user, "anaya");
  await send("anaya", "session", 200, undefined, "DELETE");
  await send("anaya", home, 401);
  assert.equal(await get({ authorization: other }), 200);
  advance(3600000);
  assert.equal(await get({ authorization: other }), 401);
});

test("preview is private and cannot add members without explicit consent", async () => {
  const { invite, send, home } = await setup();
  const accept = await invite("ma", "parent");
  const preview = accept.replace("/accept", "");
  await send("kabir", preview, 404);
  const data = await send("ma", preview, 200);
  assert.deepEqual(Object.keys(data).sort(), [
    "admin",
    "expires",
    "name",
    "role",
  ]);
  for (const body of [
    {},
    { consent: false },
    { consent: "true" },
    { consent: true, role: "helper" },
  ])
    await send("ma", accept, 400, body);
  await send("ma", home, 404);
  await send("ma", preview + "/decline", 200, {});
  await send("ma", accept, 404, { consent: true });
  const next = await invite("ma", "parent");
  const [link] = await send("anaya", home + "/invitations", 200);
  assert.equal(link.link, "/join/#" + link.id);
  await send(
    "anaya",
    home + "/invitations/" + link.id,
    200,
    undefined,
    "DELETE",
  );
  await send("ma", next, 404, { consent: true });
});

test("removal takes effect on all sessions and clears open handoffs only in this household", async () => {
  const { send, home, tasks, join, signIn, handle } = await setup();
  await join("kabir");
  await join("riya");
  const second = await signIn("kabir");
  const other = await send("kabir", "households", 201, { name: "Second home" });
  for (const [owner, to] of [
    ["kabir", "riya"],
    ["riya", "kabir"],
  ]) {
    const item = await send("anaya", tasks, 201, {
      title: "Ride",
      time: "16:00",
      owner,
    });
    await send(owner, tasks + "/" + item.id + "/transfers", 201, { to });
  }
  await send("riya", home + "/members/kabir", 403, undefined, "DELETE");
  await send("anaya", home + "/members/anaya", 409, undefined, "DELETE");
  await send("anaya", home + "/members/kabir", 200, undefined, "DELETE");
  await send("kabir", home, 404);
  await send("kabir", tasks, 404, { title: "Ride", time: "16:00" });
  assert.equal(
    (
      await handle(
        new Request(root + home, { headers: { authorization: second } }),
      )
    ).status,
    404,
  );
  const [a, b] = await send("riya", tasks, 200);
  assert.equal(a.owner, null);
  assert.equal(b.owner, "riya");
  assert.equal(a.offer, undefined);
  assert.equal(b.transferId, undefined);
  await send("kabir", "households/" + other.id, 200);
});

test("parent exit drops open call requests and admin succession closes outstanding invites", async () => {
  const { send, home, join, invite, tasks } = await setup();
  await join("ma", "parent");
  await join("kabir");
  await send("ma", home + "/check-ins", 201, { kind: "call" });
  await send("ma", home + "/leave", 200, {});
  await send("ma", home, 404);
  assert.deepEqual(await send("kabir", tasks, 200), []);
  const pending = await invite("riya");
  await send("anaya", home + "/leave", 400, {});
  await send("anaya", home + "/leave", 400, { successor: "riya" });
  await send("anaya", home + "/leave", 200, { successor: "kabir" });
  await send("riya", pending, 404, { consent: true });
  await send("anaya", home, 404);
  assert.equal((await send("kabir", home, 200)).admin, "kabir");
  await send("kabir", home + "/leave", 200, {});
  await send("kabir", home, 404);
});

test("inbox acknowledgements are per member and safe to repeat while new events arrive", async () => {
  const { home, send, join } = await setup();
  await join("ma", "parent");
  await join("kabir");
  const notes = home + "/check-ins";
  const ack = home + "/inbox/ack";
  const first = await send("ma", notes, 201, { kind: "note", note: "Hi" });
  const firstId = (await send("anaya", home, 200)).events[0].id;
  await send("ma", notes, 201, { kind: "okay" });
  await send("anaya", ack, 400, { ids: [] });
  await send("anaya", ack, 400, { ids: [firstId], actor: "kabir" });
  await send("riya", ack, 404, { ids: [firstId] });
  for (let i = 0; i < 2; i++) await send("anaya", ack, 200, { ids: [firstId] });
  const own = await send("anaya", home, 200);
  assert.equal(own.events.length, 2);
  assert.equal(own.events[0].read, false);
  assert.equal(own.events[1].read, true);
  assert.equal((await send("kabir", home, 200)).events[1].read, false);
  assert.equal("readBy" in own.events[1], false);
  await send("ma", notes + "/" + first.id + "/love", 403, {});
  for (let i = 0; i < 2; i++)
    await send("anaya", notes + "/" + first.id + "/love", 200, {});
  const parent = await send("ma", home, 200);
  assert.equal(parent.events.length, 3);
  assert.equal(parent.events[0].read, false);
  assert.deepEqual(parent.checkIns[1].hearts, ["anaya"]);
});
