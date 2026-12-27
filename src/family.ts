export const family: Record<string, { place: string; hi: string }> = {
  Anaya: { place: "Pune", hi: "अनाया" },
  Kabir: { place: "Lucknow", hi: "कबीर" },
  Riya: { place: "Delhi", hi: "रिया" },
  Ma: { place: "Lucknow", hi: "माँ" },
  Neha: { place: "Family", hi: "नेहा" },
};
export type Person = string;
// In shared households roles come from the server, independently of names.
export type Helper = Person;
export const helpers: Helper[] = ["Anaya", "Kabir", "Riya"];
export type Task<Member extends string = Helper> = {
  version?: number;
  transferId?: string;
  requestedBy?: Member;
  id: string;
  title: string;
  hindi?: string;
  time: string;
  owner: Member | null;
  offer?: { to: Member; expires: number };
  done?: boolean;
  call?: boolean;
};
export type Entry = { who: Person; text: string; time: string };
export type Day = {
  tasks: Task[];
  entries: Entry[];
  note: string;
  sampleNote?: boolean;
  stamp: string;
  hearts: Helper[];
};
export const initial: Day = {
  sampleNote: true,
  tasks: [
    {
      id: "1",
      title: "Bring fresh flowers for Ma",
      hindi: "माँ के लिए ताज़े फूल लाना",
      time: "08:30",
      owner: "Riya",
      done: true,
    },
    {
      id: "2",
      title: "Pick up the prescriptions",
      hindi: "दवाइयाँ लाना",
      time: "11:00",
      owner: "Anaya",
    },
    {
      id: "3",
      title: "Book a cab for the eye clinic",
      hindi: "आँखों के क्लिनिक के लिए कैब बुक करना",
      time: "14:30",
      owner: "Kabir",
    },
    {
      id: "4",
      title: "Order the weekly groceries",
      hindi: "हफ़्ते का राशन मँगाना",
      time: "17:00",
      owner: null,
    },
    {
      id: "5",
      title: "Evening video call with Ma",
      hindi: "माँ से वीडियो कॉल पर बात करना",
      time: "19:30",
      owner: "Anaya",
    },
  ],
  entries: [
    { who: "Kabir", text: "took the cab booking.", time: "09:15" },
    { who: "Ma", text: "left a note for everyone.", time: "08:45" },
    { who: "Riya", text: "brought Ma fresh flowers.", time: "08:30" },
  ],
  note: "Had my chai on the terrace. The jasmine is blooming again!",
  stamp: "08:45",
  hearts: [],
};
export function clock() {
  return new Date().toLocaleTimeString("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  });
}
export function pretty(time: string) {
  const [hr, min] = time.split(":");
  return (+hr % 12 || 12) + ":" + min + (+hr >= 12 ? " PM" : " AM");
}
export type Action =
  "accept" | "decline" | "cancel" | "complete" | "reopen" | "claim" | "offer";
export function change<Member extends string>(
  task: Task<Member>,
  action: Action,
  actor: NoInfer<Member>,
  to?: NoInfer<Member>,
  now = Date.now(),
): [Task<Member>, string] {
  const t = { ...task };
  const owner = t.owner === actor;
  const invited = t.offer?.to === actor && t.offer.expires > now;
  if (t.done && action === "reopen" && owner && !t.call) {
    t.done = false;
    return [t, "reopened"];
  }
  if (!t.done) {
    if (action === "claim" && !t.owner) {
      t.owner = actor;
      return [t, "claimed"];
    }
    if (action === "offer" && owner && to && to !== actor && !t.offer) {
      t.offer = { to, expires: now + 3600000 };
      return [t, "asked " + to + " to take over"];
    }
    if (
      (invited && (action === "accept" || action === "decline")) ||
      (owner && action === "cancel" && t.offer)
    ) {
      delete t.offer;
      if (action === "accept") {
        t.owner = actor;
        return [t, "took over"];
      }
      return [
        t,
        action === "decline"
          ? "declined the handoff for"
          : "cancelled the handoff for",
      ];
    }
    if (owner && action === "complete") {
      t.done = true;
      delete t.offer;
      return [t, "completed"];
    }
  }
  throw Error("The task has changed. Please open it again.");
}
export function expire(day: Day) {
  const expired = day.tasks.filter(
    (t) => t.offer && t.offer.expires <= Date.now(),
  );
  if (!expired.length) return day;
  return {
    ...day,
    tasks: day.tasks.map((t) =>
      expired.includes(t) ? { ...t, offer: undefined } : t,
    ),
    entries: [
      ...expired.map((t) => ({
        who: t.owner!,
        text: "still owns “" + t.title + "”. The handoff expired.",
        time: clock(),
      })),
      ...day.entries,
    ],
  };
}
const key = "aangan.preview.v1";
export function read(): Day {
  try {
    const data = localStorage.getItem(key);
    if (data) return expire(JSON.parse(data));
  } catch {
    /* A blocked store still allows an in-memory demo. */
  }
  return initial;
}
export function write(day: Day) {
  localStorage.setItem(key, JSON.stringify(day));
}
