import { fields, requireThat, Problem, type Body } from "./contract.ts";

export type Credentials = ReadonlyMap<string, string>;
type Session = { user: string; expires: number };

// Only the local test server and its operator receive these per-run credentials.
export function testAccounts() {
  return new Map(
    ["anaya", "ma", "kabir", "riya", "neha"].map((name) => [
      name,
      crypto.randomUUID() as string,
    ]),
  );
}

export function createIdentity(accounts: Credentials) {
  const sessions = new Map<string, Session>();
  function signIn(body: Body, now: number) {
    fields(body, "code");
    const account = [...accounts].find(([, code]) => code === body.code);
    requireThat(account, 401, "invalid_credentials");
    for (const [token, session] of sessions)
      if (session.expires <= now) sessions.delete(token);
    const token = crypto.randomUUID();
    const session = { user: account[0], expires: now + 3600000 };
    sessions.set(token, session);
    return { ...session, token };
  }
  function verify(request: Request, now: number) {
    const auth = request.headers.get("authorization");
    const token = auth?.match(/^Bearer ([^\s,]+)$/i)?.[1];
    requireThat(token, 401, "identity_required");
    const session = sessions.get(token);
    if (!session || now >= session.expires) {
      sessions.delete(token);
      throw new Problem(401, "invalid_session");
    }
    return { session, signOut: () => sessions.delete(token) };
  }
  return { signIn, verify };
}
