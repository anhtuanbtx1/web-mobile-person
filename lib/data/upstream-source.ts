import type {
  CategoryRef,
  ListQuery,
  ListResult,
  Period,
  Slot,
  SpendingSlice,
  Summary,
  Transaction,
  TrendPoint,
  WalletSource,
} from "./types";

/**
 * Adapter for the management-portal wallet dashboard. The only module that
 * knows the upstream's shape — everything above it sees our own types.
 *
 * Proxied rather than called from the browser because the upstream sends no
 * `Access-Control-Allow-Origin`, so a direct fetch from our origin is blocked.
 * Proxying also keeps our contract stable if theirs moves.
 */

const BASE =
  process.env.WALLET_API_URL ??
  "https://management-portal-sooty.vercel.app/api/wallet/dashboard";

const TIMEOUT_MS = 8_000;

export class UpstreamError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "UpstreamError";
  }
}

// --- upstream payload, named exactly as it arrives -------------------------

type UpstreamCategory = {
  categoryId: string;
  categoryName: string;
  categoryType: string; // "Thu nhập" | "Chi tiêu"
  categoryColor: string;
  totalAmount: number;
};

type UpstreamTransaction = {
  id: string;
  type: string; // "Thu nhập" | "Chi tiêu"
  amount: number;
  description: string;
  categoryName: string;
  categoryColor: string;
  transactionDate: string;
  status: string;
};

type UpstreamTrendPoint = {
  month: string;
  income: number;
  expense: number;
  net: number;
  transactionCount: number;
};

type UpstreamPayload = {
  success: boolean;
  message?: string;
  data: {
    summary: {
      totalIncome: number;
      totalExpense: number;
      netBalance: number;
      totalTransactions: number;
      pendingTransactions: number;
      completedTransactions: number;
    };
    topCategories: UpstreamCategory[];
    recentTransactions: UpstreamTransaction[];
    monthlyTrend?: UpstreamTrendPoint[];
  };
};

const INCOME = "Thu nhập";

/** Upstream labels direction in Vietnamese prose; we need the enum. */
const toDirection = (type: string) => (type === INCOME ? "credit" : "debit");

/**
 * Upstream supplies a `categoryColor`, but those are Material defaults that
 * miss the 3:1 floor a chart mark owes its surface (#4CAF50 is 2.78:1 and
 * #FF9800 is 2.16:1 on white). We ignore them and assign from our own
 * CVD-validated palette instead.
 *
 * Slots go by sorted category id, not by amount: keying on rank would
 * repaint every series the moment one category overtook another.
 */
function assignSlots(ids: string[]): Map<string, Slot> {
  const sorted = [...new Set(ids)].sort();
  const slots = new Map<string, Slot>();
  sorted.forEach((id, i) => slots.set(id, i < 4 ? ((i + 1) as Slot) : "other"));
  return slots;
}

/**
 * Upstream puts a `categoryId` on topCategories but not on a transaction, so
 * we rebuild it from the name. It must reproduce their slug exactly, or
 * filtering by a `category_id` taken from the summary would match nothing.
 *
 * đ/Đ are handled before NFD on purpose: they are precomposed Latin letters
 * (U+0111/U+0110), not a base plus a combining mark, so stripping diacritics
 * leaves them untouched and "Hóa đơn" would slug to `hoa-đon`.
 */
export const categoryIdFromName = (name: string) =>
  "cat-" +
  name
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .replace(/\s+/g, "-");

