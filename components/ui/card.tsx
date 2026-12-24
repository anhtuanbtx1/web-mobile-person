import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * A raised surface. Use it for a self-contained unit of content — not as a
 * wrapper around every block on the page, which flattens hierarchy instead of
 * creating it.
 */
export function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-card border border-border bg-surface p-4 shadow-raised",
        className,
      )}
    >
      {children}
    </div>
  );
}
