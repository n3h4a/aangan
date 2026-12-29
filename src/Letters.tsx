import { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Heart,
  CalendarDays,
  Search,
  ChevronRight,
  Volume2,
  Square,
  Type,
  PenLine,
  Copy,
  Share2,
} from "lucide-react";
import type { Letter } from "./family";
import "./letters.css";

type Language = (english: string, hindi: string) => string;

function Post({ stamp = false }: { stamp?: boolean }) {
  return (
    <svg
      className={stamp ? "seal" : "mailArt"}
      aria-hidden="true"
      viewBox={stamp ? "55 0 65 72" : "0 0 120 95"}
    >
      {!stamp && (
        <g transform="rotate(-9 55 55)">
          <rect x="9" y="20" width="91" height="63" rx="4" fill="#b35132" />
          <rect
            x="13"
            y="14"
            width="92"
            height="63"
            rx="4"
            fill="#fff4da"
            stroke="#cb995f"
          />
          <path
            d="M24 28h33m-33 7h23m-23 7h30"
            stroke="#b8905d"
            strokeWidth="2"
          />
          <path d="M10 33l44 26 48-26v47H10" fill="#f0a95f" />
          <path d="M10 80l39-29q6-5 13 0l40 29" fill="#ffc379" />
          <circle cx="55" cy="54" r="10" fill="#b33e2d" />
          <path
            d="M55 60Q44 53 51 50Q54 49 55 52Q58 47 61 52Q62 55 55 60"
            fill="#ffe9b7"
          />
        </g>
      )}
      <g transform="rotate(10 85 33)">
        <rect
          x="64"
          y="7"
          width="45"
          height="54"
          fill="#fffcef"
          stroke="#fffcef"
          strokeWidth="5"
          strokeDasharray="4 3"
        />
        <path fill="#27584e" d="M66 9h41v50H66z" />
        <circle cx="86" cy="28" r="13" fill="#ffc679" />
        <path d="M66 39q9-13 22-6t19-2v27H66" fill="#da6942" />
        <path d="M66 44q12 2 23-4t18-3v22H66" fill="#813b32" />
        <path
          d="M68 52q14-10 39-6m-38 9q19-9 38-6M80 22l3 2 4-2"
          stroke="#ffd195"
          fill="none"
          strokeWidth="1.5"
        />
      </g>
    </svg>
  );
}
export function LetterDoor({
  count,
  L,
  open,
}: {
  count: number;
  L: Language;
  open: () => void;
}) {
  return (
    <button
      className="letterDoor"
      onClick={open}
      aria-label={L("Letters from home", "घर की चिट्ठियाँ")}
    >
      <Post />
      <span>
        <b>{L("Letters from home", "घर की चिट्ठियाँ")}</b>
        <small>
          {count === 0
            ? L("Your family’s notes will gather here", "घर के संदेश यहाँ मिलेंगे")
            : L(
                count === 1
                  ? "One note to read again"
                  : count + " notes to read again",
                count + " संदेश फिर से पढ़ें",
              )}
        </small>
      </span>
      <ChevronRight size={21} />
    </button>
  );
}

function Listen({ text, L }: { text: string; L: Language }) {
  const [voices, list] = useState<SpeechSynthesisVoice[]>([]);
  const [playing, play] = useState(false);
  const [failed, fail] = useState(false);
  const active = useRef<SpeechSynthesisUtterance | null>(null);
  const engine = window.speechSynthesis;
  useEffect(() => {
    if (!engine) return;
    const load = () => list(engine.getVoices().filter((v) => v.localService));
    load();
    engine.addEventListener("voiceschanged", load);
    return () => {
      engine.removeEventListener("voiceschanged", load);
      if (active.current) {
        active.current = null;
        engine.cancel();
      }
    };
  }, [engine, text]);
  const code = /[\u0900-\u097f]/.test(text) ? "hi" : "en";
  const voice =
    voices.find((v) => v.lang === code + "-IN") ??
    voices.find((v) => v.lang.split(/[-_]/)[0] === code);
  if (!voice || !window.SpeechSynthesisUtterance) return null;
  function speak() {
    if (playing) {
      active.current = null;
      engine.cancel();
      play(false);
      return;
    }
    const phrase = new SpeechSynthesisUtterance(text);
    phrase.voice = voice!;
    phrase.lang = voice!.lang;
    phrase.rate = 0.9;
    active.current = phrase;
    const finish = () => {
      if (active.current === phrase) {
        active.current = null;
        play(false);
      }
    };
    phrase.onend = finish;
    phrase.onerror = () => {
      if (active.current === phrase) {
        fail(true);
        finish();
      }
    };
    fail(false);
    play(true);
    engine.speak(phrase);
  }
  return (
    <>
      <button onClick={speak}>
        {playing ? <Square size={17} /> : <Volume2 size={17} />}
        {playing ? L("Stop", "रोकें") : L("Read aloud", "सुनें")}
      </button>
      {failed && (
        <small role="status">
          {L(
            "Voice unavailable on this device.",
            "इस डिवाइस पर आवाज़ उपलब्ध नहीं है।",
          )}
        </small>
      )}
    </>
  );
}

