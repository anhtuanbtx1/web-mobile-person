export const CATEGORIES = [
  "an_uong",
  "di_chuyen",
  "mua_sam",
  "hoa_don",
  "thu_nhap",
  "khac",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<Category, string> = {
  an_uong: "Ăn uống",
  di_chuyen: "Di chuyển",
  mua_sam: "Mua sắm",
  hoa_don: "Hóa đơn",
  thu_nhap: "Thu nhập",
  khac: "Khác",
};

export type Direction = "debit" | "credit";

/** One movement of money. `amount` is whole đồng and always positive. */
export type Transaction = {
  id: string;
  direction: Direction;
  amount: number;
  currency: "VND";
  category: Category;
  description: string;
  counterparty?: string;
  /** RFC 3339. When the money moved, not when we learned about it. */
  occurred_at: string;
};

/**
 * Read-side storage port. The dashboard and the HTTP routes both go through
 * this, so swapping the bundled sample for Postgres or a remote backend means
 * writing one adapter and changing nothing else.
 */
export type TransactionSource = {
  /** Newest first by `occurred_at`. */
  list(query: ListQuery): Promise<ListResult>;
  /** Every transaction, for aggregates that cannot be paginated. */
  all(): Promise<Transaction[]>;
};

export type ListQuery = {
  limit: number;
  /** Opaque; produced by a previous response. */
  cursor?: string;
  direction?: Direction;
  category?: Category;
  /** Inclusive RFC 3339 bounds on `occurred_at`. */
  from?: string;
  to?: string;
};

export type ListResult = {
  data: Transaction[];
  /** Null when this is the last page. */
  next_cursor: string | null;
};
