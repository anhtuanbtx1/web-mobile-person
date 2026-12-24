import { NextResponse } from "next/server";
import { transactionEventSchema, toFieldErrors, type FieldError } from "@/lib/webhook/schema";
import { verifySignature } from "@/lib/webhook/signature";
import { appendEvent } from "@/lib/webhook/store";
import { HAS_WRITABLE_STORE } from "@/lib/wallet/runtime";

// Node runtime: the signature check needs node:crypto's timingSafeEqual, and
// the store writes to the filesystem.
export const runtime = "nodejs";
// Never cached or prerendered — every delivery must reach the handler.
export const dynamic = "force-dynamic";

const MAX_BYTES = 64 * 1024;

type ErrorCode =
  | "invalid_payload"
  | "invalid_signature"
  | "payload_too_large"
  | "unsupported_media_type"
  | "storage_unavailable";

function fail(
  status: number,
  code: ErrorCode,
  message: string,
  details?: FieldError[],
) {
  return NextResponse.json({ error: { code, message, ...(details && { details }) } }, { status });
}

export async function POST(request: Request) {
  // Checked first, before the signature: on a read-only deployment there is
  // nothing to store, so accepting the delivery would be a lie and a sender
  // would never learn its events were dropped. 501 (not 503) because
  // retrying will not help — this needs a durable store, not patience.
  if (!HAS_WRITABLE_STORE) {
    return fail(
      501,
      "storage_unavailable",
      "This deployment has no durable store, so events cannot be recorded. Run the receiver where a database or writable volume is available.",
    );
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return fail(
      415,
      "unsupported_media_type",
      "Send the event as application/json.",
    );
  }

  // Read the body as text, not .json(): the signature covers the exact bytes,
  // and a re-serialized object would produce a different digest.
  const rawBody = await request.text();

  // Byte length, not string length — a Vietnamese description is multi-byte.
  if (Buffer.byteLength(rawBody, "utf8") > MAX_BYTES) {
    return fail(413, "payload_too_large", "Event body exceeds the 64 KiB limit.");
  }

  const secret = process.env.WEBHOOK_SIGNING_SECRET;
  if (!secret) {
    // Refusing beats accepting unsigned events: a misconfigured deployment
    // must not silently become an open write endpoint.
    console.error("WEBHOOK_SIGNING_SECRET is not set; rejecting delivery.");
    return fail(
      401,
      "invalid_signature",
      "Receiver is not configured to verify signatures.",
    );
  }

  const verdict = verifySignature(
    request.headers.get("x-wallet-signature"),
    rawBody,
    secret,
  );
  if (!verdict.ok) {
    // One message per reason, but all 401 — a sender should not be able to
    // distinguish "wrong secret" from "wrong body" by status alone.
    const message = {
      malformed: "X-Wallet-Signature is missing or malformed. Expected t=<unix>,v1=<hex>.",
      stale: "Signature timestamp is outside the 300 second tolerance. Check the sender's clock.",
      mismatch: "Signature does not match the request body.",
    }[verdict.reason];
    return fail(401, "invalid_signature", message);
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBody);
  } catch {
    return fail(400, "invalid_payload", "Request body is not valid JSON.");
  }

  const result = transactionEventSchema.safeParse(parsedJson);
  if (!result.success) {
    return fail(
      400,
      "invalid_payload",
      "Request body failed validation.",
      toFieldErrors(result.error),
    );
  }

  const event = result.data;

  try {
    const { duplicate } = await appendEvent(event);
    return NextResponse.json(
      { received: true, event_id: event.id, duplicate },
      { status: 202 },
    );
  } catch (err) {
    // 5xx on purpose: the event was valid and authentic but we failed to
    // store it, so the sender should retry. A 4xx here would lose the event.
    console.error("Failed to record webhook event", event.id, err);
    return NextResponse.json(
      { error: { code: "storage_failure", message: "Could not record the event. Retry." } },
      { status: 503 },
    );
  }
}
