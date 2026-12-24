import { z } from "zod";
import { source } from "@/lib/data/demo-source";
import { buildSummary, currentMonth } from "@/lib/data/summary";
import { fail, ok, toFieldErrors } from "@/lib/api/respond";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  // Defaults to the current month in Vietnam rather than erroring, so the
  // common call is `GET /api/summary` with no parameters at all.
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
    const summary = await buildSummary(source, parsed.data.month ?? currentMonth());
    return ok(summary);
  } catch (err) {
    console.error("GET /api/summary failed", err);
    return fail(500, "internal_error", "Could not build the summary.");
  }
}
