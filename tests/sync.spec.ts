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
    await parent.getByText("Install Aangan").click();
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
    await parent.context().setOffline(false);
    await expect(parent.getByText("Bring the jasmine")).toBeVisible();
    await parent.getByText("Please call me").click();
    await page.getByRole("button", { name: "Ma asked for a call" }).click();
    await page.getByText("I’ll do it").click();
    await expect(parent.getByText("Anaya will call you.")).toBeVisible();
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
    await expect(parent.evaluate(() => localStorage.length)).resolves.toBe(0);
  } finally {
    await Promise.allSettled([parent.close(), sibling.close()]);
    server.close();
    await storage.close();
  }
});
