/**
 * End-to-end check of POST /api/webhooks/transactions against a running
 * server. Exercises every response the OpenAPI spec documents.
 *
 *   WEBHOOK_SIGNING_SECRET=<secret> node scripts/test-webhook.mjs [baseUrl]
 */
import { createHmac, randomUUID } from "node:crypto";

const BASE = process.argv[2] ?? "http://localhost:3000";
const URL_ = `${BASE}/api/webhooks/transactions`;
const SECRET = process.env.WEBHOOK_SIGNING_SECRET;

if (!SECRET) {
  console.error("WEBHOOK_SIGNING_SECRET is required.");
  process.exit(2);
}

const sign = (body, secret = SECRET, t = Math.floor(Date.now() / 1000)) =>
  `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`, "utf8").digest("hex")}`;

const evt = (over = {}, dataOver = {}) => ({
  id: `evt_${randomUUID().replace(/-/g, "").slice(0, 20)}`,
  type: "transaction.created",
  created_at: new Date().toISOString(),
  data: {
    transaction_id: `txn_${randomUUID().slice(0, 8)}`,
    direction: "debit",
    amount: 85000,
    currency: "VND",
    category: "an_uong",
    description: "Highlands Coffee",
    occurred_at: new Date().toISOString(),
    ...dataOver,
  },
  ...over,
});

async function post(body, { signature, contentType = "application/json" } = {}) {
  const raw = typeof body === "string" ? body : JSON.stringify(body);
  const res = await fetch(URL_, {
    method: "POST",
    headers: {
      "content-type": contentType,
      "x-wallet-signature": signature ?? sign(raw),
    },
    body: raw,
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* non-JSON response */
  }
  return { status: res.status, json };
}

let passed = 0;
const failures = [];

function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failures.push(name);
    console.log(`  FAIL  ${name}\n          expected ${JSON.stringify(expected)}\n          actual   ${JSON.stringify(actual)}`);
  }
}

console.log(`\nPOST ${URL_}\n`);

// --- happy path ------------------------------------------------------------
const expense = evt();
{
  const r = await post(expense);
  check("expense accepted", [r.status, r.json?.received, r.json?.duplicate], [202, true, false]);
}
{
  const income = evt({}, { direction: "credit", amount: 18_000_000, category: "thu_nhap" });
  const r = await post(income);
  check("income accepted", [r.status, r.json?.duplicate], [202, false]);
}

// --- idempotency -----------------------------------------------------------
{
  const r = await post(expense);
  check("replayed id is a duplicate, not a second row", [r.status, r.json?.duplicate], [202, true]);
}

// --- signature -------------------------------------------------------------
{
  const r = await post(evt(), { signature: sign(JSON.stringify(evt()), "wrong-secret") });
  check("wrong secret rejected", [r.status, r.json?.error?.code], [401, "invalid_signature"]);
}
{
  const body = JSON.stringify(evt());
  const stale = Math.floor(Date.now() / 1000) - 600;
  const r = await post(body, { signature: sign(body, SECRET, stale) });
  check("stale timestamp rejected (replay protection)", [r.status, r.json?.error?.code], [401, "invalid_signature"]);
}
{
  const r = await post(evt(), { signature: "garbage" });
  check("malformed signature header rejected", [r.status, r.json?.error?.code], [401, "invalid_signature"]);
}
{
  // Signature valid for the original bytes, body tampered afterwards.
  const original = JSON.stringify(evt());
  const sig = sign(original);
  const tampered = original.replace('"amount":85000', '"amount":1');
  const r = await post(tampered, { signature: sig });
  check("tampered body rejected", [r.status, r.json?.error?.code], [401, "invalid_signature"]);
}

// --- validation ------------------------------------------------------------
{
  const r = await post(evt({}, { amount: 85000.5 }));
  check("fractional amount rejected (VND has no minor unit)", [r.status, r.json?.error?.code], [400, "invalid_payload"]);
}
{
  const r = await post(evt({}, { amount: -5000 }));
  check("negative amount rejected (direction carries the sign)", [r.status, r.json?.error?.code], [400, "invalid_payload"]);
}
{
  const r = await post(evt({ type: "transaction.updated" }));
  check("unknown event type rejected, not ignored", [r.status, r.json?.error?.code], [400, "invalid_payload"]);
}
{
  const r = await post(evt({}, { currency: "USD" }));
  check("non-VND currency rejected", [r.status, r.json?.error?.code], [400, "invalid_payload"]);
}
{
  const r = await post(evt({}, { surprise: "extra" }));
  check("unknown field rejected (strict schema)", [r.status, r.json?.error?.code], [400, "invalid_payload"]);
}
{
  const r = await post("{not json");
  check("malformed JSON rejected", [r.status, r.json?.error?.code], [400, "invalid_payload"]);
}
{
  const r = await post(evt({}, { amount: "85000" }));
  const detail = r.json?.error?.details?.[0]?.field;
  check("validation names the offending field", [r.status, detail], [400, "data.amount"]);
}
{
  // category is optional and defaults to khac
  const e = evt();
  delete e.data.category;
  const r = await post(e);
  check("category optional, defaults server-side", [r.status, r.json?.duplicate], [202, false]);
}

// --- transport -------------------------------------------------------------
{
  const r = await post(evt(), { contentType: "text/plain" });
  check("wrong content-type rejected", [r.status, r.json?.error?.code], [415, "unsupported_media_type"]);
}
{
  const big = evt({}, { description: "x".repeat(70 * 1024) });
  const r = await post(big);
  check("oversized body rejected before parsing", [r.status, r.json?.error?.code], [413, "payload_too_large"]);
}

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) {
  console.log(failures.map((f) => `  - ${f}`).join("\n"));
  process.exit(1);
}
