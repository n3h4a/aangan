import { test, expect } from "@playwright/test";
import { calendarFile, dates, todayInIndia } from "../src/reminders";
import { todayNeeds, topics } from "../src/help";

test("a parent asks in Hindi, another check-in does not hide it, and the family follows through", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto("/?start=parent&lang=hi#help");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("घरवालों से पूछें")).toBeDisabled();
  await dialog.getByText("फ़ोन या ऐप", { exact: true }).click();
  await expect(dialog.locator("blockquote")).toContainText("फ़ोन");
  expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(
    true,
  );
  await dialog.getByText("घरवालों से पूछें").click();
  await expect(page.locator(".helpBoard")).toContainText("अभी जवाब नहीं आया");
  await page.getByText("मैं ठीक हूँ", { exact: true }).click();
  await page.goto("/?start=family");
  const card = page.locator(".helpBoard");
  await card.getByText("I can help").click();
  await dialog.getByText("Confirm my time").click();
  await expect(card).toContainText("Anaya");
  await page.goto("/?start=parent&lang=hi");
  await expect(card).toContainText("अनाया");
  await page.goto("/?start=family");
  await card.getByText("My task").click();
  await dialog.getByText("Mark done").click();
  await page.goto("/?start=parent&lang=hi");
  await expect(card).toContainText("हो गया");
  await page.getByRole("button", { name: /थोड़ी मदद चाहिए/ }).click();
  await expect(
    dialog.getByRole("button", { name: /फ़ोन या ऐप/ }),
  ).toBeDisabled();
});
test("request cards only recognise today's exact phrases", () => {
  const at = Date.parse("2028-03-11T18:29:00Z");
  const item = {
    id: "abc",
    body: topics[2].hindi,
    hearts: [],
    author: "Ma",
    at,
  };
  const day = Math.floor((at + 19800000) / 86400000);
  expect(todayNeeds([item], [], day)).toHaveLength(1);
  expect(todayNeeds([item], [], day + 1)).toHaveLength(0);
  expect(todayNeeds([{ ...item, body: "Grocery list" }], [], day)).toHaveLength(
    0,
  );
});
test("recurrences keep Indian time, including short months and midnight", () => {
  const monthly = dates("2028-01-31", "00:10", "Monthly");
  expect(monthly.map((d) => todayInIndia(d.getTime())).slice(0, 4)).toEqual([
    "2028-01-31",
    "2028-02-29",
    "2028-03-31",
    "2028-04-30",
  ]);
  const text = calendarFile(monthly, 1, "test-1");
  expect(text).toContain("DTSTART:20280130T184000Z");
  expect(text).toContain("RDATE:20280228T184000Z");
  expect(text.match(/RDATE:/g)).toHaveLength(11);
  expect(text).not.toContain("Ma ·");
  expect(dates("2028-01-01", "06:00", "Weekly")[1].toISOString()).toBe(
    "2028-01-08T00:30:00.000Z",
  );
});
test("personal calendars are opt-in and leave the shared plan alone", async ({
  page,
}) => {
  await page.goto("/?start=family#routine");
  const modal = page.getByRole("dialog");
  await modal.getByLabel("First date in India").fill("2045-03-31");
  await modal.getByLabel("Repeat").selectOption("Monthly");
  await expect(modal.getByText(/12 dates/)).toBeVisible();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    modal.getByText("Download calendar file").click(),
  ]);
  expect(file.suggestedFilename()).toBe("aangan-reminder.ics");
  await expect(page.locator(".task")).toHaveCount(5);
});