async function fetchDashboard(period: Period): Promise<UpstreamPayload["data"]> {
  const url = `${BASE}?dateFrom=${encodeURIComponent(period.from)}&dateTo=${encodeURIComponent(period.to)}&dateRangeType=month`;

  let res: Response;
  try {
    res = await fetch(url, {
      headers: { accept: "application/json" },
      // Without a timeout a slow upstream would hold our function open until
      // the platform kills it, turning a slow dependency into a dead page.
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (err) {
    const timedOut = (err as Error)?.name === "TimeoutError";
    throw new UpstreamError(
      timedOut
        ? `Upstream did not respond within ${TIMEOUT_MS / 1000}s.`
        : "Could not reach the upstream wallet service.",
    );
  }

  if (!res.ok) {
    throw new UpstreamError(
      `Upstream wallet service returned ${res.status}.`,
      res.status,
    );
  }

  const body = (await res.json()) as UpstreamPayload;

  // `success: false` with HTTP 200 is a shape this upstream can produce;
  // trusting the status code alone would surface its error as real data.
  if (!body?.success || !body?.data) {
    throw new UpstreamError(body?.message ?? "Upstream returned an unsuccessful response.");
  }

  return body.data;
}

function toSummary(data: UpstreamPayload["data"], period: Period): Summary {
  const expenses = data.topCategories.filter((c) => c.categoryType !== INCOME);
  const slots = assignSlots(expenses.map((c) => c.categoryId));

  const spending: SpendingSlice[] = expenses
    .filter((c) => c.totalAmount > 0)
    // Sorted by id, matching the slot order, so the bar's segment order and
    // the legend's row order agree with the colours.
    .sort((a, b) => a.categoryId.localeCompare(b.categoryId))
    .map((c) => ({
      category_id: c.categoryId,
      label: c.categoryName,
      amount: Math.round(c.totalAmount),
      slot: slots.get(c.categoryId) ?? "other",
    }));

  // Upstream sends the trend newest-first; a chart reads left-to-right in
  // time, so it is reversed once here rather than in every consumer.
  const trend: TrendPoint[] = (data.monthlyTrend ?? [])
    .map((p) => ({
      month: p.month,
      income: Math.round(p.income),
      expense: Math.round(p.expense),
      net: Math.round(p.net),
    }))
    .sort((a, b) => a.month.localeCompare(b.month));

  return {
    period,
    currency: "VND",
    income: Math.round(data.summary.totalIncome),
    expense: Math.round(data.summary.totalExpense),
    net: Math.round(data.summary.netBalance),
    transaction_count: data.summary.totalTransactions,
    pending_count: data.summary.pendingTransactions,
    spending,
    trend,
  };
}

function toTransaction(t: UpstreamTransaction): Transaction {
  const category: CategoryRef = {
    id: categoryIdFromName(t.categoryName),
    name: t.categoryName,
  };
  return {
    id: t.id,
    direction: toDirection(t.type),
    // Upstream can return fractional averages elsewhere; amounts are đồng.
    amount: Math.round(Math.abs(t.amount)),
    currency: "VND",
    category,
    description: t.description.trim(),
    occurred_at: t.transactionDate,
    status: t.status,
  };
}

const encodeCursor = (t: Transaction) =>
  Buffer.from(`${t.occurred_at}|${t.id}`, "utf8").toString("base64url");

const decodeCursor = (c: string) => {
  try {
    return Buffer.from(c, "base64url").toString("utf8");
  } catch {
    return null;
  }
};

export function createUpstreamSource(): WalletSource {
  return {
    async summary(period) {
      return toSummary(await fetchDashboard(period), period);
    },

    async list(query) {
      // Upstream exposes only a recent window with no paging of its own, so
      // filtering and paging happen here over that window. A caller asking
      // for older history gets what exists, not an error — but it is a
      // window, not the full ledger.
      const period = { from: query.from ?? "", to: query.to ?? "", label: "" };
      const data = await fetchDashboard({
        from: query.from ?? new Date(0).toISOString(),
        to: query.to ?? new Date().toISOString(),
        label: period.label,
      });

      let rows = data.recentTransactions
        .map(toTransaction)
        .sort((a, b) =>
          `${b.occurred_at}|${b.id}`.localeCompare(`${a.occurred_at}|${a.id}`),
        );

      // Upstream honours dateFrom/dateTo for `summary` and `topCategories`
      // but NOT for `recentTransactions` — asking for January still returns
      // the five most recent rows overall (verified against the live
      // service). Re-applying the range here keeps the list from
      // contradicting the summary shown beside it.
      if (query.from) rows = rows.filter((t) => t.occurred_at >= query.from!);
      if (query.to) rows = rows.filter((t) => t.occurred_at <= query.to!);

      if (query.direction) rows = rows.filter((t) => t.direction === query.direction);
      if (query.category_id) rows = rows.filter((t) => t.category.id === query.category_id);

      if (query.cursor) {
        const decoded = decodeCursor(query.cursor);
        if (decoded) rows = rows.filter((t) => `${t.occurred_at}|${t.id}` < decoded);
      }

      const page = rows.slice(0, query.limit + 1);
      const hasMore = page.length > query.limit;
      const list = hasMore ? page.slice(0, query.limit) : page;

      return {
        data: list,
        next_cursor: hasMore ? encodeCursor(list[list.length - 1]) : null,
      };
    },
  };
}

/** The source the app runs against. One line to repoint at another backend. */
export const source: WalletSource = createUpstreamSource();
