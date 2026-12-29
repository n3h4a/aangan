import { useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";

// The second turn belongs to the person who started by listening.
const turns = [
  [
    "Tell them about a friend who knows a side of you your family rarely sees.",
    "ऐसे दोस्त की बात बताइए जो आपका वो रूप जानता है जो घर में कम दिखता है।",
    "If we could have one of our friends over for chai, who would it be?",
    "हम किसी एक दोस्त को चाय पर बुलाएँ तो किसे बुलाएँगे?",
  ],
  [
    "Tell them about the first time you felt brave going somewhere on your own.",
    "उस दिन की बात बताइए जब अकेले कहीं जाने की हिम्मत जुटाई थी।",
    "Which little journey could we take together, even just around the corner?",
    "हम दोनों साथ कहाँ चलें, भले ही घर से कुछ ही दूर हो?",
  ],
  [
    "Tell them about a childhood moment you’ve never thought to mention.",
    "बचपन की कोई छोटी सी बात बताइए जिसका कभी ज़िक्र ही नहीं हुआ।",
    "What would the two of us have played if we’d met as children?",
    "अगर हम दोनों बचपन में मिले होते तो कौन सा खेल खेलते?",
  ],
  [
    "Tell them about a tiny thing they did for you that you still remember.",
    "उनकी की हुई कोई छोटी सी बात बताइए जो आपको आज भी याद है।",
    "Which little habit of ours would we like to bring back?",
    "अपनी कौन सी छोटी सी आदत हम फिर से शुरू करें?",
  ],
  [
    "What do you love doing when nobody needs anything from you?",
    "जब किसी को आपसे कुछ नहीं चाहिए होता, तब आप क्या करना पसंद करते हैं?",
    "When can we give each other a little time for that?",
    "उस शौक़ के लिए हम एक-दूसरे को थोड़ा वक़्त कब दे सकते हैं?",
  ],
  [
    "Describe a taste that means home to you. Let the other person guess the dish.",
    "घर की याद दिलाने वाले किसी स्वाद का ज़िक्र करें। दूसरे को खाने का नाम बूझने दें।",
    "What could we cook together, even from two kitchens?",
    "दो अलग रसोइयों में भी हम साथ क्या बना सकते हैं?",
  ],
  [
    "Tell them about a sound or smell that brings you back home.",
    "किसी ऐसी आवाज़ या ख़ुशबू की बात कीजिए जो आपको घर की याद दिलाती है।",
    "Is there a small part of that time we could bring into this week?",
    "उस समय की कौन सी छोटी सी बात हम इस हफ़्ते फिर जी सकते हैं?",
  ],
  [
    "Describe a photo you wish you had taken of them.",
    "उनके किस पल की तस्वीर खींचने का मन था? उसका ज़िक्र करें।",
    "What should our next photo together look like?",
    "हमारी अगली तस्वीर कैसी हो?",
  ],
  [
    "Thank them for trusting you. Ask if they’d like you to listen a little longer.",
    "भरोसा करने के लिए उनका शुक्रिया कहें। पूछें कि क्या वे थोड़ी और बात करना चाहेंगे।",
    "Would you like me to check in about this again, or leave it here?",
    "क्या इस बारे में फिर कभी पूछूँ, या यहीं छोड़ दें?",
  ],
];

export function Cups() {
  return (
    <svg className="cups" aria-hidden="true" viewBox="0 0 74 45">
      <ellipse cx="36" cy="37" rx="35" ry="5" fill="#11281e" opacity=".42" />
      <path
        d="M22 14c5-6-5-6-1-12m24 10c-4-5 5-6 3-11m6 13c5-4-1-6 0-10"
        fill="none"
        stroke="#ffedcc"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {[0, 1].map((i) => (
        <g
          key={i}
          transform={i ? "translate(74 -2) scale(-1 1)" : "translate(0 2)"}
        >
          <path
            d="M12 19C0 14 0 30 14 30"
            stroke="#ffd394"
            fill="none"
            strokeWidth="3"
          />
          <path
            d="M9 17H35L31 35Q22 39 13 35Z"
            fill={i ? "#ffd599" : "#ed8056"}
          />
          <path
            d="M11 24l5 4 6-4 5 4 6-4"
            fill="none"
            stroke={i ? "#9f452f" : "#fff1c8"}
            strokeWidth="2"
          />
          <ellipse
            cx="22"
            cy="17"
            rx="12"
            ry="3"
            stroke="#fff4c6"
            strokeWidth="2"
            fill="#a8562b"
          />
        </g>
      ))}
    </svg>
  );
}
export function ChaiTurns({
  question,
  group,
  hi,
  exit,
}: {
  question: string;
  group: number;
  hi: boolean;
  exit: () => void;
}) {
  const [step, set] = useState(0);
  const label = (a: string, b: string) => (hi ? b : a);
  const pair = turns[group] ?? turns[8];
  const prompts = [question, pair[hi ? 1 : 0], pair[hi ? 3 : 2]];
  return (
    <div className="teaTime" lang={hi ? "hi" : "en"}>
      <div className="row spread">
        <Cups />
        <button onClick={exit}>
          {label("End", "बंद करें")} <X size={17} />
        </button>
      </div>
      <div className="rounds" aria-hidden="true">
        {prompts.map((_, i) => (
          <i key={i} className={i <= step ? "lit" : ""} />
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <strong>
          {step + 1} / 3 ·{" "}
          {step === 0
            ? label("One of you starts", "पहले एक की बारी")
            : step === 1
              ? label("Now the listener", "अब सुनने वाले की बारी")
              : label("Together", "दोनों मिलकर")}
        </strong>
        <p key={step}>{prompts[step]}</p>
      </div>
      <div className="gentle">
        {group === 8
          ? label(
              "Check that you both want to talk. Either of you can pass.",
              "पहले दोनों की मर्ज़ी पूछ लें। कोई भी सवाल छोड़ सकते हैं।",
            )
          : label(
              "Take turns out loud, in person or on a call. Nothing is recorded.",
              "साथ बैठकर या फ़ोन पर बारी-बारी से बोलें। कुछ रिकॉर्ड नहीं होता।",
            )}
      </div>
      <div className="row spread">
        <button onClick={() => (step ? set(step - 1) : exit())}>
          <ArrowLeft size={16} />
          {label("Back", "पीछे")}
        </button>
        <button onClick={() => (step === 2 ? exit() : set(step + 1))}>
          {step === 2 ? label("Finish", "पूरा हुआ") : label("Next", "अगला")}{" "}
          <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}
