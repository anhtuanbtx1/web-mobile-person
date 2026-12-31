// Runs before paint so the first frame is already in the right theme and at
// the right text size. Without this, a dark-mode user sees a white flash on
// every navigation, and anyone who has raised the text size watches the page
// reflow under them after it has already been read.
//
// Both preferences live in one blocking script on purpose: a second one would
// be a second parse before first paint, for two values read from the same
// store.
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

    // Range-checked, not just parsed: a corrupted value would scale the app
    // past readable, and the setting that undoes it is inside that app.
    // Bounds duplicated from use-font-scale.ts, which cannot be imported
    // into an inline script.
    var scale = parseFloat(localStorage.getItem("font-scale"));
    if (scale >= 0.8 && scale <= 1.5) {
      document.documentElement.style.setProperty("--font-scale", String(scale));
    }
  } catch (e) {}
})();
`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
