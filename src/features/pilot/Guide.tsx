import { useContext, useEffect, useRef, useState } from "react";
import { ArrowRight, Heart } from "lucide-react";
import type { Day } from "../../family";
import { Round } from "./Pilot";

export type GuideProps = {
  day: Day;
  person: string;
  hi: boolean;
  switchTo: (who: string) => void;
  onHome: boolean;
};
const cues = [
  [
    "Ask Anaya to call. Choose “Please call me”.",
    "अनाया से बात करनी है। “मुझे फ़ोन करें” चुनें।",
  ],
  [
    "Open Ma’s call request and promise a time that’s free.",
    "माँ के फ़ोन अनुरोध पर अनाया बनकर समय तय करें।",
  ],
  [
    "Check the time under your call and agree if it suits you.",
    "फ़ोन का समय देखें। ठीक लगे तो हामी भरें।",
  ],
  [
    "Write a note for Anaya. Try “Two cups of chai are ready.”",
    "अनाया को संदेश लिखें। जैसे “दो कप चाय तैयार हैं।”",
  ],
  ["Find Ma’s new note and send love back.", "माँ का नया संदेश पढ़कर प्यार भेजें।"],
  [
    "Chai for two. You made a plan and answered Ma’s note.",
    "चाय तैयार है। आपने समय तय किया और संदेश का जवाब दिया।",
  ],
];
export function Guide({ day, person, hi, switchTo, onHome }: GuideProps) {
  const { started, stop } = useContext(Round);
  const [agreement, remember] = useState<{ call: string; previous?: string }>();
  const requestTime = useRef<{ id: string; at: number } | null>(null);
  const [replied, record] = useState<number>();
  const [end, finish] = useState<number>();
  const call = day.tasks.find(
    (t) => t.call && t.requestedBy === "Ma" && !t.done,
  );
  const proposed =
    call?.owner === "Anaya" &&
    !!call.callbackState &&
    call.callbackState !== "change";
  const agreed = proposed && call.callbackState === "confirmed";
  const letter = day.letters?.find(
    (l) => l.id === day.latestLetter && l.author === "Ma",
  );
  const written =
    agreed &&
    agreement?.call === call.id &&
    !!letter &&
    letter.id !== agreement?.previous &&
    !day.sampleNote;
  const step =
    end !== undefined
      ? 5
      : !call
        ? 0
        : !proposed
          ? 1
          : !agreed
            ? 2
            : !written
              ? 3
              : letter.hearts.includes("Anaya")
                ? 5
                : 4;
  const panel = useRef<HTMLElement>(null);
  const wrongOwner = step === 1 && call?.owner && call.owner !== "Anaya";
  const next = [0, 2, 3].includes(step) || wrongOwner ? "Ma" : "Anaya";
  const pass = step < 5 && (person !== next || !onHome);
  useEffect(() => {
    if (agreed && agreement?.call !== call.id)
      remember({ call: call.id, previous: day.latestLetter });
    if (!agreed && agreement) remember(undefined);
    if (!call) requestTime.current = null;
    if (call && requestTime.current?.id !== call.id)
      requestTime.current = { id: call.id, at: performance.now() };
    if (proposed && replied === undefined && requestTime.current)
      record(Math.round((performance.now() - requestTime.current.at) / 1000));
    if (step === 5 && end === undefined)
      finish(Math.round((performance.now() - started) / 1000));
  }, [
    step,
    agreed,
    agreement,
    call?.id,
    day.latestLetter,
    proposed,
    replied,
    end,
    started,
  ]);
  useEffect(() => {
    if (!document.querySelector("dialog[open]")) panel.current?.focus();
  }, [step, person, onHome]);
  const label = next === "Ma" ? (hi ? "माँ" : "Ma") : hi ? "अनाया" : "Anaya";
  return (
    <section
      className="pilGuide"
      tabIndex={-1}
      ref={panel}
      aria-label={hi ? "अभ्यास" : "Practice round"}
    >
      <div className="pilTop">
        <small>
          {hi ? "अभ्यास" : "PRACTICE"} · {Math.min(step + 1, 5)} / 5
        </small>
        <button onClick={stop}>{hi ? "रोकें और मिटाएँ" : "Stop & clear"}</button>
      </div>
      <div className="pilMarks" aria-hidden="true">
        {cues.slice(0, 5).map((_, i) => (
          <i
            key={i}
            className={i < step ? "filled" : i === step ? "now" : ""}
          />
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <b>
          {step === 5 && <Heart size={18} fill="currentColor" />}{" "}
          {wrongOwner
            ? hi
              ? "अनुरोध रद्द करके फिर से अनाया के साथ कोशिश करें।"
              : "Cancel the call and try again with Anaya."
            : cues[step][hi ? 1 : 0]}
        </b>
        {end !== undefined && (
          <p>
            {hi ? "पहला जवाब" : "First reply"} · {replied} {hi ? "सेकंड" : "sec"}
            　{hi ? "कुल" : "Total"} · {end} {hi ? "सेकंड" : "sec"}
          </p>
        )}
      </div>
      {pass && (
        <button className="primary" onClick={() => switchTo(next)}>
          {person === next
            ? hi
              ? "घर वापस जाएँ"
              : "Back home"
            : hi
              ? label + " बनें"
              : "Play as " + label}
          <ArrowRight size={16} />
        </button>
      )}
      {step === 5 && (
        <button className="primary" onClick={stop}>
          {hi ? "पूरा हुआ और मिटाएँ" : "Finish & clear"}
        </button>
      )}
    </section>
  );
}
