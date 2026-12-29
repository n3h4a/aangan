import type { FormEvent } from "react";
import {
  change,
  expire,
  taskDay,
  pretty,
  type Task,
  type Action,
  type Helper,
  type Day,
} from "../../family";
import type { Need } from "../../help";
import type { Writes } from "../../services/writes";
import { readTask } from "../../lib/forms";

export function taskActions(
  { live, log, finish }: Writes,
  {
    person,
    parent,
    tasks,
    available,
    offline,
    answering,
    close,
    setMessage,
    setDay,
    reviewPlan,
  }: {
    person: string;
    parent: boolean;
    tasks: Task[];
    available: string[];
    offline: boolean;
    answering?: Need;
    close: () => void;
    setMessage: (s: string) => void;
    setDay: (f: (d: Day) => Day) => void;
    reviewPlan: () => void;
  },
) {
  const home = live?.home;
  function act(t: Task, action: Action, to?: Helper) {
    if (parent) return;
    if (live) {
      const base = "tasks/" + t.id;
      if (action === "offer")
        live.save(base + "/transfers", { to: to && home?.idOf(to) }, t.version);
      else if (
        action === "accept" ||
        action === "decline" ||
        action === "cancel"
      )
        live.save(base + "/transfers/" + t.transferId, { action }, t.version);
      else live.save(base + "/actions", { action }, t.version);
      close();
      return;
    }
    try {
      const [updated, event] = change(t, action, person, to);
      log(
        { tasks: tasks.map((item) => (item.id === t.id ? updated : item)) },
        event + " “" + t.title + "”.",
        action === "offer"
          ? "Waiting for " + to + " to accept."
          : "Task updated",
      );
    } catch (e) {
      close();
      setMessage((e as Error).message);
      setDay(expire);
    }
  }
  function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = readTask(new FormData(e.currentTarget), available);
    if (!fields || offline || parent) return;
    const task: Task = { ...fields, id: crypto.randomUUID() };
    const { title } = task;
    reviewPlan();
    if (live) {
      const saving = live.save("tasks", {
        title,
        time: task.time,
        owner: task.owner ? home?.idOf(task.owner) : null,
      });
      finish(saving);
      return;
    }
    log(
      { tasks: [...tasks, task] },
      "added “" + title + "”.",
      "Added to today’s plan",
    );
  }
  function promiseHelp(time: string) {
    if (!answering || answering.plans.length || offline) return;
    if (Math.floor((answering.letter.at + 19800000) / 86400000) !== taskDay())
      return;
    const title = answering.title;
    if (live) {
      const owner = home?.idOf(person);
      if (!owner) return;
      const pending = live.save("tasks", { title, time, owner });
      finish(pending);
    } else {
      const task = {
        id: crypto.randomUUID(),
        owner: person,
        title,
        time,
        hindi: answering.topic.hi,
      };
      log(
        { tasks: [...tasks, task] },
        "agreed to help " +
          answering.letter.author +
          " at " +
          pretty(time) +
          ".",
        "Your time is in the family plan.",
      );
    }
  }
  return { act, add, promiseHelp };
}
