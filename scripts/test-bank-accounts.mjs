#!/usr/bin/env node
/**
 * Two layers, checked separately, because they can fail for different
 * reasons and a single pass/fail would hide which.
 *
 *  1. The mock upstream against `api/bank-accounts.upstream.yaml`. This is
 *     the spec's own rules made executable — "at most one primary" and
 *     "the server sets balanceUpdatedAt" either hold or they do not. The
 *     mock is spawned here, so this half always runs.
 *
 *  2. This app's `/api/bank-accounts`, if a dev server is up. Whichever
 *     upstream that server points at, the proxy's own contract is asserted:
 *     a live one must give snake_case rows the screen can render, an
 *     unreachable one must give a well-formed 502.
 */
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const MOCK_PORT = Number(process.env.MOCK_PORT ?? 4123);
const MOCK = `http://localhost:${MOCK_PORT}/api/wallet/bank-accounts`;
const APP = process.env.APP_URL ?? "http://localhost:3000";

let passed = 0;
const failures = [];

function check(name, actual, expected) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failures.push(name);
    console.log(`  FAIL  ${name}\n          expected ${e}\n          got      ${a}`);
  }
}

async function req(url, init) {
  const res = await fetch(url, {
    method: init?.method ?? "GET",
    headers: {
      accept: "application/json",
      ...(init?.body !== undefined && { "content-type": "application/json" }),
    },
    ...(init?.body !== undefined && { body: JSON.stringify(init.body) }),
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function waitFor(url, attempts = 40) {
  for (let i = 0; i < attempts; i++) {
    try {
      await fetch(url);
      return true;
    } catch {
      await sleep(150);
    }
  }
  return false;
}

// --- 1. the mock, against the spec -----------------------------------------

const mock = spawn(process.execPath, ["scripts/mock-bank-accounts.mjs"], {
  env: { ...process.env, MOCK_PORT: String(MOCK_PORT) },
  stdio: "ignore",
});

try {
  if (!(await waitFor(MOCK))) throw new Error(`mock did not start on ${MOCK_PORT}`);

  console.log("\nupstream mock vs api/bank-accounts.upstream.yaml\n");

  const list = await req(MOCK);
  check("list is 200", list.status, 200);
  check("list is wrapped in the success envelope", list.json?.success, true);
  check("list returns an array", Array.isArray(list.json?.data?.accounts), true);
  check(
    "account numbers are strings, so leading zeros survive",
    list.json.data.accounts.every((a) => typeof a.accountNumber === "string"),
    true,
  );
  check(
    "a leading zero is actually preserved",
    list.json.data.accounts.some((a) => a.accountNumber.startsWith("0")),
    true,
  );
  check(
    "balances are whole đồng",
    list.json.data.accounts.every((a) => Number.isInteger(a.balance)),
    true,
  );
  check(
    "exactly one account is primary",
    list.json.data.accounts.filter((a) => a.isPrimary).length,
    1,
  );

  const created = await req(MOCK, {
    method: "POST",
    body: {
      bankCode: "ACB",
      bankName: "ACB",
      accountNumber: "268135790",
      accountType: "payment",
      balance: 2500000,
      isPrimary: true,
    },
  });
  check("create is 201", created.status, 201);
  check("create echoes a server-generated id", typeof created.json?.data?.id, "string");
  check("create stamps balanceUpdatedAt", typeof created.json?.data?.balanceUpdatedAt, "string");
  check("create defaults currency to VND", created.json?.data?.currency, "VND");

  const afterCreate = await req(MOCK);
  check(
    "setting a new primary demotes the old one",
    afterCreate.json.data.accounts.filter((a) => a.isPrimary).length,
    1,
  );
  check(
    "the new account is the primary",
    afterCreate.json.data.accounts.find((a) => a.isPrimary)?.id,
    created.json.data.id,
  );

  const dup = await req(MOCK, {
    method: "POST",
    body: {
      bankCode: "ACB",
      bankName: "ACB",
      accountNumber: "268135790",
      accountType: "payment",
      balance: 1,
    },
  });
  check("same bank + same number is a 409", dup.status, 409);

  const bad = await req(MOCK, {
    method: "POST",
    body: { bankCode: "X", bankName: "X", accountNumber: "12ab", accountType: "wallet", balance: -1 },
  });
  check("a malformed body is a 400", bad.status, 400);
  check(
    "the 400 names the offending fields",
    (bad.json?.errors ?? []).map((e) => e.field).sort(),
    ["accountNumber", "accountType", "balance"],
  );

  const forged = await req(MOCK, {
    method: "POST",
    body: {
      bankCode: "VIB",
      bankName: "VIB",
      accountNumber: "555666777",
      accountType: "payment",
      balance: 10,
      balanceUpdatedAt: "2001-01-01T00:00:00+07:00",
    },
  });
  check("a client cannot backdate balanceUpdatedAt", forged.status, 400);

  const before = created.json.data.balanceUpdatedAt;
  await sleep(5);
  const patched = await req(`${MOCK}/${created.json.data.id}`, {
    method: "PATCH",
    body: { balance: 2600000 },
  });
  check("patch is 200", patched.status, 200);
  check("changing the balance moves balanceUpdatedAt", patched.json.data.balanceUpdatedAt !== before, true);

  const noop = await req(`${MOCK}/${created.json.data.id}`, { method: "PATCH", body: {} });
  check("an empty patch is a 400, not a silent no-op", noop.status, 400);

  const missing = await req(`${MOCK}/does-not-exist`, { method: "PATCH", body: { balance: 1 } });
  check("patching an unknown id is a 404", missing.status, 404);

  const removed = await req(`${MOCK}/${created.json.data.id}`, { method: "DELETE" });
  check("delete is 200", removed.status, 200);

  // The spec calls for a soft delete, and this is the assertion that keeps
  // the mock honest about it — it hard-deleted for a while, which made the
  // reference implementation disagree with the live service it models.
  const afterDelete = await req(MOCK);
  const closed = (afterDelete.json?.data?.accounts ?? []).find(
    (a) => a.id === created.json.data.id,
  );
  check("a deleted row stays in the list", Boolean(closed), true);
  check("…carrying status closed, for the client to filter", closed?.status, "closed");
  // Otherwise rule 2 ("at most one primary") would let a closed row hold the
  // slot and block every surviving account from being promoted.
  check("…and no longer claiming to be primary", closed?.isPrimary, false);

  const gone = await req(`${MOCK}/${created.json.data.id}`, { method: "DELETE" });
  check("deleting twice is a 404", gone.status, 404);

  // --- 2. this app's proxy -------------------------------------------------

  console.log("\nthis app's /api/bank-accounts\n");

  let app;
  try {
    app = await req(`${APP}/api/bank-accounts`);
  } catch {
    console.log("  SKIP  no dev server on " + APP);
  }

  if (app) {
    if (app.status === 502) {
      check("an unreachable upstream surfaces as 502", app.status, 502);
      check("the 502 carries our error code", app.json?.error?.code, "upstream_unavailable");
      console.log("\n  note: the upstream did not answer, so the proxy's success");
      console.log("        path was not exercised. Point BANK_ACCOUNTS_API_URL");
      console.log("        at the mock to cover it.");
    } else {
      check("list is 200", app.status, 200);
      check("the payload is snake_case for our clients", Array.isArray(app.json?.data), true);
      check(
        "every row carries the fields the screen renders",
        (app.json.data ?? []).every(
          (a) =>
            typeof a.bank_name === "string" &&
            typeof a.account_number === "string" &&
            Number.isInteger(a.balance) &&
            typeof a.balance_updated_at === "string",
        ),
        true,
      );

      const rejected = await req(`${APP}/api/bank-accounts`, {
        method: "POST",
        body: { bank_code: "X", bank_name: "", account_number: "12ab", account_type: "wallet", balance: -1 },
      });
      check("a malformed body is rejected before the round trip", rejected.status, 400);
      check("the rejection is coded invalid_body", rejected.json?.error?.code, "invalid_body");
    }
  }
} finally {
  mock.kill();
}

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) process.exit(1);
