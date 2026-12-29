import { Cups, ChaiTurns } from "./ChaiTurns";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, RotateCcw, ChevronDown } from "lucide-react";
import { daily, deeper, indiaDay, topics } from "./memories";

type Props = {
  hi: boolean;
  parent: boolean;
  offline: boolean;
  choose: (text: string, question: string) => void;
};

export function StoryCard(props: Props) {
  const [day, setDay] = useState(() => indiaDay());
  useEffect(() => {
    if (location.hash === "#memories") {
      const card = document.getElementById("memories");
      card?.scrollIntoView({ block: "center" });
    }
    const refresh = () => setDay(indiaDay());
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return <Deck {...props} day={day} key={day} />;
}

function Deck({ hi, parent, offline, choose, day }: Props & { day: number }) {
  const [takingTurns, play] = useState(false);
  const [deep, setDeep] = useState(false);
  const [filter, setFilter] = useState(-1);
  const [step, turn] = useState(0);
  const [extra, skip] = useState(0);
  const [translate, toggle] = useState(false);
  const lang = hi || translate ? 1 : 0;
  const pool =
    filter === -1 ? daily : daily.filter((item) => item.group === filter);
  const start = filter === -1 ? day : Math.floor(day / topics.length);
  const index = (start + step) % pool.length;
  const item = pool[index];
  const topic = deep ? deeper : topics[item.group];
  const question = (
    deep ? deeper.cards[(day + extra) % deeper.cards.length] : item.question
  )[lang];
  const today = !deep && filter === -1 && step === 0;
  const next = () =>
    deep
      ? skip((extra + 1) % deeper.cards.length)
      : turn((step + 1) % pool.length);
  const begin = () => {
    const starter = deep ? "" : hi ? "मुझे याद है, " : "I remember ";
    const title = deep
      ? "Make time to talk"
      : "Share stories · " + topic.label[0];
    choose(parent ? starter : title, question);
  };
  if (takingTurns)
    return (
      <section
        id="memories"
        className={"conversation tone" + (deep ? 1 : item.group % 3)}
        aria-label={hi ? "बारी-बारी से" : "Take turns"}
      >
        <ChaiTurns
          question={question}
          group={deep ? 8 : item.group}
          hi={lang === 1}
          exit={() => play(false)}
        />
      </section>
    );
  return (
    <section
      id="memories"
      className={"conversation tone" + (deep ? 1 : item.group % 3)}
      aria-label={hi ? "यादों की बातें" : "Conversation starters"}
    >
      <div className="row spread">
        <span className="kicker">
          <BookOpen size={17} />
          {hi
            ? "यादों की बातें"
            : parent
              ? "Share a memory"
              : "For your next call"}
        </span>
        {!parent && (
          <button
            className="translateStory"
            aria-label={
              translate ? "Read question in English" : "Read question in Hindi"
            }
            onClick={() => toggle(!translate)}
          >
            {translate ? "English" : "हिन्दी"}
          </button>
        )}
      </div>
      <div className="memoryPicker">
        {deep ? (
          <strong>{hi ? "मन की बात" : "A deeper question"}</strong>
        ) : (
          <label>
            <span>
              {today ? (hi ? "आज · " : "Today · ") : ""}
              {topic.label[hi ? 1 : 0]}
            </span>
            <ChevronDown size={16} />
            <select
              aria-label={hi ? "विषय चुनें" : "Choose a topic"}
              value={filter}
              onChange={(e) => {
                setFilter(Number(e.target.value));
                turn(0);
              }}
            >
              <option value={-1}>
                {hi ? "आज का सवाल" : "Today’s question"}
              </option>
              {topics.map((t, i) => (
                <option key={i} value={i}>
                  {t.label[hi ? 1 : 0]}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          aria-label={hi ? "अगला सवाल" : "Another question"}
          onClick={next}
        >
          <RotateCcw size={16} />
          {hi ? "बदलें" : "Skip"}
        </button>
      </div>
      <p aria-live="polite" lang={lang ? "hi" : "en"}>
        {question}
      </p>
      {deep && (
        <div className="gentle">
          {hi
            ? "जवाब देना ज़रूरी नहीं है। मन हो तभी बात करें।"
            : parent
              ? "You can keep this one to yourself. There’s no need to answer."
              : "Ask first, “Is now a good time?” It’s okay to just listen."}
        </div>
      )}
      <div className="memoryActions">
        <button disabled={offline} onClick={begin}>
          {hi ? "जवाब लिखें" : parent ? "Tell this story" : "Plan a chat"}
          <ArrowRight size={17} />
        </button>
        <button onClick={() => setDeep(!deep)}>
          {deep
            ? hi
              ? "हल्की बातें"
              : "Back to memories"
            : hi
              ? "मन की बात"
              : "Go deeper"}
        </button>
      </div>
      <button className="takeTurns" onClick={() => play(true)}>
        <Cups />
        {hi ? "बारी-बारी से खेलें" : "Take turns over chai"}
        <ArrowRight size={16} />
      </button>
      {!today && !deep && (
        <button
          className="returnDaily"
          onClick={() => {
            setFilter(-1);
            turn(0);
          }}
        >
          {hi ? "आज का सवाल" : "Today’s question"}
        </button>
      )}
    </section>
  );
}
