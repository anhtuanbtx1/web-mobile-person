// Locale is a literal, not navigator.language, so the server and the client
// always agree — vi-VN grouping is identical in Node's ICU and every browser.
const vnd = new Intl.NumberFormat("vi-VN");

/** 12480500 → "12.480.500". Render the ₫ separately so it can be styled. */
export function formatVnd(amount: number) {
  return vnd.format(Math.abs(amount));
}

/** Prefixes the sign explicitly — direction must not rest on colour alone. */
export function formatSigned(amount: number) {
  const sign = amount > 0 ? "+" : amount < 0 ? "−" : "";
  return `${sign}${formatVnd(amount)}`;
}
