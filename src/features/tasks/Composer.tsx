import { useState, type FormEvent } from "react";
import { clock, taskDay, taskTime, type Helper, type Task } from "../../family";
import type { RequestDraft } from "../../ChatPlan";
import { titleLimit } from "../../lib/forms";
export function Composer({
  requestDraft,
  atSix,
  suggestion,
  together,
  person,
  helpers,
  tasks,
  save,
}: {
  requestDraft?: RequestDraft;
  atSix: boolean;
  suggestion: string;
  together?: string;
  person: Helper;
  helpers: Helper[];
  tasks: Task[];
  save: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const ideas = together
    ? [
        "Chai with " + together,
        "Video call with " + together,
        "Listen to music with " + together,
      ]
    : [
        "Pick up groceries",
        "Book a ride",
        "Call home",
        "Collect a prescription",
      ];
  const [title, rename] = useState(
    requestDraft?.title ||
      suggestion ||
      (together ? ideas[0].slice(0, titleLimit) : ""),
  );
  const [time, schedule] = useState(() =>
    requestDraft ? requestDraft.time : atSix ? "18:00" : clock(),
  );
  const [owner, assign] = useState(requestDraft ? "" : person);
  const clash =
    owner &&
    tasks.find(
      (t) =>
        !t.done &&
        taskDay(t) === taskDay() &&
        t.time === time &&
        (t.owner === owner || t.offer?.to === owner),
    );
  const duplicate = tasks.find(
    (t) =>
      !t.done && t.title.trim().toLowerCase() === title.trim().toLowerCase(),
  );
  return (
    <form onSubmit={save}>
      {requestDraft && (
        <p className="chatHint">
          The family sees the plan you save. Your message stays out.
        </p>
      )}
      <label>
        {together ? "What would you like to do?" : "What needs doing?"}
        <input
          autoFocus
          required
          name="title"
          maxLength={titleLimit}
          pattern=".*\S.*"
          placeholder="e.g. Pick up Ma’s glasses"
          value={title}
          onChange={(e) => rename(e.currentTarget.value)}
        />
      </label>
      {!requestDraft && (
        <div className="ideas">
          {ideas.map((idea) => (
            <button
              type="button"
              key={idea}
              onClick={() => rename(idea.slice(0, titleLimit))}
            >
              {idea}
            </button>
          ))}
        </div>
      )}
      {duplicate && (
        <p className="caution" role="status">
          Already planned for {taskTime(duplicate)} IST ·{" "}
          {duplicate.owner || "Unassigned"}. Save only if you need another.
        </p>
      )}
      <label>
        Today’s time (IST)
        <input
          name="time"
          required
          type="time"
          value={time}
          onChange={(e) => schedule(e.currentTarget.value)}
        />
      </label>
      {requestDraft && time && time < clock() && (
        <p className="caution">That time has already passed today in India.</p>
      )}
      <label>
        {together ? "Who’s arranging it?" : "Responsible person"}
        <select
          name="owner"
          value={owner}
          onChange={(e) => assign(e.currentTarget.value)}
        >
          <option value="">Unassigned</option>
          {helpers.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      {requestDraft && (
        <div className="quickOwner">
          <button
            type="button"
            aria-pressed={owner === person}
            onClick={() => assign(person)}
          >
            I’ll handle it
          </button>
          <button
            type="button"
            aria-pressed={!owner}
            onClick={() => assign("")}
          >
            Ask the family
          </button>
        </div>
      )}
      {owner && owner !== person ? (
        <label key={owner} className="ownerConfirm">
          <input required type="checkbox" />
          {owner} has already agreed to this.
        </label>
      ) : !owner ? (
        <p className="chatHint">
          This stays open until someone in your family takes it.
        </p>
      ) : null}
      {clash && (
        <div className="caution" role="status">
          {owner} {clash.owner === owner ? "already has" : "has a request for"}{" "}
          “{clash.title}” at this time.{" "}
          <button type="button" className="link" onClick={() => assign("")}>
            Leave unassigned
          </button>
        </div>
      )}
      <button
        className="primary"
        disabled={!!clash && clash.owner === owner && !!clash.callbackState}
      >
        {together ? "Add to today’s plan" : "Save task"}
      </button>
    </form>
  );
}
