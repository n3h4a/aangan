import { status as callStatus } from "./features/calls/promise";
import { taskTime, type Task } from "./family";

export const examples = [
  "Papa ke liye shaam 6 baje auto book kar dena",
  "माँ को सुबह ९ बजे फ़ोन कर लेना",
  "Can someone pay the electricity bill by 5 pm?",
];
const topics: [RegExp, string, string][] = [
  [
    /\b(?:auto|rickshaw|cab|taxi|ola|uber)\b|ऑटो|रिक्शा|कैब|टैक्सी/iu,
    "Book a ride",
    "सवारी बुक करना",
  ],
  [
    /\b(?:dawa(?:i|ai)?|davai|medicines?|meds|prescription|chemist|pharmacy)\b|दवा|दवाई|दवाइयाँ/iu,
    "Pick up medicines",
    "दवाइयाँ लाना",
  ],
  [
    /\b(?:bijli|electricity|light bill|power bill)\b|बिजली/iu,
    "Pay the electricity bill",
    "बिजली का बिल भरना",
  ],
  [
    /\b(?:recharge|data pack)\b|रिचार्ज/iu,
    "Recharge the phone",
    "फ़ोन रिचार्ज करना",
  ],
  [
    /\b(?:cylinder|lpg|gas booking)\b|सिलेंडर|गैस बुक/iu,
    "Book a gas cylinder",
    "गैस सिलेंडर बुक करना",
  ],
  [
    /\b(?:sabzi|sabji|grocery|groceries|kirana|ration|rashan)\b|सब्ज़ी|सब्जी|किराना|राशन/iu,
    "Get groceries",
    "घर का सामान लाना",
  ],
  [
    /\b(?:doctor|clinic|appointment|hospital)\b|डॉक्टर|अस्पताल|क्लिनिक/iu,
    "Check the appointment",
    "अपॉइंटमेंट की बात करना",
  ],
  [
    /\b(?:phone|call|video call|fon)\b|फ़ोन|फोन|कॉल/iu,
    "Call home",
    "घर फ़ोन करना",
  ],
  [/\b(?:chai|tea)\b|चाय/iu, "Have chai together", "साथ चाय पीना"],
];
const relations: [RegExp, string, string][] = [
  [
    /\b(?:ma|maa|mummy|mumma|amma|aai|mom|mum|ammi)\b|माँ|मां|मम्मी|अम्मा|आई|अम्मी/iu,
    "Ma",
    "माँ",
  ],
  [
    /\b(?:papa|dad|pappa|baba|abba|papa ji|papa-ji|daddy)\b|पापा|बाबा|अब्बा/iu,
    "Papa",
    "पापा",
  ],
];
function forWho(title: string, who: string, hi: boolean) {
  if (!who) return title;
  if (title === "Call home" || title === "घर फ़ोन करना")
    return hi ? who + " को फ़ोन करना" : "Call " + who;
  if (title === "Have chai together" || title === "साथ चाय पीना")
    return hi ? who + " के साथ चाय पीना" : "Have chai with " + who;
  return hi ? who + " के लिए " + title : title + " for " + who;
}

export function localTitle(t: Task, hi: boolean) {
  if (!hi) return t.title;
  if (t.hindi) return t.hindi;
  for (const [, en, h] of topics) {
    if (t.title === en) return h;
    for (const [, eName, hName] of relations) {
      if (t.title === forWho(en, eName, false)) return forWho(h, hName, true);
    }
  }
  return t.title;
}
function findTime(s: string) {
  if (
    /\b(?:saadhe|sadhe|paune|sawa|half|quarter|around|between)\b|साढ़े|साढ़े|पौने|सवा|से पहले|लगभग/.test(
      s,
    )
  )
    return "";
  const hits = Array.from(
    s.matchAll(
      /(?:^|[^\d:+./-])(\d{1,2})(?::([0-5]\d))?\s*(am\b|pm\b|baje\b|बजे|(?![\d:]))/gu,
    ),
  );
  const times = hits.filter((m) => m[3] || m[2]);
  if (times.length !== 1) return "";
  const [, hour, minute, unit] = times[0];
  let h = Number(hour);
  const later =
    unit === "pm" ||
    /\b(?:shaam|sham|evening|afternoon|raat|night|dopahar)\b|शाम|दोपहर|रात/.test(
      s,
    );
  const early = unit === "am" || /\b(?:morning|subah|savere)\b|सुबह|सवेरे/.test(s);
  if (h > 23 || (later && early) || ((early || later) && (h > 12 || h === 0)))
    return "";
  if (h >= 1 && h <= 12 && !early && !later) return "";
  if (h === 12 && unit !== "am" && unit !== "pm") return "";
  if (h === 12 && early) h = 0;
  if (h < 12 && later) h += 12;
  return String(h).padStart(2, "0") + ":" + (minute ?? "00");
}

export function fromMessage(raw: string) {
  const s = raw
    .normalize()
    .toLowerCase()
    .replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 2406));
  const later =
    /\b(?:kal|parso|parson|tomorrow|yesterday|next|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|कल|परसों|सोमवार|मंगलवार|बुधवार|गुरुवार|शुक्रवार|शनिवार|रविवार|\d[/-]\d/.test(
      s,
    );
  const negated =
    /\b(?:nahi|nahin|mat|cancel|don['’]t|already|done|not)\b|नहीं|मत |रद्द|हो गया/.test(
      s,
    );
  // A clinic may be the destination of a ride and a phone the object
  // of a recharge. Keep separate requests ambiguous.
  const single = !/\b(and|also|aur|then)\b|और|फिर|[&;]/u.test(s);
  const intent =
    single && /\brecharge\b|रिचार्ज/u.test(s)
      ? s.replace(/\bphone\b|फ़ोन|फोन/gu, "")
      : single && /\b(auto|rickshaw|cab|taxi)\b|ऑटो|कैब|टैक्सी/u.test(s)
        ? s.replace(/\b(clinic|hospital)\b|अस्पताल|क्लिनिक/gu, "")
        : s;
  const matches = topics.filter(([re]) => re.test(intent));
  const names = relations.filter(([re]) => re.test(s));
  const use = matches.length === 1 && !negated && names.length <= 1;
  return {
    title: use ? forWho(matches[0][1], names[0]?.[1] ?? "", false) : "",
    time: later || negated ? "" : findTime(s),
    later,
  };
}

export function summaryLine(t: Task, hi: boolean) {
  const label = localTitle(t, hi).replace(/\s+/g, " ");
  const owner = t.owner;
  const status = t.done
    ? (hi ? "हो गया" : "Done") + (owner ? " · " + owner : "")
    : !owner
      ? hi
        ? "कौन कर सकता है?"
        : "Can someone take this?"
      : t.offer
        ? hi
          ? owner + " के ज़िम्मे है। " + t.offer.to + " का जवाब अभी बाकी है।"
          : owner + " still has this. Waiting for " + t.offer.to + "."
        : owner;
  const when =
    t.callbackState && !t.done
      ? callStatus(t, hi) + " · " + taskTime(t, hi) + " IST"
      : t.call && !t.done
        ? (hi ? "फ़ोन का अनुरोध" : "Call requested") + " " + taskTime(t, hi)
        : taskTime(t, hi);
  return when + " · " + label + " — " + status;
}
