import { refreshPolicy } from "./services/refreshPolicy";
import { clearDraft } from "./features/book/draft";
import { useEffect, useState, useRef } from "react";
import { type Task, type Day } from "./family";

type Login = {
  id: string;
  session: { user: string; token: string; expires: number; handle?: string };
};
type Visit = {
  id: string;
  actor: string;
  kind: "call" | "note" | "okay";
  at: number;
  note?: string;
  hearts?: string[];
};
type Snapshot = {
  names?: Record<string, string>;
  name: string;
  viewer: string;
  members: Record<string, "parent" | "helper">;
  tasks: Task<string>[];
  checkIns: Visit[];
  events: {
    id: string;
    actor: string;
    text: string;
    at: number;
    read: boolean;
  }[];
};
type Write = { path: string; body?: object; version?: number; key: string };
export const connected =
  location.pathname === "/app/" || location.pathname === "/app/index.html";
function login(): Login | null {
  if (!connected) return null;
  try {
    const saved = JSON.parse(sessionStorage.getItem("aangan.live") || "null");
    return (saved?.session?.expires > Date.now() || saved?.session?.handle) &&
      /^[0-9a-f-]{36}$/.test(saved.id)
      ? saved
      : null;
  } catch {
    return null;
  }
}
let credentials = login();

