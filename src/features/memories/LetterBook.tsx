import {useState,useEffect,useRef} from "react";
import {ArrowLeft,ArrowRight,Heart,CalendarDays,Search,Volume2,Square,Type,PenLine,Copy,Share2} from "lucide-react";
import type { Letter } from "../../family";
import {Post} from "../../Letters";

import type {Translate as Language} from "../../locales";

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
        {playing ? L("stop") : L("readAloud")}
      </button>
      {failed && (
        <small role="status">
          {L("voiceUnavailableOnThisDevice")}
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
          L("copiedPasteItIntoYourConversation"),
        );
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        tell(
          L("selectTheReplyAndCopyIt"),
        );
    }
  }
  return (
    <div className="replySheet">
      <button onClick={back}>
        <ArrowLeft size={17} />
        {L("backToLetter")}
      </button>
      <label>
        {L("aReplyFor")}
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
          placeholder={L("iNeverKnewThatAboutYou")}
        />
      </label>
      <p>
        {L("onlyYourWordsLeaveThisScreen")}
      </p>
      <div className="bookTools">
        {copy && (
          <button disabled={!draft.trim()} onClick={() => send(false)}>
            <Copy size={17} />
            {L("copyReply")}
          </button>
        )}
        {share && (
          <button
            className="primary"
            disabled={!draft.trim()}
            onClick={() => send(true)}
          >
            <Share2 size={17} />
            {L("chooseApp")}
          </button>
        )}
        {!share &&
          !copy &&
          L("selectAndCopyYourWordsTo")}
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
        <h3>{L("theFirstPageIsYours")}</h3>
        <p>
          {parent
            ? L("writeAboutALittleThingYou")
            : L("whenAParentWritesANote")}
        </p>
        <button
          className="primary"
          disabled={offline}
          onClick={parent ? write : () => plan("")}
        >
          {parent ? L("startALetter") : "Plan a call"}
        </button>
      </div>
    );
  return (
    <div className="letterBook">
      <div className="findMail">
        <Search size={18} />
        <input
          type="search"
          aria-label={L("searchLetters")}
          placeholder={L("aNameAPlaceAWord")}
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
            {L("noLettersMatchThoseWords")}
          </p>
          <button className="outline" onClick={() => search("")}>
            {L("showAllLetters")}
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
              {L("newer")}
            </button>
            <span aria-live="polite">
              {index + 1} / {results.length}
            </span>
            <button
              disabled={index === results.length - 1}
              onClick={() => choose(results[index + 1].id)}
            >
              {L("older")}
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
                : L("earlier")}
            </small>
            <blockquote dir="auto" className={large ? "large" : ""}>
              {body}
            </blockquote>
            {item.hearts.length > 0 && (
              <div className="mailLove">
                ♥ {item.hearts.map(name).join(", ")}{" "}
                {L("sentLove")}
              </div>
            )}
          </article>
          <div className="bookTools">
            <button aria-pressed={large} onClick={() => grow(!large)}>
              <Type size={18} />
              {large
                ? L("regularText")
                : L("largerText")}
            </button>
            <Listen key={item.id + String(hi)} text={body} L={L} />
          </div>
          <div className="mailActions">
            {parent ? (
              <button className="primary" disabled={offline} onClick={write}>
                <PenLine size={17} />
                {L("writeAnother")}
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
          ? L("sharedWithYourHouseholdNotesFrom")
          : L("demoLettersStayInThisBrowser")}
      </small>
    </div>
  );
}
