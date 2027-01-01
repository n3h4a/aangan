import { useState, useEffect } from "react";
const steps = [
  "Parent requested a call",
  "Relative proposed a time for that request",
  "Parent accepted that time",
  "Parent shared a fictional note",
  "Relative reacted to that note",
];
const devices = [
  "Android · TalkBack",
  "iPhone · VoiceOver",
  "Hindi · large text and rotation",
  "Mobile data loss and reconnect",
  "Shared phone · sign out, Back and reopen",
];
const outcomes = [
  "Unobserved",
  "Independent",
  "With help",
  "Blocked",
  "Skipped",
];
type Visit = { tasks: number[]; seconds: number | null; checks: number[] };
type Sheet = Record<number, Visit>;
function blank(): Visit {
  return {
    tasks: steps.map(() => 0),
    checks: devices.map(() => 0),
    seconds: null,
  };
}
function yes(v: number) {
  return v === 1 || v === 2;
}
function shared({ tasks: t }: Visit) {
  return (yes(t[0]) && yes(t[1])) || (yes(t[3]) && yes(t[4]));
}
export function totals(sheet: Sheet) {
  const weeks = [0, 1].map((w) =>
    Object.entries(sheet)
      .filter(([id]) => Number(id) % 2 === w)
      .map(([, v]) => v),
  );
  return weeks.map((visits) => {
    const samples = visits
      .filter((v) => yes(v.tasks[0]) && yes(v.tasks[1]) && v.seconds !== null)
      .map((v) => v.seconds!)
      .sort((a, b) => a - b);
    const n = samples.length;
    return {
      observed: visits.length,
      shared: visits.filter(shared).length,
      solo: visits.filter((v) => v.tasks.every((x) => x === 1)).length,
      median: n
        ? (samples[Math.floor(n / 2)] + samples[Math.floor((n - 1) / 2)]) / 2
        : null,
      n,
    };
  });
}
export function Review() {
  const [sheet, save] = useState<Sheet>({});
  const [slot, choose] = useState(0);
  const [week, select] = useState(0);
  const [consent, agree] = useState(false);
  const [visit, edit] = useState(blank);
  const [notice, tell] = useState("");
  const id = slot * 2 + week;
  function change(house: number, w: number) {
    choose(house);
    select(w);
    agree(false);
    edit(sheet[house * 2 + w] ?? blank());
    tell("");
  }
  useEffect(() => {
    const clear = () => {
      save({});
      edit(blank());
      agree(false);
      tell("");
    };
    window.addEventListener("pagehide", clear);
    return () => window.removeEventListener("pagehide", clear);
  }, []);
  const answered = yes(visit.tasks[0]) && yes(visit.tasks[1]);
  function reset(all: boolean) {
    if (
      !window.confirm(
        all
          ? "Clear all visits from this page?"
          : "Remove both weeks for this household?",
      )
    )
      return;
    const remaining = { ...sheet };
    delete remaining[slot * 2];
    delete remaining[slot * 2 + 1];
    save(all ? {} : remaining);
    edit(blank());
    agree(false);
    tell(all ? "Worksheet cleared." : "Both weeks removed.");
  }
  const both = Array.from({ length: 10 }, (_, i) => i * 2).filter(
    (i) => sheet[i] && sheet[i + 1] && shared(sheet[i]) && shared(sheet[i + 1]),
  ).length;
  return (
    <main className="pilStart pilReview">
      <div className="pilTop">
        <a href="./?pilot=practice">
          <img src="./sun.svg" width="30" alt="" />
          Aangan
        </a>
        <small>FIELD WORKSHEET</small>
      </div>
      <h1>Two weeks together</h1>
      <p>
        Facilitator only. Keep this sheet empty until the pilot is approved.
        Count two people on separate signed-in devices. Exclude practice rounds
        and automated tests.
      </p>
      <p>
        Use one numbered slot per household. This page keeps results in memory
        only. Leaving or refreshing clears them. Re-enter earlier counts from
        consented records when comparing weeks.
      </p>
      <div className="pilTotals">
        {totals(sheet).map((t, i) => (
          <section key={i}>
            <small>WEEK {i + 1}</small>
            <h2>
              {t.shared} / {t.observed}
            </h2>
            <p>Homes with a shared action / observed homes</p>
            <p>All five unaided · {t.solo}</p>
            <p>
              Median first reply · {t.median === null ? "—" : t.median + " sec"}{" "}
              ({t.n} timed)
            </p>
          </section>
        ))}
      </div>
      <b>
        Shared actions in both weeks · {both} {both === 1 ? "home" : "homes"}
      </b>
      <p>
        A request and reply, or a note and reaction, count once per home each
        week. Include helped pairs. Record blocked and skipped steps separately.
      </p>
      <form
        className="pilPaper"
        onSubmit={(e) => {
          e.preventDefault();
          if (!consent || !visit.tasks.some((x) => x !== 0)) return;
          save({
            ...sheet,
            [id]: { ...visit, seconds: answered ? visit.seconds : null },
          });
          agree(false);
          tell("Recorded home " + (slot + 1) + " · week " + (week + 1) + ".");
        }}
      >
        <div className="pilTop">
          <label>
            Home
            <select
              value={slot}
              onChange={(e) => change(Number(e.target.value), week)}
            >
              {Array.from({ length: 10 }, (_, i) => (
                <option key={i} value={i}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
          <label>
            Week
            <select
              value={week}
              onChange={(e) => change(slot, Number(e.target.value))}
            >
              <option value={0}>1</option>
              <option value={1}>2</option>
            </select>
          </label>
        </div>
        <p>
          {sheet[id] ? "Recorded. Updating replaces this visit." : "New visit."}{" "}
          Record before switching slots. Only choose a reply for the same
          request or note.
        </p>
        <label>
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => {
              agree(e.target.checked);
              tell("");
              if (!e.target.checked) edit(sheet[id] ?? blank());
            }}
          />
          Everyone agreed to this observation and anonymous timing. Anyone can
          stop.
        </label>
        {consent && (
          <>
            {steps.map((task, i) => (
              <label key={task}>
                {task}
                <select
                  value={visit.tasks[i]}
                  onChange={(e) =>
                    edit({
                      ...visit,
                      tasks: visit.tasks.map((x, j) =>
                        i === j ? Number(e.target.value) : x,
                      ),
                    })
                  }
                >
                  {outcomes.map((s, k) => (
                    <option key={s} value={k}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            {answered && (
              <label>
                Seconds from request to proposal, if timed
                <input
                  type="number"
                  min="0"
                  max="604800"
                  step="1"
                  value={visit.seconds ?? ""}
                  onChange={(e) =>
                    edit({
                      ...visit,
                      seconds:
                        e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </label>
            )}
            <details>
              <summary>Physical phone checks</summary>
              {devices.map((d, i) => (
                <label key={d}>
                  {d}
                  <select
                    value={visit.checks[i]}
                    onChange={(e) =>
                      edit({
                        ...visit,
                        checks: visit.checks.map((x, j) =>
                          i === j ? Number(e.target.value) : x,
                        ),
                      })
                    }
                  >
                    {["Untested", "Passed", "Failed"].map((s, k) => (
                      <option key={s} value={k}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </details>
            <button className="primary" disabled={!visit.tasks.some(Boolean)}>
              {sheet[id] ? "Update visit" : "Record visit"}
            </button>
          </>
        )}
        <p role="status">{notice}</p>
      </form>
      <details className="pilPaper">
        <summary>
          Review all recorded visits ({Object.keys(sheet).length})
        </summary>
        {Object.entries(sheet).map(([key, v]) => (
          <article key={key}>
            <b>
              Home {Math.floor(Number(key) / 2) + 1} · Week{" "}
              {(Number(key) % 2) + 1}
            </b>
            {steps.map((s, i) => (
              <p key={s}>
                {s} · {outcomes[v.tasks[i]]}
              </p>
            ))}
            {v.seconds !== null && <p>Reply · {v.seconds} sec</p>}
            {devices.map((s, i) => (
              <p key={s}>
                {s} · {["Untested", "Passed", "Failed"][v.checks[i]]}
              </p>
            ))}
          </article>
        ))}
      </details>
      <div className="pilTop">
        <button onClick={() => reset(false)}>Remove home {slot + 1}</button>
        <button onClick={() => reset(true)}>Clear worksheet</button>
      </div>
    </main>
  );
}
