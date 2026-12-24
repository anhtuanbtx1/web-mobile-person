import type { Period } from "./types";

const TZ = "Asia/Ho_Chi_Minh";
const OFFSET_MINUTES = 7 * 60; // UTC+7, no DST.

const partsFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** YYYY-MM-DD in Vietnam. */
export const localDay = (iso: string | Date) =>
  partsFmt.format(typeof iso === "string" ? new Date(iso) : iso);

/** YYYY-MM in Vietnam. */
export const localMonth = (iso: string | Date) => localDay(iso).slice(0, 7);

/**
 * UTC instant for a Vietnam wall-clock moment. The month boundary a user
 * means is midnight in Hanoi, which is 17:00 UTC the previous day — using
 * UTC midnight would pull seven hours of the neighbouring month into the
 * total.
 */
function vnInstant(year: number, month: number, day: number, ms: number) {
  return new Date(Date.UTC(year, month - 1, day) - OFFSET_MINUTES * 60_000 + ms);
}

/** The Vietnam calendar month containing `now`, or an explicit YYYY-MM. */
export function monthPeriod(month?: string, now = new Date()): Period {
  const key = month ?? localMonth(now);
  const [y, m] = key.split("-").map(Number);

  const from = vnInstant(y, m, 1, 0);
  // Day 0 of the next month is the last day of this one; 86_400_000 − 1 ms
  // lands on 23:59:59.999 Vietnam time.
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const to = vnInstant(y, m, lastDay, 86_400_000 - 1);

  return {
    from: from.toISOString(),
    to: to.toISOString(),
    // Lower-cased: vi-VN renders "Tháng 12", and every use here is
    // mid-sentence ("Chi tiêu tháng 12").
    label: `tháng ${m}`,
  };
}
