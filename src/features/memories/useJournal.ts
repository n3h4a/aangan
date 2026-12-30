import { useState } from "react";
import type { Day } from "../../family";
export function useJournal(day: Day) {
  const [query, search] = useState("");
  const [kind, group] = useState("All updates");
  const [writer, filterWriter] = useState("");
  const entries = day.entries.filter(
    (e) =>
      (kind === "All updates" ||
        (kind === "Notes & love") ===
          /left a note|check.in|sent love/i.test(e.text)) &&
      (!writer || e.who === writer) &&
      (e.who + " " + e.text).toLowerCase().includes(query.trim().toLowerCase()),
  );
  function clear() {
    search("");
    filterWriter("");
    group("All updates");
  }
  return { query, search, kind, group, writer, filterWriter, entries, clear };
}
