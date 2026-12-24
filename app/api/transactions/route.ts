import { z } from "zod";
import { source, UpstreamError } from "@/lib/data/upstream-source";
import { monthPeriod } from "@/lib/data/period";
import { fail, ok, toFieldErrors } from "@/lib/api/respond";

export const dynamic = "force-dynamic";

const MAX_LIMIT = 100;

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).default(20),
  cursor: z.string().min(1).max(256).optional(),
  direction: z.enum(["debit", "credit"]).optional(),
  category_id: z.string().min(1).max(64).optional(),
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const raw = Object.fromEntries(
    (["limit", "cursor", "direction", "category_id", "from", "to"] as const)
      .map((k) => [k, searchParams.get(k) ?? undefined])
      .filter(([, v]) => v !== undefined),
  );

  const parsed = querySchema.safeParse(raw);
  if (!parsed.success) {
    return fail(
      400,
      "invalid_query",
      "Query parameters failed validation.",
      toFieldErrors(parsed.error),
    );
  }

  const q = parsed.data;

  // Caught here rather than returning a silently empty page, which would
  // read as "no transactions" instead of "your range is backwards".
  if (q.from && q.to && q.from > q.to) {
    return fail(400, "invalid_query", "Query parameters failed validation.", [
      { field: "from", message: "`from` must not be later than `to`." },
    ]);
  }

  // Unbounded, default to the current month — the upstream requires a range
  // and would otherwise be asked for all of history on every call.
  const period = monthPeriod();

  try {
    const result = await source.list({
      ...q,
      from: q.from ?? period.from,
      to: q.to ?? period.to,
    });
    return ok(result);
  } catch (err) {
    if (err instanceof UpstreamError) {
      console.error("GET /api/transactions upstream failure", err.message);
      return fail(502, "upstream_unavailable", err.message);
    }
    console.error("GET /api/transactions failed", err);
    return fail(500, "internal_error", "Could not list transactions.");
  }
}
