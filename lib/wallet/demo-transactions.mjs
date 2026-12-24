/**
 * One month of plausible wallet activity, defined as offsets from "now"
 * rather than fixed timestamps — a committed snapshot with hard-coded dates
 * would lose its "Hôm nay" group within a day and read as stale.
 *
 * Single source of truth for both consumers:
 *  - scripts/seed-events.mjs POSTs these through the real webhook locally.
 *  - lib/wallet/summary.ts falls back to them where no writable store exists.
 *
 * Plain .mjs with JSDoc so the TypeScript module and the Node script can both
 * import it without a build step.
 */

const TZ_OFFSET_MINUTES = 7 * 60; // Asia/Ho_Chi_Minh, UTC+7, no DST.

/** A Date at the given Vietnam wall-clock time, `n` days before today. */
export function daysAgo(n, hour, minute, now = new Date()) {
  const utcMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  return new Date(
    utcMidnight -
      n * 86_400_000 +
      (hour * 60 + minute - TZ_OFFSET_MINUTES) * 60_000,
  );
}

/**
 * @typedef {{ daysBack: number, hour: number, minute: number, amount: number,
 *             category: string, description: string, counterparty?: string,
 *             direction: "debit" | "credit" }} DemoSpec
 */

/** @type {DemoSpec[]} */
const SPECS = [
  // Previous month, so the dashboard has a prior period to sit against.
  { daysBack: 38, hour: 17, minute: 0, amount: 17_500_000, direction: "credit", category: "thu_nhap", description: "Lương tháng trước", counterparty: "FPT Software" },
  { daysBack: 36, hour: 11, minute: 20, amount: 1_250_000, direction: "debit", category: "hoa_don", description: "Tiền nhà tháng trước" },
  { daysBack: 35, hour: 19, minute: 5, amount: 420_000, direction: "debit", category: "an_uong", description: "Lẩu Kichi Kichi" },
  { daysBack: 34, hour: 8, minute: 40, amount: 38_000, direction: "debit", category: "di_chuyen", description: "Grab tới văn phòng" },
  { daysBack: 33, hour: 12, minute: 15, amount: 65_000, direction: "debit", category: "an_uong", description: "Cơm tấm Ba Ghiền" },
  { daysBack: 31, hour: 20, minute: 30, amount: 1_890_000, direction: "debit", category: "mua_sam", description: "Giày Nike Air" },
  { daysBack: 30, hour: 9, minute: 0, amount: 385_000, direction: "debit", category: "hoa_don", description: "Tiền điện EVN" },

  // Current month.
  { daysBack: 22, hour: 17, minute: 0, amount: 18_000_000, direction: "credit", category: "thu_nhap", description: "Lương tháng này", counterparty: "FPT Software" },
  { daysBack: 21, hour: 11, minute: 20, amount: 1_250_000, direction: "debit", category: "hoa_don", description: "Tiền nhà" },
  { daysBack: 20, hour: 8, minute: 15, amount: 42_000, direction: "debit", category: "di_chuyen", description: "Grab tới văn phòng" },
  { daysBack: 20, hour: 12, minute: 30, amount: 55_000, direction: "debit", category: "an_uong", description: "Bún chả Hương Liên" },
  { daysBack: 19, hour: 19, minute: 45, amount: 320_000, direction: "debit", category: "an_uong", description: "Ăn tối cùng team" },
  { daysBack: 18, hour: 7, minute: 50, amount: 35_000, direction: "debit", category: "di_chuyen", description: "Vé xe buýt tháng" },
  { daysBack: 18, hour: 14, minute: 10, amount: 89_000, direction: "debit", category: "an_uong", description: "The Coffee House" },
  { daysBack: 17, hour: 21, minute: 0, amount: 249_000, direction: "debit", category: "mua_sam", description: "Sách Tiki" },
  { daysBack: 16, hour: 9, minute: 30, amount: 415_000, direction: "debit", category: "hoa_don", description: "Tiền điện EVN" },
  { daysBack: 15, hour: 12, minute: 0, amount: 60_000, direction: "debit", category: "an_uong", description: "Cơm văn phòng" },
  { daysBack: 14, hour: 18, minute: 20, amount: 180_000, direction: "debit", category: "di_chuyen", description: "Grab về quê" },
  { daysBack: 13, hour: 10, minute: 0, amount: 120_000, direction: "debit", category: "hoa_don", description: "Nạp tiền điện thoại" },
  { daysBack: 12, hour: 13, minute: 15, amount: 75_000, direction: "debit", category: "an_uong", description: "Phở Thìn" },
  { daysBack: 11, hour: 20, minute: 40, amount: 1_450_000, direction: "debit", category: "mua_sam", description: "Áo khoác Uniqlo" },
  { daysBack: 10, hour: 8, minute: 20, amount: 45_000, direction: "debit", category: "di_chuyen", description: "Grab tới văn phòng" },
  { daysBack: 9, hour: 12, minute: 45, amount: 68_000, direction: "debit", category: "an_uong", description: "Cơm gà xối mỡ" },
  { daysBack: 8, hour: 19, minute: 0, amount: 230_000, direction: "debit", category: "an_uong", description: "Pizza 4P's" },
  { daysBack: 7, hour: 9, minute: 10, amount: 52_000, direction: "debit", category: "di_chuyen", description: "Grab tới sân bay" },
  { daysBack: 6, hour: 14, minute: 30, amount: 500_000, direction: "credit", category: "thu_nhap", description: "Hoàn tiền vé máy bay", counterparty: "Vietnam Airlines" },
  { daysBack: 5, hour: 11, minute: 0, amount: 95_000, direction: "debit", category: "an_uong", description: "Highlands Coffee" },
  { daysBack: 4, hour: 16, minute: 20, amount: 640_000, direction: "debit", category: "mua_sam", description: "Tai nghe Sony" },
  { daysBack: 3, hour: 8, minute: 30, amount: 40_000, direction: "debit", category: "di_chuyen", description: "Grab tới văn phòng" },
  { daysBack: 3, hour: 12, minute: 20, amount: 72_000, direction: "debit", category: "an_uong", description: "Bánh mì Huỳnh Hoa" },
  { daysBack: 2, hour: 18, minute: 50, amount: 158_000, direction: "debit", category: "an_uong", description: "Lotteria" },
  { daysBack: 2, hour: 21, minute: 15, amount: 30_000, direction: "debit", category: "khac", description: "Phí chuyển khoản" },
  { daysBack: 1, hour: 9, minute: 15, amount: 42_000, direction: "debit", category: "di_chuyen", description: "Grab" },
  { daysBack: 1, hour: 14, minute: 0, amount: 85_000, direction: "debit", category: "an_uong", description: "Highlands Coffee" },
  { daysBack: 0, hour: 8, minute: 45, amount: 38_000, direction: "debit", category: "di_chuyen", description: "Grab tới văn phòng" },
  { daysBack: 0, hour: 12, minute: 10, amount: 65_000, direction: "debit", category: "an_uong", description: "Cơm tấm" },
];

/**
 * Materializes the specs against `now`. Returns webhook `data` payloads —
 * the caller supplies the envelope, because the seed script needs
 * content-derived ids for idempotency while the UI fallback does not.
 */
export function demoTransactions(now = new Date()) {
  return SPECS.map((s, i) => {
    const occurred_at = daysAgo(s.daysBack, s.hour, s.minute, now).toISOString();
    return {
      transaction_id: `txn_demo_${String(i).padStart(3, "0")}`,
      direction: s.direction,
      amount: s.amount,
      currency: "VND",
      category: s.category,
      description: s.description,
      ...(s.counterparty ? { counterparty: s.counterparty } : {}),
      occurred_at,
    };
  });
}
