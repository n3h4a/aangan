import { status } from "../calls/promise";
import { Check, ChevronRight, CircleDashed, Clock3 } from "lucide-react";
import { taskTime, type Task, type Action } from "../../family";
import { Face } from "../../components/ui/Face";
export function TaskRow({
  t,
  person,
  offline,
  act,
  show,
  displayTask,
}: {
  t: Task;
  person: string;
  offline: boolean;
  act: (t: Task, action: Action, to?: string) => void;
  show: (t: Task) => void;
  displayTask: (t: Task) => string;
}) {
  const own = t.owner === person && !(t.done && t.call);
  return (
    <li key={t.id} className={"task" + (t.done ? " done" : "")}>
      {own && !t.call ? (
        <button
          className="tick"
          disabled={offline}
          aria-label={(t.done ? "Reopen " : "Complete ") + t.title}
          onClick={() => act(t, t.done ? "reopen" : "complete")}
        >
          <span>{t.done && <Check size={16} strokeWidth={3} />}</span>
        </button>
      ) : (
        <button
          className="tick passive"
          aria-label={"Details for " + t.title}
          onClick={() => show(t)}
        >
          {t.done ? (
            <span>
              <Check size={15} />
            </span>
          ) : t.owner ? (
            <Clock3 size={19} />
          ) : (
            <CircleDashed size={20} />
          )}
        </button>
      )}
      <button className="detail" onClick={() => show(t)}>
        <span className="tasktitle">
          <span>{displayTask(t)}</span>
          <small>
            <Clock3 size={14} />
            {t.call && !t.callbackState ? status(t) : taskTime(t)}
            {t.callbackState && " · " + status(t)}
            {t.offer && (
              <em>
                {" "}
                ·{" "}
                {t.offer.to === person
                  ? "Handoff for you"
                  : "Awaiting " + t.offer.to}
                {" · by "}
                {new Date(t.offer.expires).toLocaleTimeString("en-IN", {
                  hour: "numeric",
                  minute: "2-digit",
                  timeZone: "Asia/Kolkata",
                })}{" "}
                IST
              </em>
            )}
          </small>
        </span>
        <span className="owner">
          {t.owner ? (
            <>
              <Face name={t.owner} />
              {own ? "You" : t.owner}
            </>
          ) : (
            <b className="take">{t.call ? "Pick time" : "Take task"}</b>
          )}
        </span>
        <ChevronRight className="go" size={18} />
      </button>
    </li>
  );
}
