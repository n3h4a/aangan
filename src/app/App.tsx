import { demoDrafts, pruneDrafts } from "../features/book/draft";
import type { PageEntry, Lang } from "../features/book/content";
import { useRef } from "react";
import { DayDoors } from "../features/days/DayDoors";
import type { DemoShelf } from "../features/days/model";
import type { ComponentType } from "react";
import type { GuideProps } from "../features/pilot/Guide";
import { useParentView } from "../features/dashboard/parentView";
import { respondToCall } from "../features/calls/promise";
import { useEffect, useState, lazy, Suspense } from "react";
import { CalendarDays, Download } from "lucide-react";
import {
  clock,
  helpers,
  initial,
  type Person,
  type Task,
  type Day,
} from "../family";
import { type Live, useLive } from "../live";
import { InstallGuide, OfflineNotice, useInstallation } from "../install";
import { HelpBoard, Ask, CommitHelp } from "../HelpPanel";
import { todayNeeds } from "../help";
import { localTitle } from "../groupPlan";
import { LetterDoor } from "../Letters";
import { ChatBar, OneMessage, FamilyUpdate } from "../ChatPlan";
import { hindiName } from "../components/ui/Face";
import { Modal } from "../components/ui/Modal";
import { Loading, Boundary } from "../components/feedback/Boundary";
import { buildPlan } from "../features/tasks/plan";
import { usePlan } from "../features/tasks/usePlan";
import { useJournal } from "../features/memories/useJournal";
import { Language } from "./providers";
import { useNavigation } from "./router";
import { useDemoDay } from "../hooks/useDemoDay";
import { translator } from "../locales";
import { TaskRow } from "../features/tasks/TaskRow";
import { Header } from "../components/layout/Header";
import { Requests } from "../features/dashboard/Requests";
import { FamilyHome } from "../features/dashboard/FamilyHome";
import { ParentHome } from "../features/dashboard/ParentHome";
import { Footer } from "../components/layout/Footer";
import { ProfileDialogs } from "../features/settings/ProfileDialogs";
import { NoteDialog } from "../features/checkins/NoteDialog";
import { Inbox } from "../features/notifications/Inbox";
import { TaskDialog } from "../features/tasks/TaskDialog";
import { HandoffDialog } from "../features/handoffs/HandoffDialog";
import { useDialogs } from "../hooks/useDialogs";
import { taskActions } from "../features/tasks/actions";
import { checkinActions } from "../features/checkins/actions";
import { callRequest } from "../features/calls/request";

