import { Privacy } from "./Privacy";
import { type ReactNode } from "react";
import { Check, ChevronRight } from "lucide-react";
import { family, helpers } from "../../family";
import { type Live } from "../../live";
import { Face } from "../../components/ui/Face";
import { Modal } from "../../components/ui/Modal";
import { type Popup } from "../../app/dialogs";
import { type Translate } from "../../locales";
export function ProfileDialogs({
  live,
  home,
  L,
  hi,
  available,
  person,
  switchTo,
  installButton,
  reset,
  close,
  blocked,
  popup,
}: {
  live: Live | undefined;
  home: Live["home"];
  L: Translate;
  hi: boolean;
  available: string[];
  person: string;
  switchTo: (who: string) => void;
  installButton: ReactNode;
  reset: () => void;
  close: () => void;
  blocked: ReactNode;
  popup: Popup;
}) {
  const faces = [...helpers, "Ma"] as const;
  const members = home
    ? home.roster.map((who) => (
        <div key={who} className="member">
          <Face name={who} />
          <b>{who}</b>
          <small>{available.includes(who) ? L("helper") : L("parent")}</small>
        </div>
      ))
    : faces.map((who) => (
        <button
          key={who}
          className="member spread"
          onClick={() => switchTo(who)}
        >
          <Face name={who} />
          <span>
            <b>{hi ? family[who].hi : who}</b>
            <small>
              {family[who].place} ·{" "}
              {who === "Ma" ? L("demoMother") : L("family")}
            </small>
          </span>
          {who === person ? <Check /> : <ChevronRight />}
        </button>
      ));
  return (
    <>
      {popup === "profile" && live && (
        <Modal title={home?.name ?? "Family"} onClose={close}>
          <Privacy live={live} hi={hi} L={L} />
          {members}
          <p>
            <a href="/join/">{L("manageHousehold")}</a>
          </p>
          <div className="row">
            <button className="outline" onClick={() => void live.signOut()}>
              {L("signOut")}
            </button>
            {installButton}
          </div>
        </Modal>
      )}
      {popup === "profile" && !live && (
        <Modal title={L("switchProfile")} onClose={close}>
          <p>{L("profileSwitchHint")}</p>
          {members}
          {new URLSearchParams(location.search).get("pilot") !== "practice" && (
            <p>
              <a href={"./?pilot=practice" + (hi ? "&lang=hi" : "")}>
                {hi
                  ? "एक फ़ोन पर साथ अभ्यास करें"
                  : "Practise together on one phone"}
              </a>
            </p>
          )}
          <Privacy hi={hi} L={L} />
          {installButton}
        </Modal>
      )}
      {popup === "reset" && (
        <Modal blocked={blocked} title={L("confirmResetDemo")} onClose={close}>
          <p>{L("resetWarning")}</p>
          <button className="primary" onClick={reset}>
            {L("reset")}
          </button>
        </Modal>
      )}
    </>
  );
}
