import { bankAccounts } from "@/lib/data/bank-accounts-source";
import { UpstreamRejection } from "@/lib/data/bank-accounts";
import { UpstreamError } from "@/lib/data/upstream-source";
import { fail, ok, toFieldErrors } from "@/lib/api/respond";
import { patchSchema, fromRejection } from "@/lib/api/bank-accounts-contract";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Ctx) {
  const { id } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, "invalid_body", "Body phải là JSON hợp lệ.");
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "invalid_body", "Dữ liệu không hợp lệ.", toFieldErrors(parsed.error, "(body)"));
  }

  try {
    return ok({ data: await bankAccounts.update(id, parsed.data) });
  } catch (err) {
    if (err instanceof UpstreamRejection) return fromRejection(err, "PATCH /api/bank-accounts");
    if (err instanceof UpstreamError) {
      console.error("PATCH /api/bank-accounts upstream failure", err.message);
      return fail(502, "upstream_unavailable", err.message);
    }
    console.error("PATCH /api/bank-accounts failed", err);
    return fail(500, "internal_error", "Không cập nhật được tài khoản.");
  }
}

export async function DELETE(_request: Request, { params }: Ctx) {
  const { id } = await params;

  try {
    await bankAccounts.remove(id);
    return ok({ data: { id } });
  } catch (err) {
    if (err instanceof UpstreamRejection) return fromRejection(err, "DELETE /api/bank-accounts");
    if (err instanceof UpstreamError) {
      console.error("DELETE /api/bank-accounts upstream failure", err.message);
      return fail(502, "upstream_unavailable", err.message);
    }
    console.error("DELETE /api/bank-accounts failed", err);
    return fail(500, "internal_error", "Không xóa được tài khoản.");
  }
}
