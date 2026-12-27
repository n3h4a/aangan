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
  Flower2,
  RotateCcw,
  Languages,
} from "lucide-react";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/fraunces/wght-italic.css";
import "@fontsource/kalam/latin-400.css";
import "./style.css";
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
  type Day,
  type Entry,
  type Task,
  type Action,
} from "./family";

const tabs = ["Today", "Family", "Journal"] as const;
const icons = [House, UsersRound, BookOpen];
const faces = [...helpers, "Ma"] as const;
const views = ["All", "Mine", "Unassigned", "Done"] as const;
type Popup =
  | "install"
  | "profile"
  | "new"
  | "task"
  | "transfer"
  | "notifications"
  | "reset"
  | "note"
  | null;

function Face({ name }: { name: Person }) {
  return <span className={"face " + name} aria-hidden="true" />;
}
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
  offline,
  day,
  actor,
  love,
}: {
  offline: boolean;
  day: Day;
  actor: Helper;
  love: () => void;
}) {
  const sent = day.hearts.includes(actor);
  return (
    <section className="postcard">
      <div className="row">
        <Face name="Ma" />
        <div>
          <h3>From Ma</h3>
          <small>Lucknow · {pretty(day.stamp)}</small>
        </div>
      </div>
      <div className="stamp" aria-hidden="true">
        <Flower2 strokeWidth={1.35} size={33} />
        <span>भारत</span>
      </div>
      <p>{day.note}</p>
      <button className="love" onClick={love} disabled={sent || offline}>
        <Heart size={18} fill={sent ? "currentColor" : "none"} />
        {sent ? "Love sent" : "Send love"}
      </button>
    </section>
  );
}

