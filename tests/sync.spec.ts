import { test, expect, type Page } from "@playwright/test";
import { once } from "node:events";
import { databaseServer } from "../api/server.ts";
import { embedded } from "../api/storage.ts";
import { mkdtemp } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { testAccounts } from "../api/identity.ts";

test("three signed-in dashboards converge after offline use and a lost write response", async ({
  page,
  browser,
}) => {
  test.setTimeout(90000);
  const accounts = testAccounts();
  const { storage } = await embedded(
    accounts,
    await mkdtemp(join(tmpdir(), "aangan-web-")),
  );
  const server = databaseServer(storage).listen(0, "127.0.0.1");
  const parent = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  const sibling = await browser.newPage({
    viewport: { width: 760, height: 880 },
  });
  for (const screen of [page, parent, sibling]) screen.setDefaultTimeout(10000);
  try {
    if (!server.listening) await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") throw Error("Missing port");
    const base = "http://127.0.0.1:" + address.port + "/join/";
    async function login(p: Page, name: string, url: string) {
      await p.goto(url);
      await p.getByLabel("Test code").fill(accounts.get(name)!);
      await p.getByRole("button", { name: "Sign in" }).click();
    }
    await login(page, "anaya", base);
    await page.getByLabel("New household name").fill("The courtyard");
    await page.getByText("Create household").click();
    async function invite(p: Page, user: string, role: string) {
      await page.getByLabel("Test account").selectOption(user);
      await page.getByLabel("Role").selectOption(role);
      await page.getByText("Create invitation").click();
      const link = await page.getByLabel("Link for " + user).inputValue();
      await login(p, user, link);
      await p.getByRole("checkbox").check();
      await p.getByText("Accept invitation").click();
      await p.getByText("Open dashboard").click();
      await expect(p.getByText(/Last sync/)).toBeVisible();
    }
    await invite(parent, "ma", "parent");
    await invite(sibling, "kabir", "helper");
    await page.getByText("Open dashboard").click();
    await expect(page.getByText(/Last sync/)).toBeVisible();
    await expect(page.getByText("Pick up the prescriptions")).toHaveCount(0);
    await page
      .getByRole("button", { name: /Family calendar/ })
      .first()
      .click();
    const planDialog = page.getByRole("dialog");
    await planDialog.getByText("Add a plan").click();
    await planDialog.getByLabel("What’s planned?").fill("Chai on the terrace");
    await planDialog.getByLabel("Repeat").selectOption("daily");
    await planDialog.getByRole("checkbox").check();
    await planDialog.getByText("Share with family").click();
    await expect(planDialog.getByText("Chai on the terrace")).toBeVisible();
    await planDialog.getByLabel("Close", { exact: true }).click();
    await parent.getByRole("button", { name: /Family calendar/ }).click();
    const sharedDay = parent.getByRole("dialog");
    await expect(sharedDay).toContainText("Chai on the terrace");
    await sharedDay.getByText("Mark done").click();
    await expect(sharedDay).toContainText("Done by");
    await sharedDay.getByLabel("Close", { exact: true }).click();
    await parent.getByRole("button", { name: /Memory album/ }).click();
    await sharedDay.getByText("Add photo").click();
    const photo = await parent.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 700;
      c.height = 600;
      const ctx = c.getContext("2d")!;
      for (let i = 0; i < 800; i++) {
        ctx.fillStyle = i % 2 ? "#fbba84" : "#215c49";
        ctx.fillRect(i, 0, 1, 600);
      }
      return c.toDataURL().split(",")[1];
    });
    await sharedDay.locator("input[type=file]").setInputFiles({
      name: "sample.png",
      mimeType: "image/png",
      buffer: Buffer.from(photo, "base64"),
    });
    await expect(sharedDay.locator(".dayPhoto")).toBeVisible();
    await sharedDay
      .getByLabel("Caption or short transcript")
      .fill("Paper lanterns");
    await sharedDay.getByRole("checkbox").check();
    await sharedDay.getByText("Share with family").click();
    await expect(sharedDay).toContainText("Paper lanterns");
    await page
      .getByRole("button", { name: /Memory album/ })
      .first()
      .click();
    await planDialog.getByText("View photo").click();
    await expect(planDialog.getByAltText("Paper lanterns")).toBeVisible();
    await expect(planDialog.getByText("Remove", { exact: true })).toHaveCount(
      0,
    );
    await planDialog.getByLabel("Close", { exact: true }).click();
    parent.once("dialog", (d) => d.accept());
    await sharedDay.getByText("Remove", { exact: true }).click();
    await expect(sharedDay.getByText("Paper lanterns")).toHaveCount(0);
    await sharedDay.getByLabel("Close", { exact: true }).click();
    await parent.getByRole("button", { name: /Family book/ }).click();
    await sharedDay.getByText("Write a story", { exact: true }).click();
    await sharedDay
      .getByLabel("Title", { exact: true })
      .fill("Our old terrace");
    await sharedDay
      .getByLabel("Your story", { exact: true })
      .fill("The mango tree grew beside the blue gate.");
    await parent.reload();
    await parent.getByRole("button", { name: /Family book/ }).click();
    await sharedDay.getByText("Resume draft").click();
    await expect(
      sharedDay.getByRole("textbox", { name: "Your story", exact: true }),
    ).toHaveValue("The mango tree grew beside the blue gate.");
    await sharedDay.getByRole("checkbox").check();
    await sharedDay.getByText("Share with family", { exact: true }).click();
    await expect(sharedDay.locator(".longStory")).toContainText("blue gate");
    await page.getByRole("button", { name: /Family book/ }).click();
    await planDialog.getByText("Our old terrace").click();
    await expect(planDialog.locator(".longStory")).toContainText("blue gate");
    await expect(planDialog.getByText("Edit page")).toHaveCount(0);
    await planDialog.getByLabel("Close", { exact: true }).click();
    parent.once("dialog", (d) => d.accept());
    await sharedDay.getByText("Remove page").click();
    await expect(sharedDay.getByText("Our old terrace")).toHaveCount(0);
    await sharedDay.getByLabel("Close", { exact: true }).click();
    await parent.getByText("Install Aangan").click();
    const guide = parent.getByRole("dialog");
    await expect(guide).toContainText("Shared family space");
    await expect(guide).not.toContainText("Demo");
    await expect(parent.getByText(/Reopening the shared plan/)).toBeVisible();
    await parent.getByLabel("Close").click();
    await parent.context().setOffline(true);
    await expect(parent.getByText(/Keep this tab open/)).toBeVisible();
    await expect(parent.getByText("Please call me")).toBeDisabled();
    await page.getByRole("button", { name: "Add task" }).click();
    await page.getByLabel("What needs doing?").fill("Bring the jasmine");
    await page.getByText("Save task").click();
    await expect(
      sibling.getByText("Bring the jasmine", { exact: true }),
    ).toBeVisible();
    await expect(parent.getByText("Bring the jasmine")).toHaveCount(0);
    const reconnect = performance.now();
    await parent.context().setOffline(false);
    await expect(parent.getByText("Bring the jasmine")).toBeVisible();
    console.log(
      "SYNC reconnect to visible change (ms)",
      Math.round(performance.now() - reconnect),
    );
    await parent.setViewportSize({ width: 320, height: 640 });
    await parent.getByRole("button", { name: "हिन्दी" }).click();
    await expect(parent.locator("html")).toHaveAttribute("lang", "hi");
    const call = parent.getByRole("button", { name: "मुझे फ़ोन करें" });
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    let requests = 0;
    await parent.route("**/check-ins", async (route) => {
      requests++;
      const result = await route.fetch();
      await pending;
      await route.fulfill({ response: result });
    });
    try {
      await call.focus();
      await parent.keyboard.press("Enter");
      await expect.poll(() => requests).toBe(1);
      await expect(call).toBeDisabled();
      await parent.keyboard.press("Enter");
      await expect(
        page.getByRole("button", { name: "Ma asked for a call" }),
      ).toBeVisible();
      expect(requests).toBe(1);
    } finally {
      release();
    }
    await expect(
      parent.getByRole("button", { name: "अनुरोध रद्द करें" }),
    ).toBeEnabled();
    await parent.unroute("**/check-ins");
    expect(
      await parent.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    await parent.getByRole("button", { name: "English" }).click();
    await page.getByRole("button", { name: "Ma asked for a call" }).click();
    await page.getByText("I’ll do it").click();
    await expect(parent.getByText("Anaya will call you.")).toBeVisible();
    await parent.getByRole("button", { name: "Works for me" }).click();
    await expect(page.locator(".priority")).toContainText("Time agreed");
    await page.getByText("Call Ma", { exact: true }).click();
    await page.getByText("Hand off", { exact: true }).click();
    await page.getByText("Ask Kabir").click();
    await sibling.getByText(/Anaya asked you to take over/).click();
    await sibling.getByText("Accept", { exact: true }).click();
    await expect(parent.getByText("Kabir will call you.")).toBeVisible();
    if (process.env.SYNC_SHOTS)
      await parent.screenshot({
        path: "docs/shared-parent.png",
        fullPage: true,
      });
    await expect(
      page.locator(".task").filter({ hasText: "Call Ma" }),
    ).toContainText("Kabir");
    await sibling.getByText("Bring the jasmine", { exact: true }).click();
    await expect(sibling.getByRole("dialog")).toBeVisible();
    await page.getByLabel("Complete Bring the jasmine").click();
    await expect(sibling.getByRole("dialog")).toHaveCount(0);
    await expect(sibling.locator(".done")).toContainText("Bring the jasmine");

    // Deliver the first write, then lose its response. The retry must reuse the same key.
    const keys: string[] = [];
    await parent.route("**/check-ins", async (route) => {
      keys.push(route.request().headers()["idempotency-key"]);
      if (keys.length === 1) {
        await route.fetch();
        await route.abort();
      } else await route.continue();
    });
    await parent.getByText("Write a note").click();
    await parent.locator("textarea").fill("The jasmine is blooming.");
    await parent.getByText("Save note").click();
    await expect.poll(() => keys.length, { timeout: 9000 }).toBe(2);
    expect(keys[0]).toBeTruthy();
    expect(keys[0]).toBe(keys[1]);
    await expect(page.getByText("The jasmine is blooming.")).toBeVisible();
    await page.getByText("Send love").click();
    await expect(parent.getByText(/Anaya sent love/)).toBeVisible();
    await page.getByLabel("Notifications").click();
    const inbox = page.getByRole("dialog");
    await expect(inbox.getByText(/left a note/)).toHaveCount(1);
    if (process.env.SYNC_SHOTS)
      await page.screenshot({ path: "docs/shared-inbox.png" });
    await expect(inbox.locator(".events time").first()).toContainText(
      "Recorded ·",
    );
    await inbox.getByText("Mark all as read").click();
    await expect(inbox.getByText("0 unread")).toBeVisible();
    await page.reload();
    await page.getByLabel("Notifications").click();
    await expect(page.getByText("0 unread")).toBeVisible();
    await sibling.getByLabel("Notifications").click();
    await expect(sibling.getByText("Mark all as read")).toBeVisible();
    const updates = sibling.getByRole("dialog").locator(".line");
    const note = updates.filter({ hasText: "left a note" });
    const reaction = updates.filter({ hasText: "sent love" });
    await note.getByText("Mark read").click();
    await expect(note).toBeVisible();
    await expect(note.getByText("Mark read")).toHaveCount(0);
    await expect(reaction.getByText("Mark read")).toBeVisible();
    await page.getByLabel("Close").click();
    await page.getByText("Manage household").click();
    await page.getByText("Manage", { exact: true }).click();
    page.once("dialog", (d) => d.accept());
    await page
      .locator("#members .line")
      .filter({ hasText: "Kabir" })
      .getByText("Remove")
      .click();
    await expect(sibling.getByLabel("Test code")).toBeVisible({
      timeout: 8000,
    });
    await expect(parent.getByText(/waiting for someone/)).toBeVisible();
    await page.getByText("Open dashboard").click();
    await page.getByRole("button", { name: "Ma asked for a call" }).click();
    await page.getByText("I’ll do it").click();
    await expect(parent.getByText("Anaya will call you.")).toBeVisible();
    await page
      .locator(".priority button")
      .filter({ hasText: "Awaiting reply" })
      .click();
    await page.getByText("We spoke", { exact: true }).click();
    await page
      .getByLabel("Leave a note for the household")
      .fill("Tea on Sunday");
    await page.getByText("Finish call", { exact: true }).click();
    await expect(parent.getByText("Tea on Sunday")).toBeVisible();
    await expect(parent.getByText("Please call me")).toBeEnabled();
    await page.reload();
    await expect(page.locator(".done").getByText("Call Ma")).toBeVisible();

    await parent.unroute("**/check-ins");
    // Exercise the signed-in history after a newer check-in takes the home slot.
    await parent.getByText("Write a note").click();
    await parent.locator("textarea").fill("First rain in Jaipur");
    await parent.route(
      "**/check-ins",
      (route) =>
        route.fulfill({ status: 400, json: { error: "invalid_text" } }),
      { times: 1 },
    );
    await parent.getByText("Save note").click();
    await expect(parent.getByRole("dialog").getByRole("alert")).toBeVisible();
    await expect(parent.locator("textarea")).toHaveValue(
      "First rain in Jaipur",
    );
    await parent.getByText("Save note").click();
    await expect(page.locator(".postcard")).toContainText(
      "First rain in Jaipur",
    );
    await page.getByRole("button", { name: "Letters from home" }).click();
    await page.locator("dialog input[type=search]").fill("jasmine");
    await expect(page.locator("dialog article")).toContainText(
      "The jasmine is blooming.",
    );
    await expect(page.locator("dialog article")).toContainText(
      "Anaya sent love",
    );
    await page.getByLabel("Close", { exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await parent.getByRole("button", { name: "I’m okay" }).click();
    await expect(page.locator(".postcard")).toContainText("doing well");
    await page.getByRole("button", { name: "Letters from home" }).click();
    await page.getByRole("dialog").getByText("Send love").click();
    await parent.getByRole("button", { name: "Letters from home" }).click();
    await expect(parent.locator("dialog article")).toContainText(
      "Anaya sent love",
    );
    await expect(parent.locator("dialog article")).toContainText(
      "First rain in Jaipur",
    );
    await parent.getByLabel("Close", { exact: true }).click();
    await expect(parent.getByRole("dialog")).toHaveCount(0);
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Close" })
      .click();
    await parent.getByRole("button", { name: /Ask for a hand/ }).click();
    await parent
      .getByRole("dialog")
      .getByText("A ride", { exact: true })
      .click();
    await parent.getByRole("dialog").getByText("Ask my family").click();
    await page.locator(".helpBoard").getByText("I can help").click();
    await page.getByText("Confirm my time").click();
    await expect(parent.locator(".helpBoard")).toContainText("Anaya");
    await page.locator(".helpBoard").getByText("My task").click();
    await page.getByRole("dialog").getByText("Mark done").click();
    await expect(parent.locator(".helpBoard")).toContainText("Done");
    // Privacy controls only fetch after opening, and never erase on a first tap.
    await parent.getByRole("button", { name: "Household settings" }).click();
    const controls = parent.locator("dialog .privacy");
    await controls.locator("summary").click();
    const rain = controls
      .locator("li")
      .filter({ hasText: "First rain in Jaipur" });
    await rain.getByText("Remove this entry").click();
    await rain.getByText("Go back").click();
    await expect(rain).toBeVisible();
    await rain.getByText("Remove this entry").click();
    await rain.getByText("Yes, remove it").click();
    await expect(
      controls.getByText("Entry removed from this household."),
    ).toBeVisible();
    await expect(rain).toHaveCount(0);
    await expect(controls.getByText(/The jasmine is blooming/)).toBeVisible();
    expect(
      await parent
        .locator("dialog")
        .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
    ).toBeTruthy();
    await parent.getByLabel("Close", { exact: true }).click();
    await parent.reload();
    await expect(parent.getByText(/Last sync/)).toBeVisible();
    await parent.getByRole("button", { name: "Household settings" }).click();
    await controls.locator("summary").click();
    await expect(controls.getByText(/The jasmine is blooming/)).toBeVisible();
    await expect(rain).toHaveCount(0);
    await parent.getByLabel("Close", { exact: true }).click();
    const snapshot = parent.waitForResponse((response) =>
      /\/api\/v1\/households\/[\da-f-]+$/.test(response.url()),
    );
    await parent.getByRole("button", { name: "Refresh" }).click();
    expect((await snapshot).headers()["cache-control"]).toContain("no-store");
    await auditCache(parent);
    await parent.getByRole("button", { name: /Family book/ }).click();
    await sharedDay.getByText("Write a story", { exact: true }).click();
    await sharedDay
      .getByLabel("Title", { exact: true })
      .fill("Only on this tab");
    await sharedDay.getByText("Keep for later").click();
    await sharedDay.getByLabel("Close", { exact: true }).click();
    expect(
      await parent.evaluate(() => sessionStorage.getItem("aangan.draft.live")),
    ).toContain("Only on this tab");
    await parent.context().setOffline(true);
    await expect(parent.getByText("Please call me")).toBeDisabled();
    await parent.getByRole("button", { name: "Household settings" }).click();
    await parent.getByRole("button", { name: "Sign out" }).click();
    await expect(parent.getByRole("status")).toContainText("Signed out");
    await expect(parent.getByText("The courtyard")).toHaveCount(0);
    await expect(parent.getByText(/jasmine is blooming/)).toHaveCount(0);
    expect(
      await parent.evaluate(() => [localStorage.length, sessionStorage.length]),
    ).toEqual([0, 0]);
    await parent.context().setOffline(false);
    await parent.reload();
    await expect(parent.getByLabel("Test code")).toBeVisible();
    await login(parent, "kabir", base);
    await expect(parent.getByLabel("New household name")).toBeVisible();
    await expect(parent.getByText("The courtyard")).toHaveCount(0);
  } finally {
    await Promise.allSettled([parent.close(), sibling.close()]);
    server.close();
    await storage.close();
  }
});

async function auditCache(page: Page) {
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  const audit = await page.evaluate(async () => {
    const { session, id } = JSON.parse(sessionStorage.getItem("aangan.live")!);
    const markers = [
      session.token,
      id,
      "The courtyard",
      "The jasmine is blooming.",
      "First rain in Jaipur",
      "Bring the jasmine",
      "Tea on Sunday",
      "Our old terrace",
      "The mango tree grew beside the blue gate.",
      "Paper lanterns",
      "Chai on the terrace",
    ];
    let entries = 0;
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) {
        const url = new URL(request.url);
        if (
          url.origin !== location.origin ||
          !url.pathname.startsWith("/app/") ||
          url.search
        )
          return "unexpected URL";
        const response = await cache.match(request);
        if (!response) return "missing response";
        const body = await response.text();
        if (
          markers.some((value) =>
            [name, request.url, body].some((part) => part.includes(value)),
          )
        )
          return "private content";
        entries++;
      }
    }
    return entries > 0 ? "clean" : "empty";
  });
  expect(audit).toBe("clean");
}
