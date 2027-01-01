import { useState, useRef, useEffect, type FormEvent } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Check,
  RefreshCw,
  Camera,
  Mic,
  Trash2,
  Plus,
} from "lucide-react";
import { Modal } from "../../components/ui/Modal";
import { type Task, pretty } from "../../family";
import type { Live } from "../../live";
import { Capture, Preview } from "./Media";
import {
  istDay,
  shift,
  dateText,
  isMedia,
  occurs,
  repeatName,
  demoList,
  type Card,
  type DemoShelf,
  type Kind,
  type Attachment,
} from "./model";
import "./days.css";

type Props = {
  initial: "days" | "album";
  live?: Live;
  demo: DemoShelf;
  tasks: Task[];
  person: string;
  hi: boolean;
  close: () => void;
};
export default function Days({
  initial,
  live,
  demo,
  tasks,
  person,
  hi,
  close,
}: Props) {
  const t = (en: string, hindi: string) => (hi ? hindi : en);
  const [date, pick] = useState(istDay());
  const [cards, put] = useState<Card[]>([]);
  const [draft, edit] = useState<Kind>();
  const [title, write] = useState("");
  const [time, at] = useState("17:00");
  const [when, setWhen] = useState(date);
  const [file, attach] = useState<Attachment>();
  const draftKey = useRef("");
  const [permission, allow] = useState(false);
  const [busy, wait] = useState(false);
  const [loaded, loadedFor] = useState("");
  const [notice, say] = useState("");
  const [opened, show] = useState<{ id: string; file: Attachment }>();
  const [failed, fail] = useState(false);
  const request = useRef(0);
  const marker = useRef<HTMLDivElement>(null);
  const album = initial === "album";
  const today = istDay();
  const available = loaded === date && !failed && !live?.down;
  function problem(e: unknown) {
    say(
      e instanceof Error && e.message === "full"
        ? t(
            "This shelf is full. Remove an older item first.",
            "जगह भर गई है। पहले कोई पुरानी चीज़ हटाएँ।",
          )
        : t(
            "Couldn’t confirm this change. Refresh before trying again.",
            "पुष्टि नहीं हुई। फिर कोशिश करने से पहले ताज़ा करें।",
          ),
    );
  }
  async function read(d: string, quiet = false) {
    const serial = ++request.current;
    if (!quiet) wait(true);
    try {
      const list: Card[] = live
        ? await live.days({ op: "list", date: d })
        : demoList(demo, d, person);
      if (serial !== request.current) return;
      put(list);
      loadedFor(d);
      fail(false);
      show((prev) => (list.some((x) => x.id === prev?.id) ? prev : undefined));
    } catch {
      if (serial === request.current) {
        fail(true);
        put([]);
        show(undefined);
      }
    } finally {
      if (serial === request.current) wait(false);
    }
  }
  useEffect(() => {
    void read(date);
    return () => {
      request.current++;
    };
  }, [date]);
  useEffect(() => {
    if (!live || draft || busy) return;
    const refresh = () => {
      if (!document.hidden) void read(date, true);
      else show(undefined);
    };
    const timer = setInterval(refresh, 20000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [live?.down, busy, date, draft]);
  function top() {
    requestAnimationFrame(() => {
      marker.current?.closest("dialog")?.scrollTo(0, 0);
      marker.current?.focus({ preventScroll: true });
    });
  }
  function start(kind?: Kind) {
    show(undefined);
    draftKey.current = kind ? crypto.randomUUID() : "";
    edit(kind);
    say("");
    write("");
    attach(undefined);
    allow(false);
    at("17:00");
    setWhen(album ? today : date < today ? today : date);
    top();
  }
  async function change(
    data: { op: "add" | "tick" | "delete"; id: string; done?: boolean },
    local: () => void,
    extra: object = {},
  ) {
    if (busy) return;
    request.current++;
    wait(true);
    say("");
    try {
      if (live) await live.days({ ...data, date, ...extra });
      else local();
      start();
      say(
        data.op === "add"
          ? live
            ? t("Shared with your household.", "परिवार के साथ साझा किया।")
            : t("Added to this demo tab.", "इस डेमो में जोड़ दिया।")
          : data.op === "delete"
            ? t("Removed.", "हटा दिया।")
            : t("Calendar updated.", "कैलेंडर बदल गया।"),
      );
      const next = data.op === "add" && !album ? when : date;
      if (next !== date) pick(next);
      else await read(date);
    } catch (e) {
      problem(e);
      wait(false);
      top();
    }
  }
  function save(e: FormEvent) {
    e.preventDefault();
    if (!draft || !title.trim() || !permission || (album && !file)) return;
    const id = draftKey.current;
    const info = {
      kind: draft,
      title: title.trim(),
      date: when,
      ...(album ? file : { time }),
    };
    void change(
      { op: "add", id },
      () => {
        if (
          demo.items.filter((i) => isMedia(i.kind) === album).length >=
          (album ? 20 : 64)
        )
          throw Error("full");
        demo.items.unshift({
          id,
          kind: draft,
          title: title.trim(),
          date: when,
          time: album ? undefined : time,
          by: person,
          remove: true,
          undo: false,
          file,
        });
      },
      { ...info, confirm: true },
    );
  }
  function remove(c: Card) {
    if (
      !confirm(
        album
          ? t(
              "Remove this memory for everyone? Saved copies may remain.",
              "सभी के लिए यह याद हटाएँ? पुरानी प्रतियाँ रह सकती हैं।",
            )
          : t(
              "Remove this plan, all repeats and their check marks?",
              "यह योजना, सभी दोहराव और निशान हटाएँ?",
            ),
      )
    )
      return;
    void change(
      { op: "delete", id: c.id },
      () => {
        demo.items = demo.items.filter((i) => i.id !== c.id);
        for (const key of Object.keys(demo.ticks))
          if (key.startsWith(c.id)) delete demo.ticks[key];
      },
      { confirm: true },
    );
  }
  async function reveal(c: Card) {
    if (opened?.id === c.id) {
      show(undefined);
      return;
    }
    const serial = ++request.current;
    wait(true);
    show(undefined);
    say("");
    try {
      const data = live
        ? await live.days({ op: "open", id: c.id })
        : demo.items.find((i) => i.id === c.id)?.file;
      if (!data) throw Error();
      if (serial === request.current) show({ id: c.id, file: data });
    } catch {
      if (serial === request.current)
        say(
          t(
            "This memory is unavailable. Refresh the album.",
            "यह याद नहीं खुली। ऐल्बम ताज़ा करें।",
          ),
        );
    } finally {
      if (serial === request.current) wait(false);
    }
  }
  const plans = cards.filter((c) => occurs(c, date));
  const photos = cards.filter((c) => isMedia(c.kind));
  const agenda = [
    ...plans.map((c) => ({
      id: c.id,
      title: c.title,
      time: c.time!,
      by: c.by,
      card: c,
      done: c.done,
    })),
    ...tasks
      .filter(
        (x) =>
          (x.scheduledAt ? istDay(Date.parse(x.scheduledAt)) : today) === date,
      )
      .map((x) => ({
        id: x.id,
        title: hi && x.hindi ? x.hindi : x.title,
        time: x.time,
        by: x.owner || t("Unassigned", "अभी किसी ने नहीं लिया"),
        card: undefined,
        done: x.done ? t("Done", "पूरा") : undefined,
      })),
  ].sort((a, b) => a.time.localeCompare(b.time));
  const label = album
    ? t("Memory album", "यादों का ऐल्बम")
    : t("Family calendar", "परिवार का कैलेंडर");
  const suggestions = [
    [
      t("Evening walk", "शाम की सैर"),
      "18:00",
      t(
        "Ask what pace and time feel comfortable. Pick a place to meet.",
        "साथ चलने का समय, रफ़्तार और मिलने की जगह पूछें।",
      ),
    ],
    [
      t("Sunday chai", "रविवार की चाय"),
      "16:30",
      t(
        "Choose a Sunday. Ask about the friend who always made everyone laugh.",
        "रविवार चुनें। उस दोस्त के बारे में पूछें जो सबको हँसाता था।",
      ),
    ],
    [
      t("Grocery list", "राशन की सूची"),
      "10:00",
      t(
        "Check the kitchen together before placing an order. Who will be home for delivery?",
        "ऑर्डर से पहले रसोई देख लें। सामान लेने घर पर कौन होगा?",
      ),
    ],
    [
      t("Station pickup", "स्टेशन से लाना"),
      "12:00",
      t(
        "Agree a gate, meeting point and backup caller. Keep ticket numbers private.",
        "गेट, मिलने की जगह और दूसरा फ़ोन करने वाला तय करें। टिकट नंबर न लिखें।",
      ),
    ],
  ];
  const tip = suggestions.find((s) => s[0] === title)?.[2];
  return (
    <Modal title={label} onClose={close}>
      <div className="daysPanel" ref={marker} tabIndex={-1}>
        <p className="daysMode">
          {live
            ? t("Shared with this home", "इस घर के साथ साझा")
            : t(
                "Demo only · Cleared on reload",
                "सिर्फ़ डेमो · पेज खोलने पर मिट जाएगा",
              )}
        </p>
        <div role="status">{busy ? t("One moment…", "एक पल…") : notice}</div>
        {((!draft && failed) || live?.down) && (
          <p role="alert">
            {t(
              "Reconnect and refresh to see the latest changes.",
              "इंटरनेट से जुड़कर ताज़ा करें।",
            )}
          </p>
        )}
        <fieldset disabled={busy}>
          {draft ? (
            <form onSubmit={save}>
              <div className="row spread">
                <b>
                  {album ? repeatName(draft, hi) : t("New plan", "नई योजना")}
                </b>
                <button type="button" className="link" onClick={() => start()}>
                  {t("Cancel", "रद्द करें")}
                </button>
              </div>
              {!album ? (
                <>
                  <div className="daysIdeas">
                    {suggestions.map(([name, hour], i) => (
                      <button
                        type="button"
                        key={name}
                        onClick={() => {
                          write(name);
                          at(hour);
                          edit(i === 0 ? "daily" : i === 3 ? "once" : "weekly");
                          if (i === 1)
                            setWhen(
                              shift(
                                when || today,
                                (7 - new Date(when || today).getUTCDay()) % 7,
                              ),
                            );
                        }}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                  {tip && <p className="daysHint">{tip}</p>}
                </>
              ) : (
                <>
                  <p className="daysHint">
                    {draft === "voice"
                      ? t(
                          "What did your best friend call you at school? Tell the story in your own voice.",
                          "स्कूल में सबसे करीबी दोस्त आपको क्या बुलाता था? अपनी आवाज़ में बताइए।",
                        )
                      : t(
                          "Pick a photo of a favourite place. What happened just before the picture?",
                          "किसी पसंदीदा जगह की तस्वीर चुनें। तस्वीर लेने से ठीक पहले क्या हुआ था?",
                        )}
                  </p>
                  {file ? (
                    <>
                      <Preview file={file} title={title} hi={hi} />
                      <button
                        type="button"
                        className="link"
                        onClick={() => {
                          attach(undefined);
                          allow(false);
                        }}
                      >
                        {t("Discard and try again", "हटाकर फिर कोशिश करें")}
                      </button>
                    </>
                  ) : (
                    <Capture
                      hi={hi}
                      kind={draft === "voice" ? "voice" : "photo"}
                      ready={(f) => {
                        attach(f);
                        allow(false);
                      }}
                    />
                  )}
                </>
              )}
              <label>
                {album
                  ? t(
                      "Caption or short transcript",
                      "तस्वीर या आवाज़ का छोटा विवरण",
                    )
                  : t("What’s planned?", "क्या करना है?")}
                <input
                  required
                  maxLength={110}
                  value={title}
                  onChange={(e) => write(e.target.value)}
                />
              </label>
              <label>
                {album
                  ? t("Memory date", "याद की तारीख़")
                  : t("Starts on", "शुरू होने की तारीख़")}
                <input
                  type="date"
                  min={album ? "1900-01-01" : today}
                  max={album ? today : "2199-12-31"}
                  required
                  value={when}
                  onChange={(e) => setWhen(e.target.value)}
                />
              </label>
              {!album && (
                <>
                  <label>
                    {t("Time in India", "भारत का समय")}
                    <input
                      type="time"
                      required
                      value={time}
                      onChange={(e) => at(e.target.value)}
                    />
                  </label>
                  <label>
                    {t("Repeat", "दोहराएँ")}
                    <select
                      value={draft}
                      onChange={(e) => edit(e.target.value as Kind)}
                    >
                      {(["once", "daily", "weekly"] as const).map((k) => (
                        <option value={k} key={k}>
                          {repeatName(k, hi)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p>
                    {t(
                      "A shared calendar entry. It won’t send a reminder.",
                      "यह कैलेंडर में दिखेगा। अलग से सूचना नहीं आएगी।",
                    )}
                  </p>
                </>
              )}
              <label className="daysConsent">
                <input
                  type="checkbox"
                  checked={permission}
                  onChange={(e) => allow(e.target.checked)}
                />
                {live
                  ? t(
                      "Everyone involved agrees to share this with current and future members of this home.",
                      "सभी संबंधित लोग इस घर के मौजूदा और आगे जुड़ने वाले सदस्यों के साथ इसे साझा करने को राज़ी हैं।",
                    )
                  : t(
                      "Use fictional details. Show this to every demo profile in this tab.",
                      "काल्पनिक जानकारी इस टैब की सभी डेमो प्रोफ़ाइल को दिखाएँ।",
                    )}
              </label>
              <button
                className="primary"
                disabled={
                  !!live?.down ||
                  !permission ||
                  !title.trim() ||
                  (album && !file)
                }
              >
                {live
                  ? t("Share with family", "परिवार से साझा करें")
                  : t("Add to demo", "डेमो में जोड़ें")}
              </button>
            </form>
          ) : (
            <>
              <div className="row spread">
                <b>
                  {album
                    ? t("From our home", "अपने घर से")
                    : t("India time", "भारत का समय")}
                </b>
                <button
                  className="link"
                  onClick={() => {
                    say("");
                    void read(date);
                  }}
                >
                  <RefreshCw size={16} />
                  {t("Refresh", "ताज़ा करें")}
                </button>
              </div>
              {available &&
                (album ? (
                  <>
                    <div className="daysIdeas">
                      <button onClick={() => start("photo")}>
                        <Camera size={17} />
                        {t("Add photo", "फ़ोटो जोड़ें")}
                      </button>
                      <button onClick={() => start("voice")}>
                        <Mic size={17} />
                        {t("Voice note", "आवाज़ भेजें")}
                      </button>
                    </div>
                    <p className="daysHint">
                      {live
                        ? t(
                            "Ask first. Members can save copies. Your media is removed when you leave.",
                            "पहले अनुमति लें। सदस्य कॉपी रख सकते हैं। घर छोड़ने पर आपकी तस्वीरें और आवाज़ हट जाएँगी।",
                          )
                        : t(
                            "Try a fictional keepsake. Nothing from this album leaves the demo.",
                            "कोई काल्पनिक याद जोड़ें। यह ऐल्बम सिर्फ़ डेमो में रहता है।",
                          )}{" "}
                      · {photos.length}/20
                    </p>
                    {!photos.length && (
                      <p>
                        {t(
                          "What does home sound like? Start with a familiar hello.",
                          "घर की आवाज़ कैसी है? एक अपने से नमस्ते से शुरू करें।",
                        )}
                      </p>
                    )}
                    {photos.map((c) => (
                      <article className="dayItem" key={c.id}>
                        <small>
                          {repeatName(c.kind, hi)} · {dateText(c.date, hi)} ·{" "}
                          {c.by}
                        </small>
                        <b dir="auto">{c.title}</b>
                        {opened?.id === c.id && (
                          <Preview
                            key={c.id}
                            file={opened.file}
                            title={c.title}
                            hi={hi}
                          />
                        )}
                        <div className="row spread">
                          <button
                            className="link"
                            onClick={() => void reveal(c)}
                          >
                            {opened?.id === c.id
                              ? t("Hide", "बंद करें")
                              : c.kind === "photo"
                                ? t("View photo", "फ़ोटो देखें")
                                : t("Listen", "सुनें")}
                          </button>
                          {c.remove && (
                            <button onClick={() => remove(c)}>
                              <Trash2 size={15} />
                              {t("Remove", "हटाएँ")}
                            </button>
                          )}
                        </div>
                      </article>
                    ))}
                  </>
                ) : (
                  <>
                    <div className="daysWeek">
                      <button
                        aria-label={t("Previous week", "पिछला हफ़्ता")}
                        onClick={() => pick(shift(date, -7))}
                        disabled={date < "1900-01-08"}
                      >
                        <ChevronLeft />
                      </button>
                      <label>
                        <span>{dateText(date, hi)}</span>
                        <input
                          type="date"
                          aria-label={t("Choose date", "तारीख़ चुनें")}
                          value={date}
                          min="1900-01-01"
                          max="2199-12-31"
                          onChange={(e) => {
                            if (e.target.value && e.target.validity.valid)
                              pick(e.target.value);
                          }}
                        />
                        <CalendarDays size={17} />
                      </label>
                      <button
                        aria-label={t("Next week", "अगला हफ़्ता")}
                        onClick={() => pick(shift(date, 7))}
                        disabled={date > "2199-12-24"}
                      >
                        <ChevronRight />
                      </button>
                    </div>
                    <div className="daysStrip">
                      {Array.from({ length: 7 }, (_, i) => {
                        const d = shift(
                          date,
                          i - ((new Date(date).getUTCDay() + 6) % 7),
                        );
                        const dt = new Date(d);
                        return (
                          <button
                            key={d}
                            disabled={d < "1900-01-01" || d > "2199-12-31"}
                            aria-label={dateText(d, hi)}
                            aria-pressed={d === date}
                            onClick={() => pick(d)}
                          >
                            <small>
                              {dt.toLocaleDateString(hi ? "hi-IN" : "en-GB", {
                                weekday: "narrow",
                                timeZone: "UTC",
                              })}
                            </small>
                            {dt.getUTCDate()}
                            <i
                              className={
                                cards.some((c) => occurs(c, d)) ? "marked" : ""
                              }
                            />
                          </button>
                        );
                      })}
                    </div>
                    <div className="row spread">
                      <button className="link" onClick={() => pick(today)}>
                        {t("Today", "आज")}
                      </button>
                      <button className="primary" onClick={() => start("once")}>
                        <Plus size={16} />
                        {t("Add a plan", "योजना जोड़ें")}
                      </button>
                    </div>
                    {!agenda.length && (
                      <p className="daysHint">
                        {t(
                          "A quiet day. Plan a walk together or keep it free.",
                          "आज कोई योजना नहीं। साथ टहलें या दिन खाली रखें।",
                        )}
                      </p>
                    )}
                    {agenda.map(({ title, id, card, done, time, by }) => (
                      <article className="dayItem" key={id}>
                        <small>
                          {pretty(time, hi)} ·{" "}
                          {card
                            ? repeatName(card.kind, hi)
                            : t("Plan", "योजना")}{" "}
                          · {by}
                        </small>
                        <b dir="auto">{title}</b>
                        {done && (
                          <span>
                            <Check size={15} />{" "}
                            {card ? t("Done by ", "पूरा किया · ") : ""}
                            {done}
                          </span>
                        )}
                        {card && (
                          <div className="row spread">
                            {date === today && (!done || card.undo) && (
                              <button
                                className="link"
                                onClick={() =>
                                  void change(
                                    { op: "tick", id, done: !done },
                                    () => {
                                      if (done) delete demo.ticks[id + date];
                                      else demo.ticks[id + date] = person;
                                    },
                                  )
                                }
                              >
                                {done
                                  ? t("Undo", "वापस लें")
                                  : t("Mark done", "पूरा हुआ")}
                              </button>
                            )}
                            {card.remove && (
                              <button onClick={() => remove(card)}>
                                <Trash2 size={15} />
                                {card.kind === "once"
                                  ? t("Remove", "हटाएँ")
                                  : t("Remove series", "पूरी दिनचर्या हटाएँ")}
                              </button>
                            )}
                          </div>
                        )}
                      </article>
                    ))}
                  </>
                ))}
            </>
          )}
        </fieldset>
      </div>
    </Modal>
  );
}
