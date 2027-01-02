import { databaseServer } from "../../api/server.ts";
import { once } from "node:events";
import { persistentApi } from "../../api/persistent.ts";
import { supabase } from "../../api/storage.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { fixture, mailLink } from "./fixture.ts";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "@playwright/test";
import { signIn, type ChangeRequest } from "../../src/supabase.ts";

// Never accept hosted URLs or real user credentials in this test.
test(
  "local Supabase · Auth, browser, PostgREST, concurrent writers and revocation",
  { timeout: 120000 },
  async (t) => {
    const { db, vite, url, key, password } = await fixture();
    t.after(() => db.end({ timeout: 2 }));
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
    const handle = persistentApi(supabase(url, key));
    async function session(email: string) {
      const response = await handle(
        new Request("http://localhost/api/v1/session", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password }),
        }),
      );
      assert.equal(response.status, 201);
      const { token, user } = await response.json();
      const request = async (
        path: string,
        method = "GET",
        body?: object,
        status = 200,
        version?: number,
        retry = crypto.randomUUID(),
      ) => {
        const r = await handle(
          new Request("http://localhost/api/v1/" + path, {
            method,
            headers: {
              authorization: "Bearer " + token,
              "content-type": "application/json",
              "idempotency-key": retry,
              ...(version ? { "if-match": '"' + version + '"' } : {}),
            },
            body: JSON.stringify(body),
          }),
        );
        const result = await r.json();
        assert.equal(r.status, status, path + " " + (result.error ?? ""));
        return result;
      };
      return { request, user };
    }
    const admin = await session("anaya@aangan.test");
    const helper = await session("kabir@aangan.test");
    const home = "households/" + plan.id;
    assert.equal((await admin.request(home)).viewer, plan.viewer);
    assert.equal((await admin.request(home + "/export")).transfers.length, 2);
    await helper.request(home + "/export", "GET", undefined, 403);
    const book = home + "/book";
    const story = {
      op: "save",
      id: crypto.randomUUID(),
      version: 0,
      kind: "story",
      language: "bn",
      confirm: true,
      title: "বৃষ্টির দিন",
      body: "আমাদের উঠোনে ".repeat(240),
      ingredients: "",
      aside: "",
    };
    await helper.request(book, "POST", story);
    const reading = { op: "open", id: story.id };
    assert.equal((await admin.request(book, "POST", reading)).body, story.body);
    await admin.request(book, "POST", { ...story, version: 1 }, 409);
    assert.ok(
      !JSON.stringify(await admin.request(home + "/export")).includes(
        story.title,
      ),
    );
    const days = home + "/days";
    const clip = {
      op: "add",
      id: crypto.randomUUID(),
      date: "2000-01-01",
      kind: "voice",
      title: "Fictional clip",
      mime: "audio/webm",
      bytes: Buffer.from("1a45dfa3" + "00".repeat(14000), "hex").toString(
        "base64",
      ),
      confirm: true,
    };
    const another = { ...clip, id: crypto.randomUUID() };
    await admin.request(days, "POST", clip);
    await helper.request(days, "POST", another);
    const open = { op: "open", id: clip.id };
    assert.equal((await helper.request(days, "POST", open)).bytes, clip.bytes);
    await helper.request(
      days,
      "POST",
      { op: "delete", id: clip.id, confirm: true },
      404,
    );
    assert.ok(
      !JSON.stringify(await admin.request(home + "/export")).includes(
        "Fictional clip",
      ),
    );
    await admin.request(home + "/members/" + removed, "DELETE");
    await helper.request(book, "POST", reading, 404);
    await admin.request(book, "POST", reading, 404);
    await helper.request(days, "POST", open, 404);
    await admin.request(days, "POST", { op: "open", id: another.id }, 404);
    await admin.request(days, "POST", {
      op: "delete",
      id: clip.id,
      confirm: true,
    });
    await admin.request(days, "POST", open, 404);
    await helper.request(home, "GET", undefined, 404);
    await helper.request(home + "/privacy", "POST", { op: "review" }, 404);
    await helper.request(home + "/alerts", "POST", { op: "status" }, 403);
    await helper.request(home + "/export", "GET", undefined, 404);
    const extra = await admin.request(
      "households",
      "POST",
      { name: "Temporary garden", display: "Anaya" },
      201,
    );
    const second = "households/" + extra.id;
    const invite = await admin.request(
      second + "/invitations",
      "POST",
      { role: "parent", recipient: helper.user },
      201,
    );
    await helper.request(
      "invitations/" + invite.id + "/accept",
      "POST",
      { display: "K", consent: false },
      400,
    );
    await helper.request(second + "/privacy", "POST", { op: "review" }, 404);
    await helper.request("invitations/" + invite.id + "/accept", "POST", {
      display: "K",
      consent: true,
    });
    await helper.request(
      second + "/check-ins",
      "POST",
      { kind: "note", note: "Morning" },
      201,
    );
    assert.equal((await admin.request(second)).checkIns[0].note, "Morning");
    // Disposable test only. The scheduler is never installed on CI.
    await db`update aangan.push_config set application_key='test-only'`;
    const alerts = second + "/alerts";
    const device = {
      endpoint:
        "https://fcm.googleapis.com/fcm/send/fictional-test-no-delivery",
      zone: "Asia/Kolkata",
      start: "22:00",
      end: "07:00",
      lead: 10,
      updates: true,
    };
    const activate = { ...device, op: "enable" };
    await admin.request(
      alerts,
      "POST",
      {
        ...activate,
        endpoint: "https://untrusted.example/absolutely-not-a-device",
      },
      400,
    );
    await admin.request(
      alerts,
      "POST",
      { ...activate, zone: "Neverland" },
      400,
    );
    const opted = await admin.request(alerts, "POST", activate);
    assert.equal(opted.enabled, true);
    assert.equal(opted.start, "22:00");
    assert.ok(!JSON.stringify(opted).includes(device.endpoint));
    assert.equal(
      (
        await helper.request(alerts, "POST", {
          op: "status",
          endpoint: device.endpoint,
        })
      ).enabled,
      false,
    );
    assert.ok(
      !JSON.stringify(await admin.request(second + "/export")).includes(
        device.endpoint,
      ),
    );
    const requestCall = await helper.request(
      second + "/check-ins",
      "POST",
      { kind: "call" },
      201,
    );
    const target = second + "/tasks/" + requestCall.taskId + "/callback";
    const at = Math.floor(Date.now() / 60000) * 60000 + 15 * 60000;
    const retry = crypto.randomUUID();
    const propose = { action: "promise", at };
    await helper.request(target, "POST", propose, 403, 1);
    await admin.request(
      target,
      "POST",
      { ...propose, at: at - 3600000 },
      400,
      1,
    );
    const booked = await admin.request(target, "POST", propose, 200, 1, retry);
    assert.deepEqual(
      await admin.request(target, "POST", propose, 200, 1, retry),
      booked,
    );
    await admin.request(target, "POST", { action: "confirm" }, 403, 2);
    await helper.request(target, "POST", { action: "confirm" }, 412, 1);
    await helper.request(target, "POST", { action: "confirm" }, 200, 2);
    await helper.request(target, "POST", { action: "change" }, 200, 3);
    await admin.request(target, "POST", { ...propose, at: at + 60000 }, 200, 4);
    const moved = (await helper.request(second)).tasks[0];
    const due = async (ms: number) =>
      (
        await db`select count(*)::int as n from aangan.due_devices(${new Date(ms)})`
      )[0].n;
    await admin.request(alerts, "POST", {
      ...activate,
      updates: false,
      start: "00:00",
      end: "00:00",
    });
    assert.equal(await due(at - 10 * 60000), 0);
    assert.equal(await due(at - 9 * 60000), 1);
    assert.equal(Date.parse(moved.scheduledAt), at + 60000);
    assert.equal(moved.callbackState, "proposed");
    if (
      new Date(at + 60000 + 19800000).getUTCDate() ===
      new Date(Date.now() + 19800000).getUTCDate()
    ) {
      const busy = await admin.request(
        second + "/tasks",
        "POST",
        { title: "Tea", owner: moved.owner, time: moved.time },
        409,
      );
      assert.equal(busy.error, "slot_taken");
    }
    await helper.request(target, "POST", { action: "finish" }, 403, 5);
    await admin.request(
      target,
      "POST",
      { action: "finish", note: "Chai tomorrow" },
      200,
      5,
    );
    assert.equal(await due(at - 9 * 60000), 0);
    await admin.request(alerts, "POST", activate);
    await helper.request(
      second + "/check-ins",
      "POST",
      { kind: "note", note: "Another morning" },
      201,
    );
    const night = Date.parse(
      new Date(Date.now() + 19800000).toISOString().slice(0, 10) +
        "T22:00:00+05:30",
    );
    await db`update aangan.devices set sent_until=to_timestamp(${night / 1000}-60),alert_after=to_timestamp(${night / 1000}-60)`;
    await db`insert into aangan.events(household_id,actor_id,description,created_at) values(${extra.id},${moved.requestedBy},'Quiet hours test',to_timestamp(${night / 1000}))`;
    assert.equal(await due(night + 60000), 0);
    assert.equal(await due(night + 9 * 3600000), 1);
    await db`update aangan.devices set sent_until=to_timestamp(${night / 1000}+32400)`;
    assert.equal(await due(night + 9 * 3600000), 0);
    assert.equal(
      (
        await admin.request(alerts, "POST", {
          op: "disable",
          endpoint: device.endpoint,
        })
      ).enabled,
      false,
    );
    const privacy = second + "/privacy";
    const retryNote = crypto.randomUUID();
    const secretNote = { kind: "note", note: "Rain at the private terrace" };
    const own = await helper.request(
      second + "/check-ins",
      "POST",
      secretNote,
      201,
      undefined,
      retryNote,
    );
    await admin.request(second + "/check-ins/" + own.id + "/love", "POST", {});
    const remove = { op: "remove", id: own.id, confirm: true };
    assert.equal(
      (await admin.request(privacy, "POST", { op: "review" })).items.length,
      0,
    );
    assert.equal(
      (await helper.request(privacy, "POST", { op: "review" })).items[0].id,
      own.id,
    );
    await helper.request(privacy, "POST", { ...remove, confirm: false }, 400);
    await helper.request(
      privacy,
      "POST",
      { ...remove, id: requestCall.id },
      404,
    );
    await admin.request(privacy, "POST", remove, 404);
    await helper.request(privacy, "POST", remove);
    await helper.request(
      second + "/check-ins",
      "POST",
      secretNote,
      409,
      undefined,
      retryNote,
    );
    assert.ok(
      !JSON.stringify(await admin.request(second + "/export")).includes(
        secretNote.note,
      ),
    );
    const [residue] =
      await db`select (select count(*)::int from aangan.reactions where check_in_id=${own.id}) as reactions,
      (select count(*)::int from aangan.write_receipts where retry_key=${retryNote} and
        (request_signature like '%private terrace%' or response_body::text like '%private terrace%')) as copies`;
    assert.equal(residue.reactions + residue.copies, 0);
    await admin.request(alerts, "POST", activate);
    await helper.request(privacy, "POST", { op: "stop", confirm: true });
    assert.equal(
      (await admin.request(privacy, "POST", { op: "review" })).devices,
      1,
    );
    await admin.request(privacy, "POST", { op: "stop", confirm: true });
    assert.equal(
      (await admin.request(privacy, "POST", { op: "review" })).devices,
      0,
    );
    const ended = (await helper.request(second)).tasks[0];
    assert.equal(ended.completionNote, "Chai tomorrow");
    assert.ok(ended.done);
    await admin.request(second + "/delete", "POST", { confirm: extra.name });
    await helper.request("session", "DELETE");
    await admin.request("session", "DELETE");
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
    const portal = databaseServer(supabase(url, key)).listen(4193, "127.0.0.1");
    t.after(() => portal.close());
    await once(portal, "listening");
    const entry = "http://127.0.0.1:4193/join/";
    const account = await browser.newPage({
      viewport: { width: 320, height: 720 },
    });
    account.setDefaultTimeout(7000);
    account.on("pageerror", (e) => console.log("Portal error", e.name));
    account.on("response", (res) => {
      if (res.status() >= 400)
        console.log("Account test", new URL(res.url()).pathname, res.status());
    });
    await account.goto(entry + "?access=signup");
    await account
      .getByLabel("Email", { exact: true })
      .fill("founder@aangan.test");
    await account.getByLabel("Password", { exact: true }).fill(password);
    await account.locator("#enter").click();
    await account.getByText(/check your inbox/i).waitFor();
    assert.equal(await account.getByText("Your households").isVisible(), false);
    assert.equal(await account.locator("#emailRow").isVisible(),false);
    assert.equal(await account.locator("#secret").inputValue(),"");
    await account.locator("#language").click();
    await account.getByRole("heading",{name:"अपना इनबॉक्स देखें"}).waitFor();
    await account.locator("#language").click();
    await account.locator("#retryEmail").click();
    assert.equal(await account.getByLabel("Email",{exact:true}).inputValue(),"founder@aangan.test");
    assert.equal(await account.locator("#secret").inputValue(),"");
    await account.goto(await mailLink("founder@aangan.test", "signup"));
    await account.getByText("Your households").waitFor();
    assert.ok(
      (await account.context().cookies()).some(
        (c) => c.httpOnly && c.name.startsWith("aangan-"),
      ),
    );
    await account.getByLabel("Your name in this household").fill("Aai");
    await account.getByLabel("Family relationship").selectOption("Mother");
    await account.getByText("🌻 Apna Ghar").click();
    await account.getByLabel("My view").selectOption("parent");
    await account.getByText("Create household").click();
    await account.getByText("Open dashboard").waitFor();
    assert.match(
      await account.locator("#members").innerText(),
      /Aai · Mother · parent · Admin/,
    );
    await account.getByText("Leave a note").click();
    await account.getByLabel("A note for everyone").fill("Chai is ready");
    await account.getByText("Share note", { exact: true }).click();
    await account.getByText("Note saved for your family.").waitFor();
    const relative = await browser.newPage({
      viewport: { width: 360, height: 760 },
    });
    relative.setDefaultTimeout(8000);
    await relative.goto(entry);
    await relative
      .getByLabel("Email", { exact: true })
      .fill("riya@aangan.test");
    await relative.getByLabel("Password", { exact: true }).fill(password);
    await relative.locator("#enter").click();
    const requestLink = await relative
      .getByLabel("My request link")
      .inputValue();
    await account.goto(requestLink);
    await account.getByText("Someone would like to join").waitFor();
    await account.getByText("Manage", { exact: true }).click();
    assert.equal(
      await account.getByLabel("Personal link or account ID").inputValue(),
      requestLink.split("=")[1],
    );
    await account.getByText("Create invitation").click();
    const familyLink = await account.locator("#links input").inputValue();
    const homesAfterInvite: string[] = [];
    relative.on("request", (req) => {
      if (
        req.method() === "GET" &&
        new URL(req.url()).pathname === "/api/v1/households"
      )
        homesAfterInvite.push("households");
    });
    await relative.goto(familyLink);
    await relative
      .getByLabel("Email", { exact: true })
      .fill("riya@aangan.test");
    await relative.getByLabel("Password", { exact: true }).fill(password);
    await relative.locator("#enter").click();
    const consent = relative.locator("#consent");
    await consent.getByLabel("Your name in this household").fill("Riya");
    assert.deepEqual(
      homesAfterInvite,
      [],
      "Go straight to the invitation instead of showing the create form",
    );
    assert.equal(await relative.locator("#create").count(), 0);
    await relative.getByRole("checkbox").check();
    const accepting = relative.waitForResponse(
      (res) =>
        res.url().endsWith("/accept") && res.request().method() === "POST",
      { timeout: 15000 },
    );
    await relative.getByText("Accept invitation").click();
    assert.equal((await accepting).status(), 200, "The invited person joined");
    await relative.getByText("Open dashboard").waitFor({ timeout: 15000 });
    await relative.getByText("Plan my first call").click();
    await relative.getByLabel("Today’s time in India").fill("19:00");
    await relative.getByText("Add to my plan").click();
    await relative.getByText("Added to your plan for 19:00 IST.").waitFor();
    await relative.close();
    await account.locator("#back").click();
    await account.locator("summary").click();
    assert.ok(await account.locator("#closeAccount").isDisabled());
    await account.locator("#otherDevices").click();
    await account.getByText(/Other devices will need/).waitFor();
    const started = account.waitForResponse((res) =>
      res.url().endsWith("/account/enroll"),
    );
    await account.locator("#factorToggle").click();
    assert.equal((await started).status(), 200);
    await account.locator("#setupKey").waitFor();
    assert.ok((await account.locator("#setupKey").innerText()).length > 8);
    await account.locator("#stopSetup").click();
    await account.waitForFunction(() =>
      document.querySelector("#factorToggle")?.matches(":not([hidden])"),
    );
    await account.getByText("Manage", { exact: true }).click();
    account.once("dialog", (d) => d.accept("🌻 Apna Ghar"));
    await account.locator("#delete").click();
    await account.getByText("Your households").waitFor();
    await account.locator("#logout").click();
    await account.getByRole("heading", { name: "Welcome back" }).waitFor();
    await account
      .getByLabel("Email", { exact: true })
      .fill("founder@aangan.test");
    await account.getByLabel("Password", { exact: true }).fill(password);
    await account.locator("#enter").click();
    await account.getByText("Your households").waitFor();
    await account.locator("summary").click();
    account.once("dialog", (d) => d.accept("DELETE"));
    await account.locator("#closeAccount").click();
    await account.getByText("Your account was deleted.").waitFor();
    const [count] =
      await db`select count(*)::int as total from auth.users where email='founder@aangan.test'`;
    assert.equal(count.total, 0);
    // No outbound delivery. Read only the disposable local Supabase mailbox.
    await account.goto(entry + "?access=recover");
    await account.getByLabel("Email", { exact: true }).fill("mira@aangan.test");
    await account.locator("#enter").click();
    await account.getByText(/check your inbox/i).waitFor();
    await account.getByText(/Check address or request a new link/).waitFor();
    assert.equal(await account.locator("#enter").isVisible(),false);
    await account.goto(await mailLink("mira@aangan.test", "recovery"));
    await account
      .getByRole("heading", { name: "Choose a new password" })
      .waitFor();
    const updated = crypto.randomUUID() + "Aa1!";
    await account.getByLabel("Password", { exact: true }).fill(updated);
    await account.locator("#enter").click();
    await account.getByText(/Password updated/).waitFor();
    const fresh = await signIn(url, key, "mira@aangan.test", updated);
    await fresh.signOut();
  },
);
