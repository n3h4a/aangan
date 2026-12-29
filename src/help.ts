import type { Task, Letter } from "./family";
import { taskDay } from "./family";

export const topics = [
  {
    name: "Phone or app",
    hi: "फ़ोन या ऐप",
    action: "Phone help",
    request: "Can you help me with something on my phone today?",
    hindi: "आज फ़ोन पर एक काम है। कोई समझा देगा?",
    tip: "Call first. Ask what they see on the screen and let them do the tapping.",
  },
  {
    name: "A ride",
    hi: "आने-जाने में मदद",
    action: "Arrange a ride",
    request: "Could someone help me arrange a ride today?",
    hindi: "आज बाहर जाना है। कोई सवारी का इंतज़ाम करने में मदद करेगा?",
    tip: "Ask where and when they want to leave, and who will help with the ride back.",
  },
  {
    name: "Bills or recharge",
    hi: "बिल या रिचार्ज",
    action: "Bill or recharge help",
    request: "Can we look at a bill or a recharge together today?",
    hindi: "आज बिल या रिचार्ज में थोड़ी मदद चाहिए। साथ में देख लें?",
    tip: "Ask what they want to check. Let them stay in control of the payment.",
  },
  {
    name: "Groceries",
    hi: "राशन या सब्ज़ी",
    action: "Groceries",
    request:
      "Can someone help with groceries today? Let’s make the list together.",
    hindi: "आज घर का कुछ सामान चाहिए। कोई साथ में लिस्ट बना लेगा?",
    tip: "Check what’s already in the kitchen before ordering. Agree on a delivery time.",
  },
  {
    name: "Come with me",
    hi: "साथ चलना है",
    action: "Arrange company",
    request:
      "I have to go out today. Can someone come along or help me find company?",
    hindi: "आज बाहर जाना है। कोई साथ चल सकता है या किसी से बात करा सकता है?",
    tip: "If you’re far away, ask who they’d feel comfortable going with. Check with that person first.",
  },
  {
    name: "A little company",
    hi: "थोड़ी गपशप",
    action: "Time together",
    request: "When you have a little time today, I’d love to sit and talk.",
    hindi: "आज थोड़ा वक़्त मिले तो गपशप करें? बस मन किया।",
    tip: "Try asking about their day before going through errands. Leave time to listen.",
  },
];

export type Need = {
  topic: (typeof topics)[number];
  letter: Letter;
  title: string;
  plans: Task[];
};

export function todayNeeds(
  letters: Letter[],
  tasks: Task[],
  today = taskDay(),
) {
  const result: Need[] = [];
  for (const letter of letters) {
    if (!letter.at || Math.floor((letter.at + 19800000) / 86400000) !== today)
      continue;
    const topic = topics.find(
      (t) => t.request === letter.body || t.hindi === letter.body,
    );
    if (!topic) continue;
    // A readable task title links the dated request to its plan, even after
    // another check-in replaces the postcard. Do not copy the note into a task.
    const stamp = new Date(letter.at + 19800000).toISOString();
    const date = stamp.slice(0, 16).replace("T", " ");
    const title =
      topic.action +
      " for " +
      letter.author.slice(0, 22).replace(/[\uD800-\uDBFF]$/u, "") +
      " · " +
      date +
      " IST #" +
      letter.id.slice(0, 6);
    const plans = tasks.filter((t) => t.title === title);
    result.push({ topic, letter, title, plans });
  }
  return result;
}
