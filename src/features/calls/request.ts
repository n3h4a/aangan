import { clock, type Task } from "../../family";
import type { Writes } from "../../services/writes";
import type { Translate } from "../../locales";
export function callRequest(
  { live, log }: Writes,
  request: Task | undefined,
  tasks: Task[],
  L: Translate,
) {
  return function call() {
    if (
      request?.owner &&
      !window.confirm(L("cancelPromisedCall", { owner: request.owner }))
    )
      return;
    if (live) {
      if (request) live.save("tasks/" + request.id, undefined, request.version);
      else live.save("check-ins", { kind: "call" });
      return;
    }
    if (request)
      log(
        { tasks: tasks.filter((t) => t !== request) },
        "cancelled the call request.",
        L("requestCancelled"),
      );
    else
      log(
        {
          tasks: [
            ...tasks,
            {
              id: crypto.randomUUID(),
              call: true,
              requestedBy: "Ma",
              scheduledAt: new Date().toISOString(),
              title: "Call Ma",
              hindi: "माँ को फ़ोन करना",
              owner: null,
              time: clock(),
            },
          ],
        },
        "asked for a call.",
        L("requestAddedToTheDemo"),
      );
  };
}
