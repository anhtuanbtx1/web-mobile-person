# Mobile Base

A mobile-first web foundation: Next.js 15 (App Router), TypeScript, Tailwind CSS v4.
Screens built on it inherit safe areas, 44 px touch targets, both themes, and a type
scale without re-deciding any of it.

```bash
npm install
npm run dev     # http://localhost:3000
```

## Layout of the repo

```
app/
  globals.css        All design tokens + the mobile correctness floor
  layout.tsx         Viewport, theme-color, font, skip link, tab bar
  page.tsx           Component gallery — the live reference
  search/, settings/ Two more screens, so the shell is real and not a mock
components/
  shell/             AppBar, TabBar, Screen, Section
  ui/                Button, Field, Card, List, Badge, Switch, Skeleton, Sheet
  theme/             Flash-free theme boot, toggle, useTheme
lib/cn.ts            clsx + tailwind-merge
```

## Design tokens

`app/globals.css` is the single source of truth and is layered on purpose:

1. **Primitives** — the raw ramp (`--color-neutral-*`, `--color-accent-*`). Nothing
   in the app references these directly.
2. **Semantic** — what components use: `--ui-surface`, `--ui-muted`, `--ui-primary`.
   Defined once in `:root` and again in `.dark`.
3. **`@theme inline`** — re-exports the semantic layer so Tailwind generates
   `bg-surface`, `text-muted`, `border-border-strong`, and so on.

Add a colour by adding it in all three places. Never write a hex value in a component.

**Rebranding** is one hue. Every accent token sits at hue `183`; move it and the whole
app follows.

### Scales

| Token group | Values |
| --- | --- |
| Type | `text-caption` 12 · `footnote` 13 · `body` 16 · `callout` 17 · `title-3` 20 · `title-2` 24 · `title-1` 28 · `display` 34 |
| Radius | `rounded-control` 10 · `rounded-card` 16 · `rounded-sheet` 24 · `rounded-full` |
| Spacing | Tailwind's 4 px scale, plus `--spacing-tabbar` (60 px) |
| Width | `max-w-app` = 32rem — the app centres on desktop rather than stretching |

Radius is hierarchy, not decoration: the larger the surface, the softer the corner.
Don't give everything the same one.

## Mobile rules the base already handles

You do not need to repeat any of these in a screen.

- `viewport-fit=cover` plus `env(safe-area-inset-*)`, so layouts reach the notch
  without hiding under it. Pinch-zoom is **not** disabled.
- `px-gutter` for content (never combine with `px-*` — it carries the base inset
  already). `px-safe` is additive and is for fixed bars only.
- `Screen` reserves the tab bar's height from `--spacing-tabbar`, so content is never
  stranded underneath it.
- Inputs are `max(16px, 1em)`; anything smaller makes iOS zoom the viewport on focus.
- `touch-action: manipulation` kills the 300 ms tap delay; `-webkit-tap-highlight-color`
  is cleared because components draw their own press states.
- `100dvh`, not `100vh` — mobile browser chrome makes `vh` lie.
- `prefers-reduced-motion` is honoured globally.
- Theme is applied by a blocking script before first paint, so there is no light flash
  on a dark-mode load. One media-less `theme-color` meta, updated on toggle.

## Component conventions

- **Touch targets are 44 px minimum.** Use the `touch-target` utility when the visual
  box needs to be smaller than the hit area.
- **Press feedback never moves layout** — `active:scale`, or a background change.
  Nothing that nudges a neighbour.
- **Icon-only controls use `IconButton`,** which makes `label` required. Decorative
  icons beside visible text get `aria-hidden="true"`.
- **State is never carried by colour alone.** The tab bar changes weight and stroke
  as well; badges carry a word.
- **Flex children that truncate need `min-w-0`,** or the truncation silently no-ops.
- `Sheet` is built on `<dialog>`, so Escape, the focus trap, the top layer, and
  background inertness are the platform's job, not ours.

## Webhook API

`POST /api/webhooks/transactions` records income/expense events from an upstream
ledger. The contract lives in [api/openapi.yaml](api/openapi.yaml); the runnable
version is the Postman collection under `postman/collections/wallet-webhooks/`.

```bash
cp .env.example .env.local
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # paste into .env.local
npm run dev

# fill the dashboard with a month of plausible activity
WEBHOOK_SIGNING_SECRET=<secret> npm run seed

# contract tests (17 checks, no Postman needed)
WEBHOOK_SIGNING_SECRET=<secret> npm run test:api

# or via Postman
postman collection run "postman/collections/wallet-webhooks" \
  --env-var "webhook_signing_secret=<secret>"
```

> **Tests write real events.** Both the script and the collection post genuine
> deliveries — including an 18.000.000 ₫ salary — into whatever log the server
> is using, so running them against your dev server skews the dashboard. Either
> point the server at a scratch log
> (`WEBHOOK_EVENTS_FILE=.data/test.jsonl npm run dev`) or re-seed afterwards
> with `npm run seed:reset`.

