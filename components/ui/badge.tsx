import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Tone = "neutral" | "primary" | "success" | "warning" | "danger";

const TONES: Record<Tone, string> = {
  neutral: "bg-surface-sunken text-muted border-border",
  primary: "bg-primary-soft text-primary border-transparent",
  success: "bg-success/12 text-success border-transparent",
  warning: "bg-warning/14 text-warning border-transparent",
  danger: "bg-danger/12 text-danger border-transparent",
};

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        // Pill radius here is a size signal, not a theme: it marks the smallest
        // surface in the system.
        "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5",
        "text-caption font-medium whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
