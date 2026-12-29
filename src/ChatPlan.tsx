import { useState } from "react";
import {
  ArrowRight,
  MessagesSquare,
  Copy,
  Share2,
  Check,
  UsersRound,
} from "lucide-react";
import { fromMessage, examples, summaryLine, localTitle } from "./groupPlan";
import { taskTime, type Task } from "./family";
import "./chatPlan.css";

export function ChatBar({
  start,
  update,
  disabled,
  empty,
}: {
  start: () => void;
  update: () => void;
  disabled: boolean;
  empty: boolean;
}) {
  return (
    <div className="chatBar">
      <button disabled={disabled} onClick={start}>
        <MessagesSquare size={18} />
        From a message
      </button>
      <button disabled={disabled || empty} onClick={update}>
        <Share2 size={17} />
        Family update
      </button>
    </div>
  );
}

export type RequestDraft = { title: string; time: string };

export function OneMessage({ review }: { review: (d: RequestDraft) => void }) {
  const [raw, edit] = useState("");
  const parsed = fromMessage(raw);
  return (
    <div className="chatDraft">
      <div className="chatExample">
        <b>Try an example or paste one request.</b>
        <span>Aangan reads only this line, on this device.</span>
      </div>
      <div className="chatSamples">
        {examples.map((example) => (
          <button key={example} onClick={() => edit(example)}>
            {example}
            <ArrowRight size={16} />
          </button>
        ))}
      </div>
      <label>
        One message · English, Hindi or Hinglish
        <textarea
          autoComplete="off"
          spellCheck={false}
          rows={2}
          maxLength={500}
          value={raw}
          onChange={(e) => edit(e.target.value)}
          placeholder="Aaj shaam 6 baje…"
        />
      </label>
      <div className="chatHint" role="status">
        {parsed.later
          ? "This sounds like a different day. Aangan only schedules for today. Check the date with your family first."
          : !raw.trim()
            ? "Only the plan you review and save goes to your household."
            : !parsed.title
              ? "I couldn’t pick one clear request. Type the task yourself on the next screen."
              : parsed.title +
                " · " +
                (parsed.time
                  ? parsed.time + " IST"
                  : "Choose a time in the next step")}
      </div>
      <button
        className="primary"
        disabled={!raw.trim() || parsed.later}
        onClick={() => review({ title: parsed.title, time: parsed.time })}
      >
        Review for today <ArrowRight size={17} />
      </button>
    </div>
  );
}

export function FamilyUpdate({
  tasks,
  offline,
}: {
  tasks: Task[];
  offline: boolean;
}) {
  const [picked, set] = useState<string[]>([]);
  const [hi, hindi] = useState(false);
  const [status, tell] = useState("");
  const [stamp, refresh] = useState(() => Date.now());
  const token = (t: Task) =>
    JSON.stringify([
      t.id,
      t.version,
      t.title,
      t.owner,
      t.time,
      t.done,
      t.offer?.to,
    ]);
  const selected = tasks.filter((t) => picked.includes(token(t)));
  const lines = selected.map((t) => summaryLine(t, hi));
  const preview = [
    (hi ? "घर की बात · " : "Family update · ") +
      new Date(stamp).toLocaleString(hi ? "hi-IN" : "en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Kolkata",
      }) +
      " IST",
    ...lines.map((line) => "• " + line),
  ].join("\n");
  const share = typeof navigator.share === "function";
  const copy = !!navigator.clipboard?.writeText;
  async function send(native: boolean) {
    if (!lines.length || offline) return;
    tell("");
    try {
      if (native) await navigator.share({ text: preview });
      else {
        await navigator.clipboard.writeText(preview);
        tell("Copied. Paste the update into the right family chat.");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        tell("Select the preview and copy it manually.");
    }
  }
  return (
    <div className="updateSheet">
      <p>Pick the errands to share. Check the preview before sending.</p>
      <div className="chatBar">
        <button
          aria-pressed={!hi}
          onClick={() => {
            hindi(false);
            tell("");
            refresh(Date.now());
          }}
        >
          English
        </button>
        <button
          aria-pressed={hi}
          onClick={() => {
            hindi(true);
            tell("");
            refresh(Date.now());
          }}
        >
          हिन्दी
        </button>
      </div>
      <div className="planChoices">
        {tasks.map((t) => (
          <label key={t.id}>
            <input
              type="checkbox"
              checked={picked.includes(token(t))}
              onChange={(e) => {
                set(
                  e.target.checked
                    ? [...picked, token(t)]
                    : picked.filter((id) => id !== token(t)),
                );
                tell("");
                refresh(Date.now());
              }}
            />
            <span>
              {localTitle(t, hi)}
              <small>
                {taskTime(t, hi)} ·{" "}
                {t.done
                  ? hi
                    ? "हो गया"
                    : "Done"
                  : t.owner || (hi ? "अभी तय नहीं" : "Still open")}
              </small>
            </span>
          </label>
        ))}
      </div>
      {selected.length !== picked.length && (
        <button className="link" onClick={() => set(selected.map(token))}>
          Plan changed. Clear outdated choices
        </button>
      )}
      {lines.length > 0 && (
        <div className="previewChat" lang={hi ? "hi" : "en"}>
          <b>
            <UsersRound size={17} />
            {hi ? "भेजने से पहले देख लें" : "Check before sharing"}
          </b>
          <div dir="auto">{preview}</div>
        </div>
      )}
      {offline && (
        <p role="alert">Reconnect to check the latest plan before sharing.</p>
      )}
      <div className="bookTools">
        {copy && (
          <button
            className="outline"
            disabled={!lines.length || offline}
            onClick={() => send(false)}
          >
            <Copy size={17} />
            Copy update
          </button>
        )}
        {share && (
          <button
            className="primary"
            disabled={!lines.length || offline}
            onClick={() => send(true)}
          >
            <Share2 size={17} />
            Choose app
          </button>
        )}
        {!copy && !share && "Select the preview to copy it manually."}
      </div>
      <small className="chatHint" role="status">
        {status ? (
          <>
            <Check size={15} />
            {status}
          </>
        ) : (
          "This is a snapshot. It won’t change in chat when the plan changes."
        )}
      </small>
    </div>
  );
}
