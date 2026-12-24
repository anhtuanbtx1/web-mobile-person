"use client";

import { SearchX } from "lucide-react";
import { useState } from "react";
import { AppBar } from "@/components/shell/app-bar";
import { Screen } from "@/components/shell/screen";
import { List, ListItem } from "@/components/ui/list";

const ITEMS = [
  { title: "Highlands Coffee", subtitle: "Ăn uống · 14:32" },
  { title: "Grab", subtitle: "Di chuyển · 09:15" },
  { title: "Lương tháng 12", subtitle: "Thu nhập · hôm qua" },
  { title: "Tiền điện EVN", subtitle: "Hóa đơn · hôm qua" },
  { title: "VinMart", subtitle: "Mua sắm · 20 thg 12" },
];

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const results = ITEMS.filter((i) =>
    i.title.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <>
      <AppBar title="Tìm kiếm" />
      <Screen>
        <div className="pt-4">
          <label htmlFor="q" className="sr-only">
            Tìm giao dịch
          </label>
          <input
            id="q"
            type="search"
            name="q"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm giao dịch…"
            autoComplete="off"
            spellCheck={false}
            className="h-11 w-full rounded-control border border-border-strong bg-surface px-3 text-body placeholder:text-muted"
          />
        </div>

        {/* The count is the live region, not the list — announcing every row
            again on each keystroke would bury the useful part. */}
        <p aria-live="polite" className="sr-only">
          {results.length} kết quả
        </p>

        <div className="mt-4">
          {results.length > 0 ? (
            <List>
              {results.map((item) => (
                <ListItem key={item.title} title={item.title} subtitle={item.subtitle} />
              ))}
            </List>
          ) : (
            // An empty state names the cause and the way out.
            <div className="flex flex-col items-center gap-2 py-16 text-center">
              <SearchX className="size-8 text-muted" aria-hidden="true" />
              <p className="text-body font-medium">Không có kết quả cho “{query}”</p>
              <p className="max-w-[40ch] text-footnote text-muted">
                Thử từ khóa ngắn hơn, hoặc xóa ô tìm kiếm để xem toàn bộ giao dịch.
              </p>
            </div>
          )}
        </div>
      </Screen>
    </>
  );
}
