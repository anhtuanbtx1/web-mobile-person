/**
 * Bank identity: the picker's list, and how a `bank_code` finds its logo.
 *
 * Logos are the `-round` variants from vnlogos, copied into
 * `public/logos/banks/` by `npm run logos:sync`. The round variant is the
 * one used everywhere because it carries its own white disc — a bare
 * wordmark is dark-on-transparent and would disappear in dark mode, and
 * recolouring a bank's logo is not ours to do.
 *
 * They are static files rather than generated components on purpose:
 * `bank_code` arrives from the API and can be any of the 78, so importing
 * components would mean bundling all of them to render three.
 */

/** Every id with a file in `public/logos/banks`. Generated from that
 *  directory — keep it in step with `npm run logos:sync`. */
const LOGO_IDS = new Set([
  "abb", "acb", "agribank", "bab", "baokim", "bidc", "bidv", "bnp-hcm",
  "bnp-hn", "bochk", "bvb", "bvbh", "cake", "cathay", "cimb", "citi",
  "coopbank", "ctg", "dbs", "eib", "esun", "gpb", "hdb", "hlb", "hsbc",
  "ibk-hcm", "ibk-hn", "icbc", "ivb", "kbank", "kebhana-hcm", "kebhana-hn",
  "klb", "kookmin-hcm", "kookmin-hn", "lpb", "mafc", "mbb", "mbv",
  "momo-wallet", "msb", "mvas", "nab", "ncb", "nonghyup", "ocb", "pbvn",
  "pgb", "pvcb", "pvcbpay", "sc", "scb", "seab", "sgb", "shb", "shinhan",
  "sinopac", "stb", "tcb", "timo", "tnex", "tpb", "ubank", "uob", "vab",
  "vbb", "vbsp", "vcb", "vcbneo", "vib", "vicasso", "vikki", "vnptmoney",
  "vpb", "vrb", "vtlmoney", "woori", "zalopay-wallet",
]);

/**
 * Codes already stored upstream that are not the logo's id. `MB` is the
 * one that matters today — three seeded accounts use it and the file is
 * `mbb`. The rest are spellings a human might reasonably have typed.
 */
const LOGO_ALIASES: Record<string, string> = {
  mb: "mbb",
  mbbank: "mbb",
  vtb: "ctg",
  // VietinBank's old ticker, still in plenty of Vietnamese systems.
  icb: "ctg",
  vietinbank: "ctg",
  agr: "agribank",
  vba: "agribank",
  vbard: "agribank",
  // Eximbank: the live data uses EXB, the logo is filed under eib.
  exb: "eib",
  // NCB traded as NVB; SeABank as SSB.
  nvb: "ncb",
  ssb: "seab",
  abbank: "abb",
  kienlongbank: "klb",
  techcombank: "tcb",
  vietcombank: "vcb",
  sacombank: "stb",
  eximbank: "eib",
  vpbank: "vpb",
  tpbank: "tpb",
  momo: "momo-wallet",
  zalopay: "zalopay-wallet",
};

/**
 * `bank_code` → logo id, or null when there is no logo to show. Null is a
 * normal answer, not a failure: a code can come from another client, and
 * "Ngân hàng khác" has no logo by definition.
 */
export function bankLogoId(code: string | null | undefined): string | null {
  if (!code) return null;
  const key = code.trim().toLowerCase();
  const id = LOGO_ALIASES[key] ?? key;
  return LOGO_IDS.has(id) ? id : null;
}

export const bankLogoSrc = (id: string) => `/logos/banks/${id}-round.svg`;

/**
 * The picker. Not all 78 — a native select of that length is a worse
 * control than a short list plus "khác", and these cover the banks a
 * personal wallet actually touches. Adding one is a single row, and the
 * logo follows automatically as long as `code` resolves above.
 */
export const BANKS: { code: string; name: string }[] = [
  { code: "VCB", name: "Vietcombank" },
  { code: "TCB", name: "Techcombank" },
  { code: "BIDV", name: "BIDV" },
  // CTG, not the VTB I first invented: it is VietinBank's actual ticker and
  // the id every logo set files it under.
  { code: "CTG", name: "VietinBank" },
  { code: "MB", name: "MB Bank" },
  { code: "ACB", name: "ACB" },
  { code: "VPB", name: "VPBank" },
  { code: "TPB", name: "TPBank" },
  { code: "STB", name: "Sacombank" },
  { code: "AGR", name: "Agribank" },
  { code: "SHB", name: "SHB" },
  { code: "HDB", name: "HDBank" },
  { code: "VIB", name: "VIB" },
  { code: "MSB", name: "MSB" },
  { code: "OCB", name: "OCB" },
  { code: "EIB", name: "Eximbank" },
  { code: "LPB", name: "LPBank" },
  { code: "SEAB", name: "SeABank" },
  { code: "SCB", name: "SCB" },
  { code: "NAB", name: "Nam A Bank" },
  { code: "OTHER", name: "Ngân hàng khác" },
];
