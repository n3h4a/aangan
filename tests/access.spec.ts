import { test, expect, type Page } from "@playwright/test";
import { once } from "node:events";
import { localServer } from "../api/server.ts";
import { testAccounts } from "../api/identity.ts";

test("recipient reviews the invitation and accepts before the admin can remove them", async ({
  page,
  browser,
}) => {
  const accounts = testAccounts();
  const server = localServer(accounts).listen(0, "127.0.0.1");
  const guest = await browser.newPage({
    viewport: { width: 375, height: 810 },
  });
  try {
    if (!server.listening) await once(server, "listening");
    const addr = server.address();
    if (!addr || typeof addr === "string")
      throw new Error("Missing server address");
    const base = "http://127.0.0.1:" + addr.port + "/join/";
    async function login(client: Page, id: string) {
      await client.getByLabel("Test code").fill(accounts.get(id)!);
      await client.getByRole("button", { name: "Sign in" }).click();
    }
    await page.goto(base);
    await login(page, "anaya");
    await page.getByLabel("New household name").fill("Our courtyard");
    await page.getByText("Create household").click();
    await page.getByLabel("Test account").selectOption("ma");
    await page.getByLabel("Role").selectOption("parent");
    await page.getByText("Create invitation").click();
    const link = await page.getByLabel("Link for ma").inputValue();
    await guest.goto(link);
    if (process.env.ACCESS_SHOTS)
      await guest.screenshot({ path: "docs/signin.png", fullPage: true });
    await login(guest, "ma");
    await expect(guest.getByText(/invited you as a parent/)).toBeVisible();
    if (process.env.ACCESS_SHOTS)
      await guest.screenshot({ path: "docs/consent.png", fullPage: true });
    await expect(guest).toHaveURL(base);
    await guest.getByText("Accept invitation").click();
    await expect(guest.getByText("Family invitation")).toBeVisible();
    await guest.getByRole("checkbox").check();
    await guest.getByText("Accept invitation").click();
    await expect(guest.getByText("ma · parent", { exact: true })).toBeVisible();
    await page.getByText("← Households").click();
    await page.getByText("Manage").click();
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Remove" }).click();
    await expect(page.getByText("ma · parent", { exact: true })).toHaveCount(0);
    await guest.getByText("← Households").click();
    await expect(guest.getByText("Your households")).toBeVisible();
    await expect(guest.getByText("Manage")).toHaveCount(0);
    await guest.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(guest.getByLabel("Test code")).toBeVisible();
  } finally {
    await guest.close();
    server.close();
  }
});
