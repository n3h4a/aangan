import { readDraft, writeDraft, clearDraft, lifetime } from "./draft";
import {
  useRef,
  useState,
  useEffect,
  useLayoutEffect,
  type FormEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChefHat,
  Feather,
  Printer,
  RefreshCw,
  PenLine,
  Trash2,
  Search,
} from "lucide-react";
import { Modal } from "../../components/ui/Modal";
import type { Live } from "../../live";
import {
  type Lang,
  type PageEntry,
  type IndexEntry,
  type Kind,
  type Label,
  language,
  languages,
  words,
  questions,
  examples,
} from "./content";
import "./book.css";

type Props = {
  live?: Live;
  demo: PageEntry[];
  hi: boolean;
  preference: { current: Lang | null };
  person: string;
  close: () => void;
};
type Copy = (key: Label) => string;
const lines = (s: string) =>
  s
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);

function Sprig() {
  return (
    <svg
      className="inkSprig"
      width="100"
      height="106"
      viewBox="0 0 100 106"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12 97Q59 85 64 25M43 77Q37 56 22 51M55 60Q72 55 82 43M30 89Q60 92 79 73"
        stroke="#375e49"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <g fill="#42715a">
        <path d="M44 78Q19 73 14 46Q40 49 44 78M58 58Q68 33 90 39Q83 58 58 58M48 88Q61 67 87 70Q74 94 48 88M30 90Q10 90 4 71Q26 72 30 90M61 47Q40 44 39 22Q58 24 61 47" />
      </g>
      <g transform="translate(66 22)" fill="#bf5335">
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <ellipse
            key={a}
            cx={0}
            cy={-10}
            rx={5.7}
            ry={9.5}
            transform={"rotate(" + a + ")"}
          />
        ))}
        <circle r="6" fill="#efbf55" />
      </g>
      <g fill="#ca6a39">
        <circle cx="21" cy="32" r="3" />
        <circle cx="90" cy="60" r="3" />
        <circle cx="74" cy="94" r="3" />
      </g>
    </svg>
  );
}
function Reading({
  entry,
  t,
  keepsake = false,
  forWhom = "",
}: {
  entry: PageEntry;
  t: Copy;
  keepsake?: boolean;
  forWhom?: string;
}) {
  const [checked, mark] = useState<number[]>([]);
  const parts = lines(entry.ingredients);
  const steps = lines(entry.body);
  const recipe = entry.kind === "recipe";
  function group(items: string[], offset: number) {
    return items.map((item, index) => {
      const id = index + offset;
      return keepsake ? (
        <p className="bookLine" key={id}>
          {offset ? index + 1 + ". " : "• "}
          {item}
        </p>
      ) : (
        <label key={id} className="bookCheck">
          <input
            type="checkbox"
            checked={checked.includes(id)}
            onChange={() =>
              mark(
                checked.includes(id)
                  ? checked.filter((x) => x !== id)
                  : [...checked, id],
              )
            }
          />
          <span dir="auto">
            {offset ? index + 1 + ". " : ""}
            {item}
          </span>
        </label>
      );
    });
  }
  return (
    <article className={"bookSheet" + (keepsake ? " souvenir" : "")}>
      <div className="bookSignature">
        <span>Aangan</span>
        <Sprig />
      </div>
      {forWhom.trim() && (
        <p dir="auto" className="bookDedication">
          {forWhom}
        </p>
      )}
      <h3 lang={entry.language} dir="auto">
        {entry.title}
      </h3>
      <div className="bookAuthor">
        {entry.by}
        {entry.sample ? " · " + t("sample") : ""}
      </div>
      {recipe ? (
        <>
          {!keepsake && (
            <div className="cookMeter">
              <span>
                {t("cook")} · {checked.length} / {steps.length + parts.length}
              </span>
              <button
                type="button"
                className="link"
                disabled={!checked.length}
                onClick={() => mark([])}
              >
                {t("reset")}
              </button>
              <small>{t("local")}</small>
            </div>
          )}
          <h4>{t("ready")}</h4>
          <div lang={entry.language}>{group(parts, 0)}</div>
          <h4>{t("cook")}</h4>
          <div lang={entry.language}>{group(steps, parts.length)}</div>
        </>
      ) : (
        <p className="longStory" lang={entry.language} dir="auto">
          {entry.body}
        </p>
      )}
      {entry.aside && (
        <p className="bookAside" lang={entry.language} dir="auto">
          {entry.aside}
        </p>
      )}
    </article>
  );
}

