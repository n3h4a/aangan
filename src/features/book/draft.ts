import type { PageEntry } from "./content";

export type Shelf = "live" | `demo.${string}`;
type Draft = { scope: string; saved: number; page: PageEntry };
export const lifetime = 2 * 60 * 60 * 1000;
const key = (s: Shelf) => "aangan.draft." + s;
export function clearDraft(s: Shelf) {
  try {
    sessionStorage.removeItem(key(s));
    return true;
  } catch {
    return false;
  }
}

// One working copy per tab and mode. Never persist consent or print details.
// Match the verified viewer and household, never a display name in a live home.
export function readDraft(s: Shelf, scope?: string): Draft | undefined {
  try {
    const raw = sessionStorage.getItem(key(s));
    if (!raw) return;
    const data = JSON.parse(raw) as Draft;
    const p = data?.page;
    if (
      !p ||
      typeof data.scope !== "string" ||
      (scope !== undefined && scope !== data.scope) ||
      !Number.isSafeInteger(data.saved) ||
      data.saved > Date.now() ||
      Date.now() - data.saved >= lifetime ||
      !Number.isSafeInteger(p.version) ||
      p.version < 0 ||
      typeof p.id !== "string" ||
      !/^[a-f0-9-]{36}$/i.test(p.id) ||
      !["story", "recipe"].includes(p.kind) ||
      !["en", "hi", "mr", "bn"].includes(p.language) ||
      ![p.title, p.body, p.aside, p.ingredients].every(
        (v) => typeof v === "string",
      ) ||
      p.title.length > 90 ||
      p.body.length > 4000 ||
      p.ingredients.length > 1200 ||
      p.aside.length > 260 ||
      p.sample ||
      !p.own
    ) {
      clearDraft(s);
      return;
    }
    return data;
  } catch {
    clearDraft(s);
    return;
  }
}
export function demoDrafts(reset = false) {
  try {
    for (const id of Object.keys(sessionStorage)) {
      if (id.startsWith("aangan.draft.demo.")) {
        const shelf = id.slice("aangan.draft.".length) as Shelf;
        if (reset) clearDraft(shelf);
        else readDraft(shelf);
      }
    }
  } catch {
    /* Storage is optional. */
  }
}
export function pruneDrafts(scope?: string) {
  demoDrafts();
  readDraft("live", scope);
}
export function writeDraft(s: Shelf, scope: string, page: PageEntry) {
  const saved = Date.now();
  try {
    sessionStorage.setItem(key(s), JSON.stringify({ scope, saved, page }));
    return saved;
  } catch {
    clearDraft(s);
    return 0;
  }
}
