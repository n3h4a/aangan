import { once } from "node:events";
import assert from "node:assert/strict";
import { localServer } from "./server.ts";
import { testAccounts } from "./identity.ts";

// An isolated walkthrough with three clients and real HTTP requests.
const accounts = testAccounts();
const server = localServer(accounts).listen(0, "127.0.0.1");
try {
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = "http://127.0.0.1:" + address.port + "/api/v1/";
  const tokens = new Map<string, string>();
  for (const [user, code] of accounts) {
    const login = await fetch(base + "session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    assert.equal(login.status, 201);
    tokens.set(user, (await login.json()).token);
  }
  async function send(
    user: string,
    path: string,
    body?: Record<string, string | boolean>,
    version?: number,
    key: string = crypto.randomUUID(),
  ) {
    const res = await fetch(base + path, {
      method: body ? "POST" : "GET",
      headers: {
        authorization: "Bearer " + tokens.get(user),
        "Content-Type": "application/json",
        ...(body ? { "Idempotency-Key": key } : {}),
        ...(version ? { "If-Match": JSON.stringify(String(version)) } : {}),
      },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    assert.ok(res.ok, path + " failed with " + data.error);
    return data;
  }
  const home =
    "households/" +
    (await send("anaya", "households", { name: "The courtyard" })).id;
  for (const [recipient, role] of [
    ["kabir", "helper"],
    ["ma", "parent"],
  ]) {
    const invite = await send("anaya", home + "/invitations", {
      recipient,
      role,
    });
    await send(recipient, "invitations/" + invite.id + "/accept", {
      consent: true,
    });
  }
  const call = await send("ma", home + "/check-ins", { kind: "call" });
  const task = home + "/tasks/" + call.taskId;
  async function checkPlan(expected: string | null, step: string) {
    const plan = await send("ma", task);
    assert.equal(plan.owner, expected);
    console.log(
      step +
        "  →  " +
        (plan.owner
          ? "Ma sees " + plan.owner + " as responsible."
          : "Nobody has claimed the call yet."),
    );
    return plan.version as number;
  }
  const open = await checkPlan(null, "Ma requests a call.");
  const claimKey = crypto.randomUUID();
  const claim = () =>
    send("anaya", task + "/actions", { action: "claim" }, open, claimKey);
  const [original, retry] = await Promise.all([claim(), claim()]);
  assert.deepEqual(retry, original);
  assert.equal(original.version, open + 1);
  console.log(
    "Two copies of the claim return the same task at version " +
      original.version +
      ".",
  );
  const claimed = await checkPlan("anaya", "Anaya volunteers.");
  const offer = await send(
    "anaya",
    task + "/transfers",
    { to: "kabir" },
    claimed,
  );
  await checkPlan("anaya", "Anaya asks Kabir to take over.");
  await send(
    "kabir",
    task + "/transfers/" + offer.transferId,
    {
      action: "accept",
    },
    offer.version,
  );
  const accepted = await checkPlan("kabir", "Kabir accepts.");
  await send("kabir", task + "/actions", { action: "complete" }, accepted);
  assert.equal((await send("ma", task)).done, true);
  console.log("Kabir marks the call complete. Ma sees it done.");
} finally {
  server.close();
}
