"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * The text-size setting, as a multiplier on the browser's own font size.
 *
 * A short list rather than a slider: every step has to be a size somebody
 * would choose on purpose, and a free-running number invites values that
 * make the app unusable without telling you how to get back.
 *
 * `1` is not a size of its own — it is "whatever the device already says",
 * which is why it has no percentage next to it anywhere in the UI.
 */
export const FONT_SCALES = [
  { value: 0.9, label: "Nhỏ" },
  { value: 1, label: "Vừa" },
  { value: 1.15, label: "Lớn" },
  { value: 1.3, label: "Rất lớn" },
] as const;

export type FontScale = (typeof FONT_SCALES)[number]["value"];

export const STORAGE_KEY = "font-scale";

/** Mirrors the guard in ThemeScript. A stored value outside this range is a
 *  corrupted one, and honouring it would render the app unreadable — with
 *  the setting that fixes it unreadable too. */
export const MIN_SCALE = 0.8;
export const MAX_SCALE = 1.5;

const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** The applied value, read from the element the pre-paint script wrote to. */
function read(): number {
  const raw = document.documentElement.style.getPropertyValue("--font-scale");
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) && n >= MIN_SCALE && n <= MAX_SCALE ? n : 1;
}

export function fontScaleLabel(scale: number) {
  return FONT_SCALES.find((s) => s.value === scale)?.label ?? "Tùy chỉnh";
}

export function useFontScale() {
  // Server and first hydration render both report 1. useSyncExternalStore
  // then re-reads on the client, so a stored size corrects itself without a
  // hydration mismatch — the page itself is already scaled by ThemeScript,
  // so only which segment looks selected is ever briefly wrong.
  const scale = useSyncExternalStore(subscribe, read, () => 1);

  const setScale = useCallback((next: number) => {
    document.documentElement.style.setProperty("--font-scale", String(next));
    try {
      localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // Private mode, or storage disabled. The size still applies for this
      // session; losing the preference is better than losing the change.
    }
    listeners.forEach((l) => l());
  }, []);

  return { scale, setScale };
}
