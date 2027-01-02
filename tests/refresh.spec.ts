import { test, expect } from "@playwright/test";
import { refreshPolicy } from "../src/services/refreshPolicy";

test("idle dashboards slow down, active calls stay responsive, failures back off", () => {
  const p = refreshPolicy();
  p.received(true, false);
  let elapsed = 0,
    reads = 0;
  while ((elapsed += p.delay(false, false)) <= 120000) {
    reads++;
    p.received(false, false);
  }
  expect(reads).toBe(16);
  expect(p.delay(false, false)).toBe(12000);
  expect(p.delay(true, false)).toBe(30000);
  expect(p.delay(true, true)).toBe(2000);
  p.wake();
  expect(p.delay(false, false)).toBe(2000);
  for (let n = 0; n < 30; n++) {
    p.received(false, true);
    expect(p.delay(false, false)).toBe(2000);
  }
  for (const ms of [2000, 4000, 8000, 16000, 30000, 30000]) {
    p.failed();
    expect(p.delay(false, true)).toBe(ms);
  }
  p.received(true, false);
  expect(p.delay(false, false)).toBe(2000);
  console.log("SYNC two simulated minutes", { fixed: 60, adaptive: reads });
});

test("a slow household read never overlaps and reconnect does not wait for polling", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2027-01-01T07:00:00Z") });
  await page.clock.pauseAt(new Date("2027-01-01T07:01:00Z"));
  const path = "10000000-0000-4000-8000-000000000001";
  await page.addInitScript((id) => {
    sessionStorage.setItem(
      "aangan.live",
      JSON.stringify({
        id,
        session: {
          user: "fictional",
          token: "fictional",
          expires: Date.now() + 3600000,
        },
      }),
    );
  }, path);
  let release!: () => void;
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  let calls = 0;
  await page.route("**/api/v1/households/" + path, async (route) => {
    calls++;
    if (calls === 1) await hold;
    await route.fulfill({
      json: {
        name: "Mango Lane",
        viewer: "u",
        members: { u: "helper" },
        names: { u: "Riya" },
        tasks: [],
        events: [],
        checkIns: [],
      },
    });
  });
  // Vite serves the same relative build at / that Pages mounts at /app/.
  await page.route("**/app/**", (route) => {
    const url = new URL(route.request().url());
    url.pathname = url.pathname.slice(4);
    return route.continue({ url: url.href });
  });
  await page.goto("/app/");
  await expect.poll(() => calls).toBe(1);
  await page.clock.runFor(5000);
  expect(calls).toBe(1);
  release();
  await expect(page.getByText(/Last sync/)).toBeVisible();
  await page.context().setOffline(true);
  await expect(
    page.getByRole("button", { name: "Refresh", exact: true }),
  ).toBeDisabled();
  await page.clock.runFor(30000);
  expect(calls).toBe(1);
  await page.context().setOffline(false);
  await expect.poll(() => calls).toBe(2);
  await expect(
    page.getByRole("button", { name: "Refresh", exact: true }),
  ).toBeEnabled();
});
