import { taskDay, type Task, type Helper } from "./family";

// Pending invitations count when comparing plans, never as ownership.
export function coverage(
  tasks: Task[],
  helpers: Helper[],
  slot?: string,
  day = taskDay(),
) {
  return helpers
    .map((name) => {
      const owned = tasks.filter((t) => !t.done && t.owner === name);
      const pending = tasks.filter((t) => !t.done && t.offer?.to === name);
      return {
        name,
        owned,
        pending,
        clash: [...owned, ...pending].some(
          (t) => t.time === slot && taskDay(t) === day,
        ),
      };
    })
    .sort(
      (a, b) =>
        Number(a.clash) - Number(b.clash) ||
        a.owned.length + a.pending.length - b.owned.length - b.pending.length,
    );
}