const time = (at: number) =>
  new Date(at).toLocaleTimeString("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  });
function project(s: Snapshot) {
  const names = new Map<string, string>();
  const identifiers = new Map<string, string>();
  for (const id of Object.keys(s.names ?? s.members).sort()) {
    const label = s.names?.[id] ?? id[0].toUpperCase() + id.slice(1);
    let name = label;
    for (let suffix = 2; identifiers.has(name); suffix++)
      name = label + " (" + suffix + ")";
    names.set(id, name);
    identifiers.set(name, id);
  }
  const display = (id: string) => names.get(id) ?? "Former member";
  const parent = s.members[s.viewer] === "parent";
  const roster = Object.keys(s.members).map(display);
  const helpers = Object.keys(s.members)
    .filter((id) => s.members[id] === "helper")
    .map(display);
  const note = s.checkIns.find(
    (c) => c.kind !== "call" && (!parent || c.actor === s.viewer),
  );
  const day: Day = {
    letters: s.checkIns.flatMap((c) =>
      c.kind === "note" && c.note
        ? [
            {
              id: c.id,
              author: display(c.actor),
              at: c.at,
              body: c.note,
              hearts: c.hearts?.map(display) ?? [],
            },
          ]
        : [],
    ),
    latestLetter: note?.kind === "note" ? note.id : undefined,
    tasks: s.tasks.map((t) => ({
      ...t,
      owner: t.owner ? display(t.owner) : null,
      requestedBy: t.requestedBy ? display(t.requestedBy) : undefined,
      title:
        t.call && t.requestedBy ? "Call " + display(t.requestedBy) : t.title,
      offer: t.offer ? { ...t.offer, to: display(t.offer.to) } : undefined,
    })),
    entries: s.events.map((e) => ({
      who: display(e.actor),
      text: e.text,
      at: e.at,
      time: time(e.at),
    })),
    note: note?.kind === "okay" ? "I’m doing well today." : (note?.note ?? ""),
    stamp: note ? time(note.at) : "00:00",
    hearts: note?.hearts?.map(display) ?? [],
  };
  return {
    day,
    draftScope: JSON.stringify([
      credentials?.session.user,
      credentials?.id,
      s.viewer,
    ]),
    idOf: (name: string) => identifiers.get(name),
    parent,
    roster,
    helpers,
    person: display(s.viewer),
    name: s.name,
    author: note && display(note.actor),
    noteId: note?.id,
    noteAt: note?.at,
    noteDate:
      note &&
      new Date(note.at).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      }),
    okay: note?.kind === "okay",
    unread: s.events.filter((e) => !e.read).map((e) => e.id),
    ids: s.events.map((e) => e.id),
  };
}
export type Live = ReturnType<typeof useLive>;
export function useLive() {
  const [home, setHome] = useState<ReturnType<typeof project>>();
  const [signedOut, setSignedOut] = useState(false);
  const [stamp, setStamp] = useState("");
  const [down, setDown] = useState(!navigator.onLine);
  const [busy, setBusy] = useState(false);
  type Notice =
    | "slotTaken"
    | "timePassed"
    | "planChanged"
    | "saveFailed"
    | "unconfirmed"
    | "";
  const [notice, setNotice] = useState<Notice>("");
  const running = useRef(false);
  const read = useRef<AbortController | null>(null);
  const retry = useRef<Write | null>(null);
  const pace = useRef(refreshPolicy());
  const last = useRef("");
  const schedule = useRef<() => void>(() => {});
  const base = "/api/v1/households/" + credentials?.id;
  const auth = () => ({
    authorization: "Bearer " + credentials?.session.token,
  });
  function exit() {
    last.current = "";
    clearDraft("live");
    sessionStorage.removeItem("aangan.live");
    credentials = null;
    setHome(undefined);
    const route = location.hash.slice(2);
    if (route === "notifications")
      sessionStorage.setItem("aangan.openInbox", "1");
    location.replace(
      location.hash.startsWith("#/") &&
        ["home", "plan", "family", "memories", "settings"].includes(route)
        ? "/join/?access=login&view=" + route
        : "/join/",
    );
  }
  async function settings(
    path: "alerts" | "privacy" | "days" | "book",
    data: object,
  ) {
    const before = credentials;
    if (!before || !navigator.onLine) throw Error("offline");
    const res = await fetch(base + "/" + path, {
      method: "POST",
      headers: { ...auth(), "Content-Type": "application/json" },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify(data),
    });
    if (
      path === "days" &&
      res.status === 409 &&
      (await res.json()).error === "shelf_full"
    )
      throw Error("full");
    if (path === "book" && res.status === 409)
      throw Error(
        (await res.json()).error === "book_full" ? "full" : "changed",
      );
    if (!res.ok || before !== credentials) throw Error("unavailable");
    return res.json();
  }
  const alerts = (data: object) => settings("alerts", data);
  async function privacy(data: {
    op: "review" | "remove" | "stop";
    id?: string;
    confirm?: boolean;
  }) {
    const result = await settings("privacy", data);
    if (data.op !== "review") {
      stopRead();
      changes.current?.postMessage("refresh");
      await sync();
    }
    return result;
  }
  const changes = useRef<BroadcastChannel | null>(null);
  const renewing = useRef(false);
  async function renew() {
    if (
      !credentials?.session.handle ||
      renewing.current ||
      running.current ||
      !navigator.onLine
    )
      return;
    renewing.current = true;
    stopRead();
    const before = credentials;
    setBusy(true);
    try {
      const result = await fetch("/api/v1/account/renew", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle: before.session.handle }),
        signal: AbortSignal.timeout(12000),
      });
      if (credentials !== before) return;
      if (!result.ok) {
        if (result.status === 401 || result.status === 400) exit();
        else {
          pace.current.failed();
          setDown(true);
        }
        return;
      }
      const session = await result.json();
      if (credentials !== before) return;
      if (session.user !== before.session.user || session.factor) {
        exit();
        return;
      }
      sessionStorage.setItem(
        "aangan.live",
        JSON.stringify({ session, id: before.id }),
      );
      credentials = { session, id: before.id };
      setDown(false);
      setStamp("");
    } catch {
      if (credentials === before) {
        pace.current.failed();
        setDown(true);
      }
    } finally {
      renewing.current = false;
      setBusy(false);
      schedule.current();
    }
  }
  async function sync() {
    if (
      !credentials ||
      renewing.current ||
      running.current ||
      read.current ||
      !navigator.onLine
    )
      return;
    const ctrl = new AbortController();
    read.current = ctrl;
    const timeout = setTimeout(() => ctrl.abort(), 6000);
    try {
      const res = await fetch(base, {
        headers: auth(),
        signal: ctrl.signal,
        cache: "no-store",
      });
      if (ctrl !== read.current) return;
      if (res.status === 401 || res.status === 403 || res.status === 404) {
        exit();
        return;
      }
      if (!res.ok) throw Error();
      const raw = await res.text();
      if (ctrl !== read.current) return;
      const changed = raw !== last.current;
      const data: Snapshot = JSON.parse(raw);
      if (changed) {
        setHome(project(data));
        last.current = raw;
      }
      if (!retry.current)
        pace.current.received(
          changed,
          data.tasks.some((t) => !t.done && (t.call || t.offer)),
        );
      setStamp(
        new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata" }),
      );
      setDown(false);
    } catch {
      if (read.current === ctrl) {
        if (!retry.current) pace.current.failed();
        setDown(true);
      }
    } finally {
      clearTimeout(timeout);
      if (read.current === ctrl) {
        read.current = null;
        schedule.current();
      }
    }
  }
  function stopRead() {
    read.current?.abort();
    read.current = null;
  }
  async function commit(job: Write) {
    if (!credentials || running.current || !navigator.onLine) return;
    running.current = true;
    pace.current.wake();
    setBusy(true);
    stopRead();
    try {
      const res = await fetch(base + "/" + job.path, {
        method: job.body ? "POST" : "DELETE",
        headers: {
          ...auth(),
          "Content-Type": "application/json",
          "Idempotency-Key": job.key,
          ...(job.version ? { "If-Match": '"' + job.version + '"' } : {}),
        },
        body: JSON.stringify(job.body),
        signal: AbortSignal.timeout(7000),
      });
      if (!credentials) return;
      if (res.status === 401) {
        exit();
        return;
      }
      if (res.status >= 500) throw Error();
      retry.current = null;
      if (!res.ok) {
        const code = (await res.json().catch(() => ({}))).error;
        setNotice(
          code === "slot_taken"
            ? "slotTaken"
            : code === "invalid_time"
              ? "timePassed"
              : [409, 412, 404].includes(res.status)
                ? "planChanged"
                : "saveFailed",
        );
      } else {
        setNotice("");
        changes.current?.postMessage("refresh");
      }
      return res.ok;
    } catch {
      if (!credentials) return;
      pace.current.failed();
      retry.current = job;
      setDown(true);
      setNotice("unconfirmed");
      // The retry queue owns this change now. Never submit the draft twice.
      return true;
    } finally {
      running.current = false;
      await sync();
      setBusy(false);
    }
  }
  function save(path: string, body?: object, version?: number) {
    if (
      !running.current &&
      !busy &&
      !down &&
      !retry.current &&
      navigator.onLine
    )
      return commit({ path, body, version, key: crypto.randomUUID() });
  }
  useEffect(() => {
    if (!connected || signedOut) return;
    if (!credentials) {
      if (!navigator.onLine) {
        setDown(true);
        window.addEventListener("online", exit, { once: true });
        return () => window.removeEventListener("online", exit);
      }
      exit();
      return;
    }
    const expiry = credentials.session.handle
      ? undefined
      : setTimeout(exit, Math.max(0, credentials.session.expires - Date.now()));
    let tick: number;
    // Keep a fallback timer during hung requests. Guards above prevent overlap.
    const arm = () => {
      window.clearTimeout(tick);
      if (!credentials || !navigator.onLine) return;
      tick = window.setTimeout(
        poll,
        pace.current.delay(document.hidden, !!retry.current),
      );
    };
    schedule.current = arm;
    function poll() {
      arm();
      if (!navigator.onLine) {
        stopRead();
        setDown(true);
        return;
      }
      if (
        credentials?.session.handle &&
        credentials.session.expires - Date.now() < 60000
      ) {
        void renew();
        return;
      }
      if (retry.current) void commit(retry.current);
      else void sync();
    }
    const refresh = () => {
      pace.current.wake();
      poll();
    };
    let channel: BroadcastChannel | undefined;
    try {
      channel = new BroadcastChannel("aangan-household-" + credentials.id);
      channel.onmessage = () => {
        if (!document.hidden) refresh();
      };
      changes.current = channel;
    } catch {
      /* Polling also works when storage is restricted. */
    }
    const visible = () => {
      if (document.hidden) arm();
      else refresh();
    };
    document.addEventListener("visibilitychange", visible);
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("pageshow", restore);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    window.addEventListener("focus", refresh);
    refresh();
    return () => {
      stopRead();
      clearTimeout(expiry);
      schedule.current = () => {};
      window.clearTimeout(tick);
      channel?.close();
      changes.current = null;
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [signedOut]);
  async function signOut() {
    // Hide the plan before waiting for a device that may be offline.
    const onlineAtSignOut = navigator.onLine;
    const handle = credentials?.session.handle;
    const stopAlerts = async () => {
      const reg = await navigator.serviceWorker?.getRegistration("./");
      const sub = await reg?.pushManager?.getSubscription();
      if (!sub) return;
      await sub.unsubscribe();
      if (navigator.onLine)
        await fetch(base + "/alerts", {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({ op: "disable", endpoint: sub.endpoint }),
          signal: AbortSignal.timeout(3500),
        });
    };
    const headers = auth();
    last.current = "";
    clearDraft("live");
    sessionStorage.removeItem("aangan.live");
    credentials = null;
    stopRead();
    retry.current = null;
    setHome(undefined);
    setSignedOut(true);
    await stopAlerts().catch(() => {});
    if (!onlineAtSignOut || !navigator.onLine) return;
    try {
      await fetch(handle ? "/api/v1/account/logout" : "/api/v1/session", {
        method: handle ? "POST" : "DELETE",
        body: handle ? JSON.stringify({ handle }) : undefined,
        headers: { ...headers, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(4000),
      });
      location.replace("/join/");
    } catch {
      // Local sign-out still holds if the server cannot be reached.
    }
  }
  return {
    home,
    stamp,
    down,
    busy,
    notice,
    save,
    alerts,
    privacy,
    book: (data: object) => settings("book", data),
    days: (data: object) => settings("days", data),
    pending: !!retry.current,
    signOut,
    signedOut,
    sync: () => {
      pace.current.wake();
      return sync();
    },
    locked: busy || down || !!retry.current,
  };
}
