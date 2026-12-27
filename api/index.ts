import { createStore } from "./households.ts";
import { memberId, parse, reply, requireThat, Problem } from "./contract.ts";

type Identify = (request: Request) => string | null | Promise<string | null>;
export function createApi(identify: Identify, clock: () => number = Date.now) {
  const dispatch = createStore();
  return async function handle(request: Request): Promise<Response> {
    try {
      const { pathname } = new URL(request.url);
      const { method } = request;
      if (pathname === "/api/v1/health" && method === "GET")
        return reply({ status: "ok", storage: "memory" });
      requireThat(pathname.startsWith("/api/v1/"), 404, "not_found");
      const actor = await identify(request);
      requireThat(actor, 401, "identity_required");
      requireThat(
        ["POST", "GET", "DELETE"].includes(method),
        405,
        "method_not_allowed",
      );
      const body = method === "POST" ? await parse(request) : {};
      return dispatch(
        memberId(actor),
        method,
        pathname.slice("/api/v1/".length),
        body,
        clock(),
      );
    } catch (error) {
      if (error instanceof Problem)
        return reply({ error: error.message }, error.status);
      return reply({ error: "internal_error" }, 500);
    }
  };
}
