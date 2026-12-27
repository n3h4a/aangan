import { change, type Task, type Action } from "../src/family.ts";
import { type Ledger, checkVersion, writeOnce } from "./retries.ts";
import {
  type Body,
  fields,
  memberId,
  text,
  requireThat,
  Problem,
  reply,
} from "./contract.ts";

type Role = "helper" | "parent";
type Invite = {
  id: string;
  householdId: string;
  recipient: string;
  role: Role;
  expires: number;
};
type CheckIn = {
  id: string;
  kind: "okay" | "note" | "call";
  at: number;
  actor: string;
  note?: string;
  taskId?: string;
  hearts?: string[];
};
type Item = Task<string> & {
  version: number;
  transferId?: string;
  requestedBy?: string;
};
type Home = {
  id: string;
  name: string;
  admin: string;
  members: Map<string, Role>;
  tasks: Map<string, Item>;
  ledger: Ledger;
  checkIns: CheckIn[];
  events: {
    id: string;
    actor: string;
    text: string;
    at: number;
    readBy: Set<string>;
  }[];
};
function nameOf(id: string) {
  return id.charAt(0).toUpperCase() + id.slice(1);
}
function record(home: Home, actor: string, text: string, at: number) {
  home.events.unshift({
    id: uuid(),
    actor,
    text,
    at,
    readBy: new Set([actor]),
  });
  if (home.events.length > 100) home.events.pop();
}
function uuid() {
  return crypto.randomUUID();
}
function removeMember(home: Home, member: string) {
  home.members.delete(member);
  home.ledger.delete(member);
  for (const task of home.tasks.values()) {
    if (task.done) continue;
    if (task.requestedBy === member) {
      home.tasks.delete(task.id);
      continue;
    }
    if (task.owner === member || task.offer?.to === member) {
      task.version++;
      delete task.offer;
      delete task.transferId;
      if (task.owner === member) task.owner = null;
    }
  }
}
function clearExpired(home: Home, now: number) {
  for (const item of home.tasks.values()) {
    if (item.offer && item.offer.expires <= now) {
      item.version++;
      delete item.offer;
      delete item.transferId;
    }
  }
}
function snapshot(home: Home, actor: string) {
  return {
    viewer: actor,
    events: home.events.map(({ readBy, ...event }) => ({
      ...event,
      read: readBy.has(actor),
    })),
    id: home.id,
    name: home.name,
    admin: home.admin,
    members: Object.fromEntries(home.members),
    tasks: [...home.tasks.values()],
    checkIns: home.checkIns,
  };
}
function checkIn(home: Home, actor: string, body: Body, now: number) {
  const kind = body.kind;
  requireThat(
    kind === "okay" || kind === "note" || kind === "call",
    400,
    "invalid_kind",
  );
  fields(body, "kind", ...(kind === "note" ? ["note"] : []));
  const entry: CheckIn = { id: uuid(), kind, actor, at: now };
  if (kind === "note") entry.note = text(body.note, 140);
  if (kind === "call") {
    const existing = [...home.tasks.values()].some(
      (t) => t.requestedBy === actor && t.call && !t.done,
    );
    requireThat(!existing, 409, "call_pending");
    const time = new Date(now).toLocaleTimeString("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
    });
    const task: Item = {
      id: uuid(),
      version: 1,
      time,
      owner: null,
      title: "Call " + nameOf(actor),
      requestedBy: actor,
      call: true,
    };
    home.tasks.set(task.id, task);
    entry.taskId = task.id;
  }
  home.checkIns.unshift(entry);
  record(
    home,
    actor,
    kind === "call"
      ? "asked for a call."
      : kind === "note"
        ? "left a note for the family."
        : "checked in.",
    now,
  );
  return { data: entry, status: 201 };
}
function createTask(home: Home, body: Body, actor: string, now: number) {
  fields(body, "title", "time", "owner");
  const title = text(body.title, 80);
  const time = body.time;
  requireThat(
    typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time),
    400,
    "invalid_time",
  );
  const owner = body.owner == null ? null : memberId(body.owner);
  requireThat(
    owner === null || home.members.get(owner) === "helper",
    400,
    "invalid_owner",
  );
  const task: Item = { id: uuid(), version: 1, title, time, owner };
  home.tasks.set(task.id, task);
  record(home, actor, "added “" + title + "”.", now);
  return { data: task, status: 201 };
}
function transition(
  home: Home,
  task: Item,
  actor: string,
  action: Action,
  now: number,
  to?: string,
) {
  if (action === "accept" || action === "decline") {
    requireThat(task.offer?.to === actor, 403, "recipient_only");
  } else if (action !== "claim") {
    requireThat(task.owner === actor, 403, "owner_only");
  }
  let updated: Item;
  try {
    const [next, event] = change(task, action, actor, to, now);
    updated = { ...next, version: task.version + 1 };
    const description =
      to && action === "offer"
        ? "asked " + nameOf(to) + " to take over"
        : event;
    record(home, actor, description + " “" + task.title + "”.", now);
  } catch {
    throw new Problem(409, "task_conflict");
  }
  if (action === "offer") updated.transferId = uuid();
  if (!updated.offer) delete updated.transferId;
  home.tasks.set(task.id, updated);
  return { data: updated, status: action === "offer" ? 201 : 200 };
}

