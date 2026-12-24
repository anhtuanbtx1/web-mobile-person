"use client";

import { Home, LayoutGrid, Search, Settings, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

type Tab = { href: string; label: string; icon: LucideIcon };

// Five is the ceiling — past that, labels truncate and targets fall under 44px.
const TABS: Tab[] = [
  { href: "/", label: "Trang chủ", icon: Home },
  { href: "/search", label: "Tìm kiếm", icon: Search },
  { href: "/components", label: "Component", icon: LayoutGrid },
  { href: "/settings", label: "Cài đặt", icon: Settings },
];

export function TabBar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Điều hướng chính"
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 pb-safe px-safe",
        "border-t border-border bg-surface/90 backdrop-blur-xl",
      )}
    >
      <ul className="mx-auto flex max-w-app items-stretch">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-tabbar flex-col items-center justify-center gap-1",
                  "transition-colors duration-150 hover:bg-pressed active:bg-pressed",
                  // State is carried by weight and fill too, never colour alone.
                  active ? "text-primary" : "text-muted",
                )}
              >
                <Icon
                  className="size-6"
                  strokeWidth={active ? 2.4 : 1.8}
                  aria-hidden="true"
                />
                <span
                  className={cn(
                    "text-caption",
                    active ? "font-semibold" : "font-medium",
                  )}
                >
                  {label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
