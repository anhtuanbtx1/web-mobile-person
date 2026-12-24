import {
  ArrowDownLeft,
  ArrowUpRight,
  Inbox,
  Plus,
  QrCode,
  Send,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { AppBar } from "@/components/shell/app-bar";
import { Screen, Section } from "@/components/shell/screen";
import { CategoryBar } from "@/components/charts/category-bar";
import { Card } from "@/components/ui/card";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { cn } from "@/lib/cn";
import { formatSigned, formatVnd } from "@/lib/format";
import { getDashboard, type DashboardGroup } from "@/lib/wallet/summary";

// Reads the event log on every request — a webhook delivered a second ago
// must show up on the next refresh, so this page is never cached.
export const dynamic = "force-dynamic";

const ACTIONS: { label: string; icon: LucideIcon; href: string }[] = [
  { label: "Chuyển tiền", icon: Send, href: "/components" },
  { label: "Nạp tiền", icon: Plus, href: "/components" },
  { label: "Quét mã", icon: QrCode, href: "/components" },
];

export default async function Home() {
  const d = await getDashboard();

  return (
    <>
      <AppBar title="Ví của tôi" action={<ThemeToggle />} />

      <Screen>
        {d.isEmpty ? (
          <EmptyState />
        ) : (
          <>
            {/* The hero is the number itself — no card, no gradient, no mock
                plastic. A đồng balance is long enough to carry the page. */}
            {/* Says plainly that these are sample figures. A viewer must not
                have to guess whether a number is real. */}
            {d.isDemo && (
              <p className="mt-4 rounded-control bg-primary-soft px-3 py-2 text-caption text-primary">
                Dữ liệu minh họa. Bản deploy này không có nơi lưu bền, nên
                webhook tạm tắt — chạy ở máy để nhận sự kiện thật.
              </p>
            )}

            <section className="pt-6 pb-2">
              <h2 className="text-footnote text-muted">Số dư khả dụng</h2>
              {/* Proportional figures: at 34px, tabular digits open gaps that
                  make a long amount read loose. Tabular is for the columns. */}
              <p className="mt-1 flex items-baseline gap-1.5">
                <span className="text-display font-bold">{formatVnd(d.balance)}</span>
                <span className="text-title-3 font-medium text-muted">₫</span>
              </p>
              <p className="mt-1.5 flex items-center gap-1 text-footnote text-muted">
                {d.monthDelta >= 0 ? (
                  <ArrowUpRight className="size-4 text-success" aria-hidden="true" />
                ) : (
                  <ArrowDownLeft className="size-4 text-muted" aria-hidden="true" />
                )}
                {d.monthDelta >= 0 ? "Tăng" : "Giảm"} {formatVnd(d.monthDelta)}&nbsp;₫
                {" trong "}
                {d.monthLabel}
              </p>
            </section>

            <QuickActions />

            <Section title={`Chi tiêu ${d.monthLabel}`}>
              <Card>
                {d.spending.length > 0 ? (
                  <CategoryBar categories={d.spending} budget={d.budget} />
                ) : (
                  <p className="text-footnote text-muted">
                    Chưa có khoản chi nào trong {d.monthLabel}.
                  </p>
                )}
              </Card>
            </Section>

            <Section title="Giao dịch gần đây">
              {d.groups.map((group, i) => (
                <TxnGroup
                  key={group.heading}
                  group={group}
                  className={i > 0 ? "mt-5" : undefined}
                />
              ))}
            </Section>
          </>
        )}
      </Screen>
    </>
  );
}

function QuickActions() {
  return (
    <nav aria-label="Thao tác nhanh" className="mt-4 grid grid-cols-3 gap-2">
      {ACTIONS.map(({ label, icon: Icon, href }) => (
        <Link
          key={label}
          href={href}
          className={cn(
            "flex min-h-[4.5rem] flex-col items-center justify-center gap-2 rounded-control",
            // border-strong, not border: on the page background a hairline
            // card edge measures ~1.1:1 and the card reads as edgeless.
            "border border-border-strong bg-surface px-2 text-center",
            "transition-colors duration-150 hover:bg-surface-sunken active:bg-pressed",
          )}
        >
          <Icon className="size-5 text-primary" aria-hidden="true" />
          <span className="text-caption font-medium">{label}</span>
        </Link>
      ))}
    </nav>
  );
}

/** Names what is missing and the exact command that fills it. */
function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-3 py-20 text-center">
      <Inbox className="size-9 text-muted" aria-hidden="true" />
      <p className="text-body font-medium">Chưa có giao dịch nào</p>
      <p className="max-w-[42ch] text-footnote text-muted">
        Ví hiển thị số liệu từ sự kiện mà webhook nhận được. Gửi dữ liệu mẫu để
        xem dashboard hoạt động:
      </p>
      <code className="mt-1 rounded-control bg-surface-sunken px-3 py-2 text-caption break-all">
        node scripts/seed-events.mjs
      </code>
    </div>
  );
}

function TxnGroup({
  group,
  className,
}: {
  group: DashboardGroup;
  className?: string;
}) {
  if (group.items.length === 0) return null;

  return (
    <div className={className}>
      <h3 className="mb-2 text-caption font-medium text-muted">{group.heading}</h3>
      <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
        {group.items.map((t) => {
          const incoming = t.amount > 0;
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
                <span className="block truncate text-body">{t.name}</span>
                <span className="mt-0.5 block truncate text-caption text-muted">
                  {t.category} · {t.time}
                </span>
              </span>

              {/* The sign carries the direction; colour only reinforces it. */}
              <span
                className={cn(
                  "shrink-0 text-body font-semibold tabular-nums",
                  incoming ? "text-success" : "text-foreground",
                )}
              >
                {formatSigned(t.amount)}&nbsp;₫
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
