import { CallEditor } from "../calls/CallEditor";
import { collision, due, type Respond } from "../calls/promise";
import { type ReactNode } from "react";
import { ArrowLeftRight } from "lucide-react";
import { taskDay, taskTime, type Task, type Action } from "../../family";
import { Modal } from "../../components/ui/Modal";
import { type Popup } from "../../app/dialogs";
export function TaskDialog({
  chosen,
  tasks,
  respond,
  blocked,
  displayTask,
  close,
  person,
  available,
  act,
  setPopup,
}: {
  chosen: Task;
  tasks: Task[];
  respond: Respond;
  blocked: ReactNode;
  displayTask: (t: Task) => string;
  close: () => void;
  person: string;
  available: string[];
  act: (t: Task, action: Action, to?: string) => void;
  setPopup: (popup: Popup) => void;
}) {
  const clash = collision(
    tasks,
    chosen.id,
    person,
    due(chosen),
    !!chosen.callbackState,
  );
  return (
    <Modal blocked={blocked} title={displayTask(chosen)} onClose={close}>
      {chosen.call ? (
        <CallEditor
          task={chosen}
          tasks={tasks}
          person={person}
          respond={respond}
        />
      ) : (
        <p>
          {taskDay(chosen) === taskDay() ? "Today · " : ""}
          {taskTime(chosen)} IST · {chosen.owner || "Unassigned"}{" "}
          {chosen.done ? "· Done" : ""}
        </p>
      )}
      {clash &&
        (chosen.offer?.to === person || (!chosen.owner && !chosen.call)) && (
          <p role="status" className="slotIssue">
            You already have “{clash.title}” at this time. Ask for a different
            time.
          </p>
        )}
      {chosen.offer && (
        <p>
          {chosen.owner} is responsible until {chosen.offer.to} accepts. This
          request expires in{" "}
          {Math.max(1, Math.ceil((chosen.offer.expires - Date.now()) / 60000))}{" "}
          min.
        </p>
      )}
      <div className="row">
        {!chosen.owner && !chosen.call && (
          <button
            disabled={!!clash}
            className="primary"
            onClick={() => act(chosen, "claim")}
          >
            I’ll do it
          </button>
        )}
        {chosen.owner === person && !(chosen.call && chosen.done) && (
          <>
            {!chosen.call && (
              <button
                className="primary"
                onClick={() => act(chosen, chosen.done ? "reopen" : "complete")}
              >
                {chosen.done ? "Reopen" : "Mark done"}
              </button>
            )}
            {!chosen.done &&
              (available.length > 1 || chosen.offer) &&
              (chosen.offer ? (
                <button
                  className="outline"
                  onClick={() => act(chosen, "cancel")}
                >
                  Cancel handoff
                </button>
              ) : (
                <button
                  className="outline"
                  onClick={() => setPopup("transfer")}
                >
                  <ArrowLeftRight size={17} />
                  Hand off
                </button>
              ))}
          </>
        )}
        {chosen.offer?.to === person && (
          <>
            <button
              disabled={!!clash}
              className="primary"
              onClick={() => act(chosen, "accept")}
            >
              Accept
            </button>
            <button className="outline" onClick={() => act(chosen, "decline")}>
              Decline
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}