function Reply({
  name,
  L,
  back,
}: {
  name: string;
  L: Language;
  back: () => void;
}) {
  const [draft, edit] = useState("");
  const [status, tell] = useState("");
  const share = typeof navigator.share === "function";
  const copy = !!navigator.clipboard?.writeText;
  async function send(native: boolean) {
    const text = draft.trim();
    if (!text) return;
    tell("");
    try {
      if (native) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        tell(
          L(
            "Copied. Paste it into your conversation.",
            "कॉपी हो गया। अपनी चैट में पेस्ट करें।",
          ),
        );
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        tell(
          L("Select the reply and copy it manually.", "जवाब चुनकर ख़ुद कॉपी करें।"),
        );
    }
  }
  return (
    <div className="replySheet">
      <button onClick={back}>
        <ArrowLeft size={17} />
        {L("Back to letter", "चिट्ठी पर लौटें")}
      </button>
      <label>
        {L("A reply for ", "जवाब लिखें · ")}
        {name}
        <textarea
          autoFocus
          rows={5}
          dir="auto"
          value={draft}
          onChange={(e) => {
            edit(e.target.value);
            tell("");
          }}
          placeholder={L(
            "I never knew that about you…",
            "आपके बारे में ये बात मुझे आज पता चली…",
          )}
        />
      </label>
      <p>
        {L(
          "Only your words leave this screen when you copy or share. Choose the recipient in your messaging app. Closing this reply discards it.",
          "कॉपी या शेयर करने पर सिर्फ़ आपके शब्द जाएँगे। अपनी चैट ऐप में नाम चुनें। बंद करने पर जवाब मिट जाएगा।",
        )}
      </p>
      <div className="bookTools">
        {copy && (
          <button disabled={!draft.trim()} onClick={() => send(false)}>
            <Copy size={17} />
            {L("Copy reply", "जवाब कॉपी करें")}
          </button>
        )}
        {share && (
          <button
            className="primary"
            disabled={!draft.trim()}
            onClick={() => send(true)}
          >
            <Share2 size={17} />
            {L("Choose app", "ऐप चुनें")}
          </button>
        )}
        {!share &&
          !copy &&
          L(
            "Select and copy your words to send them.",
            "भेजने के लिए अपना जवाब चुनकर कॉपी करें।",
          )}
      </div>
      <div role="status">{status}</div>
    </div>
  );
}

