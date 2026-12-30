import { test, expect, type Page } from "@playwright/test";
import { overdue, status, collision, ist } from "../src/features/calls/promise";
import { change, initial, expire } from "../src/family";
const switchTo = async (page: Page, name: string) => {
  const label = /Switch demo profile|डेमो प्रोफ़ाइल बदलें/;
  await page.getByLabel(label).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: new RegExp("^" + name) })
    .click();
};
test("handoff must be accepted by the intended person", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Pick up the prescriptions", { exact: true }).click();
  await page.getByText("Hand off", { exact: true }).click();
  await page.getByText("Ask Kabir", { exact: true }).click();
  await expect(
    page.getByLabel("Complete Pick up the prescriptions"),
  ).toBeVisible();
  await switchTo(page, "Kabir");
  await page.getByText("Pick up the prescriptions", { exact: true }).click();
  await page.getByText("Accept", { exact: true }).click();
  await page.getByLabel("Complete Pick up the prescriptions").click();
  await page.reload();
  await expect(
    page
      .getByText("Pick up the prescriptions", { exact: true })
      .locator("..")
      .locator(".."),
  ).toContainText("Kabir");
  await expect(
    page.locator(".done").filter({ hasText: "Pick up the prescriptions" }),
  ).toHaveCount(1);
});
test("decline, cancellation, expiry and completion preserve the owner", () => {
  const [pending] = change(initial.tasks[1], "offer", "Anaya", "Riya");
  expect(() => change(pending, "accept", "Kabir")).toThrow();
  for (const [action, by] of [
    ["decline", "Riya"],
    ["cancel", "Anaya"],
    ["complete", "Anaya"],
  ] as const) {
    const [next] = change(pending, action, by);
    expect(next.owner).toBe("Anaya");
    expect(next.offer).toBeUndefined();
    expect(() => change(next, "accept", "Riya")).toThrow();
  }
  pending.offer!.expires = 0;
  expect(() => change(pending, "accept", "Riya")).toThrow();
  const expired = expire({ ...initial, tasks: [pending] });
  expect(expired.tasks[0].owner).toBe("Anaya");
  expect(expired.tasks[0].offer).toBeUndefined();
});
test("add, filter, claim and reopen a task", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Add task").click();
  await page.getByLabel("What needs doing?").fill("Bring tea");
  await page.getByLabel("Responsible person").selectOption("");
  await page.getByText("Save task").click();
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await page.getByRole("button", { name: /^Unassigned/ }).click();
  await page.getByText("Bring tea", { exact: true }).click();
  await page.getByText("I’ll do it").click();
  await page.getByRole("button", { name: /^Mine/ }).click();
  await page.getByLabel("Complete Bring tea").click();
  await page.getByRole("button", { name: /^Done/ }).click();
  await page.getByLabel("Reopen Bring tea").click();
  await expect(page.getByText("Bring tea", { exact: true })).toHaveCount(0);
});
test("Hindi check-in, undo, and call acknowledgement on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  await switchTo(page, "Ma");
  await page.getByText("हिन्दी").click();
  await page.getByText("मैं ठीक हूँ", { exact: true }).click();
  await page.getByText("मुझे फ़ोन करें").click();
  await page.getByText("अनुरोध रद्द करें").click();
  await page.getByText("मुझे फ़ोन करें").click();
  await page.getByText("English").click();
  await switchTo(page, "Riya");
  await page.getByRole("button", { name: "Ma asked for a call" }).click();
  await page.getByText("I’ll do it").click();
  await switchTo(page, "Ma");
  await expect(page.getByText("Riya will call you.")).toBeVisible();
});
test("layouts fit from narrow phones to desktop", async ({ page }) => {
  await page.goto("/");
  for (const width of [320, 390, 620, 621, 820, 840, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
});

test("the family can look for gaps and choose a backup", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await page.getByRole("button", { name: /Needs a hand/ }).click();
  await expect(page.locator(".task")).toHaveCount(1);
  await expect(page.locator(".task")).toContainText("weekly groceries");
  await page.getByRole("button", { name: "Show tasks for Anaya" }).click();
  await expect(page.locator(".task")).toHaveCount(2);
  await page.getByText("Pick up the prescriptions", { exact: true }).click();
  await page.getByText("Hand off", { exact: true }).click();
  await expect(page.locator("dialog .member").first()).toContainText(
    "Ask Riya",
  );
  await page.getByText("Ask Riya", { exact: true }).click();
  await page.getByRole("button", { name: /Needs a hand/ }).click();
  await expect(page.locator(".task")).toHaveCount(2);
  await expect(page.locator(".task").first()).toContainText("Awaiting Riya");
});

test("task planning warns about conflicts and repeated errands", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Add task").click();
  await page.getByText("Book a ride", { exact: true }).click();
  await expect(page.getByLabel("What needs doing?")).toHaveValue("Book a ride");
  await page.getByLabel("Today’s time").fill("11:00");
  await page.getByText("Leave unassigned").click();
  await expect(page.getByLabel("Responsible person")).toHaveValue("");
  await page.getByLabel("What needs doing?").fill("Pick up the prescriptions");
  await expect(page.getByText(/Already planned for/)).toBeVisible();
});
test("find a family update by author and keyword", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Journal", exact: true }).click();
  await page.getByLabel("Updates by").selectOption("Kabir");
  await page.getByLabel("Search family updates").fill("flowers");
  await expect(page.getByText(/No matching/)).toBeVisible();
  await page.getByText("Clear filters").click();
  await expect(page.locator(".events li")).toHaveCount(3);
});
test("a parent can choose and edit a Hindi note before sharing", async ({
  page,
}) => {
  await page.goto("/");
  await switchTo(page, "Ma");
  await page.getByText("हिन्दी").click();
  await page.getByText("संदेश लिखें").click();
  await page.getByText("अब मैं घर पर हूँ।").click();
  await expect(page.locator("textarea")).toHaveValue("अब मैं घर पर हूँ।");
  await page.getByText("संदेश सहेजें").click();
  await switchTo(page, "अनाया");
  await expect(page.locator(".postcard")).toContainText("अब मैं घर पर हूँ।");
});

