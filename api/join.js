const el = (id) => document.getElementById(id);
let session, expiryTimer;
const invitation = location.hash.slice(1);
if (invitation) history.replaceState(null, "", location.pathname);
window.addEventListener("hashchange", () => location.reload());

function view(template) {
  el("content").replaceChildren(el(template).content.cloneNode(true));
  el("who").textContent = session
    ? "Signed in as " + session.user
    : "Household access";
  el("logout").hidden = !session;
  el("status").textContent = "";
}
function login() {
  clearTimeout(expiryTimer);
  sessionStorage.removeItem("aangan.live");
  session = undefined;
  view("signin");
  if (invitation)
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
    login();
    throw Error(
      current ? "Session expired. Sign in again." : "Check your test code.",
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
  const admin = home.admin === session.user;
  const pending = admin ? await api(path + "/invitations") : [];
  view("house");
  el("back").onclick = () => run(homes);
  el("dashboard").onclick = () => {
    sessionStorage.setItem("aangan.live", JSON.stringify({ session, id }));
    location.replace("/app/");
  };
  el("name").textContent = home.name;
  const others = Object.keys(home.members).filter(
    (name) => name !== session.user,
  );
  for (const [member, role] of Object.entries(home.members)) {
    const row = line(
      "members",
      member + " · " + role + (member === home.admin ? " · Admin" : ""),
    );
    if (admin && member !== session.user)
      button(row, "Remove", async () => {
        if (
          !confirm(
            "Remove " + member + "? Their open tasks will need a new owner.",
          )
        )
          return;
        await api(path + "/members/" + member, "DELETE");
        await house(id);
      });
  }
  const available = ["anaya", "ma", "kabir", "riya", "neha"].filter(
    (name) => !Object.hasOwn(home.members, name),
  );
  el("invite").hidden = !admin || !available.length;
  for (const name of available)
    el("invite").elements.recipient.add(new Option(name, name));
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
      el("leave").elements.successor.add(new Option(name, name));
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
  el("status").textContent = "";
  try {
    await action();
  } catch (error) {
    el("status").textContent = error.message;
  } finally {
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
      form.reset();
      session = await api("session", "POST", { code: values.code.trim() });
      expiryTimer = setTimeout(
        login,
        Math.max(0, session.expires - Date.now()),
      );
      await homes();
      if (invitation && /^[0-9a-f-]{36}$/.test(invitation)) await review();
    } else if (form.id === "create") {
      const home = await api("households", "POST", values);
      await house(home.id);
    } else if (form.id === "consent") {
      const home = await api("invitations/" + invitation + "/accept", "POST", {
        consent: true,
      });
      await house(home.id);
    }
  });
});
function start() {
  const live = JSON.parse(sessionStorage.getItem("aangan.live") || "null");
  if (!invitation && live?.session?.expires > Date.now()) {
    session = live.session;
    expiryTimer = setTimeout(login, session.expires - Date.now());
    run(homes);
  } else login();
}
start();
