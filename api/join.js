const el = (id) => document.getElementById(id);
let session, expiryTimer;
let mode;
const params = new URLSearchParams(location.search);
const entryRoute = params.get("access");
const requestedView = params.get("view");
const destination = ["home", "plan", "memories", "family", "settings"].includes(requestedView)
  ? "/app/#/" + requestedView
  : "/app/";
const invitation = location.hash.slice(1);
if (invitation) history.replaceState(null, "", location.pathname);
window.addEventListener("hashchange", () => location.reload());

let hindi = false;
function translateLogin() {
  const say = (en, hi) => (hindi ? hi : en);
  document.documentElement.lang = say("en", "hi");
  el("language").textContent = say("हिन्दी", "English");
  el("jump").textContent = say("Sign in", "साइन इन");
  el("jump").setAttribute("aria-label", say("Family sign in", "साइन इन लिंक"));
  el("eyebrow").textContent = say("A family journal", "परिवार की डायरी");
  el("guideTitle").textContent = say("A day in Aangan", "आँगन में एक दिन");
  el("steps").replaceChildren(
    ...[
      [
        "08:45",
        "Ma leaves a note after her morning chai.",
        "सुबह की चाय के बाद माँ संदेश लिखती हैं।",
      ],
      [
        "11:00",
        "Anaya takes care of the pharmacy run.",
        "अनाया दवाइयाँ लाने की ज़िम्मेदारी लेती है।",
      ],
      [
        "19:00",
        "Kabir picks up the evening call when Anaya works late.",
        "अनाया को देर हुई तो कबीर शाम को माँ से बात करता है।",
      ],
    ].map(([time, en, hi]) => {
      const item = document.createElement("li");
      const clock = document.createElement("time");
      clock.textContent = time;
      item.append(clock, say(en, hi));
      return item;
    }),
  );
  if (!el("courtyard")) {
    const end = document.createElement("em");
    end.textContent = say("a little closer.", "थोड़ा और पास।");
    el("headline").replaceChildren(say("Home, ", "घर, "), end);
    el("promise").textContent = say(
      "Read Ma’s morning note, plan a call and share the errands that keep home running, even from another city.",
      "माँ का संदेश पढ़ें, बात करने का समय तय करें और अलग-अलग शहरों में रहकर भी घर के काम बाँटें।",
    );
  }
  if (el("demo"))
    el("demo").textContent = say("Try the family demo", "परिवार का डेमो देखें");
  if (el("parentDemo")) {
    el("parentDemo").textContent = say("Try as Ma", "माँ बनकर देखें");
    el("parentDemo").href = "/demo/?start=parent" + (hindi ? "&lang=hi" : "");
    if (!el("courtyard"))
      el("sample").textContent = say(
        "No sign-in needed for the demo · Fictional family",
        "डेमो में साइन इन की ज़रूरत नहीं · काल्पनिक परिवार",
      );
  }
  el("who").textContent = say("Household access", "परिवार का खाता");
  el("welcome").textContent = say("Welcome back", "स्वागत है");
  el("intro").textContent = invitation
    ? say(
        "Sign in to review your invitation. You decide whether to join.",
        "निमंत्रण देखने के लिए साइन इन करें। जुड़ने का फ़ैसला आपका है।",
      )
    : say(
        "Sign in with your family account.",
        "अपने परिवार के खाते से साइन इन करें।",
      );
  el("emailLabel").textContent = say("Email", "ईमेल");
  el("secretLabel").textContent = say("Password", "पासवर्ड");
  el("enter").textContent = say("Sign in", "साइन इन करें");
  el("reveal").textContent =
    el("secret").type === "password"
      ? say("Show", "दिखाएँ")
      : say("Hide", "छिपाएँ");
  el("help").textContent = say("How do I get access?", "खाता कैसे मिलेगा?");
  el("answer").textContent = say(
    "Ask the preview organiser to create your account. If you have a family invitation, open its link and sign in with that account.",
    "पहले आयोजक से खाता बनवाएँ। परिवार का निमंत्रण मिला है तो उसका लिंक खोलें और उसी खाते से साइन इन करें।",
  );
  document.querySelector("footer").textContent = say(
    "Private preview · Use fictional information only",
    "परीक्षण के लिए केवल काल्पनिक जानकारी इस्तेमाल करें",
  );
}
el("language").onclick = () => {
  hindi = !hindi;
  translateLogin();
};
function view(template) {
  const entry = template === "account";
  document.body.classList.toggle("entry", entry);
  document.querySelector(".story").hidden = !entry;
  el("banner").hidden = entry;
  el("language").hidden = !entry;
  el("jump").hidden = !entry;
  document.querySelector(".guide").hidden = !entry;
  window.scrollTo(0, 0);
  if (!entry) {
    document.documentElement.lang = "en";
    if (mode === "supabase")
      document.querySelector("footer").textContent =
        "Shared household · Use fictional information only";
  }
  el("content").replaceChildren(el(template).content.cloneNode(true));
  for (const label of document.querySelectorAll(".account-name")) {
    label.hidden = mode !== "supabase";
    label.querySelector("input").required = !label.hidden;
  }
  el("who").textContent = session
    ? "Signed in as " + session.user
    : "Household access";
  el("logout").hidden = !session;
  el("status").textContent = "";
}
function showAccess() {
  document.querySelector(".panel").scrollIntoView({ block: "center" });
  document.querySelector("#login input")?.focus({ preventScroll: true });
}
el("jump").onclick = showAccess;
function login() {
  clearTimeout(expiryTimer);
  sessionStorage.removeItem("aangan.live");
  session = undefined;
  view(mode === "supabase" ? "account" : "signin");
  if (mode === "supabase") {
    translateLogin();
    if (entryRoute === "signup") el("help").closest("details").open = true;
    if (invitation || entryRoute === "login" || entryRoute === "signup") showAccess();
    el("reveal").onclick = () => {
      const field = el("secret");
      field.type = field.type === "password" ? "text" : "password";
      translateLogin();
    };
  } else if (invitation)
    el("intro").textContent =
      "Sign in to review your invitation. You decide whether to join.";
}
async function api(path, method = "GET", data) {
  const current = session;
  const headers = { "Content-Type": "application/json" };
  if (current) headers.Authorization = "Bearer " + current.token;
  const response = await fetch("/api/v1/" + path, {
    method,
    headers,
    body: JSON.stringify(data),
  });
  const body = await response.json();
  if (current !== session) throw Error("Sign in again.");
  if (response.status === 401) {
    if (!current && el("secret"))
      throw Error(hindi ? "ईमेल और पासवर्ड जाँचें।" : "Check your sign-in details.");
    login();
    throw Error(
      current
        ? "Session expired. Sign in again."
        : "Check your sign-in details.",
    );
  }
  if (response.status === 404)
    throw Error("This link or household is unavailable for your account.");
  if (response.status === 410)
    throw Error("This invitation has expired. Ask for a new one.");
  if (!response.ok) throw Error(body.error.replaceAll("_", " "));
  return body;
}
function line(parent, text) {
  const row = document.createElement("div");
  row.className = "row line";
  const label = document.createElement("span");
  label.textContent = text;
  row.append(label);
  el(parent).append(row);
  return row;
}
function button(parent, text, action) {
  const b = document.createElement("button");
  b.textContent = text;
  b.type = "button";
  b.onclick = () => run(action);
  parent.append(b);
}
async function homes() {
  const items = await api("households");
  view("homes");
  if (mode === "supabase")
    el("address").textContent =
      "Share this account ID with the administrator inviting you. " +
      session.user;
  for (const item of items)
    button(line("list", item.name), "Manage", () => house(item.id));
}
async function review() {
  const preview = await api("invitations/" + invitation);
  view("review");
  el("name").textContent = preview.name;
  el("summary").textContent =
    preview.admin +
    " invited you as a " +
    preview.role +
    ". This invitation expires " +
    new Date(preview.expires).toLocaleString() +
    ".";
  el("decline").onclick = () =>
    run(async () => {
      await api("invitations/" + invitation + "/decline", "POST", {});
      await homes();
    });
}
async function house(id) {
  const path = "households/" + id;
  const home = await api(path);
  const admin = home.admin === home.viewer;
  const nameOf = (id) => home.names?.[id] ?? id;
  const pending = admin ? await api(path + "/invitations") : [];
  view("house");
  el("back").onclick = () => run(homes);
  el("dashboard").onclick = () => {
    sessionStorage.setItem("aangan.live", JSON.stringify({ session, id }));
    location.replace(destination);
  };
  el("name").textContent = home.name;
  const others = Object.keys(home.members).filter(
    (name) => name !== home.viewer,
  );
  for (const [member, role] of Object.entries(home.members)) {
    const row = line(
      "members",
      nameOf(member) + " · " + role + (member === home.admin ? " · Admin" : ""),
    );
    if (admin && member !== home.viewer)
      button(row, "Remove", async () => {
        if (
          !confirm(
            "Remove " +
              nameOf(member) +
              "? Their open tasks will need a new owner.",
          )
        )
          return;
        await api(path + "/members/" + member, "DELETE");
        await house(id);
      });
  }
  const available = ["anaya", "ma", "kabir", "riya", "neha"].filter(
    (name) =>
      !Object.keys(home.members).some(
        (id) => nameOf(id).toLowerCase() === name,
      ),
  );
  el("invite").hidden = !admin || !available.length;
  for (const name of available)
    el("invite").elements.recipient.add(new Option(name, name));
  if (mode === "supabase") {
    el("invite").hidden = !admin;
    const input = document.createElement("input");
    input.name = "recipient";
    input.required = true;
    input.pattern = "[0-9a-fA-F\\-]{36}";
    el("invite").elements.recipient.parentElement.replaceChildren(
      "Recipient account ID",
      input,
    );
  }
  if (admin && mode) {
    el("data").hidden = false;
    el("export").onclick = () =>
      run(async () => {
        const data = await api(path + "/export");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify(data, null, 2)], {
            type: "application/json",
          }),
        );
        a.download = "aangan-household.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      });
    el("delete").onclick = () =>
      run(async () => {
        const confirm = prompt(
          "Permanently delete this household for everyone? Type its exact name to confirm.",
        );
        if (confirm === null) return;
        if (confirm !== home.name)
          throw Error("The name didn’t match. Nothing was deleted.");
        await api(path + "/delete", "POST", { confirm });
        sessionStorage.removeItem("aangan.live");
        await homes();
      });
  }
  el("invite").onsubmit = (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    run(async () => {
      await api(path + "/invitations", "POST", data);
      await house(id);
    });
  };
  for (const invite of pending) {
    const row = line(
      "links",
      invite.recipient + " · " + invite.role + " · Pending",
    );
    const input = document.createElement("input");
    input.readOnly = true;
    input.setAttribute("aria-label", "Link for " + invite.recipient);
    input.value = new URL(invite.link, location.origin).href;
    input.onclick = () => input.select();
    row.append(input);
    button(row, "Copy link", async () => {
      await navigator.clipboard.writeText(input.value);
      el("status").textContent = "Link copied.";
    });
    button(row, "Revoke", async () => {
      await api(path + "/invitations/" + invite.id, "DELETE");
      await house(id);
    });
  }
  const transfer = admin && others.length > 0;
  el("next").hidden = !transfer;
  if (transfer)
    for (const name of others)
      el("leave").elements.successor.add(new Option(nameOf(name), name));
  el("consequence").textContent = admin
    ? transfer
      ? "Your successor will manage the household. Pending links will close."
      : "Leaving as the last member deletes this household."
    : "Your open tasks will be unassigned. Shared history will remain.";
  el("leave").onsubmit = (e) => {
    e.preventDefault();
    if (!confirm("Leave this household?")) return;
    const body = transfer
      ? { successor: e.target.elements.successor.value }
      : {};
    run(async () => {
      await api(path + "/leave", "POST", body);
      await homes();
    });
  };
}
let pending = false;
async function run(action) {
  if (pending) return;
  pending = true;
  const submit = el("enter");
  if (submit) {
    submit.disabled = true;
    el("language").disabled = true;
    submit.textContent = hindi ? "साइन इन हो रहा है…" : "Signing in…";
  }
  el("status").textContent = "";
  try {
    await action();
  } catch (error) {
    el("status").textContent =
      submit && error instanceof TypeError
        ? hindi
          ? "इंटरनेट कनेक्शन जाँचें और फिर कोशिश करें।"
          : "Check your connection and try again."
        : error.message;
    if (submit && el("secret")) el("secret").focus();
  } finally {
    if (submit) {
      el("language").disabled = false;
      submit.disabled = false;
      submit.textContent = hindi ? "साइन इन करें" : "Sign in";
    }
    pending = false;
  }
}
el("logout").onclick = () =>
  run(async () => {
    try {
      await api("session", "DELETE");
    } finally {
      login();
    }
  });
