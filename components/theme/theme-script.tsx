// Runs before paint so the first frame is already in the right theme.
// Without this, a dark-mode user sees a white flash on every navigation.
const script = `
(function () {
  try {
    var stored = localStorage.getItem("theme");
    var dark = stored ? stored === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.classList.toggle("dark", dark);
    // One media-less theme-color meta, kept in sync here and in useTheme.
    // Media-scoped metas would ignore a manual override.
    document.querySelector('meta[name="theme-color"]')
      .setAttribute("content", dark ? "#17191f" : "#f1f2f5");
  } catch (e) {}
})();
`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
