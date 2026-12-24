/**
 * Contract checks for the wallet read API against a running server.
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
  return { status: res.status, json, headers: res.headers };
};

console.log(`\n${BASE}\n`);

// --- /api/summary ----------------------------------------------------------
const summary = await get("/api/summary");
{
  const s = summary.json;
  check("summary 200", summary.status, 200);
  check("defaults to the current month", /^\d{4}-(0[1-9]|1[0-2])$/.test(s?.month ?? ""), true);
  check("currency is VND", s?.currency, "VND");
  check(
    "spent equals the sum of its slices",
    s?.spent,
    s?.spending.reduce((a, x) => a + x.amount, 0),
  );
  check(
    "every amount is a positive integer",
    s?.spending.every((x) => Number.isInteger(x.amount) && x.amount > 0),
    true,
  );
  check(
    "slices carry a display label and a colour slot",
    s?.spending.every((x) => typeof x.label === "string" && x.slot !== undefined),
    true,
  );
  check(
    "categories appear in fixed order, not by size",
    s?.spending.map((x) => x.category),
    ["an_uong", "di_chuyen", "mua_sam", "hoa_don", "khac"].filter((c) =>
      s?.spending.some((x) => x.category === c),
    ),
  );
}
{
  const r = await get("/api/summary?month=2019-01");
  check("a month with no data is 200 with empty spending", [r.status, r.json?.spending], [200, []]);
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
{
  const r = await get("/api/transactions");
  check("transactions 200", r.status, 200);
  check("default limit is 20", r.json?.data.length <= 20, true);
  check(
    "newest first",
    r.json?.data.every(
      (t, i, a) => i === 0 || a[i - 1].occurred_at >= t.occurred_at,
    ),
    true,
  );
  check(
    "amounts positive, direction carries the sign",
    r.json?.data.every((t) => t.amount > 0 && ["debit", "credit"].includes(t.direction)),
    true,
  );
}
{
  const page1 = await get("/api/transactions?limit=5");
  check("limit honoured", page1.json?.data.length, 5);
  check("a next cursor is offered", typeof page1.json?.next_cursor, "string");

  const page2 = await get(
    `/api/transactions?limit=5&cursor=${encodeURIComponent(page1.json.next_cursor)}`,
  );
  check("second page returns rows", page2.json?.data.length > 0, true);

  const ids1 = page1.json.data.map((t) => t.id);
  const ids2 = page2.json.data.map((t) => t.id);
  check("pages do not overlap", ids1.some((id) => ids2.includes(id)), false);
  check(
    "page 2 is strictly older than page 1",
    page2.json.data[0].occurred_at <= page1.json.data.at(-1).occurred_at,
    true,
  );
}
{
  // Walk to the end; the last page must say so rather than loop forever.
  let cursor = null;
  let pages = 0;
  let seen = 0;
  do {
    const r = await get(
      `/api/transactions?limit=10${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
    );
    cursor = r.json.next_cursor;
    seen += r.json.data.length;
    pages++;
  } while (cursor && pages < 20);
  check("paging terminates with a null cursor", cursor, null);
  check("walked more than one page", pages > 1, true);
  check("saw every transaction", seen > 30, true);
}
{
  const r = await get("/api/transactions?direction=credit&limit=50");
  check(
    "direction filter applied",
    r.json?.data.every((t) => t.direction === "credit"),
    true,
  );
}
{
  const r = await get("/api/transactions?category=an_uong&limit=50");
  check(
    "category filter applied",
    r.json?.data.every((t) => t.category === "an_uong"),
    true,
  );
}
{
  const r = await get("/api/transactions?from=2019-01-01T00:00:00Z&to=2019-12-31T23:59:59Z");
  check("empty match is 200, not 404", [r.status, r.json?.data, r.json?.next_cursor], [200, [], null]);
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
  const r = await get("/api/transactions?category=nonsense");
  check("unknown category rejected, not ignored", [r.status, r.json?.error?.code], [400, "invalid_query"]);
}
{
  const r = await get("/api/transactions?from=not-a-date");
  check("malformed date rejected", [r.status, r.json?.error?.code], [400, "invalid_query"]);
}

// --- cross-endpoint consistency -------------------------------------------
{
  const all = await get("/api/transactions?limit=100");
  const month = summary.json.month;
  const inMonth = all.json.data.filter(
    (t) =>
      t.direction === "debit" &&
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Ho_Chi_Minh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      })
        .format(new Date(t.occurred_at))
        .slice(0, 7) === month,
  );
  const total = inMonth.reduce((a, t) => a + t.amount, 0);
  check("summary.spent matches the transactions it claims to cover", summary.json.spent, total);
}

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) {
  console.log(failures.map((f) => `  - ${f}`).join("\n"));
  process.exit(1);
}
