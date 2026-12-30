import { useState } from "react";
import { type View, type Focus } from "./plan";
export function usePlan() {
  const [focus, focusOn] = useState<Focus>();
  const [view, chooseView] = useState<View>("All");
  function setView(next: View) {
    focusOn(undefined);
    chooseView(next);
  }
  return { focus, focusOn, view, setView };
}
