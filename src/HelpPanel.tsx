import { useState } from "react";
import {
  Smartphone,
  Car,
  ReceiptText,
  ShoppingBasket,
  Footprints,
  Coffee,
  Check,
  ChevronRight,
  HandHeart,
} from "lucide-react";
import { type Task, clock, pretty } from "./family";
import { topics, type Need } from "./help";
import "./help.css";
type L = (en: string, hi: string) => string;
const art = [Smartphone, Car, ReceiptText, ShoppingBasket, Footprints, Coffee];

export function Ask({
  L,
  hi,
  send,
  needs,
  shared,
}: {
  L: L;
  hi: boolean;
  send: (s: string) => void;
  needs: Need[];
  shared: boolean;
}) {
  const [choice, pick] = useState(-1);
  const topic = topics[choice];
  return (
    <div className="ask">
      <p>
        {L(
          "What would make today a little easier?",
          "आज किस काम में थोड़ी मदद चाहिए?",
        )}
      </p>
      <div className="whatHelp">
        {topics.map((t, i) => {
          const Icon = art[i];
          const asked = needs.some((n) => n.topic === t);
          return (
            <button
              key={t.name}
              disabled={asked}
              aria-pressed={choice === i}
              onClick={() => pick(i)}
            >
              <Icon size={23} />
              <span>
                {L(t.name, t.hi)}
                {asked && <small>{L("Asked today", "आज पूछ लिया है")}</small>}
              </span>
            </button>
          );
        })}
      </div>
      {topic && (
        <div className="askPreview" aria-live="polite">
          <b>{L("Your message", "आपका संदेश")}</b>
          <blockquote>{L(topic.request, topic.hindi)}</blockquote>
        </div>
      )}
      <p className="helpFine">
        {shared
          ? L(
              "Your household can read this note in Letters. For everyday help only. Replies depend on someone opening Aangan.",
              "यह चिट्ठी घर के सभी सदस्य पढ़ सकेंगे। जवाब आँगन खोलने पर ही मिलेगा। ज़रूरी मदद के लिए सीधे फ़ोन करें।",
            )
          : L(
              "This stays in the demo. Switch to a family member to answer it.",
              "यह डेमो है। जवाब देने के लिए किसी और सदस्य की प्रोफ़ाइल चुनें।",
            )}
      </p>
      <button
        className="primary"
        disabled={!topic || needs.some((n) => n.topic === topic)}
        onClick={() => send(hi ? topic.hindi : topic.request)}
      >
        {L("Ask my family", "घरवालों से पूछें")}
      </button>
    </div>
  );
}

export function HelpBoard({
  items,
  parent,
  L,
  hi,
  open,
  offline,
  person,
  name,
  show,
}: {
  items: Need[];
  parent: boolean;
  L: L;
  hi: boolean;
  open: (id: string) => void;
  offline: boolean;
  person: string;
  name: (n: string) => string;
  show: (t: Task) => void;
}) {
  if (!items.length) return null;
  return (
    <div
      className="helpBoard"
      aria-label={L("Today’s requests", "आज की मदद")}
      role="region"
    >
      {items.map(({ letter, topic, plans }) => (
        <article key={letter.id}>
          <div className="helpWho">
            <HandHeart size={19} />
            {parent
              ? L("You asked", "आपने पूछा")
              : letter.author + " asked"} ·{" "}
            {new Date(letter.at).toLocaleTimeString(hi ? "hi-IN" : "en-IN", {
              hour: "numeric",
              minute: "2-digit",
              timeZone: "Asia/Kolkata",
            })}{" "}
            IST
          </div>
          <h3>{L(topic.name, topic.hi)}</h3>
          {!parent && !plans.length && <p dir="auto">{letter.body}</p>}
          <div aria-live="polite">
            {plans.length > 1 && (
              <p>
                {L(
                  "Two people replied. Check with each other first.",
                  "एक से ज़्यादा जवाब आए हैं। पहले आपस में बात कर लें।",
                )}
              </p>
            )}
            {plans.map((t) => (
              <div className="helpAnswer" key={t.id}>
                <span>
                  {t.done ? <Check size={18} /> : null}
                  {t.owner
                    ? name(t.owner)
                    : L("Still open", "अभी तय नहीं")} ·{" "}
                  {t.done ? L("Done", "हो गया") : pretty(t.time) + " IST"}
                </span>
                {!parent && (
                  <button onClick={() => show(t)}>
                    {t.owner === person && !t.done ? "My task" : "View task"}
                    <ChevronRight size={16} />
                  </button>
                )}
              </div>
            ))}
            {!plans.length &&
              (parent ? (
                <div className="helpWaiting">
                  {L(
                    "Waiting for a reply. Check the plan again later.",
                    "अभी जवाब नहीं आया है। थोड़ी देर बाद फिर देखें।",
                  )}
                </div>
              ) : (
                <button
                  className="primary"
                  disabled={offline}
                  onClick={() => open(letter.id)}
                >
                  I can help <ChevronRight size={17} />
                </button>
              ))}
          </div>
        </article>
      ))}
    </div>
  );
}

export function CommitHelp({
  item,
  person,
  tasks,
  accept,
}: {
  item: Need | undefined;
  person: string;
  tasks: Task[];
  accept: (time: string) => void;
}) {
  const [choice, setChoice] = useState<string>();
  const time = choice ?? clock();
  if (!item || item.plans.length)
    return (
      <p role="status">
        {item
          ? "Someone has already made a plan. Close this to see who."
          : "This request is no longer on today’s list."}
      </p>
    );
  const clash = tasks.some(
    (t) =>
      !t.done &&
      t.time === time &&
      (t.owner === person || t.offer?.to === person),
  );
  return (
    <form
      className="ask"
      onSubmit={(e) => {
        e.preventDefault();
        if (choice === undefined) accept(clock());
        else if (time >= clock()) accept(time);
        else setChoice("");
      }}
    >
      <div className="askPreview">
        <b>
          {item.letter.author} · {item.topic.name}
        </b>
        <blockquote dir="auto">{item.letter.body}</blockquote>
      </div>
      <p>{item.topic.tip}</p>
      <label>
        When can you help today? (IST)
        <input
          type="time"
          required
          value={time}
          onChange={(e) => setChoice(e.target.value)}
        />
      </label>
      <button
        type="button"
        className="link"
        onClick={() => setChoice(undefined)}
      >
        I’m free now
      </button>
      {clash && (
        <p className="caution">
          You already have a commitment or handoff at this time.
        </p>
      )}
      <p className="helpFine">
        Your household will see your name and the time in the plan. Please
        contact {item.letter.author} yourself.
      </p>
      {(!time || time < clock()) && (
        <p role="alert">Choose the current time or a later time today.</p>
      )}
      <button disabled={!time || time < clock()} className="primary">
        Confirm my time
      </button>
    </form>
  );
}
