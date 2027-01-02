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
  verifyMail: ["inboxTitle", "confirmHelp", "signIn"],
  resetMail: ["inboxTitle", "resetHelp", "signIn"],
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
  const mailStep = signup || step === "recover";
  const inbox = step === "verifyMail" || step === "resetMail";
  say("notice", options.externalMail ? "mailReady" : mailStep ? "previewMail" : "privacy");
  el("notice").hidden=inbox;
  el("retryEmail").hidden=!inbox;
  say("retryEmail",step==="verifyMail"?"retrySignup":"retryRecovery");
  el("practicePath").hidden = !mailStep || !el("demo");
  say("practiceLink", "tryCall");
  el("practiceLink").href = "/demo/?pilot=practice" + (hindi ? "&lang=hi" : "");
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
  el("enter").hidden = closed||inbox;
  el("enter").disabled = closed||inbox;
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
  el("retryEmail").onclick=()=>changeStep(step==="verifyMail"?"signup":"recover");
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
  await openHomeOrInvitation();
}
async function submitAccount(values) {
  const action = step;
  if(action==="verifyMail"||action==="resetMail")return;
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
    changeStep(action==="signup"?"verifyMail":"resetMail");
    const heading=el("welcome");
    heading.tabIndex=-1;
    heading.focus();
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

// A request only identifies a recipient. The administrator still creates the
// invitation, and the recipient must sign in and explicitly accept it.
function piece(tag, text, style) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (style) node.className = style;
  return node;
}
function shareCard(parent, link, label, message) {
  const field = piece("input");
  field.readOnly = true;
  field.value = link;
  field.setAttribute("aria-label", label);
  field.onclick = () => field.select();
  const feedback = piece("div", "", "hint");
  feedback.setAttribute("role", "status");
  parent.append(field);
  button(parent, "Copy link", async () => {
    try {
      await navigator.clipboard.writeText(link);
      feedback.textContent = "Link copied. Send it privately.";
    } catch {
      field.focus();
      field.select();
      feedback.textContent = "Select Copy to copy the highlighted link.";
    }
  });
  if (navigator.share)
    button(parent, "Share privately", async () => {
      try {
        await navigator.share({ title: "Aangan", text: message, url: link });
      } catch (e) {
        if (e.name !== "AbortError")
          feedback.textContent = "Try copying the link instead.";
      }
    });
  parent.append(feedback);
}
function familyName(form) {
  const input = form.elements.display;
  const label = piece("label", "Family relationship (optional)");
  const select = piece("select");
  for (const name of [
    "",
    "Mother",
    "Father",
    "Grandparent",
    "Daughter",
    "Son",
    "Sibling",
    "Partner",
    "Friend",
    "Caregiver",
    "Other",
  ]) {
    select.add(new Option(name || "Just use my name", name));
  }
  label.append(select);
  const custom = piece("input");
  custom.hidden = true;
  custom.maxLength = 24;
  custom.placeholder = "e.g. Maasi";
  custom.setAttribute("aria-label", "Your relationship");
  const preview = piece("p", "", "namePreview");
  const update = () => {
    const other = select.value === "Other";
    custom.hidden = !other;
    custom.required = other;
    const relation = other ? custom.value.trim() : select.value;
    const name = input.value.trim();
    const full = relation ? name + " · " + relation : name;
    input.setCustomValidity(
      full.length > 60
        ? "Shorten your name or relationship to fit 60 characters together."
        : "",
    );
    custom.setCustomValidity(other && !relation ? "Enter a relationship." : "");
    preview.textContent = name
      ? "Your family will see “" + full + "”"
      : "Choose what everyone calls you. Your relationship won’t change your permissions.";
    return full;
  };
  input.parentElement.after(label, custom, preview);
  for (const node of [input, select, custom]) node.oninput = update;
  update();
  form.addEventListener("formdata", (e) => {
    e.formData.set("display", update());
  });
}
function welcomeHome(items) {
  const title = el("content").querySelector("h1");
  title.before(
    piece("div", hindi ? "अपना आँगन" : "Make yourself at home", "stamp"),
  );
  const intro = piece("div", "", "postcard");
  const request = piece("div", "", "postcard");
  const create = el("create");
  el("address").hidden = true;
  el("security").before(create, request);
  familyName(create);
  request.append(
    piece("h2", "Already have a family here?"),
    piece(
      "p",
      "Send your personal link to the person who manages your home. It contains your account ID. They can invite you, but it gives them no access to your account.",
    ),
  );
  shareCard(
    request,
    location.origin + "/join/#request=" + session.user,
    "My request link",
    "Please invite me to our family on Aangan. Open this link and choose our home.",
  );
  if (requestedPerson) {
    intro.append(
      piece("h2", "Someone would like to join"),
      piece(
        "p",
        "Confirm who sent the link privately. Choose a home you manage, then check their role before inviting them.",
      ),
    );
    button(intro, "Dismiss request", () => {
      requestedPerson = "";
      intro.remove();
    });
  } else {
    intro.append(
      piece(
        "h2",
        items.length ? "Where are you headed?" : "Who are you here with?",
      ),
      piece(
        "p",
        hindi
          ? "अपने परिवार के लिए घर बनाएँ या परिवार से न्योता माँगें।"
          : "Start a private space for calls, everyday plans and little notes. If someone already started one, ask to join theirs.",
      ),
    );
  }
  const choices = piece("div", "", "choices");
  function jump(node) {
    node.scrollIntoView({ block: "start" });
    node.querySelector("input,button")?.focus({ preventScroll: true });
  }
  button(choices, "Start a home", () => jump(create));
  button(choices, "Ask to join", () => jump(request));
  intro.append(choices);
  title.after(intro);
  if (items.length) {
    create.hidden = true;
    choices.firstElementChild.onclick = () => {
      create.hidden = false;
      jump(create);
    };
  }
}
function firstVisit(home, path, admin, pending) {
  const parent = home.members[home.viewer] === "parent";
  const empty = parent
    ? !home.checkIns?.some((x) => x.actor === home.viewer)
    : !home.tasks?.some((x) => x.owner === home.viewer);
  const alone = Object.keys(home.members).length === 1;
  const dashboard = el("dashboard");
  if (admin) {
    const label = el("invite").elements.recipient.parentElement;
    label.before(
      piece(
        "p",
        "Ask your relative to sign in, choose Ask to join and send their link privately. Check who sent it before you invite them.",
        "hint",
      ),
    );
    const field = label.querySelector("input");
    label.firstChild.textContent = "Personal link or account ID";
    field.oninput = () => {
      const prefix = location.origin + "/join/#request=";
      const raw = field.value.trim();
      field.value = raw.startsWith(prefix) ? raw.slice(prefix.length) : raw;
    };
    if (requestedPerson) field.value = requestedPerson;
    const role = el("invite").elements.role;
    role.options[0].text = "Family · manage plans";
    role.options[1].text = "Parent · ask for calls";
    el("invite").append(
      piece(
        "p",
        "After creating the invitation, send its link back to that person. Only their signed-in account can accept.",
        "hint",
      ),
    );
  }
  if (!empty && !alone && !requestedPerson && !pending.length) return;
  const welcome = piece("div", "", "postcard");
  welcome.append(
    piece("div", hindi ? "घर में आपका स्वागत है" : "A little hello", "stamp"),
    piece(
      "h2",
      (home.names?.[home.viewer] || "Welcome").split(" · ")[0] +
        ", you’re home.",
    ),
  );
  const actions = piece("div", "", "choices");
  welcome.append(
    piece(
      "p",
      alone
        ? "It’s just you here for now. Anything you add will be visible to people who join later."
        : "Only your household will see what you share here.",
    ),
    actions,
  );
  if (admin)
    button(
      actions,
      pending.length ? "Share invitation" : "Invite family",
      () => {
        const target = pending.length ? el("links") : el("invite");
        target.scrollIntoView({ block: "center" });
        target.querySelector("input")?.focus({ preventScroll: true });
      },
    );
  dashboard.before(welcome);
  if (empty) {
    const draft = piece("form");
    draft.hidden = true;
    const label = piece(
      "label",
      parent ? "A note for everyone" : "What will you take care of?",
    );
    const input = piece("input");
    input.required = true;
    input.maxLength = parent ? 140 : 80;
    input.value = parent
      ? hindi
        ? "आज चाय पर तुम्हारी याद आई।"
        : "Had my chai. Thought of you today."
      : hindi
        ? "घर पर फ़ोन करना"
        : "Call home after chai";
    label.append(input);
    draft.append(label);
    const time = piece("input");
    if (!parent) {
      const when = piece("label", "Today’s time in India");
      time.type = "time";
      time.required = true;
      when.append(time);
      draft.append(when);
    }
    const submit = piece(
      "button",
      parent ? "Share note" : "Add to my plan",
      "primary",
    );
    const feedback = piece("p", "", "hint");
    feedback.setAttribute("role", "status");
    draft.append(submit, feedback);
    welcome.append(draft);
    button(actions, parent ? "Leave a note" : "Plan my first call", () => {
      draft.hidden = !draft.hidden;
      if (!draft.hidden) input.focus();
    });
    let previous, key;
    draft.onsubmit = (e) => {
      e.preventDefault();
      run(async () => {
        const value = input.value.trim();
        if (!value) {
          input.focus();
          return;
        }
        const body = parent
          ? { kind: "note", note: value }
          : { title: value, owner: home.viewer, time: time.value };
        const signature = JSON.stringify(body);
        if (previous !== signature) key = crypto.randomUUID();
        previous = signature;
        submit.disabled = true;
        feedback.textContent = "Saving…";
        try {
          await api(
            path + (parent ? "/check-ins" : "/tasks"),
            "POST",
            body,
            key,
          );
          const result = piece(
            "p",
            parent
              ? "Note saved for your family."
              : "Added to your plan for " + body.time + " IST.",
            "receipt",
          );
          result.setAttribute("role", "status");
          actions.lastElementChild.remove();
          draft.replaceWith(result);
          dashboard.focus();
        } catch (e) {
          submit.disabled = false;
          feedback.textContent =
            "Couldn’t confirm the save. Retry with the same details or check your dashboard.";
          throw e;
        }
      });
    };
  }
  button(welcome, "Maybe later", () => {
    welcome.remove();
    dashboard.focus();
  });
}
