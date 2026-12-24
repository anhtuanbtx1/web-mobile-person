import { cn } from "@/lib/cn";
import { formatVnd } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import type { SpendingSlice } from "@/lib/data/types";

const FILL: Record<SpendingSlice["slot"], string> = {
  1: "bg-cat-1",
  2: "bg-cat-2",
  3: "bg-cat-3",
  4: "bg-cat-4",
  other: "bg-cat-other",
};

type Props = {
  income: number;
  spending: SpendingSlice[];
  /** e.g. "tháng 12" — rendered mid-sentence, so already lower-case. */
  monthLabel: string;
};

/**
 * The month as it actually happened: income arrives once, then gets drawn
 * down. One bar whose full width *is* the income, filled by where the money
 * went — so the empty tail is not decoration, it is the amount left, and the
 * hero number above names it.
 *
 * Three facts, one mark: earned, spent by category, remaining. That is why
 * there is no donut, no KPI grid, and no second progress bar: they would all
 * restate a part of this figure.
 *
 * No budget here on purpose. A budget would be a number we invented; income
 * is the real denominator the spending was drawn from.
 */
export function IncomeAllocation({ income, spending, monthLabel }: Props) {
  // A refund or a malformed row must not shrink the total and desync the bar
  // from the caption.
  const positive = spending.filter((c) => c.amount > 0);
  const spent = positive.reduce((sum, c) => sum + c.amount, 0);
  const remaining = income - spent;
  const over = spent > income;

  // Scaling to income alone would clamp an overspend to exactly 100% —
  // visually identical to spending every đồng earned. Scale to whichever is
  // larger and mark where the income ran out.
  const scale = Math.max(income, spent);
  const pct = (n: number) =>
    scale > 0 ? `${Math.round((n / scale) * 10000) / 100}%` : "0%";

  const share = income > 0 ? Math.round((remaining / income) * 100) : null;

  return (
    <figure className="m-0">
      <figcaption>
        <h2 className="text-footnote text-muted">
          {over ? `Hụt trong ${monthLabel}` : `Còn lại trong ${monthLabel}`}
        </h2>
        {/* Proportional figures: at 34px, tabular digits open gaps that make a
            long đồng amount read loose. Tabular is for the columns below. */}
        <p className="mt-1 flex items-baseline gap-1.5">
          <span className="text-display font-bold">
            {remaining < 0 && "−"}
            {formatVnd(remaining)}
          </span>
          <span className="text-title-3 font-medium text-muted">₫</span>
        </p>
      </figcaption>

      <div className="relative mt-5">
        {/* The ring, not a fill, is what makes the remainder legible: a track
            tinted enough to clear 3:1 would read as a second series. The bar
            is aria-hidden because every number in it is real text below. */}
        <div
          aria-hidden="true"
          className={cn(
            "flex h-4 gap-0.5 overflow-hidden rounded-full bg-surface-sunken",
            "ring-1 ring-border-strong ring-inset",
          )}
        >
          {positive.map((c) => (
            <div
              key={c.category_id}
              style={{ width: pct(c.amount) }}
              // shrink-0: without it flex would quietly rescale the segments
              // to fit rather than let an overspend be visible.
              className={cn(
                "h-full shrink-0 first:rounded-l-full last:rounded-r-full",
                FILL[c.slot],
              )}
            />
          ))}
        </div>

        {/* Only when spending ran past income: the tick says where the earned
            money ended, so the overshoot has something to be measured against. */}
        {over && income > 0 && (
          <span
            aria-hidden="true"
            style={{ left: pct(income) }}
            className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-foreground"
          />
        )}
      </div>

      <p className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-footnote text-muted">
        <span>
          Thu{" "}
          <span className="font-medium tabular-nums text-foreground">
            {formatVnd(income)}&nbsp;₫
          </span>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          đã chi{" "}
          <span className="font-medium tabular-nums text-foreground">
            {formatVnd(spent)}&nbsp;₫
          </span>
        </span>
        {over ? (
          <Badge tone="warning">Chi vượt thu</Badge>
        ) : (
          share !== null && <span>giữ lại {share}%</span>
        )}
      </p>

      {/* The legend is the direct label — swatch for identity, name and amount
          as text — so nothing on this figure is encoded by colour alone. The
          remainder gets a row too: it is a part of the bar, and naming it is
          what turns empty track into data. */}
      <ul className="mt-4 grid gap-y-2.5">
        {positive.map((c) => (
          <li key={c.category_id} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={cn("size-2.5 shrink-0 rounded-full", FILL[c.slot])}
            />
            <span className="min-w-0 flex-1 truncate text-footnote text-muted">
              {c.label}
            </span>
            <span className="shrink-0 text-footnote font-medium tabular-nums">
              {formatVnd(c.amount)}&nbsp;₫
            </span>
          </li>
        ))}

        {!over && (
          <li className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full ring-1 ring-border-strong ring-inset"
            />
            <span className="min-w-0 flex-1 truncate text-footnote text-muted">
              Chưa dùng
            </span>
            <span className="shrink-0 text-footnote font-medium tabular-nums">
              {formatVnd(remaining)}&nbsp;₫
            </span>
          </li>
        )}
      </ul>
    </figure>
  );
}
