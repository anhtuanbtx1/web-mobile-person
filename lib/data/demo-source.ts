import { demoTransactions } from "@/lib/wallet/demo-transactions.mjs";
import type {
  Category,
  ListQuery,
  ListResult,
  Transaction,
  TransactionSource,
} from "./types";

/**
 * Serves the bundled sample. Swap this for a Postgres or HTTP adapter and
 * nothing above it changes — the routes and the UI only know
 * `TransactionSource`.
 */

/**
 * Cursor is the sort key itself (`occurred_at|id`), base64'd so callers treat
 * it as opaque. Keyset paging, not an offset: an offset would skip or repeat
 * rows once new transactions land at the head of the list.
 */
const encodeCursor = (t: Transaction) =>
  Buffer.from(`${t.occurred_at}|${t.id}`, "utf8").toString("base64url");

function isBefore(t: Transaction, cursor: string): boolean {
  let decoded: string;
  try {
    decoded = Buffer.from(cursor, "base64url").toString("utf8");
  } catch {
    return true; // Unreadable cursor is rejected upstream, not here.
  }
  return `${t.occurred_at}|${t.id}` < decoded;
}

function load(now: Date): Transaction[] {
  return demoTransactions(now)
    .map((d, i): Transaction => ({
      id: `txn_${String(i).padStart(3, "0")}`,
      direction: d.direction as Transaction["direction"],
      amount: d.amount,
      currency: "VND",
      category: d.category as Category,
      description: d.description,
      ...(d.counterparty ? { counterparty: d.counterparty } : {}),
      occurred_at: d.occurred_at,
    }))
    .sort((a, b) => `${b.occurred_at}|${b.id}`.localeCompare(`${a.occurred_at}|${a.id}`));
}

export function createDemoSource(now = () => new Date()): TransactionSource {
  return {
    async all() {
      return load(now());
    },

    async list(query: ListQuery): Promise<ListResult> {
      let rows = load(now());

      if (query.direction) rows = rows.filter((t) => t.direction === query.direction);
      if (query.category) rows = rows.filter((t) => t.category === query.category);
      // Lexicographic comparison is correct here because every timestamp is
      // RFC 3339 UTC with the same shape.
      if (query.from) rows = rows.filter((t) => t.occurred_at >= query.from!);
      if (query.to) rows = rows.filter((t) => t.occurred_at <= query.to!);
      if (query.cursor) rows = rows.filter((t) => isBefore(t, query.cursor!));

      // Take one extra to learn whether another page exists, without counting
      // the whole set.
      const page = rows.slice(0, query.limit + 1);
      const hasMore = page.length > query.limit;
      const data = hasMore ? page.slice(0, query.limit) : page;

      return {
        data,
        next_cursor: hasMore ? encodeCursor(data[data.length - 1]) : null,
      };
    },
  };
}

/** The source the app runs against. One line to repoint at a real backend. */
export const source: TransactionSource = createDemoSource();
