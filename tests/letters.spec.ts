import { expect, test } from "@playwright/test";
import { taskTime, taskDay, type Task } from "../src/family";
import { coverage } from "../src/coverage";
test("letters survive later check-ins, with love on the right page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 660 });
  await page.goto("/?start=parent&lang=hi");
  await page.getByText("संदेश लिखें", { exact: true }).click();
  await page.locator("textarea").fill("उस दिन जयपुर में हल्की बारिश थी");
  await page.getByText("संदेश सहेजें").click();
  await page.getByText("मैं ठीक हूँ", { exact: true }).click();
  await page.goto("/?start=family");
  const book = page.getByRole("button", { name: "Letters from home" });
  await book.click();
  const dialog = page.getByRole("dialog");
  const search = dialog.getByRole("searchbox");
  await search.fill("बारिश");
  await expect(dialog.locator("blockquote")).toContainText("जयपुर");
  await dialog.getByText("Larger text").click();
  await expect(dialog.locator("blockquote")).toHaveClass("large");
  await dialog.getByText("Send love").click();
  await expect(dialog.locator("article")).toContainText("Anaya sent love");
  await expect(dialog.getByText("Love sent")).toBeDisabled();
  await search.fill("blue train");
  await expect(dialog.locator("article")).not.toContainText("Anaya sent love");
  await search.fill("missing words");
  await dialog.getByText("Show all letters").click();
  await dialog.getByText("Older", { exact: true }).click();
  await expect(dialog.locator("article")).toContainText("jasmine");
  await dialog.getByText("Newer", { exact: true }).click();
  await expect(dialog.locator("article")).toContainText("बारिश");
  expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(
    true,
  );
  await dialog.getByText("Write back").click();
  const draft = dialog.locator("textarea");
  await expect(draft).toHaveValue("");
  await draft.fill("private unsent words");
  await dialog.getByText("Back to letter").click();
  await dialog.getByText("Plan a call").click();
  await expect(page.locator("input[name=title]")).toHaveValue(
    "Call Ma for a chat",
  );
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    "private unsent words",
  );
  await page.goto("/?start=parent&lang=hi");
  await page.getByRole("button", { name: "घर की चिट्ठियाँ" }).click();
  await expect(dialog.locator("article")).toContainText("अनाया ने प्यार भेजा");
  await expect(dialog.getByText("Send love")).toHaveCount(0);
});
test("yesterday’s open call is not a conflict today", () => {
  const old: Task = {
    title: "Call home",
    id: "1",
    time: "09:15",
    scheduledAt: "2020-12-31T03:45:00Z",
    owner: "A",
  };
  expect(taskTime(old)).toContain("2020");
  expect(coverage([old], ["A"], "09:15")[0].clash).toBe(false);
  expect(coverage([old], ["A"], "09:15", taskDay(old))[0].clash).toBe(true);
});
