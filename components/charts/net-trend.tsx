import { cn } from "@/lib/cn";
import { formatSigned } from "@/lib/format";
import type { TrendPoint } from "@/lib/data/types";

type Props = {
  /** Ascending by month. */
  trend: TrendPoint[];
  /** `YYYY-MM` of the period on screen, so its column can be marked. */
  currentMonth: string;
};

/** "2026-07" → "T7". The year lives in the caption; repeating it five times
 *  across a 375px strip would cost more than it tells. */
const shortMonth = (m: string) => `T${Number(m.slice(5, 7))}`;

/** "2026-07" → "tháng 7/2026", for the text alternative. */
const longMonth = (m: string) => `tháng ${Number(m.slice(5, 7))}/${m.slice(0, 4)}`;

/**
 * Whether each month ended up or down, as a diverging bar strip about a zero
 * line. The point is the *shape* of the year — two deep red months, then
 * three in the black — which no list of numbers makes visible at a glance.
 *
 * Polarity is carried first by direction about the zero line and by the
 * signed value in the text alternative; the two hues only reinforce it. That
 * ordering is deliberate: a reader who cannot separate the hues still reads
 * the chart correctly from bar direction alone.
 *
 * No tooltip: five bars, each already labelled, leave nothing for a hover
 * layer to reveal.
 */
export function NetTrend({ trend, currentMonth }: Props) {
  if (trend.length === 0) return null;

  const posMax = Math.max(0, ...trend.map((p) => p.net));
  const negMax = Math.max(0, ...trend.map((p) => -p.net));
  const span = posMax + negMax;

  // Where the zero line sits. Splitting the box by the data — rather than
  // fixing the line at the middle — keeps one đồng above zero from drawing a
  // bar as tall as a month that genuinely doubled.
  const aboveShare = span > 0 ? posMax / span : 0.5;

  const years = [...new Set(trend.map((p) => p.month.slice(0, 4)))];

  return (
    <figure className="m-0">
      <div className="relative h-28">
        {/* The zero line is a real axis, so it is drawn once across the whole
            strip rather than per column, where the gaps would break it. */}
        <div
          aria-hidden="true"
          style={{ top: `${aboveShare * 100}%` }}
          className="absolute inset-x-0 h-px bg-border-strong"
        />

        <ol className="flex h-full items-stretch gap-1.5">
          {trend.map((p) => {
            const up = p.net > 0;
            // Each pole is scaled within its own half, so the taller of the
            // two reaches the box edge and the halves stay comparable
            // through the shared zero line.
            const height =
              p.net === 0
                ? 0
                : up
                  ? (p.net / posMax) * 100
                  : (-p.net / negMax) * 100;

            return (
              <li key={p.month} className="flex min-w-0 flex-1 flex-col">
                <span className="sr-only">
                  {longMonth(p.month)}: {formatSigned(p.net)} ₫
                </span>

                <div
                  aria-hidden="true"
                  style={{ height: `${aboveShare * 100}%` }}
                  className="flex w-full items-end justify-center"
                >
                  {up && (
                    <span
                      // minHeight: a month that only just cleared zero would
                      // otherwise round down to no mark at all.
                      style={{ height: `${height}%`, minHeight: "2px" }}
                      className="w-7 rounded-t-[0.25rem] bg-trend-up"
                    />
                  )}
                </div>

                <div
                  aria-hidden="true"
                  className="flex w-full flex-1 items-start justify-center"
                >
                  {!up && p.net !== 0 && (
                    <span
                      style={{ height: `${height}%`, minHeight: "2px" }}
                      className="w-7 rounded-b-[0.25rem] bg-trend-down"
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      {/* A separate row, not a third child of each column: the columns fill
          the plot box exactly, so a label inside one would overflow it.
          Identical flex + gap keeps the two rows in register. */}
      <ul aria-hidden="true" className="mt-2 flex gap-1.5">
        {trend.map((p) => (
          <li
            key={p.month}
            className={cn(
              "min-w-0 flex-1 truncate text-center text-caption",
              // The month on screen is marked by weight, not by a fifth
              // colour — and it carries no value label, because the hero
              // number above is already that figure.
              p.month === currentMonth
                ? "font-semibold text-foreground"
                : "text-muted",
            )}
          >
            {shortMonth(p.month)}
          </li>
        ))}
      </ul>

      {/* The strip has a hole at November. Even spacing would imply a
          continuous run, so the caption says what is actually plotted. */}
      <figcaption className="mt-3 text-caption text-muted">
        Chênh lệch từng tháng ({years.join("–")}). Chỉ hiện những tháng có phát
        sinh giao dịch.
      </figcaption>
    </figure>
  );
}
