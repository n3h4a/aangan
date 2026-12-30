import { expect, test } from "@playwright/test";
import axe from "axe-core";
declare global {
  interface Window {
    axe: typeof axe;
  }
}

for (const url of ["family", "parent", "parent&lang=hi"]) {
  test("Accessible dashboard · " + url, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?start=" + url);
    await page.getByRole("heading", { level: 1 }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.addScriptTag({ content: axe.source });
    const findings = await page.evaluate(async () => {
      const report = await window.axe.run(document, {
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
        },
      });
      return report.violations.map((v) => [
        v.id,
        v.nodes.slice(0, 6).map((n) => [n.target, n.failureSummary]),
      ]);
    });
    console.log("SCAN", url, JSON.stringify(findings));
    expect(findings).toEqual([]);
  });
}

test("a second tap cannot undo a call request and the plan stays within reach", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/?start=parent");
  const button = page.getByRole("button", {
    name: "Please call me",
    exact: true,
  });
  await expect(button).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Tab");
  await expect(page.getByText("Skip to main content")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  const box = await button.boundingBox();
  if (!box) throw Error("Missing call action");
  await button.click();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.getByText(/waiting for someone/)).toBeVisible();
  await page.getByRole("button", { name: "Cancel call request" }).click();
  await expect(button).toBeEnabled();
  await page.getByRole("button", { name: "See my plan" }).click();
  await expect(page.locator("#my-plan")).toBeFocused();
  await page.reload();
  await page.getByRole("button", { name: "Aangan", exact: true }).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByText("Skip to main content")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
});

test("Hindi and reading size survive reopening and remain usable on a small phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/?start=parent");
  await page.getByText("हिन्दी", { exact: true }).click();
  await page.getByText("बड़े अक्षर", { exact: true }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await expect(page.getByText("सामान्य अक्षर", { exact: true })).toBeVisible();
  await expect(page.locator(".dayList")).toContainText("सुबह 11:00");
  await expect(page.locator(".dayList")).not.toContainText("AM");
  for (const button of await page.locator(".parentChoices button").all()) {
    const [width, height, size] = await button.evaluate((el) => [
      el.clientWidth,
      el.clientHeight,
      parseFloat(getComputedStyle(el).fontSize),
    ]);
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(48);
    expect(size).toBeGreaterThanOrEqual(21);
  }
  const fits = () =>
    page.evaluate(() =>
      [
        document.documentElement,
        ...document.querySelectorAll(
          "dialog[open],.parentChoices button,.dayList li,.whatHelp button",
        ),
      ].every((d) => d.scrollWidth <= d.clientWidth + 1),
    );
  expect(await fits()).toBeTruthy();
  for (const label of ["संदेश लिखें", "थोड़ी मदद चाहिए"]) {
    await page.getByRole("button", { name: label }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await fits()).toBeTruthy();
    await page.keyboard.press("Escape");
  }
  await page.getByText("सामान्य अक्षर", { exact: true }).click();
  await page.getByText("English", { exact: true }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Larger text" })).toBeVisible();
});

test("the plan reader uses only a matching local voice on request and stops on navigation", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      value: class {
        constructor(public text: string) {}
      },
    });
    const engine = Object.assign(new EventTarget(), {
      getVoices: () => [
        { lang: "en-IN", localService: false },
        { lang: "hi-IN", localService: true },
      ],
      speak: (phrase: { text: string; lang: string }) => {
        document.body.dataset.spoken = phrase.lang + " " + phrase.text;
      },
      cancel: () => {
        delete document.body.dataset.spoken;
      },
    });
    Object.defineProperty(window, "speechSynthesis", { value: engine });
  });
  await page.goto("/?start=parent");
  await page.getByRole("heading", { level: 1 }).waitFor();
  await expect(page.getByText("Listen to my plan")).toHaveCount(0);
  await page.getByText("हिन्दी", { exact: true }).click();
  const reader = page.getByRole("button", { name: "मेरी योजना सुनें" });
  await expect(reader).toBeVisible();
  const body = page.locator("body");
  expect(await body.getAttribute("data-spoken")).toBeNull();
  await reader.click();
  await expect(body).toHaveAttribute("data-spoken", /hi-IN.*दवाइयाँ लाना/);
  expect(await body.getAttribute("data-spoken")).not.toContain("चमेली");
  await page.getByText("रोकें", { exact: true }).click();
  expect(await body.getAttribute("data-spoken")).toBeNull();
  await reader.click();
  await page.getByText("English", { exact: true }).click();
  await expect(body).not.toHaveAttribute("data-spoken", /.+/);
});

test("the family home shows one actionable commitment before the postcard on phones", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 690 });
  await page.goto("/?start=family");
  const first = page.locator(".nextTask");
  await expect(first).toBeInViewport({ ratio: 1 });
  await expect(first).toContainText("Pick up the prescriptions");
  await expect(
    page.locator(".task").filter({ hasText: "Pick up the prescriptions" }),
  ).toHaveCount(1);
  await first
    .getByRole("button", { name: "Complete Pick up the prescriptions" })
    .click();
  await expect(first).toContainText("Evening video call with Ma");
  await first.getByText("Evening video call with Ma").click();
  await expect(page.getByRole("dialog")).toBeVisible();
});