const FamilyBook = lazy(() => import("../features/book/FamilyBook"));
const Days = lazy(() => import("../features/days/Days"));
const LetterBook = lazy(() =>
  import("../features/memories/LetterBook").then((m) => ({
    default: m.LetterBook,
  })),
);
const PlanPage = lazy(() => import("../features/tasks/PlanPage"));
const FamilyPage = lazy(() => import("../features/household/FamilyPage"));
const JournalPage = lazy(() => import("../features/memories/JournalPage"));
const Reminder = lazy(() =>
  import("../Reminder").then((m) => ({ default: m.Reminder })),
);
const Composer = lazy(() =>
  import("../features/tasks/Composer").then((m) => ({ default: m.Composer })),
);
export function Shared() {
  const live = useLive();
  if (!live.home)
    return (
      <main className="wrap page">
        <h1>
          Aangan<span>.</span>
        </h1>
        <p role="status">
          {live.signedOut
            ? "Signed out of this tab. Reconnect to sign in again."
            : live.down
              ? "Reconnect to load your household."
              : "Opening your household…"}
        </p>
        <a href="/join/">Household access</a>
      </main>
    );
  return <App live={live} />;
}
export function App({
  live,
  guide: Guide,
}: {
  live?: Live;
  guide?: ComponentType<GuideProps>;
}) {
  const home = live?.home;
  useEffect(() => {
    pruneDrafts(home?.draftScope);
    const timer = window.setInterval(
      () => pruneDrafts(home?.draftScope),
      60000,
    );
    return () => window.clearInterval(timer);
  }, [home?.draftScope]);
  const { day: demoDay, setDay, warn } = useDemoDay(!!live, !!Guide);
  const day = home?.day ?? demoDay;

  const startParent =
    !live &&
    (!!Guide || new URLSearchParams(location.search).get("start") === "parent");
  const [demoPerson, setPerson] = useState<Person>(
    !live && location.hash === "#chai" ? "Kabir" : startParent ? "Ma" : "Anaya",
  );

  const [personFilter, pickPerson] = useState("");
  const person = home?.person ?? demoPerson;
  const available = home?.helpers ?? helpers;

  const parent = home?.parent ?? person === "Ma";
  const {
    requestDraft,
    prepare,
    responding,
    respondTo,
    chai,
    forWhom,
    dedicate,
    reflection,
    reflect,
    suggestion,
    suggest,
    popup,
    setPopup,
    selected,
    show,
    draft,
    writeDraft,
    close,
    finish,
  } = useDialogs(!!live, parent);
  const { tab, setTab } = useNavigation(parent, close);
  useEffect(() => {
    if (!live) return;
    const open = (e: MessageEvent) => {
      if (
        e.data === "aangan-open-inbox" &&
        !document.querySelector("dialog[open]")
      )
        setPopup("notifications");
    };
    if (sessionStorage.getItem("aangan.openInbox")) {
      sessionStorage.removeItem("aangan.openInbox");
      setPopup("notifications");
    }
    navigator.serviceWorker?.addEventListener("message", open);
    return () => navigator.serviceWorker?.removeEventListener("message", open);
  }, [!!live, setPopup]);
  const filter = usePlan();
  const { setView, focusOn } = filter;
  const journal = useJournal(day);

  const { hindi, lang, large, toggleSize } = useParentView(
    !!live,
    startParent,
    !!Guide,
  );

  const [message, setMessage] = useState("");

  const hi = parent && hindi;
  const L = translator(hi);
  const app = useInstallation();
  const offline = app.offline || !!live?.locked;
  const blocked =
    app.offline || live?.down ? (
      <OfflineNotice L={L} shared={!!live} />
    ) : live?.locked ? (
      <p role="status">{L("syncing")}</p>
    ) : null;
  const installButton = app.canInstall && (
    <button className="link" onClick={() => setPopup("install")}>
      <Download size={17} />
      {L("installAangan")}
    </button>
  );
  const plan = buildPlan(day.tasks, available, person, !!home && parent);
  const { tasks, request } = plan;

  const chatBar = (
    <ChatBar
      disabled={offline}
      empty={!tasks.length}
      start={() => setPopup("chat")}
      update={() => setPopup("update")}
    />
  );

  const current = tasks.find((t) => t.id === selected?.id);
  const stale = !!live && selected?.version !== current?.version;
  const chosen = stale ? undefined : current;
  useEffect(() => {
    if (stale && (popup === "transfer" || popup === "task")) {
      close();
      setMessage(L("taskChanged"));
    }
  }, [stale, popup, close, L]);

  const date = new Date().toLocaleDateString(hi ? "hi-IN" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Asia/Kolkata",
  });

  useEffect(() => {
    document.documentElement.lang = hi ? "hi" : "en";
  }, [hi]);
  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(""), 3300);
      return () => clearTimeout(timer);
    }
  }, [message]);

  function switchTo(who: Person) {
    journal.clear();

    suggest("");
    pickPerson("");
    setPerson(who);
    setTab("Home");
    setView("All");
    close();
    setMessage("");
    window.scrollTo(0, 0);
  }
  function log(patch: Partial<Day>, text: string, feedback: string) {
    if (!navigator.onLine) return;
    const at = Date.now();
    const entry = { who: person, text, time: clock(at), at };
    setDay({ ...day, ...patch, entries: [entry, ...day.entries].slice(0, 80) });
    setMessage(feedback);
    close();
  }

  const letters = day.letters ?? [];
  const needs = todayNeeds(letters, tasks).filter(
    (n) => !parent || n.letter.author === person,
  );
  const displayTask = (t: Task) => {
    const linked = needs.find((n) => n.plans.some((plan) => plan.id === t.id));
    return linked
      ? hi
        ? linked.topic.hi
        : linked.topic.action + " · " + linked.letter.author
      : localTitle(t, hi);
  };
  const answering = needs.find((n) => n.letter.id === responding);
  const helpBoard = (
    <HelpBoard
      items={needs}
      parent={parent}
      hi={hi}
      L={L}
      name={(name) => (hi && !live ? hindiName(name) : name)}
      open={(id) => {
        respondTo(id);
        setPopup("commit");
      }}
      show={(t) => show(t)}
      offline={offline}
      person={person}
    />
  );
  const reminder = (
    <button className="remindLink" onClick={() => setPopup("calendar")}>
      <CalendarDays size={17} />
      Make a calendar reminder
    </button>
  );

  const writes = { live, log, finish };
  const { act, add, promiseHelp } = taskActions(writes, {
    person,
    parent,
    tasks,
    available,
    offline,
    answering,
    close,
    setMessage,
    setDay,
    reviewPlan() {
      setView("All");
      if (chai || requestDraft || tasks.filter((t) => !t.done).length >= 5)
        setTab("Plan");
    },
  });
  const { sendLove, note } = checkinActions(writes, {
    person,
    day,
    L,
    offline,
    parent,
    setDay,
    setMessage,
  });
  const respond = respondToCall(writes, tasks, person, parent, offline, hi);
  const call = callRequest(writes, request, tasks, L);

  const pages = useRef<PageEntry[]>([]);
  const bookLanguage = useRef<Lang | null>(null);
  const demoShelf = useRef<DemoShelf>({ items: [], ticks: {} });
  const doors = !Guide && <DayDoors hi={hi} open={setPopup} />;
  const shelf = (
    <LetterDoor L={L} count={letters.length} open={() => setPopup("letters")} />
  );

  function taskRow(t: Task) {
    return (
      <TaskRow
        key={t.id}
        t={t}
        person={person}
        offline={offline}
        act={act}
        show={show}
        displayTask={displayTask}
      />
    );
  }

  return (
    <Language.Provider value={L}>
      <a
        className="skipHome"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        {L("skipHome")}
      </a>
      <Header
        tab={tab}
        setView={setView}
        setTab={setTab}
        parent={parent}
        live={live}
        home={home}
        person={person}
        hi={hi}
        hindi={hindi}
        lang={lang}
        L={L}
        setPopup={setPopup}
        pickPerson={pickPerson}
        plan={plan}
      />

      <main
        id="main"
        tabIndex={-1}
        className={
          "wrap" +
          (parent ? " parentPage" : "") +
          (parent && large ? " bigPrint" : "")
        }
      >
        {Guide && !live && (
          <Guide
            day={day}
            person={person}
            hi={hi}
            switchTo={switchTo}
            onHome={tab === "Home"}
          />
        )}
        {live && home && (
          <section className="syncbar">
            <b>{home.name}</b>
            <small>
              {live.stamp && L("lastSync")} {live.stamp} IST{" "}
              {live.pending
                ? L("retrying")
                : live.down || app.offline
                  ? L("offlineStatus")
                  : live.busy
                    ? L("syncing")
                    : ""}
            </small>
            <button
              className="link"
              disabled={offline}
              onClick={() => void live.sync()}
            >
              {L("refresh")}
            </button>
            {live.notice && <span role="alert">{L(live.notice)}</span>}
          </section>
        )}
        {blocked}
        {warn && <p role="alert">{L("storageWarning")}</p>}
        <Boundary key={tab}>
          <Suspense fallback={<Loading />}>
            {(tab === "Home" || tab === "Plan") && (
              <>
                <Requests plan={plan} show={show} parent={parent} />

                {!parent && helpBoard}
                {tab === "Home" && !parent && (
                  <>
                    <div className="welcome">
                      <h1>
                        {L("namaste")}
                        <i>{person}</i>
                      </h1>
                      <div className="todayDate">{date}</div>
                    </div>
                    <FamilyHome
                      home={home}
                      day={day}
                      person={person}
                      offline={offline}
                      sendLove={sendLove}
                      setPopup={setPopup}
                      suggest={suggest}
                      reflect={reflect}
                      shelf={
                        <>
                          {doors}
                          {shelf}
                        </>
                      }
                      chatBar={chatBar}
                      reminder={reminder}
                      taskRow={taskRow}
                      setView={setView}
                      setTab={setTab}
                      plan={plan}
                    />
                  </>
                )}

                {parent ? (
                  <ParentHome
                    date={date}
                    person={person}
                    large={large}
                    toggleSize={toggleSize}
                    day={day}
                    hi={hi}
                    L={L}
                    offline={offline}
                    live={live}
                    home={home}
                    note={note}
                    call={call}
                    respond={respond}
                    writeDraft={writeDraft}
                    setPopup={setPopup}
                    helpBoard={
                      <>
                        {doors}
                        {helpBoard}
                      </>
                    }
                    shelf={shelf}
                    reflect={reflect}
                    plan={plan}
                    displayTask={displayTask}
                  />
                ) : tab === "Plan" ? (
                  <>
                    {doors}
                    <PlanPage
                      offline={offline}
                      setPopup={setPopup}
                      chatBar={chatBar}
                      reminder={reminder}
                      available={available}
                      person={person}
                      plan={plan}
                      filter={filter}
                      taskRow={taskRow}
                    />
                  </>
                ) : null}
              </>
            )}

            {tab === "Family" && (
              <FamilyPage
                home={home}
                person={person}
                personFilter={personFilter}
                pickPerson={pickPerson}
                available={available}
                day={day}
                switchTo={switchTo}
                focusOn={focusOn}
                setTab={setTab}
              />
            )}
            {tab === "Journal" && doors}
            {tab === "Journal" && (
              <JournalPage
                day={day}
                shelf={shelf}
                home={home}
                journal={journal}
              />
            )}
          </Suspense>
        </Boundary>
        <Footer
          live={live}
          L={L}
          installButton={installButton}
          offline={offline}
          setPopup={setPopup}
        />
      </main>
      <div className={parent && large ? "bigPrint" : undefined}>
        <Boundary key={popup}>
          <Suspense fallback={<Loading />}>
            {popup === "book" && (
              <FamilyBook
                live={live}
                demo={pages.current}
                preference={bookLanguage}
                hi={hi}
                person={person}
                close={close}
              />
            )}
            {(popup === "days" || popup === "album") && (
              <Days
                initial={popup}
                live={live}
                demo={demoShelf.current}
                tasks={tasks}
                person={person}
                hi={hi}
                close={close}
              />
            )}
            {popup === "install" && (
              <Modal title={L("installAangan")} onClose={close}>
                <InstallGuide L={L} app={app} shared={!!live} />
              </Modal>
            )}
            <ProfileDialogs
              live={live}
              home={home}
              L={L}
              hi={hi}
              available={available}
              person={person}
              switchTo={switchTo}
              installButton={installButton}
              reset={() => {
                demoDrafts(true);
                pages.current = [];
                bookLanguage.current = null;
                demoShelf.current = { items: [], ticks: {} };
                setDay(initial);
                switchTo("Anaya");
                lang(false);
              }}
              close={close}
              blocked={blocked}
              popup={popup}
            />

            {popup === "letters" && (
              <Modal title={L("lettersFromHome")} onClose={close}>
                <LetterBook
                  letters={letters}
                  hi={hi}
                  L={L}
                  name={(s) => (hi && !live ? hindiName(s) : s)}
                  parent={parent}
                  person={person}
                  offline={offline}
                  shared={!!live}
                  love={sendLove}
                  plan={(author) => {
                    dedicate(author);
                    suggest(
                      author
                        ? ("Call " + author + " for a chat").slice(0, 80)
                        : "Call home",
                    );
                    setPopup("together");
                  }}
                  write={() => {
                    writeDraft("");
                    setPopup("note");
                  }}
                />
                {live?.notice && <p role="alert">{L(live.notice)}</p>}
              </Modal>
            )}
            {popup === "note" && (
              <NoteDialog
                draft={draft}
                writeDraft={writeDraft}
                reflection={reflection}
                note={note}
                live={live}
                L={L}
                close={close}
                blocked={blocked}
              />
            )}
            {popup === "notifications" && (
              <Inbox
                hi={hi}
                live={live}
                home={home}
                plan={plan}
                day={day}
                L={L}
                offline={offline}
                close={close}
                show={show}
              />
            )}
            {popup === "ask" && (
              <Modal blocked={blocked} title={L("askForAHand")} onClose={close}>
                <Ask
                  hi={hi}
                  L={L}
                  send={(s) => note(s)}
                  needs={needs}
                  shared={!!live}
                />
                {live?.notice && <p role="alert">{L(live.notice)}</p>}
              </Modal>
            )}
            {popup === "commit" && (
              <Modal
                blocked={blocked}
                title="Make time to help"
                onClose={close}
              >
                <CommitHelp
                  item={answering}
                  person={person}
                  tasks={tasks}
                  accept={promiseHelp}
                />
                {live?.notice && <p role="alert">{L(live.notice)}</p>}
              </Modal>
            )}
            {popup === "calendar" && (
              <Modal title="My calendar" onClose={close}>
                <Reminder />
              </Modal>
            )}
            {popup === "chat" && (
              <Modal title="From a message" blocked={blocked} onClose={close}>
                <OneMessage
                  review={(draft) => {
                    prepare(draft);
                    setPopup("new");
                  }}
                />
              </Modal>
            )}
            {popup === "update" && (
              <Modal title="Family update" onClose={close}>
                <FamilyUpdate tasks={tasks} offline={offline} />
              </Modal>
            )}
            {(popup === "new" || popup === "together") && (
              <Modal
                blocked={blocked}
                title={
                  popup === "together" ? "Make time together" : "Add a task"
                }
                onClose={close}
              >
                {popup === "together" && (
                  <p>
                    Choose a time today. This adds a shared plan, without
                    placing a call.
                  </p>
                )}
                {reflection && (
                  <div className="memoryContext">
                    <strong>{reflection}</strong>Only the plan below is shared.
                    The question stays here.
                  </div>
                )}
                {live?.notice && <p role="alert">{L(live.notice)}</p>}
                <Composer
                  requestDraft={requestDraft}
                  atSix={chai}
                  suggestion={
                    chai
                      ? "Chai call with Ma"
                      : popup === "together"
                        ? suggestion
                        : ""
                  }
                  together={
                    popup === "together"
                      ? forWhom || (home ? (home.author ?? "family") : "Ma")
                      : undefined
                  }
                  person={person}
                  helpers={available}
                  tasks={tasks}
                  save={add}
                />
              </Modal>
            )}
            {popup === "task" && chosen && (
              <TaskDialog
                tasks={tasks}
                respond={respond}
                chosen={chosen}
                blocked={blocked}
                displayTask={displayTask}
                close={close}
                person={person}
                available={available}
                act={act}
                setPopup={setPopup}
              />
            )}
            {popup === "transfer" && chosen && (
              <HandoffDialog
                chosen={chosen}
                blocked={blocked}
                close={close}
                person={person}
                available={available}
                act={act}
                tasks={tasks}
              />
            )}
          </Suspense>
        </Boundary>
      </div>
      <div role="status" className="toast">
        {message}
      </div>
    </Language.Provider>
  );
}
