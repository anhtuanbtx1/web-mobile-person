import { createHmac, timingSafeEqual } from "node:crypto";

/** Rejects a captured request replayed later. Matches the spec's 300s. */
export const TOLERANCE_SECONDS = 300;

const HEADER = /^t=(\d{1,15}),v1=([0-9a-f]{64})$/;

export type VerifyResult =
  | { ok: true }
  | { ok: false; reason: "malformed" | "stale" | "mismatch" };

/**
 * Verifies `t=<unix>,v1=<hex>` over `"{t}.{rawBody}"`.
 *
 * `rawBody` must be the exact bytes received. Re-serializing the parsed JSON
 * reorders keys and drops whitespace, which changes the digest and makes every
 * signature fail — the single most common way to get this wrong.
 */
export function verifySignature(
  header: string | null,
  rawBody: string,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): VerifyResult {
  if (!header) return { ok: false, reason: "malformed" };

  const parts = HEADER.exec(header.trim());
  if (!parts) return { ok: false, reason: "malformed" };

  const timestamp = Number(parts[1]);
  const provided = parts[2];

  // Checked before the HMAC so a stale request costs no digest work.
  if (Math.abs(nowSeconds - timestamp) > TOLERANCE_SECONDS) {
    return { ok: false, reason: "stale" };
  }

  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`, "utf8")
    .digest("hex");

  // Both are 64 hex chars by construction, so the lengths always match and
  // timingSafeEqual cannot throw. A plain === would leak the digest one byte
  // at a time through response timing.
  const equal = timingSafeEqual(Buffer.from(expected), Buffer.from(provided));
  return equal ? { ok: true } : { ok: false, reason: "mismatch" };
}

/** Builds the header a sender would send. Used by the tests and the seed script. */
export function signPayload(
  rawBody: string,
  secret: string,
  timestamp = Math.floor(Date.now() / 1000),
) {
  const v1 = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`, "utf8")
    .digest("hex");
  return `t=${timestamp},v1=${v1}`;
}
