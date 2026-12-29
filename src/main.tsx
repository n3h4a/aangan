import { Ask, HelpBoard, CommitHelp } from "./HelpPanel";
import { todayNeeds } from "./help";
import { Reminder } from "./Reminder";
import { HandHeart } from "lucide-react";
import {
  ChatBar,
  OneMessage,
  FamilyUpdate,
  type RequestDraft,
} from "./ChatPlan";
import { localTitle } from "./groupPlan";
import { LetterBook, LetterDoor } from "./Letters";
import { StoryCard } from "./StoryCard";
import {
  useState,
  useEffect,
  useRef,
  type ReactNode,
  type FormEvent,
} from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeftRight,
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Heart,
  House,
  Phone,
  Plus,
  UsersRound,
  X,
  CalendarDays,
  CircleDashed,
  Clock3,
  PenLine,
  RotateCcw,
  Languages,
} from "lucide-react";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/fraunces/wght-italic.css";
import "./style.css";
import { Mishti } from "./Mishti";
import { Terrace } from "./Terrace";
import { coverage } from "./coverage";
import { connected, useLive, type Live } from "./live";
import { InstallGuide, OfflineNotice, useInstallation } from "./install";
import { Download } from "lucide-react";
import {
  change,
  clock,
  expire,
  family,
  helpers,
  initial,
  pretty,
  read,
  write,
  type Person,
  type Helper,
  taskDay,
  taskTime,
  type Day,
  type Letter,
  type Entry,
  type Task,
  type Action,
} from "./family";

const tabs = ["Home", "Plan", "Family", "Journal"] as const;
const icons = [House, CalendarDays, UsersRound, BookOpen];
const faces = [...helpers, "Ma"] as const;
const views = ["All", "Mine", "Unassigned", "Done"] as const;
type Popup =
  | "ask"
  | "commit"
  | "calendar"
  | "chat"
  | "update"
  | "letters"
  | "install"
  | "profile"
  | "new"
  | "together"
  | "task"
  | "transfer"
  | "notifications"
  | "reset"
  | "note"
  | null;

function Face({ name }: { name: Person }) {
  return Object.hasOwn(family, name) ? (
    <span className={"face " + name} aria-hidden="true" />
  ) : (
    <span className="face initials" aria-hidden="true">
      {Array.from(name)[0]}
    </span>
  );
}
const hindiName = (name: string) => family[name]?.hi ?? name;
function Modal({
  blocked,
  title,
  onClose,
  children,
}: {
  blocked?: ReactNode;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <section>
        <div className="row spread">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={onClose}>
            <X />
          </button>
        </div>
        {blocked}
        <fieldset disabled={!!blocked}>{children}</fieldset>
      </section>
    </dialog>
  );
}
function Updates({ items }: { items: Entry[] }) {
  return (
    <ol className="events">
      {items.map((e, i) => (
        <li key={i}>
          <Face name={e.who} />
          <div>
            <b>{e.who}</b> {e.text}
            <small>{pretty(e.time)}</small>
          </div>
        </li>
      ))}
    </ol>
  );
}
function Postcard({
  author,
  day,
  actor,
  offline,
  love,
  plan,
  empty,
  locationName,
  when,
}: {
  author: Person;
  day: Day;
  actor: Helper;
  offline: boolean;
  love: () => void;
  plan: () => void;
  empty: boolean;
  locationName: string;
  when: string;
}) {
  const sent = day.hearts.includes(actor);
  const others = day.hearts.filter((name) => name !== actor);
  return (
    <section className="postcard" aria-label="A moment from home">
      <div className="panorama">
        <Terrace />
        <Mishti loved={sent} />
      </div>
      <div className="letter">
        {empty ? (
          <>
            <h2>A little time together</h2>
            <p>
              Make a plan for a call or a cup of chai. The next family note will
              appear here.
            </p>
          </>
        ) : (
          <>
            <div className="byline">
              <Face name={author} />
              <div>
                <b>From {author}</b>
                <small>
                  {locationName} · {when}
                </small>
              </div>
            </div>
            <blockquote dir="auto">{day.note}</blockquote>
          </>
        )}
        <div className="respond">
          {!empty && (
            <button className="love" onClick={love} disabled={sent || offline}>
              <Heart size={18} fill={sent ? "currentColor" : "none"} />
              {sent ? "Love sent" : "Send love"}
            </button>
          )}
          <button className="together" disabled={offline} onClick={plan}>
            <CalendarDays size={17} />
            Make time together
          </button>
        </div>
        {!empty && others.length > 0 && (
          <small className="wishes">
            {others.join(", ")} sent love{sent ? " too" : ""} ♥
          </small>
        )}
      </div>
    </section>
  );
}

