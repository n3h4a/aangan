import { test, expect } from "@playwright/test";
test("two people can take turns in Hindi without recording a story", async ({
  page,
}) => {
  await page.goto("/?start=parent&lang=hi#memories");
  const card = page.locator(".conversation");
  const q = await card.locator("p").innerText();
  const before = await page.evaluate(() => JSON.stringify(localStorage));
  await card.getByText("बारी-बारी से खेलें").click();
  await expect(card.locator("p")).toHaveText(q);
  await card.getByText("अगला", { exact: true }).click();
  await expect(card.getByText(/सुनने वाले की बारी/)).toBeVisible();
  await card.getByText("अगला", { exact: true }).click();
  await card.getByText("पूरा हुआ").click();
  await expect(card.locator("p")).toHaveText(q);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(before);
});
