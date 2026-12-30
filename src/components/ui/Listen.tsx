import { useState, useEffect, useRef } from "react";
import { Volume2, Square } from "lucide-react";
import type { Translate as Language } from "../../locales";
export function Listen({
  text,
  L,
  locale,
  label,
}: {
  text: string;
  L: Language;
  locale?: "en" | "hi";
  label?: string;
}) {
  const [voices, list] = useState<SpeechSynthesisVoice[]>([]);
  const [playing, play] = useState(false);
  const [failed, fail] = useState(false);
  const active = useRef<SpeechSynthesisUtterance | null>(null);
  const engine = window.speechSynthesis;
  useEffect(() => {
    play(false);
    fail(false);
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
  }, [engine, text, locale]);
  const code = locale ?? (/[\u0900-\u097f]/.test(text) ? "hi" : "en");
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
    try {
      engine.speak(phrase);
    } catch {
      fail(true);
      finish();
    }
  }
  return (
    <>
      <button onClick={speak}>
        {playing ? <Square size={17} /> : <Volume2 size={17} />}
        {playing ? L("stop") : (label ?? L("readAloud"))}
      </button>
      {failed && (
        <small role="status">{L("voiceUnavailableOnThisDevice")}</small>
      )}
    </>
  );
}
