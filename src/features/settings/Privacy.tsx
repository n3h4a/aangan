import { useEffect, useRef, useState } from "react";
import { ChevronDown, ShieldCheck, Trash2, BellOff } from "lucide-react";
import type { Live } from "../../live";
import type { Translate } from "../../locales";
import "./privacy.css";

type Entry = { id: string; at: number; kind: "note" | "okay"; note?: string };
type Page = { items: Entry[]; more: boolean; devices: number };
type Choice = { op: "remove"; id: string } | { op: "stop" };

export function Privacy({
  live,
  hi,
  L,
}: {
  live?: Live;
  hi: boolean;
  L: Translate;
}) {
  const [open, toggle] = useState(false);
  return (
    <details className="privacy" onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>
        <ShieldCheck size={22} />
        {L("privacyHeading")}
        <ChevronDown size={18} />
      </summary>
      {open &&
        (!live ? (
          <p>{L("demoSharing")}</p>
        ) : (
          <>
            <p>{L("privacyIntro")}</p>
            <p>{L("privacyLeaving")}</p>
            {live.down ? (
              <p role="status">{L("privacyOffline")}</p>
            ) : (
              <History live={live} hi={hi} L={L} />
            )}
          </>
        ))}
    </details>
  );
}

function History({ live, hi, L }: { live: Live; hi: boolean; L: Translate }) {
  const [page, setPage] = useState<Page>();
  const [pending, ask] = useState<Choice>();
  const [busy, setBusy] = useState(true);
  const [issue, fail] = useState(false);
  const [notice, tell] = useState<"withdrawn" | "stoppedAll">();
  const status = useRef<HTMLDivElement>(null);
  const serial = useRef(0);
  async function load(older = false, decision?: Choice) {
    const index = ++serial.current;
    setBusy(true);
    fail(false);
    tell(undefined);
    try {
      if (decision) {
        const changed = await live.privacy({ ...decision, confirm: true });
        if (
          (decision.op === "remove" ? changed?.removed : changed?.stopped) !==
          true
        )
          throw Error();
        if (index !== serial.current) return;
        ask(undefined);
        setPage(undefined);
      }
      const result: Page = await live.privacy({
        op: "review",
        id: older ? page?.items.at(-1)?.id : undefined,
      });
      if (index !== serial.current) return;
      if (!Array.isArray(result?.items) || typeof result.devices !== "number")
        throw Error();
      if (older && page) {
        const known = new Set(page.items.map((x) => x.id));
        result.items = [
          ...page.items,
          ...result.items.filter((x) => !known.has(x.id)),
        ];
      }
      setPage(result);
      if (decision) tell(decision.op === "remove" ? "withdrawn" : "stoppedAll");
    } catch {
      if (index !== serial.current) return;
      setPage(undefined);
      ask(undefined);
      fail(true);
    } finally {
      if (index === serial.current) {
        setBusy(false);
        if (decision) status.current?.focus();
      }
    }
  }
  useEffect(() => {
    void load();
    return () => {
      serial.current++;
    };
  }, []);
  const disabled = busy || live.locked;
  const confirm = (choice: Choice) => (
    <div className="privacyConfirm">
      <p role="alert">
        {L(choice.op === "stop" ? "stopCaution" : "withdrawHelp")}
      </p>
      <button
        className="outline"
        disabled={busy}
        onClick={() => ask(undefined)}
      >
        {L("keepIt")}
      </button>
      <button
        className="privacyDanger"
        disabled={disabled}
        onClick={() => void load(false, choice)}
      >
        {L(choice.op === "stop" ? "stopNow" : "withdrawNow")}
      </button>
    </div>
  );
  return (
    <>
      <div tabIndex={-1} role="status" ref={status}>
        {busy ? L("privacyWait") : notice ? L(notice) : ""}
      </div>
      {issue && (
        <>
          <p role="alert">{L("privacyIssue")}</p>
          <button
            className="outline"
            disabled={disabled}
            onClick={() => void load()}
          >
            {L("privacyRefresh")}
          </button>
        </>
      )}
      {page && (
        <>
          <div className="deviceCount">
            <BellOff size={17} />
            {L("reminderCount", { count: String(page.devices) })}
          </div>
          {page.devices > 0 &&
            (pending?.op === "stop" ? (
              confirm(pending)
            ) : (
              <button
                className="link"
                disabled={disabled || !!pending}
                onClick={() => {
                  tell(undefined);
                  ask({ op: "stop" });
                }}
              >
                {L("stopEverywhere")}
              </button>
            ))}
          {live.home?.parent && (
            <>
              <h3>{L("ownCheckins")}</h3>
              {!page.items.length && <p>{L("noOwn")}</p>}
              <ul>
                {page.items.map((entry) => (
                  <li key={entry.id}>
                    <small>
                      {new Date(entry.at).toLocaleString(
                        hi ? "hi-IN" : "en-IN",
                        {
                          dateStyle: "medium",
                          timeStyle: "short",
                          timeZone: "Asia/Kolkata",
                        },
                      )}{" "}
                      IST
                    </small>
                    <div dir="auto">
                      {entry.kind === "okay"
                        ? L("imDoingWellToday")
                        : entry.note}
                    </div>
                    {pending?.op === "remove" && pending.id === entry.id ? (
                      confirm(pending)
                    ) : (
                      <button
                        className="link"
                        disabled={disabled || !!pending}
                        onClick={() => {
                          tell(undefined);
                          ask({ op: "remove", id: entry.id });
                        }}
                      >
                        <Trash2 size={15} />
                        {L("withdraw")}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {page.more && (
                <button
                  className="outline"
                  disabled={disabled || !!pending}
                  onClick={() => void load(true)}
                >
                  {L("privacyMore")}
                </button>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
