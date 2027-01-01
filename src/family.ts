export const family: Record<string, { place: string; hi: string }> = {
  Anaya: { place: "Lucknow", hi: "अनाया" },
  Kabir: { place: "Pune", hi: "कबीर" },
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
  scheduledAt?: string;
  owner: Member | null;
  offer?: { to: Member; expires: number };
  done?: boolean;
  call?: boolean;
  callbackState?: "proposed" | "confirmed" | "change" | null;
  completionNote?: string | null;
  finishedAt?: string | null;
};
export type Entry = { who: Person; text: string; time: string; at?: number };
export type Letter = {
  id: string;
  author: string;
  at: number;
  body: string;
  hearts: string[];
  hindi?: string;
};
export type Day = {
  letters?: Letter[];
  latestLetter?: string;
  okay?: boolean;
  tasks: Task[];
  entries: Entry[];
  note: string;
  sampleNote?: boolean;
  stamp: string;
  hearts: Helper[];
};
const now = new Date();
const thisMorning = Date.parse(
  now.toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" }) +
    "T08:45:00+05:30",
);
const morning =
  thisMorning > now.getTime() ? thisMorning - 86400000 : thisMorning;
const demoLetters: Letter[] = [
  {
    id: "jasmine",
    author: "Ma",
    at: morning,
    hearts: [],
    body: "Had my chai on the terrace. The jasmine is blooming again! Anaya, bring a dabba when you come. I made extra poha.",
    hindi:
      "छत पर चाय पी। चमेली फिर खिल गई। अनाया, आते वक़्त डब्बा ले आना। पोहा ज़्यादा बन गया।",
  },
  {
    id: "train",
    author: "Ma",
    at: morning - 42 * 3600000,
    hearts: ["Kabir"],
    body: "Found a blue train ticket in my cookbook. My first trip alone, to Jaipur. I kept checking my bag for it the whole way.",
    hindi:
      "रसोई की किताब में जयपुर का नीला टिकट मिला। मेरा पहला अकेला सफ़र। पूरे रास्ते बैग टटोलती रही कि टिकट है न।",
  },
  {
    id: "mango",
    author: "Ma",
    at: morning - 93 * 3600000,
    hearts: ["Riya"],
    body: "Anaya, you used to save the mango seed for me. You thought it was my favourite part. It was, because you saved it.",
    hindi:
      "अनाया, तुम आम की गुठली मेरे लिए बचाती थीं। तुम्हें लगा वो मुझे सबसे ज़्यादा पसंद थी। थी भी, क्योंकि तुम बचाती थीं।",
  },
  {
    id: "friend",
    author: "Ma",
    at: morning - 144 * 3600000,
    hearts: [],
    body: "Farida rang after twelve years. She still calls me Chutki. For ten minutes we were fifteen again.",
    hindi:
      "बारह साल बाद फ़रीदा का फ़ोन आया। आज भी मुझे छुटकी कहती है। दस मिनट के लिए हम दोनों फिर पंद्रह साल की हो गईं।",
  },
];
export const initial: Day = {
  letters: demoLetters,
  latestLetter: "jasmine",
  sampleNote: true,
  tasks: [
    {
      id: "1",
      title: "Pay the electricity bill",
      hindi: "बिजली का बिल भरना",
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
    { who: "Kabir", text: "will book the cab from Pune.", time: "09:15" },
    { who: "Ma", text: "left a note for everyone.", time: "08:45" },
    { who: "Riya", text: "paid the electricity bill.", time: "08:30" },
  ],
  note: "Had my chai on the terrace. The jasmine is blooming again! Anaya, bring a dabba when you come. I made extra poha.",
  stamp: "08:45",
  hearts: [],
};
export function clock(at = Date.now()) {
  return new Date(at).toLocaleTimeString("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  });
}
export function pretty(time: string, hi = false) {
  const [hr, min] = time.split(":");
  if (hi) {
    const hour = Number(hr);
    const period =
      hour < 5 || hour >= 20
        ? "रात"
        : hour < 12
          ? "सुबह"
          : hour < 16
            ? "दोपहर"
            : "शाम";
    return period + " " + (hour % 12 || 12) + ":" + min;
  }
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
        at: t.offer!.expires,
        time: clock(t.offer!.expires),
      })),
      ...day.entries,
    ],
  };
}
const key = "aangan.preview.v1";
export function read(): Day {
  try {
    const data = localStorage.getItem(key);
    if (data) {
      const day: Day = JSON.parse(data);
      if (!day.letters) {
        day.latestLetter = day.sampleNote ? "jasmine" : "previous";
        day.letters = [
          {
            id: day.latestLetter,
            author: "Ma",
            body: day.note,
            hearts: day.hearts,
            at: day.sampleNote ? morning : 0,
            hindi: day.sampleNote ? demoLetters[0].hindi : undefined,
          },
          ...demoLetters.slice(1),
        ];
      }
      return expire(day);
    }
  } catch {
    /* A blocked store still allows an in-memory demo. */
  }
  return initial;
}
export function write(day: Day) {
  localStorage.setItem(key, JSON.stringify(day));
}

export function taskDay(t?: Task) {
  return Math.floor(
    ((t?.scheduledAt ? Date.parse(t.scheduledAt) : Date.now()) + 19800000) /
      86400000,
  );
}
export function taskTime(t: Task, hi = false) {
  const prefix =
    t.scheduledAt && taskDay(t) !== taskDay()
      ? new Date(t.scheduledAt).toLocaleDateString(hi ? "hi-IN" : "en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "Asia/Kolkata",
        }) + " · "
      : "";
  return prefix + pretty(t.time, hi);
}
