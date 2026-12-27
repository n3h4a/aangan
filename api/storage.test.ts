import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { embedded } from "./storage.ts";
import { persistentApi } from "./persistent.ts";
import { testAccounts } from "./identity.ts";

test(
  "persistent household, restart, expiry, export, deletion and isolated recovery",
  { timeout: 120000 },
  async () => {
    const accounts = testAccounts();
    let now = Date.now();
    const folder = await mkdtemp(join(tmpdir(), "aangan-storage-"));
    let current = await embedded(accounts, folder, () => now);
    const sessions = new Map<string, string>();
    const api = async (
      user: string,
      path: string,
      body?: object,
      status = 200,
      version?: number,
      key: string = crypto.randomUUID(),
      method = body ? "POST" : "GET",
    ) => {
      const res = await persistentApi(current.storage)(
        new Request("http://localhost/api/v1/" + path, {
          method,
          headers: {
            "content-type": "application/json",
            authorization: "Bearer " + sessions.get(user),
            "idempotency-key": key,
            ...(version ? { "if-match": '"' + version + '"' } : {}),
          },
          body: JSON.stringify(body),
        }),
      );
      const result = await res.json();
      assert.equal(
        res.status,
        status,
        user + " " + path + " " + (result.error ?? ""),
      );
      return result;
    };
    async function login(user: string) {
      const s = await api(user, "session", { code: accounts.get(user) }, 201);
      sessions.set(user, s.token);
    }
    try {
      for (const name of ["anaya", "kabir", "ma", "neha"]) await login(name);
      const home = await api(
        "anaya",
        "households",
        { name: "The courtyard" },
        201,
      );
      const path = "households/" + home.id;
      const other = await api(
        "neha",
        "households",
        { name: "Unaffected home" },
        201,
      );
      const invite = async (recipient: string, role: string) => {
        const invitation = await api(
          "anaya",
          path + "/invitations",
          { recipient, role },
          201,
        );
        const url = "invitations/" + invitation.id;
        await api("neha", url, undefined, 404);
        await api(recipient, url + "/accept", { consent: false }, 400);
        return (await api(recipient, url + "/accept", { consent: true }))
          .viewer;
      };
      const kabir = await invite("kabir", "helper");
      await invite("ma", "parent");
      const call = await api(
        "ma",
        path + "/check-ins",
        { kind: "call" },
        201,
        undefined,
        "call",
      );
      const task = path + "/tasks/" + call.taskId;
      await api("anaya", task + "/actions", { action: "claim" }, 200, 1);
      const offer = await api(
        "anaya",
        task + "/transfers",
        { to: kabir },
        201,
        2,
      );
      const accept = () =>
        api(
          "kabir",
          task + "/transfers/" + offer.transferId,
          { action: "accept" },
          200,
          3,
          "take",
        );
      const accepted = await accept();
      assert.equal(accepted.owner, kabir);
      const note = await api(
        "ma",
        path + "/check-ins",
        { kind: "note", note: "जैस्मिन" },
        201,
        undefined,
        "note",
      );
      await api("kabir", path + "/check-ins/" + note.id + "/love", {});
      const before = await api("anaya", path);
      await api("anaya", path + "/inbox/ack", {
        ids: before.events.map((e: { id: string }) => e.id),
      });
      now += 3600001;
      await api("anaya", path, undefined, 401);
      await current.storage.close();
      current = await embedded(accounts, folder, () => now);
      await api("ma", path, undefined, 401);
      for (const name of ["anaya", "kabir", "ma", "neha"]) await login(name);
      assert.deepEqual(await accept(), accepted);
      const after = await api("anaya", path);
      assert.equal(after.tasks[0].owner, kabir);
      assert.equal(after.tasks[0].version, 4);
      assert.equal(after.checkIns[0].note, "जैस्मिन");
      assert.deepEqual(after.checkIns[0].hearts, [kabir]);
      assert.equal(after.events.length, before.events.length);
      assert.ok(after.events.every((e: { read: boolean }) => e.read));
      await api("kabir", path + "/export", undefined, 403);
      await api("neha", path + "/export", undefined, 404);
      const exported = await api("anaya", path + "/export");
      assert.equal(exported.transfers[0].status, "accepted");
      assert.doesNotMatch(
        JSON.stringify(exported),
        /access_token|password|user_id|signature|receipt|@aangan.test/,
      );
      const backup = await current.db.dumpDataDir("gzip");
      await current.db.query(
        "update aangan.write_receipts set created_at=now()-interval '25 hours',expires_at=now()-interval '1 hour' where household_id=$1",
        [home.id],
      );
      await api(
        "ma",
        path + "/check-ins",
        { kind: "okay" },
        201,
        undefined,
        "note",
      );
      await current.db.query(
        "insert into aangan.events(household_id,actor_id,description,created_at) select $1,$2,'update '||n,clock_timestamp() from generate_series(1,105) n",
        [home.id, home.viewer],
      );
      const [{ count }] = (
        await current.db.query<{ count: number }>(
          "select count(*)::int as count from aangan.events where household_id=$1",
          [home.id],
        )
      ).rows;
      assert.equal(count, 100);
      await api("kabir", path + "/delete", { confirm: home.name }, 403);
      await api("anaya", path + "/delete", { confirm: "wrong" }, 400);
      await api("anaya", path + "/delete", { confirm: home.name });
      await api("anaya", path, undefined, 404);
      assert.equal(
        (await api("neha", "households/" + other.id)).name,
        "Unaffected home",
      );
      for (const table of [
        "memberships",
        "transfers",
        "tasks",
        "events",
        "event_reads",
        "check_ins",
        "reactions",
        "write_receipts",
        "invitations",
      ]) {
        assert.equal(
          (
            await current.db.query(
              "select 1 from aangan." + table + " where household_id=$1",
              [home.id],
            )
          ).rows.length,
          0,
        );
      }
      await current.storage.close();
      current = await embedded(
        accounts,
        join(folder, "recovery"),
        () => now,
        backup,
      );
      await login("anaya");
      const restored = await api("anaya", path + "/export");
      assert.equal(restored.tasks[0].owner, kabir);
      assert.equal(restored.transfers[0].status, "accepted");
      assert.deepEqual(restored.checkIns, exported.checkIns);
    } finally {
      if (!current.db.closed) await current.storage.close();
    }
  },
);
