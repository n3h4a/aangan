import { test, expect, chromium, type Page } from "@playwright/test";

async function openInstalledShell(page: Page) {
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
}

test("browser finds a valid manifest, standalone app and maskable icons", async ({
  request,
}) => {
  // Installation is unavailable in Playwright's default private browsing context.
  const profile = await chromium.launchPersistentContext("", {
    channel: process.env.EDGE ? "msedge" : undefined,
    baseURL: "http://127.0.0.1:4190",
  });
  try {
    const page = await profile.newPage();
    await openInstalledShell(page);
    const session = await page.context().newCDPSession(page);
    const { installabilityErrors } = await session.send(
      "Page.getInstallabilityErrors",
    );
    expect(installabilityErrors).toEqual([]);
    const manifest = await (await request.get("/manifest.webmanifest")).json();
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("./");
    for (const size of [192, 512]) {
      const icon = manifest.icons.find(
        (i: { purpose: string; sizes: string }) =>
          i.purpose === "maskable" && i.sizes === size + "x" + size,
      );
      expect(
        await page.evaluate(async (src) => {
          const image = new Image();
          image.src = src;
          await image.decode();
          return [image.naturalWidth, image.naturalHeight];
        }, icon.src),
      ).toEqual([size, size]);
    }
    await page.getByLabel("Switch demo profile").click();
    await page.getByRole("dialog").getByText("Install Aangan").click();
    await expect(page.getByRole("dialog")).toContainText(
      "Ready for offline reading",
    );
    await expect(page.getByRole("dialog")).toContainText("iPhone");
  } finally {
    await profile.close();
  }
});

test("offline relaunch preserves local changes, blocks requests and recovers", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 375, height: 790 });
  await openInstalledShell(page);
  await page.getByLabel("Complete Pick up the prescriptions").click();
  await page.getByRole("button", { name: "Add task" }).click();
  await page.getByLabel("What needs doing?").fill("Collect photos");
  await context.setOffline(true);
  await expect(page.getByText("Save task")).toBeDisabled();
  await page.reload();
  await expect(page.getByText(/Offline · View only/)).toBeVisible();
  await expect(
    page.getByLabel("Reopen Pick up the prescriptions"),
  ).toBeDisabled();
  await expect(page.getByText("Send love")).toBeDisabled();
  await expect(page.getByText("Add task")).toBeDisabled();
  await page.getByLabel("Switch demo profile").click();
  await page.getByRole("dialog").getByRole("button", { name: /^Ma/ }).click();
  await page.getByText("हिन्दी").click();
  await expect(page.getByText("मुझे फ़ोन करें")).toBeDisabled();
  await context.setOffline(false);
  await expect(page.getByText("मुझे फ़ोन करें")).toBeEnabled();
  await expect(page.getByText(/इंटरनेट बंद है/)).toHaveCount(0);
});

test("service worker never caches journal, API, or query data", async ({
  page,
}) => {
  await openInstalledShell(page);
  const paths = await page.evaluate(async () => {
    await fetch("/api/private?household=42");
    await fetch("/?invite=example");
    const keys = (await caches.keys()).filter((k) =>
      k.startsWith("aangan-shell:"),
    );
    const urls = await (await caches.open(keys[0])).keys();
    return urls.map((r) => new URL(r.url).pathname + new URL(r.url).search);
  });
  expect(paths).toContain("/index.html");
  expect(paths).toContain("/terrace.webp");
  expect(paths).toContain("/window.svg");
  for (const path of paths)
    expect(path).toMatch(
      /^\/(index\.html|manifest\.webmanifest|sun\.svg|courtyard\.svg|window\.svg|icon-\d+\.png|(?:paper|terrace|family)\.webp|assets\/[\w.-]+\.(?:js|css|woff2))$/,
    );
});
