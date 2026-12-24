/**
 * Contract checks for the wallet read API against a running server.
 * These hit the live upstream, so a failure can mean our mapping broke or
 * theirs did — the output distinguishes the two where it can.
 *
 *   node scripts/test-api.mjs [baseUrl]
 */
const BASE = process.argv[2] ?? "http://localhost:3000";

let passed = 0;
const failures = [];

function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failures.push(name);
    console.log(
      `  FAIL  ${name}\n          expected ${JSON.stringify(expected)}\n          actual   ${JSON.stringify(actual)}`,
    );
  }
}

const get = async (path) => {
  const res = await fetch(`${BASE}${path}`, { headers: { accept: "application/json" } });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
};

console.log(`\n${BASE}\n`);

// --- /api/summary ----------------------------------------------------------
const summary = await get("/api/summary");
{
  const s = summary.json;
  check("summary 200", summary.status, 200);
  check("currency is VND", s?.currency, "VND");

  check(
    "period covers a whole Vietnam month",
    [s?.period.from.endsWith("T17:00:00.000Z"), s?.period.to.endsWith("T16:59:59.999Z")],
    [true, true],
  );
  check("period carries a mid-sentence label", /^tháng \d{1,2}$/.test(s?.period.label ?? ""), true);

  // The headline and its two supporting figures must agree, or the hero
  // contradicts itself on screen.
  check("net equals income minus expense", s?.net, s?.income - s?.expense);

  check(
    "every figure is a whole đồng",
    [s?.income, s?.expense, s?.net].every(Number.isInteger),
    true,
  );
  check("budget is gone — income is the denominator now", "budget" in (s ?? {}), false);

  // The trend drives a chart that reads left to right in time, and each
  // point's own three figures have to agree the way the headline's do.
  check(
    "trend is ascending by month",
    s?.trend.map((p) => p.month),
    [...(s?.trend.map((p) => p.month) ?? [])].sort(),
  );
  check(
    "every trend month is YYYY-MM",
    s?.trend.every((p) => /^\d{4}-\d{2}$/.test(p.month)),
    true,
  );
  check(
    "each trend point's net equals its income minus expense",
    s?.trend.every((p) => p.net === p.income - p.expense),
    true,
  );
  // The period on screen is the one the hero describes; if it were missing
  // from the strip, the marked column would silently be the wrong month.
  check(
    "the requested month appears in the trend",
    s?.trend.some((p) => p.month === s?.period.to.slice(0, 7)),
    true,
  );
  check(
    "spending amounts are positive integers",
    s?.spending.every((x) => Number.isInteger(x.amount) && x.amount > 0),
    true,
  );
  check(
    "spending totals the reported expense",
    s?.spending.reduce((a, x) => a + x.amount, 0),
    s?.expense,
  );
  check(
    "income categories are excluded from spending",
    s?.spending.some((x) => x.category_id === "cat-luong"),
    false,
  );
  check(
    "slices are ordered by id, matching slot assignment",
    s?.spending.map((x) => x.category_id),
    [...(s?.spending.map((x) => x.category_id) ?? [])].sort(),
  );
  check(
    "slots are assigned by identity, not rank",
    s?.spending.every((x, i) => (i < 4 ? x.slot === i + 1 : x.slot === "other")),
    true,
  );
  check(
    "every slice has a display label",
    s?.spending.every((x) => typeof x.label === "string" && x.label.length > 0),
    true,
  );
}
{
  const r = await get("/api/summary?month=2019-01");
  check(
    "a month with no data is 200 with zeroed totals",
    [r.status, r.json?.spending, r.json?.income, r.json?.expense],
    [200, [], 0, 0],
  );
}
{
  const r = await get("/api/summary?month=2026-13");
  check("month 13 rejected", [r.status, r.json?.error?.code], [400, "invalid_query"]);
}
{
  const r = await get("/api/summary?month=december");
  check("non-numeric month rejected", [r.status, r.json?.error?.code], [400, "invalid_query"]);
}

