import { bankAccounts } from "@/lib/data/bank-accounts-source";
import { UpstreamRejection } from "@/lib/data/bank-accounts";
import { UpstreamError } from "@/lib/data/upstream-source";
import { fail, ok, toFieldErrors } from "@/lib/api/respond";
import { createSchema, fromRejection } from "@/lib/api/bank-accounts-contract";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return ok({ data: await bankAccounts.list() });
  } catch (err) {
    if (err instanceof UpstreamRejection) {
      // There is no id in this path, so a 404 here is not "that account is
      // missing" — the collection route itself is gone: moved, rolled back,
      // or BANK_ACCOUNTS_API_URL pointing somewhere wrong. That is a broken
      // dependency, not a missing record, and 502 is what says so. Letting
      // `fromRejection` pass the 404 through would send someone hunting for
      // a row that was never the problem.
      if (err.status === 404) {
        console.error("GET /api/bank-accounts: upstream collection route answered 404");
        return fail(
          502,
          "upstream_unavailable",
          "Không gọi được dịch vụ tài khoản ngân hàng.",
        );
      }
      return fromRejection(err, "GET /api/bank-accounts");
    }
    if (err instanceof UpstreamError) {
      console.error("GET /api/bank-accounts upstream failure", err.message);
      return fail(502, "upstream_unavailable", err.message);
    }
    console.error("GET /api/bank-accounts failed", err);
    return fail(500, "internal_error", "Không đọc được danh sách tài khoản.");
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, "invalid_body", "Body phải là JSON hợp lệ.");
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "invalid_body", "Dữ liệu không hợp lệ.", toFieldErrors(parsed.error, "(body)"));
  }

  try {
    const created = await bankAccounts.create(parsed.data);
    return Response.json({ data: created }, { status: 201 });
  } catch (err) {
    if (err instanceof UpstreamRejection) return fromRejection(err, "POST /api/bank-accounts");
    if (err instanceof UpstreamError) {
      console.error("POST /api/bank-accounts upstream failure", err.message);
      return fail(502, "upstream_unavailable", err.message);
    }
    console.error("POST /api/bank-accounts failed", err);
    return fail(500, "internal_error", "Không lưu được tài khoản.");
  }
}
