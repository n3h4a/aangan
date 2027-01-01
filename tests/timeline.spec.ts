import { test, expect } from "@playwright/test";
test("events keep the date of the action across India midnight and year boundaries", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2027-01-01T18:38:00Z"));
  await page.goto("/?start=family");
  await page.getByRole("button", { name: "Journal", exact: true }).click();
  await page.evaluate(() => {
    const key = "aangan.preview.v1";
    const state = JSON.parse(localStorage.getItem(key)!);
    state.entries = [
      {
        who: "Anaya",
        text: "will call Ma at 12:23 AM.",
        time: "00:08",
        at: Date.parse("2027-01-01T18:38:00Z"),
      },
      {
        who: "Kabir",
        text: "claimed Call Ma.",
        time: "23:59",
        at: Date.parse("2027-01-01T18:29:00Z"),
      },
      {
        who: "Ma",
        text: "asked for a call.",
        time: "17:52",
        at: Date.parse("2026-12-31T12:22:00Z"),
      },
      { who: "Ma", text: "wrote a note.", time: "09:00" },
    ];
    localStorage.setItem(key, JSON.stringify(state));
  });
  await page.reload();
  const events = page.locator(".events");
  await expect(events).toContainText("will call Ma at 12:23 AM.");
  await expect(events).toContainText("Recorded · Today · 12:08 AM IST");
  await expect(events).toContainText("Recorded · Yesterday · 11:59 PM IST");
  await expect(events).toContainText("Recorded · 31 Dec 2026 · 5:52 PM IST");
  await expect(events).toContainText("Date unavailable · 9:00 AM");
  await expect(events.locator("time").first()).toHaveAttribute(
    "datetime",
    "2027-01-01T18:38:00.000Z",
  );
});