Three things a sender has to get right, all of them easy to get wrong:

- **Amounts are whole đồng.** VND has an ISO 4217 exponent of 0, so `85000` is
  85.000 ₫. A Stripe-style ×100 is rejected, not rounded — rounding silently
  would mean a wrong balance.
- **Sign the exact bytes.** `X-Wallet-Signature: t=<unix>,v1=<hex>` where `v1`
  is `HMAC-SHA256(secret, "{t}.{rawBody}")`. Re-serializing the parsed JSON
  reorders keys and changes the digest; the handler reads `request.text()`, not
  `request.json()`, for this reason. A `t` more than 300 s off is rejected, which
  is what stops a captured request being replayed.
- **`id` is the idempotency key.** A redelivery returns `202` with
  `duplicate: true` and writes nothing. Any `2xx` means stop retrying; only
  `5xx` should be retried.

### Storage limits

Events append to `.data/events.jsonl` (gitignored). This is deliberately the
simplest thing that persists, and it is **single-process only**: the seen-id set
and the write queue live in memory, so two Node instances against one file can
both accept the same `id` and can interleave writes. Move to SQLite or Postgres
before running more than one instance.

## Dashboard data

The home screen derives everything from the event log — delete
`.data/events.jsonl` and it falls back to an empty state that names the seed
command. [lib/wallet/summary.ts](lib/wallet/summary.ts) owns the derivation:

- **Balance** is `sum(credit) − sum(debit)` over all events. There is no opening
  balance; the log is the whole truth.
- **Day and month boundaries are Vietnam wall-clock** (`Asia/Ho_Chi_Minh`), not
  the host's. A purchase at 23:30 in Hanoi belongs to that day even when the
  server runs in UTC.
- **A category keeps its colour regardless of rank.** `an_uong`/`di_chuyen`/
  `mua_sam`/`hoa_don` hold slots 1–4 permanently; everything else folds into a
  neutral "Khác". A month where Mua sắm overtakes Ăn uống must not swap hues.
- **The budget is a setting, not a transaction** — it cannot come from events,
  so it stays a constant in that file.

`export const dynamic = "force-dynamic"` on the page: an event delivered a
second ago has to appear on the next refresh.

## Deploying to Vercel

Import the repo at [vercel.com/new](https://vercel.com/new). Next.js is
detected automatically — no `vercel.json`, no build-command overrides, and
**no environment variables required**.

### What changes in production, and why

Vercel runs Node functions on a read-only filesystem with a writable `/tmp`,
and [per Vercel's own docs](https://vercel.com/guides/how-can-i-use-files-in-serverless-functions)
"files in `/tmp` belong to a single function instance — other instances can't
read them, and they don't persist after the instance stops." The JSONL log
therefore cannot work there: writes fail, and anything that did get written
would be invisible to the next request.

Rather than deploy something quietly broken, the app detects this
([lib/wallet/runtime.ts](lib/wallet/runtime.ts)) and changes two behaviours:

| | Local | Vercel |
| --- | --- | --- |
| `POST /api/webhooks/transactions` | records the event | **501** `storage_unavailable`, before the signature is even checked |
| Dashboard | real events, empty state when the log is empty | the bundled sample, behind a visible "Dữ liệu minh họa" notice |

`501` rather than `503` on purpose: retrying will not help, and a sender needs
to know that immediately. The dashboard says it is showing sample figures
instead of passing them off as received data.

The sample is defined as **offsets from today**
([lib/wallet/demo-transactions.mjs](lib/wallet/demo-transactions.mjs)), not as
fixed timestamps, so the deployed demo keeps a "Hôm nay" group indefinitely
instead of ageing into a stale snapshot. It is also the same data the local
seed script posts, so the two environments agree.

### Making the webhook work in production

Everything that touches storage is behind `appendEvent` / `readEvents` in
[lib/webhook/store.ts](lib/webhook/store.ts). Point those at Postgres or Redis,
flip `HAS_WRITABLE_STORE` to `true`, and set `WEBHOOK_SIGNING_SECRET` in the
Vercel project — nothing else has to change. Idempotency should become a
`UNIQUE` constraint on the event id at that point; the in-memory id set is a
single-process shortcut and will not hold across instances.

## Known deviations

- **Sentence case for buttons and headings**, against Vercel's Web Interface
  Guidelines, which ask for Title Case. iOS HIG and Material both use sentence case,
  and this is a mobile base.
- **Search state is not in the URL.** The search screen is a static demo filter; real
  screens with shareable state should sync to query params.

## Checks

```bash
npm run build       # types + production build
npm run typecheck
```

Before shipping a screen, verify at 375 px wide, in landscape, in both themes, with
reduced motion on, and at the largest system text size.
