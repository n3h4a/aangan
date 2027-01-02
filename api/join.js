const el = (id) => document.getElementById(id);
let session, expiryTimer;
let mode;
const params = new URLSearchParams(location.search);
const entryRoute = params.get("access");
const requestedView = params.get("view");
const destination = ["home", "plan", "memories", "family", "settings"].includes(
  requestedView,
)
  ? "/app/#/" + requestedView
  : "/app/";
const callback = params.get("code");
const callbackError =
  params.has("error") || /^#(error|access_token)=/.test(location.hash);
let requestedPerson =
  location.hash.match(/^#request=([0-9a-f-]{36})$/i)?.[1] || "";
let invitation = /^[0-9a-f-]{36}$/.test(location.hash.slice(1))
  ? location.hash.slice(1)
  : "";
if (location.hash || callback || callbackError)
  history.replaceState(null, "", location.pathname);
window.addEventListener("hashchange", () => location.reload());

let hindi = false;
function accessText(key) {
  return accessCopy[key][hindi ? 1 : 0];
}
function translateLogin() {
  document.documentElement.lang = accessText("languageCode");
  el("language").textContent = accessText("languageToggle");
  el("jump").textContent = accessText("jump");
  el("jump").setAttribute("aria-label", accessText("signInLabel"));
  el("eyebrow").textContent = accessText("journal");
  el("guideTitle").textContent = accessText("guide");
  el("steps").replaceChildren(
    ...[
      ["08:45", accessText("example0845")],
      ["11:00", accessText("example1100")],
      ["19:00", accessText("example1900")],
    ].map(([time, text]) => {
      const item = document.createElement("li");
      const clock = document.createElement("time");
      clock.textContent = time;
      item.append(clock, text);
      return item;
    }),
  );
  if (!el("courtyard")) {
    const end = document.createElement("em");
    end.textContent = accessText("titleEnd");
    el("headline").replaceChildren(accessText("titleStart"), end);
    el("promise").textContent = accessText("promise");
  }
  if (el("demo")) el("demo").textContent = accessText("familyDemo");
  if (el("parentDemo")) {
    el("parentDemo").textContent = accessText("parentDemo");
    el("parentDemo").href = "/demo/?start=parent" + (hindi ? "&lang=hi" : "");
    if (!el("courtyard")) el("sample").textContent = accessText("sample");
  }
  el("begin").textContent = hindi ? "अपना आँगन बनाएँ" : "Start my family space";
  el("about").textContent = hindi
    ? "अलग शहर, एक परिवार। फ़ोन का समय तय करें, काम बाँटें और घर की छोटी बातें सँजोएँ।"
    : "For families living apart. Decide who’ll call home, share the errands and keep little notes together.";
  el("begin").onclick = () => {
    changeStep("signup");
  };
  el("who").textContent = accessText("access");
  el("welcome").textContent = accessText("welcome");
  el("intro").textContent = invitation
    ? accessText("invitation")
    : accessText("signInPrompt");
  el("emailLabel").textContent = accessText("email");
  el("secretLabel").textContent = accessText("password");
  el("enter").textContent = accessText("signIn");
  el("reveal").textContent =
    el("secret").type === "password" ? accessText("show") : accessText("hide");
  paintAccount();
  document.querySelector("footer").textContent = accessText("footer");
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
    ? mode === "supabase"
      ? "Private family space"
      : "Signed in as " + session.user
    : "Household access";
  el("logout").hidden = !session;
  el("status").textContent = "";
}
function showAccess() {
  document.querySelector(".panel").scrollIntoView({ block: "center" });
  document
    .querySelector("#login input:enabled")
    ?.focus({ preventScroll: true });
}
el("jump").onclick = showAccess;
function login(start = "login") {
  clearTimeout(expiryTimer);
  sessionStorage.removeItem("aangan.draft.live");
  sessionStorage.removeItem("aangan.live");
  session = undefined;
  view(mode === "supabase" ? "account" : "signin");
  if (mode === "supabase") {
    step = ["signup", "recover"].includes(start) ? start : "login";
    pendingSession = undefined;
    bindAccount();
    translateLogin();
    if (
      requestedPerson ||
      invitation ||
      entryRoute ||
      callback ||
      callbackError
    )
      showAccess();
    el("reveal").onclick = () => {
      const field = el("secret");
      field.type = field.type === "password" ? "text" : "password";
      translateLogin();
    };
  } else if (invitation)
    el("intro").textContent =
      "Sign in to review your invitation. You decide whether to join.";
}
async function api(path, method = "GET", data, retry) {
  const current = session;
  const headers = { "Content-Type": "application/json" };
  if (retry) headers["Idempotency-Key"] = retry;
  if (current) headers.Authorization = "Bearer " + current.token;
  const response = await fetch("/api/v1/" + path, {
    method,
    headers,
    body: JSON.stringify(data),
  });
  const body = await response.json();
  if (current?.user !== session?.user) throw Error("Sign in again.");
  if (response.status === 401) {
    if (!current && el("secret")) throw Error(accessText("badLogin"));
    login();
    throw Error(
      current
        ? "Session expired. Sign in again."
        : "Check your sign-in details.",
    );
  }
  if (body.error === "recent_login_required")
    throw Error("Sign out and sign in again before deleting your account.");
  if (response.status === 503 && path === "close-account")
    throw Error(
      "Could not confirm deletion. Please sign in again to check your account.",
    );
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
  if (mode === "supabase") securityPanel(items);
  if (mode === "supabase") welcomeHome(items);
  for (const item of items)
    button(line("list", item.name), "Manage", () => house(item.id));
}
async function openHomeOrInvitation() {
  if (!invitation) return homes();
  // Never expose a competing create-household form while resolving an invite.
  try {
    await review();
  } catch (error) {
    if (session) await homes();
    throw error;
  }
}
async function review() {
  const preview = await api("invitations/" + invitation);
  view("review");
  if (mode === "supabase") familyName(el("consent"));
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
      invitation = "";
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
  if (mode === "supabase")
    sessionStorage.setItem("aangan.live", JSON.stringify({ session, id }));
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
              "? Their photos, voice notes and book pages will be deleted. Their open tasks will need a new owner.",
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
        if (
          !confirm(
            "Download notes and tasks to this device? This excludes the calendar, album and family book. Copies can remain after entries are removed.",
          )
        )
          return;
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
        sessionStorage.removeItem("aangan.draft.live");
        sessionStorage.removeItem("aangan.live");
        await homes();
      });
  }
  el("invite").onsubmit = (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    run(async () => {
      const created = await api(path + "/invitations", "POST", data);
      requestedPerson = "";
      await house(id);
      const row = el("invite-" + created.id);
      if (row) {
        row.scrollIntoView({ block: "center" });
        row.querySelector("input").focus({ preventScroll: true });
      }
    });
  };
  for (const invite of pending) {
    const row = line(
      "links",
      invite.recipient + " · " + invite.role + " · Pending",
    );
    row.id = "invite-" + invite.id;
    shareCard(
      row,
      new URL(invite.link, location.origin).href,
      "Link for " + invite.recipient,
      "Come join our home on Aangan. Sign in to review the invitation.",
    );
    if (invite.expires)
      row.append(
        piece("small", "Expires " + new Date(invite.expires).toLocaleString()),
      );
    button(row, "Revoke", async () => {
      await api(path + "/invitations/" + invite.id, "DELETE");
      await house(id);
    });
  }
  if (mode === "supabase") firstVisit(home, path, admin, pending);
  const transfer = admin && others.length > 0;
  el("next").hidden = !transfer;
  if (transfer)
    for (const name of others)
      el("leave").elements.successor.add(new Option(nameOf(name), name));
  el("consequence").textContent = admin
    ? transfer
      ? "Your successor will manage the household. Pending links will close."
      : "Leaving as the last member deletes this household."
    : "Your open tasks will be unassigned. Your photos, voice notes and book pages will be deleted. Written history stays.";
  el("leave").onsubmit = (e) => {
    e.preventDefault();
    if (admin && !transfer) {
      const typed = prompt(
        "Leaving will permanently delete this household. Type its exact name to continue.",
      );
      if (typed !== home.name) return;
    } else if (
      !confirm(
        "Leave this household? Your photos, voice notes and book pages will be deleted. Access and reminders will stop. Shared plans and text history remain.",
      )
    )
      return;
    const body = transfer
      ? { successor: e.target.elements.successor.value }
      : {};
    run(async () => {
      await api(path + "/leave", "POST", body);
      sessionStorage.removeItem("aangan.draft.live");
      sessionStorage.removeItem("aangan.live");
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
    for (const b of document.querySelectorAll("#content button"))
      b.disabled = true;
    el("language").disabled = true;
    submit.textContent = accessText("working");
  }
  el("status").textContent = "";
  try {
    await action();
  } catch (error) {
    el("status").textContent =
      submit && error instanceof TypeError
        ? accessText("connection")
        : error.message;
    if (submit) announce(el("status").textContent);
  } finally {
    if (submit) {
      el("language").disabled = false;
      if (submit.isConnected) {
        for (const b of document.querySelectorAll("#content button"))
          b.disabled = false;
        translateLogin();
      }
    }
    pending = false;
  }
}
el("logout").onclick = () =>
  run(async () => {
    try {
      if (session?.handle)
        await account("logout", { handle: session.handle }, session);
      else await api("session", "DELETE");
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
      if (mode === "supabase") return submitAccount(values);
      form.reset();
      await signedIn(
        await api("session", "POST", { code: values.code.trim() }),
      );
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
      invitation = "";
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
  if (mode === "supabase") {
    if (callback || callbackError) {
      login();
      if (callbackError) return announce(accessText("invalidLink"));
      return run(async () =>
        signedIn(await account("exchange", { code: callback })),
      );
    }
  }
  const live = JSON.parse(sessionStorage.getItem("aangan.live") || "null");
  if (live?.session?.expires > Date.now()) {
    session = live.session;
    schedule();
    run(openHomeOrInvitation);
  } else {
    login(entryRoute);
    if (mode === "supabase") {
      options = await account("options").catch(() => ({}));
      if (el("secret")) translateLogin();
    }
  }
}
start().catch(() => {
  el("status").textContent = "Couldn’t connect. Reload to try again.";
});

window.addEventListener("pageshow", (event) => {
  if (event.persisted) location.reload();
});
