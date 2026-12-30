import { useState, useEffect } from "react";

export const tabs = ["Home", "Plan", "Family", "Journal"] as const;
export type Tab = (typeof tabs)[number];
const destinations: Record<Tab, string> = {
  Home: "#/home",
  Plan: "#/plan",
  Family: "#/family",
  Journal: "#/memories",
};
export function routeFor(hash: string, parent: boolean): Tab {
  if (parent) return "Home";
  return tabs.find((t) => destinations[t] === hash) ?? "Home";
}

// Keep both installation scopes intact. Fragments never go to the server.
// The existing #memories story link is distinct from the #/memories page.
export function useNavigation(parent: boolean, dismiss: () => void) {
  const [current, select] = useState<Tab>(() =>
    routeFor(location.hash, parent),
  );
  useEffect(() => {
    function restore() {
      dismiss();
      select(routeFor(location.hash, parent));
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", restore);
    return () => window.removeEventListener("hashchange", restore);
  }, [parent, dismiss]);
  function setTab(next: Tab) {
    const hash = destinations[next];
    if (location.hash !== hash) history.pushState(null, "", hash);
    select(next);
    window.scrollTo(0, 0);
  }
  return { tab: parent ? ("Home" as const) : current, setTab };
}
