import { readEvents, type StoredEvent } from "@/lib/webhook/store";
import type { CATEGORIES } from "@/lib/webhook/schema";
import { demoTransactions } from "@/lib/wallet/demo-transactions.mjs";
import { HAS_WRITABLE_STORE } from "@/lib/wallet/runtime";

type CategoryKey = (typeof CATEGORIES)[number];

/** Not derivable from events — a budget is a user setting, not a transaction. */
export const MONTHLY_BUDGET = 8_000_000;

const TZ = "Asia/Ho_Chi_Minh";

// en-CA gives ISO-shaped YYYY-MM-DD, which sorts and slices cleanly.
const dayFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const timeFmt = new Intl.DateTimeFormat("vi-VN", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const dateLabelFmt = new Intl.DateTimeFormat("vi-VN", {
  timeZone: TZ,
  day: "numeric",
  month: "short",
});
const monthLabelFmt = new Intl.DateTimeFormat("vi-VN", {
  timeZone: TZ,
  month: "long",
});

// Every bucket boundary is a Vietnam wall-clock boundary, not the server's.
// A purchase at 23:30 in Hanoi belongs to that day even when the host is UTC.
const localDay = (iso: string) => dayFmt.format(new Date(iso));
const localMonth = (iso: string) => localDay(iso).slice(0, 7);

export const CATEGORY_LABEL: Record<CategoryKey, string> = {
  an_uong: "Ăn uống",
  di_chuyen: "Di chuyển",
  mua_sam: "Mua sắm",
  hoa_don: "Hóa đơn",
  thu_nhap: "Thu nhập",
  khac: "Khác",
};

/**
 * Hue is bound to the category, never to its rank — a month where "Mua sắm"
 * overtakes "Ăn uống" must not swap their colours. Anything outside the four
 * slots folds into the neutral "Khác" bucket rather than inventing a hue.
 */
const CATEGORY_SLOT: Record<CategoryKey, 1 | 2 | 3 | 4 | "other"> = {
  an_uong: 1,
  di_chuyen: 2,
  mua_sam: 3,
  hoa_don: 4,
  khac: "other",
  thu_nhap: "other", // never spent, listed for exhaustiveness
};

const SPEND_ORDER: CategoryKey[] = [
  "an_uong",
  "di_chuyen",
  "mua_sam",
  "hoa_don",
  "khac",
];

export type DashboardTransaction = {
  id: string;
  name: string;
  category: string;
  time: string;
  /** Signed: negative for debit, positive for credit. */
  amount: number;
};

export type DashboardGroup = {
  heading: string;
  items: DashboardTransaction[];
};

export type Dashboard = {
  isEmpty: boolean;
  /** True when the figures come from the bundled sample, not received events. */
  isDemo: boolean;
  balance: number;
  /** Net movement within the current month — the change in balance. */
  monthDelta: number;
  monthLabel: string;
  budget: number;
  spending: { label: string; amount: number; slot: 1 | 2 | 3 | 4 | "other" }[];
  groups: DashboardGroup[];
};

/** Wraps the bundled sample in the same envelope a real delivery would have. */
function demoEvents(now: Date): StoredEvent[] {
  return demoTransactions(now).map((data, i) => ({
    id: `demo_${String(i).padStart(3, "0")}`,
    type: "transaction.created" as const,
    created_at: data.occurred_at,
    received_at: data.occurred_at,
    data: data as StoredEvent["data"],
  }));
}

export async function getDashboard(now = new Date()): Promise<Dashboard> {
  // Where nothing can be written, an empty state would be permanent and the
  // screen would never show what it is for. Fall back to the sample and say
  // so in the UI rather than passing it off as received data.
  const isDemo = !HAS_WRITABLE_STORE;
  const events = isDemo ? demoEvents(now) : await readEvents();

  const today = dayFmt.format(now);
  const yesterday = dayFmt.format(new Date(now.getTime() - 86_400_000));
  const thisMonth = today.slice(0, 7);

  let balance = 0;
  let monthDelta = 0;
  const byCategory = new Map<CategoryKey, number>();

  for (const e of events) {
    const { direction, amount, category } = e.data;
    const signed = direction === "credit" ? amount : -amount;

    balance += signed;

    if (localMonth(e.data.occurred_at) === thisMonth) {
      monthDelta += signed;
      if (direction === "debit") {
        const key = category as CategoryKey;
        byCategory.set(key, (byCategory.get(key) ?? 0) + amount);
      }
    }
  }

  // Fixed order, and only categories with spend — a 0 ₫ segment would still
  // consume a gap in the bar and steal the rounded end cap.
  const spending = SPEND_ORDER.filter((key) => (byCategory.get(key) ?? 0) > 0).map(
    (key) => ({
      label: CATEGORY_LABEL[key],
      amount: byCategory.get(key)!,
      slot: CATEGORY_SLOT[key],
    }),
  );

  const recent = [...events]
    .sort((a, b) => b.data.occurred_at.localeCompare(a.data.occurred_at))
    .slice(0, 8);

  const groups: DashboardGroup[] = [];
  for (const e of recent) {
    const day = localDay(e.data.occurred_at);
    const heading =
      day === today
        ? "Hôm nay"
        : day === yesterday
          ? "Hôm qua"
          : dateLabelFmt.format(new Date(e.data.occurred_at));

    const item: DashboardTransaction = {
      id: e.id,
      name: e.data.description ?? e.data.counterparty ?? "Giao dịch",
      category: CATEGORY_LABEL[e.data.category as CategoryKey],
      time: timeFmt.format(new Date(e.data.occurred_at)),
      amount: e.data.direction === "credit" ? e.data.amount : -e.data.amount,
    };

    const last = groups.at(-1);
    if (last?.heading === heading) last.items.push(item);
    else groups.push({ heading, items: [item] });
  }

  return {
    isEmpty: events.length === 0,
    isDemo,
    balance,
    monthDelta,
    // vi-VN returns "Tháng 12" capitalised; every use here is mid-sentence.
    monthLabel: monthLabelFmt.format(now).toLowerCase(),
    budget: MONTHLY_BUDGET,

    spending,
    groups,
  };
}

export type { StoredEvent };
