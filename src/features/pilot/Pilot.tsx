import { useState, useEffect, createContext } from "react";
import { PhoneCall, Heart, ArrowRight } from "lucide-react";
import { App } from "../../app/App";
import { Guide } from "./Guide";
import { Review } from "./Review";
import "./pilot.css";

export const Round = createContext<{ started: number; stop: () => void }>({
  started: 0,
  stop: () => {},
});
export function Pilot() {
  const params = new URLSearchParams(location.search);
  const [hi, language] = useState(params.get("lang") === "hi");
  const [agreed, agree] = useState(false);
  const [started, begin] = useState<number | null>(null);
  const review = params.get("pilot") === "review";
  useEffect(() => {
    if (started === null)
      document.documentElement.lang = hi && !review ? "hi" : "en";
  }, [hi, started, review]);
  useEffect(() => {
    function clear(event: PageTransitionEvent) {
      if (event.persisted) {
        begin(null);
        agree(false);
      }
    }
    window.addEventListener("pagehide", clear);
    return () => window.removeEventListener("pagehide", clear);
  }, []);
  function clean() {
    const url = new URL(location.href);
    url.hash = "";
    url.searchParams.set("lang", hi ? "hi" : "en");
    history.replaceState(null, "", url);
    window.scrollTo(0, 0);
  }
  if (review) return <Review />;
  if (started !== null)
    return (
      <Round.Provider
        value={{
          started,
          stop() {
            clean();
            begin(null);
            agree(false);
          },
        }}
      >
        <App guide={Guide} />
      </Round.Provider>
    );
  return (
    <main className="pilStart">
      <div className="pilTop">
        <a href="./?start=parent">
          <img src="./sun.svg" alt="" width="32" />
          Aangan
        </a>
        <button
          className="link"
          onClick={() => {
            language(!hi);
            agree(false);
          }}
          lang={hi ? "en" : "hi"}
        >
          {hi ? "English" : "हिन्दी"}
        </button>
      </div>
      <section className="pilInvite">
        <div className="pilArt" aria-hidden="true">
          <span>
            <PhoneCall size={27} />
          </span>
          <i />
          <span>
            <Heart fill="currentColor" size={28} />
          </span>
        </div>
        <small>
          {hi
            ? "एक फ़ोन · दो किरदार · पाँच कदम"
            : "ONE PHONE · TWO ROLES · FIVE STEPS"}
        </small>
        <h1>{hi ? "माँ, चाय पर बात करें?" : "Ma, free for chai?"}</h1>
        <p>
          {hi
            ? "माँ और अनाया बनकर फ़ोन का समय तय करें। फिर माँ का छोटा सा संदेश पढ़कर प्यार भेजें। अकेले आज़माएँ या बारी-बारी से फ़ोन लें।"
            : "Play Ma and Anaya. Find a time to talk, leave a little note and send love back. Take both parts yourself or pass the phone to someone beside you."}
        </p>
        <div className="pilPaper">
          <b>{hi ? "सिर्फ़ अभ्यास" : "Just a practice round"}</b>
          <p>
            {hi
              ? "कोई असली कॉल या संदेश नहीं जाएगा। काल्पनिक बातें लिखें। कदम और समय सिर्फ़ इस पेज पर दिखेंगे। रोकने या पेज फिर से खोलने पर अभ्यास मिट जाएगा।"
              : "Use made-up details. No calls or messages go out. Steps and elapsed time stay on this page. Stop or reload to clear the round."}
          </p>
          <label>
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => agree(e.target.checked)}
            />
            {hi
              ? "हम सब इस अभ्यास के लिए तैयार हैं।"
              : "Everyone playing agrees to try this."}
          </label>
        </div>
        <button
          className="primary"
          disabled={!agreed}
          onClick={() => {
            clean();
            begin(performance.now());
          }}
        >
          {hi ? "माँ बनकर शुरू करें" : "Start as Ma"}
          <ArrowRight size={18} />
        </button>
        <a href={"./?start=parent" + (hi ? "&lang=hi" : "")}>
          {hi ? "सीधे डेमो पर जाएँ" : "Skip to the regular demo"}
        </a>
      </section>
    </main>
  );
}
