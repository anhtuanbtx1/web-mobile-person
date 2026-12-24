import { cn } from "@/lib/cn";
import { formatVnd } from "@/lib/format";
import { Badge } from "@/components/ui/badge";

export type Category = {
  label: string;
  amount: number;
  /**
   * Slot in the fixed categorical order — bound to the category, never to its
   * rank, so a month where one category overtakes another doesn't repaint
   * both. Beyond four, fold into `other` rather than inventing a hue.
   */
  slot: 1 | 2 | 3 | 4 | "other";
};

const FILL: Record<Category["slot"], string> = {
  1: "bg-cat-1",
  2: "bg-cat-2",
  3: "bg-cat-3",
  4: "bg-cat-4",
  other: "bg-cat-other",
};

type Props = {
  categories: Category[];
  /** The bar's nominal width. The unspent remainder shows as the empty track. */
  budget: number;
};

/**
 * Spending by category against a budget — one mark doing both jobs, so the
 * screen doesn't carry a separate progress bar saying the same thing.
 *
 * No tooltip: every value is direct-labelled in the legend, so there is
 * nothing a hover layer would reveal.
 */
export function CategoryBar({ categories, budget }: Props) {
  // A refund or a bad row must not shrink the total and desync bar from caption.
  const positive = categories.filter((c) => c.amount > 0);
  const spent = positive.reduce((sum, c) => sum + c.amount, 0);

  // Scaling to the budget alone would clamp an overspend to exactly 100% —
  // visually identical to spending the budget precisely. Scale to whichever
  // is larger, and say so in words.
  const scale = Math.max(budget, spent);
  const over = spent > budget;
  const pct = (n: number) =>
    scale > 0 ? `${Math.round((n / scale) * 10000) / 100}%` : "0%";

  return (
    <figure className="m-0">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        <span className="text-title-3 font-semibold">
          {formatVnd(spent)}&nbsp;
          <span className="text-footnote font-normal text-muted">₫</span>
        </span>
        {over ? (
          <Badge tone="warning">Vượt ngân sách</Badge>
        ) : (
          <span className="text-footnote text-muted">
            trên {formatVnd(budget)}&nbsp;₫
          </span>
        )}
      </figcaption>

      {/* The ring, not the fill, is what makes the unspent remainder legible:
          a track tinted enough to clear 3:1 against the card would read as a
          second data series. The bar is aria-hidden because the caption and
          legend below already carry every number as real text. */}
      <div
        aria-hidden="true"
        className={cn(
          "mt-3 flex h-3 gap-0.5 overflow-hidden rounded-full bg-surface-sunken",
          "ring-1 ring-border-strong ring-inset",
        )}
      >
        {positive.map((c) => (
          <div
            key={c.label}
            style={{ width: pct(c.amount) }}
            // shrink-0: without it flex would silently rescale the segments
            // rather than let an overspend be visible.
            className={cn(
              "h-full shrink-0 first:rounded-l-full last:rounded-r-full",
              FILL[c.slot],
            )}
          />
        ))}
      </div>

      {/* The legend is the direct label: swatch for identity, name and amount
          as text, so nothing is encoded by colour alone. */}
      {categories.length > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5">
          {categories.map((c) => (
            <li key={c.label} className="flex items-center gap-2">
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
        </ul>
      )}
    </figure>
  );
}
