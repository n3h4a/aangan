import {
  Bell,
  BookOpen,
  ChevronDown,
  House,
  UsersRound,
  CalendarDays,
  Languages,
} from "lucide-react";
import { type Live } from "../../live";
import { Face, hindiName } from "../../components/ui/Face";
import { type Plan, type View } from "../../features/tasks/plan";
import { tabs, type Tab } from "../../app/router";
import { type Popup } from "../../app/dialogs";
import { type Translate } from "../../locales";
export function Header({
  tab,
  setView,
  setTab,
  parent,
  live,
  home,
  person,
  hi,
  hindi,
  lang,
  L,
  setPopup,
  pickPerson,
  plan,
}: {
  tab: Tab;
  setView: (view: View) => void;
  setTab: (tab: Tab) => void;
  parent: boolean;
  live: Live | undefined;
  home: Live["home"];
  person: string;
  hi: boolean;
  hindi: boolean;
  lang: (value: boolean) => void;
  L: Translate;
  setPopup: (popup: Popup) => void;
  pickPerson: (name: string) => void;
  plan: Plan;
}) {
  const icons = [House, CalendarDays, UsersRound, BookOpen];
  const { waiting, request } = plan;
  return (
    <header>
      <div className="wrap bar">
        <button
          className="brand"
          onClick={() => {
            setTab("Home");
            setView("All");
            window.scrollTo(0, 0);
          }}
        >
          <img src="./sun.svg" alt="" />
          Aangan
        </button>
        {!parent && (
          <nav aria-label="Family navigation">
            {tabs.map((name, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={name}
                  aria-current={tab === name ? "page" : undefined}
                  onClick={() => {
                    setView("All");
                    if (name === "Family")
                      pickPerson(home?.author ?? (live ? person : "Ma"));
                    setTab(name);
                    window.scrollTo(0, 0);
                  }}
                >
                  <Icon size={18} />
                  {name}
                </button>
              );
            })}
          </nav>
        )}
        <div className="row controls">
          {parent ? (
            <button
              className="quiet"
              lang={hi ? "en" : "hi"}
              onClick={() => lang(!hindi)}
            >
              <Languages size={19} />
              {hi ? "English" : "हिन्दी"}
            </button>
          ) : null}
          {(!parent || home) && (
            <button
              className="icon bell"
              aria-label={L("notifications")}
              onClick={() => setPopup("notifications")}
            >
              <Bell size={21} />
              {(home
                ? home.unread.length > 0
                : waiting.length > 0 || (request && !request.owner)) && <i />}
            </button>
          )}
          <button
            aria-label={live ? L("householdSettings") : L("switchDemoProfile")}
            className="switch"
            onClick={() => setPopup("profile")}
          >
            <Face name={person} />
            <b>{hi ? hindiName(person) : person}</b>
            <ChevronDown size={16} />
          </button>
        </div>
      </div>
    </header>
  );
}
