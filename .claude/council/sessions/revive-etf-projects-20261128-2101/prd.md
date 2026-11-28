# PRD: Personal ETF tracker (fresh rebuild)

## Overview
This is a fresh, single-user, hosted portfolio tracker for ASX (AUD) and US-listed (USD) holdings. It is fed by CSV exports from two brokers and reports in AUD, with the native currency shown alongside. Autonomous agents build it. They push to `agent/*` branches, and only CI fast-forwards `main`. Hand-checked golden fixtures from real broker statements decide when a milestone is done. Full rationale: `design.md`.

**Change from design.md (user-approved): host is Cloudflare.** The app runs as a Cloudflare Worker on a doylet.net subdomain. Hono runs natively on Workers. SQLite becomes **D1** via Drizzle, the raw CSV archive goes in **R2**, and the daily market-data job runs as a **Cron Trigger**. Login is **Cloudflare Access**. Backups use D1 Time Travel, plus a scheduled export to R2, or to GCS as an off-platform copy. These replace better-sqlite3, Litestream and Fly.io. The ledger, `core/` and gates are unchanged. Only CI holds the Cloudflare API token, stored as a GitHub Actions secret.

**Broker: CMC Invest only.** It covers both ASX and US holdings, possibly as separate accounts or exports. Parsers are written only from the user's real export files; no column layout is assumed in advance.

**Change from design.md (user-approved): lite M0.** M0 keeps three guardrails: CI-only merges to main, protected golden fixtures, and the route allow-list. The signed-commit guard, assertion-count ratchet with parent-test replay, `core/` lock file, mutation testing and hard diff cap are **deferred**. They get added only if a trigger fires (see Non-Goals).

## Goals
- M1: holdings quantity and market value per holding and in total match the broker holdings statement on a chosen date.
- M2: FIFO cost base in AUD at trade-date FX, plus realised and unrealised gains, match broker or tax statements.
- M3: dividend income by holding and Australian financial year (Jul–Jun), including DRP, matches the annual tax statement.
- Each milestone is done only when (1) its golden test passes to 0.01 AUD, (2) it is deployed from `main`, and (3) the user has used it for 7 days on real data without hand-fixing a number.
- v1 success: 4 consecutive weeks of weekly use after M3, replacing the spreadsheet and broker.

## Non-Goals
- Charts, TWR/MWR, mobile card view and a WCAG audit (v1.1). CGT report, AMIT statement parsing and correction chains (v2).
- Modeling, Monte Carlo, optimisation, correlation and news. Each would come later as its own milestone with its own golden test.
- Multi-user, broker API sync, and a generic CSV mapper.
- Porting any old code, infrastructure or schema. Old algorithms may be read for reference only.
- Deferred guardrails, each added only when its trigger fires:
  - **Signed-commit guard:** an agent modifies or deletes a protected fixture or test.
  - **Assertion ratchet / parent-test replay:** a golden-covered number regresses on main.
  - **`core/` lock file:** two parallel sessions conflict semantically in `core/` or the schema.
  - **Mutation testing:** a calculation bug escapes the golden tests.
  - **Hard diff cap:** more than 2 agent commits over 1,000 lines in a milestone.

## Quality Gates
`make check`, which must finish in under 60 seconds:
- `tsc --noEmit` (strict)
- `eslint` (including the money rule: no float arithmetic, `?? 0`, `|| 0` or literal FX in `core/`)
- `vitest run`
- `vite build`
- `routes.test.ts` (route list equals the allow-list)
- `docs.test.ts` (only README.md, AGENTS.md ≤150 lines, DECISIONS.md, MILESTONES.md and fixtures/**/NOTES.md may exist)
- `guard.ts` (lite: no modify or delete under `fixtures/golden/**` and no added `.skip`/`.only`, except in commits pushed directly by the user)

## User Stories

### M0: Skeleton and guardrails

#### US-001: Repo scaffold and single gate
**Description:** As the owner, I want one repo with a locked stack and a single `make check`, so agents can't churn the architecture or skip checks.
**Agent:** Architect
**Acceptance Criteria:**
- [ ] The repo has the folders `core/`, `import/`, `server/`, `web/`, `fixtures/golden/`, `scripts/` and no others at the top level.
- [ ] The stack is TS strict, with Hono on Cloudflare Workers serving the API plus the built SPA as Workers static assets, Vite + React + shadcn (primitives only), and D1 + Drizzle with forward-only migrations. Local development uses `wrangler dev`.
- [ ] `make check` runs every quality gate and finishes in under 60s.
- [ ] dependency-cruiser fails the gate if `core/` imports fs, fetch, DB, `Date.now`, `Math.random`, or anything from `import/`, `server/` or `web/`.

