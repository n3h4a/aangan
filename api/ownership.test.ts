import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { localServer } from "./server.ts";
import { testAccounts } from "./identity.ts";

type Options = { key?: string; tag?: string; method?: string };
async function family(t: TestContext) {
  const accounts = testAccounts();
  const server = localServer(accounts).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = "http://127.0.0.1:" + address.port + "/api/v1/";
  const sessions = new Map<string, string>();
  async function request(
    user: string,
    path: string,
    body?: object,
    options: Options = {},
  ) {
    const headers = new Headers({ "Content-Type": "application/json" });
    if (sessions.has(user))
      headers.set("Authorization", "Bearer " + sessions.get(user));
    if (options.key) headers.set("Idempotency-Key", options.key);
    if (options.tag) headers.set("If-Match", options.tag);
    const res = await fetch(base + path, {
      method: options.method ?? (body ? "POST" : "GET"),
      headers,
      body: JSON.stringify(body),
    });
    const data = await res.json();
    assert.equal(res.headers.get("cache-control"), "no-store");
    return {
      status: res.status,
      data,
      replay: res.headers.get("idempotency-replayed"),
      tag: res.headers.get("etag"),
    };
  }
  for (const user of ["anaya", "kabir", "ma"]) {
    const login = await request(user, "session", { code: accounts.get(user) });
    assert.equal(login.status, 201);
    sessions.set(user, login.data.token);
  }
  const create = await request("anaya", "households", { name: "Home" });
  assert.equal(create.status, 201);
  const home = "households/" + create.data.id;
  for (const [recipient, role] of [
    ["kabir", "helper"],
    ["ma", "parent"],
  ]) {
    const invite = await request("anaya", home + "/invitations", {
      recipient,
      role,
    });
    const joined = await request(
      recipient,
      "invitations/" + invite.data.id + "/accept",
      { consent: true },
    );
    assert.equal(joined.status, 200);
  }
  const tasks = home + "/tasks";
  async function make(owner: string | null = null) {
    const result = await request(
      "anaya",
      tasks,
      { title: "Book a ride", time: "16:00", owner },
      { key: crypto.randomUUID() },
    );
    assert.equal(result.status, 201);
    assert.equal(result.data.version, 1);
    return tasks + "/" + result.data.id;
  }
  return { home, tasks, make, request };
}

test("missing keys and missing, malformed or stale versions do not mutate a task", async (t) => {
  const { tasks, make, request } = await family(t);
  const input = { title: "Call", time: "16:00" };
  assert.equal((await request("anaya", tasks, input)).status, 400);
  assert.equal(
    (await request("anaya", tasks, input, { key: "two keys" })).status,
    400,
  );
  const path = await make();
  const action = { action: "claim" };
  for (const [tag, status] of [
    [undefined, 428],
    ["*", 400],
    ["1", 400],
    ['"2"', 412],
  ] as const) {
    const result = await request("anaya", path + "/actions", action, {
      key: "claim",
      tag,
    });
    assert.equal(result.status, status);
  }
  const task = await request("anaya", path);
  assert.equal(task.tag, '"1"');
  assert.equal(task.data.owner, null);
});

test("two family members claim the same version and only one wins", async (t) => {
  const { make, request } = await family(t);
  const path = await make();
  const users = ["anaya", "kabir"];
  const results = await Promise.all(
    users.map((user) =>
      request(
        user,
        path + "/actions",
        { action: "claim" },
        { key: "same-key", tag: '"1"' },
      ),
    ),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 412]);
  const winner = users[results.findIndex((r) => r.status === 200)];
  const saved = await request("ma", path);
  assert.equal(saved.data.owner, winner);
  assert.equal(saved.tag, '"2"');
  assert.equal(saved.data.version, 2);
});

