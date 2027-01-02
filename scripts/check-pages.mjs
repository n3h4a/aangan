import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";

const origin = process.argv[2] || "http://127.0.0.1:8788";
if (!/^https:\/\/[a-z0-9.-]+\.pages\.dev$/.test(origin) && origin !== "http://127.0.0.1:8788")
  throw Error("Expected a Pages HTTPS origin");
const get = (path, options = {}) => fetch(origin + path, {
  redirect: "manual",
  signal: AbortSignal.timeout(5000),
  ...options,
});
let home;
for (let attempt = 0; attempt < 60; attempt++) {
  try {
    home = await get("/");
    if (home.status === 302) break;
  } catch {}
  await wait(1000);
}
assert.equal(home?.status, 302);
const destination = new URL(home.headers.get("location"), origin).href;
assert.ok([origin + "/join/", origin + "/demo/"].includes(destination));
const currentBuild = origin.startsWith("http:") || ["refs/heads/main", "refs/heads/phase-18-preview"].includes(process.env.GITHUB_REF);
if (currentBuild && process.env.GITHUB_SHA) {
  const expected = process.env.GITHUB_SHA;
  let served = "unavailable";
  // Pages builds independently of Actions. Wait for this release before testing its routes.
  const attempts = origin.startsWith("https:") ? 25 : 1;
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (attempt) await wait(5000);
    try {
      const response = await get("/join/revision.txt?release=" + expected);
      const body = (await response.text()).trim();
      served = response.ok && /^[0-9a-f]{40}$/.test(body) ? body : "missing revision (HTTP " + response.status + ")";
      if (served === expected) break;
    } catch {
      served = "unreachable";
    }
    if (!attempt) console.log("Waiting for Pages to publish", expected, "currently serving", served);
  }
  assert.equal(served, expected, "Pages is not serving this release. Check the production deployment on Cloudflare.");
  console.log("Verified Pages revision", served);
}
if (currentBuild) {
  assert.equal((await get("/join/access.js")).status, 200);
  const example = "12345678-1234-1234-1234-123456789abc";
  for (const [path, target] of [
    ["/login", "/join/?access=login"],
    ["/recover", "/join/?access=recover"],
    ["/signup", "/join/?access=signup"],
    ["/invite/" + example, "/join/#" + example],
    ...["home", "plan", "family", "memories", "settings"].map((name) => ["/" + name, "/app/#/" + name]),
  ]) {
    const response = await get(path);
    assert.equal(response.status, 302, path);
    assert.equal(new URL(response.headers.get("location"), origin).href, origin + target, path);
  }
  assert.equal((await get("/handoffs")).status, 404);
}
const join = await get("/join/");
assert.match(join.headers.get("cache-control"), /no-store/);
assert.match(await join.text(), /Household access/);
for (const path of ["/demo/", "/demo/sw.js", "/app/", "/app/sw.js", "/app/manifest.webmanifest", "/join/app.js", "/join/style.css"])
  assert.equal((await get(path)).status, 200, path);
assert.equal((await get("/private/storage.ts")).status, 404);
assert.equal((await get("/.env")).status, 404);
if (currentBuild) {
  const app = await get("/app/");
  assert.match(app.headers.get("content-security-policy") || "", /frame-ancestors 'none'/);
  assert.match(app.headers.get("permissions-policy") || "", /microphone=\(self\)/);
  assert.equal(app.headers.get("cross-origin-resource-policy"), "same-origin");
  const privacy = await get("/api/v1/households/10000000-0000-4000-8000-000000000001/privacy", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: '{"op":"review"}'
  });
  assert.equal(privacy.status, 401);
  const days = await get("/api/v1/households/10000000-0000-4000-8000-000000000001/days", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: '{"op":"list","date":"2027-01-01"}'
  });
  assert.equal(days.status, 401);
  const bookCheck = await get("/api/v1/households/10000000-0000-4000-8000-000000000001/book", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: '{"op":"list"}'
  });
  assert.equal(bookCheck.status, 401);
  assert.equal(bookCheck.headers.get("cache-control"), "no-store");
  assert.equal(days.headers.get("cache-control"), "no-store");
  assert.equal(privacy.headers.get("cache-control"), "no-store");
}
const health = await get("/api/v1/health");
assert.equal(health.status, 200);
assert.equal((await health.json()).mode, "supabase");
const privatePage = await get("/api/v1/households");
assert.equal(privatePage.status, 401);
assert.equal(privatePage.headers.get("cache-control"), "no-store");
assert.equal((await get("/api/v1/session", { method: "POST", headers: { Origin: "https://other.example" } })).status, 403);
console.log("Pages routing, assets and private API checks passed");

