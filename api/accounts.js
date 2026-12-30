// Loaded before the household portal. Nothing here persists a password or a refresh token.
let step = "login",
  options = {},
  pendingSession,
  phone = "",
  enrolling;
const labels = {
  login: ["welcome", "signInPrompt", "signIn"],
  signup: ["startHome", "signupHint", "signup"],
  recover: ["recover", "recoverHint", "sendLink"],
  reset: ["newPassword", "newPasswordHint", "savePassword"],
  phone: ["phone", "phoneHint", "sendCode"],
  sms: ["code", "smsHint", "verify"],
  factor: ["code", "factorRequired", "verify"],
};
function paintAccount() {
  const [headline, hint, submit] = labels[step];
  const login = step === "login",
    signup = step === "signup";
  const waiting = step === "factor" || step === "sms";
  const email = login || signup || step === "recover";
  const password = login || signup || step === "reset";
  const closed = signup && options.signup === false;
  const form = el("login");
  const say = (id, key) => (el(id).textContent = accessText(key));
  say("existing", "signIn");
  el("existing").setAttribute("aria-label", accessText("existingAccount"));
  say("newAccount", "signup");
  say("forgot", "recover");
  say("sms", "phone");
  say("google", "google");
  say("returnLogin", "backLogin");
  say("phoneLabel", "phoneLabel");
  say("codeLabel", "code");
  say("notice", "privacy");
  say("pwHint", "newPasswordHint");
  say("welcome", headline);
  say("intro", closed ? "closed" : invitation && login ? "invitation" : hint);
  say("enter", submit);
  el("existing").setAttribute("aria-pressed", String(login));
  el("newAccount").setAttribute("aria-pressed", String(signup));
  el("existing").parentElement.hidden = !(login || signup);
  el("returnLogin").hidden = login || signup;
  el("forgot").hidden = !login;
  el("google").hidden = !options.google || !(login || signup);
  el("sms").hidden = !options.phone || !(login || signup);
  el("pwHint").hidden = !signup || closed;
  el("enter").hidden = closed;
  el("emailRow").hidden = !email || closed;
  el("secretLabel").hidden = el("secret").parentElement.hidden =
    !password || closed;
  el("phoneRow").hidden = step !== "phone";
  el("codeRow").hidden = !waiting;
  for (const [key, required] of Object.entries({
    email,
    password,
    phone: step === "phone",
    code: waiting,
  })) {
    const field = form.elements.namedItem(key);
    field.disabled = closed || !required;
    field.required = !field.disabled;
  }
  el("secret").autocomplete = login ? "current-password" : "new-password";
  el("secret").minLength = login ? 1 : 10;
  el("secret").maxLength = login ? 1024 : 128;
}
function changeStep(next) {
  step = next;
  el("status").textContent = "";
  el("secret").value = "";
  el("secret").type = "password";
  el("login").elements.code.value = "";
  translateLogin();
  showAccess();
}
function announce(message) {
  const output = el("status");
  output.textContent = message;
  output.tabIndex = -1;
  output.focus();
}
async function account(action, values = {}, identity) {
  const response = await fetch("/api/v1/account/" + action, {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(identity ? { Authorization: "Bearer " + identity.token } : {}),
    },
    body: JSON.stringify(values),
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json();
  if (!response.ok)
    throw Error(
      accessText(
        Object.hasOwn(accessCopy, result.error)
          ? result.error
          : "providerUnavailable",
      ),
    );
  return result;
}
function bindAccount() {
  el("existing").onclick = () => changeStep("login");
  el("newAccount").onclick = () => changeStep("signup");
  el("forgot").onclick = () => changeStep("recover");
  el("sms").onclick = () => changeStep("phone");
  el("returnLogin").onclick = () => {
    if (pendingSession)
      void account(
        "logout",
        { handle: pendingSession.handle },
        pendingSession,
      ).catch(() => {});
    pendingSession = undefined;
    changeStep("login");
  };
  el("google").onclick = () =>
    run(async () => {
      const result = await account("google");
      location.assign(result.redirect);
    });
}
function schedule() {
  clearTimeout(expiryTimer);
  const current = session;
  if (!current) return;
  const refresh = async () => {
    if (current !== session) return;
    if (!current.handle) return login();
    try {
      const renewed = await account("renew", { handle: current.handle });
      if (current !== session) return;
      if (renewed.user !== current.user || renewed.factor) return login();
      session = renewed;
      const stored = JSON.parse(
        sessionStorage.getItem("aangan.live") || "null",
      );
      if (stored?.session.handle === current.handle)
        sessionStorage.setItem(
          "aangan.live",
          JSON.stringify({ ...stored, session }),
        );
      schedule();
    } catch {
      if (current === session) login();
    }
  };
  expiryTimer = setTimeout(
    refresh,
    Math.max(0, current.expires - Date.now() - (current.handle ? 60000 : 0)),
  );
}
async function signedIn(result) {
  if (result.factor || result.reset) {
    pendingSession = result;
    changeStep(result.factor ? "factor" : "reset");
    return;
  }
  pendingSession = undefined;
  session = result;
  schedule();
  await homes();
  if (invitation && /^[0-9a-f-]{36}$/.test(invitation)) await review();
}
async function submitAccount(values) {
  const action = step;
  el("secret").value = "";
  el("secret").type = "password";
  el("login").elements.code.value = "";
  if (action === "factor") {
    const next = await account(
      "verify",
      { code: values.code, factor: pendingSession.factor },
      pendingSession,
    );
    return signedIn({ ...next, reset: pendingSession.reset });
  }
  if (action === "reset") {
    await account("password", values, pendingSession);
    await account(
      "logout",
      { handle: pendingSession.handle },
      pendingSession,
    ).catch(() => {});
    pendingSession = undefined;
    changeStep("login");
    announce(accessText("resetDone"));
    return;
  }
  if (action === "phone")
    phone = values.phone = values.phone.replace(/[ ()-]/g, "");
  if (action === "sms") values.phone = phone;
  const result = await account(action, values);
  if (action === "phone") return changeStep("sms");
  if (result.sent) {
    changeStep("login");
    announce(accessText("emailSent"));
    return;
  }
  await signedIn(result);
}
function securityPanel(items) {
  el("security").hidden = false;
  el("homeTitle").hidden = el("kind").hidden = el("adminHint").hidden = false;
  el("suggestions").replaceChildren();
  for (const suggestion of [
    "🌻 Apna Ghar",
    "🪴 Jaipur Wale",
    "🪔 Hum Paanch",
    "🏡 Our Little World",
  ]) {
    button(el("suggestions"), suggestion, () => {
      const input = el("create").elements.namedItem("name");
      input.value = suggestion;
      input.focus();
    });
  }
  el("otherDevices").onclick = () =>
    run(async () => {
      await account("others", {}, session);
      announce(
        "Other devices will need to sign in again when their current access expires.",
      );
    });
  el("factorToggle").onclick = () =>
    run(async () => {
      const { factor } = await account("security", {}, session);
      if (factor) {
        if (confirm("Turn off your authenticator app for this account?")) {
          await account("remove-factor", { factor }, session);
          announce("Authenticator removed.");
        }
        return;
      }
      const setup = await account("enroll", {}, session);
      enrolling = setup.factor;
      el("setupKey").textContent = setup.secret;
      el("enrollment").hidden = false;
      el("factorToggle").hidden = true;
      el("verifyFactor").elements.code.focus();
    });
  el("stopSetup").onclick = () =>
    run(async () => {
      el("setupKey").textContent = "";
      el("enrollment").hidden = true;
      try {
        await account("remove-factor", { factor: enrolling }, session);
      } finally {
        el("factorToggle").hidden = false;
      }
    });
  el("verifyFactor").onsubmit = (e) => {
    e.preventDefault();
    const code = e.target.elements.code.value;
    e.target.reset();
    run(async () => {
      const next = await account(
        "verify",
        { factor: enrolling, code },
        session,
      );
      sessionStorage.removeItem("aangan.live");
      await signedIn(next);
      announce(
        "Authenticator verified. Keep the app available for your next sign-in.",
      );
    });
  };
  el("closeAccount").disabled = !!items.length;
  el("closeHint").textContent = items.length
    ? "Leave your households first. Transfer administration where needed."
    : "Sign in again if it’s been over ten minutes. Deletion is permanent. Shared history, including past messages, stays in households you left.";
  el("closeAccount").onclick = () =>
    run(async () => {
      if (
        items.length ||
        prompt("Permanently remove your sign-in? Type DELETE to confirm.") !==
          "DELETE"
      )
        return;
      await api("close-account", "POST", { confirm: "DELETE" });
      login();
      announce("Your account was deleted.");
    });
}
