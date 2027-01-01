export type Popup =
  | "book"
  | "days"
  | "album"
  | "ask"
  | "commit"
  | "calendar"
  | "chat"
  | "update"
  | "letters"
  | "install"
  | "profile"
  | "new"
  | "together"
  | "task"
  | "transfer"
  | "notifications"
  | "reset"
  | "note"
  | null;
export function initialPopup(
  shared: boolean,
  parent: boolean,
  hash: string,
): Popup {
  if (hash === "#/settings") return "profile";
  if (hash === "#/notifications") return "notifications";
  if (hash === "#/book") return "book";
  if (hash === "#/calendar") return "days";
  if (hash === "#/album") return "album";
  if (shared) return null;
  if (hash === "#chai") return "together";
  if (hash === "#letters") return "letters";
  if (hash === "#from-chat" && !parent) return "chat";
  if (hash === "#help" && parent) return "ask";
  if (hash === "#routine" && !parent) return "calendar";
  return null;
}
