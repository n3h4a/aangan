export type Repeat = "once" | "daily" | "weekly";
export type Kind = Repeat | "photo" | "voice";
export type Attachment = { mime: string; bytes: string };
export type Card = {
  id: string;
  date: string;
  kind: Kind;
  time?: string;
  title: string;
  by: string;
  remove: boolean;
  done?: string;
  undo: boolean;
};
export type DemoShelf = {
  items: (Card & { file?: Attachment })[];
  ticks: Record<string, string>;
};
export const istDay = (now = Date.now()) =>
  new Date(now + 19800000).toISOString().slice(0, 10);
export const shift = (date: string, n: number) =>
  new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);
export const isMedia = (kind: Kind) => kind === "photo" || kind === "voice";
export function occurs(item: Card, date: string) {
  if (isMedia(item.kind) || item.date > date) return false;
  return (
    date === item.date ||
    item.kind === "daily" ||
    (item.kind === "weekly" &&
      (Date.parse(date) - Date.parse(item.date)) % 604800000 === 0)
  );
}
export function demoList(
  shelf: DemoShelf,
  date: string,
  person: string,
): Card[] {
  return shelf.items.map(({ file, ...item }) => {
    const done = shelf.ticks[item.id + date];
    return { ...item, remove: item.by === person, done, undo: done === person };
  });
}
export const repeatName = (kind: Kind, hi: boolean) =>
  ({
    once: hi ? "एक बार" : "Once",
    daily: hi ? "हर दिन" : "Daily",
    weekly: hi ? "हर हफ़्ते" : "Weekly",
    photo: hi ? "फ़ोटो" : "Photo",
    voice: hi ? "आवाज़" : "Voice",
  })[kind];
export const dateText = (d: string, hi: boolean) =>
  new Date(d).toLocaleDateString(hi ? "hi-IN" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
