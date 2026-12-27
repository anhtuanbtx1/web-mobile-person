import { Landmark } from "lucide-react";
import { AppBar } from "@/components/shell/app-bar";
import { Screen, Section } from "@/components/shell/screen";
import { Badge } from "@/components/ui/badge";
import { List } from "@/components/ui/list";
import { formatVnd } from "@/lib/format";

/**
 * Demo data. The wallet API this app reads is transaction-only — it exposes
 * no account registry and no balances — so none of this can come from
 * upstream yet. The numbers are fabricated, which is why the screen says so
 * rather than letting them pass for the dashboard's live figures.
 */
type BankAccount = {
  id: string;
  bank: string;
  kind: string;
  /** Digits only; grouped for reading at render time. */
  number: string;
  balance: number;
  primary?: boolean;
};

const ACCOUNTS: BankAccount[] = [
  {
    id: "tcb",
    bank: "Techcombank",
    kind: "Thanh toán",
    number: "19036854214291",
    balance: 18_420_000,
    primary: true,
  },
  {
    id: "vcb",
    bank: "Vietcombank",
    kind: "Thanh toán",
    number: "0071000477735",
    balance: 6_150_000,
  },
  {
    id: "mb",
    bank: "MB Bank",
    kind: "Tiết kiệm",
    number: "096123400812",
    balance: 95_000_000,
  },
];

/** 19036854214291 → "1903 6854 2142 91". Fourteen unbroken digits are read
 *  back wrong; groups of four are how a person reads one aloud. */
const groupDigits = (n: string) => n.replace(/(\d{4})(?=\d)/g, "$1 ");

export default function AccountPage() {
  const total = ACCOUNTS.reduce((sum, a) => sum + a.balance, 0);

  return (
    <>
      <AppBar title="Tài khoản" back />
      <Screen>
        {/* The total is the reason to open this screen — three balances the
            owner would otherwise add up in their head. */}
        <section className="pt-6">
          <h2 className="text-footnote text-muted">
            Tổng số dư · {ACCOUNTS.length} tài khoản
          </h2>
          <p className="mt-1 flex items-baseline gap-1.5">
            <span className="text-title-1 font-bold">{formatVnd(total)}</span>
            <span className="text-callout font-medium text-muted">₫</span>
          </p>
        </section>

        <Section
          title="Tài khoản ngân hàng"
          description="Số dư minh họa — nguồn dữ liệu hiện tại chỉ cung cấp giao dịch, chưa có số dư thật."
        >
          {/* Not ListItem here: its single subtitle line cannot hold a
              fourteen-digit number beside a nine-digit balance at 375px —
              the bank name would be the thing that truncates. The number
              gets its own full-width line instead. */}
          <List>
            {ACCOUNTS.map((a) => (
              <li key={a.id} className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-control bg-primary-soft text-primary">
                    <Landmark className="size-[1.125rem]" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body">{a.bank}</span>
                    <span className="mt-0.5 block truncate text-footnote text-muted">
                      {a.kind}
                    </span>
                  </span>
                  <span className="shrink-0 text-body font-semibold tabular-nums">
                    {formatVnd(a.balance)}&nbsp;₫
                  </span>
                </div>

                {/* pl-12 = the icon's 36px plus its 12px gap, so the number
                    hangs off the same edge as the bank name above it. */}
                <p className="mt-2 flex items-center gap-2 pl-12">
                  <span className="min-w-0 flex-1 truncate text-footnote tabular-nums tracking-wide">
                    <span className="sr-only">Số tài khoản: </span>
                    {groupDigits(a.number)}
                  </span>
                  {a.primary && <Badge tone="primary">Mặc định</Badge>}
                </p>
              </li>
            ))}
          </List>
        </Section>
      </Screen>
    </>
  );
}
