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

import type {Translate as Translate} from "./locales";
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
        ? L("offlineViewOnlyKeepThisTab")
        : L("offlineViewOnlyReconnectToMake")}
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
          <small>{L("familyCareDemo")}</small>
        </div>
      </div>
      {app.running ? (
        <p>
          {L("aanganIsInstalledOpenItFrom")}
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
              {L("installNow")}
            </button>
          )}
          <ul className="guide">
            <li>
              <Smartphone />
              <div>
                <b>Android · Chrome</b>
                <br />
                {L("openAndChooseAddToHome")}
              </div>
            </li>
            <li>
              <Share />
              <div>
                <b>iPhone · Safari</b>
                <br />
                {L("tapShareThenAddToHome")}
              </div>
            </li>
            <li>
              <Monitor />
              <div>
                <b>Chrome · Edge</b>
                <br />
                {L("useTheInstallIconInThe")}
              </div>
            </li>
          </ul>
        </>
      )}
      {shared ? (
        <small>
          {L("reopeningTheSharedPlanRequiresA")}
        </small>
      ) : (
        <small>
          {app.status === "ready"
            ? L("readyForOfflineReading")
            : app.status === "failed"
              ? L("offlineSetupFailedReconnectAndReload")
              : L("preparingOfflineAccess")}{" "}
          {L("demoDataStaysOnThisDevice")}
        </small>
      )}
    </>
  );
}
