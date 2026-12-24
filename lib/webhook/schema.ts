import { z } from "zod";

export const CATEGORIES = [
  "an_uong",
  "di_chuyen",
  "mua_sam",
  "hoa_don",
  "thu_nhap",
  "khac",
] as const;

const rfc3339 = z.iso.datetime({ offset: true });

export const transactionSchema = z.strictObject({
  transaction_id: z.string().min(1).max(64),
  direction: z.enum(["debit", "credit"]),
  // Whole đồng. VND has no minor unit, so a fractional amount is a sender
  // bug — usually a Stripe-style ×100 — and is rejected rather than rounded.
  amount: z.int().min(1).max(1_000_000_000_000),
  currency: z.literal("VND"),
  category: z.enum(CATEGORIES).default("khac"),
  description: z.string().max(140).optional(),
  counterparty: z.string().max(140).optional(),
  occurred_at: rfc3339,
});

export const transactionEventSchema = z.strictObject({
  id: z.string().min(8).max(64),
  // An unknown type fails loudly: silently accepting one would tell the sender
  // the event was handled when nothing read it.
  type: z.literal("transaction.created"),
  created_at: rfc3339,
  data: transactionSchema,
});

export type TransactionEvent = z.infer<typeof transactionEventSchema>;

export type FieldError = { field: string; message: string };

/** Flattens Zod issues into the `details` array the spec documents. */
export function toFieldErrors(error: z.ZodError): FieldError[] {
  return error.issues.map((issue) => ({
    field: issue.path.length ? issue.path.join(".") : "(body)",
    message: issue.message,
  }));
}
