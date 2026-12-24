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
  page.tsx           Wallet dashboard — loads from the read API
  api/               summary + transactions routes
  components/        Component gallery — the live reference
  search/, settings/
components/
  shell/             AppBar, TabBar, Screen, Section
  ui/                Button, Field, Card, List, Badge, Switch, Skeleton, Sheet
  charts/            CategoryBar
  theme/             Flash-free theme boot, toggle, useTheme
lib/
  api/               fetch client + useWallet hook + response helpers
  data/              TransactionSource port, demo adapter, aggregation
  cn.ts, format.ts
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

## Read API

The UI loads everything over HTTP — nothing reads storage directly from a
component. The contract is [api/openapi.yaml](api/openapi.yaml); the runnable
version is `postman/collections/wallet-read-api/`.

| Endpoint | Returns |
| --- | --- |
| `GET /api/summary?month=YYYY-MM` | Balance, month delta, budget, spending by category. `month` defaults to the current Vietnam month. |
| `GET /api/transactions?limit=&cursor=&direction=&category=&from=&to=` | One page of transactions, newest first. |

```bash
npm run dev
npm run test:api        # 32 contract checks

postman collection run "postman/collections/wallet-read-api"
```

Three things a client has to get right:

- **Amounts are whole đồng.** VND has an ISO 4217 exponent of 0, so `85000` is
  85.000 ₫ — do not divide by 100. `amount` is always positive; `direction`
  carries the sign.
- **Bucket by Vietnam time.** Day and month boundaries are `Asia/Ho_Chi_Minh`.
  A purchase at 23:30 on the 31st belongs to that month even though its
  `occurred_at` is the 1st in UTC. Re-bucketing by UTC date would disagree
  with `/api/summary`.
- **Cursors are opaque.** Pass `next_cursor` back verbatim; never build one.
  Paging is keyset, not offset, so a transaction arriving at the head of the
  list cannot make a later page skip or repeat rows.

An empty result is `200` with `data: []`, not `404` — "no transactions in
January" is an answer, and a client needs to render it as one.

## Layers

```
app/page.tsx          client component; fetch, skeleton, error, retry
lib/api/use-wallet.ts both endpoints in parallel, with abort on unmount
lib/api/client.ts     typed fetch wrapper; relative URLs, so no base-URL env
app/api/*/route.ts    query validation, then delegate
lib/data/summary.ts   aggregation — the only place the maths lives
lib/data/demo-source.ts  TransactionSource implementation (bundled sample)
lib/data/types.ts     TransactionSource port
```

`TransactionSource` is the seam. Swapping the bundled sample for Postgres or a
remote backend means writing one adapter and changing the single line that
constructs `source` — routes, aggregation, and UI are untouched.

The sample is defined as **offsets from today**
([lib/wallet/demo-transactions.mjs](lib/wallet/demo-transactions.mjs)) rather
than fixed timestamps, so a deployed demo keeps a "Hôm nay" group instead of
ageing into an obviously stale snapshot.

## Deploying to Vercel

Import the repo at [vercel.com/new](https://vercel.com/new). Next.js is
detected automatically — no `vercel.json`, no build-command overrides, and
**no environment variables required**.

Both API routes are `force-dynamic`, so they run as functions rather than
being frozen at build time. Nothing writes to disk, so the read-only
filesystem Vercel gives Node functions is not a constraint here.

When the data stops being a bundled sample and comes from a real database,
only `lib/data/demo-source.ts` is replaced — add the connection string to the
Vercel project and point `source` at the new adapter.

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
npm run test:api    # 32 contract checks against a running dev server
postman collection lint "postman/collections/wallet-read-api"
postman spec lint api/openapi.yaml --issueType=syntax
```

Before shipping a screen, verify at 375 px wide, in landscape, in both themes, with
reduced motion on, and at the largest system text size.
