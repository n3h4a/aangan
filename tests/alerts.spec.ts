import { localServer } from "../api/server.ts";
import { testAccounts } from "../api/identity.ts";
import { once } from "node:events";
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

test("preview shows quiet hours without prompting for permissions", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.addInitScript(() => {
    Object.defineProperty(Notification, "requestPermission", {
      value: () => {
        document.title = "unexpected prompt";
        return Promise.resolve("denied");
      },
    });
  });
  await page.goto("/?start=family#/notifications");
  const inbox = page.getByRole("dialog");
  await inbox.getByText("Device reminders").click();
  await expect(inbox.getByText(/won’t ask for permission/)).toBeVisible();
  await inbox.getByLabel("My tasks and calls").selectOption("30");
  await inbox.getByLabel("Until", { exact: true }).fill("22:00");
  await expect(inbox.getByText(/No quiet hours/)).toBeVisible();
  expect(await inbox.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(
    true,
  );
  await expect(page).not.toHaveTitle("unexpected prompt");
  await page.goto("/?start=parent&lang=hi#/notifications");
  await page.getByText("इस फ़ोन पर याद दिलाएँ").click();
  await expect(page.getByText("शांत समय", { exact: true })).toBeVisible();
});

test("a push can only open the shared inbox, with fixed text and no payload", async () => {
  const code = readFileSync("worker.js", "utf8");
  for (const scope of [
    "https://example.org/demo/",
    "https://example.org/app/",
  ]) {
    const handlers: Record<string, (event: object) => void> = {};
    const shown: unknown[] = [];
    const opened: string[] = [];
    let work: Promise<void> | undefined;
    const event = {
      waitUntil: (p: Promise<void>) => {
        work = p;
      },
      data: { text: () => "private" },
      notification: {
        close: () => {},
        data: { url: "https://elsewhere.invalid" },
      },
    };
    const windows: object[] = [];
    runInNewContext(code, {
      version: "test",
      files: [],
      URL,
      self: {
        registration: {
          scope,
          showNotification: async (...args: unknown[]) => {
            shown.push(args);
          },
        },
        clients: {
          matchAll: async () => windows,
          openWindow: async (url: string) => opened.push(url),
        },
        addEventListener: (name: string, fn: (event: object) => void) => {
          handlers[name] = fn;
        },
      },
    });
    if (scope.endsWith("/demo/")) {
      expect(handlers.push).toBeUndefined();
      continue;
    }
    handlers.push(event);
    await work;
    expect(JSON.stringify(shown)).toContain("A moment for home");
    expect(JSON.stringify(shown)).not.toContain("private");
    handlers.notificationclick(event);
    await work;
    expect(opened).toEqual([scope + "#/notifications"]);
    windows.push({
      url: scope,
      focus: async () => {},
      postMessage: (value: string) => opened.push(value),
    });
    handlers.notificationclick(event);
    await work;
    expect(opened[1]).toBe("aangan-open-inbox");
  }
});

test("shared alerts require consent and a confirmed server response", async ({
  page,
}) => {
  const ops: string[] = [];
  await page.addInitScript(() => {
    const id = "10000000-0000-4000-8000-000000000001";
    sessionStorage.setItem(
      "aangan.live",
      JSON.stringify({
        id,
        session: { user: "test", token: "demo", expires: Date.now() + 3600000 },
      }),
    );
    let active = false;
    if (!("PushManager" in window))
      Object.defineProperty(window, "PushManager", { value: class {} });
    Object.defineProperty(window, "Notification", {
      value: {
        permission: "default",
        requestPermission: async () => {
          document.body.dataset.asked = "yes";
          return "granted";
        },
      },
    });
    Object.defineProperty(navigator.serviceWorker, "getRegistration", {
      value: async () => ({
        active: true,
        pushManager: {
          getSubscription: async () => null,
          subscribe: async () => {
            active = true;
            return {
              endpoint: "https://fcm.googleapis.com/fcm/send/demo-only",
              unsubscribe: async () => {
                active = false;
                return !active;
              },
            };
          },
        },
      }),
    });
  });
  let failOnce = true;
  await page.route("**/api/v1/households/**", async (route) => {
    if (!route.request().url().endsWith("/alerts"))
      return route.fulfill({
        json: {
          name: "Home",
          viewer: "anaya",
          members: { anaya: "helper" },
          tasks: [],
          events: [],
          checkIns: [],
        },
      });
    const body = route.request().postDataJSON();
    ops.push(body.op);
    if (body.op === "enable" && failOnce) {
      failOnce = false;
      return route.fulfill({ status: 503, json: {} });
    }
    return route.fulfill({
      json: {
        ...body,
        key: "BA" + "A".repeat(85),
        enabled: body.op === "enable",
      },
    });
  });
  // The standalone preview serves assets at the root. Use the shared app mount.
  const server = localServer(testAccounts()).listen(0, "127.0.0.1");
  page.on("close", () => server.close());
  if (!server.listening) await once(server, "listening");
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error("No test port");
  const origin = "http://127.0.0.1:" + addr.port;
  await page.goto(origin + "/app/#/notifications");
  const modal = page.getByRole("dialog");
  await modal.getByText("Device reminders").click();
  const allow = modal.getByText("Turn on reminders");
  await expect(allow).toBeVisible();
  expect(await page.locator("body").getAttribute("data-asked")).toBeNull();
  await allow.click();
  await expect(modal.getByRole("alert")).toBeVisible();
  await expect(modal.getByText("Saved for this device.")).toHaveCount(0);
  await modal.getByText("Check again", { exact: true }).click();
  await allow.click();
  await expect(modal.getByText("Saved for this device.")).toBeVisible();
  await modal.getByText("Turn off reminders").click();
  await expect(modal.getByText("Reminders turned off.")).toBeVisible();
  expect(ops).toEqual(["status", "enable", "status", "enable", "disable"]);
});