export function LetterBook({
  letters,
  hi,
  L,
  name,
  parent,
  person,
  offline,
  love,
  plan,
  write,
  shared,
}: {
  letters: Letter[];
  hi: boolean;
  L: Language;
  name: (s: string) => string;
  parent: boolean;
  person: string;
  offline: boolean;
  love: (letter: Letter) => void;
  plan: (author: string) => void;
  write: () => void;
  shared: boolean;
}) {
  const [q, search] = useState("");
  const [selected, choose] = useState(letters[0]?.id);
  const [large, grow] = useState(false);
  const [reply, respond] = useState(false);
  const query = q.trim().normalize().toLowerCase();
  const results = letters.filter((l) =>
    [l.author, name(l.author), l.body, l.hindi ?? ""].some((s) =>
      s.normalize().toLowerCase().includes(query),
    ),
  );
  const index = Math.max(
    0,
    results.findIndex((l) => l.id === selected),
  );
  const item = results[index];
  const body = item && (hi && item.hindi ? item.hindi : item.body);
  const sent = item?.hearts.includes(person);
  if (reply && item && item.id === selected)
    return <Reply L={L} name={name(item.author)} back={() => respond(false)} />;
  if (!letters.length)
    return (
      <div className="noMail">
        <Post />
        <h3>{L("The first page is yours.", "पहला पन्ना आपका है।")}</h3>
        <p>
          {parent
            ? L(
                "Write about a little thing you noticed today. Everyone at home will be able to read it.",
                "आज की कोई छोटी सी बात लिखें। घर के सभी लोग इसे पढ़ सकेंगे।",
              )
            : L(
                "When a parent writes a note, it will appear here. You can still make time together today.",
                "घर से आया पहला संदेश यहाँ दिखेगा।",
              )}
        </p>
        <button
          className="primary"
          disabled={offline}
          onClick={parent ? write : () => plan("")}
        >
          {parent ? L("Start a letter", "पहली चिट्ठी लिखें") : "Plan a call"}
        </button>
      </div>
    );
  return (
    <div className="letterBook">
      <div className="findMail">
        <Search size={18} />
        <input
          type="search"
          aria-label={L("Search letters", "चिट्ठियाँ खोजें")}
          placeholder={L("A name, a place, a word…", "कोई नाम, जगह या शब्द…")}
          value={q}
          onChange={(e) => {
            search(e.target.value);
            choose("");
            respond(false);
          }}
        />
      </div>
      {!item ? (
        <div className="noMail">
          <p role="status">
            {L("No letters match those words.", "ऐसी कोई चिट्ठी नहीं मिली।")}
          </p>
          <button className="outline" onClick={() => search("")}>
            {L("Show all letters", "सभी चिट्ठियाँ")}
          </button>
        </div>
      ) : (
        <>
          <div className="bookTools">
            <button
              disabled={!index}
              onClick={() => choose(results[index - 1].id)}
            >
              <ArrowLeft size={17} />
              {L("Newer", "नई")}
            </button>
            <span aria-live="polite">
              {index + 1} / {results.length}
            </span>
            <button
              disabled={index === results.length - 1}
              onClick={() => choose(results[index + 1].id)}
            >
              {L("Older", "पुरानी")}
              <ArrowRight size={17} />
            </button>
          </div>
          <article className="letterPage" key={item.id} aria-live="polite">
            <Post stamp />
            <b>{name(item.author)}</b>
            <small>
              {item.at
                ? new Date(item.at).toLocaleString(hi ? "hi-IN" : "en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Asia/Kolkata",
                  }) + " IST"
                : L("Earlier", "पहले")}
            </small>
            <blockquote dir="auto" className={large ? "large" : ""}>
              {body}
            </blockquote>
            {item.hearts.length > 0 && (
              <div className="mailLove">
                ♥ {item.hearts.map(name).join(", ")}{" "}
                {L("sent love", "ने प्यार भेजा")}
              </div>
            )}
          </article>
          <div className="bookTools">
            <button aria-pressed={large} onClick={() => grow(!large)}>
              <Type size={18} />
              {large
                ? L("Regular text", "सामान्य अक्षर")
                : L("Larger text", "बड़े अक्षर")}
            </button>
            <Listen key={item.id + String(hi)} text={body} L={L} />
          </div>
          <div className="mailActions">
            {parent ? (
              <button className="primary" disabled={offline} onClick={write}>
                <PenLine size={17} />
                {L("Write another", "नई चिट्ठी लिखें")}
              </button>
            ) : (
              <>
                <button
                  className="primary"
                  disabled={sent || offline}
                  onClick={() => {
                    choose(item.id);
                    love(item);
                  }}
                >
                  <Heart size={17} fill={sent ? "currentColor" : "none"} />
                  {sent ? "Love sent" : "Send love"}
                </button>
                <button
                  className="outline"
                  onClick={() => {
                    choose(item.id);
                    respond(true);
                  }}
                >
                  <PenLine size={17} />
                  Write back
                </button>
                <button disabled={offline} onClick={() => plan(item.author)}>
                  <CalendarDays size={17} />
                  Plan a call
                </button>
              </>
            )}
          </div>
        </>
      )}
      <small className="bookFoot">
        {shared
          ? L(
              "Shared with your household. Notes from the last 100 check-ins appear here.",
              "घर के सभी सदस्यों के लिए। पिछले 100 हालचाल में लिखे संदेश यहाँ दिखते हैं।",
            )
          : L(
              "Demo letters stay in this browser until you reset the demo.",
              "डेमो की चिट्ठियाँ इसी ब्राउज़र में हैं। डेमो रीसेट करने पर मिट जाएँगी।",
            )}
      </small>
    </div>
  );
}
