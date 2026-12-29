import {type ReactNode} from "react";
import {ArrowRight,Plus} from "lucide-react";
import {pretty,type Task,type Day} from "../../family";
import {type Live} from "../../live";
import {StoryCard} from "../../StoryCard";
import {Updates} from "../../components/feedback/Updates";
import {Postcard} from "../../features/dashboard/Postcard";
import {type Plan,type View} from "../../features/tasks/plan";
import {type Tab} from "../../app/router";
import {type Popup} from "../../app/dialogs";
export function FamilyHome({home,day,person,offline,sendLove,setPopup,suggest,reflect,shelf,chatBar,reminder,taskRow,setView,setTab,plan}:{home:Live["home"];day:Day;person:string;offline:boolean;sendLove:()=>void;setPopup:(popup:Popup)=>void;suggest:(text:string)=>void;reflect:(q:string)=>void;shelf:ReactNode;chatBar:ReactNode;reminder:ReactNode;taskRow:(t:Task)=>ReactNode;setView:(view:View)=>void;setTab:(tab:Tab)=>void;plan:Plan}){
const {tasks,behind,done,open,lists}=plan;
return (
                  <div className="homeGrid">
                    <div className="homeStories">
                      <Postcard
                        author={home?.author ?? "Ma"}
                        offline={offline}
                        day={day}
                        actor={person}
                        empty={!!home && !home.noteId}
                        locationName={home?.name ?? "Lucknow"}
                        when={
                          home?.noteDate
                            ? home.noteDate + " · " + pretty(day.stamp) + " IST"
                            : pretty(day.stamp)
                        }
                        plan={() => setPopup("together")}
                        love={() => sendLove()}
                      />
                      {shelf}
                      <StoryCard
                        hi={false}
                        parent={false}
                        offline={offline}
                        choose={(text, question) => {
                          reflect(question);
                          suggest(text);
                          setPopup("together");
                        }}
                      />
                    </div>
                    <aside className="homeSide">
                      <section className="snapshot">
                        <div className="row spread">
                          <h2>{behind ? "Open plans" : "Today’s plan"}</h2>
                          <button
                            aria-label="Add task"
                            disabled={offline}
                            className="miniAdd"
                            onClick={() => setPopup("new")}
                          >
                            <Plus size={18} /> Add task
                          </button>
                        </div>
                        {chatBar}
                        {reminder}
                        {tasks.length ? (
                          <>
                            <small>
                              {done.length} of {tasks.length} done ·{" "}
                              {open.length} unassigned
                            </small>
                            <ul>{lists.All.slice(0, 5).map(taskRow)}</ul>
                          </>
                        ) : (
                          <p>
                            Nothing planned yet. Start with a little time
                            together.
                          </p>
                        )}
                        <button
                          className="fullPlan"
                          onClick={() => {
                            setView("All");
                            setTab("Plan");
                            window.scrollTo(0, 0);
                          }}
                        >
                          See full plan
                          <ArrowRight size={16} />
                        </button>
                      </section>
                      <section className="activity">
                        <div className="row spread">
                          <h3>Family updates</h3>
                          <button
                            className="link"
                            onClick={() => {
                              setTab("Journal");
                              window.scrollTo(0, 0);
                            }}
                          >
                            View all <ArrowRight size={16} />
                          </button>
                        </div>
                        <Updates items={day.entries.slice(0, 3)} />
                      </section>
                    </aside>
                  </div>
);
}
