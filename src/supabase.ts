import { createClient } from "@supabase/supabase-js";
import type { Action } from "./family.ts";

export type Plan = {
  id: string;
  name: string;
  viewer: string;
  members: { id: string; name: string; role: "helper" | "parent" }[];
  tasks: {
    id: string;
    title: string;
    version: number;
    owner: string | null;
    status: "open" | "done";
    call: boolean;
    scheduledAt: string;
    offer: { id: string; to: string; expires: string } | null;
  }[];
};

export type ChangeRequest = {
  home: string;
  item: string;
  expected: number;
  operation: Action;
  retry: string;
  recipient?: string;
  offer?: string;
};

// Each login owns its own in-memory client. Never share sessions across tabs or users.
export async function signIn(
  url: string,
  key: string,
  email: string,
  password: string,
) {
  const client = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (input, init) =>
        fetch(input, {
          ...init,
          cache: "no-store",
          signal: AbortSignal.any([
            AbortSignal.timeout(10000),
            ...(init?.signal ? [init.signal] : []),
          ]),
        }),
    },
  });
  const login = await client.auth.signInWithPassword({ email, password });
  if (login.error || !login.data.session?.expires_at)
    throw Error("Sign-in failed");
  const { data, error } = await client.auth.getUser();
  if (error || !data.user || data.user.id !== login.data.user.id) {
    await client.auth.signOut({ scope: "local" });
    throw Error("Identity verification failed");
  }
  return {
    expires: login.data.session.expires_at * 1000,
    async plans(): Promise<Plan[]> {
      const { data, error } = await client.rpc("aangan_plans");
      if (error) throw error;
      return data;
    },
    async change(request: ChangeRequest) {
      const { data, error } = await client.rpc("aangan_change_task", request);
      if (error) throw error;
      if (data.error) throw Error(data.error);
      return data as {
        id: string;
        version: number;
        owner: string | null;
        transferId: string | null;
        status: string;
      };
    },
    async signOut() {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw error;
    },
  };
}
