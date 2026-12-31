"use client";

import { Type } from "lucide-react";
import { cn } from "@/lib/cn";
import {
  FONT_SCALES,
  fontScaleLabel,
  useFontScale,
} from "@/components/theme/use-font-scale";

/**
 * The text-size picker, as a row of the settings list.
 *
 * Deliberately not behind a sheet. The control changes the size of
 * everything on screen, so the honest preview is the screen it sits on —
 * a sheet would cover that with a scrim and hide the only thing worth
 * looking at while choosing.
 *
 * Built on real radio inputs rather than buttons with `role="radio"`:
 * arrow-key navigation, the group's accessible name, and the "2 of 4"
 * announcement all come free, and none of them are things to reimplement
 * on a control whose whole purpose is accessibility.
 */
export function TextSizeControl() {
  const { scale, setScale } = useFontScale();

  return (
    <li className="px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-control bg-primary-soft text-primary">
          <Type className="size-[1.125rem]" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body">Cỡ chữ</span>
          <span className="mt-0.5 block text-footnote text-muted">
            {/* 1 is not a size, it is "leave the device alone" — so it gets
                no percentage, which would imply a change that isn't there. */}
            {scale === 1
              ? "Theo cài đặt của thiết bị"
              : `${fontScaleLabel(scale)} · ${scale > 1 ? "+" : "−"}${Math.round(
                  Math.abs(scale - 1) * 100,
                )}% so với thiết bị`}
          </span>
        </span>
      </div>

      <fieldset className="mt-3">
        <legend className="sr-only">Cỡ chữ</legend>
        <div className="flex gap-1 rounded-control bg-surface-sunken p-1">
          {FONT_SCALES.map((s) => {
            const active = scale === s.value;
            return (
              <label
                key={s.value}
                className={cn(
                  "flex flex-1 cursor-pointer items-center justify-center",
                  // min-h, not a fixed height: the row has to keep clearing
                  // 44px once its own contents are scaled up with everything
                  // else on the page.
                  "min-h-10 rounded-[0.5rem] px-2 transition-colors duration-150",
                  // The focus ring belongs on the label, since the input it
                  // wraps is the thing being hidden.
                  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
                  active
                    ? // Filled rather than raised: shadow-raised is `none` in
                      // dark mode, so a shadow would leave the selection
                      // invisible on half the installs.
                      "bg-primary font-semibold text-on-primary"
                    : "text-muted active:bg-pressed",
                )}
              >
                <input
                  type="radio"
                  name="font-scale"
                  className="sr-only"
                  checked={active}
                  onChange={() => setScale(s.value)}
                />
                {/* The glyph is the label: its size is the thing being
                    chosen, and no wording conveys that as directly. The
                    name is still there for anyone not reading it visually. */}
                <span aria-hidden="true" style={{ fontSize: `${s.value}rem` }}>
                  A
                </span>
                <span className="sr-only">{s.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </li>
  );
}
