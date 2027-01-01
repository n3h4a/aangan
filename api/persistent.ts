import {
  fields,
  parse,
  Problem,
  reply,
  requireThat,
  text,
  type Body,
} from "./contract.ts";
import type { Storage } from "./storage.ts";

function failure(error: unknown) {
  if (error instanceof Problem)
    return reply({ error: error.message }, error.status);
  const e = error as { code?: string; message?: string };
  if (e.code?.match(/^PT4\d\d$/))
    return reply({ error: e.message }, Number(e.code.slice(2)));
  if (e.code === "42501") return reply({ error: "not_allowed" }, 403);
  if (e.code === "23505" || e.code === "40001" || e.code === "40P01")
    return reply({ error: "conflict" }, 409);
  if (e.code?.match(/^(22|23)/)) return reply({ error: "invalid_data" }, 400);
  return reply({ error: "storage_unavailable" }, 503);
}

export function persistentApi(store: Storage) {
  return async (request: Request) => {
    try {
      const method = request.method;
      const path = new URL(request.url).pathname;
      requireThat(path.startsWith("/api/v1/"), 404, "not_found");
      requireThat(
        !request.headers.has("x-demo-user"),
        400,
        "unsupported_identity_header",
      );
      const get = method === "GET",
        post = method === "POST",
        del = method === "DELETE";
      requireThat(get || post || del, 405, "method_not_allowed");
      if (get && path === "/api/v1/health")
        return reply({ status: "ok", storage: "postgres", mode: store.mode });
      if (path.startsWith("/api/v1/account/") && store.account)
        return store.account(request).catch(failure);
      const cardPath = /^\/api\/v1\/households\/[0-9a-f-]{36}\/days$/i.test(
        path,
      );
      const bookPath = /^\/api\/v1\/households\/[0-9a-f-]{36}\/book$/i.test(
        path,
      );
      const body = post
        ? await parse(request, cardPath ? 270000 : bookPath ? 40000 : 8192)
        : {};
      if (post && path === "/api/v1/session")
        return reply(await store.login(body), 201);
      const { user, call, signOut } = await store.authorize(request);
      if (
        post &&
        path === "/api/v1/close-account" &&
        store.mode === "supabase"
      ) {
        fields(body, "confirm");
        requireThat(body.confirm === "DELETE", 400, "confirm_required");
        return reply(
          await call("aangan_close_account", { confirmation: body.confirm }),
        );
      }
      if (path === "/api/v1/session") {
        if (del) {
          await signOut();
          return reply({ signedOut: true });
        }
        return reply({ user });
      }

      const parts = path.slice("/api/v1/".length).split("/");
      const [root, id, group, item, command, offer] = parts;
      const n = parts.length;
      const h = id || null;
      const manage = (op: string, data: Body = {}, home: string | null = h) =>
        call("aangan_manage", { h: home, op, data });
      const name = () =>
        store.mode === "local"
          ? user[0].toUpperCase() + user.slice(1)
          : text(body.display, 60);
      if (root === "invitations") {
        const invitation = { invitation: id };
        if (get && n === 2)
          return reply(await manage("review", invitation, null));
        if (post && n === 3 && group === "decline")
          return reply(await manage("decline", invitation, null));
        if (post && n === 3 && group === "accept") {
          fields(body, "consent", "display");
          return reply(
            await manage(
              "accept",
              { ...invitation, consent: body.consent, display: name() },
              null,
            ),
          );
        }
        throw new Problem(404, "not_found");
      }
      requireThat(root === "households", 404, "not_found");
      if (n === 1 && get) return reply(await call("aangan_homes", {}));
      if (n === 1 && post) {
        if (store.mode === "supabase" && body.role !== undefined) {
          fields(body, "name", "display", "role");
          requireThat(
            body.role === "helper" || body.role === "parent",
            400,
            "invalid_role",
          );
          return reply(
            await call("aangan_start_home", {
              title: text(body.name, 60),
              label: name(),
              kind: body.role,
            }),
            201,
          );
        }
        fields(body, "name", "display");
        return reply(
          await manage("create", {
            name: text(body.name, 60),
            display: name(),
          }),
          201,
        );
      }
      if (n === 3 && group === "book" && post && bookPath) {
        fields(
          body,
          "op",
          "id",
          "kind",
          "version",
          "title",
          "language",
          "ingredients",
          "body",
          "aside",
          "confirm",
        );
        const { op, ...data } = body;
        requireThat(
          op === "list" || op === "save" || op === "open" || op === "delete",
          400,
          "invalid_operation",
        );
        if (op !== "list")
          requireThat(
            typeof data.id === "string" &&
              /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(data.id),
            400,
            "invalid_id",
          );
        if (op === "save" || op === "delete")
          requireThat(
            Number.isSafeInteger(data.version) && data.confirm === true,
            400,
            "invalid_page",
          );
        return reply(await call("aangan_book", { h, op, data }));
      }
      if (n === 3 && group === "days" && post && cardPath) {
        fields(
          body,
          "op",
          "id",
          "title",
          "time",
          "date",
          "kind",
          "mime",
          "bytes",
          "done",
          "confirm",
        );
        const { op, ...data } = body;
        requireThat(
          typeof op === "string" &&
            ["list", "add", "open", "delete", "tick"].includes(op),
          400,
          "invalid_action",
        );
        if (op !== "list")
          requireThat(
            typeof data.id === "string" &&
              /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(data.id),
            400,
            "invalid_id",
          );
        if (op === "add" || op === "list" || op === "tick")
          requireThat(
            typeof data.date === "string" &&
              /^\d{4}-\d{2}-\d{2}$/.test(data.date),
            400,
            "invalid_date",
          );
        return reply(await call("aangan_days", { h, op, data }));
      }
      if (n === 3 && group === "privacy" && post) {
        fields(body, "op", "id", "confirm");
        const { op, ...data } = body;
        requireThat(
          op === "review" || op === "remove" || op === "stop",
          400,
          "invalid_action",
        );
        requireThat(
          data.id === undefined ||
            (typeof data.id === "string" &&
              /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(data.id)),
          400,
          "invalid_id",
        );
        return reply(await call("aangan_privacy", { h, op, data }));
      }
      if (n === 3 && group === "alerts" && post) {
        fields(
          body,
          "op",
          "endpoint",
          "zone",
          "start",
          "end",
          "lead",
          "updates",
        );
        const { op, ...data } = body;
        requireThat(
          op === "enable" || op === "disable" || op === "status",
          400,
          "invalid_action",
        );
        return reply(await call("aangan_alert_settings", { h, op, data }));
      }
      const snapshot = () => call("aangan_snapshot", { h, exporting: false });
      if (n === 2 && get) return reply(await snapshot());
      if (n === 3 && group === "export" && get) {
        const response = reply(
          await call("aangan_snapshot", { h, exporting: true }),
        );
        response.headers.set(
          "Content-Disposition",
          'attachment; filename="aangan-household.json"',
        );
        return response;
      }
      if (n === 3 && post && group === "delete")
        return reply(await manage("delete", { confirm: body.confirm }));
      if (n === 3 && post && group === "leave")
        return reply(await manage("leave", { successor: body.successor }));
      if (n === 4 && del && group === "members")
        return reply(await manage("remove", { member: item }));
      if (group === "invitations") {
        if (n === 3 && get) return reply(await manage("invitations"));
        if (n === 4 && del)
          return reply(await manage("revoke", { invitation: item }));
        if (n === 3 && post) {
          fields(body, "role", "recipient");
          return reply(
            await manage("invite", {
              recipient: store.recipient(body.recipient),
              role: body.role,
            }),
            201,
          );
        }
      }
      const retry = request.headers.get("idempotency-key");
      const write = (op: string, data: Body) =>
        call("aangan_write", { h, op, data, retry });
      if (n === 4 && post && group === "inbox" && item === "ack") {
        fields(body, "ids");
        return reply(await write("ack", body));
      }
      if (group === "check-ins") {
        if (n === 3 && get) return reply((await snapshot()).checkIns);
        if (n === 5 && post && command === "love")
          return reply(await write("love", { checkIn: item }));
        if (n === 3 && post) {
          fields(body, "kind", ...(body.kind === "note" ? ["note"] : []));
          if (body.kind === "note") body.note = text(body.note, 140);
          return reply(await write("check-in", body), 201);
        }
      }
      requireThat(group === "tasks", 404, "not_found");
      if (get && (n === 3 || n === 4)) {
        const tasks = (await snapshot()).tasks;
        if (n === 3) return reply(tasks);
        const task = tasks.find((t: { id: string }) => t.id === item);
        requireThat(task, 404, "not_found");
        const response = reply(task);
        response.headers.set("ETag", '"' + task.version + '"');
        return response;
      }
      if (n === 3 && post) {
        fields(body, "title", "owner", "time");
        body.title = text(body.title, 80);
        return reply(await write("task", body), 201);
      }
      const version = request.headers.get("if-match");
      requireThat(version, 428, "version_required");
      requireThat(/^"[1-9]\d*"$/.test(version), 400, "invalid_version");
      const expected = Number(version.slice(1, -1));
      if (n === 4 && del)
        return reply(await write("cancel-call", { item, expected }));
      requireThat(post, 404, "not_found");
      if (n === 5 && command === "callback") {
        fields(body, "action", "at", "note");
        const op = body.action;
        requireThat(
          op === "promise" ||
            op === "confirm" ||
            op === "change" ||
            op === "finish",
          400,
          "invalid_callback",
        );
        if (op === "promise")
          requireThat(Number.isSafeInteger(body.at), 400, "invalid_time");
        else requireThat(body.at === undefined, 400, "invalid_time");
        if (body.note !== undefined)
          requireThat(op === "finish", 400, "invalid_note");
        return reply(
          await call("aangan_callback", {
            h,
            item,
            expected,
            retry,
            op,
            at_ms: body.at ?? null,
            note: body.note === undefined ? null : text(body.note, 140),
          }),
        );
      }
      const args: Body = {
        home: h,
        item,
        expected,
        retry,
        recipient: null,
        offer: null,
      };
      if (n === 5 && command === "transfers") {
        fields(body, "to");
        args.operation = "offer";
        args.recipient = body.to;
      } else if (n === 6 && command === "transfers") {
        fields(body, "action");
        requireThat(
          ["accept", "decline", "cancel"].includes(String(body.action)),
          400,
          "invalid_action",
        );
        args.operation = body.action;
        args.offer = offer;
      } else if (n === 5 && command === "actions") {
        fields(body, "action");
        requireThat(
          ["claim", "complete", "reopen"].includes(String(body.action)),
          400,
          "invalid_action",
        );
        args.operation = body.action;
      } else throw new Problem(404, "not_found");
      const result = await call("aangan_change_task", args);
      return reply(
        result,
        result.error ? 409 : args.operation === "offer" ? 201 : 200,
      );
    } catch (error) {
      return failure(error);
    }
  };
}