{
  const { chromium } = await import("@playwright/test");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(15000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    if (currentBuild) {
      await page.goto(origin + "/join/");
      await page.getByText(/For families living apart/).waitFor();
      await page.getByRole("button", {name:"Start my family space"}).click();
      await page.getByRole("heading", { name: "A place for your family" }).waitFor();
      await page.goto(origin + "/signup");
      await page.getByRole("heading", { name: "A place for your family" }).waitFor();
      const practice = page.locator("#practiceLink");
      await practice.waitFor();
      assert.equal(await practice.getAttribute("href"), "/demo/?pilot=practice");
      assert.ok(await page.locator("#notice").evaluate(el =>
        Boolean(el.compareDocumentPosition(document.querySelector("#emailRow")) & Node.DOCUMENT_POSITION_FOLLOWING)
      ), "Explain restricted mail before asking for an email");
      await page.locator("#language").click();
      assert.equal(await practice.getAttribute("href"), "/demo/?pilot=practice&lang=hi");
      await page.locator("#language").click();
      await page.locator("#existing").click();
      await page.getByRole("button", { name: "Forgot password?" }).click();
      await page.getByRole("button", { name: "Send reset link" }).waitFor();
      await practice.waitFor();
      assert.equal(await page.locator("input[name=password]").isVisible(), false);
      if (origin.startsWith("https:")) {
        const result = await get("/api/v1/account/options", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body:"{}" });
        assert.equal(result.status, 200);
        const { signup, google, phone, confirm, externalMail } = await result.json();
        assert.equal(confirm, true, "Email confirmation must remain enabled");
        assert.equal(typeof externalMail, "boolean");
        await page.getByText(externalMail ? /Use an email you control/ : /Only project team addresses/).waitFor();
        console.log("Login options", { signup, google, phone, confirm, externalMail });
      }
      await page.goto(origin + "/app/?pilot=review");
      await page.getByLabel("Email").waitFor();
      assert.equal(new URL(page.url()).pathname, "/join/");
      await page.goto(origin + "/plan");
      await page.getByLabel("Email").waitFor();
      assert.equal(new URL(page.url()).searchParams.get("view"), "plan");
    }
    await page.goto(origin + "/join/");
    await page.getByLabel("Email").waitFor();
    await page.locator("#reply").waitFor();
    assert.equal(await page.locator("#doors").getAttribute("opacity"), "0");
    assert.equal(await page.locator("#message").getAttribute("opacity"), "1");
    await page.locator("#reply").click();
    assert.match(await page.locator("#result").innerText(), /Love sent/);
    await page.locator("#play").click();
    await page.locator("#advance").click();
    await page.locator("#play").click();
    assert.match(await page.locator("#play").innerText(), /Play/);
    const paused = await page.locator("#west").getAttribute("transform");
    await wait(160);
    assert.equal(await page.locator("#west").getAttribute("transform"), paused);
    await page.locator("#advance").click();
    await page.locator("#reply").waitFor();
    await page.locator("#pet").click();
    assert.match(await page.locator("#pet").innerText(), /♥ Mishti/);
    await page.locator("#reply").click();
    console.log("Courtyard motion preference, replay, pause, skip and reply passed");
    for (const width of [320, 390, 461, 710, 1024, 1440]) {
      await page.setViewportSize({ width, height: 820 });
      for (const language of ["हिन्दी", "English"]) {
        await page.getByRole("button", { name: language }).click();
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        assert.ok(await page.evaluate(() => {
          const art = document.querySelector(".story .art").getBoundingClientRect();
          return ["headline", "promise", "demo"].every((id) => {
            const box = document.getElementById(id).getBoundingClientRect();
            return box.right <= art.left || box.bottom <= art.top || box.top >= art.bottom;
          });
        }), "Artwork must not cover text at " + width);
      }
    }
    await page.getByRole("button", { name: "Family sign in" }).click();
    assert.equal(await page.evaluate(() => document.activeElement.name), "email");
    await page.getByRole("button", { name: "Show", exact: true }).click();
    assert.equal(await page.getByLabel("Password").getAttribute("type"), "text");
    await page.getByRole("button", { name: "Hide", exact: true }).click();
    await page.getByRole("link", { name: /Try the family demo/ }).click();
    await page.getByRole("heading", { name: /Namaste/ }).waitFor();
    await page.getByRole("button", { name: "Pet Mishti" }).click();
    assert.equal(await page.locator(".mishti .catLove").count(), 1);
    await page.getByRole("button", { name: "Make time together" }).click();
    assert.equal(await page.getByLabel("What would you like to do?").inputValue(), "Chai with Ma");
    await page.getByLabel("Close", { exact: true }).click();
    await page.getByRole("button", { name: "Add task" }).click();
    await page.getByRole("button", { name: "Book a ride", exact: true }).click();
    await page.getByLabel("Today’s time").fill("11:00");
    await page.getByRole("button", { name: "Leave unassigned" }).click();
    assert.equal(await page.getByLabel("Responsible person").inputValue(), "");
    await page.getByLabel("Close", { exact: true }).click();
    await page.getByRole("button", { name: "Plan", exact: true }).click();
    await page.locator(".circle").waitFor();
    for (const width of [320, 390, 620]) {
      await page.setViewportSize({ width, height: 820 });
      const portraits = await page.locator(".circle").evaluate(async el => {
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const rect = el.getBoundingClientRect();
        const buttons = [...el.querySelectorAll("button")];
        return {
          width: el.clientWidth,
          content: el.scrollWidth,
          count: buttons.length,
          fits: buttons.every(button => {
            const b = button.getBoundingClientRect();
            return b.left >= rect.left - 1 && b.right <= rect.right + 1 &&
              b.width >= 44 && b.height >= 44;
          })
        };
      });
      console.log("Portrait layout", width, JSON.stringify(portraits));
      assert.equal(portraits.count, 4);
      assert.ok(portraits.fits && portraits.content <= portraits.width + 1, "All demo portraits fit at " + width);
    }
    await page.setViewportSize({ width: 320, height: 820 });
    assert.ok(await page.locator(".circle").evaluate(async el => {
      await document.fonts.ready;
      const labels = [...el.querySelectorAll("b, small")];
      const sizes = labels.map(label => label.style.fontSize);
      try {
        labels.forEach(label => { label.style.fontSize = "20px"; });
        return labels.length > 0 && [el, ...el.querySelectorAll("button"), ...labels]
          .every(item => item.scrollWidth <= item.clientWidth + 1);
      } finally {
        labels.forEach((label, i) => { label.style.fontSize = sizes[i]; });
      }
    }), "Family names and counts wrap at larger text sizes on a narrow screen");
    console.log("Plan portraits and larger labels verified at 320px");
    const gaps = page.getByRole("button", { name: /Needs a hand/ });
    await gaps.click();
    assert.equal(await page.locator(".task").count(), 1);
    await page.getByRole("button", { name: "Show tasks for Anaya" }).click();
    assert.equal(await page.locator(".task").count(), 2);
    await page.getByRole("button", { name: "Home", exact: true }).click();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.reload();
    await page.getByRole("heading", { name: /Namaste/ }).waitFor();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    console.log("Ready to reopen offline", page.url());
    await page.context().setOffline(true);
    await page.reload();
    await page.getByRole("heading", { name: /Namaste/ }).waitFor();
    if (currentBuild) {
      await page.getByRole("button", { name: "Journal", exact: true }).click();
      await page.getByRole("searchbox").waitFor();
      await page.reload();
      await page.getByRole("searchbox").waitFor();
    }
    for (const suffix of ["?start=parent", "?start=parent&lang=hi"]) {
      await page.goto(origin + "/demo/" + suffix);
      await page.getByRole("button", { name: suffix.endsWith("hi") ? "मुझे फ़ोन करें" : "Please call me" }).waitFor();
      assert.ok(await page.locator(".parentWelcome img").evaluate(async img => {
        await img.decode();
        return img.naturalWidth > 0;
      }));
    }
    if (currentBuild) {
      // Use a fresh fictional household. Never write to a signed-in account.
      const guest = await browser.newPage({ viewport: { width: 320, height: 740 }, reducedMotion: "reduce" });
      guest.setDefaultTimeout(15000);
      await guest.goto(origin + "/demo/?start=parent");
      const switchTo = async (name) => {
        await guest.getByLabel("Switch demo profile").click();
        await guest.getByRole("dialog").getByRole("button", { name }).click();
      };
      await guest.getByRole("button", { name: "Please call me" }).click();
      await switchTo(/^Riya/);
      await guest.getByRole("button", { name: "Ma asked for a call" }).click();
      await guest.getByRole("button", { name: "30 min", exact: true }).click();
      assert.ok(await guest.locator("dialog").evaluate(d => d.scrollWidth <= d.clientWidth + 1), "Callback editor fits a narrow screen");
      await guest.getByRole("button", { name: "I’ll do it" }).click();
      await switchTo(/^Ma/);
      await guest.getByRole("button", { name: "Works for me" }).click();
      await guest.getByRole("button", { name: "हिन्दी" }).click();
      await guest.locator(".callPost").getByText("समय पक्का है").waitFor();
      await guest.goto(origin + "/demo/?start=family#/notifications");
      const inbox = guest.getByRole("dialog");
      await inbox.getByText("Device reminders").click();
      await inbox.getByText(/won’t ask for permission/).waitFor();
      await inbox.getByLabel("My tasks and calls").selectOption("15");
      await inbox.getByLabel("Until", { exact: true }).fill("22:00");
      await inbox.getByText(/No quiet hours/).waitFor();
      assert.ok(await inbox.evaluate(d => d.scrollWidth <= d.clientWidth + 1), "Reminder preferences fit a narrow screen");
      await guest.goto(origin + "/demo/?start=parent&lang=hi#/notifications");
      await guest.getByText("इस फ़ोन पर याद दिलाएँ").click();
      await guest.getByText("शांत समय", { exact: true }).waitFor();
      console.log("Device alert settings verified in English and Hindi at 320px");
      await guest.getByRole("dialog").getByLabel("बंद करें").click();
      await guest.getByRole("button", { name: "बड़े अक्षर", exact: true }).click();
      await guest.reload();
      await guest.getByRole("button", { name: "सामान्य अक्षर", exact: true }).waitFor();
      assert.ok(await guest.locator(".parentChoices").evaluate(el =>
        [...el.querySelectorAll("button")].length === 4 &&
        [...el.querySelectorAll("button")].every(b => b.clientHeight >= 48 && b.scrollWidth <= b.clientWidth + 1)
      ), "Four parent controls fit at larger size");
      await guest.getByRole("button", { name: "मेरी योजना देखें" }).click();
      assert.ok(await guest.locator("#my-plan").evaluate(el => document.activeElement === el), "Plan received focus");
      await guest.goto(origin + "/demo/?start=family");
      await guest.getByRole("heading", { name: "Next on your list" }).waitFor();
      console.log("Parent reading controls, plan focus and family priority verified at 320px");
      await guest.goto(origin + "/demo/?start=parent&lang=hi#/settings");
      const privacy = guest.locator("dialog .privacy");
      await privacy.locator("summary").click();
      await privacy.locator("p").filter({ hasText: "ब्राउज़र" }).waitFor();
      console.log("Hindi privacy explanation verified at 320px");
      const practiceLink = guest.locator("dialog a[href*='pilot=practice']");
      await practiceLink.click();
      const startPractice = guest.getByRole("button", { name: "माँ बनकर शुरू करें" });
      await startPractice.waitFor();
      assert.ok(await startPractice.isDisabled(), "Practice must wait for consent");
      await guest.getByRole("checkbox").check();
      await startPractice.click();
      await guest.getByText("मुझे फ़ोन करें", { exact: true }).click();
      await guest.locator(".pilGuide").getByText("अनाया बनें").waitFor();
      await guest.getByText("रोकें और मिटाएँ").click();
      await startPractice.waitFor();
      assert.ok(await startPractice.isDisabled(), "Consent resets when the round ends");
      await guest.goto(origin + "/demo/?pilot=review");
      await guest.getByRole("heading", { name: "Two weeks together" }).waitFor();
      assert.deepEqual(await guest.locator(".pilTotals h2").allTextContents(), ["0 / 0", "0 / 0"]);
      console.log("Practice, Hindi role handover, consent reset and empty worksheet verified");
      await guest.goto(origin + "/demo/?start=family#/calendar");
      const planner = guest.getByRole("dialog", { name: "Family calendar" });
      await planner.getByText("Add a plan").click();
      await planner.getByText("Evening walk", { exact: true }).click();
      assert.equal(await planner.getByLabel("Repeat").inputValue(), "daily");
      assert.ok(await planner.getByText("Add to demo").isDisabled());
      await guest.goto(origin + "/demo/?start=parent&lang=hi#/album");
      const album = guest.getByRole("dialog", { name: "यादों का ऐल्बम" });
      await album.getByText("आवाज़ भेजें").click();
      await album.getByText("आवाज़ रिकॉर्ड करें").waitFor();
      assert.ok(await album.getByText("डेमो में जोड़ें").isDisabled());
      console.log("Calendar suggestion, privacy controls and Hindi voice preview verified");
      await guest.goto(origin + "/demo/?start=parent&bookLang=mr#/book");
      const book = guest.getByRole("dialog", {name: "घरची वही"});
      await book.getByText("आजीचं लिंबू सरबत").click();
      assert.equal(await book.getByRole("checkbox").count(), 6);
      await book.getByRole("checkbox").first().check();
      await book.getByText(/1 \/ 6/).waitFor();
      await book.locator(".bookLanguage select").selectOption("bn");
      await guest.getByRole("dialog", {name:"বাড়ির খাতা"}).getByText("দিদার লেবুর শরবত").waitFor();
      console.log("Marathi cook-along and Bengali family book verified on a narrow viewport");
      await guest.goto(origin + "/demo/?start=family#/book");
      const editor = guest.getByRole("dialog");
      await editor.getByText("Write a story", {exact:true}).click();
      await editor.getByLabel("Title",{exact:true}).fill("A fictional afternoon");
      const words = editor.getByRole("textbox", { name:"Your story",exact:true });
      await words.fill("A kite landed on the roof.");
      await editor.getByRole("checkbox").check();
      await editor.getByText(/Draft saved in this tab/).waitFor();
      await guest.reload();
      await guest.getByRole("button",{name:/Family book/}).first().click();
      await editor.getByText("Resume draft").click();
      assert.equal(await words.inputValue(), "A kite landed on the roof.");
      assert.equal(await editor.getByRole("checkbox").isChecked(), false);
      await editor.getByText("Keep for later").click();
      guest.once("dialog", d => d.accept());
      await editor.getByText("Delete draft").click();
      await editor.getByText("Resume draft").waitFor({state:"hidden"});
      console.log("Draft restored after reload, consent reset and recovery copy removed");
      await guest.close();
      console.log("Callback promise and Hindi agreement verified at 320px");
    }
    console.log("Live sign-in, family demo and offline parent views with artwork passed");
  } finally {
    await browser.close();
  }
}
