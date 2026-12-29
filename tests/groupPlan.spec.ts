import { test, expect } from "@playwright/test";
import { examples, fromMessage, summaryLine } from "../src/groupPlan";
test("suggests a small set of local tasks and leaves uncertainty visible", () => {
  expect(fromMessage(examples[0])).toEqual({
    title: "Book a ride for Papa",
    time: "18:00",
    later: false,
  });
  expect(fromMessage(examples[1])).toMatchObject({
    title: "Call Ma",
    time: "09:00",
  });
  expect(fromMessage(examples[2])).toMatchObject({
    title: "Pay the electricity bill",
    time: "17:00",
  });
  expect(fromMessage("माँ के लिए शाम ६:३० बजे दवाई ले आना")).toMatchObject({
    title: "Pick up medicines for Ma",
    time: "18:30",
  });
  expect(fromMessage("call Papa at 8 baje").time).toBe("");
  expect(fromMessage("Auto 15:45").time).toBe("15:45");
  expect(fromMessage("kal subah 8 baje call").later).toBe(true);
  expect(fromMessage("auto mat book karna").title).toBe("");
  expect(fromMessage("call at 9am or 11am").time).toBe("");
  expect(fromMessage("Papa ki dawa aur bijli bill").title).toBe("");
  const ride = fromMessage("Papa ko clinic jaana hai, auto book kar do");
  expect(ride.title).toBe("Book a ride for Papa");
  expect(fromMessage("माँ का फोन रिचार्ज करना").title).toBe(
    "Recharge the phone for Ma",
  );
  expect(fromMessage("call 9876543210").time).toBe("");
  expect(
    summaryLine(
      {
        title: "Book a ride",
        time: "17:30",
        id: "x",
        owner: "Riya",
        offer: { to: "Anaya", expires: 999 },
      },
      false,
    ),
  ).toContain("Riya still has this. Waiting for Anaya.");
});
test("message to plan to selective family update", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 750 });
  await page.goto("/?start=family#from-chat");
  const dialog = page.getByRole("dialog");
  await dialog.getByText(examples[0]).click();
  await dialog
    .locator("textarea")
    .fill("Papa ke liye shaam 6 baje auto book kar dena, private marker 4411");
  await dialog.getByText("Review for today").click();
  await expect(dialog.getByLabel("What needs doing?")).toHaveValue(
    "Book a ride for Papa",
  );
  await expect(dialog.locator("input[name=time]")).toHaveValue("18:00");
  const owner = dialog.getByLabel("Responsible person");
  await expect(owner).toHaveValue("");
  await owner.selectOption("Kabir");
  await dialog.getByText("Save task").click();
  await expect(dialog.getByRole("checkbox")).toBeVisible();
  await dialog.getByText("Ask the family").click();
  await dialog.getByText("Save task").click();
  const ride = page.getByText("Book a ride for Papa", { exact: true });
  await ride.click();
  await dialog.getByText("I’ll do it").click();
  await ride.click();
  await dialog.getByText("Hand off").click();
  await dialog.getByText("Ask Kabir", { exact: true }).click();
  await page.getByText("Family update", { exact: true }).click();
  await expect(dialog.locator(".previewChat")).toHaveCount(0);
  await dialog.getByRole("checkbox", { name: /ride for Papa/ }).check();
  const preview = dialog.locator(".previewChat");
  await expect(preview).toContainText(
    "Anaya still has this. Waiting for Kabir.",
  );
  await expect(preview).not.toContainText("prescriptions");
  await expect(preview).not.toContainText("4411");
  await dialog.getByText("हिन्दी", { exact: true }).click();
  await expect(preview).toContainText("पापा के लिए सवारी बुक करना");
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    "private marker",
  );
  await page.goto("/?start=parent&lang=hi");
  await expect(page.locator(".underway")).toContainText("कबीर का जवाब बाकी है");
});
