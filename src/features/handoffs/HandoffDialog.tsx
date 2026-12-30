import { type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import {
  pretty,
  taskDay,
  taskTime,
  type Task,
  type Action,
} from "../../family";
import { coverage } from "../../coverage";

import { Face } from "../../components/ui/Face";
import { Modal } from "../../components/ui/Modal";
export function HandoffDialog({
  chosen,
  blocked,
  close,
  person,
  available,
  act,
  tasks,
}: {
  chosen: Task;
  blocked: ReactNode;
  close: () => void;
  person: string;
  available: string[];
  act: (t: Task, action: Action, to?: string) => void;
  tasks: Task[];
}) {
  return (
    <Modal blocked={blocked} title="Hand off a task" onClose={close}>
      <p>
        You’ll keep “{chosen.title}” until they accept.{" "}
        {chosen.callbackState &&
          "The call stays at " + taskTime(chosen) + " IST."}{" "}
        The request expires in an hour.
      </p>
      <p className="hint">
        People with no task at this time come first, then those with fewer tasks
        and requests. Check with them before making plans.
      </p>
      {coverage(tasks, available, chosen.time, taskDay(chosen))
        .filter(({ name }) => name !== person)
        .map(({ name: p, owned, pending, clash }) => (
          <button
            key={p}
            className="member"
            onClick={() => act(chosen, "offer", p)}
          >
            <Face name={p} />
            <span>
              <b>Ask {p}</b>
              <small className="load">
                {owned.length} left · {pending.length} pending
                {clash ? " · Also at " + pretty(chosen.time) : ""}
              </small>
            </span>
            <ArrowRight size={18} />
          </button>
        ))}
    </Modal>
  );
}
