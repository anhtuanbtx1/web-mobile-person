"use client";

import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type AppBarProps = {
  title: string;
  /** Renders a back control and pops the history stack. */
  back?: boolean;
  /** Trailing controls — keep to two at most so the title keeps its room. */
  action?: ReactNode;
  /** Large titles suit a tab root; inline titles suit a pushed detail screen. */
  size?: "inline" | "large";
  className?: string;
};

export function AppBar({
  title,
  back = false,
  action,
  size = "inline",
  className,
}: AppBarProps) {
  const router = useRouter();

  return (
    <header
      className={cn(
        // Horizontal inset comes from px-gutter on the rows below — the same
        // utility Screen uses — so the bar and the content share one edge.
        "sticky top-0 z-30 pt-safe",
        "border-b border-border bg-surface/85 backdrop-blur-xl",
        className,
      )}
    >
      <div className="mx-auto flex h-14 max-w-app items-center gap-2 px-gutter">
        {back && (
          <button
            type="button"
            onClick={() => router.back()}
            aria-label="Quay lại"
            className={cn(
              // Pulled left so the chevron, not the 44px box, lines up
              // with the gutter.
              "-ml-3 grid size-11 shrink-0 place-items-center rounded-full text-foreground",
              "transition-colors duration-150 hover:bg-pressed active:bg-pressed",
            )}
          >
            <ChevronLeft className="size-6" aria-hidden="true" />
          </button>
        )}

        {size === "inline" && (
          <h1 className="min-w-0 flex-1 truncate text-callout font-semibold">
            {title}
          </h1>
        )}
        {size === "large" && <div className="flex-1" />}

        {/* -mr-3 mirrors the back button: trailing icons align on the glyph. */}
        {action && <div className="-mr-3 flex shrink-0 items-center">{action}</div>}
      </div>

      {size === "large" && (
        <div className="mx-auto max-w-app px-gutter pb-3">
          <h1 className="text-title-1 font-bold text-pretty">{title}</h1>
        </div>
      )}
    </header>
  );
}
