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
  api/               summary + transactions + bank-accounts routes
  account/           Bank accounts — list and add
  components/        Component gallery — the live reference
  notes/, search/, settings/
components/
  shell/             AppBar, TabBar, Screen, Section
  ui/                Button, Field, Card, List, Badge, Switch, Skeleton,
                     Sheet, BankLogo
  charts/            IncomeAllocation, NetTrend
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

## API

The UI loads everything over HTTP — no component reads a data source
directly. The contract is [api/openapi.yaml](api/openapi.yaml); the runnable
version is `postman/collections/wallet-read-api/`.

| Endpoint | Returns |
| --- | --- |
| `GET /api/summary?month=YYYY-MM` | Income, expense, net, spending by category, and net per month. Defaults to the current Vietnam month. |
| `GET /api/transactions?limit=&cursor=&direction=&category_id=&from=&to=` | One page of transactions, newest first. |
| `GET /api/bank-accounts` | The owner's bank accounts. Not paginated. |
| `POST /api/bank-accounts` | Add one. `409` if that bank already has that number. |
| `PATCH`/`DELETE /api/bank-accounts/{id}` | Update or remove one. |

```bash
npm run dev
npm run test:api        # 39 contract checks against the live source
npm run test:accounts   # 26 checks; spawns its own mock upstream
postman collection run "postman/collections/wallet-read-api"
```

### Where the data comes from

This service owns no data. It proxies the management-portal wallet dashboard
and normalizes it; [lib/data/upstream-source.ts](lib/data/upstream-source.ts)
is the only module that knows the upstream's shape. Override the endpoint
with `WALLET_API_URL`.

It is proxied rather than called from the browser because the upstream sends
no `Access-Control-Allow-Origin`, so a direct fetch from our origin is
blocked. Proxying also keeps our contract stable if theirs moves.

### Bank accounts

The account screen needs somewhere to read and write accounts, and
management-portal owns the database. The request to that team is
[api/bank-accounts.upstream.yaml](api/bank-accounts.upstream.yaml) — the
endpoints, every field, and the three rules their database should enforce
rather than trusting a client with (unique number per bank, at most one
primary, server-set `balanceUpdatedAt`).

If that team is on SQL Server,
[api/bank-accounts.sqlserver.sql](api/bank-accounts.sqlserver.sql) is a
table backing that contract and
[the smoke test beside it](api/bank-accounts.sqlserver.smoke.sql) shows each
rule firing. Both were run against SQL Server 2019, not just written.

**Those endpoints are now live** and verified against the spec: numbers come
back as strings with their leading zeros, balances are whole-đồng integers,
duplicates are a 409, a balance change moves `balance_updated_at` while a
rename leaves it alone, and promoting one account demotes the previous
primary. `DELETE` is a soft delete — the row stays in `GET` as
`status: "closed"` and the client filters it out.

One divergence from the spec is outstanding: **`bankName` loses its
Vietnamese diacritics on write.** `PATCH`ing "Ngân hàng Sài Gòn - Hà Nội"
reads back as `Ng?n h?ng S?i G?n - H? N?i`, and the damage is on disk, not in
the response — a `GET` returns the same bytes, while `accountHolder` in the
same row survives. That is the signature of a non-Unicode column, where
[the DDL](api/bank-accounts.sqlserver.sql) asks for `NVARCHAR(64)`. It bites
the "Ngân hàng khác" path, where the name is typed by hand; the 21 named
banks in `lib/banks.ts` are all ASCII. Reported, not worked around.

If the collection route goes down or gets rolled back, `/api/bank-accounts`
answers **502 `upstream_unavailable`** — including on a 404, which on a path
with no id means the route is gone, not that a record is missing.

To work offline, or to test against a store you are free to break, run the
reference implementation of that spec and point the app at it:

```bash
npm run mock:accounts   # :4000, in-memory, resets on restart
BANK_ACCOUNTS_API_URL=http://localhost:4000/api/wallet/bank-accounts npm run dev
```

The mock implements all three rules, so it is also the clearest answer to
"what should 'at most one primary' actually do".

### Bank logos

78 Vietnamese bank marks from [vnlogos](https://www.npmjs.com/package/vnlogos),
living as static SVGs in `public/logos/banks/`. Only the `-round` variant of
each is kept: it carries its own white disc, so a dark wordmark cannot
vanish against a dark surface, and recolouring someone's logo is not ours
to do. One variant per bank is 737 KB rather than 2 MB.

Static files rather than generated components because `bank_code` arrives
from the API and can be any of the 78 — importing components would bundle
all of them to render three.

```bash
npm run logos:sync    # refetch, drop non-round variants, check lib/banks.ts
npm run logos:check   # has a newer vnlogos changed a logo we shipped?
```

`logos:sync` fails if `lib/banks.ts` drifts from the folder, in either
direction, *and* if a picker entry's code resolves to no logo. That last
check exists because the first version of this list invented `VTB` for
VietinBank, whose id is `ctg`, and the only symptom was a generic icon.
`LOGO_ALIASES` maps the codes that differ — `MB`→`mbb`, `EXB`→`eib`, and
the old tickers still in circulation.

### Three things that are not obvious

- **`net` is not a balance.** It is `income − expense` for the period. The
  source exposes no opening figure, so an all-time balance cannot be derived
  — which is why the hero reads "Chênh lệch tháng 12", not "Số dư".
- **`occurred_at` has day precision.** The source stores a date, so the time
  is always midnight UTC. Rendering a clock time from it would be invented
  precision, and the UI deliberately shows none.
- **The upstream ignores the date range for its transaction list.** It
  honours `dateFrom`/`dateTo` for totals and categories, but
  `recentTransactions` always returns the most recent rows regardless
  (verified against the live service). The adapter re-applies the range so
  the list cannot contradict the summary beside it.

### Category colours

The source supplies a `categoryColor` per category. Those are **not** used:
`#4CAF50` measures 2.78:1 and `#FF9800` 2.16:1 against a white card, below
the 3:1 a chart mark owes its surface. Slots come from this project's
CVD-validated palette instead, assigned by sorted `category_id` so that a
month where one category overtakes another does not repaint both.

## Layers

```
app/page.tsx              client component; fetch, skeleton, error, retry
lib/api/use-wallet.ts     both endpoints in parallel, abort on unmount
lib/api/client.ts         typed fetch wrapper; relative URLs, no base-URL env
app/api/*/route.ts        query validation, then delegate
lib/data/upstream-source.ts  the only module that knows the upstream shape
lib/data/period.ts        Vietnam month boundaries
lib/data/types.ts         WalletSource port
```

`WalletSource` is the seam. Pointing at a database instead means writing one
adapter and changing the line that constructs `source` — routes and UI are
untouched.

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