// --- /api/transactions -----------------------------------------------------
const page = await get("/api/transactions?limit=100");
{
  const d = page.json?.data ?? [];
  check("transactions 200", page.status, 200);
  check("newest first", d.every((t, i) => i === 0 || d[i - 1].occurred_at >= t.occurred_at), true);
  check(
    "amount positive, direction carries the sign",
    d.every((t) => t.amount > 0 && ["debit", "credit"].includes(t.direction)),
    true,
  );
  check("amounts are whole đồng", d.every((t) => Number.isInteger(t.amount)), true);
  check(
    "each transaction names its category",
    d.every((t) => t.category?.id && t.category?.name),
    true,
  );

  // The bug this guards: "Hóa đơn" slugged to `cat-hoa-đon` because đ is a
  // precomposed letter that NFD leaves alone, so no transaction matched a
  // category_id taken from the summary.
  const summaryIds = new Set((summary.json?.spending ?? []).map((x) => x.category_id));
  const debitIds = new Set(d.filter((t) => t.direction === "debit").map((t) => t.category.id));
  check(
    "transaction category ids match the summary's",
    [...debitIds].filter((id) => !summaryIds.has(id)),
    [],
  );
}
{
  const p1 = await get("/api/transactions?limit=2");
  check("limit honoured", p1.json?.data.length, 2);

  if (p1.json?.next_cursor) {
    const p2 = await get(
      `/api/transactions?limit=2&cursor=${encodeURIComponent(p1.json.next_cursor)}`,
    );
    const ids1 = p1.json.data.map((t) => t.id);
    const ids2 = p2.json.data.map((t) => t.id);
    check("pages do not overlap", ids1.some((id) => ids2.includes(id)), false);
    check(
      "page 2 is not newer than page 1",
      p2.json.data[0].occurred_at <= p1.json.data.at(-1).occurred_at,
      true,
    );
  }

  // Walk to the end; the last page must say so rather than loop.
  let cursor = null;
  let pages = 0;
  do {
    const r = await get(
      `/api/transactions?limit=2${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
    );
    cursor = r.json.next_cursor;
    pages++;
  } while (cursor && pages < 20);
  check("paging terminates with a null cursor", cursor, null);
}
{
  const r = await get("/api/transactions?direction=credit&limit=50");
  check("direction filter applied", r.json?.data.every((t) => t.direction === "credit"), true);
}
{
  const id = summary.json?.spending?.[0]?.category_id;
  const r = await get(`/api/transactions?category_id=${id}&limit=50`);
  check(
    `category filter returns rows for ${id}`,
    [r.status, r.json.data.length > 0, r.json.data.every((t) => t.category.id === id)],
    [200, true, true],
  );
}
{
  const r = await get("/api/transactions?from=2019-01-01T00:00:00Z&to=2019-12-31T23:59:59Z");
  check(
    "empty match is 200, not 404",
    [r.status, r.json?.data, r.json?.next_cursor],
    [200, [], null],
  );
}
{
  const r = await get("/api/transactions?from=2026-12-31T00:00:00Z&to=2026-01-01T00:00:00Z");
  check("reversed range rejected", [r.status, r.json?.error?.details?.[0]?.field], [400, "from"]);
}
{
  const r = await get("/api/transactions?limit=101");
  check("limit above the cap rejected", [r.status, r.json?.error?.code], [400, "invalid_query"]);
}
{
  const r = await get("/api/transactions?limit=0");
  check("limit 0 rejected", [r.status, r.json?.error?.code], [400, "invalid_query"]);
}
{
  const r = await get("/api/transactions?limit=abc");
  check("non-numeric limit rejected", [r.status, r.json?.error?.details?.[0]?.field], [400, "limit"]);
}
{
  const r = await get("/api/transactions?direction=sideways");
  check("unknown direction rejected, not ignored", [r.status, r.json?.error?.code], [400, "invalid_query"]);
}
{
  const r = await get("/api/transactions?from=not-a-date");
  check("malformed date rejected", [r.status, r.json?.error?.code], [400, "invalid_query"]);
}

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) {
  console.log(failures.map((f) => `  - ${f}`).join("\n"));
  process.exit(1);
}
