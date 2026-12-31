"use client";

import { Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AppBar } from "@/components/shell/app-bar";
import { Screen, Section } from "@/components/shell/screen";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { BankLogo } from "@/components/ui/bank-logo";
import { List } from "@/components/ui/list";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  ApiError,
  createBankAccount,
  deleteBankAccount,
  listBankAccounts,
  updateBankAccount,
  type FieldError,
} from "@/lib/api/client";
import type { AccountType, BankAccount } from "@/lib/data/bank-accounts";
import { BANKS } from "@/lib/banks";
import { formatRelativeDays, formatSigned, formatVnd } from "@/lib/format";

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

const ACCOUNT_NUMBER_RE = /^\d{6,20}$/;

/**
 * Field errors keyed the way the inputs are.
 *
 * Our own validator names fields after the zod schema, in snake_case; the
 * upstream names them in camelCase and the proxy forwards its list
 * untouched. Both reach this screen, so `accountNumber` is folded onto
 * `account_number` here rather than letting half the errors silently miss
 * their input and show up as a bare banner.
 */
const toFieldMap = (details?: FieldError[]) =>
  Object.fromEntries(
    (details ?? []).map((d) => [
      d.field.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`),
      d.message,
    ]),
  );

export default function AccountPage() {
  const [accounts, setAccounts] = useState<BankAccount[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  // The account being edited. Held as the row itself, not an id, so the
  // sheet keeps rendering its figures through the closing animation instead
  // of blanking as the list changes underneath it.
  const [editing, setEditing] = useState<BankAccount | null>(null);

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
                    <AccountRow key={a.id} account={a} onEdit={() => setEditing(a)} />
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

      <AccountSheet
        account={editing}
        onClose={() => setEditing(null)}
        onSaved={(saved) => {
          setAccounts((prev) =>
            (prev ?? []).map((a) => (a.id === saved.id ? saved : a)),
          );
          setEditing(null);
        }}
        onDeleted={(id) => {
          // Dropped rather than marked closed: upstream's delete is a soft
          // one, so a refetch would bring the row back as `status: "closed"`
          // and `visible` would filter it out again. Same end state, one
          // less round trip.
          setAccounts((prev) => (prev ?? []).filter((a) => a.id !== id));
          setEditing(null);
        }}
      />
    </>
  );
}

function AccountRow({
  account: a,
  onEdit,
}: {
  account: BankAccount;
  onEdit: () => void;
}) {
  const updated = formatRelativeDays(a.balance_updated_at);

  return (
    <li>
      {/* The whole row is the target: on a phone a pencil-sized hit area is
          the difference between editing a balance and missing it. */}
      <button
        type="button"
        onClick={onEdit}
        className="w-full px-4 py-3 text-left transition-colors duration-150 hover:bg-pressed active:bg-pressed"
      >
        {/* Wraps rather than squeezes. The balance is shrink-0 and grows with
            the text-size setting, but the phone's width does not — so at a
            raised size it would eat the name column until "Techcombank" read
            "Techc…". Given a floor to shrink to, the balance drops onto its
            own line instead, which also saves a very long bank name at the
            default size. */}
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <BankLogo code={a.bank_code} />
          <span className="min-w-[8rem] flex-1">
            <span className="block truncate text-body">{a.bank_name}</span>
            <span className="mt-0.5 block truncate text-footnote text-muted">
              {typeLabel(a.account_type)}
              {/* Balances are entered by hand, so how old one is belongs next
                  to it — otherwise a figure from August reads as live. */}
              {updated && ` · cập nhật ${updated}`}
            </span>
          </span>
          {/* ml-auto does nothing while it shares a line — flex-1 above has
              already pushed it to the end — and right-aligns it once wrapped,
              so the figure stays on the edge the eye looks down. */}
          <span className="ml-auto shrink-0 text-body font-semibold tabular-nums">
            {formatVnd(a.balance)}&nbsp;₫
          </span>
        </span>

        {/* pl-12 = the icon's 36px plus its 12px gap, so the number hangs off
            the same edge as the bank name above it. */}
        <span className="mt-2 flex flex-wrap items-center gap-2 pl-12">
          <span className="min-w-[8rem] flex-1 truncate text-footnote tabular-nums tracking-wide">
            <span className="sr-only">Số tài khoản: </span>
            {groupDigits(a.account_number)}
          </span>
          {a.is_primary && <Badge tone="primary">Mặc định</Badge>}
          {/* The pencil rides this line, not the one above: up there it would
              steal 28px from a subtitle that already truncates, and down here
              the account number leaves room to spare. */}
          <Pencil className="size-4 shrink-0 text-muted" aria-hidden="true" />
          <span className="sr-only">— sửa tài khoản</span>
        </span>
      </button>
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
        const mapped = toFieldMap(err.details);
        setFields(
          err.status === 409 && !mapped.account_number
            ? { ...mapped, account_number: "Số tài khoản này đã tồn tại." }
            : mapped,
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
        {/* Only when nothing landed on an input. A banner saying "Tài khoản
            này đã tồn tại." above a field already saying "Số tài khoản này đã
            tồn tại." is the same sentence twice, and the field is the one
            that points at what to change. */}
        {formError && Object.keys(fields).length === 0 && (
          <p
            role="alert"
            className="rounded-control bg-danger/12 px-3 py-2 text-footnote text-danger"
          >
            {formError}
          </p>
        )}

        {/* A native <select> renders text only, so the mark sits beside it
            as confirmation of what was picked — the one place in the form
            where a wrong choice is silent, because every bank name looks
            plausible in a list. */}
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <Select
              label="Ngân hàng"
              value={bankCode}
              onChange={(e) => setBankCode(e.target.value)}
              options={BANKS.map((b) => ({ value: b.code, label: b.name }))}
              error={fields.bank_code}
            />
          </div>
          {/* mt-6 = the 18px label plus FieldShell's 6px gap, so the disc
              sits level with the control itself. Not items-end: an error
              message grows the column and would drag the logo down with it. */}
          <BankLogo code={bankCode} className="mt-6 size-11" />
        </div>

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

/**
 * Edits one figure, not the whole account. A balance is the only field here
 * that goes stale on its own — the account number and the bank do not — so it
 * gets a sheet a tap away, rather than being buried in a full edit form.
 */
function AccountSheet({
  account,
  onClose,
  onSaved,
  onDeleted,
}: {
  account: BankAccount | null;
  onClose: () => void;
  onSaved: (a: BankAccount) => void;
  onDeleted: (id: string) => void;
}) {
  // The sheet slides out over 240ms. Closing nulls `account` at once, so the
  // last one is held here — without it the panel empties mid-animation.
  const [shown, setShown] = useState<BankAccount | null>(account);
  const [value, setValue] = useState("");
  const [number, setNumber] = useState("");
  const [saving, setSaving] = useState(false);
  // Deleting is two taps, not one. The confirmation reuses this sheet rather
  // than stacking a second dialog on top: one <dialog> keeps the focus trap
  // and Escape behaving, and nothing can end up asking about a row the panel
  // behind it is no longer showing.
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!account) return;
    setShown(account);
    setValue(String(account.balance));
    setNumber(account.account_number);
    setConfirming(false);
    setFormError(null);
    setFields({});
  }, [account]);

  const open = account !== null;
  const next = value === "" ? null : Number(value);
  const delta = shown && next !== null ? next - shown.balance : 0;
  const numberChanged = shown ? number !== shown.account_number : false;
  const changed = delta !== 0 || numberChanged;
  const busy = saving || deleting;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !shown) return;

    // Checked here as well as on the server: a round trip to be told a field
    // is malformed is a round trip the phone did not need.
    const local: Record<string, string> = {};
    if (next === null) local.balance = "Chưa nhập số dư.";
    if (!ACCOUNT_NUMBER_RE.test(number))
      local.account_number = "Chỉ được chứa 6–20 chữ số.";
    if (Object.keys(local).length) {
      setFields(local);
      setFormError(null);
      return;
    }

    setSaving(true);
    setFormError(null);
    setFields({});
    try {
      // Only what actually moved. Sending the whole row back would make
      // every save look like an edit of every field — and on the account
      // number that is the difference between a no-op and a 409 against
      // some other account that already has it.
      onSaved(
        await updateBankAccount(shown.id, {
          ...(delta !== 0 && next !== null && { balance: next }),
          ...(numberChanged && { account_number: number }),
        }),
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        const mapped = toFieldMap(err.details);
        // A 409 is always about the number — it is the only field here that
        // has to be unique — but upstream sends it as a bare message with no
        // field list, so it would otherwise land nowhere.
        setFields(
          err.status === 409 && !mapped.account_number
            ? { ...mapped, account_number: "Số tài khoản này đã tồn tại." }
            : mapped,
        );
      } else {
        setFormError("Không lưu được thay đổi.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (busy || !shown) return;

    setDeleting(true);
    setFormError(null);
    try {
      await deleteBankAccount(shown.id);
      onDeleted(shown.id);
    } catch (err) {
      // Stay on the confirmation with the reason showing. Dropping back to
      // the balance form would make a failed delete look like a cancelled
      // one, and retrying would cost two taps again.
      setFormError(err instanceof ApiError ? err.message : "Không xóa được tài khoản.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={confirming ? "Xóa tài khoản?" : "Sửa tài khoản"}
      footer={
        confirming ? (
          <div className="flex gap-2">
            <Button
              variant="secondary"
              block
              onClick={() => setConfirming(false)}
              disabled={deleting}
            >
              Quay lại
            </Button>
            <Button variant="danger" block onClick={remove} loading={deleting}>
              {deleting ? "Đang xóa…" : "Xóa"}
            </Button>
          </div>
        ) : (
          <div className="flex gap-2">
            <Button variant="secondary" block onClick={onClose} disabled={busy}>
              Hủy
            </Button>
            <Button
              block
              type="submit"
              form="edit-account"
              loading={saving}
              // Nothing to send when neither field has moved. Disabled rather
              // than erroring: an unchanged account is not a mistake.
              disabled={!changed}
            >
              {saving ? "Đang lưu…" : "Lưu"}
            </Button>
          </div>
        )
      }
    >
      <div className="flex flex-col gap-4">
        {/* Only when nothing landed on an input. A banner saying "Tài khoản
            này đã tồn tại." above a field already saying "Số tài khoản này đã
            tồn tại." is the same sentence twice, and the field is the one
            that points at what to change. */}
        {formError && Object.keys(fields).length === 0 && (
          <p
            role="alert"
            className="rounded-control bg-danger/12 px-3 py-2 text-footnote text-danger"
          >
            {formError}
          </p>
        )}

        {/* Which account this is has to be visible in both states: the row
            that opened the sheet is behind the scrim, and on the
            confirmation it is the only thing standing between the owner and
            deleting the wrong one. */}
        {shown && (
          <div className="flex items-center gap-3">
            <BankLogo code={shown.bank_code} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-body">{shown.bank_name}</p>
              {/* On the confirmation this line has to identify the account
                  being destroyed. While editing, the number sits in a field
                  below, so repeating it here would just be noise — the
                  account type is the useful thing to say instead. */}
              {confirming ? (
                <p className="mt-0.5 truncate text-footnote tabular-nums tracking-wide text-muted">
                  {groupDigits(shown.account_number)} · {formatVnd(shown.balance)}
                  &nbsp;₫
                </p>
              ) : (
                <p className="mt-0.5 truncate text-footnote text-muted">
                  {typeLabel(shown.account_type)}
                </p>
              )}
            </div>
          </div>
        )}

        {shown && confirming && (
          <>
            <p className="text-footnote text-muted">
              Tài khoản này sẽ biến mất khỏi danh sách và{" "}
              {formatVnd(shown.balance)}&nbsp;₫ thôi được cộng vào tổng số dư. Không
              hoàn tác được từ app.
            </p>

            {/* Worth its own line: the owner loses a setting they chose, and
                upstream does not promote a replacement on their behalf. */}
            {shown.is_primary && (
              <p className="flex items-start gap-2 rounded-control bg-warning/14 px-3 py-2 text-footnote text-warning">
                <TriangleAlert className="mt-px size-4 shrink-0" aria-hidden="true" />
                Đây là tài khoản mặc định. Xóa xong sẽ không còn tài khoản mặc định
                nào.
              </p>
            )}
          </>
        )}

        {shown && !confirming && (
          <form id="edit-account" onSubmit={submit} className="flex flex-col gap-4">
            <Input
              label="Số tài khoản"
              // inputMode numeric brings up the digit pad without the
              // type=number spinner, and without losing the leading zeros
              // that matter here.
              inputMode="numeric"
              autoComplete="off"
              value={groupDigits(number)}
              onChange={(e) => setNumber(digitsOnly(e.target.value).slice(0, 20))}
              placeholder="1903 6854 2142 91"
              hint="Chỉ chữ số, 6–20 ký tự."
              error={fields.account_number}
            />

            <Input
              label="Số dư mới"
              inputMode="numeric"
              autoComplete="off"
              value={value === "" ? "" : formatVnd(Number(value))}
              onChange={(e) => setValue(digitsOnly(e.target.value).slice(0, 15))}
              placeholder="0"
              hint={`Số dư hiện tại ${formatVnd(shown.balance)} ₫.`}
              error={fields.balance}
            />

            {/* The difference is what the owner is actually checking against
                their banking app — subtracting two nine-digit numbers by eye
                is where a typo goes unnoticed. */}
            <p
              aria-live="polite"
              className="min-h-5 text-footnote tabular-nums text-muted"
            >
              {delta !== 0 && `Chênh lệch ${formatSigned(delta)} ₫`}
            </p>

            {/* Below a rule and off on its own, because it is the one control
                here that cannot be undone — it must not read as a sibling of
                the balance field. */}
            <div className="border-t border-border pt-4">
              <Button
                variant="ghost"
                block
                onClick={() => {
                  setFormError(null);
                  setConfirming(true);
                }}
                disabled={busy}
                icon={<Trash2 className="size-4" aria-hidden="true" />}
                className="text-danger hover:bg-danger/12 active:bg-danger/12"
              >
                Xóa tài khoản
              </Button>
            </div>
          </form>
        )}
      </div>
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
