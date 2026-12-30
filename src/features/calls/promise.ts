import { taskDay, type Task, taskTime } from "../../family";
import type { Writes } from "../../services/writes";

export type Response =
  | { action: "promise"; at: number }
  | { action: "confirm" | "change" }
  | { action: "finish"; note?: string };
export type Respond = (t: Task, reply: Response) => void;
export const minute = 60000;
export const india = 19800000;
export function ist(at: number) {
  return new Date(at + india).toISOString().slice(11, 16);
}
export function overdue(t: Task, now = Date.now()) {
  return (
    !!t.callbackState &&
    !t.done &&
    !!t.scheduledAt &&
    Date.parse(t.scheduledAt) <= now
  );
}
export function collision(
  tasks: Task[],
  id: string,
  person: string,
  at: number,
  callback = true,
) {
  return tasks.find(
    (t) =>
      t.id !== id &&
      !t.done &&
      t.owner === person &&
      (callback || t.callbackState) &&
      taskDay(t) === Math.floor((at + india) / 86400000) &&
      t.time === ist(at),
  );
}
export function due(t: Task) {
  return t.scheduledAt
    ? Date.parse(t.scheduledAt)
    : Date.parse(
        new Date(Date.now() + india).toISOString().slice(0, 10) +
          "T" +
          t.time +
          ":00+05:30",
      );
}
export function status(t: Task, hi = false) {
  if (t.done) return hi ? "बात हो गई" : "Spoke";
  if (!t.callbackState) return hi ? "समय तय होना बाकी है" : "Time not set";
  if (t.callbackState === "change")
    return hi ? "दूसरा समय चाहिए" : "New time requested";
  if (overdue(t)) return hi ? "समय निकल गया" : "Time passed";
  if (t.callbackState === "confirmed") return hi ? "समय पक्का है" : "Time agreed";
  return hi ? "जवाब बाकी है" : "Awaiting reply";
}
export function respondToCall(
  { live, log, finish }: Writes,
  tasks: Task[],
  person: string,
  parent: boolean,
  offline: boolean,
  hi: boolean,
): Respond {
  return (t, reply) => {
    if (!t.call || t.done || offline) return;
    if (live) {
      finish(live.save("tasks/" + t.id + "/callback", reply, t.version));
      return;
    }
    const next = { ...t };
    let event = "";
    if (reply.action === "promise") {
      if (
        parent ||
        (t.owner && t.owner !== person) ||
        reply.at <= Date.now() ||
        collision(tasks, t.id, person, reply.at)
      )
        return;
      next.time = ist(reply.at);
      next.owner = person;
      next.callbackState = "proposed";
      next.scheduledAt = new Date(reply.at).toISOString();
      delete next.offer;
      event =
        (t.callbackState ? "moved the call to " : "will call Ma at ") +
        taskTime(next) +
        " IST.";
    } else if (reply.action === "finish") {
      if (parent || t.owner !== person) return;
      next.done = true;
      next.finishedAt = new Date().toISOString();
      next.completionNote = reply.note;
      delete next.offer;
      event = "spoke with Ma.";
    } else {
      if (
        !parent ||
        !t.callbackState ||
        t.callbackState === "change" ||
        (reply.action === "confirm" && overdue(t))
      )
        return;
      next.callbackState = reply.action === "confirm" ? "confirmed" : "change";
      event =
        reply.action === "confirm"
          ? "confirmed the call time."
          : "asked for another time.";
    }
    log(
      { tasks: tasks.map((x) => (x.id === t.id ? next : x)) },
      event,
      hi ? "फ़ोन का समय अपडेट हुआ" : "Call updated",
    );
  };
}
