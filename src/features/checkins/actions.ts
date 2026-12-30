import { clock, type Day, type Letter } from "../../family";
import type { Writes } from "../../services/writes";
import type { Translate } from "../../locales";
export function checkinActions(
  { live, log, finish }: Writes,
  {
    person,
    day,
    L,
    offline,
    parent,
    setDay,
    setMessage,
  }: {
    person: string;
    day: Day;
    L: Translate;
    offline: boolean;
    parent: boolean;
    setDay: (d: Day) => void;
    setMessage: (s: string) => void;
  },
) {
  const home = live?.home;
  const letters = day.letters ?? [];
  function sendLove(letter?: Letter) {
    if (offline || parent) return;
    const id = letter?.id ?? home?.noteId ?? day.latestLetter;
    if (live) {
      if (id) live.save("check-ins/" + id + "/love", {});
      return;
    }
    const hearts = letter?.hearts ?? day.hearts;
    if (hearts.includes(person)) return;
    const updated = [...hearts, person];
    setDay({
      ...day,
      hearts: !letter || id === day.latestLetter ? updated : day.hearts,
      letters: letters.map((l) =>
        l.id === id ? { ...l, hearts: updated } : l,
      ),
      entries: [
        { who: person, text: "sent love to Ma.", time: clock() },
        ...day.entries,
      ].slice(0, 80),
    });
    if (!letter) setMessage("Love added to Ma’s note");
  }
  function newDemoLetter(text: string, okay: boolean) {
    if (okay) return { latestLetter: undefined };
    const letter = {
      id: crypto.randomUUID(),
      author: person,
      at: Date.now(),
      body: text,
      hearts: [],
    };
    return {
      latestLetter: letter.id,
      letters: [letter, ...letters].slice(0, 100),
    };
  }
  function note(text: string, okay = false) {
    if (live) {
      const result = live.save("check-ins", { kind: "note", note: text });
      finish(result);
      return;
    }
    log(
      {
        note: text,
        sampleNote: false,
        stamp: clock(),
        hearts: [],
        okay,
        ...newDemoLetter(text, okay),
      },
      "left a note for everyone.",
      L("noteAddedToTheDemo"),
    );
  }
  return { sendLove, note };
}
