#!/usr/bin/env node
/**
 * Refresh public/logos/banks from vnlogos, then check lib/banks.ts still
 * agrees with what is on disk.
 *
 * Only the `-round` variants are kept. They carry their own white disc, so
 * a dark wordmark cannot vanish against a dark surface, and keeping one
 * variant per bank is 737 KB instead of 2 MB. Everything else vnlogos
 * copies is deleted straight after.
 *
 *   npm run logos:sync
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, rmSync, unlinkSync } from "node:fs";
import { join } from "node:path";

const DIR = "public/logos/banks";
const SOURCE = "lib/banks.ts";

console.log("fetching bank logos from vnlogos…");
rmSync(DIR, { recursive: true, force: true });
execFileSync("npx", ["-y", "vnlogos", "copy", "public/logos", "--banks"], {
  stdio: "inherit",
  shell: process.platform === "win32",
});

let dropped = 0;
for (const f of readdirSync(DIR)) {
  if (!f.endsWith("-round.svg")) {
    unlinkSync(join(DIR, f));
    dropped++;
  }
}

const onDisk = readdirSync(DIR)
  .map((f) => f.slice(0, -"-round.svg".length))
  .sort();
console.log(`\nkept ${onDisk.length} round logos, dropped ${dropped} other variants`);

// lib/banks.ts hardcodes the id list so the lookup costs nothing at runtime.
// That is only safe if the two cannot drift, which is what this checks.
const src = readFileSync(SOURCE, "utf8");
const block = src.match(/const LOGO_IDS = new Set\(\[([\s\S]*?)\]\);/);
if (!block) {
  console.error(`\nCould not find LOGO_IDS in ${SOURCE}. Check it by hand.`);
  process.exit(1);
}
const declared = [...block[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]).sort();

const missing = onDisk.filter((id) => !declared.includes(id));
const stale = declared.filter((id) => !onDisk.includes(id));

// The other failure, and the one that actually happened: a picker entry
// whose code resolves to nothing, so the row silently shows the generic
// mark. "VTB" for VietinBank was invented here; the id is "ctg".
const aliases = Object.fromEntries(
  [...(src.match(/const LOGO_ALIASES[\s\S]*?\};/)?.[0] ?? "").matchAll(
    /^\s{2}([\w-]+):\s*"([^"]+)"/gm,
  )].map((m) => [m[1], m[2]]),
);
const pickerCodes = [
  ...(src.match(/export const BANKS[\s\S]*?\n\];/)?.[0] ?? "").matchAll(
    /code:\s*"([^"]+)"/g,
  ),
].map((m) => m[1]);

const unresolved = pickerCodes.filter((code) => {
  if (code === "OTHER") return false; // has no logo by definition
  const key = code.toLowerCase();
  return !onDisk.includes(aliases[key] ?? key);
});

if (missing.length === 0 && stale.length === 0 && unresolved.length === 0) {
  console.log(`${SOURCE} is in step — ${declared.length} ids, ${pickerCodes.length} in the picker.`);
  process.exit(0);
}

console.error(`\n${SOURCE} is out of step with ${DIR}:`);
if (missing.length) console.error(`  on disk but not declared: ${missing.join(", ")}`);
if (stale.length) console.error(`  declared but no file:     ${stale.join(", ")}`);
if (unresolved.length) {
  console.error(`  picker codes with no logo: ${unresolved.join(", ")}`);
  console.error("    → fix the code, or add a LOGO_ALIASES entry for it.");
}
process.exit(1);