function App() {
  const [day, setDay] = useState(read);
  const [person, setPerson] = useState<Person>("Anaya");
  const [tab, setTab] = useState<(typeof tabs)[number]>("Today");
  const [view, setView] = useState<(typeof views)[number]>("All");
  const [popup, setPopup] = useState<Popup>(null);
  const [selected, select] = useState("");
  const [hindi, lang] = useState(false);
  const [warn, setWarn] = useState(false);
  const [message, setMessage] = useState("");
  const parent = person === "Ma";
  const hi = parent && hindi;
  const L = (en: string, h: string) => (hi ? h : en);
  const app = useInstallation();
  const offline = app.offline;
  const blocked = offline && <OfflineNotice L={L} />;
  const installButton = app.canInstall && (
    <button className="link" onClick={() => setPopup("install")}>
      <Download size={17} />
      {L("Install Aangan", "आँगन इंस्टॉल करें")}
    </button>
  );
  const tasks = [...day.tasks].sort((a, b) => a.time.localeCompare(b.time));
  const mine = tasks.filter((t) => t.owner === person && !t.done);
  const waiting = tasks.filter((t) => t.offer?.to === person);
  const open = tasks.filter((t) => !t.owner);
  const done = tasks.filter((t) => t.done);
  const request = tasks.find((t) => t.call && !t.done);
  const chosen = tasks.find((t) => t.id === selected);
  const lists = { All: tasks, Mine: mine, Unassigned: open, Done: done };
  const date = new Date().toLocaleDateString(hi ? "hi-IN" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Asia/Kolkata",
  });
  useEffect(() => {
    const timer = setInterval(() => setDay(expire), 10000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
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
  function close() {
    setPopup(null);
  }
  function show(t: Task, next: Popup = "task") {
    select(t.id);
    setPopup(next);
  }
  function switchTo(who: Person) {
    setPerson(who);
    setTab("Today");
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
    if (person === "Ma") return;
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
    log(
      { tasks: [...tasks, task] },
      "added “" + title + "”.",
      "Added to today’s plan",
    );
  }
  function note(text: string) {
    log(
      { note: text, sampleNote: false, stamp: clock(), hearts: [] },
      "left a note for everyone.",
      L("Note added to the demo", "संदेश डेमो में जोड़ा गया"),
    );
  }
  function call() {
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
  const members = faces.map((who) => (
    <button key={who} className="member spread" onClick={() => switchTo(who)}>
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
            className="tick"
            aria-label={"Details for " + t.title}
            onClick={() => show(t)}
          >
            <span>{t.done && <Check size={15} />}</span>
          </button>
        )}
        <button className="detail" onClick={() => show(t)}>
          <span className="tasktitle">
            <span>{t.title}</span>
            <small>
              <Clock3 size={14} />
              {pretty(t.time)}
              {t.offer && (
                <em>
                  {" "}
                  ·{" "}
                  {t.offer.to === person
                    ? "Handoff for you"
                    : "Awaiting " + t.offer.to}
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
              <>
                <CircleDashed size={22} />
                Open
              </>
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
              setTab("Today");
              setView("All");
              window.scrollTo(0, 0);
            }}
          >
            <img src="./sun.svg" alt="" />
            Aangan
          </button>
          {!parent && (
            <nav>
              {tabs.map((name, i) => {
                const Icon = icons[i];
                return (
                  <button
                    key={name}
                    aria-current={tab === name ? "page" : undefined}
                    onClick={() => {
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
            ) : (
              <button
                className="icon bell"
                aria-label="Notifications"
                onClick={() => setPopup("notifications")}
              >
                <Bell size={21} />
                {(waiting.length > 0 || (request && !request.owner)) && <i />}
              </button>
            )}
            <button
              aria-label="Switch demo profile"
              className="switch"
              onClick={() => setPopup("profile")}
            >
              <Face name={person} />
              <b>{hi ? "माँ" : person}</b>
              <ChevronDown size={16} />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {blocked}
        {warn && (
          <p role="alert">
            Storage unavailable. Changes will be lost on reload.
          </p>
        )}
        {tab === "Today" && (
          <>
            <section className="scene">
              <div className="intro">
                <div className="date">
                  <CalendarDays size={16} />
                  {date}
                </div>
                <h1>
                  {L("Namaste, ", "नमस्ते, ")}
                  <i>{hi ? "माँ" : person}</i>
                  <span>.</span>
                </h1>
                {parent ? (
                  <p>{L("How are you today?", "आज आप कैसी हैं?")}</p>
                ) : (
                  <p>
                    {mine.length
                      ? "You have " +
                        mine.length +
                        " " +
                        (mine.length === 1 ? "task" : "tasks") +
                        " left today."
                      : "You’re all caught up."}{" "}
                    {open.length === 1
                      ? "1 unassigned."
                      : open.length > 1
                        ? open.length + " unassigned."
                        : ""}
                  </p>
                )}
              </div>
            </section>
            {person === "Ma" ? (
              <section className="parent">
                <fieldset className="row" disabled={offline}>
                  <button
                    className="primary"
                    onClick={() =>
                      note(L("I’m doing well today.", "मैं आज ठीक हूँ।"))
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
                  <button className="outline" onClick={() => setPopup("note")}>
                    <PenLine />
                    {L("Write a note", "संदेश लिखें")}
                  </button>
                </fieldset>
                {request && (
                  <p>
                    {request.owner
                      ? L(
                          request.owner + " will call you.",
                          family[request.owner].hi + " आपको फ़ोन करेंगे।",
                        )
                      : L(
                          "Your call request is waiting for someone to take it.",
                          "आपके फ़ोन के अनुरोध की पुष्टि अभी बाकी है।",
                        )}
                  </p>
                )}
                <p>
                  {L("Your last note", "आपका पिछला संदेश")} · {pretty(day.stamp)}{" "}
                  —{" "}
                  {hi && day.sampleNote
                    ? "छत पर चाय पी। चमेली फिर से खिल उठी है!"
                    : day.note}
                </p>
                {day.hearts.length > 0 && (
                  <p>
                    ♥{" "}
                    {day.hearts
                      .map((who) => (hi ? family[who].hi : who))
                      .join(", ")}{" "}
                    {L("sent love", "ने प्यार भेजा")}
                  </p>
                )}
                <h2>{L("Today’s plan", "आज की योजना")}</h2>
                {tasks.map((t) => (
                  <div key={t.id} className="member">
                    <span>{pretty(t.time)}</span>
                    <b>{hi ? t.hindi || t.title : t.title}</b>
                    <span>
                      {t.owner
                        ? hi
                          ? family[t.owner].hi
                          : t.owner
                        : L("Unassigned", "तय नहीं")}
                      {t.done ? " ✓" : ""}
                    </span>
                  </div>
                ))}
              </section>
            ) : (
              <div className="columns">
                <section>
                  <div className="row spread">
                    <h2>Today’s plan</h2>
                    <button
                      disabled={offline}
                      className="primary"
                      onClick={() => setPopup("new")}
                    >
                      <Plus size={19} />
                      Add task
                    </button>
                  </div>
                  <div className="filters">
                    {views.map((v) => (
                      <button
                        key={v}
                        aria-pressed={view === v}
                        onClick={() => setView(v)}
                      >
                        {v} <span>{lists[v].length}</span>
                      </button>
                    ))}
                  </div>
                  {waiting.map((t) => (
                    <button
                      className="alert"
                      key={t.id}
                      onClick={() => show(t)}
                    >
                      <ArrowLeftRight size={18} />
                      {t.owner} asked you to take over “{t.title}”
                      <ChevronRight />
                    </button>
                  ))}
                  {request && !request.owner && (
                    <button className="alert" onClick={() => show(request)}>
                      <Phone />
                      Ma asked for a call <ChevronRight />
                    </button>
                  )}
                  <ul>{lists[view].map(taskRow)}</ul>
                  {!lists[view].length && (
                    <p>
                      Nothing here yet.{" "}
                      <button className="link" onClick={() => setView("All")}>
                        Show all tasks
                      </button>
                    </p>
                  )}
                </section>
                <aside>
                  <Postcard
                    offline={offline}
                    day={day}
                    actor={person}
                    love={() =>
                      log(
                        { hearts: [...day.hearts, person] },
                        "sent love to Ma.",
                        "Love added to Ma’s note",
                      )
                    }
                  />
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
                </aside>
              </div>
            )}
          </>
        )}

        {tab === "Family" && (
          <section className="page">
            <h1>
              Our family<span>.</span>
            </h1>
            <p>Choose a person to see their side of the demo.</p>
            {members}
          </section>
        )}
        {tab === "Journal" && (
          <section className="page">
            <h1>
              Family journal<span>.</span>
            </h1>
            <p>Recent activity in this demo · Times in India</p>
            <Updates items={day.entries} />
          </section>
        )}
        <footer className="row spread">
          <span>
            {L(
              "Demo household · Saved on this browser only · Times in IST",
              "डेमो परिवार · सिर्फ़ इस ब्राउज़र में · भारतीय समय",
            )}
          </span>
          {installButton}
          <button
            disabled={offline}
            className="link"
            onClick={() => setPopup("reset")}
          >
            <RotateCcw size={15} />
            {L("Reset demo", "डेमो रीसेट करें")}
          </button>
        </footer>
      </main>
      {popup === "install" && (
        <Modal title={L("Install Aangan", "आँगन इंस्टॉल करें")} onClose={close}>
          <InstallGuide L={L} app={app} />
        </Modal>
      )}
      {popup === "profile" && (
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
      {popup === "note" && (
        <Modal
          blocked={blocked}
          title={L("Note to family", "परिवार को संदेश")}
          onClose={close}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const text = String(
                new FormData(e.currentTarget).get("note"),
              ).trim();
              if (text) note(text);
            }}
          >
            <label>
              {L("Replaces your previous note", "पुराने संदेश की जगह दिखेगा")}
              <textarea required name="note" maxLength={140} rows={4} />
            </label>
            <button className="primary">{L("Save note", "संदेश सहेजें")}</button>
          </form>
        </Modal>
      )}
      {popup === "notifications" && (
        <Modal title="Notifications" onClose={close}>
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
        </Modal>
      )}
      {popup === "new" && (
        <Modal blocked={blocked} title="Add a task" onClose={close}>
          <form onSubmit={add}>
            <label>
              What needs doing?
              <input
                autoFocus
                required
                name="title"
                maxLength={80}
                pattern=".*\S.*"
                placeholder="e.g. Pick up Ma’s glasses"
              />
            </label>
            <label>
              Today’s time (IST)
              <input name="time" required type="time" defaultValue="16:00" />
            </label>
            <label>
              Responsible person
              <select name="owner" defaultValue={person}>
                <option value="">Unassigned</option>
                {helpers.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <button className="primary">Save task</button>
          </form>
        </Modal>
      )}
      {popup === "task" && chosen && (
        <Modal blocked={blocked} title={chosen.title} onClose={close}>
          <p>
            Today · {pretty(chosen.time)} IST · {chosen.owner || "Unassigned"}{" "}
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
          {helpers
            .filter((p) => p !== person)
            .map((p) => (
              <button
                key={p}
                className="member"
                onClick={() => act(chosen, "offer", p)}
              >
                <Face name={p} />
                Ask {p}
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
createRoot(document.getElementById("root")!).render(<App />);
