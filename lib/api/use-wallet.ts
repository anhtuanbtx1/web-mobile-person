"use client";

import { useCallback, useEffect, useState } from "react";
import { getSummary, listTransactions } from "./client";
import type { Summary } from "@/lib/data/summary";
import type { Transaction } from "@/lib/data/types";

type State = {
  summary: Summary | null;
  transactions: Transaction[];
  /** True only on the first load; a refresh keeps the old data on screen. */
  loading: boolean;
  refreshing: boolean;
  error: string | null;
};

export function useWallet(recentLimit = 8) {
  const [state, setState] = useState<State>({
    summary: null,
    transactions: [],
    loading: true,
    refreshing: false,
    error: null,
  });

  const load = useCallback(async (signal?: AbortSignal, isRefresh = false) => {
    setState((s) => ({
      ...s,
      error: null,
      [isRefresh ? "refreshing" : "loading"]: true,
    }));

    try {
      // Parallel: the two endpoints are independent, so serialising them
      // would double the time to first paint for no benefit.
      const [summary, page] = await Promise.all([
        getSummary(undefined, signal),
        listTransactions(recentLimit, signal),
      ]);
      if (signal?.aborted) return;
      setState({
        summary,
        transactions: page.data,
        loading: false,
        refreshing: false,
        error: null,
      });
    } catch (err) {
      // An abort is the component unmounting or a newer request superseding
      // this one — not a failure to report.
      if (signal?.aborted || (err as Error)?.name === "AbortError") return;
      setState((s) => ({
        ...s,
        loading: false,
        refreshing: false,
        error: err instanceof Error ? err.message : "Không tải được dữ liệu.",
      }));
    }
  }, [recentLimit]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const refresh = useCallback(() => void load(undefined, true), [load]);

  return { ...state, refresh };
}
