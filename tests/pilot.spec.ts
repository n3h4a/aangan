import { test, expect } from "@playwright/test";
test.use({
  viewport: { width: 320, height: 710 },
  hasTouch: true,
  isMobile: true,
  reducedMotion: "reduce",
});
test("the practice round follows an actual call and new note without sending or saving them", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (q) => {
    if (q.url().includes("/api/") || q.method() !== "GET")
      requests.push(q.url());
  });
  await page.clock.setFixedTime(new Date("2026-12-30T05:15:00Z"));
  await page.goto("/?pilot=practice", { waitUntil: "domcontentloaded" });
  const start = page.getByRole("button", { name: "Start as Ma" });
  await expect(start).toBeDisabled();
  await page.evaluate(() =>
    localStorage.setItem("aangan.preview.v1", "untouched"),
  );
  await page.getByRole("checkbox").check();
  await start.tap();
  const panel = page.locator(".pilGuide");
  await expect(panel).toContainText("1 / 5");
  await page.getByText("Please call me", { exact: true }).tap();
  await panel.getByText("Play as Anaya").tap();
  await page.getByRole("button", { name: "Ma asked for a call" }).tap();
  await page.getByRole("dialog").getByText("30 min", { exact: true }).tap();
  await page.getByRole("dialog").getByText("I’ll do it").tap();
  await panel.getByText("Play as Ma").tap();
  await page.getByText("Works for me", { exact: true }).tap();
  await expect(panel).toContainText("4 / 5");
  await page.getByText("Write a note", { exact: true }).first().tap();
  await page.locator("textarea").fill("Two cups are ready");
  await page.getByText("Save note", { exact: true }).tap();
  await panel.getByText("Play as Anaya").tap();
  await expect(page.locator(".postcard")).toContainText("Two cups are ready");
  await page.getByText("Send love", { exact: true }).tap();
  await expect(panel).toContainText("First reply");
  await panel.getByText("Finish & clear").tap();
  await expect(start).toBeDisabled();
  await expect(page.getByText("Two cups are ready")).toHaveCount(0);
  expect(
    await page.evaluate(() => localStorage.getItem("aangan.preview.v1")),
  ).toBe("untouched");
  expect(requests).toEqual([]);
});
test("Hindi practice respects withdrawal and keeps the demo separate", async ({
  page,
}) => {
  await page.goto("/?pilot=practice&lang=hi", {
    waitUntil: "domcontentloaded",
  });
  await page.getByRole("checkbox").check();
  await page.getByText("माँ बनकर शुरू करें").tap();
  await page.getByText("मुझे फ़ोन करें", { exact: true }).tap();
  await expect(page.locator(".pilGuide")).toContainText("2 / 5");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBeTruthy();
  await page.getByText("रोकें और मिटाएँ").tap();
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  expect(
    await page.evaluate(() => localStorage.getItem("aangan.preview.v1")),
  ).toBeNull();
});
test("cohort counts matched exchanges once per household and supports withdrawal", async ({
  page,
}) => {
  await page.goto("/?pilot=review", { waitUntil: "domcontentloaded" });
  const form = page.locator("form");
  const consent = form.getByRole("checkbox");
  const tasks = form.locator("select");
  const totals = page.locator(".pilTotals");
  await expect(totals.locator("h2")).toHaveText(["0 / 0", "0 / 0"]);
  await expect(tasks).toHaveCount(2);
  await consent.check();
  await tasks.nth(2).selectOption("1");
  await tasks.nth(3).selectOption("3");
  await form.getByText("Record visit", { exact: true }).tap();
  await expect(totals.locator("h2")).toHaveText(["0 / 1", "0 / 0"]);
  await consent.check();
  await tasks.nth(3).selectOption("2");
  await form.locator("input[type=number]").fill("42");
  await form.getByText("Update visit", { exact: true }).tap();
  await expect(totals).toContainText("42 sec");
  await tasks.nth(1).selectOption({ label: "2" });
  await expect(tasks.nth(1)).toHaveValue("1");
  await consent.check();
  for (let i = 2; i < 7; i++) await tasks.nth(i).selectOption("1");
  await form.locator("summary").tap();
  await tasks.nth(7).selectOption("2");
  await form.getByText("Record visit", { exact: true }).tap();
  await expect(totals.locator("h2")).toHaveText(["1 / 1", "1 / 1"]);
  await expect(page.getByText(/Shared actions in both weeks/)).toContainText(
    "1 home",
  );
  await page.getByText(/Review all recorded/).tap();
  await expect(page.locator("article")).toHaveCount(2);
  await expect(page.locator("article").last()).toContainText(
    "TalkBack · Failed",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBeTruthy();
  page.once("dialog", (d) => d.accept());
  await page.getByText("Remove home 1").tap();
  await expect(totals.locator("h2")).toHaveText(["0 / 0", "0 / 0"]);
  await expect(page.locator("article")).toHaveCount(0);
});
