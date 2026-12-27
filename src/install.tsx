import { useEffect, useState } from "react";
import { Download, Share, Smartphone, Monitor, WifiOff } from "lucide-react";

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}
const standalone = window.matchMedia("(display-mode: standalone)");
const installed = () =>
  standalone.matches ||
  !!(navigator as Navigator & { standalone?: boolean }).standalone;
const supported =
  import.meta.env.PROD &&
  window.isSecureContext &&
  location.protocol !== "file:" &&
  "serviceWorker" in navigator;

export function useInstallation() {
  const [offline, setOffline] = useState(!navigator.onLine);
  const [running, setRunning] = useState(installed);
  const [prompt, setPrompt] = useState<InstallEvent>();
  const [status, setStatus] = useState<"waiting" | "ready" | "failed">(
    "waiting",
  );
  useEffect(() => {
    function offer(e: Event) {
      e.preventDefault();
      setPrompt(e as InstallEvent);
    }
    function finish() {
      setRunning(true);
      setPrompt(undefined);
    }
    function connection() {
      setOffline(!navigator.onLine);
    }
    window.addEventListener("online", connection);
    window.addEventListener("offline", connection);
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", finish);
    if (supported) {
      navigator.serviceWorker
        .register("./sw.js", { updateViaCache: "none" })
        .then(async (registration) => {
          const worker = registration.installing;
          if (worker && !registration.active) {
            worker.addEventListener("statechange", () => {
              if (worker.state === "redundant" && !registration.active)
                setStatus("failed");
            });
          }
          await navigator.serviceWorker.ready;
          setStatus("ready");
        })
        .catch(() => setStatus("failed"));
    }
    return () => {
      window.removeEventListener("online", connection);
      window.removeEventListener("offline", connection);
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", finish);
    };
  }, []);
  async function install() {
    if (!prompt) return;
    setPrompt(undefined);
    try {
      await prompt.prompt();
      if ((await prompt.userChoice).outcome === "accepted") setRunning(true);
    } catch {
      /* Browser instructions remain available after a dismissed or expired prompt. */
    }
  }
  return {
    offline,
    running,
    canInstall: supported && !running,
    status,
    install: prompt ? install : undefined,
  };
}

type Translate = (en: string, hi: string) => string;
export function OfflineNotice({
  L,
  shared,
}: {
  L: Translate;
  shared: boolean;
}) {
  return (
    <div role="status" className="offline">
      <WifiOff size={20} />
      {shared
        ? L(
            "Offline · View only. Keep this tab open to reconnect.",
            "कनेक्शन टूट गया है। आप सिर्फ़ देख सकते हैं। फिर से जुड़ने के लिए यह टैब खुला रखें।",
          )
        : L(
            "Offline · View only. Reconnect to make changes. Nothing will be sent.",
            "इंटरनेट बंद है। आप सिर्फ़ देख सकते हैं। बदलाव के लिए फिर से जुड़ें। कोई संदेश नहीं भेजा जाएगा।",
          )}
    </div>
  );
}
export function InstallGuide({
  L,
  app,
  shared,
}: {
  L: Translate;
  app: ReturnType<typeof useInstallation>;
  shared: boolean;
}) {
  return (
    <>
      <div className="appBadge">
        <img src="./icon-192.png" alt="" width="72" height="72" />
        <div>
          <h3>Aangan</h3>
          <small>{L("Family care · Demo", "परिवार की देखभाल · डेमो")}</small>
        </div>
      </div>
      {app.running ? (
        <p>
          {L(
            "Aangan is installed. Open it from your app list.",
            "आँगन इंस्टॉल हो गया है। ऐप सूची से खोलें।",
          )}
        </p>
      ) : (
        <>
          {app.install && (
            <button
              className="primary"
              disabled={app.offline}
              onClick={app.install}
            >
              <Download size={18} />
              {L("Install now", "अभी इंस्टॉल करें")}
            </button>
          )}
          <ul className="guide">
            <li>
              <Smartphone />
              <div>
                <b>Android · Chrome</b>
                <br />
                {L(
                  "Open ⋮ and choose Add to Home screen or Install app. Confirm Install.",
                  "⋮ खोलें और होम स्क्रीन पर जोड़ें या ऐप इंस्टॉल करें चुनें। फिर इंस्टॉल करें।",
                )}
              </div>
            </li>
            <li>
              <Share />
              <div>
                <b>iPhone · Safari</b>
                <br />
                {L(
                  "Tap Share, then Add to Home Screen. Enable Open as Web App if shown, then tap Add.",
                  "शेयर दबाएँ, फिर होम स्क्रीन पर जोड़ें चुनें। वेब ऐप के रूप में खोलें दिखे तो चालू करें और जोड़ें दबाएँ।",
                )}
              </div>
            </li>
            <li>
              <Monitor />
              <div>
                <b>Chrome · Edge</b>
                <br />
                {L(
                  "Use the install icon in the address bar or the Apps option in the browser menu.",
                  "पता बार के इंस्टॉल चिह्न या ब्राउज़र मेन्यू के ऐप्स विकल्प का इस्तेमाल करें।",
                )}
              </div>
            </li>
          </ul>
        </>
      )}
      {shared ? (
        <small>
          {L(
            "Reopening the shared plan requires a connection to the local server. You may need to sign in again.",
            "साझा योजना फिर से खोलने के लिए स्थानीय सर्वर से जुड़ें। आपको फिर से साइन इन करना पड़ सकता है।",
          )}
        </small>
      ) : (
        <small>
          {app.status === "ready"
            ? L("Ready for offline reading.", "ऑफ़लाइन पढ़ने के लिए तैयार।")
            : app.status === "failed"
              ? L(
                  "Offline setup failed. Reconnect and reload.",
                  "ऑफ़लाइन सेटअप विफल हुआ। इंटरनेट से जुड़कर फिर खोलें।",
                )
              : L(
                  "Preparing offline access…",
                  "ऑफ़लाइन सुविधा तैयार हो रही है…",
                )}{" "}
          {L(
            "Demo data stays on this device. An installed app may start with a separate copy.",
            "डेमो इसी डिवाइस पर रहता है। ऐप में अलग कॉपी खुल सकती है।",
          )}
        </small>
      )}
    </>
  );
}
