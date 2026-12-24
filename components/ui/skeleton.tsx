import { cn } from "@/lib/cn";

/**
 * Reserves the space a value will occupy, so arriving data doesn't shift the
 * layout. Size it to the real content, not to a generic bar.
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-control bg-surface-sunken",
        "dark:bg-white/8",
        className,
      )}
    />
  );
}
