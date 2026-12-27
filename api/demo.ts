import { once } from "node:events";
import assert from "node:assert/strict";
import { localServer } from "./server.ts";

// An isolated walkthrough with three clients and real HTTP requests.
const server = localServer().listen(0, "127.0.0.1");
try {
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = "http://127.0.0.1:" + address.port + "/api/v1/";
  async function send(
    user: string,
    path: string,
    body?: Record<string, string>,
  ) {
    const res = await fetch(base + path, {
      method: body ? "POST" : "GET",
      headers: { "x-demo-user": user, "Content-Type": "application/json" },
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
    await send(recipient, "invitations/" + invite.id + "/accept", {});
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
  }
  await checkPlan(null, "Ma requests a call.");
  await send("anaya", task + "/actions", { action: "claim" });
  await checkPlan("anaya", "Anaya volunteers.");
  const offer = await send("anaya", task + "/transfers", { to: "kabir" });
  await checkPlan("anaya", "Anaya asks Kabir to take over.");
  await send("kabir", task + "/transfers/" + offer.transferId, {
    action: "accept",
  });
  await checkPlan("kabir", "Kabir accepts.");
  await send("kabir", task + "/actions", { action: "complete" });
  assert.equal((await send("ma", task)).done, true);
  console.log("Kabir marks the call complete. Ma sees it done.");
} finally {
  server.close();
}
