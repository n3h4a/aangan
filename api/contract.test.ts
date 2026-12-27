import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApi } from "./index.ts";
import { localServer } from "./server.ts";

const root = "http://localhost/api/v1/";
async function setup() {
  let time = Date.parse("2026-12-27T04:30Z");
  const handle = createApi(
    (r) => r.headers.get("user"),
    () => time,
  );
  async function send(
    user: string,
    path: string,
    status: number,
    body?: unknown,
    method = body === undefined ? "GET" : "POST",
  ) {
    const res = await handle(
      new Request(root + path, {
        method,
        headers: { user, "content-type": "application/json" },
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
    await send(id, await invite(id, role), 200, {});
  }
  const tasks = home + "/tasks";
  return {
    home,
    tasks,
    send,
    invite,
    join,
    handle,
    advance: (ms: number) => {
      time += ms;
    },
  };
}

test("the local adapter serves JSON over HTTP, refuses foreign origins and shares state between requests", async (t) => {
  const server = localServer().listen(0, "127.0.0.1");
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
  const headers = { "x-demo-user": "neha", "content-type": "application/json" };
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
  assert.equal((await send("ma", fresh, 200, {})).members.ma, "parent");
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
  const { tasks, send, join, advance } = await setup();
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
  await send("kabir", last, 409, { action: "accept" });
  const current = await send("kabir", tasks + "/" + item.id, 200);
  assert.equal(current.owner, "anaya");
  assert.equal(current.offer, undefined);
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
  const { send, tasks, handle } = await setup();
  for (const [body, type, status] of [
    ["{", "application/json", 400],
    ["{}", "text/plain", 415],
    ["x".repeat(8193), "application/json", 413],
  ] as const) {
    const res = await handle(
      new Request(root + tasks, {
        method: "POST",
        headers: { user: "anaya", "content-type": type },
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
