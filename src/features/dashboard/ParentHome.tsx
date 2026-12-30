import { Listen } from "../../components/ui/Listen";
import { Type, Check, CalendarDays, PhoneCall, ArrowDown } from "lucide-react";
import { status, overdue, type Respond } from "../calls/promise";
import { type ReactNode } from "react";
import { Heart, Phone, PenLine, HandHeart } from "lucide-react";
import { pretty, taskTime, type Task, type Day } from "../../family";
import { type Live } from "../../live";

import { StoryCard } from "../../StoryCard";
import { hindiName } from "../../components/ui/Face";
import { type Plan } from "../../features/tasks/plan";
import { type Popup } from "../../app/dialogs";
import { type Translate } from "../../locales";
export function ParentHome({
  date,
  person,
  large,
  toggleSize,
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
  date: string;
  person: string;
  large: boolean;
  toggleSize: () => void;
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

  const name = (who: string) => (hi && !live ? hindiName(who) : who);
  const remaining = lists.All.filter((t) => !t.done && t !== request);
  const rows = lists.All.filter((t) => t !== request);
  const summary = [
    request
      ? request.owner
        ? L("callback", { owner: name(request.owner) }) +
          " " +
          (request.callbackState && request.callbackState !== "change"
            ? taskTime(request, hi) + ". "
            : "") +
          status(request, hi)
        : L("callAwaitingHelper")
      : "",
    ...remaining
      .slice(0, 3)
      .map((t) =>
        [
          displayTask(t),
          t.call && !t.callbackState ? status(t, hi) : taskTime(t, hi),
          t.owner ? name(t.owner) : L("unassigned"),
        ].join(", "),
      ),
    remaining.length > 3
      ? L("morePlan", { count: String(remaining.length - 3) })
      : "",
    !remaining.length && !request ? L("withoutPlans") : "",
  ]
    .filter(Boolean)
    .join(". ");
  function jump(id: string) {
    const target = document.getElementById(id);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "start" });
  }
  return (
    <section className="parent">
      <div className="parentWelcome">
        <img src="./window.svg" alt="" />
        <div>
          <div className="dayLabel">{date}</div>
          <h1>
            {L("namaste")}
            <i>{name(person)}</i>
          </h1>
          <p>{L("howAreYouToday")}</p>
        </div>
      </div>
      <div role="group" aria-label={L("dayTools")} className="dayTools">
        <button aria-pressed={large} onClick={toggleSize}>
          <Type size={19} />
          {large ? L("regularText") : L("largerText")}
        </button>
        <Listen
          label={L("dailyGuide")}
          locale={hi ? "hi" : "en"}
          text={summary}
          L={L}
        />
        <button onClick={() => jump("my-plan")}>
          <CalendarDays size={18} />
          {L("seePlan")}
          <ArrowDown size={15} />
        </button>
      </div>
      <fieldset className="parentChoices" aria-label={L("familyHelp")}>
        <button
          className="okayTile"
          disabled={offline}
          onClick={() =>
            live
              ? live.save("check-ins", { kind: "okay" })
              : note(L("imDoingWellToday"), true)
          }
        >
          <Heart />
          <span>{L("imOkay")}</span>
        </button>
        {request ? (
          <button className="callTile openCall" onClick={() => jump("my-call")}>
            <PhoneCall />
            <span>{L("callOpen")}</span>
          </button>
        ) : (
          <button
            className="callTile"
            disabled={offline}
            aria-describedby="call-hint"
            onClick={call}
          >
            <Phone />
            {L("pleaseCallMe")}
          </button>
        )}
        <button
          disabled={offline}
          onClick={() => {
            writeDraft("");
            setPopup("note");
          }}
        >
          <PenLine />
          <span>{L("writeANote")}</span>
        </button>
        <button disabled={offline} onClick={() => setPopup("ask")}>
          <HandHeart />
          <span>{L("askForAHand")}</span>
        </button>
      </fieldset>
      <span id="call-hint" hidden>
        {L("callMessage")}
      </span>
      <div aria-live="polite" aria-atomic="true">
        {request && (
          <div id="my-call" tabIndex={-1} className="callPost">
            <Phone size={20} />{" "}
            <span>
              {request.owner
                ? L("callback", {
                    owner: name(request.owner),
                  })
                : L("callAwaitingHelper")}
            </span>
            {request.owner && (
              <>
                {request.callbackState &&
                  request.callbackState !== "change" && (
                    <span className="promiseTime">
                      {taskTime(request, hi)}
                      {!hi && " IST"}
                    </span>
                  )}
                <b>{status(request, hi)}</b>
                {request.offer && (
                  <p>
                    {L("pendingOwner", {
                      owner: name(request.owner),
                      recipient: name(request.offer.to),
                    })}
                  </p>
                )}
                {request.callbackState &&
                  request.callbackState !== "change" && (
                    <div className="row">
                      {!overdue(request) &&
                        request.callbackState === "proposed" && (
                          <button
                            className="primary"
                            disabled={offline}
                            onClick={() =>
                              respond(request, { action: "confirm" })
                            }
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
            {!request.owner && <p>{L("helperCall")}</p>}
            <button className="cancelRequest" disabled={offline} onClick={call}>
              {L("cancelCallRequest")}
            </button>
          </div>
        )}
      </div>
      {helpBoard}
      {day.note && (
        <article className="homeNote" aria-live="polite">
          <small>
            {home?.okay || day.okay ? L("yourCheck") : L("yourLastNote")} ·{" "}
            {home?.noteDate &&
              (hi
                ? new Date(home.noteAt!).toLocaleDateString("hi-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    timeZone: "Asia/Kolkata",
                  })
                : home.noteDate) + " · "}
            {pretty(day.stamp, hi)}
            {!hi && " IST"}
          </small>
          <p dir="auto">
            {hi && day.sampleNote
              ? L("welcomeNote")
              : hi && (home?.okay || day.okay)
                ? L("imDoingWellToday")
                : day.note}
          </p>
          {day.hearts.length > 0 && (
            <b>
              ♥ {day.hearts.map(name).join(", ")} {L("sentLove")}
            </b>
          )}
        </article>
      )}
      <div className="dayColumns">
        <section id="my-plan" tabIndex={-1} aria-labelledby="planTitle">
          <h2 id="planTitle">{behind ? L("openPlans") : L("todaysPlan")}</h2>
          <small>{L("planHelp")}</small>
          {request && (
            <button className="link" onClick={() => jump("my-call")}>
              <PhoneCall size={18} />
              {L("callInfo")}
            </button>
          )}
          {!tasks.length && <p>{L("noPlansYetToday")}</p>}
          <ol className="dayList">
            {rows.map((t) => (
              <li key={t.id} className={t.done ? "finished" : undefined}>
                <span className="timeSlot">
                  {t.done ? (
                    <>
                      <Check size={17} />
                      {L("done")}
                    </>
                  ) : t.call && !t.callbackState ? (
                    status(t, hi)
                  ) : (
                    taskTime(t, hi)
                  )}
                </span>
                <div>
                  <b>{displayTask(t)}</b>
                  <span>
                    {t.owner ? name(t.owner) : L("unassigned")}
                    {t.done && (!t.call || t.callbackState)
                      ? " · " + taskTime(t, hi)
                      : ""}
                  </span>
                  {t.completionNote && (
                    <small className="afterCall">{t.completionNote}</small>
                  )}
                  {t.offer && t.owner && (
                    <small className="underway">
                      {L("pendingOwner", {
                        owner: name(t.owner),
                        recipient: name(t.offer.to),
                      })}
                    </small>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
        <div>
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
        </div>
      </div>
    </section>
  );
}
