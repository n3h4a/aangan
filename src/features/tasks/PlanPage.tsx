import {type ReactNode} from "react";
import {ChevronRight,Heart,Plus,X} from "lucide-react";
import {type Task} from "../../family";
import {Face} from "../../components/ui/Face";
import {views,type Plan} from "./plan";
import {usePlan} from "./usePlan";
import {type Popup} from "../../app/dialogs";
export default function PlanPage({offline,setPopup,chatBar,reminder,available,person,plan,filter,taskRow}:{offline:boolean;setPopup:(popup:Popup)=>void;chatBar:ReactNode;reminder:ReactNode;available:string[];person:string;plan:Plan;filter:ReturnType<typeof usePlan>;taskRow:(t:Task)=>ReactNode}){
const {tasks,behind,open,gaps,circle,done,lists}=plan;const {focus,focusOn,view,setView}=filter;
  const member =
    typeof focus === "object"
      ? circle.find((p) => p.name === focus.name)
      : undefined;
  const showing = focus === "gaps" ? gaps : (member?.owned ?? lists[view]);
return (
              <div className="columns">
                <section>
                  <div className="row spread">
                    <h2>{behind ? "Open plans" : "Today’s plan"}</h2>
                    <button
                      disabled={offline}
                      className="primary"
                      onClick={() => setPopup("new")}
                    >
                      <Plus size={19} />
                      Add task
                    </button>
                  </div>
                  {chatBar}
                  {reminder}
                  <div
                    className="circle"
                    role="group"
                    aria-label="See open tasks by person"
                  >
                    <button
                      aria-pressed={focus === "gaps"}
                      onClick={() =>
                        focusOn(focus === "gaps" ? undefined : "gaps")
                      }
                    >
                      <span className="life">
                        <Heart size={22} />
                      </span>
                      <b>Needs a hand</b>
                      <small>
                        {open.length} open · {gaps.length - open.length} waiting
                      </small>
                    </button>
                    {available.map((name) => {
                      const count = circle.find((c) => c.name === name)?.owned
                        .length;
                      return (
                        <button
                          key={name}
                          aria-label={"Show tasks for " + name}
                          aria-pressed={member?.name === name}
                          onClick={() =>
                            focusOn(
                              member?.name === name ? undefined : { name },
                            )
                          }
                        >
                          <Face name={name} />
                          <b>{name === person ? "You" : name}</b>
                          <small>{count} left</small>
                        </button>
                      );
                    })}
                  </div>
                  {!!tasks.length && (
                    <div className="progress">
                      <progress
                        aria-label="Tasks completed"
                        max={tasks.length}
                        value={done.length}
                      />
                      <span>
                        {done.length} of {tasks.length} done
                      </span>
                    </div>
                  )}
                  <div className="filters">
                    {views.map((v) => (
                      <button
                        key={v}
                        aria-pressed={!member && focus !== "gaps" && view === v}
                        onClick={() => setView(v)}
                      >
                        {v} <span>{lists[v].length}</span>
                      </button>
                    ))}
                  </div>

                  {(member || focus === "gaps") && (
                    <div className="scope" role="status">
                      <span>
                        {member
                          ? member.name + " · " + member.owned.length + " left"
                          : "Unclaimed tasks and handoffs waiting for a reply"}
                      </span>
                      <button
                        aria-label="Clear selection"
                        onClick={() => setView("All")}
                      >
                        <X size={18} />
                      </button>
                    </div>
                  )}
                  <ul>{showing.map(taskRow)}</ul>
                  {!tasks.length ? (
                    <p className="empty-plan">
                      No tasks yet. Choose <b>Add task</b> to plan the day.
                    </p>
                  ) : (
                    !showing.length && (
                      <p>
                        {focus === "gaps"
                          ? "Every task has a home."
                          : member
                            ? "No tasks left for " + member.name + "."
                            : "Nothing here yet."}{" "}
                        <button className="link" onClick={() => setView("All")}>
                          Show all tasks
                        </button>
                      </p>
                    )
                  )}
                </section>
                <aside className="planSide">
                  <h3>Sharing the day</h3>
                  <p>
                    Open tasks stay with their owner until the next person
                    accepts.
                  </p>
                  {circle.map(({ name, owned, pending }) => (
                    <button
                      key={name}
                      className="member"
                      onClick={() => focusOn({ name })}
                    >
                      <Face name={name} />
                      <span>
                        {name}
                        <small>
                          {owned.length} left · {pending.length} pending
                        </small>
                      </span>
                      <ChevronRight size={17} />
                    </button>
                  ))}
                </aside>
              </div>
);
}
