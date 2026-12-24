"use client";

import {
  ArrowDownLeft,
  ArrowUpRight,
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
import { CategoryBar } from "@/components/charts/category-bar";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { cn } from "@/lib/cn";
import { formatSigned, formatVnd } from "@/lib/format";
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

  return (
    <>
      {/* The hero is the number itself — no card, no gradient, no mock
          plastic. A đồng balance is long enough to carry the page. */}
      <section className="pt-6 pb-2">
        {/* "Chênh lệch", not "Số dư": upstream reports income minus expense
            over the period and exposes no opening figure, so calling it a
            wallet balance would be a number the data cannot support. */}
        <h2 className="text-footnote text-muted">Chênh lệch {monthName}</h2>
        {/* Proportional figures: at 34px, tabular digits open gaps that make
            a long amount read loose. Tabular is for the columns below. */}
        <p className="mt-1 flex items-baseline gap-1.5">
          <span className="text-display font-bold">
            {summary.net >= 0 ? "+" : "−"}
            {formatVnd(summary.net)}
          </span>
          <span className="text-title-3 font-medium text-muted">₫</span>
        </p>
        <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-footnote">
          <div className="flex items-center gap-1.5">
            <ArrowDownLeft className="size-4 text-success" aria-hidden="true" />
            <dt className="text-muted">Thu</dt>
            <dd className="font-medium tabular-nums">
              {formatVnd(summary.income)}&nbsp;₫
            </dd>
          </div>
          <div className="flex items-center gap-1.5">
            <ArrowUpRight className="size-4 text-muted" aria-hidden="true" />
            <dt className="text-muted">Chi</dt>
            <dd className="font-medium tabular-nums">
              {formatVnd(summary.expense)}&nbsp;₫
            </dd>
          </div>
        </dl>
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

      <Section title={`Chi tiêu ${monthName}`}>
        <Card>
          {summary.spending.length > 0 ? (
            <CategoryBar categories={summary.spending} budget={summary.budget} />
          ) : (
            <p className="text-footnote text-muted">
              Chưa có khoản chi nào trong {monthName}.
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
        <Skeleton className="mt-2 h-4 w-48" />
      </section>

      <div className="mt-4 grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-[4.5rem]" />
        ))}
      </div>

      <div className="pt-6">
        <Skeleton className="h-6 w-40" />
        <Card className="mt-3">
          <Skeleton className="h-6 w-36" />
          <Skeleton className="mt-3 h-3 w-full rounded-full" />
          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-4" />
            ))}
          </div>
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
                  incoming ? "bg-success/12 text-success" : "bg-surface-sunken text-muted",
                )}
              >
                {incoming ? (
                  <ArrowDownLeft className="size-[1.125rem]" />
                ) : (
                  <ArrowUpRight className="size-[1.125rem]" />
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