test("parallel double taps create once and replay even after the current task has changed", async (t) => {
  const { tasks, request } = await family(t);
  const create = () =>
    request("anaya", tasks, { time: "13:00", title: "Tea" }, { key: "tea" });
  const results = await Promise.all(Array.from({ length: 10 }, create));
  assert.equal(results.filter((r) => r.replay === "true").length, 9);
  for (const res of results) {
    assert.equal(res.status, 201);
    assert.deepEqual(res.data, results[0].data);
  }
  assert.equal((await request("ma", tasks)).data.length, 1);
  const path = tasks + "/" + results[0].data.id;
  const claim = () =>
    request(
      "anaya",
      path + "/actions",
      { action: "claim" },
      { key: "claim", tag: '"1"' },
    );
  const [one, two] = await Promise.all([claim(), claim()]);
  assert.deepEqual(one.data, two.data);
  assert.equal(one.data.version, 2);
  assert.notEqual(one.replay, two.replay);
  const old = await request(
    "anaya",
    tasks,
    { title: "Tea", time: "13:00" },
    { key: "tea" },
  );
  assert.equal(old.replay, "true");
  assert.equal(old.data.owner, null);
  assert.equal((await request("anaya", path)).data.owner, "anaya");
  assert.equal(
    (
      await request(
        "anaya",
        tasks,
        { title: "Different", time: "13:00" },
        { key: "tea" },
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await request(
        "anaya",
        path + "/actions",
        { action: "claim" },
        { key: "claim", tag: '"2"' },
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await request(
        "anaya",
        path + "/actions",
        { action: "complete" },
        { key: "tea", tag: '"2"' },
      )
    ).status,
    409,
  );
});

test("completion versus acceptance yields a single consistent outcome", async (t) => {
  const { make, request } = await family(t);
  const path = await make("anaya");
  const transfer = await request(
    "anaya",
    path + "/transfers",
    { to: "kabir" },
    { key: "offer", tag: '"1"' },
  );
  assert.equal(transfer.status, 201);
  const [accepted, completed] = await Promise.all([
    request(
      "kabir",
      path + "/transfers/" + transfer.data.transferId,
      { action: "accept" },
      { key: "accept", tag: '"2"' },
    ),
    request(
      "anaya",
      path + "/actions",
      { action: "complete" },
      { key: "complete", tag: '"2"' },
    ),
  ]);
  assert.deepEqual([accepted.status, completed.status].sort(), [200, 412]);
  const won = accepted.status === 200;
  for (const user of ["ma", "anaya", "kabir"]) {
    const { data } = await request(user, path);
    assert.equal(data.owner, won ? "kabir" : "anaya");
    assert.equal(!!data.done, !won);
    assert.equal(data.offer, undefined);
    assert.equal(data.transferId, undefined);
    assert.equal(data.version, 3);
  }
});

test("an old acceptance cannot take a replacement offer even for the same helper", async (t) => {
  const { make, request } = await family(t);
  const transfers = (await make("anaya")) + "/transfers";
  const first = await request(
    "anaya",
    transfers,
    { to: "kabir" },
    { key: "offer1", tag: '"1"' },
  );
  const old = transfers + "/" + first.data.transferId;
  assert.equal(
    (
      await request(
        "anaya",
        old,
        { action: "cancel" },
        { key: "cancel", tag: '"2"' },
      )
    ).status,
    200,
  );
  const next = await request(
    "anaya",
    transfers,
    { to: "kabir" },
    { key: "offer2", tag: '"3"' },
  );
  assert.equal(next.data.version, 4);
  assert.equal(
    (
      await request(
        "kabir",
        old,
        { action: "accept" },
        { key: "stale", tag: '"2"' },
      )
    ).status,
    412,
  );
  assert.equal(
    (
      await request(
        "kabir",
        old,
        { action: "accept" },
        { key: "wrong-id", tag: '"4"' },
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await request(
        "kabir",
        transfers + "/" + next.data.transferId,
        { action: "accept" },
        { key: "ok", tag: '"4"' },
      )
    ).data.owner,
    "kabir",
  );
});

test("retrying a parent call or a cancellation never duplicates or resurrects it", async (t) => {
  const { home, tasks, request } = await family(t);
  const call = () =>
    request("ma", home + "/check-ins", { kind: "call" }, { key: "call" });
  const [a, b] = await Promise.all([call(), call()]);
  assert.equal(a.status, 201);
  assert.deepEqual(a.data, b.data);
  const path = tasks + "/" + a.data.taskId;
  assert.equal(
    (
      await request(
        "kabir",
        path + "/actions",
        { action: "claim" },
        { tag: '"1"', key: "claim" },
      )
    ).status,
    200,
  );
  const cancel = (tag: string, key: string) =>
    request("ma", path, undefined, { method: "DELETE", key, tag });
  assert.equal((await cancel('"1"', "stale")).status, 412);
  assert.equal((await cancel('"2"', "cancel")).status, 200);
  assert.equal((await cancel('"2"', "cancel")).replay, "true");
  assert.equal((await call()).replay, "true");
  assert.equal((await request("anaya", home + "/check-ins")).data.length, 1);
  assert.deepEqual((await request("ma", tasks)).data, []);
});

test("revocation rejects cached writes and bumps versions on affected tasks", async (t) => {
  const { home, make, request } = await family(t);
  const path = await make();
  const claim = () =>
    request(
      "kabir",
      path + "/actions",
      { action: "claim" },
      { key: "claim", tag: '"1"' },
    );
  assert.equal((await claim()).status, 200);
  assert.equal(
    (
      await request("anaya", home + "/members/kabir", undefined, {
        method: "DELETE",
      })
    ).status,
    200,
  );
  assert.equal((await claim()).status, 404);
  const current = await request("ma", path);
  assert.equal(current.data.owner, null);
  assert.equal(current.data.version, 3);
  const invite = await request("anaya", home + "/invitations", {
    recipient: "kabir",
    role: "helper",
  });
  await request("kabir", "invitations/" + invite.data.id + "/accept", {
    consent: true,
  });
  assert.equal((await claim()).status, 412);
});
