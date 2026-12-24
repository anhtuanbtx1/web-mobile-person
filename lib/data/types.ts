export type Direction = "debit" | "credit";

export type CategoryRef = {
  /** Upstream id. Stable across requests; what slot assignment keys on. */
  id: string;
  /** Vietnamese display name, so a client needs no lookup table. */
  name: string;
};

/** One movement of money. `amount` is whole đồng and always positive. */
export type Transaction = {
  id: string;
  direction: Direction;
  amount: number;
  currency: "VND";
  category: CategoryRef;
  description: string;
  /**
   * RFC 3339. Upstream records this at **day precision** — the time part is
   * always midnight UTC, so it must not be rendered as a clock time.
   */
  occurred_at: string;
  status: string;
};

/**
 * Chart colour slot. Bound to the category id, never to its rank, so a month
 * where one category overtakes another does not repaint both.
 */
export type Slot = 1 | 2 | 3 | 4 | "other";

export type SpendingSlice = {
  category_id: string;
  label: string;
  amount: number;
  slot: Slot;
};

export type Period = {
  /** Inclusive RFC 3339 bounds, in UTC, covering a Vietnam calendar month. */
  from: string;
  to: string;
  /** e.g. "tháng 12". Rendered as-is. */
  label: string;
};

/**
 * One month of history. Upstream only emits a point for months that had
 * activity, so the series can have gaps — it must not be drawn as a
 * continuous line.
 */
export type TrendPoint = {
  /** `YYYY-MM`, Vietnam calendar. */
  month: string;
  income: number;
  expense: number;
  net: number;
};

export type Summary = {
  period: Period;
  currency: "VND";
  income: number;
  expense: number;
  /**
   * `income − expense` **within the period**. Not a wallet balance: upstream
   * exposes no opening figure, so an all-time balance cannot be derived.
   */
  net: number;
  transaction_count: number;
  pending_count: number;
  /** Expense categories only, fixed order, zero-amount ones omitted. */
  spending: SpendingSlice[];
  /** Ascending by month. Covers whatever history upstream exposes, not the period. */
  trend: TrendPoint[];
};

export type ListQuery = {
  limit: number;
  cursor?: string;
  direction?: Direction;
  category_id?: string;
  from?: string;
  to?: string;
};

export type ListResult = {
  data: Transaction[];
  next_cursor: string | null;
};

/**
 * Read-side port. Both HTTP routes go through this, so replacing the upstream
 * with a database means one adapter and no other change.
 */
export type WalletSource = {
  summary(period: Period): Promise<Summary>;
  list(query: ListQuery): Promise<ListResult>;
};
