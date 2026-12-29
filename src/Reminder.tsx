import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { clock } from "./family";
import {
  names,
  frequencies,
  todayInIndia,
  dates,
  calendarFile,
} from "./reminders";
export function Reminder() {
  const [day, date] = useState(() =>
    todayInIndia(Date.now() + (clock() >= "18:00" ? 86400000 : 0)),
  );
  const [time, setTime] = useState("18:00");
  const [topic, choose] = useState(0);
  const [repeat, setRepeat] = useState("Weekly");
  const times = day && time ? dates(day, time, repeat) : [];
  const valid =
    !!times.length &&
    Number.isFinite(times[0].getTime()) &&
    times[0].getTime() > Date.now();
  const [saved, save] = useState(false);
  const format = (t: Date) =>
    t.toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    });
  return (
    <form
      className="ask"
      onChange={() => save(false)}
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid || times[0].getTime() <= Date.now()) {
          setTime(clock());
          return;
        }
        const file = new Blob(
          [calendarFile(times, topic, crypto.randomUUID())],
          { type: "text/calendar;charset=utf-8" },
        );
        const url = URL.createObjectURL(file);
        const a = document.createElement("a");
        a.href = url;
        a.download = "aangan-reminder.ics";
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 30000);
        save(true);
      }}
    >
      <p>
        For the little things that come round again. This adds nothing to the
        shared plan.
      </p>
      <label>
        Calendar title
        <select value={topic} onChange={(e) => choose(+e.target.value)}>
          {names.map((n, i) => (
            <option key={n} value={i}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <div className="datePair">
        <label>
          First date in India
          <input
            type="date"
            required
            min={todayInIndia()}
            value={day}
            onChange={(e) => date(e.target.value)}
          />
        </label>
        <label>
          Time (IST)
          <input
            type="time"
            required
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </label>
      </div>
      <label>
        Repeat
        <select value={repeat} onChange={(e) => setRepeat(e.target.value)}>
          {frequencies.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </label>
      {valid ? (
        <div className="calPreview" aria-live="polite">
          <strong>
            {times.length === 1 ? "One reminder" : "12 dates"} · India time
          </strong>
          <span>{format(times[0])}</span>
          {times.length > 1 && (
            <span>Through {format(times[times.length - 1])}</span>
          )}
          <small>
            First date on your device ·{" "}
            {times[0].toLocaleString(undefined, {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </small>
        </div>
      ) : (
        <p role="status">Choose a future date and time.</p>
      )}
      <p className="helpFine">
        Open the .ics file in your calendar to finish. It includes the title and
        times only. Check that alerts are enabled there.
      </p>
      <button className="primary" disabled={!valid || saved}>
        <CalendarDays size={18} />
        Download calendar file
      </button>
      {saved && (
        <p role="status">
          Import the file once in your calendar. Aangan won’t send a separate
          alert.
        </p>
      )}
    </form>
  );
}
