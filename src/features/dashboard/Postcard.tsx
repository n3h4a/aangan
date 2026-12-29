import { Face } from "../../components/ui/Face";
import { Heart, CalendarDays } from "lucide-react";
import { Mishti } from "../../Mishti";
import { Terrace } from "../../Terrace";
import type { Person, Helper, Day } from "../../family";
export function Postcard({
  author,
  day,
  actor,
  offline,
  love,
  plan,
  empty,
  locationName,
  when,
}: {
  author: Person;
  day: Day;
  actor: Helper;
  offline: boolean;
  love: () => void;
  plan: () => void;
  empty: boolean;
  locationName: string;
  when: string;
}) {
  const sent = day.hearts.includes(actor);
  const others = day.hearts.filter((name) => name !== actor);
  return (
    <section className="postcard" aria-label="A moment from home">
      <div className="panorama">
        <Terrace />
        <Mishti loved={sent} />
      </div>
      <div className="letter">
        {empty ? (
          <>
            <h2>A little time together</h2>
            <p>
              Make a plan for a call or a cup of chai. The next family note will
              appear here.
            </p>
          </>
        ) : (
          <>
            <div className="byline">
              <Face name={author} />
              <div>
                <b>From {author}</b>
                <small>
                  {locationName} · {when}
                </small>
              </div>
            </div>
            <blockquote dir="auto">{day.note}</blockquote>
          </>
        )}
        <div className="respond">
          {!empty && (
            <button className="love" onClick={love} disabled={sent || offline}>
              <Heart size={18} fill={sent ? "currentColor" : "none"} />
              {sent ? "Love sent" : "Send love"}
            </button>
          )}
          <button className="together" disabled={offline} onClick={plan}>
            <CalendarDays size={17} />
            Make time together
          </button>
        </div>
        {!empty && others.length > 0 && (
          <small className="wishes">
            {others.join(", ")} sent love{sent ? " too" : ""} ♥
          </small>
        )}
      </div>
    </section>
  );
}