export default function FamilyBook({
  live,
  hi,
  person,
  demo,
  close,
  preference,
}: Props) {
  const [lang, setLang] = useState<Lang>(
    () => preference.current ?? language(hi),
  );
  const index = Object.keys(languages).indexOf(lang);
  const t: Copy = (k) => words[k][index];
  const [entries, put] = useState<IndexEntry[]>([]);
  const [view, setView] = useState<"list" | "read" | "write" | "print">("list");
  const [entry, choose] = useState<PageEntry>();
  const [dirty, modified] = useState(false);
  const shelf = live ? "live" : (`demo.${person}` as const);
  const scope = live?.home?.draftScope ?? person;
  const [copy, setCopy] = useState(() => readDraft(shelf, scope));
  const [auto, setAuto] = useState(true);
  const saved = copy?.saved;
  useEffect(() => {
    if (!saved) return;
    const expire = () => {
      if (Date.now() - saved >= lifetime) {
        clearDraft(shelf);
        setCopy(undefined);
      }
    };
    const timer = window.setTimeout(
      expire,
      Math.max(0, saved + lifetime - Date.now()) + 1,
    );
    document.addEventListener("visibilitychange", expire);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", expire);
    };
  }, [saved, shelf]);
  useEffect(() => {
    if (!dirty || saved) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, saved]);
  function forget() {
    clearDraft(shelf);
    setCopy(undefined);
  }
  function backup(page: PageEntry) {
    const at = writeDraft(shelf, scope, page);
    setCopy(at ? { page, saved: at, scope } : undefined);
  }
  function resume() {
    const draft = readDraft(shelf, scope);
    if (!draft) {
      setCopy(undefined);
      say("unsafe");
      return;
    }
    setAuto(true);
    go("write", { ...draft.page, by: person });
    modified(true);
  }
  const timeLabel = saved
    ? new Date(saved).toLocaleTimeString(lang + "-IN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : "";
  const [permission, allow] = useState(false);
  const [query, search] = useState("");
  const [filter, setFilter] = useState<Kind | "all">("all");
  const [prompt, changePrompt] = useState(
    () => Math.floor((Date.now() + 19800000) / 86400000) % questions.length,
  );
  const [forWhom, dedicate] = useState("");
  const [busy, wait] = useState(false);
  const [issue, say] = useState<Label>();
  const panel = useRef<HTMLDivElement>(null);
  const seq = useRef(0);
  const samples = examples(lang, index);
  const page = entry?.sample ? samples.find((s) => s.id === entry.id) : entry;
  const blocked = busy || !!live?.down;
  useLayoutEffect(() => {
    panel.current?.closest("dialog")?.scrollTo(0, 0);
    panel.current?.focus({ preventScroll: true });
  }, [view, issue]);
  function go(next: typeof view, value?: PageEntry) {
    setView(next);
    choose(value);
    allow(false);
    dedicate("");
    modified(false);
    say(undefined);
  }
  function exit() {
    if (busy || (dirty && !confirm(t("discard")))) return;
    if (dirty) forget();
    close();
  }
  async function run(job: () => Promise<() => void>) {
    const ticket = ++seq.current;
    wait(true);
    say(undefined);
    try {
      const done = await job();
      if (ticket === seq.current) done();
    } catch (error) {
      if (ticket === seq.current) {
        const code = error instanceof Error ? error.message : "";
        say(code === "changed" ? "changed" : code === "full" ? "full" : "fail");
      }
    } finally {
      if (ticket === seq.current) wait(false);
    }
  }
  function refresh() {
    void run(async () => {
      const result: IndexEntry[] = live
        ? await live.book({ op: "list" })
        : demo.map((x) => ({ ...x, own: x.by === person }));
      return () => put(result);
    });
  }
  useEffect(() => {
    refresh();
    return () => {
      seq.current++;
    };
  }, []);
  function back() {
    if (dirty && !confirm(t("discard"))) return;
    if (dirty) forget();
    go("list");
    refresh();
  }
  function open(item: IndexEntry) {
    void run(async () => {
      const value: PageEntry = live
        ? await live.book({ op: "open", id: item.id })
        : [...demo, ...samples].find((x) => x.id === item.id)!;
      return () => go("read", { ...value, own: item.own });
    });
  }
  // Recheck active membership and page revision while reading. Do not reload a draft over the writer's words.
  useEffect(() => {
    if (!live || !entry || view === "write" || busy) return;
    const id = entry.id,
      version = entry.version;
    let active = true;
    async function check() {
      if (document.hidden || !live) return;
      try {
        const page: PageEntry = await live.book({ op: "open", id });
        if (active && page.version !== version) {
          go("list");
          put([]);
          say("changed");
        }
      } catch {
        if (active) {
          go("list");
          put([]);
          say("fail");
        }
      }
    }
    const timer = setInterval(check, 25000);
    document.addEventListener("visibilitychange", check);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [view, entry?.id, entry?.version, busy, live?.down]);
  function create(kind: Kind) {
    go("write", {
      id: crypto.randomUUID(),
      version: 0,
      by: person,
      own: true,
      kind,
      language: lang,
      title: "",
      body: "",
      aside: "",
      ingredients: "",
      at: "",
    });
  }
  function patch(values: Partial<PageEntry>) {
    if (!page) return;
    modified(true);
    allow(false);
    const next = { ...page, ...values };
    choose(next);
    if (auto) backup(next);
  }
  function save(e: FormEvent) {
    e.preventDefault();
    if (!page || !permission || blocked) return;
    const { id, kind, title, language, version, body, aside, ingredients } =
      page;
    const payload = {
      id,
      kind,
      language,
      version,
      title: title.trim(),
      body: body.trim(),
      ingredients: ingredients.trim(),
      aside: aside.trim(),
    };
    if (
      !payload.title ||
      !payload.body ||
      (kind === "recipe" && !payload.ingredients)
    )
      return;
    void run(async () => {
      if (live) await live.book({ op: "save", ...payload, confirm: true });
      else if (!version && demo.length >= 100) throw Error("full");
      const result = {
        ...page,
        ...payload,
        version: version + 1,
        at: new Date().toISOString(),
      };
      return () => {
        if (!live) {
          const i = demo.findIndex((x) => x.id === id);
          if (i >= 0) demo.splice(i, 1);
          demo.unshift(result);
        }
        forget();
        search("");
        setFilter("all");
        go("read", result);
      };
    });
  }
  function remove() {
    if (!page?.own || !confirm(t("confirm"))) return;
    void run(async () => {
      if (live)
        await live.book({
          op: "delete",
          id: page.id,
          version: page.version,
          confirm: true,
        });
      return () => {
        if (!live) {
          const i = demo.findIndex((x) => x.id === page.id);
          if (i >= 0) demo.splice(i, 1);
        }
        if (copy?.page.id === page.id) forget();
        go("list");
        put([]);
        refresh();
      };
    });
  }
  const list = [...entries, ...(live ? [] : samples)].filter(
    (x) =>
      (filter === "all" || x.kind === filter) &&
      [x.title, x.by].some((s) =>
        s.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
      ),
  );
  const promptCard = (
    <div className="questionLeaf">
      <div>
        <small>{t("short")}</small>
        <p>{questions[prompt][index]}</p>
        <button
          type="button"
          className="link"
          onClick={() => changePrompt((prompt + 1) % questions.length)}
        >
          <RefreshCw size={15} />
          {t("next")}
        </button>
      </div>
      <Sprig />
    </div>
  );
  const consent = (label: Label) => (
    <label className="bookCheck">
      <input
        type="checkbox"
        required
        checked={permission}
        onChange={(e) => allow(e.target.checked)}
      />
      <span>{t(label)}</span>
    </label>
  );
  return (
    <Modal onClose={exit} title={t("name")} lang={lang} closeLabel={t("close")}>
      <div className="bookPanel" tabIndex={-1} ref={panel}>
        <div className="bookLanguage">
          <select
            aria-label={t("language")}
            value={lang}
            onChange={(e) => {
              preference.current = e.target.value as Lang;
              setLang(preference.current);
              allow(false);
            }}
          >
            {Object.entries(languages).map(([code, label]) => (
              <option key={code} lang={code} value={code}>
                {label}
              </option>
            ))}
          </select>
          <small>{!live ? t("demo") : t("original")}</small>
        </div>
        {busy && <p role="status">{t("busy")}</p>}
        {(issue || live?.down) && (
          <p className="bookError" role="alert">
            {t(issue ?? "fail")}
          </p>
        )}
        <fieldset disabled={busy}>
          {view === "list" && (
            <>
              {copy && (
                <div className="draftCard">
                  <strong>
                    {t("draftTime")} · {timeLabel}
                  </strong>
                  <small>{t("clearHint")}</small>
                  <small>{t("tabHint")}</small>
                  <div className="bookActions">
                    <button type="button" className="primary" onClick={resume}>
                      {t("resume")}
                    </button>
                    <button
                      type="button"
                      className="bookRemove"
                      onClick={() => {
                        if (confirm(t("discard"))) forget();
                      }}
                    >
                      {t("forget")}
                    </button>
                  </div>
                </div>
              )}
              <div className="bookCover">
                {promptCard}
                <div className="bookPair">
                  <button
                    className="primary"
                    disabled={blocked || !!copy}
                    onClick={() => create("story")}
                  >
                    <Feather size={19} />
                    {t("newStory")}
                  </button>
                  <button
                    className="outline"
                    disabled={blocked || !!copy}
                    onClick={() => create("recipe")}
                  >
                    <ChefHat size={20} />
                    {t("newRecipe")}
                  </button>
                </div>
              </div>
              <h3 className="bookSubtitle">{t("subtitle")}</h3>
              <div className="bookSearch">
                <Search size={17} />
                <input
                  aria-label={t("search")}
                  type="search"
                  placeholder={t("search")}
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                {live && (
                  <button aria-label={t("refresh")} onClick={refresh}>
                    <RefreshCw size={18} />
                  </button>
                )}
              </div>
              <div className="bookFilter">
                {(["all", "story", "recipe"] as const).map((k) => (
                  <button
                    key={k}
                    aria-pressed={filter === k}
                    onClick={() => setFilter(k)}
                  >
                    {t(k)}
                  </button>
                ))}
              </div>
              {!busy && !issue && !list.length && (
                <p>{t(query || filter !== "all" ? "none" : "empty")}</p>
              )}
              {list.map((item) => (
                <button
                  className="bookRow"
                  key={item.id}
                  disabled={blocked}
                  onClick={() => open(item)}
                >
                  {item.kind === "story" ? (
                    <BookOpen size={21} />
                  ) : (
                    <ChefHat size={21} />
                  )}
                  <span>
                    <b dir="auto" lang={item.language}>
                      {item.title}
                    </b>
                    <small>
                      {item.by} · {t(item.kind)} ·{" "}
                      {item.sample
                        ? t("sample")
                        : new Date(item.at).toLocaleDateString(lang + "-IN", {
                            timeZone: "Asia/Kolkata",
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                    </small>
                  </span>
                  <ArrowRight size={16} />
                </button>
              ))}
            </>
          )}
          {view === "write" && page && (
            <form onSubmit={save}>
              <div className="row spread">
                <button type="button" className="link" onClick={back}>
                  <ArrowLeft size={16} />
                  {t("cancel")}
                </button>
                <b>{t(page.kind)}</b>
              </div>
              <div className="draftCard">
                {auto && <small>{t("tabHint")}</small>}
                {saved ? (
                  <strong>
                    {t("draftTime")} · {timeLabel}
                  </strong>
                ) : (
                  (!auto || dirty) && <small role="alert">{t("unsafe")}</small>
                )}
                <div className="bookActions">
                  {copy && (
                    <button
                      type="button"
                      className="link"
                      onClick={() => go("list")}
                    >
                      {t("later")}
                    </button>
                  )}
                  <button
                    type="button"
                    className="link"
                    onClick={() => {
                      if (auto) forget();
                      else if (dirty) backup(page);
                      setAuto(!auto);
                    }}
                  >
                    {t(auto ? "pause" : "enable")}
                  </button>
                </div>
              </div>
              {page.kind === "story" && promptCard}
              <label>
                {t("title")}
                <input
                  dir="auto"
                  required
                  maxLength={90}
                  value={page.title}
                  onChange={(e) => patch({ title: e.target.value })}
                />
              </label>
              <label>
                {t("written")}
                <select
                  value={page.language}
                  onChange={(e) => patch({ language: e.target.value as Lang })}
                >
                  {Object.entries(languages).map(([k, s]) => (
                    <option key={k} value={k}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              {page.kind === "recipe" && (
                <label>
                  {t("ingredients")}
                  <textarea
                    dir="auto"
                    required
                    rows={4}
                    maxLength={1200}
                    value={page.ingredients}
                    onChange={(e) => patch({ ingredients: e.target.value })}
                  />
                </label>
              )}
              <label>
                {t(page.kind === "story" ? "body" : "steps")}
                <textarea
                  dir="auto"
                  rows={7}
                  required
                  maxLength={4000}
                  value={page.body}
                  onChange={(e) => patch({ body: e.target.value })}
                />
              </label>
              <small>{page.body.length} / 4000</small>
              <label>
                {t("note")}
                <textarea
                  dir="auto"
                  rows={2}
                  maxLength={260}
                  value={page.aside}
                  onChange={(e) => patch({ aside: e.target.value })}
                />
              </label>
              {consent(live ? "agree" : "try")}
              <button
                className="primary"
                disabled={
                  blocked ||
                  !permission ||
                  !page.title.trim() ||
                  !page.body.trim() ||
                  (page.kind === "recipe" && !page.ingredients.trim())
                }
              >
                {t(live ? "share" : "add")}
              </button>
            </form>
          )}
          {view === "read" && page && (
            <>
              <button className="link" onClick={back}>
                <ArrowLeft size={16} />
                {t("back")}
              </button>
              <Reading entry={page} t={t} />
              <div className="bookActions">
                <button
                  className="primary"
                  disabled={blocked}
                  onClick={() => go("print", page)}
                >
                  <Printer size={17} />
                  {t("keep")}
                </button>
                {page.own && (
                  <>
                    <button
                      className="link"
                      disabled={blocked || !!copy}
                      onClick={() => go("write", page)}
                    >
                      <PenLine size={16} />
                      {t("edit")}
                    </button>
                    <button
                      className="bookRemove"
                      disabled={blocked}
                      onClick={remove}
                    >
                      <Trash2 size={16} />
                      {t("remove")}
                    </button>
                  </>
                )}
              </div>
            </>
          )}
          {view === "print" && page && (
            <>
              <button className="link" onClick={() => go("read", page)}>
                <ArrowLeft size={16} />
                {t("cancel")}
              </button>
              <label>
                {t("for")}
                <input
                  value={forWhom}
                  maxLength={100}
                  onChange={(e) => {
                    dedicate(e.target.value);
                    allow(false);
                  }}
                />
              </label>
              <Reading entry={page} t={t} keepsake forWhom={forWhom} />
              {consent("private")}
              <button
                className="primary"
                disabled={blocked || !permission}
                onClick={() => {
                  if (permission) window.print();
                }}
              >
                <Printer size={16} />
                {t("print")}
              </button>
              {permission &&
                !blocked &&
                createPortal(
                  <div className="bookPrint" lang={lang}>
                    <Reading entry={page} t={t} keepsake forWhom={forWhom} />
                  </div>,
                  document.body,
                )}
            </>
          )}
        </fieldset>
      </div>
    </Modal>
  );
}
