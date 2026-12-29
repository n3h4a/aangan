import type { Task } from "../family";
export const titleLimit = 80;
export const noteLimit = 140;
export function readNote(value: string) {
  const text = value.trim();
  return text && text.length <= noteLimit ? text : null;
}
export function readTask(
  data: FormData,
  helpers: readonly string[],
): Pick<Task, "title" | "time" | "owner"> | null {
  const title = data.get("title"),
    time = data.get("time"),
    owner = data.get("owner");
  if (
    typeof title !== "string" ||
    !title.trim() ||
    title.trim().length > titleLimit ||
    typeof time !== "string" ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
    typeof owner !== "string" ||
    (owner && !helpers.includes(owner))
  )
    return null;
  return { title: title.trim(), time, owner: owner || null };
}