#### US-002: CI fast-forwards main
**Description:** As the owner, I want only green, up-to-date work to reach `main` without PRs, so parallel agent sessions can't break it.
**Agent:** Craftsman
**Acceptance Criteria:**
- [ ] A GitHub ruleset blocks direct pushes to `main` for everyone except the CI bot and the user.
- [ ] On a push to `agent/*`, CI runs `make check`. If it passes and `origin/main` is an ancestor, CI fast-forwards `main` and deploys. Otherwise the run is marked "rebase needed".
- [ ] A red main stops further fast-forwards and deploys, and notifies the user.

#### US-003: Lite guard and route allow-list
**Description:** As the owner, I want agents unable to weaken golden expectations or add screens, so "done" stays externally defined.
**Agent:** Craftsman
**Acceptance Criteria:**
- [ ] `guard.ts` fails when an agent commit modifies or deletes a file under `fixtures/golden/**`, or adds `.skip`/`.only`/`.todo` to a test.
- [ ] `guard.test.ts` proves both cases are caught.
- [ ] `routes.test.ts` fails if the route list differs from `/login`, `/import`, `/`, `/settings` (plus `/income` once M3 starts).
- [ ] `docs.test.ts` fails on any Markdown file outside the allow-list.

#### US-004: Login and deploy
**Description:** As the owner, I want the app live behind a single-user login, so I can use it from anywhere.
**Agent:** Architect
**Acceptance Criteria:**
- [ ] CI deploys the app with `wrangler deploy` to a doylet.net subdomain. D1 Time Travel is enabled, and a weekly D1 export goes to R2 or GCS. One restore drill is completed.
- [ ] Cloudflare Access protects the whole subdomain with a single allowed identity, and the Worker verifies the Access JWT. Every route except `/login` returns 401 or redirects when not authenticated.
- [ ] The empty Holdings state shows the text "Import a CSV from your broker." and no placeholder navigation.

#### US-005: Golden harness
**Description:** As the owner, I want a harness that runs `fixtures/golden/<NN>/{input.csv, prices.json, fx.json, expected.json}` through `core/`, so milestone completion is judged against my statements.
**Agent:** Craftsman
**Acceptance Criteria:**
- [ ] The harness discovers scenario folders and compares results with `expected.json` to 0.01 AUD.
- [ ] The harness fails, rather than passes, when a milestone's scenarios are missing.

### M1: Holdings and market value (agents start only after the user commits the M1 fixtures)

#### US-006: Ledger and broker parsers
**Description:** As the owner, I want my two brokers' CSVs parsed exactly into an append-only ledger, so no field is ever reconstructed later.
**Agent:** Alchemist
**Acceptance Criteria:**
- [ ] The tables are `accounts`, `instruments` (UNIQUE symbol+exchange), `imports` (sha256, parser_version, retracted_at, raw bytes), `transactions` (the full row from design.md, fixed at M1), `price_daily` and `fx_daily`.
- [ ] There is one strict parser per CMC Invest export type and version, built from the user's real files. Dates are parsed explicitly as DD/MM. An unknown header saves nothing and shows the detected headers.
- [ ] FX is fixed at import: the broker's rate if present, otherwise the trade-date close within ±3 business days. If neither exists, the row is blocking.
- [ ] Money is integer minor units plus currency, and quantity, price and FX are decimal strings. Adding across currencies is a type error.
- [ ] Every transaction type is handled or explicitly throws `unimplemented`.

#### US-007: Import preview, commit and retract
**Description:** As the owner, I want to preview an import before anything is saved, so I can trust what goes in.
**Agent:** Advocate
**Acceptance Criteria:**
- [ ] `POST /api/import/preview` writes nothing and returns counts by type, the date range, currencies and a needs-attention list.
- [ ] Blocking rows (unknown type, over-sell, unknown instrument, missing FX, a currency other than AUD/USD) disable Confirm, and commit returns 409.
- [ ] Commit runs in a single transaction. Re-importing the same file adds 0 rows. Overlapping files are deduped at row level.
- [ ] Retract sets `retracted_at`, and the fold then ignores that import's rows.

