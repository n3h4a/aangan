import { type Body, reply, requireThat } from "./contract.ts";

type Result = { data: object; status: number };
type Receipt = { expires: number; signature: string; result: Result };

// One ledger per household membership. The calling store verifies access first.
export type Ledger = Map<string, Map<string, Receipt>>;

export function checkVersion(headers: Headers, current: number) {
  const value = headers.get("if-match");
  requireThat(value !== null, 428, "version_required");
  requireThat(/^"[1-9]\d*"$/.test(value), 400, "invalid_version");
  requireThat(value === '"' + current + '"', 412, "stale_version");
}

// No await between lookup, version check, mutation and recording the result.
// The in-memory store serializes this section in one Node event loop.
export function writeOnce(
  ledger: Ledger,
  actor: string,
  method: string,
  path: string,
  headers: Headers,
  body: Body,
  now: number,
  apply: () => Result,
) {
  const key = headers.get("idempotency-key");
  requireThat(key, 400, "retry_key_required");
  requireThat(/^[A-Za-z0-9._:-]{1,128}$/.test(key), 400, "invalid_retry_key");
  // Bodies for these endpoints are flat. Treat reordered fields as the same request.
  const signature = JSON.stringify([
    method,
    path,
    headers.get("if-match"),
    Object.keys(body)
      .sort()
      .map((k) => [k, body[k]]),
  ]);
  const receipts = ledger.get(actor) ?? new Map<string, Receipt>();
  for (const [id, record] of receipts)
    if (record.expires <= now) receipts.delete(id);
  const previous = receipts.get(key);
  if (previous) {
    requireThat(previous.signature === signature, 409, "retry_key_reused");
    const response = reply(previous.result.data, previous.result.status);
    response.headers.set("Idempotency-Replayed", "true");
    return response;
  }
  // Never evict a live receipt to make room for another write.
  requireThat(receipts.size < 1024, 429, "retry_capacity");
  const result = apply();
  receipts.set(key, {
    signature,
    expires: now + 86400000,
    result: structuredClone(result),
  });
  ledger.set(actor, receipts);
  return reply(result.data, result.status);
}
