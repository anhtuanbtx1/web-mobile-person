"use client";

import { useCallback, useSyncExternalStore } from "react";

export const THEME_COLOR = { light: "#f1f2f5", dark: "#17191f" } as const;

function applyThemeColor(dark: boolean) {
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", dark ? THEME_COLOR.dark : THEME_COLOR.light);
}

const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useTheme() {
  // Server and first client render both report "light"; the real class is
  // already on <html> from ThemeScript, and the UI swaps via the `dark:`
  // variant rather than this value, so there's nothing to mismatch.
  const theme = useSyncExternalStore(
    subscribe,
    () => (document.documentElement.classList.contains("dark") ? "dark" : "light"),
    () => "light" as const,
  );

  const toggle = useCallback(() => {
    const dark = document.documentElement.classList.toggle("dark");
    localStorage.setItem("theme", dark ? "dark" : "light");
    applyThemeColor(dark);
    listeners.forEach((l) => l());
  }, []);

  return { theme, toggle };
}
