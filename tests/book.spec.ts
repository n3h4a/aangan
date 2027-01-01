import { test, expect } from "@playwright/test";
test.use({
  viewport: { width: 320, height: 710 },
  hasTouch: true,
  isMobile: true,
  reducedMotion: "reduce",
});
test("write, revise, keep and remove a story with no demo API traffic", async ({
  page,
  browserName,
}) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/") || r.method() === "POST")
      requests.push(r.url());
  });
  await page.goto("/?start=family#/book");
  const box = page.getByRole("dialog");
  await box.getByText("Write a story", { exact: true }).tap();
  await box.getByLabel("Title", { exact: true }).fill("The last bus home");
  const prose = "We rode past the old cinema. ".repeat(120);
  const editor = box.getByRole("textbox", { name: "Your story", exact: true });
  await editor.fill(prose);
  await expect(editor).toHaveValue(prose);
  if (browserName === "chromium") {
    const prompts: string[] = [];
    page.once("dialog", (d) => {
      prompts.push(d.type());
      return d.dismiss();
    });
    await page.keyboard.press("Escape");
    await expect.poll(() => prompts).toEqual(["confirm"]);
    await expect(box).toBeVisible();
    await expect(editor).toBeVisible();
    await expect(editor).toHaveValue(prose);
  }
  const share = box.getByText("Add to demo", { exact: true });
  await expect(share).toBeDisabled();
  await box.getByRole("checkbox").check();
  await share.tap();
  await expect(box.locator(".longStory")).toContainText(prose.trim());
  await box.getByText("Edit page").tap();
  await box.getByLabel("Title", { exact: true }).fill("The night bus");
  await box.getByRole("checkbox").check();
  await share.tap();
  await box.getByText("Make a keepsake").tap();
  await box.getByLabel(/Dedication/).fill("For Aai");
  await expect(
    box.getByRole("button", { name: "Print this page" }),
  ).toBeDisabled();
  await box.getByRole("checkbox").check();
  await expect(
    box.getByRole("button", { name: "Print this page" }),
  ).toBeEnabled();
  if (browserName === "chromium") {
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".bookPrint")).toBeVisible();
    await expect(page.locator("#root")).toBeHidden();
    await expect(page.locator(".bookPrint")).toContainText("The night bus");
    await expect(page.locator(".bookPrint")).not.toContainText(
      "The blue biscuit tin",
    );
    await page.emulateMedia({ media: "screen" });
  }
  await box.getByText("Cancel", { exact: true }).tap();
  await expect(box).not.toContainText("For Aai");
  await box.getByText("Back to book").tap();
  await box.getByRole("searchbox").fill("night");
  await box.locator(".bookRow").tap();
  page.once("dialog", (d) => d.accept());
  await box.getByText("Remove page").tap();
  await expect(box).not.toContainText("The night bus");
  expect(
    await page.evaluate(() => JSON.stringify([localStorage, sessionStorage])),
  ).not.toContain("The night bus");
  expect(requests).toEqual([]);
});
test("a recipe becomes a checkable guide with local progress", async ({
  page,
}) => {
  await page.goto("/?start=parent");
  await page.getByRole("button", { name: /Family book/ }).tap();
  const d = page.getByRole("dialog");
  await d.getByText("Add a recipe", { exact: true }).tap();
  await d.getByLabel("Title", { exact: true }).fill("Cucumber chaat");
  await d.getByLabel(/Ingredients/).fill("Cucumber\nLime");
  await d.getByLabel(/Method/).fill("Slice.\nSqueeze.");
  await d.getByLabel(/Method/).blur();
  await expect(d.getByLabel("Title", { exact: true })).toHaveValue(
    "Cucumber chaat",
  );
  await expect(d.getByLabel(/Ingredients/)).toHaveValue("Cucumber\nLime");
  await expect(d.getByLabel(/Method/)).toHaveValue("Slice.\nSqueeze.");
  await d.getByRole("checkbox").check();
  await expect(d.getByRole("checkbox")).toBeChecked();
  await expect(d.getByText("Add to demo")).toBeEnabled();
  await d.getByText("Add to demo").tap();
  await d.getByRole("checkbox").first().check();
  await expect(d).toContainText("1 / 4");
  await d.getByText("Clear checks").tap();
  await expect(d).toContainText("0 / 4");
  await d.getByText("Back to book").tap();
  await d.getByRole("button", { name: "Recipe", exact: true }).tap();
  await expect(d.locator(".bookRow")).toHaveCount(2);
  await page.reload();
  await page.getByRole("button", { name: /Family book/ }).tap();
  await expect(d).not.toContainText("Cucumber chaat");
});
test("the book switches languages without translating or losing a draft", async ({
  page,
}) => {
  await page.goto("/?start=parent&lang=hi#/book");
  const box = page.getByRole("dialog");
  await expect(box).toHaveAttribute("lang", "hi");
  for (const code of ["mr", "bn", "en"]) {
    await box.locator(".bookLanguage select").selectOption(code);
    await expect(box).toHaveAttribute("lang", code);
    expect(
      await box.evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
    ).toBeTruthy();
  }
  await box.getByText("Write a story").tap();
  await box.getByLabel("Title", { exact: true }).fill("আমার বাড়ি");
  await box.getByLabel("Written in").selectOption("bn");
  await box.getByLabel("Your story", { exact: true }).fill("বাগানের পেয়ারা");
  await box.locator(".bookLanguage select").selectOption("mr");
  await box.getByRole("checkbox").check();
  await box.getByText("डेमोमध्ये जोडा").tap();
  await expect(box.locator(".longStory")).toHaveAttribute("lang", "bn");
  await expect(box.locator(".longStory")).toHaveText("বাগানের পেয়ারা");
  await box.getByLabel("बंद करा", { exact: true }).tap();
  await page.getByRole("button", { name: /परिवार की किताब/ }).tap();
  await expect(box).toHaveAttribute("lang", "mr");
});

