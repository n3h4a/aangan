import { status, overdue, type Respond } from "../calls/promise";
import { type ReactNode } from "react";
import { ChevronRight, Heart, Phone, PenLine, HandHeart } from "lucide-react";
import { pretty, taskTime, type Task, type Day } from "../../family";
import { type Live } from "../../live";

import { StoryCard } from "../../StoryCard";
import { hindiName } from "../../components/ui/Face";
import { type Plan } from "../../features/tasks/plan";
import { type Popup } from "../../app/dialogs";
import { type Translate } from "../../locales";
export function ParentHome({
  day,
  hi,
  L,
  offline,
  live,
  home,
  note,
  call,
  respond,
  writeDraft,
  setPopup,
  helpBoard,
  shelf,
  reflect,
  plan,
  displayTask,
}: {
  day: Day;
  hi: boolean;
  L: Translate;
  offline: boolean;
  live: Live | undefined;
  home: Live["home"];
  note: (text: string, okay?: boolean) => void;
  call: () => void;
  respond: Respond;
  writeDraft: (text: string) => void;
  setPopup: (popup: Popup) => void;
  helpBoard: ReactNode;
  shelf: ReactNode;
  reflect: (q: string) => void;
  plan: Plan;
  displayTask: (t: Task) => string;
}) {
  const { tasks, behind, request, lists } = plan;
  return (
    <section className="parent">
      <fieldset className="row" disabled={offline}>
        <button
          className="primary"
          onClick={() =>
            live
              ? live.save("check-ins", { kind: "okay" })
              : note(L("imDoingWellToday"), true)
          }
        >
          <Heart />
          {L("imOkay")}
        </button>
        <button className="outline" onClick={call}>
          <Phone />
          {request ? L("cancelCallRequest") : L("pleaseCallMe")}
        </button>
        <button
          className="outline"
          onClick={() => {
            writeDraft("");
            setPopup("note");
          }}
        >
          <PenLine />
          {L("writeANote")}
        </button>
      </fieldset>
      <button
        disabled={offline}
        className="askDoor"
        onClick={() => setPopup("ask")}
      >
        <HandHeart size={28} />
        <span>
          {L("askForAHand")}
          <small>{L("helpExamples")}</small>
        </span>
        <ChevronRight size={19} />
      </button>
      {helpBoard}
      {request && (
        <div className="callPost" aria-live="polite">
          <Phone size={20} />{" "}
          <span>
            {request.owner
              ? L("callback", {
                  owner: hi && !live ? hindiName(request.owner) : request.owner,
                })
              : L("callAwaitingHelper")}
          </span>
          {request.owner && (
            <>
              {request.callbackState && (
                <span className="promiseTime">{taskTime(request, hi)} IST</span>
              )}
              <b>{status(request, hi)}</b>
              {request.offer && (
                <p>
                  {L("pendingOwner", {
                    owner: request.owner,
                    recipient: request.offer.to,
                  })}
                </p>
              )}
              {request.callbackState && request.callbackState !== "change" && (
                <div className="row">
                  {!overdue(request) &&
                    request.callbackState === "proposed" && (
                      <button
                        className="primary"
                        disabled={offline}
                        onClick={() => respond(request, { action: "confirm" })}
                      >
                        {hi ? "हाँ, ठीक है" : "Works for me"}
                      </button>
                    )}
                  <button
                    className="outline"
                    disabled={offline}
                    onClick={() => respond(request, { action: "change" })}
                  >
                    {hi ? "दूसरा समय बताएँ" : "Ask for another time"}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
      {day.note && (
        <p>
          {L("yourLastNote")} · {home?.noteDate && home.noteDate + " · "}
          {pretty(day.stamp)} —{" "}
          {hi && day.sampleNote
            ? L("welcomeNote")
            : hi && (home?.okay || day.okay)
              ? L("imDoingWellToday")
              : day.note}
        </p>
      )}

      {shelf}
      <StoryCard
        hi={hi}
        parent={true}
        offline={offline}
        choose={(text, question) => {
          reflect(question);
          writeDraft(text);
          setPopup("note");
        }}
      />
      <h2>{behind ? L("openPlans") : L("todaysPlan")}</h2>
      {!tasks.length && <p>{L("noPlansYetToday")}</p>}
      {lists.All.map((t) => (
        <div key={t.id} className="member">
          <span>
            {t.call && !t.callbackState ? status(t, hi) : taskTime(t, hi)}
          </span>
          <b>
            {displayTask(t)}
            {t.completionNote && (
              <small className="afterCall">{t.completionNote}</small>
            )}
            {t.offer && t.owner && (
              <small className="underway">
                {L("pendingOwner", {
                  owner: hi && !live ? hindiName(t.owner) : t.owner,
                  recipient: hi && !live ? hindiName(t.offer.to) : t.offer.to,
                })}
              </small>
            )}
          </b>
          <span>
            {t.owner
              ? hi && !live
                ? hindiName(t.owner)
                : t.owner
              : L("unassigned")}
            {t.done ? " ✓" : ""}
          </span>
        </div>
      ))}
    </section>
  );
}
