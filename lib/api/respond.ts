import { NextResponse } from "next/server";
import type { z } from "zod";

export type FieldError = { field: string; message: string };

export type ErrorCode =
  | "invalid_query"
  | "not_found"
  | "upstream_unavailable"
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

export function toFieldErrors(error: z.ZodError): FieldError[] {
  return error.issues.map((issue) => ({
    field: issue.path.length ? issue.path.join(".") : "(query)",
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
