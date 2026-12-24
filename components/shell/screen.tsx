import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type ScreenProps = {
  children: ReactNode;
  /** Set false on screens without a tab bar (a modal route, say). */
  hasTabBar?: boolean;
  className?: string;
};

/**
 * The scroll body of a screen. Owns the bottom inset so content is never
 * stranded under the fixed tab bar — screens must not re-add that padding.
 */
export function Screen({ children, hasTabBar = true, className }: ScreenProps) {
  return (
    <main
      id="main"
      className={cn(
        "mx-auto w-full max-w-app px-gutter",
        // Bar height comes from --spacing-tabbar so the two can't drift.
        hasTabBar
          ? "pb-[calc(var(--spacing-tabbar)+env(safe-area-inset-bottom,0px)+1.5rem)]"
          : "pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)]",
        className,
      )}
    >
      {children}
    </main>
  );
}

/** A titled block of a screen. Keeps vertical rhythm consistent across pages. */
export function Section({
  title,
  description,
  children,
  className,
}: {
  title?: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("pt-6", className)}>
      {title && (
        <h2 className="text-title-3 font-semibold text-pretty">{title}</h2>
      )}
      {description && (
        <p className="mt-1 max-w-[60ch] text-footnote text-muted">{description}</p>
      )}
      <div className={cn(title || description ? "mt-3" : undefined)}>{children}</div>
    </section>
  );
}
