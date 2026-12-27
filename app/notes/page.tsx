import { NotebookPen } from "lucide-react";
import { AppBar } from "@/components/shell/app-bar";
import { Screen } from "@/components/shell/screen";
import { List, ListItem } from "@/components/ui/list";

/**
 * Notes have no source yet — the wallet API is read-only and exposes nothing
 * like this — so the rows below are placeholders, the same way the search
 * screen's are. The empty state is kept wired up so the real list has
 * somewhere to land.
 */
const NOTES: { title: string; subtitle: string }[] = [
  { title: "Nhớ chuyển tiền học phí trước 05/01", subtitle: "27 thg 12" },
  { title: "Đám cưới Huy — đã mừng 1 triệu", subtitle: "20 thg 12" },
  { title: "Hỏi lại viện phí ca mổ của bố", subtitle: "12 thg 12" },
];

export default function NotesPage() {
  return (
    <>
      <AppBar title="Ghi chú" back />
      <Screen>
        <div className="pt-4">
          {NOTES.length > 0 ? (
            <List>
              {NOTES.map((n) => (
                <ListItem key={n.title} title={n.title} subtitle={n.subtitle} />
              ))}
            </List>
          ) : (
            <div className="flex flex-col items-center gap-2 py-16 text-center">
              <NotebookPen className="size-8 text-muted" aria-hidden="true" />
              <p className="text-body font-medium">Chưa có ghi chú nào</p>
              <p className="max-w-[40ch] text-footnote text-muted">
                Ghi chú giúp bạn nhớ lý do đằng sau một khoản chi, thứ mà con số
                một mình không nói được.
              </p>
            </div>
          )}
        </div>
      </Screen>
    </>
  );
}
