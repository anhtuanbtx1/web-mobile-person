import { CATEGORY_LABEL, type Category, type TransactionSource } from "./types";

/** Not derivable from transactions — a budget is a setting. */
export const MONTHLY_BUDGET = 8_000_000;

const TZ = "Asia/Ho_Chi_Minh";

// en-CA gives ISO-shaped YYYY-MM-DD, which slices and compares cleanly.
const dayFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// Month boundaries are Vietnam wall-clock, not the host's. A purchase at
// 23:30 on the 31st in Hanoi belongs to that month even when the server is UTC.
export const localDay = (iso: string) => dayFmt.format(new Date(iso));
export const localMonth = (iso: string) => localDay(iso).slice(0, 7);

/**
 * Hue is bound to the category, never to its rank — a month where "Mua sắm"
 * overtakes "Ăn uống" must not swap their colours. Anything past the four
 * slots folds into the neutral "Khác" bucket rather than inventing a hue.
 */
export const CATEGORY_SLOT: Record<Category, 1 | 2 | 3 | 4 | "other"> = {
  an_uong: 1,
  di_chuyen: 2,
  mua_sam: 3,
  hoa_don: 4,
  khac: "other",
  thu_nhap: "other",
};

const SPEND_ORDER: Category[] = [
  "an_uong",
  "di_chuyen",
  "mua_sam",
  "hoa_don",
  "khac",
];

export type SpendingSlice = {
  category: Category;
  label: string;
  amount: number;
  slot: 1 | 2 | 3 | 4 | "other";
};

export type Summary = {
  month: string;
  currency: "VND";
  balance: number;
  /** Net movement inside `month` — the change in balance over the period. */
  month_delta: number;
  budget: number;
  spent: number;
  spending: SpendingSlice[];
};

export async function buildSummary(
  src: TransactionSource,
  month: string,
): Promise<Summary> {
  const rows = await src.all();

  let balance = 0;
  let monthDelta = 0;
  const byCategory = new Map<Category, number>();

  for (const t of rows) {
    const signed = t.direction === "credit" ? t.amount : -t.amount;
    // Balance is cumulative across all time; the rest is month-scoped.
    balance += signed;

    if (localMonth(t.occurred_at) !== month) continue;
    monthDelta += signed;
    if (t.direction === "debit") {
      byCategory.set(t.category, (byCategory.get(t.category) ?? 0) + t.amount);
    }
  }

  // Fixed order, and only categories with spend — a zero-amount slice would
  // still consume a gap in the bar and steal the rounded end cap.
  const spending = SPEND_ORDER.filter((c) => (byCategory.get(c) ?? 0) > 0).map(
    (category): SpendingSlice => ({
      category,
      label: CATEGORY_LABEL[category],
      amount: byCategory.get(category)!,
      slot: CATEGORY_SLOT[category],
    }),
  );

  return {
    month,
    currency: "VND",
    balance,
    month_delta: monthDelta,
    budget: MONTHLY_BUDGET,
    spent: spending.reduce((s, x) => s + x.amount, 0),
    spending,
  };
}

/** Current month in Vietnam, as YYYY-MM. */
export const currentMonth = (now = new Date()) => dayFmt.format(now).slice(0, 7);
