export const names = [
  "Family check-in",
  "Check a bill",
  "Groceries and household supplies",
  "Time for a call",
];
export const frequencies = ["Once", "Daily", "Weekly", "Monthly"];
export const todayInIndia = (now = Date.now()) =>
  new Date(now + 19800000).toISOString().slice(0, 10);
const compact = (date: Date) =>
  date.toISOString().replace(/[:-]/g, "").slice(0, 15) + "Z";

// 12 explicit instants keep the same India time and avoid skipping
// shorter months when a family chooses the 29th, 30th or 31st.
export function dates(day: string, time: string, repeat: string) {
  const [year, month, d] = day.split("-").map(Number);
  const [h, m] = time.split(":").map(Number);
  return Array.from({ length: repeat === "Once" ? 1 : 12 }, (_, i) => {
    const mo = month - 1 + (repeat === "Monthly" ? i : 0);
    const last = new Date(Date.UTC(year, mo + 1, 0)).getUTCDate();
    const offset = repeat === "Daily" ? i : repeat === "Weekly" ? 7 * i : 0;
    return new Date(Date.UTC(year, mo, Math.min(d, last) + offset, h, m - 330));
  });
}

export function calendarFile(times: Date[], topic: number, uid: string) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Aangan//Family time//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    "UID:" + uid + "@aangan",
    "DTSTAMP:" + compact(new Date()),
    "SUMMARY:" + (names[topic] ?? names[0]),
    "DTSTART:" + compact(times[0]),
    "DURATION:PT15M",
    ...times.slice(1).map((t) => "RDATE:" + compact(t)),
    "BEGIN:VALARM",
    "TRIGGER:-PT15M",
    "ACTION:DISPLAY",
    "DESCRIPTION:Family reminder",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ];
  return lines.join("\r\n");
}
