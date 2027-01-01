import { useState } from "react";

// Only an explicit preference is saved. Keep the sample family separate.
export function useParentView(
  shared: boolean,
  startParent: boolean,
  practice = false,
) {
  const key = shared ? "aangan.reading" : "aangan.demo.reading";
  const query = new URLSearchParams(location.search);
  const [stored] = useState(() => {
    try {
      if (practice) return "";
      return localStorage.getItem(key) || "";
    } catch {
      return "";
    }
  });
  const [hindi, choose] = useState(
    startParent && query.has("lang")
      ? query.get("lang") === "hi"
      : stored.includes("hi"),
  );
  const [large, resize] = useState(stored.includes("large"));
  function remember(hi: boolean, big: boolean) {
    if (practice) return;
    try {
      if (!hi && !big) localStorage.removeItem(key);
      else
        localStorage.setItem(
          key,
          [hi ? "hi" : "en", big ? "large" : "regular"].join("."),
        );
    } catch {
      /* The controls work even when the browser blocks storage. */
    }
  }
  function lang(hi: boolean) {
    choose(hi);
    remember(hi, large);
    if (startParent && query.has("lang")) {
      const url = new URL(location.href);
      url.searchParams.delete("lang");
      history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
  }
  function toggleSize() {
    resize(!large);
    remember(hindi, !large);
  }
  return { hindi, large, lang, toggleSize };
}