document.addEventListener("submit", (e) => {
  if (e.defaultPrevented) return;
  e.preventDefault();
  const form = e.target;
  const values = Object.fromEntries(new FormData(form));
  run(async () => {
    if (form.id === "login") {
      if (!el("secret")) form.reset();
      else {
        el("secret").value = "";
        el("secret").type = "password";
        translateLogin();
      }
      session = await api(
        "session",
        "POST",
        mode === "supabase" ? values : { code: values.code.trim() },
      );
      expiryTimer = setTimeout(
        login,
        Math.max(0, session.expires - Date.now()),
      );
      await homes();
      if (invitation && /^[0-9a-f-]{36}$/.test(invitation)) await review();
    } else if (form.id === "create") {
      const home = await api(
        "households",
        "POST",
        mode === "supabase" ? values : { name: values.name },
      );
      await house(home.id);
    } else if (form.id === "consent") {
      const home = await api("invitations/" + invitation + "/accept", "POST", {
        consent: true,
        ...(mode === "supabase" ? { display: values.display } : {}),
      });
      await house(home.id);
    }
  });
});
async function start() {
  mode = (await api("health")).mode;
  if (mode === "supabase")
    document.querySelector("footer").textContent =
      "Shared household · Use fictional information only";
  if (mode === "local")
    document.querySelector("footer").textContent =
      "Saved on this computer · Use fictional information only";
  const live = JSON.parse(sessionStorage.getItem("aangan.live") || "null");
  if (!invitation && live?.session?.expires > Date.now()) {
    session = live.session;
    expiryTimer = setTimeout(login, session.expires - Date.now());
    run(homes);
  } else login();
}
start().catch(() => {
  el("status").textContent = "Couldn’t connect. Reload to try again.";
});

window.addEventListener("pageshow", (event) => {
  if (event.persisted) location.reload();
});
