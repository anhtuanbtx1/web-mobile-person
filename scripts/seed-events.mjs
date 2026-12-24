/**
 * Seeds realistic wallet activity by POSTing signed events through the real
 * webhook — not by writing .data/events.jsonl directly, so the seed exercises
 * signing, validation, and idempotency exactly as a provider would.
 *
 *   WEBHOOK_SIGNING_SECRET=<secret> node scripts/seed-events.mjs [baseUrl]
 *
 * Re-running is safe: ids are derived from the content, so a second run
 * reports every event as a duplicate and writes nothing.
 */
import { createHmac } from "node:crypto";

const BASE = process.argv[2] ?? "http://localhost:3000";
const URL_ = `${BASE}/api/webhooks/transactions`;
const SECRET = process.env.WEBHOOK_SIGNING_SECRET;

if (!SECRET) {
  console.error("WEBHOOK_SIGNING_SECRET is required. See .env.example.");
  process.exit(2);
}

const TZ_OFFSET = 7 * 60; // Asia/Ho_Chi_Minh, UTC+7, no DST.

/** A Date at the given local VN wall-clock time, N days before today. */
function daysAgo(n, hour, minute) {
  const now = new Date();
  const utcMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  const ms =
    utcMidnight - n * 86_400_000 + (hour * 60 + minute - TZ_OFFSET) * 60_000;
  return new Date(ms);
}

/** Stable digest of the content, so re-seeding is idempotent. */
const digest = (t) =>
  createHmac("sha256", "seed")
    .update(`${t.occurred_at}|${t.description}|${t.amount}`)
    .digest("hex");

const expense = (daysBack, h, m, amount, category, description) => {
  const occurred_at = daysAgo(daysBack, h, m).toISOString();
  return {
    transaction_id: `txn_${digest({ occurred_at, description, amount }).slice(0, 12)}`,
    direction: "debit",
    amount,
    currency: "VND",
    category,
    description,
    occurred_at,
  };
};

const income = (daysBack, h, m, amount, description, counterparty) => {
  const occurred_at = daysAgo(daysBack, h, m).toISOString();
  return {
    transaction_id: `txn_${digest({ occurred_at, description, amount }).slice(0, 12)}`,
    direction: "credit",
    amount,
    currency: "VND",
    category: "thu_nhap",
    description,
    counterparty,
    occurred_at,
  };
};

// A month of plausible activity: salary in, daily small spend, a few bills.
const TRANSACTIONS = [
  // --- previous month, so the dashboard has something to compare against ---
  income(38, 17, 0, 17_500_000, "Lương tháng trước", "FPT Software"),
  expense(36, 11, 20, 1_250_000, "hoa_don", "Tiền nhà tháng trước"),
  expense(35, 19, 5, 420_000, "an_uong", "Lẩu Kichi Kichi"),
  expense(34, 8, 40, 38_000, "di_chuyen", "Grab tới văn phòng"),
  expense(33, 12, 15, 65_000, "an_uong", "Cơm tấm Ba Ghiền"),
  expense(31, 20, 30, 1_890_000, "mua_sam", "Giày Nike Air"),
  expense(30, 9, 0, 385_000, "hoa_don", "Tiền điện EVN"),

  // --- current month ---
  income(22, 17, 0, 18_000_000, "Lương tháng 12", "FPT Software"),
  expense(21, 11, 20, 1_250_000, "hoa_don", "Tiền nhà tháng 12"),
  expense(20, 8, 15, 42_000, "di_chuyen", "Grab tới văn phòng"),
  expense(20, 12, 30, 55_000, "an_uong", "Bún chả Hương Liên"),
  expense(19, 19, 45, 320_000, "an_uong", "Ăn tối cùng team"),
  expense(18, 7, 50, 35_000, "di_chuyen", "Xe buýt tháng"),
  expense(18, 14, 10, 89_000, "an_uong", "The Coffee House"),
  expense(17, 21, 0, 249_000, "mua_sam", "Sách Tiki"),
  expense(16, 9, 30, 415_000, "hoa_don", "Tiền điện EVN"),
  expense(15, 12, 0, 60_000, "an_uong", "Cơm văn phòng"),
  expense(14, 18, 20, 180_000, "di_chuyen", "Grab về quê"),
  expense(13, 10, 0, 120_000, "hoa_don", "Nạp tiền điện thoại"),
  expense(12, 13, 15, 75_000, "an_uong", "Phở Thìn"),
  expense(11, 20, 40, 1_450_000, "mua_sam", "Áo khoác Uniqlo"),
  expense(10, 8, 20, 45_000, "di_chuyen", "Grab tới văn phòng"),
  expense(9, 12, 45, 68_000, "an_uong", "Cơm gà Xối Mỡ"),
  expense(8, 19, 0, 230_000, "an_uong", "Pizza 4P's"),
  expense(7, 9, 10, 52_000, "di_chuyen", "Grab tới sân bay"),
  income(6, 14, 30, 500_000, "Hoàn tiền vé máy bay", "Vietnam Airlines"),
  expense(5, 11, 0, 95_000, "an_uong", "Highlands Coffee"),
  expense(4, 16, 20, 640_000, "mua_sam", "Tai nghe Sony"),
  expense(3, 8, 30, 40_000, "di_chuyen", "Grab tới văn phòng"),
  expense(3, 12, 20, 72_000, "an_uong", "Bánh mì Huỳnh Hoa"),
  expense(2, 18, 50, 158_000, "an_uong", "Lotteria"),
  expense(2, 21, 15, 30_000, "khac", "Phí chuyển khoản"),
  expense(1, 9, 15, 42_000, "di_chuyen", "Grab"),
  expense(1, 14, 0, 85_000, "an_uong", "Highlands Coffee"),
  expense(0, 8, 45, 38_000, "di_chuyen", "Grab tới văn phòng"),
  expense(0, 12, 10, 65_000, "an_uong", "Cơm tấm"),
];

const sign = (body) => {
  const t = Math.floor(Date.now() / 1000);
  const v1 = createHmac("sha256", SECRET)
    .update(`${t}.${body}`, "utf8")
    .digest("hex");
  return `t=${t},v1=${v1}`;
};

let recorded = 0;
let duplicate = 0;
const failures = [];

for (const [i, data] of TRANSACTIONS.entries()) {
  const event = {
    id: `evt_${digest(data).slice(0, 20)}`,
    type: "transaction.created",
    created_at: data.occurred_at,
    data,
  };
  const body = JSON.stringify(event);

  const res = await fetch(URL_, {
    method: "POST",
    headers: { "content-type": "application/json", "x-wallet-signature": sign(body) },
    body,
  });

  const json = await res.json().catch(() => null);

  if (res.status !== 202) {
    failures.push(`#${i} ${data.description}: ${res.status} ${JSON.stringify(json)}`);
    continue;
  }
  json?.duplicate ? duplicate++ : recorded++;
}

console.log(
  `\n${TRANSACTIONS.length} events sent → ${recorded} recorded, ${duplicate} already present, ${failures.length} failed`,
);
if (failures.length) {
  console.log(failures.map((f) => `  - ${f}`).join("\n"));
  process.exit(1);
}