function Shared() {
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
function Composer({
  requestDraft,
  atSix,
  suggestion,
  together,
  person,
  helpers,
  tasks,
  save,
}: {
  requestDraft?: RequestDraft;
  atSix: boolean;
  suggestion: string;
  together?: string;
  person: Helper;
  helpers: Helper[];
  tasks: Task[];
  save: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const ideas = together
    ? [
        "Chai with " + together,
        "Video call with " + together,
        "Listen to music with " + together,
      ]
    : [
        "Pick up groceries",
        "Book a ride",
        "Call home",
        "Collect a prescription",
      ];
  const [title, rename] = useState(
    requestDraft?.title ||
      suggestion ||
      (together ? ideas[0].slice(0, 80) : ""),
  );
  const [time, schedule] = useState(() =>
    requestDraft ? requestDraft.time : atSix ? "18:00" : clock(),
  );
  const [owner, assign] = useState(requestDraft ? "" : person);
  const clash =
    owner &&
    tasks.find(
      (t) =>
        !t.done &&
        taskDay(t) === taskDay() &&
        t.time === time &&
        (t.owner === owner || t.offer?.to === owner),
    );
  const duplicate = tasks.find(
    (t) =>
      !t.done && t.title.trim().toLowerCase() === title.trim().toLowerCase(),
  );
  return (
    <form onSubmit={save}>
      {requestDraft && (
        <p className="chatHint">
          The family sees the plan you save. Your message stays out.
        </p>
      )}
      <label>
        {together ? "What would you like to do?" : "What needs doing?"}
        <input
          autoFocus
          required
          name="title"
          maxLength={80}
          pattern=".*\S.*"
          placeholder="e.g. Pick up Ma’s glasses"
          value={title}
          onChange={(e) => rename(e.currentTarget.value)}
        />
      </label>
      {!requestDraft && (
        <div className="ideas">
          {ideas.map((idea) => (
            <button
              type="button"
              key={idea}
              onClick={() => rename(idea.slice(0, 80))}
            >
              {idea}
            </button>
          ))}
        </div>
      )}
      {duplicate && (
        <p className="caution" role="status">
          Already planned for {taskTime(duplicate)} IST ·{" "}
          {duplicate.owner || "Unassigned"}. Save only if you need another.
        </p>
      )}
      <label>
        Today’s time (IST)
        <input
          name="time"
          required
          type="time"
          value={time}
          onChange={(e) => schedule(e.currentTarget.value)}
        />
      </label>
      {requestDraft && time && time < clock() && (
        <p className="caution">That time has already passed today in India.</p>
      )}
      <label>
        {together ? "Who’s arranging it?" : "Responsible person"}
        <select
          name="owner"
          value={owner}
          onChange={(e) => assign(e.currentTarget.value)}
        >
          <option value="">Unassigned</option>
          {helpers.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      {requestDraft && (
        <div className="quickOwner">
          <button
            type="button"
            aria-pressed={owner === person}
            onClick={() => assign(person)}
          >
            I’ll handle it
          </button>
          <button
            type="button"
            aria-pressed={!owner}
            onClick={() => assign("")}
          >
            Ask the family
          </button>
        </div>
      )}
      {owner && owner !== person ? (
        <label key={owner} className="ownerConfirm">
          <input required type="checkbox" />
          {owner} has already agreed to this.
        </label>
      ) : !owner ? (
        <p className="chatHint">
          This stays open until someone in your family takes it.
        </p>
      ) : null}
      {clash && (
        <div className="caution" role="status">
          {owner} {clash.owner === owner ? "already has" : "has a request for"}{" "}
          “{clash.title}” at this time.{" "}
          <button type="button" className="link" onClick={() => assign("")}>
            Leave unassigned
          </button>
        </div>
      )}
      <button className="primary">
        {together ? "Add to today’s plan" : "Save task"}
      </button>
    </form>
  );
}
function App({ live }: { live?: Live }) {
  const home = live?.home;
  const [demoDay, setDay] = useState(() => (live ? initial : read()));
  const day = home?.day ?? demoDay;
  const [chatLink] = useState(
    () =>
      !live &&
      location.hash === "#from-chat" &&
      new URLSearchParams(location.search).get("start") !== "parent",
  );
  const [requestDraft, prepare] = useState<RequestDraft>();
  const [quick] = useState(() => (live ? "" : location.hash));
  const [responding, respondTo] = useState("");
  const [openLetters] = useState(() => !live && location.hash === "#letters");
  const [chai, setChai] = useState(() => !live && location.hash === "#chai");
  useEffect(() => {
    if (
      chai ||
      openLetters ||
      chatLink ||
      quick === "#help" ||
      quick === "#routine"
    )
      history.replaceState(null, "", location.pathname + location.search);
  }, [chai, openLetters, chatLink, quick]);
  const startParent =
    !live && new URLSearchParams(location.search).get("start") === "parent";
  const [demoPerson, setPerson] = useState<Person>(
    chai ? "Kabir" : startParent ? "Ma" : "Anaya",
  );
  const [forWhom, dedicate] = useState("");
  const [reflection, reflect] = useState("");
  const [suggestion, suggest] = useState("");
  const [personFilter, pickPerson] = useState("");
  const person = home?.person ?? demoPerson;
  const available = home?.helpers ?? helpers;
  const [tab, setTab] = useState<(typeof tabs)[number]>("Home");
  const [focus, focusOn] = useState<{ name: Helper } | "gaps">();
  const [view, chooseView] = useState<(typeof views)[number]>("All");
  function setView(next: (typeof views)[number]) {
    focusOn(undefined);
    chooseView(next);
  }
  const [popup, setPopup] = useState<Popup>(
    chai
      ? "together"
      : openLetters
        ? "letters"
        : chatLink
          ? "chat"
          : startParent && quick === "#help"
            ? "ask"
            : !startParent && quick === "#routine"
              ? "calendar"
              : null,
  );
  const [selected, select] = useState<Task>();
  const [draft, writeDraft] = useState("");
  const [query, search] = useState("");
  const [kind, group] = useState("All updates");
  const [writer, filterWriter] = useState("");
  const entries = day.entries.filter(
    (e) =>
      (kind === "All updates" ||
        (kind === "Notes & love") ===
          /left a note|check.in|sent love/i.test(e.text)) &&
      (!writer || e.who === writer) &&
      (e.who + " " + e.text).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const [hindi, lang] = useState(
    startParent && new URLSearchParams(location.search).get("lang") === "hi",
  );
  const [warn, setWarn] = useState(false);
  const [message, setMessage] = useState("");
  const parent = home?.parent ?? person === "Ma";
  const hi = parent && hindi;
  const L = (en: string, h: string) => (hi ? h : en);
  const app = useInstallation();
  const offline = app.offline || !!live?.locked;
  const blocked =
    app.offline || live?.down ? (
      <OfflineNotice L={L} shared={!!live} />
    ) : live?.locked ? (
      <p role="status">{L("Syncing…", "सिंक हो रहा है…")}</p>
    ) : null;
  const installButton = app.canInstall && (
    <button className="link" onClick={() => setPopup("install")}>
      <Download size={17} />
      {L("Install Aangan", "आँगन इंस्टॉल करें")}
    </button>
  );
  const tasks = [...day.tasks].sort(
    (a, b) => taskDay(a) - taskDay(b) || a.time.localeCompare(b.time),
  );
  const behind = tasks.some((t) => !t.done && taskDay(t) < taskDay());
  const chatBar = (
    <ChatBar
      disabled={offline}
      empty={!tasks.length}
      start={() => setPopup("chat")}
      update={() => setPopup("update")}
    />
  );
  const mine = tasks.filter((t) => t.owner === person && !t.done);
  const waiting = tasks.filter((t) => t.offer?.to === person);
  const open = tasks.filter((t) => !t.owner);
  const done = tasks.filter((t) => t.done);
  const calls = tasks.filter(
    (t) => t.call && !t.done && (!home || !parent || t.requestedBy === person),
  );
  const request = calls.find((t) => !t.owner) ?? calls[0];
  const current = tasks.find((t) => t.id === selected?.id);
  const stale = !!live && selected?.version !== current?.version;
  const chosen = stale ? undefined : current;
  useEffect(() => {
    if (stale && (popup === "transfer" || popup === "task")) {
      setPopup(null);
      setMessage("This task changed. Please review the latest plan.");
    }
  }, [stale, popup]);
  const lists = {
    All: [...tasks.filter((t) => !t.done), ...done],
    Mine: mine,
    Unassigned: open,
    Done: done,
  };
  const circle = coverage(tasks, available);
  const gaps = tasks.filter((t) => !t.done && (!t.owner || t.offer));
  const member =
    typeof focus === "object"
      ? circle.find((p) => p.name === focus.name)
      : undefined;
  const showing = focus === "gaps" ? gaps : (member?.owned ?? lists[view]);
  const date = new Date().toLocaleDateString(hi ? "hi-IN" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Asia/Kolkata",
  });
  const [, refreshDate] = useState(taskDay());
  useEffect(() => {
    if (live) return;
    const timer = setInterval(() => {
      setDay(expire);
      refreshDate(taskDay());
    }, 10000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (live) return;
    try {
      write(day);
      setWarn(false);
    } catch {
      setWarn(true);
    }
  }, [day]);
  useEffect(() => {
    document.documentElement.lang = hi ? "hi" : "en";
  }, [hi]);
  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(""), 3300);
      return () => clearTimeout(timer);
    }
  }, [message]);
  const dialogCycle = useRef(0);
  function close() {
    dialogCycle.current++;
    respondTo("");
    prepare(undefined);
    dedicate("");
    reflect("");
    writeDraft("");
    setChai(false);
    suggest("");
    setPopup(null);
  }
  function show(t: Task, next: Popup = "task") {
    select(t);
    setPopup(next);
  }
  function switchTo(who: Person) {
    search("");
    filterWriter("");
    group("All updates");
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
    const entry = { who: person, text, time: clock() };
    setDay({ ...day, ...patch, entries: [entry, ...day.entries].slice(0, 80) });
    setMessage(feedback);
    close();
  }
  function act(t: Task, action: Action, to?: Helper) {
    if (parent) return;
    if (live) {
      const base = "tasks/" + t.id;
      if (action === "offer")
        live.save(base + "/transfers", { to: to && home?.idOf(to) }, t.version);
      else if (
        action === "accept" ||
        action === "decline" ||
        action === "cancel"
      )
        live.save(base + "/transfers/" + t.transferId, { action }, t.version);
      else live.save(base + "/actions", { action }, t.version);
      close();
      return;
    }
    try {
      const [updated, event] = change(t, action, person, to);
      log(
        { tasks: tasks.map((item) => (item.id === t.id ? updated : item)) },
        event + " “" + t.title + "”.",
        action === "offer"
          ? "Waiting for " + to + " to accept."
          : "Task updated",
      );
    } catch (e) {
      close();
      setMessage((e as Error).message);
      setDay(expire);
    }
  }
  function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const title = String(data.get("title")).trim();
    if (!title) return;
    const task: Task = {
      id: crypto.randomUUID(),
      title,
      time: String(data.get("time")),
      owner: (data.get("owner") as Helper) || null,
    };
    setView("All");
    if (chai || requestDraft) {
      setTab("Plan");
      window.scrollTo(0, 0);
    }
    if (tasks.filter((t) => !t.done).length >= 5) {
      setTab("Plan");
      window.scrollTo(0, 0);
    }
    if (live) {
      const saving = live.save("tasks", {
        title,
        time: task.time,
        owner: task.owner ? home?.idOf(task.owner) : null,
      });
      const cycle = dialogCycle.current;
      if (saving)
        void saving.then((ok) => {
          if (ok && cycle === dialogCycle.current) close();
        });
      return;
    }
    log(
      { tasks: [...tasks, task] },
      "added “" + title + "”.",
      "Added to today’s plan",
    );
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
  function promiseHelp(time: string) {
    if (!answering || answering.plans.length || offline) return;
    if (Math.floor((answering.letter.at + 19800000) / 86400000) !== taskDay())
      return;
    const title = answering.title;
    if (live) {
      const cycle = dialogCycle.current;
      const owner = home?.idOf(person);
      if (!owner) return;
      const pending = live.save("tasks", { title, time, owner });
      if (pending)
        void pending.then((saved) => {
          if (saved && cycle === dialogCycle.current) close();
        });
    } else {
      const task = {
        id: crypto.randomUUID(),
        owner: person,
        title,
        time,
        hindi: answering.topic.hi,
      };
      log(
        { tasks: [...tasks, task] },
        "agreed to help " +
          answering.letter.author +
          " at " +
          pretty(time) +
          ".",
        "Your time is in the family plan.",
      );
    }
  }
  const shelf = (
    <LetterDoor L={L} count={letters.length} open={() => setPopup("letters")} />
  );
  function sendLove(letter?: Letter) {
    if (offline || parent) return;
    const id = letter?.id ?? home?.noteId ?? day.latestLetter;
    if (live) {
      if (id) live.save("check-ins/" + id + "/love", {});
      return;
    }
    const hearts = letter?.hearts ?? day.hearts;
    if (hearts.includes(person)) return;
    const updated = [...hearts, person];
    setDay({
      ...day,
      hearts: !letter || id === day.latestLetter ? updated : day.hearts,
      letters: letters.map((l) =>
        l.id === id ? { ...l, hearts: updated } : l,
      ),
      entries: [
        { who: person, text: "sent love to Ma.", time: clock() },
        ...day.entries,
      ].slice(0, 80),
    });
    if (!letter) setMessage("Love added to Ma’s note");
  }
  function newDemoLetter(text: string, okay: boolean) {
    if (okay) return { latestLetter: undefined };
    const letter = {
      id: crypto.randomUUID(),
      author: person,
      at: Date.now(),
      body: text,
      hearts: [],
    };
    return {
      latestLetter: letter.id,
      letters: [letter, ...letters].slice(0, 100),
    };
  }
  function note(text: string, okay = false) {
    if (live) {
      const result = live.save("check-ins", { kind: "note", note: text });
      const cycle = dialogCycle.current;
      if (result)
        void result.then((saved) => {
          if (saved && cycle === dialogCycle.current) close();
        });
      return;
    }
    log(
      {
        note: text,
        sampleNote: false,
        stamp: clock(),
        hearts: [],
        okay,
        ...newDemoLetter(text, okay),
      },
      "left a note for everyone.",
      L("Note added to the demo", "संदेश डेमो में जोड़ा गया"),
    );
  }
  function call() {
    if (live) {
      if (request) live.save("tasks/" + request.id, undefined, request.version);
      else live.save("check-ins", { kind: "call" });
      return;
    }
    if (request)
      log(
        { tasks: tasks.filter((t) => t !== request) },
        "cancelled the call request.",
        L("Request cancelled", "अनुरोध रद्द हुआ"),
      );
    else
      log(
        {
          tasks: [
            ...tasks,
            {
              id: crypto.randomUUID(),
              call: true,
              title: "Call Ma",
              hindi: "माँ को फ़ोन करना",
              owner: null,
              time: clock(),
            },
          ],
        },
        "asked for a call.",
        L("Request added to the demo", "अनुरोध डेमो में जोड़ा गया"),
      );
  }
  const members = home
    ? home.roster.map((who) => (
        <div key={who} className="member">
          <Face name={who} />
          <b>{hi ? hindiName(who) : who}</b>
          <small>
            {available.includes(who)
              ? L("Helper", "सहायक")
              : L("Parent", "माता-पिता")}
          </small>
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
              {who === "Ma" ? L("Parent", "माँ") : L("Family", "परिवार")}
            </small>
          </span>
          {who === person ? <Check /> : <ChevronRight />}
        </button>
      ));
  function taskRow(t: Task) {
    const own = t.owner === person && !(t.done && t.call);
    return (
      <li key={t.id} className={"task" + (t.done ? " done" : "")}>
        {own ? (
          <button
            className="tick"
            disabled={offline}
            aria-label={(t.done ? "Reopen " : "Complete ") + t.title}
            onClick={() => act(t, t.done ? "reopen" : "complete")}
          >
            <span>{t.done && <Check size={16} strokeWidth={3} />}</span>
          </button>
        ) : (
          <button
            className="tick passive"
            aria-label={"Details for " + t.title}
            onClick={() => show(t)}
          >
            {t.done ? (
              <span>
                <Check size={15} />
              </span>
            ) : t.owner ? (
              <Clock3 size={19} />
            ) : (
              <CircleDashed size={20} />
            )}
          </button>
        )}
        <button className="detail" onClick={() => show(t)}>
          <span className="tasktitle">
            <span>{displayTask(t)}</span>
            <small>
              <Clock3 size={14} />
              {taskTime(t)}
              {t.offer && (
                <em>
                  {" "}
                  ·{" "}
                  {t.offer.to === person
                    ? "Handoff for you"
                    : "Awaiting " + t.offer.to}
                  {" · by "}
                  {new Date(t.offer.expires).toLocaleTimeString("en-IN", {
                    hour: "numeric",
                    minute: "2-digit",
                    timeZone: "Asia/Kolkata",
                  })}{" "}
                  IST
                </em>
              )}
            </small>
          </span>
          <span className="owner">
            {t.owner ? (
              <>
                <Face name={t.owner} />
                {own ? "You" : t.owner}
              </>
            ) : (
              <b className="take">Take task</b>
            )}
          </span>
          <ChevronRight className="go" size={18} />
        </button>
      </li>
    );
  }
  return (
    <>
      <header>
        <div className="wrap bar">
          <button
            className="brand"
            onClick={() => {
              setTab("Home");
              setView("All");
              window.scrollTo(0, 0);
            }}
          >
            <img src="./sun.svg" alt="" />
            Aangan
          </button>
          {!parent && (
            <nav aria-label="Family navigation">
              {tabs.map((name, i) => {
                const Icon = icons[i];
                return (
                  <button
                    key={name}
                    aria-current={tab === name ? "page" : undefined}
                    onClick={() => {
                      setView("All");
                      if (name === "Family")
                        pickPerson(home?.author ?? (live ? person : "Ma"));
                      setTab(name);
                      window.scrollTo(0, 0);
                    }}
                  >
                    <Icon size={18} />
                    {name}
                  </button>
                );
              })}
            </nav>
          )}
          <div className="row controls">
            {parent ? (
              <button className="quiet" onClick={() => lang(!hindi)}>
                <Languages size={19} />
                {hi ? "English" : "हिन्दी"}
              </button>
            ) : null}
            {(!parent || home) && (
              <button
                className="icon bell"
                aria-label={L("Notifications", "सूचनाएँ")}
                onClick={() => setPopup("notifications")}
              >
                <Bell size={21} />
                {(home
                  ? home.unread.length > 0
                  : waiting.length > 0 || (request && !request.owner)) && <i />}
              </button>
            )}
            <button
              aria-label={
                live
                  ? L("Household settings", "परिवार की सेटिंग")
                  : "Switch demo profile"
              }
              className="switch"
              onClick={() => setPopup("profile")}
            >
              <Face name={person} />
              <b>{hi ? hindiName(person) : person}</b>
              <ChevronDown size={16} />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {live && home && (
          <section className="syncbar">
            <b>{home.name}</b>
            <small>
              {live.stamp && L("Last sync", "अंतिम सिंक")} {live.stamp} IST
            </small>
            <button
              className="link"
              disabled={offline}
              onClick={() => void live.sync()}
            >
              {L("Refresh", "रीफ़्रेश")}
            </button>
            {live.notice && <span role="alert">{live.notice}</span>}
          </section>
        )}
        {blocked}
        {warn && (
          <p role="alert">
            Storage unavailable. Changes will be lost on reload.
          </p>
        )}
        {(tab === "Home" || tab === "Plan") && (
          <>
            {!parent && (
              <div className="priority">
                {waiting.map((t) => (
                  <button className="alert" key={t.id} onClick={() => show(t)}>
                    <ArrowLeftRight size={18} />
                    {t.owner} asked you to take over “{t.title}”
                    <ChevronRight />
                  </button>
                ))}
                {calls
                  .filter((c) => !c.owner)
                  .map((c) => (
                    <button
                      key={c.id}
                      className="alert"
                      onClick={() => show(c)}
                    >
                      <Phone />
                      {c.requestedBy ?? "Ma"} asked for a call <ChevronRight />
                    </button>
                  ))}
              </div>
            )}
            {!parent && helpBoard}
            {tab === "Home" && (
              <>
                <div className="welcome">
                  <h1>
                    {L("Namaste, ", "नमस्ते, ")}
                    <i>{hi ? hindiName(person) : person}</i>
                  </h1>
                  <div className="todayDate">{date}</div>
                </div>
                {parent ? (
                  <div className="parentWelcome">
                    <img src="./window.svg" alt="" />
                    <div>
                      <h2>{L("How are you today?", "आज आप कैसे हैं?")}</h2>
                      {day.hearts.length > 0 && (
                        <p aria-live="polite">
                          ♥{" "}
                          {day.hearts
                            .map((who) => (hi ? hindiName(who) : who))
                            .join(", ")}{" "}
                          {L("sent love", "ने प्यार भेजा")}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="homeGrid">
                    <div className="homeStories">
                      <Postcard
                        author={home?.author ?? "Ma"}
                        offline={offline}
                        day={day}
                        actor={person}
                        empty={!!home && !home.noteId}
                        locationName={home?.name ?? "Lucknow"}
                        when={
                          home?.noteDate
                            ? home.noteDate + " · " + pretty(day.stamp) + " IST"
                            : pretty(day.stamp)
                        }
                        plan={() => setPopup("together")}
                        love={() => sendLove()}
                      />
                      {shelf}
                      <StoryCard
                        hi={false}
                        parent={false}
                        offline={offline}
                        choose={(text, question) => {
                          reflect(question);
                          suggest(text);
                          setPopup("together");
                        }}
                      />
                    </div>
                    <aside className="homeSide">
                      <section className="snapshot">
                        <div className="row spread">
                          <h2>{behind ? "Open plans" : "Today’s plan"}</h2>
                          <button
                            aria-label="Add task"
                            disabled={offline}
                            className="miniAdd"
                            onClick={() => setPopup("new")}
                          >
                            <Plus size={18} /> Add task
                          </button>
                        </div>
                        {chatBar}
                        {reminder}
                        {tasks.length ? (
                          <>
                            <small>
                              {done.length} of {tasks.length} done ·{" "}
                              {open.length} unassigned
                            </small>
                            <ul>{lists.All.slice(0, 5).map(taskRow)}</ul>
                          </>
                        ) : (
                          <p>
                            Nothing planned yet. Start with a little time
                            together.
                          </p>
                        )}
                        <button
                          className="fullPlan"
                          onClick={() => {
                            setView("All");
                            setTab("Plan");
                            window.scrollTo(0, 0);
                          }}
                        >
                          See full plan
                          <ArrowRight size={16} />
                        </button>
                      </section>
                      <section className="activity">
                        <div className="row spread">
                          <h3>Family updates</h3>
                          <button
                            className="link"
                            onClick={() => {
                              setTab("Journal");
                              window.scrollTo(0, 0);
                            }}
                          >
                            View all <ArrowRight size={16} />
                          </button>
                        </div>
                        <Updates items={day.entries.slice(0, 3)} />
                      </section>
                    </aside>
                  </div>
                )}
              </>
            )}

            {parent ? (
              <section className="parent">
                <fieldset className="row" disabled={offline}>
                  <button
                    className="primary"
                    onClick={() =>
                      live
                        ? live.save("check-ins", { kind: "okay" })
                        : note(L("I’m doing well today.", "मैं आज ठीक हूँ।"), true)
                    }
                  >
                    <Heart />
                    {L("I’m okay", "मैं ठीक हूँ")}
                  </button>
                  <button className="outline" onClick={call}>
                    <Phone />
                    {request
                      ? L("Cancel call request", "अनुरोध रद्द करें")
                      : L("Please call me", "मुझे फ़ोन करें")}
                  </button>
                  <button
                    className="outline"
                    onClick={() => {
                      writeDraft("");
                      setPopup("note");
                    }}
                  >
                    <PenLine />
                    {L("Write a note", "संदेश लिखें")}
                  </button>
                </fieldset>
                <button
                  disabled={offline}
                  className="askDoor"
                  onClick={() => setPopup("ask")}
                >
                  <HandHeart size={28} />
                  <span>
                    {L("Ask for a hand", "थोड़ी मदद चाहिए")}
                    <small>
                      {L(
                        "Phone trouble, a ride or a little company",
                        "फ़ोन, आने-जाने या गपशप के लिए",
                      )}
                    </small>
                  </span>
                  <ChevronRight size={19} />
                </button>
                {helpBoard}
                {request && (
                  <p className="callReceipt" aria-live="polite">
                    <Phone size={20} />{" "}
                    <span>
                      {request.owner
                        ? L(
                            request.owner + " will call you.",
                            hindiName(request.owner) + " आपको फ़ोन करेंगे।",
                          )
                        : L(
                            "Your call request is waiting for someone to take it.",
                            "आपके फ़ोन के अनुरोध की पुष्टि अभी बाकी है।",
                          )}
                    </span>
                  </p>
                )}
                {day.note && (
                  <p>
                    {L("Your last note", "आपका पिछला संदेश")} ·{" "}
                    {home?.noteDate && home.noteDate + " · "}
                    {pretty(day.stamp)} —{" "}
                    {hi && day.sampleNote
                      ? "छत पर चाय पी। चमेली फिर खिल गई। अनाया, आते वक़्त डब्बा ले आना। पोहा ज़्यादा बन गया।"
                      : hi && (home?.okay || day.okay)
                        ? "मैं आज ठीक हूँ।"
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
                <h2>
                  {behind
                    ? L("Open plans", "बाकी काम")
                    : L("Today’s plan", "आज की योजना")}
                </h2>
                {!tasks.length && (
                  <p>{L("No plans yet today.", "आज अभी कोई काम नहीं है।")}</p>
                )}
                {lists.All.map((t) => (
                  <div key={t.id} className="member">
                    <span>{taskTime(t, hi)}</span>
                    <b>
                      {displayTask(t)}
                      {t.offer && t.owner && (
                        <small className="underway">
                          {L(
                            t.owner +
                              " still has this. Waiting for " +
                              t.offer.to +
                              " to say yes.",
                            "अभी यह काम " +
                              (live ? t.owner : hindiName(t.owner)) +
                              " के ज़िम्मे है। " +
                              (live ? t.offer.to : hindiName(t.offer.to)) +
                              " का जवाब बाकी है।",
                          )}
                        </small>
                      )}
                    </b>
                    <span>
                      {t.owner
                        ? hi
                          ? hindiName(t.owner)
                          : t.owner
                        : L("Unassigned", "तय नहीं")}
                      {t.done ? " ✓" : ""}
                    </span>
                  </div>
                ))}
              </section>
            ) : tab === "Plan" ? (
              <div className="columns">
                <section>
                  <div className="row spread">
                    <h2>{behind ? "Open plans" : "Today’s plan"}</h2>
                    <button
                      disabled={offline}
                      className="primary"
                      onClick={() => setPopup("new")}
                    >
                      <Plus size={19} />
                      Add task
                    </button>
                  </div>
                  {chatBar}
                  {reminder}
                  <div
                    className="circle"
                    role="group"
                    aria-label="See open tasks by person"
                  >
                    <button
                      aria-pressed={focus === "gaps"}
                      onClick={() =>
                        focusOn(focus === "gaps" ? undefined : "gaps")
                      }
                    >
                      <span className="life">
                        <Heart size={22} />
                      </span>
                      <b>Needs a hand</b>
                      <small>
                        {open.length} open · {gaps.length - open.length} waiting
                      </small>
                    </button>
                    {available.map((name) => {
                      const count = circle.find((c) => c.name === name)?.owned
                        .length;
                      return (
                        <button
                          key={name}
                          aria-label={"Show tasks for " + name}
                          aria-pressed={member?.name === name}
                          onClick={() =>
                            focusOn(
                              member?.name === name ? undefined : { name },
                            )
                          }
                        >
                          <Face name={name} />
                          <b>{name === person ? "You" : name}</b>
                          <small>{count} left</small>
                        </button>
                      );
                    })}
                  </div>
                  {!!tasks.length && (
                    <div className="progress">
                      <progress
                        aria-label="Tasks completed"
                        max={tasks.length}
                        value={done.length}
                      />
                      <span>
                        {done.length} of {tasks.length} done
                      </span>
                    </div>
                  )}
                  <div className="filters">
                    {views.map((v) => (
                      <button
                        key={v}
                        aria-pressed={!member && focus !== "gaps" && view === v}
                        onClick={() => setView(v)}
                      >
                        {v} <span>{lists[v].length}</span>
                      </button>
                    ))}
                  </div>

                  {(member || focus === "gaps") && (
                    <div className="scope" role="status">
                      <span>
                        {member
                          ? member.name + " · " + member.owned.length + " left"
                          : "Unclaimed tasks and handoffs waiting for a reply"}
                      </span>
                      <button
                        aria-label="Clear selection"
                        onClick={() => setView("All")}
                      >
                        <X size={18} />
                      </button>
                    </div>
                  )}
                  <ul>{showing.map(taskRow)}</ul>
                  {!tasks.length ? (
                    <p className="empty-plan">
                      No tasks yet. Choose <b>Add task</b> to plan the day.
                    </p>
                  ) : (
                    !showing.length && (
                      <p>
                        {focus === "gaps"
                          ? "Every task has a home."
                          : member
                            ? "No tasks left for " + member.name + "."
                            : "Nothing here yet."}{" "}
                        <button className="link" onClick={() => setView("All")}>
                          Show all tasks
                        </button>
                      </p>
                    )
                  )}
                </section>
                <aside className="planSide">
                  <h3>Sharing the day</h3>
                  <p>
                    Open tasks stay with their owner until the next person
                    accepts.
                  </p>
                  {circle.map(({ name, owned, pending }) => (
                    <button
                      key={name}
                      className="member"
                      onClick={() => focusOn({ name })}
                    >
                      <Face name={name} />
                      <span>
                        {name}
                        <small>
                          {owned.length} left · {pending.length} pending
                        </small>
                      </span>
                      <ChevronRight size={17} />
                    </button>
                  ))}
                </aside>
              </div>
            ) : null}
          </>
        )}

        {tab === "Family" && (
          <section className="page">
            <h1>
              Our family<span>.</span>
            </h1>
            <p>
              {home ? (
                <>
                  {home.name} · <a href="/join/">Manage household</a>
                </>
              ) : (
                "Choose someone to catch up or try their side of the demo."
              )}
            </p>
            <div className="familyDetail">
              <div className="people">
                {(home?.roster ?? faces).map((name) => (
                  <button
                    key={name}
                    aria-pressed={personFilter === name}
                    onClick={() =>
                      pickPerson(personFilter === name ? "" : name)
                    }
                  >
                    <Face name={name} />
                    <span>
                      {name}
                      <small>
                        {home
                          ? available.includes(name)
                            ? "Helper"
                            : "Parent"
                          : family[name]?.place}
                      </small>
                    </span>
                  </button>
                ))}
              </div>
              {personFilter &&
                (home?.roster ?? faces).includes(personFilter) && (
                  <div>
                    <div className="row spread">
                      <h2>With {personFilter}</h2>
                      {!home && person !== personFilter && (
                        <button
                          className="primary"
                          onClick={() => switchTo(personFilter)}
                        >
                          Try as {personFilter}
                        </button>
                      )}
                    </div>
                    {available.includes(personFilter) && (
                      <button
                        className="link"
                        onClick={() => {
                          focusOn({ name: personFilter });
                          setTab("Plan");
                          window.scrollTo(0, 0);
                        }}
                      >
                        View open tasks for {personFilter}
                        <ChevronRight size={16} />
                      </button>
                    )}
                    {day.entries.some((e) => e.who === personFilter) ? (
                      <Updates
                        items={day.entries
                          .filter((e) => e.who === personFilter)
                          .slice(0, 5)}
                      />
                    ) : (
                      <p>No recent updates from {personFilter}.</p>
                    )}
                  </div>
                )}
            </div>
          </section>
        )}
        {tab === "Journal" && (
          <section className="page">
            <h1>
              Family journal<span>.</span>
            </h1>
            <p>
              {home?.name ?? "Recent activity in this demo"} · Times in India
            </p>
            {shelf}
            <div className="filters">
              {["All updates", "Notes & love", "Other activity"].map((k) => (
                <button
                  key={k}
                  aria-pressed={kind === k}
                  onClick={() => group(k)}
                >
                  {k}
                </button>
              ))}
            </div>
            <div className="journalTools">
              <input
                type="search"
                placeholder="Search family updates"
                aria-label="Search family updates"
                value={query}
                onChange={(e) => search(e.currentTarget.value)}
              />
              <select
                aria-label="Updates by"
                value={writer}
                onChange={(e) => filterWriter(e.currentTarget.value)}
              >
                <option value="">Everyone</option>
                {[...new Set(day.entries.map((e) => e.who))].map((w) => (
                  <option key={w}>{w}</option>
                ))}
              </select>
              {(writer || query || kind !== "All updates") && (
                <button
                  className="link"
                  onClick={() => {
                    search("");
                    filterWriter("");
                    group("All updates");
                  }}
                >
                  Clear filters
                </button>
              )}
            </div>
            {entries.length ? (
              <Updates items={entries} />
            ) : (
              <p role="status">
                {day.entries.length
                  ? "No matching updates. Try another name or word."
                  : "Notes and changes to the plan will appear here."}
              </p>
            )}
          </section>
        )}
        <footer className="row spread">
          <span>
            {live
              ? L(
                  "Shared test household · Times in IST",
                  "साझा डेमो परिवार · भारतीय समय",
                )
              : L(
                  "Demo household · Saved on this browser only · Times in IST",
                  "डेमो परिवार · सिर्फ़ इस ब्राउज़र में · भारतीय समय",
                )}
          </span>
          {!live && location.pathname.startsWith("/demo/") && (
            <a href="/join/">{L("Back to Aangan", "आँगन पर वापस जाएँ")}</a>
          )}
          {installButton}
          {live ? (
            <a href="/join/">{L("Manage household", "परिवार प्रबंधन")}</a>
          ) : (
            <button
              disabled={offline}
              className="link"
              onClick={() => setPopup("reset")}
            >
              <RotateCcw size={15} />
              {L("Reset demo", "डेमो रीसेट करें")}
            </button>
          )}
        </footer>
      </main>
      {popup === "install" && (
        <Modal title={L("Install Aangan", "आँगन इंस्टॉल करें")} onClose={close}>
          <InstallGuide L={L} app={app} shared={!!live} />
        </Modal>
      )}
      {popup === "profile" && live && (
        <Modal title={home?.name ?? "Family"} onClose={close}>
          {members}
          <p>
            <a href="/join/">{L("Manage household", "परिवार प्रबंधन")}</a>
          </p>
          <div className="row">
            <button className="outline" onClick={() => void live.signOut()}>
              {L("Sign out", "साइन आउट")}
            </button>
            {installButton}
          </div>
        </Modal>
      )}
      {popup === "profile" && !live && (
        <Modal title={L("Switch profile", "प्रोफ़ाइल बदलें")} onClose={close}>
          <p>
            {L(
              "Try another view of the same demo household.",
              "डेमो में परिवार के किसी सदस्य को चुनें।",
            )}
          </p>
          {members}
          {installButton}
        </Modal>
      )}
      {popup === "reset" && (
        <Modal
          blocked={blocked}
          title={L("Reset demo?", "डेमो रीसेट करें?")}
          onClose={close}
        >
          <p>{L("Your local changes will be lost.", "आपके बदलाव मिट जाएँगे।")}</p>
          <button
            className="primary"
            onClick={() => {
              setDay(initial);
              switchTo("Anaya");
              lang(false);
            }}
          >
            {L("Reset", "रीसेट करें")}
          </button>
        </Modal>
      )}
      {popup === "letters" && (
        <Modal title={L("Letters from home", "घर की चिट्ठियाँ")} onClose={close}>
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
          {live?.notice && <p role="alert">{live.notice}</p>}
        </Modal>
      )}
      {popup === "note" && (
        <Modal
          blocked={blocked}
          title={L("Note to family", "परिवार को संदेश")}
          onClose={close}
        >
          {reflection && (
            <div className="memoryContext">
              <strong>{reflection}</strong>
              {L(
                "The question stays here. Write only what you want to share.",
                "सवाल यहीं रहेगा। जितना मन हो उतना ही लिखें।",
              )}
            </div>
          )}
          <form
            className="notePaper"
            onSubmit={(e) => {
              e.preventDefault();
              const text = String(
                new FormData(e.currentTarget).get("note"),
              ).trim();
              if (text) note(text);
            }}
          >
            <label>
              {L("Your words", "आपकी बात")}
              <textarea
                required
                name="note"
                maxLength={140}
                rows={4}
                value={draft}
                onChange={(e) => writeDraft(e.currentTarget.value)}
              />
            </label>
            <small>
              {140 - draft.length} {L("left", "बाकी")}
            </small>
            <p className="whoReads">
              {live
                ? L(
                    "Everyone in this household can read saved notes, including older ones in Letters from home.",
                    "घर के सभी लोग सहेजे गए संदेश पढ़ सकेंगे। पुरानी चिट्ठियाँ भी दिखेंगी।",
                  )
                : L(
                    "Demo only. Notes stay in this browser for every demo profile until reset. Use fictional details.",
                    "डेमो में सभी प्रोफ़ाइल को संदेश दिखेंगे। रीसेट तक इसी ब्राउज़र में रहेंगे। निजी बातें न लिखें।",
                  )}
            </p>
            {live?.notice && <p role="alert">{live.notice}</p>}
            {!draft && !reflection && (
              <div className="ideas">
                {[
                  L("I’ve had my lunch.", "मैंने खाना खा लिया है।"),
                  L("I’m back home.", "अब मैं घर पर हूँ।"),
                  L("Thinking of you all.", "आप सबकी याद आ रही है।"),
                  L(
                    "I’ve eaten. What did you have?",
                    "मैंने खा लिया। तुमने क्या खाया?",
                  ),
                  L(
                    "Call when you’re free. No hurry.",
                    "फ़ुर्सत मिले तो फ़ोन कर लेना। जल्दी नहीं है।",
                  ),
                ].map((line) => (
                  <button
                    type="button"
                    key={line}
                    onClick={() => writeDraft(line)}
                  >
                    {line}
                  </button>
                ))}
              </div>
            )}
            <button
              className="primary"
              disabled={
                !draft.trim() ||
                (!!reflection &&
                  (draft.trim() === "I remember" ||
                    draft.trim() === "मुझे याद है,"))
              }
            >
              {L("Save note", "संदेश सहेजें")}
            </button>
          </form>
        </Modal>
      )}
      {popup === "notifications" && (
        <Modal title={L("Notifications", "सूचनाएँ")} onClose={close}>
          {live && home ? (
            <div className="inbox">
              <div className="row spread">
                <b>
                  {home.unread.length} {L("unread", "अपठित")}
                </b>
                {!!home.unread.length && (
                  <button
                    className="link"
                    disabled={offline}
                    onClick={() => live.save("inbox/ack", { ids: home.unread })}
                  >
                    {L("Mark all as read", "सभी पढ़ी हुई मानें")}
                  </button>
                )}
              </div>
              {!home.ids.length && (
                <p>{L("No updates yet.", "अभी कोई सूचना नहीं है।")}</p>
              )}
              {home.ids.map((id, i) => (
                <div className="line" key={id}>
                  <Updates items={[day.entries[i]]} />
                  {home.unread.includes(id) && (
                    <button
                      className="link"
                      disabled={offline}
                      onClick={() => live.save("inbox/ack", { ids: [id] })}
                    >
                      <Check size={15} />
                      {L("Mark read", "पढ़ी हुई मानें")}
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <>
              {!waiting.length && !(request && !request.owner) && (
                <p>No pending requests for you.</p>
              )}
              {waiting.map((t) => (
                <button className="member" key={t.id} onClick={() => show(t)}>
                  <ArrowLeftRight />
                  {t.owner} needs help with “{t.title}”
                </button>
              ))}
              {request && !request.owner && (
                <button className="member" onClick={() => show(request)}>
                  <Phone />
                  Ma asked for a call
                </button>
              )}
              <Updates items={day.entries.slice(0, 3)} />
            </>
          )}
        </Modal>
      )}
      {popup === "ask" && (
        <Modal
          blocked={blocked}
          title={L("Ask for a hand", "थोड़ी मदद चाहिए")}
          onClose={close}
        >
          <Ask
            hi={hi}
            L={L}
            send={(s) => note(s)}
            needs={needs}
            shared={!!live}
          />
          {live?.notice && <p role="alert">{live.notice}</p>}
        </Modal>
      )}
      {popup === "commit" && (
        <Modal blocked={blocked} title="Make time to help" onClose={close}>
          <CommitHelp
            item={answering}
            person={person}
            tasks={tasks}
            accept={promiseHelp}
          />
          {live?.notice && <p role="alert">{live.notice}</p>}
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
          title={popup === "together" ? "Make time together" : "Add a task"}
          onClose={close}
        >
          {popup === "together" && (
            <p>
              Choose a time today. This adds a shared plan, without placing a
              call.
            </p>
          )}
          {reflection && (
            <div className="memoryContext">
              <strong>{reflection}</strong>Only the plan below is shared. The
              question stays here.
            </div>
          )}
          {live?.notice && <p role="alert">{live.notice}</p>}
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
        <Modal blocked={blocked} title={displayTask(chosen)} onClose={close}>
          <p>
            {taskDay(chosen) === taskDay() ? "Today · " : ""}
            {taskTime(chosen)} IST · {chosen.owner || "Unassigned"}{" "}
            {chosen.done ? "· Done" : ""}
          </p>
          {chosen.offer && (
            <p>
              {chosen.owner} is responsible until {chosen.offer.to} accepts.
              This request expires in{" "}
              {Math.max(
                1,
                Math.ceil((chosen.offer.expires - Date.now()) / 60000),
              )}{" "}
              min.
            </p>
          )}
          <div className="row">
            {!chosen.owner && (
              <button className="primary" onClick={() => act(chosen, "claim")}>
                I’ll do it
              </button>
            )}
            {chosen.owner === person && !(chosen.call && chosen.done) && (
              <>
                <button
                  className="primary"
                  onClick={() =>
                    act(chosen, chosen.done ? "reopen" : "complete")
                  }
                >
                  {chosen.done ? "Reopen" : "Mark done"}
                </button>
                {!chosen.done &&
                  (available.length > 1 || chosen.offer) &&
                  (chosen.offer ? (
                    <button
                      className="outline"
                      onClick={() => act(chosen, "cancel")}
                    >
                      Cancel handoff
                    </button>
                  ) : (
                    <button
                      className="outline"
                      onClick={() => setPopup("transfer")}
                    >
                      <ArrowLeftRight size={17} />
                      Hand off
                    </button>
                  ))}
              </>
            )}
            {chosen.offer?.to === person && (
              <>
                <button
                  className="primary"
                  onClick={() => act(chosen, "accept")}
                >
                  Accept
                </button>
                <button
                  className="outline"
                  onClick={() => act(chosen, "decline")}
                >
                  Decline
                </button>
              </>
            )}
          </div>
        </Modal>
      )}
      {popup === "transfer" && chosen && (
        <Modal blocked={blocked} title="Hand off a task" onClose={close}>
          <p>
            You’ll keep “{chosen.title}” until they accept. The request expires
            in an hour.
          </p>
          <p className="hint">
            People with no task at this time come first, then those with fewer
            tasks and requests. Check with them before making plans.
          </p>
          {coverage(tasks, available, chosen.time, taskDay(chosen))
            .filter(({ name }) => name !== person)
            .map(({ name: p, owned, pending, clash }) => (
              <button
                key={p}
                className="member"
                onClick={() => act(chosen, "offer", p)}
              >
                <Face name={p} />
                <span>
                  <b>Ask {p}</b>
                  <small className="load">
                    {owned.length} left · {pending.length} pending
                    {clash ? " · Also at " + pretty(chosen.time) : ""}
                  </small>
                </span>
                <ArrowRight size={18} />
              </button>
            ))}
        </Modal>
      )}
      <div role="status" className="toast">
        {message}
      </div>
    </>
  );
}
const root = createRoot(document.getElementById("root")!);
if (location.pathname === "/handoffs") {
  void import("./handoffs").then(({ Handoffs }) => root.render(<Handoffs />));
} else {
  root.render(connected ? <Shared /> : <App />);
}
