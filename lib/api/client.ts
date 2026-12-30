import type { ListResult, Summary } from "@/lib/data/types";
import type {
  BankAccount,
  BankAccountInput,
  BankAccountPatch,
} from "@/lib/data/bank-accounts";

/**
 * Typed wrapper over our read API. Relative URLs on purpose — the browser
 * resolves them against the current origin, so no base-URL env var is needed
 * and preview deployments work unchanged.
 */

export type FieldError = { field: string; message: string };

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    /** Per-field detail, so a form can mark the input that failed. */
    readonly details?: FieldError[],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(
  path: string,
  init?: { method?: string; body?: unknown; signal?: AbortSignal },
): Promise<T> {
  const res = await fetch(path, {
    method: init?.method ?? "GET",
    signal: init?.signal,
    headers: {
      accept: "application/json",
      ...(init?.body !== undefined && { "content-type": "application/json" }),
    },
    ...(init?.body !== undefined && { body: JSON.stringify(init.body) }),
  });

  if (!res.ok) {
    // Surface the server's own message where it sent one — it names the
    // offending field or the failing dependency, which a generic "request
    // failed" would throw away.
    const body = await res.json().catch(() => null);
    throw new ApiError(
      res.status,
      body?.error?.code ?? "unknown",
      body?.error?.message ?? `Yêu cầu thất bại (${res.status}).`,
      body?.error?.details,
    );
  }

  return res.json() as Promise<T>;
}

const get = <T,>(path: string, signal?: AbortSignal) => request<T>(path, { signal });

export const getSummary = (month?: string, signal?: AbortSignal) =>
  get<Summary>(`/api/summary${month ? `?month=${month}` : ""}`, signal);

export const listTransactions = (limit = 8, signal?: AbortSignal) =>
  get<ListResult>(`/api/transactions?limit=${limit}`, signal);

export const listBankAccounts = (signal?: AbortSignal) =>
  get<{ data: BankAccount[] }>("/api/bank-accounts", signal).then((r) => r.data);

export const createBankAccount = (input: BankAccountInput) =>
  request<{ data: BankAccount }>("/api/bank-accounts", {
    method: "POST",
    body: input,
  }).then((r) => r.data);

export const updateBankAccount = (id: string, patch: BankAccountPatch) =>
  request<{ data: BankAccount }>(`/api/bank-accounts/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: patch,
  }).then((r) => r.data);

export const deleteBankAccount = (id: string) =>
  request<unknown>(`/api/bank-accounts/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
