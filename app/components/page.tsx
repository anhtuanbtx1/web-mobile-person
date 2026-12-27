"use client";

import {
  Bell,
  CreditCard,
  NotebookPen,
  SlidersHorizontal,
  Trash2,
  User,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { AppBar } from "@/components/shell/app-bar";
import { Screen, Section } from "@/components/shell/screen";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/field";
import { List, ListItem } from "@/components/ui/list";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ThemeToggle } from "@/components/theme/theme-toggle";

/**
 * The feature menu. Kept as data rather than markup so adding a screen is one
 * row here, and every entry points at a route that actually exists — a menu
 * item that 404s is worse than no menu item.
 */
const FEATURES: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  href: string;
}[] = [
  {
    icon: UserRound,
    title: "Tài khoản",
    subtitle: "Thông tin cá nhân và liên hệ",
    href: "/account",
  },
  {
    icon: SlidersHorizontal,
    title: "Cấu hình",
    subtitle: "Giao diện, cỡ chữ, thiết bị",
    href: "/settings",
  },
  {
    icon: NotebookPen,
    title: "Ghi chú",
    subtitle: "Lý do đằng sau mỗi khoản chi",
    href: "/notes",
  },
];

export default function Home() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notify, setNotify] = useState(true);
  const [email, setEmail] = useState("");

  const emailError =
    email.length > 0 && !email.includes("@")
      ? "Nhập địa chỉ email có chứa ký tự @."
      : undefined;

  return (
    <>
      <AppBar
        title="Thư viện thành phần"
        size="large"
        action={<ThemeToggle />}
      />

      <Screen>
        <p className="pt-2 max-w-[60ch] text-body text-muted text-pretty">
          Mọi màn hình xây trên nền tảng này đều được thừa hưởng vùng an toàn,
          vùng chạm 44&nbsp;px, cả hai giao diện sáng tối và thang chữ. Dưới đây
          là những thành phần có sẵn.
        </p>

        <Section
          title="Menu tính năng"
          description="Mỗi dòng là một màn hình thật — cả dòng là vùng chạm, chevron báo rằng nó sẽ đẩy sang trang mới."
        >
          <nav aria-label="Tính năng">
            <List>
              {FEATURES.map(({ icon: Icon, title, subtitle, href }) => (
                <ListItem
                  key={href}
                  leading={<Icon className="size-[1.125rem]" aria-hidden="true" />}
                  title={title}
                  subtitle={subtitle}
                  href={href}
                />
              ))}
            </List>
          </nav>
        </Section>

        <Section
          title="Nút"
          description="Bốn kiểu nhấn mạnh, ba chiều cao. Khi nhấn, nút thu nhỏ lại thay vì xê dịch."
        >
          <div className="flex flex-wrap gap-2">
            <Button>Lưu thay đổi</Button>
            <Button variant="secondary">Hủy</Button>
            <Button variant="ghost">Tìm hiểu thêm</Button>
            <Button
              variant="danger"
              size="sm"
              icon={<Trash2 className="size-4" aria-hidden="true" />}
            >
              Xóa
            </Button>
          </div>
          <Button
            block
            size="lg"
            className="mt-3"
            loading={saving}
            onClick={() => {
              if (saving) return;
              setSaving(true);
              setTimeout(() => setSaving(false), 1600);
            }}
          >
            {saving ? "Đang đăng…" : "Đăng"}
          </Button>
        </Section>

        <Section
          title="Trường nhập"
          description="Nhãn luôn hiển thị, thông báo lỗi nằm ngay cạnh trường tương ứng."
        >
          <div className="flex flex-col gap-4">
            <Input
              label="Email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              spellCheck={false}
              placeholder="ban@congty.com…"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={emailError}
              hint="Chúng tôi chỉ dùng email này để đăng nhập."
            />
            <Textarea
              label="Ghi chú"
              name="note"
              autoComplete="off"
              placeholder="Nhập ghi chú cho giao dịch…"
              rows={3}
            />
          </div>
        </Section>

        <Section
          title="Danh sách"
          description="Nhóm các dòng — nội dung dài sẽ bị cắt bớt thay vì xuống dòng, và cả dòng đều là vùng chạm."
        >
          <List>
            <ListItem
              leading={<User className="size-[1.125rem]" aria-hidden="true" />}
              // Not "Tài khoản": that title now belongs to the feature menu
              // above, and two identical rows on one page would read as a bug.
              title="Hồ sơ cá nhân"
              subtitle="thinhhq4@fpt.com"
              href="/account"
            />
            <ListItem
              leading={<CreditCard className="size-[1.125rem]" aria-hidden="true" />}
              title="Liên kết thẻ"
              subtitle="Thẻ Techcombank •••• 4291"
              trailing={<Badge tone="success">Đang hoạt động</Badge>}
              href="/settings"
            />
            <ListItem
              leading={<Bell className="size-[1.125rem]" aria-hidden="true" />}
              title="Thông báo đẩy"
              trailing={
                <Switch
                  label="Thông báo đẩy"
                  hideLabel
                  checked={notify}
                  onChange={setNotify}
                />
              }
            />
          </List>
        </Section>

        <Section
          title="Trạng thái"
          description="Kết hợp màu sắc và chữ — không bao giờ chỉ dùng mỗi màu."
        >
          <div className="flex flex-wrap gap-2">
            <Badge>Nháp</Badge>
            <Badge tone="primary">Đang xử lý</Badge>
            <Badge tone="success">Thành công</Badge>
            <Badge tone="warning">Chậm trễ</Badge>
            <Badge tone="danger">Thất bại</Badge>
          </div>
        </Section>

        <Section
          title="Đang tải"
          description="Khung chờ có hình dạng giống nội dung thật, nên giao diện không bị giật khi tải xong."
        >
          <Card>
            <div className="flex items-center gap-3">
              <Skeleton className="size-11 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-2/5" />
                <Skeleton className="h-3 w-3/5" />
              </div>
            </div>
          </Card>
        </Section>

        <Section
          title="Bottom sheet"
          description="Dựng trên <dialog>, nên có sẵn phím Escape, bẫy focus và vô hiệu hóa nền phía sau."
        >
          <Button variant="secondary" block onClick={() => setSheetOpen(true)}>
            Mở bottom sheet
          </Button>
        </Section>
      </Screen>

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Chuyển vào lưu trữ"
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" block onClick={() => setSheetOpen(false)}>
              Giữ lại
            </Button>
            <Button block onClick={() => setSheetOpen(false)}>
              Lưu trữ
            </Button>
          </div>
        }
      >
        <p className="max-w-[60ch] text-body text-muted">
          Mục đã lưu trữ sẽ không còn trong danh sách chính nhưng vẫn tìm kiếm
          được. Bạn có thể khôi phục bất cứ lúc nào trong phần Cài đặt.
        </p>
      </Sheet>
    </>
  );
}
