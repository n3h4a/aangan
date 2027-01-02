import { persistentApi } from "../../api/persistent.ts";
import { supabase } from "../../api/hosted.ts";
import { reply } from "../../api/contract.ts";

type Bindings = {
  AANGAN_EMAIL_DELIVERY?: string;
  PREVIEW_SUPABASE_URL?: string;
  PREVIEW_SUPABASE_PUBLISHABLE_KEY?: string;
};

export async function onRequest({
  request,
  env,
}: {
  request: Request;
  env: Bindings;
}) {
  const url = env.PREVIEW_SUPABASE_URL;
  const key = env.PREVIEW_SUPABASE_PUBLISHABLE_KEY;
  if (
    !url ||
    !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) ||
    !key?.startsWith("sb_publishable_")
  ) {
    console.error("preview_unconfigured");
    return reply({ error: "preview_unavailable" }, 503);
  }
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin)
    return reply({ error: "forbidden" }, 403);
  try {
    const result = await persistentApi(supabase(url, key, env.AANGAN_EMAIL_DELIVERY === "verified"))(request);
    if (result.status >= 500) console.error("preview_upstream_error");
    return result;
  } catch {
    console.error("preview_handler_error");
    return reply({ error: "preview_unavailable" }, 503);
  }
}
