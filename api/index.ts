import { createStore } from "./households.ts";
import { memberId, parse, reply, requireThat, Problem } from "./contract.ts";

import { createIdentity, type Credentials } from "./identity.ts";
export function createApi(
  accounts: Credentials,
  clock: () => number = Date.now,
) {
  const dispatch = createStore();
  const identity = createIdentity(accounts);
  return async function handle(request: Request): Promise<Response> {
    try {
      const { pathname } = new URL(request.url);
      const { method } = request;
      if (pathname === "/api/v1/health" && method === "GET")
        return reply({ status: "ok", storage: "memory" });
      requireThat(pathname.startsWith("/api/v1/"), 404, "not_found");
      requireThat(
        !request.headers.has("x-demo-user"),
        400,
        "unsupported_identity_header",
      );
      requireThat(
        ["POST", "GET", "DELETE"].includes(method),
        405,
        "method_not_allowed",
      );
      if (pathname === "/api/v1/session" && method === "POST") {
        return reply(identity.signIn(await parse(request), clock()), 201);
      }
      const { session, signOut } = identity.verify(request, clock());
      if (pathname === "/api/v1/session") {
        if (method === "DELETE") {
          signOut();
          return reply({ signedOut: true });
        }
        return reply(session);
      }
      const body = method === "POST" ? await parse(request) : {};
      // The session might have expired or been revoked while reading a POST.
      if (method === "POST") identity.verify(request, clock());
      return dispatch(
        memberId(session.user),
        method,
        pathname.slice("/api/v1/".length),
        body,
        clock(),
        request.headers,
      );
    } catch (error) {
      if (error instanceof Problem)
        return reply({ error: error.message }, error.status);
      return reply({ error: "internal_error" }, 500);
    }
  };
}
