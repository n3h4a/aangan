import {type ReactNode} from "react";
import {type Day} from "../../family";
import {type Live} from "../../live";
import {Updates} from "../../components/feedback/Updates";
import {useJournal} from "./useJournal";
export default function JournalPage({day,shelf,home,journal}:{day:Day;shelf:ReactNode;home:Live["home"];journal:ReturnType<typeof useJournal>}){
const {kind,group,query,search,writer,filterWriter,entries}=journal;
return (
          <section className="page">
            <h1>
              Family journal<span>.</span>
            </h1>
            <p>
              {home?.name ?? "Recent activity in this demo"} · Times in India
            </p>
            {shelf}
            <div className="filters">
              {["All updates", "Notes & love", "Other activity"].map((k) => (
                <button
                  key={k}
                  aria-pressed={kind === k}
                  onClick={() => group(k)}
                >
                  {k}
                </button>
              ))}
            </div>
            <div className="journalTools">
              <input
                type="search"
                placeholder="Search family updates"
                aria-label="Search family updates"
                value={query}
                onChange={(e) => search(e.currentTarget.value)}
              />
              <select
                aria-label="Updates by"
                value={writer}
                onChange={(e) => filterWriter(e.currentTarget.value)}
              >
                <option value="">Everyone</option>
                {[...new Set(day.entries.map((e) => e.who))].map((w) => (
                  <option key={w}>{w}</option>
                ))}
              </select>
              {(writer || query || kind !== "All updates") && (
                <button
                  className="link"
                  onClick={journal.clear}
                >
                  Clear filters
                </button>
              )}
            </div>
            {entries.length ? (
              <Updates items={entries} />
            ) : (
              <p role="status">
                {day.entries.length
                  ? "No matching updates. Try another name or word."
                  : "Notes and changes to the plan will appear here."}
              </p>
            )}
          </section>
);
}
