import type { FieldError } from "@/lib/api/respond";

/**
 * The owner's bank accounts. Separate from the wallet read port in
 * `types.ts`: that one is read-only history from the dashboard endpoint,
 * this one is a small writable registry, and conflating them would force one
 * adapter to grow two unrelated jobs.
 *
 * Field names are snake_case, like every other type this app exposes over
 * HTTP. The upstream speaks camelCase; the adapter is where that is
 * translated, and the only place that knows.
 */

export type AccountType = "payment" | "savings" | "credit";
export type AccountStatus = "active" | "closed";

export type BankAccount = {
  id: string;
  /** Stable key for the bank, safe to hang an icon off. */
  bank_code: string;
  bank_name: string;
  /**
   * Digits only, as a string — leading zeros are significant and some are
   * longer than a JS number holds exactly.
   */
  account_number: string;
  account_holder: string | null;
  account_type: AccountType;
  /** Whole đồng. For a credit account this is the amount owed, positive. */
  balance: number;
  currency: "VND";
  is_primary: boolean;
  status: AccountStatus;
  /** RFC 3339. Server-set, so the UI can say how stale the balance is. */
  balance_updated_at: string;
};

export type BankAccountInput = {
  bank_code: string;
  bank_name: string;
  account_number: string;
  account_holder?: string;
  account_type: AccountType;
  balance: number;
  is_primary?: boolean;
};

export type BankAccountPatch = Partial<BankAccountInput & { status: AccountStatus }>;

/**
 * Raised when the upstream answered, but said no. Carries its status so the
 * route can pass the distinction through — a 409 duplicate and a 400 bad
 * field need different words in the form, and collapsing both to "lỗi" makes
 * the screen unusable.
 */
export class UpstreamRejection extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fields?: FieldError[],
  ) {
    super(message);
    this.name = "UpstreamRejection";
  }
}

export type BankAccountSource = {
  list(): Promise<BankAccount[]>;
  create(input: BankAccountInput): Promise<BankAccount>;
  update(id: string, patch: BankAccountPatch): Promise<BankAccount>;
  remove(id: string): Promise<void>;
};
