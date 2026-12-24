import { z } from "zod";
import { source, UpstreamError } from "@/lib/data/upstream-source";
import { monthPeriod } from "@/lib/data/period";
import { fail, ok, toFieldErrors } from "@/lib/api/respond";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  // Defaults to the current Vietnam month, so the common call is
  // `GET /api/summary` with no parameters at all.
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Expected YYYY-MM, e.g. 2026-12.")
    .optional(),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const parsed = querySchema.safeParse({
    month: searchParams.get("month") ?? undefined,
  });
  if (!parsed.success) {
    return fail(
      400,
      "invalid_query",
      "Query parameters failed validation.",
      toFieldErrors(parsed.error),
    );
  }

  try {
    return ok(await source.summary(monthPeriod(parsed.data.month)));
  } catch (err) {
    if (err instanceof UpstreamError) {
      // 502, not 500: the fault is a dependency's, and the distinction tells
      // whoever is on call where to look.
      console.error("GET /api/summary upstream failure", err.message);
      return fail(502, "upstream_unavailable", err.message);
    }
    console.error("GET /api/summary failed", err);
    return fail(500, "internal_error", "Could not build the summary.");
  }
}