test("recover after refresh without restoring consent or sharing a draft", async ({
  page,
}) => {
  await page.goto("/?start=family#/book");
  const box = page.getByRole("dialog");
  await box.getByText("Write a story", { exact: true }).tap();
  await box.getByLabel("Title", { exact: true }).fill("The mango tree");
  const story = box.getByRole("textbox", { name: "Your story", exact: true });
  await story.fill("Under the mango tree we read our letters.");
  await box.getByRole("checkbox").check();
  await expect(box.getByText(/Draft saved in this tab/)).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: /Family book/ })
    .first()
    .tap();
  await expect(box.getByText("Write a story", { exact: true })).toBeDisabled();
  await expect(box).not.toContainText("The mango tree");
  await box.getByText("Resume draft").tap();
  await expect(story).toHaveValue("Under the mango tree we read our letters.");
  await expect(box.getByRole("checkbox")).not.toBeChecked();
  await box.getByText("Keep for later").tap();
  await box.getByText("Resume draft").tap();
  await box.getByRole("checkbox").check();
  await box.getByText("Add to demo", { exact: true }).tap();
  await expect(box.locator(".longStory")).toContainText("Under the mango tree");
  expect(
    await page.evaluate(() => JSON.stringify([localStorage, sessionStorage])),
  ).not.toContain("Under the mango tree");
});
test("draft opt-out, deletion, expiry and profile isolation", async ({
  page,
}) => {
  const open = "/?start=family#/book";
  await page.goto(open);
  const box = page.getByRole("dialog");
  const stored = () =>
    page.evaluate(() => sessionStorage.getItem("aangan.draft.demo.Anaya"));
  await box.getByText("Add a recipe", { exact: true }).tap();
  await box.getByText("Turn off autosave").tap();
  await box.getByLabel("Title", { exact: true }).fill("Aloo paratha");
  await expect(box.getByRole("alert")).toContainText("No recovery copy");
  expect(await stored()).toBeNull();
  await box.getByText("Turn on autosave").tap();
  await box.getByText("Keep for later").tap();
  await page.goto("/?start=parent#/book");
  await expect(box.getByText("Write a story", { exact: true })).toBeVisible();
  await expect(box.getByText("Resume draft")).toHaveCount(0);
  await page.goto(open);
  await box.getByText("Resume draft").tap();
  await expect(box.getByLabel("Title", { exact: true })).toHaveValue(
    "Aloo paratha",
  );
  await box.getByText("Keep for later").tap();
  page.once("dialog", (d) => d.accept());
  await box.getByText("Delete draft").tap();
  await expect(box.getByText("Resume draft")).toHaveCount(0);
  expect(await stored()).toBeNull();
  await box.getByText("Write a story", { exact: true }).tap();
  await box.getByLabel("Title", { exact: true }).fill("Old draft");
  await box.getByText("Keep for later").tap();
  await page.evaluate(() => {
    const k = "aangan.draft.demo.Anaya";
    const saved = JSON.parse(sessionStorage.getItem(k)!);
    saved.saved -= 7200001;
    sessionStorage.setItem(k, JSON.stringify(saved));
  });
  await page.reload();
  await page
    .getByRole("button", { name: /Family book/ })
    .first()
    .tap();
  await expect(box.getByText("Write a story", { exact: true })).toBeEnabled();
  expect(await stored()).toBeNull();
});

test("blocked recovery storage never reports a saved draft", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const store = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("aangan.draft."))
        throw new DOMException("No space", "QuotaExceededError");
      return store.call(this, key, value);
    };
  });
  await page.goto("/?start=family#/book");
  const box = page.getByRole("dialog");
  await box.getByText("Write a story", { exact: true }).tap();
  await box.getByLabel("Title", { exact: true }).fill("Rain");
  await box
    .getByRole("textbox", { name: "Your story", exact: true })
    .fill("We waited under the neem tree.");
  await expect(box.getByRole("alert")).toContainText("No recovery copy");
  await expect(box.getByText("Keep for later")).toHaveCount(0);
  await expect(box.getByText(/Draft saved in this tab/)).toHaveCount(0);
  await box.getByRole("checkbox").check();
  await box.getByText("Add to demo", { exact: true }).tap();
  await expect(box.locator(".longStory")).toContainText("neem tree");
});
