import {ChevronRight} from "lucide-react";
import {family,helpers,type Day} from "../../family";
import {type Live} from "../../live";
import {Face} from "../../components/ui/Face";
import {Updates} from "../../components/feedback/Updates";
import {type Focus} from "../../features/tasks/plan";
import {type Tab} from "../../app/router";
export default function FamilyPage({home,person,personFilter,pickPerson,available,day,switchTo,focusOn,setTab}:{home:Live["home"];person:string;personFilter:string;pickPerson:(name:string)=>void;available:string[];day:Day;switchTo:(who:string)=>void;focusOn:(focus:Focus)=>void;setTab:(tab:Tab)=>void}){
const faces = [...helpers, "Ma"] as const;
return (
          <section className="page">
            <h1>
              Our family<span>.</span>
            </h1>
            <p>
              {home ? (
                <>
                  {home.name} · <a href="/join/">Manage household</a>
                </>
              ) : (
                "Choose someone to catch up or try their side of the demo."
              )}
            </p>
            <div className="familyDetail">
              <div className="people">
                {(home?.roster ?? faces).map((name) => (
                  <button
                    key={name}
                    aria-pressed={personFilter === name}
                    onClick={() =>
                      pickPerson(personFilter === name ? "" : name)
                    }
                  >
                    <Face name={name} />
                    <span>
                      {name}
                      <small>
                        {home
                          ? available.includes(name)
                            ? "Helper"
                            : "Parent"
                          : family[name]?.place}
                      </small>
                    </span>
                  </button>
                ))}
              </div>
              {personFilter &&
                (home?.roster ?? faces).includes(personFilter) && (
                  <div>
                    <div className="row spread">
                      <h2>With {personFilter}</h2>
                      {!home && person !== personFilter && (
                        <button
                          className="primary"
                          onClick={() => switchTo(personFilter)}
                        >
                          Try as {personFilter}
                        </button>
                      )}
                    </div>
                    {available.includes(personFilter) && (
                      <button
                        className="link"
                        onClick={() => {
                          focusOn({ name: personFilter });
                          setTab("Plan");
                          window.scrollTo(0, 0);
                        }}
                      >
                        View open tasks for {personFilter}
                        <ChevronRight size={16} />
                      </button>
                    )}
                    {day.entries.some((e) => e.who === personFilter) ? (
                      <Updates
                        items={day.entries
                          .filter((e) => e.who === personFilter)
                          .slice(0, 5)}
                      />
                    ) : (
                      <p>No recent updates from {personFilter}.</p>
                    )}
                  </div>
                )}
            </div>
          </section>
);
}
