import { Face } from "../ui/Face";
import { pretty, type Entry } from "../../family";
export function Updates({ items }: { items: Entry[] }) {
  return (
    <ol className="events">
      {items.map((e, i) => (
        <li key={i}>
          <Face name={e.who} />
          <div>
            <b>{e.who}</b> {e.text}
            <small>{pretty(e.time)}</small>
          </div>
        </li>
      ))}
    </ol>
  );
}
