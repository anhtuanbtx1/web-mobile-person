"use client";

import { Moon, Shield, Smartphone, Type } from "lucide-react";
import { AppBar } from "@/components/shell/app-bar";
import { Screen, Section } from "@/components/shell/screen";
import { List, ListItem } from "@/components/ui/list";
import { Switch } from "@/components/ui/switch";
import { useTheme } from "@/components/theme/use-theme";

export default function SettingsPage() {
  const { theme, toggle } = useTheme();

  return (
    <>
      <AppBar title="Cài đặt" size="large" />
      <Screen>
        <Section title="Giao diện">
          <List>
            <ListItem
              leading={<Moon className="size-[1.125rem]" aria-hidden="true" />}
              title="Giao diện tối"
              trailing={
                <Switch
                  label="Giao diện tối"
                  hideLabel
                  checked={theme === "dark"}
                  onChange={() => toggle()}
                />
              }
            />
            <ListItem
              leading={<Type className="size-[1.125rem]" aria-hidden="true" />}
              title="Cỡ chữ"
              subtitle="Theo cài đặt của thiết bị"
              trailing="Hệ thống"
            />
          </List>
        </Section>

        <Section title="Thiết bị">
          <List>
            <ListItem
              leading={<Smartphone className="size-[1.125rem]" aria-hidden="true" />}
              title="Thêm vào màn hình chính"
              subtitle="Mở ví toàn màn hình, không có thanh trình duyệt"
            />
            <ListItem
              leading={<Shield className="size-[1.125rem]" aria-hidden="true" />}
              title="Quyền riêng tư"
              href="/settings"
            />
          </List>
        </Section>
      </Screen>
    </>
  );
}
