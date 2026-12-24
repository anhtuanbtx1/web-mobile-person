import { z } from "zod";
import { source } from "@/lib/data/demo-source";
import { CATEGORIES } from "@/lib/data/types";
import { fail, ok, toFieldErrors } from "@/lib/api/respond";

export const dynamic = "force-dynamic";

const MAX_LIMIT = 100;

const querySchema = z.object({
  // Capped so one caller cannot ask for the whole table.
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).default(20),
  cursor: z.string().min(1).max(256).optional(),
  direction: z.enum(["debit", "credit"]).optional(),
  category: z.enum(CATEGORIES).optional(),
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const raw = Object.fromEntries(
    (["limit", "cursor", "direction", "category", "from", "to"] as const)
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
  // look like "no transactions" instead of "your range is backwards".
  if (q.from && q.to && q.from > q.to) {
    return fail(400, "invalid_query", "Query parameters failed validation.", [
      { field: "from", message: "`from` must not be later than `to`." },
    ]);
  }

  try {
    const result = await source.list(q);
    return ok(result);
  } catch (err) {
    console.error("GET /api/transactions failed", err);
    return fail(500, "internal_error", "Could not list transactions.");
  }
}
