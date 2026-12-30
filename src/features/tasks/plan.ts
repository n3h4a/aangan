import { taskDay, type Task } from "../../family";
import { coverage } from "../../coverage";
export const views = ["All", "Mine", "Unassigned", "Done"] as const;
export type View = (typeof views)[number];
export type Focus = { name: string } | "gaps" | undefined;
export function buildPlan(
  source: Task[],
  available: string[],
  person: string,
  onlyOwnCalls: boolean,
) {
  const tasks = [...source].sort(
    (a, b) => taskDay(a) - taskDay(b) || a.time.localeCompare(b.time),
  );
  const behind = tasks.some((t) => !t.done && taskDay(t) !== taskDay());
  const mine = tasks.filter((t) => t.owner === person && !t.done);
  const waiting = tasks.filter((t) => t.offer?.to === person);
  const open = tasks.filter((t) => !t.owner);
  const done = tasks.filter((t) => t.done);
  const calls = tasks.filter(
    (t) => t.call && !t.done && (!onlyOwnCalls || t.requestedBy === person),
  );
  const request = calls.find((t) => !t.owner) ?? calls[0];
  const lists = {
    All: [...tasks.filter((t) => !t.done), ...done],
    Mine: mine,
    Unassigned: open,
    Done: done,
  };
  const circle = coverage(tasks, available);
  const gaps = tasks.filter((t) => !t.done && (!t.owner || t.offer));
  return {
    tasks,
    behind,
    waiting,
    open,
    done,
    calls,
    request,
    lists,
    circle,
    gaps,
  };
}
export type Plan = ReturnType<typeof buildPlan>;
