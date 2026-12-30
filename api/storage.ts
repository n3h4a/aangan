import { PGlite } from "@electric-sql/pglite";
import { mkdir, readFile, readdir, writeFile, unlink } from "node:fs/promises";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { createIdentity, type Credentials } from "./identity.ts";
import { Problem, requireThat, type Body } from "./contract.ts";

export type Rpc = (name: string, args: Body) => Promise<any>;
export type Storage = {
  account?: (request: Request) => Promise<Response>;
  mode: "local" | "supabase";
  login: (
    body: Body,
  ) => Promise<{ user: string; token: string; expires: number }>;
  authorize: (
    request: Request,
  ) => Promise<{ call: Rpc; user: string; signOut: () => Promise<void> }>;
  recipient: (value: unknown) => string;
  close: () => Promise<void>;
};

export const directory = () =>
  resolve(
    process.env.AANGAN_DATA ||
      resolve(process.env.LOCALAPPDATA || homedir(), ".aangan", "local-family"),
  );

async function initialize(db: PGlite) {
  const root = new URL("../supabase/", import.meta.url);
  await db.exec(
    "create table if not exists public.local_migrations (file text primary key)",
  );
  for (const file of [
    "checks/auth.sql",
    ...(await readdir(new URL("migrations/", root)))
      .filter((f) => f.endsWith(".sql"))
      .sort()
      .map((f) => "migrations/" + f),
  ]) {
    await db.transaction(async (tx) => {
      if (
        (
          await tx.query(
            "select 1 from public.local_migrations where file=$1",
            [file],
          )
        ).rows.length
      )
        return;
      await tx.exec(await readFile(new URL(file, root), "utf8"));
      await tx.query("insert into public.local_migrations values ($1)", [file]);
    });
  }
  await db.exec(
    "insert into auth.users(email) values ('neha@aangan.test') on conflict do nothing",
  );
}

export async function embedded(
  accounts: Credentials,
  path: string,
  clock = Date.now,
  recovery?: Blob,
) {
  await mkdir(path, { recursive: true, mode: 0o700 });
  const lock = resolve(path, "server.pid");
  try {
    await writeFile(lock, String(process.pid), { flag: "wx" });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    const pid = Number(await readFile(lock, "utf8"));
    if (!Number.isSafeInteger(pid) || pid <= 0)
      throw Error("Database is opening in another process");
    try {
      process.kill(pid, 0);
      throw Error("Close the other Aangan process first");
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ESRCH") throw e;
    }
    await unlink(lock);
    await writeFile(lock, String(process.pid), { flag: "wx" });
  }
  const identity = createIdentity(accounts);
  const db = new PGlite(resolve(path, "pg"), { loadDataDir: recovery });
  const close = async () => {
    try {
      await db.close();
    } finally {
      await unlink(lock);
    }
  };
  try {
    await initialize(db);
    const users = new Map(
      (
        await db.query<{ name: string; id: string }>(
          "select split_part(email,'@',1) as name,id from auth.users",
        )
      ).rows.map((r) => [r.name, r.id]),
    );
    function recipient(value: unknown) {
      const id = typeof value === "string" && users.get(value);
      requireThat(id, 400, "unknown_account");
      return id;
    }
    const storage: Storage = {
      mode: "local",
      close,
      recipient,
      login: async (body) => identity.signIn(body, clock()),
      authorize: async (request) => {
        const { session, signOut } = identity.verify(request, clock());
        const call: Rpc = (name, args) =>
          db.transaction(async (tx) => {
            identity.verify(request, clock());
            await tx.exec("set local role authenticated");
            await tx.query(
              "select set_config('request.jwt.claim.sub',$1,true)",
              [recipient(session.user)],
            );
            // Only server-defined procedure and parameter names become identifiers.
            const keys = Object.keys(args);
            if (
              !/^aangan_[a-z_]+$/.test(name) ||
              keys.some((k) => !/^\w+$/.test(k))
            )
              throw Error("Invalid RPC");
            const params = keys.map((k, i) => k + " => $" + (i + 1)).join(",");
            const result = await tx.query<{ result: unknown }>(
              "select public." + name + "(" + params + ") as result",
              keys.map((k) => args[k]),
            );
            const value = result.rows[0].result;
            if (
              name === "aangan_manage" &&
              args.op === "invitations" &&
              Array.isArray(value)
            ) {
              const names = new Map([...users].map(([name, id]) => [id, name]));
              return value.map((invite) => ({
                ...invite,
                recipient: names.get(invite.recipient) ?? invite.recipient,
              }));
            }
            return value;
          });
        return {
          user: session.user,
          call,
          signOut: async () => {
            signOut();
          },
        };
      },
    };
    return { storage, db };
  } catch (e) {
    await close();
    throw e;
  }
}

export { supabase } from "./hosted.ts";