test("make time for a family moment without sharing the private note as a task", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByText("Send love", { exact: true }).click();
  await expect(page.getByText("Love sent", { exact: true })).toBeDisabled();
  await page.getByText("Make time together", { exact: true }).click();
  await expect(page.getByLabel("What would you like to do?")).toHaveValue(
    "Chai with Ma",
  );
  await page.getByText("Video call with Ma", { exact: true }).click();
  await page.getByLabel("Today’s time").fill("18:00");
  await page.getByText("Add to today’s plan", { exact: true }).click();
  await expect(
    page.locator(".task").filter({ hasText: "Video call with Ma" }).first(),
  ).toContainText("6:00 PM");
  await switchTo(page, "Ma");
  await expect(page.getByText(/Anaya sent love/)).toBeVisible();
  await expect(
    page.getByText("Video call with Ma", { exact: true }),
  ).toBeVisible();
});

test("a conversation starter is a draft until saved", async ({ page }) => {
  await page.goto("/");
  const prompt = page.locator(".conversation p");
  const first = await prompt.innerText();
  await page.getByLabel("Another question").click();
  await expect(prompt).not.toHaveText(first);
  await page.getByText("Plan a chat", { exact: true }).click();
  await expect(page.getByLabel("What would you like to do?")).not.toHaveValue(
    "Chai with Ma",
  );
  await page.getByLabel("Close", { exact: true }).click();
  await expect(page.locator(".task")).toHaveCount(5);
  await page.getByText("Make time together").click();
  await expect(page.getByLabel("What would you like to do?")).toHaveValue(
    "Chai with Ma",
  );
});
test("start as a parent in Hindi and write a memory", async ({ page }) => {
  await page.goto("/?start=parent&lang=hi");
  await page.getByText("जवाब लिखें").click();
  await expect(page.locator("textarea")).not.toHaveValue("");
  await page.locator("textarea").fill("आज छत पर धूप थी।");
  await page.getByText("संदेश सहेजें").click();
  await switchTo(page, "अनाया");
  await expect(page.locator(".postcard")).toContainText("आज छत पर धूप थी।");
});
test("family profiles link to the right plan and journal filters work", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Family", exact: true }).click();
  await page.locator(".people").getByText("Kabir").click();
  await page.getByText("View open tasks for Kabir").click();
  await expect(page.locator(".task")).toHaveCount(1);
  await page.getByRole("button", { name: "Journal", exact: true }).click();
  await page.getByText("Notes & love").click();
  await expect(page.locator(".events li")).toHaveCount(1);
});

