import { test, expect, type Page } from "@playwright/test";
test.use({
  viewport: { width: 320, height: 700 },
  hasTouch: true,
  isMobile: true,
  reducedMotion: "reduce",
});
async function fits(page: Page) {
  const panel = page.locator("dialog");
  expect(
    await panel.evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
  ).toBeTruthy();
}
test("a weekly family plan keeps a separate check mark for each day", async ({
  page,
}) => {
  await page.goto("/?start=parent#/calendar");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Pick up the prescriptions");
  await fits(page);
  await dialog.getByText("Add a plan").tap();
  await dialog.getByLabel("What’s planned?").fill("After chai");
  await dialog.getByLabel("Repeat").selectOption("weekly");
  const save = dialog.getByText("Add to demo");
  await expect(save).toBeDisabled();
  await dialog.getByRole("checkbox").check();
  await save.tap();
  const item = dialog.locator("article").filter({ hasText: "After chai" });
  await item.getByText("Mark done").tap();
  await expect(item).toContainText("Done by Ma");
  await dialog.getByLabel("Next week").tap();
  await expect(item).toBeVisible();
  await expect(item).not.toContainText("Done by");
  await dialog.getByText("Today", { exact: true }).tap();
  await expect(item).toContainText("Done by Ma");
  await item.getByText("Undo").tap();
  page.once("dialog", (d) => d.accept());
  await item.getByText("Remove series").tap();
  await expect(item).toHaveCount(0);
});
test("album re-encodes a photo, hides its source, and clears on reload", async ({
  page,
}) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/") || r.method() === "POST") calls.push(r.url());
  });
  await page.goto("/?start=parent#/album");
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Add photo").tap();
  const pixel = await page.evaluate(
    () => document.createElement("canvas").toDataURL().split(",")[1],
  );
  await dialog
    .locator("input[type=file]")
    .setInputFiles({
      name: "private.png",
      mimeType: "image/png",
      buffer: Buffer.from(pixel, "base64"),
    });
  await expect(dialog.locator(".dayPhoto")).toBeVisible();
  await fits(page);
  await dialog.getByLabel("Caption or short transcript").fill("The neem tree");
  await dialog.getByRole("checkbox").check();
  await dialog.getByText("Add to demo").tap();
  await dialog.getByText("View photo").tap();
  await expect(dialog.getByAltText("The neem tree")).toHaveAttribute(
    "src",
    /^blob:/,
  );
  await dialog.getByLabel("Close", { exact: true }).tap();
  await page
    .getByRole("button", { name: /Memory album/ })
    .first()
    .tap();
  await expect(dialog).toContainText("The neem tree");
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    "The neem tree",
  );
  await page.reload();
  await page
    .getByRole("button", { name: /Memory album/ })
    .first()
    .tap();
  await expect(dialog).not.toContainText("The neem tree");
  expect(calls).toEqual([]);
});
test("Hindi calendar and microphone refusal leave an accessible exit", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia: () => Promise.reject(new Error("denied")) },
    }),
  );
  await page.goto("/?start=parent&lang=hi");
  await page.getByRole("button", { name: /परिवार का कैलेंडर/ }).tap();
  await fits(page);
  await page.getByLabel("बंद करें").tap();
  await page.getByRole("button", { name: /यादों का ऐल्बम/ }).tap();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("आवाज़ भेजें").tap();
  await dialog.getByText("आवाज़ रिकॉर्ड करें").tap();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByText("रद्द करें").tap();
  await expect(dialog.getByText("फ़ोटो जोड़ें")).toBeVisible();
});
test("voice preview uses a real recorder, releases the source and allows replay", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Uses Chromium's synthetic stream");
  await page.addInitScript(() => {
    const ctx = new AudioContext();
    const target = ctx.createMediaStreamDestination();
    const osc = ctx.createOscillator();
    osc.connect(target);
    osc.start();
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getUserMedia: async () => {
          await ctx.resume();
          return target.stream;
        },
      },
    });
    Object.defineProperty(window, "trackState", {
      get: () => target.stream.getTracks()[0]?.readyState,
    });
  });
  await page.goto("/?start=family#/album");
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Voice note").tap();
  await dialog.getByText("Start recording").tap();
  await expect(dialog.getByText(/Stop recording.*14/)).toBeVisible();
  await dialog.getByText(/Stop recording/).tap();
  await expect(dialog.locator("audio")).toBeVisible();
  expect(await page.evaluate(() => Reflect.get(window, "trackState"))).toBe(
    "ended",
  );
  await dialog
    .getByLabel("Caption or short transcript")
    .fill("Hello from home");
  await dialog.getByRole("checkbox").check();
  await dialog.getByText("Add to demo").tap();
  await dialog.getByText("Listen", { exact: true }).tap();
  await expect(dialog.locator("audio")).toHaveAttribute("src", /^blob:/);
  page.once("dialog", (d) => d.accept());
  await dialog.getByText("Remove", { exact: true }).tap();
  await expect(dialog.locator("audio")).toHaveCount(0);
});
