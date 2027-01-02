import { parse, Problem, reply, requireThat, type Body } from "./contract.ts";

const uuid = /^[0-9a-f-]{36}$/;
const cookiePath = "; Path=/api/v1/account; HttpOnly; SameSite=Lax";
function cookie(req: Request, name: string) {
  return req.headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((v) => v.startsWith(name + "="))
    ?.slice(name.length + 1);
}
function withCookie(
  req: Request,
  res: Response,
  name: string,
  value: string,
  seconds: number,
) {
  res.headers.append(
    "Set-Cookie",
    name +
      "=" +
      value +
      cookiePath +
      "; Max-Age=" +
      seconds +
      (new URL(req.url).protocol === "https:" ? "; Secure" : ""),
  );
  return res;
}
function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
export function needsFactor(user: any, token: string) {
  if (
    !user.factors?.some(
      (f: any) => f.status === "verified" && f.factor_type === "totp",
    )
  )
    return false;
  // The identity endpoint verifies this token before reading its assurance level.
  const payload = JSON.parse(
    atob(token.split(".")[1].replaceAll("-", "+").replaceAll("_", "/")),
  );
  return payload.aal !== "aal2";
}

export function accounts(url: string, key: string, externalMail = false) {
  return async (req: Request) => {
    const { origin, pathname } = new URL(req.url);
    const op = pathname.slice("/api/v1/account/".length);
    requireThat(req.method === "POST", 405, "method_not_allowed");
    requireThat(req.headers.get("origin") === origin, 403, "forbidden");
    const body = await parse(req);
    const token = req.headers
      .get("authorization")
      ?.match(/^Bearer ([^\s,]+)$/i)?.[1];
    const send = async (
      path: string,
      data?: Body,
      auth?: string,
      method = data ? "POST" : "GET",
    ) => {
      const response = await fetch(url + "/auth/v1/" + path, {
        method,
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
        headers: {
          apikey: key,
          "Content-Type": "application/json",
          ...(auth ? { Authorization: "Bearer " + auth } : {}),
        },
        body: data ? JSON.stringify(data) : undefined,
      });
      if (response.status === 204) return {};
      const result = await response.json();
      if (!response.ok) {
        const code = result.error_code;
        if (op === "enroll" || op === "remove-factor")
          throw new Problem(400, "providerUnavailable");
        if (response.status === 429) throw new Problem(429, "slowDown");
        if (code === "signup_disabled" || code === "email_provider_disabled")
          throw new Problem(403, "closed");
        if (code === "email_not_confirmed")
          throw new Problem(403, "confirmFirst");
        if (code === "weak_password" || code === "same_password")
          throw new Problem(400, "newPasswordHint");
        if (code === "user_already_exists" && op === "signup") return {};
        if (code === "email_address_not_authorized")
          throw new Problem(503, "mailRestricted");
        if (response.status >= 500)
          throw new Problem(503, "providerUnavailable");
        throw new Problem(
          400,
          op === "login"
            ? "badLogin"
            : op === "renew"
              ? "expired"
              : op === "signup"
                ? "cannotRegister"
                : "invalidLink",
        );
      }
      return result;
    };
    const handle =
      typeof body.handle === "string" && uuid.test(body.handle)
        ? body.handle
        : "";
    const issue = (result: any, reset = false) => {
      const { access_token, refresh_token, user, expires_in, expires_at } =
        result;
      requireThat(
        !!user?.id && !!access_token && !!refresh_token,
        401,
        "expired",
      );
      const id = op === "renew" && handle ? handle : crypto.randomUUID();
      const factor = user.factors?.find(
        (f: any) => f.status === "verified" && f.factor_type === "totp",
      );
      return withCookie(
        req,
        reply({
          user: user.id,
          token: access_token,
          expires: expires_at
            ? expires_at * 1000
            : Date.now() + expires_in * 1000,
          handle: id,
          reset,
          factor: needsFactor(user, access_token) ? factor.id : null,
        }),
        "aangan-" + id,
        encodeURIComponent(refresh_token),
        86400 * 7,
      );
    };
    if (op === "options") {
      const settings = await send("settings");
      return reply({
        google: !!settings.external?.google,
        phone: !!settings.external?.phone,
        signup: !settings.disable_signup && settings.external?.email !== false,
        confirm: !settings.mailer_autoconfirm,
        externalMail: externalMail && settings.external?.email === true && settings.mailer_autoconfirm===false,
      });
    }
    if (op === "renew") {
      const refresh = handle && cookie(req, "aangan-" + handle);
      requireThat(refresh, 401, "expired");
      return issue(
        await send("token?grant_type=refresh_token", {
          refresh_token: decodeURIComponent(refresh),
        }),
      );
    }
    const password = body.password;
    const email = typeof body.email === "string" ? body.email.trim() : "";
    if (["login", "signup", "recover"].includes(op))
      requireThat(
        /^[^\s@]+@[^\s@]+$/.test(email) && email.length <= 254,
        400,
        "badLogin",
      );
    if (op === "login") {
      requireThat(typeof password === "string" && !!password, 400, "badLogin");
      return issue(
        await send("token?grant_type=password", { email, password }),
      );
    }
    if (op === "signup" || op === "password")
      requireThat(
        typeof password === "string" &&
          password.length >= 10 &&
          password.length <= 128,
        400,
        "newPasswordHint",
      );
    if (["signup", "recover", "google"].includes(op)) {
      const verifier = base64url(crypto.getRandomValues(new Uint8Array(48)));
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(verifier),
      );
      const pkce = {
        code_challenge: base64url(new Uint8Array(digest)),
        code_challenge_method: "s256",
      };
      const redirect_to = origin + "/join/";
      const next =
        op === "google"
          ? {
              redirect:
                url +
                "/auth/v1/authorize?" +
                new URLSearchParams({
                  provider: "google",
                  redirect_to,
                  ...pkce,
                }),
            }
          : await send(
              (op === "signup" ? "signup" : "recover") +
                "?redirect_to=" +
                encodeURIComponent(redirect_to),
              { email, ...(op === "signup" ? { password } : {}), ...pkce },
            );
      if (next.access_token) return issue(next);
      return withCookie(
        req,
        reply(op === "google" ? { redirect: next.redirect } : { sent: true }),
        "aangan-return",
        op + "." + verifier,
        3600,
      );
    }
    if (op === "exchange") {
      const [flow, verifier] = (cookie(req, "aangan-return") || "").split(".");
      requireThat(
        verifier && typeof body.code === "string" && !!body.code,
        400,
        "invalidLink",
      );
      const data = await send("token?grant_type=pkce", {
        auth_code: body.code,
        code_verifier: verifier,
      });
      return withCookie(
        req,
        issue(data, flow === "recover"),
        "aangan-return",
        "",
        0,
      );
    }
    if (op === "phone" || op === "sms") {
      const phone = body.phone;
      requireThat(
        typeof phone === "string" && /^\+[1-9]\d{7,14}$/.test(phone),
        400,
        "phoneHint",
      );
      if (op === "phone") {
        await send("otp", { phone, channel: "sms", create_user: true });
        return reply({ sent: true });
      }
      requireThat(
        typeof body.code === "string" && /^\d{4,10}$/.test(body.code),
        400,
        "invalidLink",
      );
      return issue(
        await send("verify", { type: "sms", phone, token: body.code }),
      );
    }
    requireThat(token, 401, "expired");
    if (op === "logout" || op === "others") {
      await send(
        "logout?scope=" + (op === "others" ? "others" : "local"),
        {},
        token,
      );
      const res = reply({ ok: true });
      return handle && op === "logout"
        ? withCookie(req, res, "aangan-" + handle, "", 0)
        : res;
    }
    const user = await send("user", undefined, token);
    if (op === "verify") {
      requireThat(
        typeof body.factor === "string" &&
          uuid.test(body.factor) &&
          typeof body.code === "string" &&
          /^\d{6}$/.test(body.code),
        400,
        "invalidLink",
      );
      const path = "factors/" + body.factor;
      const challenge = await send(path + "/challenge", {}, token);
      return issue(
        await send(
          path + "/verify",
          { challenge_id: challenge.id, code: body.code },
          token,
        ),
      );
    }
    requireThat(!needsFactor(user, token), 403, "factorRequired");
    if (op === "password") {
      await send("user", { password }, token, "PUT");
      return reply({ ok: true });
    }
    if (op === "security")
      return reply({
        factor:
          user.factors?.find(
            (f: any) => f.factor_type === "totp" && f.status === "verified",
          )?.id || null,
      });
    if (op === "enroll") {
      const data = await send(
        "factors",
        { factor_type: "totp", issuer: "Aangan" },
        token,
      );
      return reply({ factor: data.id, secret: data.totp.secret });
    }
    if (op === "remove-factor") {
      requireThat(
        typeof body.factor === "string" && uuid.test(body.factor),
        400,
        "invalidLink",
      );
      await send("factors/" + body.factor, undefined, token, "DELETE");
      return reply({ ok: true });
    }
    throw new Problem(404, "not_found");
  };
}
