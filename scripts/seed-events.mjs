/**
 * Seeds the local event log by POSTing signed events through the real
 * webhook — not by writing .data/events.jsonl directly, so the seed
 * exercises signing, validation, and idempotency exactly as a provider would.
 *
 *   WEBHOOK_SIGNING_SECRET=<secret> node scripts/seed-events.mjs [baseUrl]
 *
 * Re-running is safe: ids are derived from the content, so a second run
 * reports every event as a duplicate and writes nothing.
 */
import { createHmac } from "node:crypto";
import { demoTransactions } from "../lib/wallet/demo-transactions.mjs";

const BASE = process.argv[2] ?? "http://localhost:3000";
const URL_ = `${BASE}/api/webhooks/transactions`;
const SECRET = process.env.WEBHOOK_SIGNING_SECRET;

if (!SECRET) {
  console.error("WEBHOOK_SIGNING_SECRET is required. See .env.example.");
  process.exit(2);
}

/** Content-derived, so re-seeding the same day is a no-op. */
const idFor = (data) =>
  "evt_" +
  createHmac("sha256", "seed")
    .update(`${data.occurred_at}|${data.description}|${data.amount}`)
    .digest("hex")
    .slice(0, 20);

const sign = (body) => {
  const t = Math.floor(Date.now() / 1000);
  const v1 = createHmac("sha256", SECRET).update(`${t}.${body}`, "utf8").digest("hex");
  return `t=${t},v1=${v1}`;
};

const TRANSACTIONS = demoTransactions();

let recorded = 0;
let duplicate = 0;
const failures = [];

for (const [i, data] of TRANSACTIONS.entries()) {
  const event = {
    id: idFor(data),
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
