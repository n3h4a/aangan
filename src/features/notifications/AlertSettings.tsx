import { useEffect, useRef, useState } from "react";
import { BellRing, ChevronDown, MoonStar, LockKeyhole } from "lucide-react";
import type { Live } from "../../live";
import "./alerts.css";

type Settings = { start: string; end: string; lead: number; updates: boolean };
type State = Settings & { key: string | null; enabled: boolean; zone: string };
const defaults: Settings = {
  start: "22:00",
  end: "07:00",
  lead: 10,
  updates: true,
};
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const time = () => new Date().toTimeString().slice(0, 5);

export function AlertSettings({
  live,
  hi,
  offline,
}: {
  live?: Live;
  hi: boolean;
  offline: boolean;
}) {
  const words = (english: string, hindi: string) => (hi ? hindi : english);
  const [settings, edit] = useState(defaults);
  const [open, expand] = useState(false);
  const [now, setNow] = useState(time);
  const [device, setDevice] = useState<State>();
  const [busy, setBusy] = useState(false);
  const [message, say] = useState("");
  const [attempt, recheck] = useState(0);
  const [error, fail] = useState(false);
  const registration = useRef<ServiceWorkerRegistration | undefined>(undefined);
  const subscription = useRef<PushSubscription | null>(null);
  const api = useRef(live?.alerts);
  api.current = live?.alerts;
  const supported =
    window.isSecureContext &&
    "Notification" in window &&
    "PushManager" in window &&
    "serviceWorker" in navigator;
  const denied = supported && Notification.permission === "denied";
  const shared = !!live;
  const enabled = !!device?.enabled;
  const { start, end, lead, updates } = settings;
  const quiet =
    start &&
    end &&
    (start < end
      ? now >= start && now < end
      : start > end && (now >= start || now < end));
  useEffect(() => {
    if (!open) return;
    setNow(time());
    const id = setInterval(() => setNow(time()), 15000);
    return () => clearInterval(id);
  }, [open]);
  useEffect(() => {
    if (!open || !shared || !supported || device) return;
    let cancelled = false;
    fail(false);
    async function check() {
      const reg = await navigator.serviceWorker.getRegistration("./");
      if (!reg?.active || !reg.pushManager) throw Error();
      const sub = await reg.pushManager.getSubscription();
      const state: State = await api.current?.({
        op: "status",
        endpoint: sub?.endpoint,
      });
      if (cancelled) return;
      if (typeof state?.enabled !== "boolean") throw Error();
      registration.current = reg;
      subscription.current = sub;
      if (state.enabled)
        edit({
          start: state.start,
          end: state.end,
          lead: state.lead,
          updates: state.updates,
        });
      setDevice(state);
    }
    void check().catch(() => {
      if (!cancelled) fail(true);
    });
    return () => {
      cancelled = true;
    };
  }, [attempt, shared, supported, open, device]);
  const failure = words(
    "Couldn’t confirm your settings. Check again before relying on alerts.",
    "सेटिंग की पुष्टि नहीं हुई। दोबारा जाँचें।",
  );
  async function save(stop = false) {
    const reg = registration.current;
    if (!live || !reg || busy || offline || !device?.key) return;
    setBusy(true);
    say("");
    try {
      let sub = subscription.current;
      if (!stop) {
        if (
          Notification.permission !== "granted" &&
          (await Notification.requestPermission()) !== "granted"
        ) {
          say(
            words(
              "Permission wasn’t granted. You can still read updates here.",
              "अनुमति नहीं मिली। यहाँ खबरें पढ़ सकते हैं।",
            ),
          );
          return;
        }
        if (!sub) {
          const key = Uint8Array.from(
            atob(device.key.replace(/-/g, "+").replace(/_/g, "/")),
            (c) => c.charCodeAt(0),
          );
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: key,
          });
          subscription.current = sub;
        }
      }
      if (!sub) throw Error();
      const next: State = await live.alerts(
        stop
          ? { op: "disable", endpoint: sub.endpoint }
          : { op: "enable", endpoint: sub.endpoint, zone, ...settings },
      );
      if (next?.enabled !== !stop) throw Error();
      setDevice(next);
      say(
        stop
          ? words("Reminders turned off.", "याद दिलाना बंद है।")
          : words("Saved for this device.", "इस डिवाइस पर सेव हो गया।"),
      );
      if (stop) {
        subscription.current = null;
        await sub.unsubscribe().catch(() => false);
        edit(defaults);
      }
    } catch {
      fail(true);
      say("");
    } finally {
      setBusy(false);
    }
  }
  function change(patch: Partial<Settings>) {
    say("");
    edit({ ...settings, ...patch });
  }
  return (
    <details
      className="deviceAlerts"
      onToggle={(e) => expand(e.currentTarget.open)}
    >
      <summary>
        <BellRing size={20} />
        <b>{words("Device reminders", "इस फ़ोन पर याद दिलाएँ")}</b>
        <small>
          {!live
            ? words("Preview", "झलक")
            : enabled && !error && !denied
              ? words("On", "चालू")
              : device && !error && !denied
                ? words("Off", "बंद")
                : ""}
        </small>
        <ChevronDown size={16} />
      </summary>
      {open && (
        <div className="alertBody">
          <div className="lockPreview">
            <LockKeyhole size={16} />
            <b>{words("On your lock screen", "लॉक स्क्रीन पर")}</b>
            <span>A moment for home · घर की खबर देखें</span>
          </div>
          <p>
            {live
              ? words(
                  "Only this browser receives these reminders. Turning them on replaces any other family’s alerts here.",
                  "इस ब्राउज़र में एक समय पर एक परिवार की सूचनाएँ मिलेंगी।",
                )
              : words(
                  "Try the settings here. The demo won’t ask for permission or send alerts.",
                  "यह एक झलक है। कोई सूचना नहीं भेजी जाएगी और अनुमति नहीं माँगी जाएगी।",
                )}
          </p>
          <fieldset
            disabled={busy || (!!live && (!device || error || offline))}
          >
            <label>
              {words("My tasks and calls", "मेरे काम और कॉल")}
              <select
                value={lead}
                onChange={(e) => change({ lead: Number(e.target.value) })}
              >
                {[0, 5, 10, 15, 30].map((n) => (
                  <option key={n} value={n}>
                    {n
                      ? words(n + " minutes before", n + " मिनट पहले")
                      : words("At the scheduled time", "तय समय पर")}
                  </option>
                ))}
              </select>
            </label>
            <label className="extraAlerts">
              <input
                type="checkbox"
                checked={updates}
                onChange={(e) => change({ updates: e.target.checked })}
              />
              {words(
                "Also remind me about unread family updates",
                "परिवार की अनपढ़ी खबरें भी बताएँ",
              )}
            </label>
            <div className="night">
              <b>
                <MoonStar size={17} />
                {words("Quiet hours", "शांत समय")}
              </b>
              <small>{zone.replaceAll("_", " ")}</small>
            </div>
            <div className="quietTimes">
              {(["start", "end"] as const).map((field) => (
                <label key={field}>
                  {field === "start"
                    ? words("From", "शुरू")
                    : words("Until", "अंत")}
                  <input
                    type="time"
                    required
                    value={settings[field]}
                    onChange={(e) => change({ [field]: e.target.value })}
                  />
                </label>
              ))}
            </div>
            <p aria-live="polite">
              {!start || !end
                ? words("Choose both times.", "दोनों समय चुनें।")
                : start === end
                  ? words(
                      "No quiet hours. Choose different times to pause alerts.",
                      "अभी कोई रोक नहीं है। रोकने के लिए अलग समय चुनें।",
                    )
                  : quiet
                    ? words(
                        "Quiet now until " + end + ".",
                        "अभी " + end + " तक शांत समय है।",
                      )
                    : words(
                        "Alerts pause at " + start + ".",
                        "सूचनाएँ " + start + " पर रुकेंगी।",
                      )}
            </p>
          </fieldset>
          {live &&
            (!supported ? (
              <p>
                {words(
                  "Use a browser with push support. On iPhone, add Aangan to your Home Screen and open it there.",
                  "सूचना वाला ब्राउज़र चुनें। iPhone पर होम स्क्रीन में जोड़कर खोलें।",
                )}
              </p>
            ) : offline ? (
              <p>
                {words("Reconnect to manage reminders.", "सेटिंग के लिए फिर जुड़ें।")}
              </p>
            ) : error ? (
              <>
                <p role="alert">{failure}</p>
                <button
                  className="outline"
                  onClick={() => {
                    setDevice(undefined);
                    recheck(attempt + 1);
                  }}
                >
                  {words("Check again", "फिर जाँचें")}
                </button>
              </>
            ) : !device ? (
              <p role="status">
                {words("Checking this device…", "डिवाइस की जाँच हो रही है…")}
              </p>
            ) : !device.key ? (
              <p>
                {words(
                  "Device reminders aren’t available here yet.",
                  "यहाँ अभी सूचनाएँ उपलब्ध नहीं हैं।",
                )}
              </p>
            ) : (
              <>
                {enabled && device.zone !== zone && (
                  <p>
                    {words(
                      "Saved in " +
                        device.zone +
                        ". Save again to use this time zone.",
                      "नए समय क्षेत्र के लिए दोबारा सेव करें।",
                    )}
                  </p>
                )}
                {denied ? (
                  <p>
                    {words(
                      "Notifications are blocked. Allow them in site settings first.",
                      "पहले ब्राउज़र में सूचनाओं की अनुमति दें।",
                    )}
                  </p>
                ) : (
                  <button
                    className="primary"
                    disabled={busy || !start || !end}
                    onClick={() => void save()}
                  >
                    {busy
                      ? words("Saving…", "सेव हो रहा है…")
                      : enabled
                        ? words("Save changes", "बदलाव सेव करें")
                        : words("Turn on reminders", "याद दिलाना शुरू करें")}
                  </button>
                )}
                {enabled && (
                  <button
                    className="link"
                    disabled={busy}
                    onClick={() => void save(true)}
                  >
                    {words("Turn off reminders", "याद दिलाना बंद करें")}
                  </button>
                )}
              </>
            ))}
          {message && <p role="status">{message}</p>}
        </div>
      )}
    </details>
  );
}
