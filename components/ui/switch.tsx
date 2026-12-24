"use client";

import { useId } from "react";
import { cn } from "@/lib/cn";

type SwitchProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  /** Hide the label visually when an adjacent row already names the setting. */
  hideLabel?: boolean;
  disabled?: boolean;
  name?: string;
};

/**
 * A real checkbox with role="switch" under a painted track. Going native buys
 * the Space key, the label association, and form participation — all of which
 * a <button> or a clickable <span> would have to reimplement, badly.
 */
export function Switch({
  checked,
  onChange,
  label,
  hideLabel = false,
  disabled,
  name,
}: SwitchProps) {
  const id = useId();

  return (
    <span className="inline-flex items-center gap-3">
      {!hideLabel && (
        <label htmlFor={id} className="text-body select-none">
          {label}
        </label>
      )}

      <span className="relative inline-flex shrink-0">
        <input
          id={id}
          name={name}
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          aria-label={hideLabel ? label : undefined}
          onChange={(e) => onChange(e.target.checked)}
          // Invisible, but it is the real control: it sits on top and is
          // stretched to a 44px hit area regardless of the track's size.
          className={cn(
            "peer absolute top-1/2 left-1/2 z-10 m-0 h-11 w-[max(100%,2.75rem)]",
            "-translate-x-1/2 -translate-y-1/2 appearance-none opacity-0",
          )}
        />

        <span
          aria-hidden="true"
          className={cn(
            // Padding, not an offset transform, so the thumb's only transform
            // is its travel — nothing to compound.
            "h-[1.9375rem] w-[3.1875rem] rounded-full p-0.5 bg-border-strong",
            "transition-colors duration-200 ease-out-quart",
            "peer-checked:bg-primary",
            "peer-disabled:opacity-45",
            "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2",
            "peer-focus-visible:outline-ring",
            // The thumb is the peer's *grandchild*, so `peer-checked:` alone
            // would never reach it.
            "peer-checked:[&>span]:translate-x-[1.25rem]",
          )}
        >
          <span
            className={cn(
              "block size-[1.6875rem] rounded-full bg-white shadow-raised",
              "transition-transform duration-200 ease-out-quart",
            )}
          />
        </span>
      </span>
    </span>
  );
}
