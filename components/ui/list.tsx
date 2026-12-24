import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** A grouped list — the workhorse of mobile UI. Rows share one rounded shell. */
export function List({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <ul
      className={cn(
        "divide-y divide-border overflow-hidden rounded-card border border-border bg-surface",
        className,
      )}
    >
      {children}
    </ul>
  );
}

type ListItemProps = {
  title: string;
  subtitle?: string;
  /** Leading visual — an icon or avatar, never text. */
  leading?: ReactNode;
  /** Trailing content: a value, a badge, or a control. */
  trailing?: ReactNode;
  /** Makes the whole row a link, with a chevron affordance. */
  href?: string;
  onClick?: () => void;
};

export function ListItem({
  title,
  subtitle,
  leading,
  trailing,
  href,
  onClick,
}: ListItemProps) {
  const interactive = Boolean(href || onClick);

  const body = (
    <>
      {leading && (
        <span className="grid size-9 shrink-0 place-items-center rounded-control bg-primary-soft text-primary">
          {leading}
        </span>
      )}
      {/* min-w-0 is what actually lets the truncation below take effect. */}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body">{title}</span>
        {subtitle && (
          <span className="mt-0.5 block truncate text-footnote text-muted">
            {subtitle}
          </span>
        )}
      </span>
      {trailing && (
        <span className="shrink-0 text-footnote text-muted">{trailing}</span>
      )}
      {href && (
        <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden="true" />
      )}
    </>
  );

  const rowClass = cn(
    "flex w-full min-h-12 items-center gap-3 px-4 py-2.5 text-left",
    interactive && "transition-colors duration-150 hover:bg-pressed active:bg-pressed",
  );

  return (
    <li>
      {href ? (
        <Link href={href} className={rowClass}>
          {body}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} className={rowClass}>
          {body}
        </button>
      ) : (
        <div className={rowClass}>{body}</div>
      )}
    </li>
  );
}
