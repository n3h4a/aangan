export class Problem extends Error {
  status: number;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
  }
}

export function requireThat(
  condition: unknown,
  status: number,
  code: string,
): asserts condition {
  if (!condition) throw new Problem(status, code);
}
export function reply(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export type Body = Record<string, unknown>;
export function fields(body: Body, ...names: string[]) {
  requireThat(
    Object.keys(body).every((k) => names.includes(k)),
    400,
    "unknown_field",
  );
}
export function text(value: unknown, max: number) {
  requireThat(
    typeof value === "string" &&
      value.trim().length > 0 &&
      value.trim().length <= max,
    400,
    "invalid_text",
  );
  return value.trim();
}
export function memberId(value: unknown) {
  requireThat(
    typeof value === "string" && /^[a-z][a-z0-9_-]{0,31}$/.test(value),
    400,
    "invalid_member",
  );
  return value;
}

export async function parse(request: Request, limit = 8192): Promise<Body> {
  requireThat(
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ===
      "application/json",
    415,
    "json_required",
  );
  const reader = request.body?.getReader();
  requireThat(reader, 400, "invalid_json");
  const decoder = new TextDecoder();
  let raw = "",
    size = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.length;
    if (size > limit) {
      void reader.cancel();
      throw new Problem(413, "body_too_large");
    }
    raw += decoder.decode(part.value, { stream: true });
  }
  let value;
  try {
    value = JSON.parse(raw + decoder.decode());
  } catch {
    throw new Problem(400, "invalid_json");
  }
  requireThat(
    value && typeof value === "object" && !Array.isArray(value),
    400,
    "object_required",
  );
  return value;
}
