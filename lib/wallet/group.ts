import type { Transaction } from "@/lib/data/types";

const TZ = "Asia/Ho_Chi_Minh";

const dayFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const dateLabelFmt = new Intl.DateTimeFormat("vi-VN", {
  timeZone: TZ,
  day: "numeric",
  month: "short",
});

export type DayGroup = { heading: string; items: Transaction[] };

/**
 * Buckets an already-sorted list into day headings.
 *
 * Grouping happens in Vietnam wall-clock, not the viewer's locale: the API
 * buckets its month totals the same way, and a user in another time zone
 * seeing a transaction under a different day than the summary counted it
 * would be a contradiction, not a convenience.
 */
export function groupByDay(transactions: Transaction[], now = new Date()): DayGroup[] {
  const today = dayFmt.format(now);
  const yesterday = dayFmt.format(new Date(now.getTime() - 86_400_000));

  const groups: DayGroup[] = [];

  for (const t of transactions) {
    const day = dayFmt.format(new Date(t.occurred_at));
    const heading =
      day === today
        ? "Hôm nay"
        : day === yesterday
          ? "Hôm qua"
          : dateLabelFmt.format(new Date(t.occurred_at));

    const last = groups.at(-1);
    // Relies on the input being sorted — a day that reappears later would
    // open a second group, which is the correct read of unsorted input.
    if (last?.heading === heading) last.items.push(t);
    else groups.push({ heading, items: [t] });
  }

  return groups;
}
