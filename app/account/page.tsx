"use client";

import { Landmark, Plus, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AppBar } from "@/components/shell/app-bar";
import { Screen, Section } from "@/components/shell/screen";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { List } from "@/components/ui/list";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  ApiError,
  createBankAccount,
  listBankAccounts,
  type FieldError,
} from "@/lib/api/client";
import type { AccountType, BankAccount } from "@/lib/data/bank-accounts";
import { formatRelativeDays, formatVnd } from "@/lib/format";

/**
 * The picker, not a free-text field: `bank_code` is the stable key the
 * duplicate rule and any future bank logo hang off, and a typed name would
 * make "Techcombank" and "techcombank" two different banks. Adding one is a
 * single row here.
 */
const BANKS: { code: string; name: string }[] = [
  { code: "VCB", name: "Vietcombank" },
  { code: "TCB", name: "Techcombank" },
  { code: "BIDV", name: "BIDV" },
  { code: "VTB", name: "VietinBank" },
  { code: "MB", name: "MB Bank" },
  { code: "ACB", name: "ACB" },
  { code: "VPB", name: "VPBank" },
  { code: "TPB", name: "TPBank" },
  { code: "STB", name: "Sacombank" },
  { code: "AGR", name: "Agribank" },
  { code: "SHB", name: "SHB" },
  { code: "HDB", name: "HDBank" },
  { code: "VIB", name: "VIB" },
  { code: "MSB", name: "MSB" },
  { code: "OCB", name: "OCB" },
  { code: "EIB", name: "Eximbank" },
  { code: "LPB", name: "LPBank" },
  { code: "SEAB", name: "SeABank" },
  { code: "OTHER", name: "Ngân hàng khác" },
];

const TYPES: { value: AccountType; label: string }[] = [
  { value: "payment", label: "Thanh toán" },
  { value: "savings", label: "Tiết kiệm" },
  { value: "credit", label: "Tín dụng" },
];

const typeLabel = (t: AccountType) => TYPES.find((x) => x.value === t)?.label ?? t;

/** 19036854214291 → "1903 6854 2142 91". Fourteen unbroken digits are read
 *  back wrong; groups of four are how a person reads one aloud. */
const groupDigits = (n: string) => n.replace(/(\d{4})(?=\d)/g, "$1 ");

const digitsOnly = (s: string) => s.replace(/\D/g, "");

