import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { signIn, type ChangeRequest } from "../../src/supabase.ts";

// Never accept hosted URLs or real user credentials in this test.
test(
  "local Supabase · Auth, browser, PostgREST, concurrent writers and revocation",
  { timeout: 120000 },
  async (t) => {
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
    t.after(() => db.end({ timeout: 2 }));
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
      assert.ok(data.session);
      await setup.auth.signOut({ scope: "local" });
    }
    await db.unsafe(
      await readFile(new URL("../seed.sql", import.meta.url), "utf8"),
    );
    const login = (name: string) =>
      signIn(url, key, name + "@aangan.test", password);
    const [anaya, kabir, ma, mira] = await Promise.all(
      ["anaya", "kabir", "ma", "mira"].map(login),
    );
    const [plan] = await anaya.plans();
    assert.equal(plan.name, "The courtyard");
    assert.deepEqual(
      (await mira.plans()).map((h) => h.name),
      ["Mango House"],
    );
    assert.deepEqual(
      (await ma.plans()).map((h) => h.id),
      [plan.id],
    );
    const task = plan.tasks.find((t) => t.call)!;
    const change: ChangeRequest = {
      home: plan.id,
      item: task.id,
      expected: task.version,
      operation: "accept",
      offer: task.offer!.id,
      retry: crypto.randomUUID(),
    };
    for (const person of [ma, mira, anaya])
      await assert.rejects(person.change(change), { code: "42501" });

    // Exercise a browser against the real local provider without printing its credentials.
    const vite = await createServer({
      server: { host: "127.0.0.1", port: 5173, strictPort: true },
      define: {
        "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(url),
        "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(key),
      },
    });
    t.after(() => vite.close());
    await vite.listen();
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { width: 360, height: 800 },
    });
    await page.goto("http://127.0.0.1:5173/handoffs");
    await page.getByLabel("Email").fill("kabir@aangan.test");
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByText("Waiting for Kabir to accept.").waitFor();
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    assert.equal(
      await page.evaluate(() => localStorage.length + sessionStorage.length),
      0,
    );

    // A third transaction gates both HTTP writes. Verify two distinct database
    // backends are actually waiting before releasing the task row.
    const complete: ChangeRequest = {
      home: plan.id,
      item: task.id,
      expected: task.version,
      operation: "complete",
      retry: crypto.randomUUID(),
    };
    const requests = [() => kabir.change(change), () => anaya.change(complete)];
    let pending!: Promise<
      PromiseSettledResult<Awaited<ReturnType<typeof anaya.change>>>[]
    >;
    await db.begin(async (tx) => {
      await tx`select id from aangan.tasks where id=${task.id} for update`;
      pending = Promise.allSettled(requests.map((run) => run()));
      const until = Date.now() + 6000;
      while (Date.now() < until) {
        const [waiting] =
          await db`select count(distinct pid)::int as count from pg_stat_activity
        where datname=current_database() and state='active' and wait_event_type='Lock'
        and query ilike '%aangan_change_task%'`;
        if (waiting.count >= 2) return;
        await delay(40);
      }
      assert.fail(
        "Did not observe both database connections waiting on the task",
      );
    });
    const results = await pending;
    const winner = results.findIndex((r) => r.status === "fulfilled");
    assert.notEqual(winner, -1);
    const failed = results[1 - winner];
    assert.equal(failed.status, "rejected");
    assert.equal(failed.reason.code, "PT412");
    const replay = await requests[winner]();
    assert.deepEqual(results[winner], { status: "fulfilled", value: replay });
    const current = (await ma.plans())[0].tasks.find((t) => t.id === task.id)!;
    assert.equal(current.version, task.version + 1);
    assert.equal(current.owner, winner === 0 ? task.offer!.to : plan.viewer);
    assert.equal(current.status, winner === 0 ? "open" : "done");
    assert.equal(current.offer, null);
    const [counts] = await db`select
    (select count(*)::int from aangan.events where household_id=${plan.id}) as events,
    (select count(*)::int from aangan.write_receipts) as receipts,
    (select status from aangan.transfers where id=${change.offer!}) as status`;
    assert.equal(counts.events, 3);
    assert.equal(counts.receipts, 1);
    assert.equal(counts.status, winner === 0 ? "accepted" : "cancelled");

    // Keep Kabir signed in throughout removal, including in the browser.
    const removed = task.offer!.to;
    await db.begin(async (tx) => {
      await tx`delete from aangan.write_receipts where household_id=${plan.id} and member_id=${removed}`;
      await tx`update aangan.tasks set owner_id=null,version=version+1 where household_id=${plan.id} and owner_id=${removed} and status='open'`;
      await tx`update aangan.memberships set left_at=now() where household_id=${plan.id} and id=${removed}`;
    });
    assert.deepEqual(await kabir.plans(), []);
    await assert.rejects(kabir.change(change), { code: "42501" });
    await page
      .getByText("No active households for this account.")
      .waitFor({ timeout: 12000 });
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.getByLabel("Email").waitFor();
    await Promise.all(
      [anaya, kabir, ma, mira].map((client) => client.signOut()),
    );
    await assert.rejects(anaya.plans());
  },
);
