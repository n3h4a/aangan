import { useEffect, useRef, useState, type FormEvent } from "react";
import { signIn, type Plan, type ChangeRequest } from "./supabase";

type Account = Awaited<ReturnType<typeof signIn>>;
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
function configured() {
  try {
    const endpoint = new URL(url);
    return (
      key?.startsWith("sb_publishable_") &&
      (endpoint.protocol === "https:" ||
        (endpoint.protocol === "http:" &&
          ["127.0.0.1", "localhost"].includes(endpoint.hostname)))
    );
  } catch {
    return false;
  }
}

export function Handoffs() {
  const account = useRef<Account | null>(null);
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const working = useRef(false);

  function clear(message: string) {
    account.current = null;
    setPlans(null);
    setNotice(message);
    setBusy(false);
    working.current = false;
  }

  async function load(session: Account, request?: ChangeRequest) {
    if (working.current || session !== account.current) return;
    working.current = true;
    setBusy(true);
    let warning = "";
    try {
      if (request) {
        try {
          await session.change(request);
        } catch {
          warning =
            "Change unconfirmed. Check the latest plan before trying again.";
        }
      }
      const next = await session.plans();
      if (session !== account.current) return;
      setPlans(next);
      if (request) setNotice(warning);
    } catch {
      if (session === account.current)
        clear("Couldn’t verify access. Please reconnect and sign in again.");
    } finally {
      if (session === account.current) {
        working.current = false;
        setBusy(false);
      }
    }
  }

  useEffect(() => {
    const refresh = () => {
      const session = account.current;
      if (!session) return;
      if (Date.now() >= session.expires)
        clear("Session expired. Please sign in again.");
      else void load(session);
    };
    const timer = setInterval(refresh, 5000);
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) clear("Please sign in again.");
    };
    window.addEventListener("pageshow", restore);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", restore);
    };
  }, []);

  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const values = new FormData(form);
    form.reset();
    setBusy(true);
    setNotice("");
    try {
      const session = await signIn(
        url,
        key,
        String(values.get("email")).trim(),
        String(values.get("password")),
      );
      account.current = session;
      await load(session);
    } catch {
      clear("Couldn’t sign in. Check your details and connection.");
    }
  }

  async function leave() {
    const session = account.current;
    clear("");
    try {
      await session?.signOut();
    } catch {
      if (!account.current)
        setNotice("Cleared this tab. The server couldn’t confirm sign-out.");
    }
  }

  return (
    <main className="wrap private-plan">
      <div className="row spread">
        <div className="row brand">
          <img src="./sun.svg" alt="" /> Aangan
        </div>
        {plans && (
          <button className="link" onClick={leave}>
            Sign out
          </button>
        )}
      </div>
      <div className="courtyard-title">
        <h1>{plans ? "Family handoffs" : "Welcome home."}</h1>
      </div>
      <p role="status">{notice}</p>
      {!configured() ? (
        <p>
          Household sign-in needs a Supabase connection.{" "}
          <a href="/">Explore the sample day</a>
        </p>
      ) : !plans ? (
        <form onSubmit={login}>
          <h2>Sign in to your household</h2>
          <label>
            Email
            <input name="email" required type="email" autoComplete="username" />
          </label>
          <label>
            Password
            <input
              name="password"
              required
              type="password"
              autoComplete="current-password"
            />
          </label>
          <button className="primary" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
          <p>For privacy, refreshing this page signs you out of this view.</p>
        </form>
      ) : !plans.length ? (
        <p>No active households for this account.</p>
      ) : (
        plans.map((plan) => (
          <TaskList
            key={plan.id}
            plan={plan}
            disabled={busy}
            send={(request) => {
              if (account.current) void load(account.current, request);
            }}
          />
        ))
      )}
    </main>
  );
}

function TaskList({
  plan,
  disabled,
  send,
}: {
  plan: Plan;
  disabled: boolean;
  send: (request: ChangeRequest) => void;
}) {
  const member = (id: string | null) => plan.members.find((m) => m.id === id);
  const me = member(plan.viewer)!;
  return (
    <section>
      <h2>{plan.name}</h2>
      <p>
        Signed in as {me.name} · {me.role === "helper" ? "Helper" : "Parent"}
      </p>
      {!plan.tasks.length && <p>No tasks yet.</p>}
      {plan.tasks.map((t) => {
        const own = t.owner === me.id;
        const action = (
          operation: ChangeRequest["operation"],
          label: string,
          recipient?: string,
        ) => (
          <button
            key={recipient ?? operation}
            className="outline"
            disabled={disabled}
            onClick={() =>
              send({
                home: plan.id,
                item: t.id,
                expected: t.version,
                operation,
                retry: crypto.randomUUID(),
                recipient,
                offer: ["accept", "decline", "cancel"].includes(operation)
                  ? t.offer?.id
                  : undefined,
              })
            }
          >
            {label}
          </button>
        );
        return (
          <article key={t.id}>
            <div className="row spread">
              <h3>{t.title}</h3>
              <time dateTime={t.scheduledAt}>
                {new Date(t.scheduledAt).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                  day: "numeric",
                  month: "short",
                  hour: "numeric",
                  minute: "2-digit",
                })}{" "}
                IST
              </time>
            </div>
            <p>
              {t.status === "done" ? "Completed by " : "Responsible · "}
              {t.owner
                ? (member(t.owner)?.name ?? "Former member")
                : "Unassigned"}
            </p>
            {t.offer && (
              <p>Waiting for {member(t.offer.to)?.name} to accept.</p>
            )}
            {me.role === "helper" && (
              <div className="row">
                {!t.owner && action("claim", "I’ll do it")}
                {own && t.status === "open" && action("complete", "Mark done")}
                {own &&
                  t.status === "done" &&
                  !t.call &&
                  action("reopen", "Reopen")}
                {own && t.offer && action("cancel", "Cancel handoff")}
                {own &&
                  t.status === "open" &&
                  !t.offer &&
                  plan.members
                    .filter((m) => m.id !== me.id && m.role === "helper")
                    .map((m) => action("offer", "Ask " + m.name, m.id))}
                {t.offer?.to === me.id && (
                  <>
                    {action("accept", "Accept")}
                    {action("decline", "Decline")}
                  </>
                )}
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}
