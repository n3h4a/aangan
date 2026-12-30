import { test, expect } from "@playwright/test";
import { buildPlan } from "../src/features/tasks/plan";
import { routeFor } from "../src/app/router";
import { initialPopup } from "../src/app/dialogs";
import { readTask, readNote } from "../src/lib/forms";
import { translator } from "../src/locales";
import english from "../src/locales/en.json" with { type: "json" };
import hindi from "../src/locales/hi.json" with { type: "json" };

test("language catalogs have identical keys and named values", () => {
  expect(Object.keys(hindi).sort()).toEqual(Object.keys(english).sort());
  const variables = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
  for (const [key, value] of Object.entries(english)) {
    const translation = hindi[key as keyof typeof hindi];
    expect(translation.trim(), key).toBeTruthy();
    expect(variables(translation), key).toEqual(variables(value));
  }
  expect(translator(true)("callback", { owner: "रीमा" })).toContain("रीमा");
  expect(
    translator(false)("pendingOwner", { owner: "A", recipient: "B" }),
  ).toBe("A still has this. Waiting for B to say yes.");
});

test("plan projection keeps both parents distinct without transferring ownership", () => {
  const calls = ["Amma", "Aai"].map((name, i) => ({
    id: String(i),
    call: true,
    requestedBy: name,
    owner: null,
    title: "Call",
    time: "12:00",
  }));
  const handoff = {
    id: "3",
    owner: "Neha",
    title: "Cab",
    time: "09:00",
    offer: { to: "Riya", expires: Date.now() + 60000 },
  };
  const tasks = [...calls, handoff];
  const helpers = ["Neha", "Riya"];
  const parent = buildPlan(tasks, helpers, "Aai", true);
  expect(parent.calls).toEqual([calls[1]]);
  const sibling = buildPlan(tasks, helpers, "Riya", false);
  expect(sibling.calls).toHaveLength(2);
  expect(sibling.waiting).toEqual([handoff]);
  expect(sibling.lists.Mine).toEqual([]);
  expect(tasks[0]).toBe(calls[0]);
});

test("task and note forms reject invalid or missing input", () => {
  const form = new FormData();
  expect(readTask(form, [])).toBeNull();
  form.set("title", "  Visit  ");
  form.set("time", "23:59");
  form.set("owner", "Riya");
  expect(readTask(form, [])).toBeNull();
  expect(readTask(form, ["Riya"])).toEqual({
    title: "Visit",
    time: "23:59",
    owner: "Riya",
  });
  form.set("time", "24:00");
  expect(readTask(form, ["Riya"])).toBeNull();
  expect(readNote("  ")).toBeNull();
  expect(readNote("न".repeat(141))).toBeNull();
  expect(readNote(" घर ")).toBe("घर");
});

test("routes preserve parent simplicity and ignore demo shortcuts in shared sessions", () => {
  for (const shortcut of [
    "#help",
    "#chai",
    "#letters",
    "#routine",
    "#from-chat",
  ]) {
    expect(initialPopup(true, true, shortcut)).toBeNull();
    expect(initialPopup(true, false, shortcut)).toBeNull();
  }
  expect(initialPopup(true, true, "#/settings")).toBe("profile");
  expect(routeFor("#/family", true)).toBe("Home");
  expect(routeFor("#memories", false)).toBe("Home");
  expect(routeFor("#/memories", false)).toBe("Journal");
  expect(routeFor("#/unknown", false)).toBe("Home");
});

test("the family can bookmark a page and navigate back through lazy screens", async ({
  page,
}) => {
  await page.goto("/?start=family#/plan");
  const nav = page.getByRole("navigation", { name: "Family navigation" });
  await expect(nav.getByRole("button", { name: "Plan" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(
    page.getByRole("group", { name: "See open tasks by person" }),
  ).toBeVisible();
  await nav.getByRole("button", { name: "Journal" }).click();
  await expect(
    page.getByRole("heading", { name: /Family journal/ }),
  ).toBeVisible();
  await expect(page).toHaveURL(/#\/memories$/);
  await page.reload();
  await expect(page.getByRole("searchbox")).toBeVisible();
  await nav.getByRole("button", { name: "Family", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Our family/ })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("searchbox")).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("group", { name: "See open tasks by person" }),
  ).toBeVisible();
});

test("Hindi parent routes have labelled controls and keyboard-friendly dialogs", async ({
  page,
}) => {
  await page.goto("/?start=parent&lang=hi#/plan");
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await expect(page.getByRole("navigation")).toHaveCount(0);
  const trigger = page.getByRole("button", { name: "संदेश लिखें", exact: true });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "परिवार को संदेश" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("textbox", { name: "आपकी बात" })).toBeVisible();
  const close = dialog.getByRole("button", { name: "बंद करें" });
  await expect(close).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  for (const button of await page.getByRole("button").all())
    await expect(button).toHaveAccessibleName(/\S/);
});

test("a missing page chunk leaves Home and the family controls usable", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    serviceWorkers: "block",
    baseURL,
  });
  try {
    const page = await context.newPage();
    await page.route("**/assets/PlanPage-*.js", (r) => r.abort());
    await page.goto("/?start=family");
    const nav = page.getByRole("navigation");
    await nav.getByRole("button", { name: "Plan", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("couldn't open");
    await nav.getByRole("button", { name: "Home", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Namaste/ })).toBeVisible();
  } finally {
    await context.close();
  }
});

test("the demo installation guide identifies its separate data", async ({
  page,
}) => {
  await page.goto("/?start=parent");
  await page.getByText("Install Aangan").click();
  const guide = page.getByRole("dialog");
  await expect(guide).toContainText("Family care · Demo");
  await expect(guide).toContainText("Demo data stays on this device");
  await expect(guide).not.toContainText("Shared family space");
});
