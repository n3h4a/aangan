import { test, expect } from "@playwright/test";
import { daily, deeper, indiaDay } from "../src/memories";

test("a full cycle has distinct questions in each language", () => {
  expect(daily).toHaveLength(64);
  expect(deeper.cards).toHaveLength(24);
  for (const lang of [0, 1]) {
    const lines = [
      ...daily.map((m) => m.question[lang]),
      ...deeper.cards.map((pair) => pair[lang]),
    ];
    expect(new Set(lines).size).toBe(88);
    expect(lines.every((line) => line.endsWith("?"))).toBeTruthy();
  }
});
test("both roles roll over at midnight in India, with the same translation", async ({
  page,
}) => {
  const before = Date.parse("2026-10-05T18:29:50Z");
  await page.clock.install({ time: before });
  await page.goto("/");
  const prompt = page.locator(".conversation p");
  await expect(prompt).toHaveText(daily[indiaDay(before) % 64].question[0]);
  await page.clock.fastForward(32000);
  const today = daily[(indiaDay(before) + 1) % 64];
  await expect(prompt).toHaveText(today.question[0]);
  await page.getByLabel("Read question in Hindi").click();
  await expect(prompt).toHaveText(today.question[1]);
  await page.goto("/?start=parent&lang=hi");
  await expect(prompt).toHaveText(today.question[1]);
});
test("a sensitive question stays out of the shared plan", async ({ page }) => {
  await page.goto("/");
  const card = page.locator(".conversation");
  await page
    .getByLabel("Choose a topic")
    .selectOption({ label: "On the road" });
  const first = await card.locator("p").innerText();
  await card.getByText("Go deeper").click();
  const previous = await card.locator("p").innerText();
  await page.getByLabel("Another question").click();
  const privateQuestion = await card.locator("p").innerText();
  expect(privateQuestion).not.toBe(previous);
  await card.getByText("Back to memories").click();
  await expect(card.locator("p")).toHaveText(first);
  await card.getByText("Go deeper").click();
  await card.getByText("Plan a chat").click();
  await expect(page.locator("dialog")).toContainText(privateQuestion);
  await expect(page.locator('input[name="title"]')).toHaveValue(
    "Make time to talk",
  );
  await page.getByText("Add to today’s plan").click();
  await expect(page.locator("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    privateQuestion,
  );
  await page.reload();
  await expect(page.getByText("Make time to talk").first()).toBeVisible();
});
test("a parent can decline without leaving a draft", async ({ page }) => {
  await page.goto("/?start=parent&lang=hi");
  await page.getByText("मन की बात", { exact: true }).click();
  await page.getByText("जवाब लिखें").click();
  await expect(page.locator("textarea")).toHaveValue("");
  await page.locator("textarea").fill("सिर्फ़ मेरे लिए");
  await page.keyboard.press("Escape");
  await page.getByText("संदेश लिखें").click();
  await expect(page.locator("textarea")).toHaveValue("");
  await expect(page.locator(".memoryContext")).toHaveCount(0);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    "सिर्फ़ मेरे लिए",
  );
});
test("the courtyard invitation opens an editable six o’clock call for Kabir", async ({
  page,
}) => {
  await page.goto("/?start=family#chai");
  await expect(page.locator('input[name="title"]')).toHaveValue(
    "Chai call with Ma",
  );
  await expect(page.locator('input[name="time"]')).toHaveValue("18:00");
  await expect(page.locator('select[name="owner"]')).toHaveValue("Kabir");
  await page.getByText("Add to today’s plan").click();
  await expect(page.getByText("Chai call with Ma").first()).toBeVisible();
  await page.reload();
  await expect(page.locator("dialog")).toHaveCount(0);
});
test("daily links fit a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const role of ["family", "parent&lang=hi"]) {
    await page.goto("/?start=" + role + "#memories");
    const card = page.locator("#memories");
    await expect(card.locator("p")).toBeInViewport();
    await card.locator(".memoryActions button").last().click();
    const fits = await card.evaluate((el) => el.scrollWidth <= el.clientWidth);
    expect(fits).toBe(true);
  }
});
