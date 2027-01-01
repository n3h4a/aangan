import { Face } from "../ui/Face";
import { clock, pretty, type Entry } from "../../family";
const indiaDay = (ms: number) => Math.floor((ms + 19800000) / 86400000);
function Recorded({ entry, hi }: { entry: Entry; hi: boolean }) {
  const at = entry.at;
  if (typeof at !== "number" || !Number.isFinite(new Date(at).valueOf()))
    return (
      <small>
        {hi ? "तारीख़ नहीं मिली" : "Date unavailable"} · {pretty(entry.time, hi)}
      </small>
    );
  const date = new Date(at);
  const delta = indiaDay(Date.now()) - indiaDay(at);
  const absolute = date.toLocaleDateString(hi ? "hi-IN" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
  const when =
    delta === 0
      ? hi
        ? "आज"
        : "Today"
      : delta === 1
        ? hi
          ? "कल"
          : "Yesterday"
        : absolute;
  return (
    <small>
      <time dateTime={date.toISOString()} title={absolute}>
        {hi ? "दर्ज हुआ" : "Recorded"} · {when} · {pretty(clock(at), hi)} IST
      </time>
    </small>
  );
}
export function Updates({
  items,
  hi = false,
}: {
  items: Entry[];
  hi?: boolean;
}) {
  return (
    <ol className="events">
      {items.map((e, i) => (
        <li key={i}>
          <Face name={e.who} />
          <div>
            <b>{e.who}</b> {e.text}
            <Recorded entry={e} hi={hi} />
          </div>
        </li>
      ))}
    </ol>
  );
}
