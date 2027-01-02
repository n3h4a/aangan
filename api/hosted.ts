import { accounts, needsFactor } from "./accounts.ts";
import { fields, Problem, requireThat, type Body } from "./contract.ts";
import type { Storage } from "./storage.ts";

export function supabase(url: string, key: string, externalMail = false): Storage {
  const endpoint = new URL(url);
  if (
    !key?.startsWith("sb_publishable_") ||
    endpoint.origin !== url ||
    (endpoint.protocol !== "https:" &&
      !["http://127.0.0.1:54321", "http://localhost:54321"].includes(url))
  )
    throw Error("Expected a Supabase origin and publishable key");
  const request = async (path: string, token?: string, data?: Body) => {
    const res = await fetch(url + path, {
      method: data ? "POST" : "GET",
      redirect: "error",
      headers: {
        apikey: key,
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: data ? JSON.stringify(data) : undefined,
      signal: AbortSignal.timeout(9000),
    });
    if (res.status === 204) return;
    const result = await res.json();
    if (!res.ok) {
      if (res.status === 401 || path.startsWith("/auth/"))
        throw new Problem(401, "invalid_session");
      throw { code: result.code, message: result.message };
    }
    return result;
  };
  return {
    mode: "supabase",
    account: accounts(url, key, externalMail),
    recipient: (value) => {
      requireThat(
        typeof value === "string" && /^[a-f0-9-]{36}$/i.test(value),
        400,
        "invalid_invite_address",
      );
      return value;
    },
    close: async () => {},
    async login(body) {
      fields(body, "email", "password");
      requireThat(
        typeof body.email === "string" && typeof body.password === "string",
        400,
        "invalid_credentials",
      );
      const login = await request(
        "/auth/v1/token?grant_type=password",
        undefined,
        body,
      );
      return {
        user: login.user.id,
        token: login.access_token,
        expires: login.expires_at * 1000,
      };
    },
    async authorize(req) {
      const token = req.headers
        .get("authorization")
        ?.match(/^Bearer ([^\s,]+)$/i)?.[1];
      requireThat(token, 401, "identity_required");
      const user = await request("/auth/v1/user", token);
      requireThat(user?.id, 401, "invalid_session");
      requireThat(!needsFactor(user, token), 403, "factorRequired");
      return {
        user: user.id,
        call: (name, args) => request("/rest/v1/rpc/" + name, token, args),
        signOut: () => request("/auth/v1/logout?scope=local", token, {}),
      };
    },
  };
}