export default function AccountPage() {
  const [accounts, setAccounts] = useState<BankAccount[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      setAccounts(await listBankAccounts(signal));
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      setError(
        err instanceof ApiError ? err.message : "Không đọc được danh sách tài khoản.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    void load(ac.signal);
    return () => ac.abort();
  }, [load]);

  const visible = (accounts ?? []).filter((a) => a.status === "active");
  const total = visible.reduce((sum, a) => sum + a.balance, 0);

  return (
    <>
      <AppBar title="Tài khoản" back />
      <Screen>
        <p aria-live="polite" className="sr-only">
          {loading ? "Đang tải danh sách tài khoản" : error ? error : "Đã tải xong"}
        </p>

        {loading ? (
          <AccountsSkeleton />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : (
          <>
            {/* The total is the reason to open this screen — balances the
                owner would otherwise add up in their head. */}
            <section className="pt-6">
              <h2 className="text-footnote text-muted">
                Tổng số dư · {visible.length} tài khoản
              </h2>
              <p className="mt-1 flex items-baseline gap-1.5">
                <span className="text-title-1 font-bold">{formatVnd(total)}</span>
                <span className="text-callout font-medium text-muted">₫</span>
              </p>
            </section>

            <Section title="Tài khoản ngân hàng">
              {visible.length > 0 ? (
                <List>
                  {visible.map((a) => (
                    <AccountRow key={a.id} account={a} />
                  ))}
                </List>
              ) : (
                <p className="text-footnote text-muted">
                  Chưa có tài khoản nào. Thêm tài khoản đầu tiên bên dưới.
                </p>
              )}

              <Button
                block
                variant="secondary"
                className="mt-3"
                onClick={() => setAdding(true)}
                icon={<Plus className="size-4" aria-hidden="true" />}
              >
                Thêm tài khoản
              </Button>
            </Section>
          </>
        )}
      </Screen>

      <AddAccountSheet
        open={adding}
        onClose={() => setAdding(false)}
        onCreated={(created) => {
          // Fold the server's row in rather than refetching: it is the
          // authoritative copy, and a refetch would blank the list mid-read.
          setAccounts((prev) =>
            created.is_primary
              ? [...(prev ?? []).map((a) => ({ ...a, is_primary: false })), created]
              : [...(prev ?? []), created],
          );
          setAdding(false);
        }}
      />
    </>
  );
}

function AccountRow({ account: a }: { account: BankAccount }) {
  const updated = formatRelativeDays(a.balance_updated_at);

  return (
    <li className="px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-control bg-primary-soft text-primary">
          <Landmark className="size-[1.125rem]" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body">{a.bank_name}</span>
          <span className="mt-0.5 block truncate text-footnote text-muted">
            {typeLabel(a.account_type)}
            {/* Balances are entered by hand, so how old one is belongs next
                to it — otherwise a figure from August reads as live. */}
            {updated && ` · cập nhật ${updated}`}
          </span>
        </span>
        <span className="shrink-0 text-body font-semibold tabular-nums">
          {formatVnd(a.balance)}&nbsp;₫
        </span>
      </div>

      {/* pl-12 = the icon's 36px plus its 12px gap, so the number hangs off
          the same edge as the bank name above it. */}
      <p className="mt-2 flex items-center gap-2 pl-12">
        <span className="min-w-0 flex-1 truncate text-footnote tabular-nums tracking-wide">
          <span className="sr-only">Số tài khoản: </span>
          {groupDigits(a.account_number)}
        </span>
        {a.is_primary && <Badge tone="primary">Mặc định</Badge>}
      </p>
    </li>
  );
}

function AddAccountSheet({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (a: BankAccount) => void;
}) {
  const [bankCode, setBankCode] = useState("VCB");
  const [otherName, setOtherName] = useState("");
  const [number, setNumber] = useState("");
  const [holder, setHolder] = useState("");
  const [type, setType] = useState<AccountType>("payment");
  const [balance, setBalance] = useState("");
  const [primary, setPrimary] = useState(false);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  const isOther = bankCode === "OTHER";

  // Reset when the sheet reopens, so a cancelled attempt doesn't come back.
  useEffect(() => {
    if (!open) return;
    setOtherName("");
    setNumber("");
    setHolder("");
    setBalance("");
    setPrimary(false);
    setFormError(null);
    setFields({});
  }, [open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;

    const bankName = isOther
      ? otherName.trim()
      : (BANKS.find((b) => b.code === bankCode)?.name ?? "");

    // Checked here as well as on the server: a round trip to be told a field
    // is empty is a round trip the phone did not need.
    const local: Record<string, string> = {};
    if (!bankName) local.bank_name = "Chưa nhập tên ngân hàng.";
    if (!/^\d{6,20}$/.test(number)) local.account_number = "Chỉ được chứa 6–20 chữ số.";
    if (balance === "") local.balance = "Chưa nhập số dư.";
    if (Object.keys(local).length) {
      setFields(local);
      setFormError(null);
      return;
    }

    setSaving(true);
    setFormError(null);
    setFields({});
    try {
      onCreated(
        await createBankAccount({
          bank_code: bankCode,
          bank_name: bankName,
          account_number: number,
          ...(holder.trim() && { account_holder: holder.trim() }),
          account_type: type,
          balance: Number(balance),
          is_primary: primary,
        }),
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        // Server-side field errors win over the generic message: they point
        // at the input that has to change.
        setFields(
          Object.fromEntries(
            (err.details ?? []).map((d: FieldError) => [d.field, d.message]),
          ),
        );
      } else {
        setFormError("Không lưu được tài khoản.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Thêm tài khoản ngân hàng"
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" block onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          {/* `form` reaches across the DOM, which is what lets the submit
              button live in the sheet's footer rather than inside the form. */}
          <Button block type="submit" form="add-account" loading={saving}>
            {saving ? "Đang lưu…" : "Lưu"}
          </Button>
        </div>
      }
    >
      <form id="add-account" onSubmit={submit} className="flex flex-col gap-4">
        {formError && (
          <p
            role="alert"
            className="rounded-control bg-danger/12 px-3 py-2 text-footnote text-danger"
          >
            {formError}
          </p>
        )}

        <Select
          label="Ngân hàng"
          value={bankCode}
          onChange={(e) => setBankCode(e.target.value)}
          options={BANKS.map((b) => ({ value: b.code, label: b.name }))}
          error={fields.bank_code}
        />

        {isOther && (
          <Input
            label="Tên ngân hàng"
            value={otherName}
            onChange={(e) => setOtherName(e.target.value)}
            placeholder="VD: Ngân hàng Bản Việt"
            error={fields.bank_name}
          />
        )}

        <Input
          label="Số tài khoản"
          // inputMode numeric brings up the digit pad without the type=number
          // spinner, and without losing the leading zeros that matter here.
          inputMode="numeric"
          autoComplete="off"
          value={groupDigits(number)}
          onChange={(e) => setNumber(digitsOnly(e.target.value).slice(0, 20))}
          placeholder="1903 6854 2142 91"
          hint="Chỉ chữ số, 6–20 ký tự."
          error={fields.account_number}
        />

        <Input
          label="Chủ tài khoản"
          value={holder}
          onChange={(e) => setHolder(e.target.value)}
          placeholder="HOANG QUOC THINH"
          autoComplete="off"
          hint="Không bắt buộc."
          error={fields.account_holder}
        />

        <Select
          label="Loại tài khoản"
          value={type}
          onChange={(e) => setType(e.target.value as AccountType)}
          options={TYPES.map((t) => ({ value: t.value, label: t.label }))}
          error={fields.account_type}
        />

        <Input
          label="Số dư hiện tại"
          inputMode="numeric"
          autoComplete="off"
          // Grouped as it is typed: nine unbroken digits are impossible to
          // check by eye, and a wrong balance is the easiest mistake here.
          value={balance === "" ? "" : formatVnd(Number(balance))}
          onChange={(e) => setBalance(digitsOnly(e.target.value).slice(0, 15))}
          placeholder="0"
          hint="Đơn vị đồng."
          error={fields.balance}
        />

        <Switch
          label="Đặt làm tài khoản mặc định"
          checked={primary}
          onChange={setPrimary}
        />
      </form>
    </Sheet>
  );
}

/** Mirrors the real layout's shape so nothing jumps when data lands. */
function AccountsSkeleton() {
  return (
    <div aria-hidden="true">
      <section className="pt-6">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="mt-2 h-8 w-52" />
      </section>
      <div className="pt-6">
        <Skeleton className="h-6 w-44" />
        <div className="mt-3 space-y-px overflow-hidden rounded-card border border-border">
          {[0, 1, 2].map((i) => (
            <div key={i} className="bg-surface px-4 py-3">
              <div className="flex items-center gap-3">
                <Skeleton className="size-9 rounded-control" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/5" />
                  <Skeleton className="h-3 w-3/5" />
                </div>
                <Skeleton className="h-4 w-20" />
              </div>
              <Skeleton className="mt-2 ml-12 h-3 w-1/2" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 py-20 text-center">
      <TriangleAlert className="size-9 text-warning" aria-hidden="true" />
      <p className="text-body font-medium">Không tải được tài khoản</p>
      <p className="max-w-[42ch] text-footnote text-muted">{message}</p>
      <Button variant="secondary" className="mt-1" onClick={onRetry}>
        Thử lại
      </Button>
    </div>
  );
}
