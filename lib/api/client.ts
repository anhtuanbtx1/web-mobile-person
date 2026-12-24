import type { Summary } from "@/lib/data/summary";
import type { ListResult } from "@/lib/data/types";

/**
 * Typed wrapper over the read API. Relative URLs on purpose — the browser
 * resolves them against the current origin, so no base-URL env var is needed
 * and preview deployments work unchanged.
 */

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, { signal, headers: { accept: "application/json" } });

  if (!res.ok) {
    // Surface the server's own message where it sent one — it names the
    // offending field, which a generic "request failed" would throw away.
    const body = await res.json().catch(() => null);
    throw new ApiError(
      res.status,
      body?.error?.code ?? "unknown",
      body?.error?.message ?? `Yêu cầu thất bại (${res.status}).`,
    );
  }

  return res.json() as Promise<T>;
}

export const getSummary = (month?: string, signal?: AbortSignal) =>
  get<Summary>(`/api/summary${month ? `?month=${month}` : ""}`, signal);

export const listTransactions = (limit = 8, signal?: AbortSignal) =>
  get<ListResult>(`/api/transactions?limit=${limit}`, signal);
