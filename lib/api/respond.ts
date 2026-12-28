import { NextResponse } from "next/server";
import type { z } from "zod";

export type FieldError = { field: string; message: string };

export type ErrorCode =
  | "invalid_query"
  /** A malformed request *body*, as opposed to a bad query string. */
  | "invalid_body"
  | "not_found"
  /** The record already exists — a duplicate, not a validation failure. */
  | "conflict"
  | "upstream_unavailable"
  /** The upstream endpoint is specified but not yet deployed. */
  | "not_implemented"
  | "internal_error";

/** One error shape across every endpoint, so a client parses failures once. */
export function fail(
  status: number,
  code: ErrorCode,
  message: string,
  details?: FieldError[],
) {
  return NextResponse.json(
    { error: { code, message, ...(details && { details }) } },
    { status },
  );
}

/**
 * `root` names the whole payload for issues that belong to no single field —
 * a cross-field rule, or "the body is empty". It differs per endpoint because
 * telling a POST caller their *query* failed sends them to the wrong place.
 */
export function toFieldErrors(error: z.ZodError, root = "(query)"): FieldError[] {
  return error.issues.map((issue) => ({
    field: issue.path.length ? issue.path.join(".") : root,
    message: issue.message,
  }));
}

export function ok<T>(body: T, cacheSeconds = 0) {
  return NextResponse.json(body, {
    headers: cacheSeconds
      ? { "cache-control": `public, max-age=0, s-maxage=${cacheSeconds}` }
      : { "cache-control": "no-store" },
  });
}