test("family agrees a callback, transfers it and leaves a closing note", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.clock.setFixedTime(new Date("2026-12-30T05:15:00Z"));
  await page.goto("/");
  await switchTo(page, "Ma");
  await page.getByText("Please call me", { exact: true }).click();
  await switchTo(page, "Anaya");
  await page.getByRole("button", { name: "Ma asked for a call" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(/already have/)).toBeVisible();
  await expect(dialog.getByText("I’ll do it")).toBeDisabled();
  await dialog.getByText("30 min", { exact: true }).click();
  await expect(dialog.getByText(/11:15 AM IST/)).toBeVisible();
  await dialog.getByText("I’ll do it").click();
  await switchTo(page, "Ma");
  await page.getByText("Ask for another time").click();
  await switchTo(page, "Anaya");
  await page
    .locator(".priority button")
    .filter({ hasText: "New time requested" })
    .click();
  await dialog.getByText("Reschedule").click();
  await dialog.getByText("1 hour", { exact: true }).click();
  await dialog.getByText("Send new time").click();
  await switchTo(page, "Ma");
  await page.getByText("Works for me").click();
  await expect(page.locator(".callPost")).toContainText("11:45 AM IST");
  await switchTo(page, "Anaya");
  await page
    .locator(".priority button")
    .filter({ hasText: "Time agreed" })
    .click();
  await dialog.getByText("Hand off", { exact: true }).click();
  await dialog.getByText("Ask Kabir", { exact: true }).click();
  await switchTo(page, "Kabir");
  await page
    .locator(".priority button")
    .filter({ hasText: "Time agreed" })
    .click();
  await dialog.getByText("Accept", { exact: true }).click();
  await page
    .locator(".priority button")
    .filter({ hasText: "Time agreed" })
    .click();
  await dialog.getByText("We spoke").click();
  await dialog.locator("textarea").fill("Ma wants to try the new chai shop.");
  await dialog.getByText("Finish call").click();
  await switchTo(page, "Ma");
  await expect(
    page.getByText("Ma wants to try the new chai shop."),
  ).toBeVisible();
  await expect(page.getByText("Please call me", { exact: true })).toBeVisible();
});

test("a missed callback keeps its owner and the slot respects midnight in India", () => {
  const at = Date.parse("2026-12-31T18:35:00Z");
  const task = {
    id: "call",
    owner: "Riya",
    time: ist(at),
    call: true,
    callbackState: "confirmed" as const,
    title: "Call Ma",
    scheduledAt: new Date(at).toISOString(),
  };
  expect(task.time).toBe("00:05");
  expect(overdue(task, at - 1)).toBe(false);
  expect(overdue(task, at)).toBe(true);
  expect(task.owner).toBe("Riya");
  expect(overdue({ ...task, done: true }, at)).toBe(false);
  expect(status({ ...task, callbackState: "change" })).toBe(
    "New time requested",
  );
  expect(collision([task], "other", "Riya", at)).toEqual(task);
  expect(collision([task], "other", "Riya", at - 86400000)).toBeUndefined();
  expect(collision([task], "other", "Kabir", at)).toBeUndefined();
});
