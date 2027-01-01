import { test, expect } from "@playwright/test";
test("Privacy explanations in both languages do not send sample data", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const requests: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/api/")) requests.push(req.url());
  });
  for (const lang of ["family", "parent&lang=hi"]) {
    await page.goto("/?start=" + lang + "#/settings");
    const section = page.locator("dialog .privacy");
    await section.locator("summary").click();
    await expect(section.locator("p")).toContainText(
      lang === "family" ? "this browser" : "ब्राउज़र",
    );
    await expect(section.locator("button")).toHaveCount(0);
    expect(
      await section.evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
    ).toBeTruthy();
  }
  expect(requests).toEqual([]);
});