#### US-008: Daily market data with typed status
**Description:** As the owner, I want prices and FX cached daily, so a provider outage shows as Stale and never as a wrong number.
**Agent:** Architect
**Acceptance Criteria:**
- [ ] A Cron Trigger (`scheduled` handler) upserts `price_daily`/`fx_daily` through a `PriceProvider` with a primary and a fallback source.
- [ ] No request path calls a market-data API.
- [ ] `value()` returns `known | stale | unavailable`. The limits come from `.guard/limits.json`: price 5 trading days, FX ±3 business days.
- [ ] Daily moves over ±25% are flagged.

#### US-009: Holdings screen
**Description:** As the owner, I want holdings with honest totals, so I can check them against my broker.
**Agent:** Advocate
**Acceptance Criteria:**
- [ ] The columns are Ticker, Market, Units, Price (native, with as-of date) and Market value (AUD). The header shows the total.
- [ ] An unavailable value renders as an em dash with its reason, never as 0.00 or blank. A stale value shows the last figure, a "stale" marker and its date.
- [ ] If any holding is unavailable, the total reads "Partial: N of M holdings" and names the excluded tickers.
- [ ] A drawer shows the price source and as-of date, and the FX rate and date. The drawer is keyboard-operable.
- [ ] Holdings is a semantic table. The page has no horizontal page scroll at 375px wide.
- [ ] Golden fixtures 01 (holdings), 05 (DRP quantity), 07 (split) and the degraded-path fixtures pass.

### M2: Cost base and gains

#### US-010: FIFO lots and gains
**Agent:** Alchemist
**Acceptance Criteria:**
- [ ] Lots are FIFO with fees included. AUD cost base uses the trade-date FX fixed at import.
- [ ] Realised and unrealised gains are calculated per holding.
- [ ] Property invariants hold: the sum of lots equals the position, no lot goes negative, and remaining cost plus disposed cost equals total acquisition cost.
- [ ] Golden fixtures 02, 03, 06 and 08 match the broker or tax statement.

#### US-011: Manual AMIT adjustment
**Agent:** Advocate
**Acceptance Criteria:**
- [ ] A COST_BASE_ADJ form takes ticker, FY, amount and a note. It is saved as a one-row MANUAL import through the same preview-and-confirm flow, and can be retracted.

#### US-012: Lots in the provenance drawer
**Agent:** Advocate
**Acceptance Criteria:**
- [ ] For each lot, the drawer shows the date, units, price, fees, trade-date FX, AUD cost, and the source file and row.

### M3: Dividend income

#### US-013: Income by Australian financial year
**Agent:** Alchemist
**Acceptance Criteria:**
- [ ] `/income` shows income by holding and FY (Jul–Jun), with gross, withholding and franking.
- [ ] DRP counts as income and as a linked buy.
- [ ] Golden fixture 04 matches the annual tax statement.
- [ ] The source rows behind each income figure are viewable in the drawer.

## User-only tasks (blocking)
- **U-1 (now):** rotate the Alpha Vantage key committed in `etf-analysis/config/settings.py`, and check that the old GCP and Cloud Run resources are not still billing.
- **U-2 (before M1):** provide 2–3 real, redacted CSVs per broker plus broker-reported holdings, cost base and dividend totals, and hand-check each `expected.json`. Fixtures go in a private repo.
- **U-3 (M0):** done. The host is Cloudflare on doylet.net and the broker is CMC Invest. Still needed: create the repo, add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as GitHub Actions secrets, and set up an Access application for the subdomain.

## Technical Notes
See design.md for the `core/` signatures, ledger row, API list and status model. The architecture consists of the boundary config, `db/schema.ts`, the route allow-list and the `core/` signatures. Changing any of these needs a DECISIONS.md entry of 5 lines or fewer, committed by the user.

## Dependencies
wrangler, hono, react, vite, shadcn/ui, drizzle-orm (D1), decimal.js (in `core/money.ts` only), vitest, dependency-cruiser, eslint. Cloudflare Workers + D1 + R2 + Access + Cron Triggers on doylet.net, with GCS optional for off-platform backup, a price provider (yfinance-compatible or paid) plus a fallback, and an FX source (for example RBA or Frankfurter).
