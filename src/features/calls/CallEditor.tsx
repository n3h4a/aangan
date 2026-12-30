import { useState } from "react";
import { Phone, Check } from "lucide-react";
import { pretty, taskTime, taskDay, type Task } from "../../family";
import {
  collision,
  due,
  minute,
  india,
  ist,
  status,
  type Respond,
} from "./promise";
import "./calls.css";

export function CallEditor({
  task: t,
  tasks,
  person,
  respond,
}: {
  task: Task;
  tasks: Task[];
  person: string;
  respond: Respond;
}) {
  const [editing, edit] = useState(!t.owner);
  const [closing, finish] = useState(false);
  const [note, write] = useState("");
  const [at, setAt] = useState(
    () => Math.floor(Date.now() / minute) * minute + 15 * minute,
  );
  const now = Date.now();
  const mine = t.owner === person;
  const tomorrow = Math.floor((at + india) / 86400000) > taskDay();
  const busy = collision(tasks, t.id, person, at);
  const same = !!t.callbackState && due(t) === at;
  const invalid = !at || at <= now || at > now + 86400000;
  function pick(time: string, nextDay: boolean) {
    const [hour, min] = time.split(":").map(Number);
    setAt(
      time
        ? (taskDay() + (nextDay ? 1 : 0)) * 86400000 -
            india +
            (hour * 60 + min) * minute
        : 0,
    );
  }
  return (
    <div className="promise">
      {t.owner && (
        <div className="callStamp">
          <Phone size={18} />
          <div>
            <b>
              {mine ? "You" : t.owner} · {status(t)}
            </b>
            {t.callbackState && <div>{taskTime(t)} IST</div>}
          </div>
        </div>
      )}
      {t.done && t.completionNote && (
        <p className="afterCall">{t.completionNote}</p>
      )}
      {!t.done && (!t.owner || mine) && (
        <>
          {mine && !editing && !closing && (
            <div className="row">
              <button className="primary" onClick={() => finish(true)}>
                We spoke
              </button>
              <button className="outline" onClick={() => edit(true)}>
                {t.callbackState ? "Reschedule" : "Set call time"}
              </button>
            </div>
          )}
          {editing && !closing && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!busy && !same && !invalid)
                  respond(t, { action: "promise", at });
              }}
            >
              <label htmlFor="callbackTime">
                When can you call? <small>India time</small>
              </label>
              <div className="minutePicks">
                {[15, 30, 60].map((n) => (
                  <button
                    type="button"
                    key={n}
                    aria-pressed={
                      at === Math.floor(now / minute) * minute + n * minute
                    }
                    onClick={() =>
                      setAt(
                        Math.floor(Date.now() / minute) * minute + n * minute,
                      )
                    }
                  >
                    {n === 60 ? "1 hour" : n + " min"}
                  </button>
                ))}
              </div>
              <div className="slot">
                <select
                  aria-label="Call day"
                  value={tomorrow ? "next" : "today"}
                  onChange={(e) =>
                    pick(ist(at || now), e.target.value === "next")
                  }
                >
                  <option value="today">Today</option>
                  <option value="next">Tomorrow</option>
                </select>
                <input
                  required
                  id="callbackTime"
                  type="time"
                  value={at ? ist(at) : ""}
                  onChange={(e) => pick(e.target.value, tomorrow)}
                />
              </div>
              <p
                aria-live="polite"
                className={invalid || same || busy ? "slotIssue" : ""}
              >
                {invalid
                  ? "Choose a future time within 24 hours."
                  : same
                    ? "Choose a different time."
                    : busy
                      ? "You already have “" +
                        busy.title +
                        "” at this time. Pick another minute."
                      : "You’ll call " +
                        (t.requestedBy || "Ma") +
                        (tomorrow ? " tomorrow" : " today") +
                        " at " +
                        pretty(ist(at)) +
                        " IST."}
              </p>
              {t.offer && <p>Changing the time cancels the pending handoff.</p>}
              <div className="row">
                <button
                  className="primary"
                  disabled={invalid || !!busy || same}
                >
                  {t.owner ? "Send new time" : "I’ll do it"}
                </button>
                {mine && (
                  <button
                    type="button"
                    className="outline"
                    onClick={() => edit(false)}
                  >
                    {t.callbackState ? "Keep time" : "Back"}
                  </button>
                )}
              </div>
            </form>
          )}
          {closing && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                respond(t, {
                  action: "finish",
                  note: note.trim() || undefined,
                });
              }}
            >
              <label htmlFor="afterCall">
                Leave a note for the household (optional)
              </label>
              <textarea
                id="afterCall"
                rows={3}
                maxLength={140}
                value={note}
                onChange={(e) => write(e.target.value)}
                placeholder="We caught up. Sunday lunch is on."
              />
              <small>
                Everyone in this home can read it. {note.length}/140
              </small>
              <div className="row">
                <button className="primary">
                  <Check size={17} />
                  Finish call
                </button>
                <button
                  type="button"
                  className="outline"
                  onClick={() => finish(false)}
                >
                  Back
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}
