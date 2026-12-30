import { status } from "../calls/promise";
import { taskTime } from "../../family";
import { ArrowLeftRight, ChevronRight, Phone } from "lucide-react";
import { type Task } from "../../family";
import { type Plan } from "../../features/tasks/plan";
export function Requests({
  plan,
  show,
  parent,
}: {
  plan: Plan;
  show: (t: Task) => void;
  parent: boolean;
}) {
  const { waiting, calls } = plan;
  if(parent||(!waiting.length&&!calls.length))return null;
  return (
    <>
      {!parent && (
        <section className="priority" aria-label="Family requests">
          {waiting.map((t) => (
            <button className="alert" key={t.id} onClick={() => show(t)}>
              <ArrowLeftRight size={18} />
              {t.owner} asked you to take over “{t.title}”
              <ChevronRight />
            </button>
          ))}
          {calls
            .filter((c) => !c.owner)
            .map((c) => (
              <button key={c.id} className="alert" onClick={() => show(c)}>
                <Phone />
                {c.requestedBy ?? "Ma"} asked for a call <ChevronRight />
              </button>
            ))}
          {calls
            .filter((c) => c.owner)
            .map((c) => (
              <button className="alert" key={c.id} onClick={() => show(c)}>
                <Phone />
                <span>
                  {c.owner} · {c.title}
                  {c.callbackState && " · " + taskTime(c) + " IST"}
                  <br />
                  {status(c)}
                </span>
                <ChevronRight />
              </button>
            ))}
        </section>
      )}
    </>
  );
}
