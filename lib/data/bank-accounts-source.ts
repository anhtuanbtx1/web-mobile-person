import { UpstreamError } from "./upstream-source";
import {
  UpstreamRejection,
  type AccountStatus,
  type AccountType,
  type BankAccount,
  type BankAccountInput,
  type BankAccountPatch,
  type BankAccountSource,
} from "./bank-accounts";

/**
 * Adapter for the bank-accounts endpoints requested in
 * `api/bank-accounts.upstream.yaml`. The only module that knows the
 * upstream's camelCase shape and its `{ success, data }` envelope.
 *
 * Management-portal owns the database and these endpoints are live. One
 * known divergence from the spec: `bankName` comes back with its Vietnamese
 * diacritics destroyed ("Ngân hàng" → "Ng?n h?ng"), the signature of a
 * VARCHAR column where `api/bank-accounts.sqlserver.sql` asks for NVARCHAR.
 * Nothing is done about it here — mangling is theirs to fix, and papering
 * over it would hide a data loss that is already on disk.
 */

const BASE =
  process.env.BANK_ACCOUNTS_API_URL ??
  "https://management-portal-sooty.vercel.app/api/wallet/bank-accounts";

const TIMEOUT_MS = 8_000;

type UpstreamAccount = {
  id: string;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountHolder?: string | null;
  accountType: string;
  balance: number;
  currency?: string;
  isPrimary: boolean;
  status?: string;
  balanceUpdatedAt: string;
};

type Envelope<T> = {
  success: boolean;
  message?: string;
  data?: T;
  errors?: { field: string; message: string }[];
};

const TYPES: AccountType[] = ["payment", "savings", "credit"];

/**
 * An unknown `accountType` becomes "payment" rather than throwing: one bad
 * row should not blank the whole screen, and payment is the harmless
 * reading. The same leniency is NOT extended to `balance` — a wrong number
 * is worse than a missing one.
 */
const toType = (t: string): AccountType =>
  (TYPES as string[]).includes(t) ? (t as AccountType) : "payment";

const toStatus = (s?: string): AccountStatus => (s === "closed" ? "closed" : "active");

function toAccount(a: UpstreamAccount): BankAccount {
  if (!Number.isFinite(a.balance)) {
    throw new UpstreamError(`Account ${a.id} came back without a usable balance.`);
  }
  return {
    id: a.id,
    bank_code: a.bankCode,
    bank_name: a.bankName,
    account_number: String(a.accountNumber),
    account_holder: a.accountHolder?.trim() || null,
    account_type: toType(a.accountType),
    balance: Math.round(a.balance),
    currency: "VND",
    is_primary: Boolean(a.isPrimary),
    status: toStatus(a.status),
    balance_updated_at: a.balanceUpdatedAt,
  };
}

const toUpstreamBody = (p: BankAccountPatch) => ({
  ...(p.bank_code !== undefined && { bankCode: p.bank_code }),
  ...(p.bank_name !== undefined && { bankName: p.bank_name }),
  ...(p.account_number !== undefined && { accountNumber: p.account_number }),
  ...(p.account_holder !== undefined && { accountHolder: p.account_holder }),
  ...(p.account_type !== undefined && { accountType: p.account_type }),
  ...(p.balance !== undefined && { balance: p.balance }),
  ...(p.is_primary !== undefined && { isPrimary: p.is_primary }),
  ...(p.status !== undefined && { status: p.status }),
});

async function call<T>(
  path: string,
  init?: { method?: string; body?: unknown },
): Promise<Envelope<T>> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method: init?.method ?? "GET",
      headers: {
        accept: "application/json",
        ...(init?.body !== undefined && { "content-type": "application/json" }),
      },
      ...(init?.body !== undefined && { body: JSON.stringify(init.body) }),
      // Without a timeout a slow upstream holds our function open until the
      // platform kills it, turning a slow dependency into a dead page.
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (err) {
    const timedOut = (err as Error)?.name === "TimeoutError";
    throw new UpstreamError(
      timedOut
        ? `Upstream did not respond within ${TIMEOUT_MS / 1000}s.`
        : "Could not reach the bank-accounts service.",
    );
  }

  // A body is not guaranteed on an error status, and a 404 from a route that
  // was never deployed is HTML, not JSON.
  let body: Envelope<T> | null = null;
  try {
    body = (await res.json()) as Envelope<T>;
  } catch {
    body = null;
  }

  if (res.status >= 400 && res.status < 500) {
    throw new UpstreamRejection(
      body?.message ?? rejectionMessage(res.status),
      res.status,
      body?.errors,
    );
  }

  if (!res.ok) {
    throw new UpstreamError(`Bank-accounts service returned ${res.status}.`, res.status);
  }

  // `success: false` on HTTP 200 is a shape this upstream family produces;
  // trusting the status alone would surface its error as real data.
  if (!body?.success) {
    throw new UpstreamRejection(body?.message ?? "Yêu cầu không thành công.", 400, body?.errors);
  }

  return body;
}

/** Vietnamese, because these reach the form unchanged when upstream sends none. */
function rejectionMessage(status: number) {
  if (status === 404) return "Không tìm thấy tài khoản.";
  if (status === 409) return "Tài khoản này đã tồn tại.";
  if (status === 501) return "Dịch vụ tài khoản ngân hàng chưa được triển khai.";
  return "Dữ liệu không hợp lệ.";
}

export function createBankAccountSource(): BankAccountSource {
  return {
    async list() {
      const body = await call<{ accounts: UpstreamAccount[] }>("");
      const accounts = body.data?.accounts;
      if (!Array.isArray(accounts)) {
        throw new UpstreamError("Bank-accounts service did not return a list.");
      }
      return accounts.map(toAccount);
    },

    async create(input: BankAccountInput) {
      const body = await call<UpstreamAccount>("", {
        method: "POST",
        body: toUpstreamBody(input),
      });
      if (!body.data) throw new UpstreamError("Create returned no account.");
      return toAccount(body.data);
    },

    async update(id: string, patch: BankAccountPatch) {
      const body = await call<UpstreamAccount>(`/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: toUpstreamBody(patch),
      });
      if (!body.data) throw new UpstreamError("Update returned no account.");
      return toAccount(body.data);
    },

    async remove(id: string) {
      await call<unknown>(`/${encodeURIComponent(id)}`, { method: "DELETE" });
    },
  };
}

export const bankAccounts: BankAccountSource = createBankAccountSource();
