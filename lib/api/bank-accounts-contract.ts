import { z } from "zod";
import { fail } from "@/lib/api/respond";
import type { UpstreamRejection } from "@/lib/data/bank-accounts";

/**
 * Shared by both bank-account routes. It lives here rather than in one
 * `route.ts` that the other imports: Next type-checks the exports of a route
 * file, so anything that is not a handler belongs outside it.
 *
 * Mirrors `BankAccountInput` in `api/bank-accounts.upstream.yaml`. Validating
 * here as well as upstream is not duplication — it saves a round trip on a
 * malformed body, and it is the only validation that exists at all until
 * management-portal ships its endpoints.
 */
export const createSchema = z.object({
  bank_code: z.string().trim().min(2, "Tối thiểu 2 ký tự.").max(12, "Tối đa 12 ký tự."),
  bank_name: z.string().trim().min(1, "Chưa nhập tên ngân hàng.").max(64, "Tối đa 64 ký tự."),
  account_number: z
    .string()
    .trim()
    // Digits only: the display groups them in fours, and a stored space or
    // dash would make two spellings of the same account.
    .regex(/^\d{6,20}$/, "Chỉ được chứa 6–20 chữ số."),
  account_holder: z.string().trim().max(64, "Tối đa 64 ký tự.").optional(),
  account_type: z.enum(["payment", "savings", "credit"], {
    message: "Chọn loại tài khoản hợp lệ.",
  }),
  balance: z
    .number()
    .int("Phải là số nguyên đồng.")
    .min(0, "Không được âm.")
    // Past this a JS number stops being exact, and a balance that silently
    // rounds is worse than one that is rejected.
    .max(Number.MAX_SAFE_INTEGER, "Số quá lớn."),
  is_primary: z.boolean().optional(),
});

// Every field optional, but not all of them absent: an empty body is a write
// that changes nothing, which is a mistake worth naming rather than a
// successful no-op.
export const patchSchema = createSchema
  .extend({ status: z.enum(["active", "closed"]) })
  .partial()
  .refine((v) => Object.keys(v).length > 0, {
    message: "Cần ít nhất một trường để cập nhật.",
  });

/** Turns an upstream refusal into our own vocabulary, keeping its meaning. */
export function fromRejection(err: UpstreamRejection, context: string) {
  console.error(`${context} rejected by upstream (${err.status})`, err.message);
  if (err.status === 404) return fail(404, "not_found", err.message);
  if (err.status === 409) return fail(409, "conflict", err.message);
  if (err.status === 501) return fail(501, "not_implemented", err.message);
  return fail(400, "invalid_body", err.message, err.fields);
}
