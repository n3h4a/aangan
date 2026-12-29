import { useCallback, useEffect, useState, useRef } from "react";
import { initialPopup, type Popup } from "../app/dialogs";
import type { Task } from "../family";
import type { RequestDraft } from "../ChatPlan";
import type { Live } from "../live";
export function useDialogs(shared: boolean, parent: boolean) {
  const [popup, setPopup] = useState<Popup>(() =>
    initialPopup(shared, parent, location.hash),
  );
  const [chai, setChai] = useState(() => !shared && location.hash === "#chai");
  useEffect(() => {
    if (initialPopup(shared, parent, location.hash))
      history.replaceState(null, "", location.pathname + location.search);
  }, [shared, parent]);
  const [requestDraft, prepare] = useState<RequestDraft>();
  const [responding, respondTo] = useState("");
  const [forWhom, dedicate] = useState("");
  const [reflection, reflect] = useState("");
  const [suggestion, suggest] = useState("");
  const [selected, select] = useState<Task>();
  const [draft, writeDraft] = useState("");
  const dialogCycle = useRef(0);
  const close = useCallback(() => {
    dialogCycle.current++;
    respondTo("");
    prepare(undefined);
    dedicate("");
    reflect("");
    writeDraft("");
    setChai(false);
    suggest("");
    setPopup(null);
  }, []);
  // A late acknowledgement must not dismiss the next editor.
  function finish(pending: ReturnType<Live["save"]>) {
    const cycle = dialogCycle.current;
    if (pending)
      void pending.then((ok) => {
        if (ok && cycle === dialogCycle.current) close();
      });
  }
  function show(t: Task, next: Popup = "task") {
    select(t);
    setPopup(next);
  }
  return {
    requestDraft,
    prepare,
    responding,
    respondTo,
    chai,
    forWhom,
    dedicate,
    reflection,
    reflect,
    suggestion,
    suggest,
    popup,
    setPopup,
    selected,
    show,
    draft,
    writeDraft,
    close,
    finish,
  };
}
