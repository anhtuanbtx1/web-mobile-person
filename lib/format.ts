// Locale is a literal, not navigator.language, so the server and the client
// always agree — vi-VN grouping is identical in Node's ICU and every browser.
const vnd = new Intl.NumberFormat("vi-VN");

/** 12480500 → "12.480.500". Render the ₫ separately so it can be styled. */
export function formatVnd(amount: number) {
  return vnd.format(Math.abs(amount));
}

/**
 * "cập nhật 3 ngày trước". Day granularity only: the figures this labels are
 * hand-entered, so "2 giờ trước" would imply a precision nobody has.
 *
 * Computed against a passed-in `now` so a caller can keep it stable; it is
 * only ever called in the browser, after data lands, so there is no server
 * render to disagree with.
 */
export function formatRelativeDays(iso: string, now = new Date()) {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return null;

  // Compare calendar days, not elapsed hours: something saved at 23:00 is
  // "hôm qua" at 07:00, not "8 giờ trước".
  const day = (d: Date) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60_000) / 86_400_000);
  const diff = day(now) - day(then);

  if (diff <= 0) return "hôm nay";
  if (diff === 1) return "hôm qua";
  if (diff < 30) return `${diff} ngày trước`;
  if (diff < 365) return `${Math.floor(diff / 30)} tháng trước`;
  return `${Math.floor(diff / 365)} năm trước`;
}

/** Prefixes the sign explicitly — direction must not rest on colour alone. */
export function formatSigned(amount: number) {
  const sign = amount > 0 ? "+" : amount < 0 ? "−" : "";
  return `${sign}${formatVnd(amount)}`;
}