// One store per server or test. A request mutates state synchronously after JSON parsing.
export function createStore() {
  const homes = new Map<string, Home>();
  const invites = new Map<string, Invite>();
  function dispatch(
    actor: string,
    method: string,
    path: string,
    body: Body,
    now: number,
    headers: Headers,
  ) {
    const post = method === "POST";
    const parts = path.split("/");
    const [root, id, resource, resourceId, operation, transferId] = parts;
    const count = parts.length;
    if (root === "invitations") {
      const invite = invites.get(id);
      requireThat(invite && invite.recipient === actor, 404, "not_found");
      if (now >= invite.expires) {
        invites.delete(id);
        throw new Problem(410, "invite_expired");
      }
      const home = homes.get(invite.householdId)!;
      if (count === 2 && method === "GET") {
        return reply({
          name: home.name,
          admin: home.admin,
          role: invite.role,
          expires: invite.expires,
        });
      }
      requireThat(count === 3 && post, 404, "not_found");
      if (resource === "decline") {
        fields(body);
        invites.delete(id);
        return reply({ declined: true });
      }
      requireThat(resource === "accept", 404, "not_found");
      fields(body, "consent");
      requireThat(body.consent === true, 400, "consent_required");
      requireThat(!home.members.has(actor), 409, "already_joined");
      invites.delete(id);
      home.members.set(actor, invite.role);
      clearExpired(home, now);
      return reply(snapshot(home, actor));
    }
    requireThat(root === "households", 404, "not_found");
    if (count === 1) {
      if (method === "GET")
        return reply(
          [...homes.values()]
            .filter((h) => h.members.has(actor))
            .map(({ id, name }) => ({ id, name })),
        );
      requireThat(post, 405, "method_not_allowed");
      fields(body, "name");
      const home: Home = {
        id: uuid(),
        name: text(body.name, 60),
        admin: actor,
        members: new Map([[actor, "helper"]]),
        tasks: new Map(),
        ledger: new Map(),
        checkIns: [],
        events: [],
      };
      homes.set(home.id, home);
      return reply(snapshot(home, actor), 201);
    }
    const home = homes.get(id);
    requireThat(home && home.members.has(actor), 404, "not_found");
    clearExpired(home, now);
    if (count === 2 && method === "GET") return reply(snapshot(home, actor));
    if (count === 4 && resource === "inbox" && resourceId === "ack" && post) {
      fields(body, "ids");
      const ids = body.ids;
      requireThat(
        Array.isArray(ids) &&
          ids.length > 0 &&
          ids.length <= 100 &&
          ids.every((id) => typeof id === "string"),
        400,
        "invalid_ids",
      );
      const selected = new Set(ids);
      for (const event of home.events)
        if (selected.has(event.id)) event.readBy.add(actor);
      return reply({ acknowledged: true });
    }
    if (
      count === 5 &&
      resource === "check-ins" &&
      operation === "love" &&
      post
    ) {
      requireThat(home.members.get(actor) === "helper", 403, "helper_only");
      fields(body);
      const note = home.checkIns.find(
        (c) => c.id === resourceId && c.kind !== "call",
      );
      requireThat(note, 404, "not_found");
      note.hearts ??= [];
      if (!note.hearts.includes(actor)) {
        note.hearts.push(actor);
        record(home, actor, "sent love to " + nameOf(note.actor) + ".", now);
      }
      return reply({ sent: true });
    }
    if (count === 3 && resource === "leave" && post) {
      if (home.admin === actor) {
        if (home.members.size > 1) {
          fields(body, "successor");
          const next = memberId(body.successor);
          requireThat(
            next !== actor && home.members.has(next),
            400,
            "invalid_successor",
          );
          home.admin = next;
        } else {
          fields(body);
          homes.delete(id);
        }
        // A new administrator must approve any new invitations.
        for (const invite of invites.values())
          if (invite.householdId === id) invites.delete(invite.id);
      } else fields(body);
      removeMember(home, actor);
      return reply({ left: id });
    }
    if (count === 4 && resource === "members" && method === "DELETE") {
      requireThat(home.admin === actor, 403, "admin_only");
      requireThat(resourceId !== actor, 409, "use_leave");
      requireThat(home.members.has(resourceId), 404, "not_found");
      removeMember(home, resourceId);
      return reply({ removed: resourceId });
    }
    if (count === 4 && resource === "invitations" && method === "DELETE") {
      requireThat(home.admin === actor, 403, "admin_only");
      requireThat(
        invites.get(resourceId)?.householdId === id,
        404,
        "not_found",
      );
      invites.delete(resourceId);
      return reply({ revoked: resourceId });
    }
    if (count === 3 && resource === "tasks" && method === "GET")
      return reply([...home.tasks.values()]);
    if (count === 3 && resource === "check-ins" && method === "GET")
      return reply(home.checkIns);
    if (count === 3 && resource === "invitations" && method === "GET") {
      requireThat(home.admin === actor, 403, "admin_only");
      return reply(
        [...invites.values()]
          .filter((i) => i.householdId === id && i.expires > now)
          .map((i) => ({ ...i, link: "/join/#" + i.id })),
      );
    }
    if (count === 3 && resource === "invitations" && post) {
      requireThat(home.admin === actor, 403, "admin_only");
      fields(body, "recipient", "role");
      const recipient = memberId(body.recipient),
        role = body.role;
      requireThat(role === "helper" || role === "parent", 400, "invalid_role");
      requireThat(!home.members.has(recipient), 409, "already_joined");
      for (const existing of invites.values()) {
        if (existing.householdId === id && existing.recipient === recipient)
          invites.delete(existing.id);
      }
      const invite: Invite = {
        id: uuid(),
        householdId: id,
        recipient,
        role,
        expires: now + 86400000,
      };
      invites.set(invite.id, invite);
      return reply({ ...invite, link: "/join/#" + invite.id }, 201);
    }
    if (count === 3 && resource === "check-ins" && post) {
      requireThat(home.members.get(actor) === "parent", 403, "parent_only");
      return writeOnce(
        home.ledger,
        actor,
        method,
        path,
        headers,
        body,
        now,
        () => checkIn(home, actor, body, now),
      );
    }
    requireThat(resource === "tasks", 404, "not_found");
    if (count === 4 && method === "GET") {
      const task = home.tasks.get(resourceId);
      requireThat(task, 404, "not_found");
      const result = reply(task);
      result.headers.set("ETag", '"' + task.version + '"');
      return result;
    }
    requireThat(post || method === "DELETE", 405, "method_not_allowed");
    return writeOnce(
      home.ledger,
      actor,
      method,
      path,
      headers,
      body,
      now,
      () => {
        const helper = home.members.get(actor) === "helper";
        if (count === 3 && post) {
          requireThat(helper, 403, "helper_only");
          return createTask(home, body, actor, now);
        }
        const task = home.tasks.get(resourceId);
        requireThat(task, 404, "not_found");
        checkVersion(headers, task.version);
        if (count === 4 && method === "DELETE") {
          requireThat(
            task.call && task.requestedBy === actor,
            403,
            "requester_only",
          );
          requireThat(!task.done, 409, "task_conflict");
          home.tasks.delete(task.id);
          record(home, actor, "cancelled the call request.", now);
          return { data: { cancelled: task.id }, status: 200 };
        }
        requireThat(post, 405, "method_not_allowed");
        requireThat(helper, 403, "helper_only");
        if (count === 5 && operation === "actions") {
          fields(body, "action");
          const action = body.action;
          requireThat(
            action === "claim" || action === "complete" || action === "reopen",
            400,
            "invalid_action",
          );
          return transition(home, task, actor, action, now);
        }
        if (operation === "transfers") {
          if (count === 5) {
            fields(body, "to");
            const to = memberId(body.to);
            requireThat(
              to !== actor && home.members.get(to) === "helper",
              400,
              "invalid_recipient",
            );
            return transition(home, task, actor, "offer", now, to);
          }
          if (count === 6) {
            fields(body, "action");
            const action = body.action;
            requireThat(
              action === "accept" ||
                action === "decline" ||
                action === "cancel",
              400,
              "invalid_action",
            );
            requireThat(task.transferId === transferId, 409, "transfer_closed");
            return transition(home, task, actor, action, now);
          }
        }
        throw new Problem(404, "not_found");
      },
    );
  }
  return dispatch;
}
