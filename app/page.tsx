"use client";

import {
  Minus,
  Plus,
  QrCode,
  RefreshCw,
  Send,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { AppBar } from "@/components/shell/app-bar";
import { Screen, Section } from "@/components/shell/screen";
import { IncomeAllocation } from "@/components/charts/income-allocation";
import { NetTrend } from "@/components/charts/net-trend";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { cn } from "@/lib/cn";
import { formatSigned } from "@/lib/format";
import { useWallet } from "@/lib/api/use-wallet";
import type { Summary, Transaction } from "@/lib/data/types";
import { groupByDay } from "@/lib/wallet/group";

const ACTIONS: { label: string; icon: LucideIcon; href: string }[] = [
  { label: "Chuyển tiền", icon: Send, href: "/components" },
  { label: "Nạp tiền", icon: Plus, href: "/components" },
  { label: "Quét mã", icon: QrCode, href: "/components" },
];

export default function Home() {
  const { summary, transactions, loading, refreshing, error, refresh } = useWallet();

  return (
    <>
      <AppBar
        title="Ví của tôi"
        action={
          <>
            <IconButton
              label="Tải lại"
              onClick={refresh}
              disabled={loading || refreshing}
              icon={
                <RefreshCw
                  className={cn("size-5", refreshing && "animate-spin")}
                  aria-hidden="true"
                />
              }
            />
            <ThemeToggle />
          </>
        }
      />

      <Screen>
        {/* Announced politely so a screen reader learns the data arrived
            without the list stealing focus mid-read. */}
        <p aria-live="polite" className="sr-only">
          {loading ? "Đang tải dữ liệu ví" : error ? error : "Đã tải xong"}
        </p>

        {loading ? (
          <DashboardSkeleton />
        ) : error ? (
          <ErrorState message={error} onRetry={refresh} />
        ) : summary ? (
          <Dashboard summary={summary} transactions={transactions} />
        ) : null}
      </Screen>
    </>
  );
}

function Dashboard({
  summary,
  transactions,
}: {
  summary: Summary;
  transactions: Transaction[];
}) {
  const groups = groupByDay(transactions);
  const monthName = summary.period.label;
  // `to` sits at 16:59:59Z on the last day, so it is always inside the month
  // in UTC too — unlike `from`, which is the previous month's evening.
  const currentMonth = summary.period.to.slice(0, 7);

  return (
    <>
      {/* The hero is the chart. The month's real structure is "earned once,
          then drawn down", so the headline number is the tail of that bar
          rather than a figure floating above an unrelated graphic. */}
      <section className="pt-6 pb-2">
        {summary.income > 0 || summary.spending.length > 0 ? (
          <IncomeAllocation
            income={summary.income}
            spending={summary.spending}
            monthLabel={monthName}
          />
        ) : (
          <p className="py-6 text-footnote text-muted">
            Chưa có giao dịch nào trong {monthName}.
          </p>
        )}
      </section>

      <nav aria-label="Thao tác nhanh" className="mt-4 grid grid-cols-3 gap-2">
        {ACTIONS.map(({ label, icon: Icon, href }) => (
          <Link
            key={label}
            href={href}
            className={cn(
              "flex min-h-[4.5rem] flex-col items-center justify-center gap-2 rounded-control",
              // border-strong, not border: on the page background a hairline
              // card edge measures ~1.1:1 and reads as edgeless.
              "border border-border-strong bg-surface px-2 text-center",
              "transition-colors duration-150 hover:bg-surface-sunken active:bg-pressed",
            )}
          >
            <Icon className="size-5 text-primary" aria-hidden="true" />
            <span className="text-caption font-medium">{label}</span>
          </Link>
        ))}
      </nav>

      <Section title="Nhịp dòng tiền">
        <Card>
          {summary.trend.length > 0 ? (
            <NetTrend trend={summary.trend} currentMonth={currentMonth} />
          ) : (
            <p className="text-footnote text-muted">
              Chưa đủ lịch sử để so sánh giữa các tháng.
            </p>
          )}
        </Card>
      </Section>

      <Section title="Giao dịch gần đây">
        {groups.length > 0 ? (
          groups.map((g, i) => (
            <TxnGroup key={g.heading} group={g} className={i > 0 ? "mt-5" : undefined} />
          ))
        ) : (
          <p className="text-footnote text-muted">Chưa có giao dịch nào.</p>
        )}
      </Section>
    </>
  );
}

/** Mirrors the real layout's shape so nothing jumps when data lands. */
function DashboardSkeleton() {
  return (
    <div aria-hidden="true">
      <section className="pt-6 pb-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="mt-2 h-9 w-56" />
        <Skeleton className="mt-5 h-4 w-full rounded-full" />
        <Skeleton className="mt-3 h-4 w-52" />
        <div className="mt-4 space-y-2.5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-4" />
          ))}
        </div>
      </section>

      <div className="mt-4 grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-[4.5rem]" />
        ))}
      </div>

      <div className="pt-6">
        <Skeleton className="h-6 w-36" />
        <Card className="mt-3">
          <Skeleton className="h-28" />
          <div className="mt-2 flex gap-1.5">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-4 flex-1" />
            ))}
          </div>
          <Skeleton className="mt-3 h-4 w-full" />
        </Card>
      </div>

      <div className="pt-6">
        <Skeleton className="h-6 w-44" />
        <div className="mt-3 space-y-px overflow-hidden rounded-card border border-border">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3 bg-surface px-4 py-3">
              <Skeleton className="size-9 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-2/5" />
                <Skeleton className="h-3 w-1/4" />
              </div>
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Says what failed and offers the one action that can fix it. */
function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 py-20 text-center">
      <TriangleAlert className="size-9 text-warning" aria-hidden="true" />
      <p className="text-body font-medium">Không tải được dữ liệu ví</p>
      <p className="max-w-[42ch] text-footnote text-muted">{message}</p>
      <Button variant="secondary" className="mt-1" onClick={onRetry}>
        Thử lại
      </Button>
    </div>
  );
}

function TxnGroup({
  group,
  className,
}: {
  group: { heading: string; items: Transaction[] };
  className?: string;
}) {
  return (
    <div className={className}>
      <h3 className="mb-2 text-caption font-medium text-muted">{group.heading}</h3>
      <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
        {group.items.map((t) => {
          const incoming = t.direction === "credit";
          const signed = incoming ? t.amount : -t.amount;
          return (
            <li key={t.id} className="flex items-center gap-3 px-4 py-3">
              <span
                aria-hidden="true"
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-full",
                  incoming ? "bg-success/12 text-success" : "bg-danger/12 text-danger",
                )}
              >
                {/* A lone +/− stroke reads thin next to the glyphs around it,
                    so it is drawn heavier than lucide's default 2. */}
                {incoming ? (
                  <Plus className="size-[1.125rem]" strokeWidth={2.5} />
                ) : (
                  <Minus className="size-[1.125rem]" strokeWidth={2.5} />
                )}
              </span>

              <span className="min-w-0 flex-1">
                <span className="block truncate text-body">{t.description}</span>
                {/* No clock time: upstream records transactions at day
                    precision, so a rendered "07:00" would be invented. */}
                <span className="mt-0.5 block truncate text-caption text-muted">
                  {t.category.name}
                </span>
              </span>

              {/* The sign carries the direction; colour only reinforces it. */}
              <span
                className={cn(
                  "shrink-0 text-body font-semibold tabular-nums",
                  incoming ? "text-success" : "text-foreground",
                )}
              >
                {formatSigned(signed)}&nbsp;₫
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
