# Design Document: Revive etf-analysis and etf-portfolio-dashboard-v2 as a single-user, agent-built portfolio tracker that doesn't repeat the old failures

## Overview

Start a **fresh repository** rather than resurrecting either codebase. Use dashboard-v2 only as a visual reference and the user's real broker CSVs as raw material for golden fixtures (no `./data` CSVs are tracked in the old repo). The product is a single-user, hosted tracker for ASX and US holdings imported from two specific broker CSV formats, reported in AUD with the native currency shown alongside. v1 has exactly three behaviours, each delivered as its own gated milestone: **M1** holdings quantity and market value, **M2** FIFO cost base and gains, **M3** dividend income by Australian financial year. **M0** comes first and builds the guardrails before any feature work: the gate, CI fast-forward, protected fixtures, route allow-list, login and deploy. The stack is locked in M0: **one TypeScript-strict deployable** (Hono + Vite/React/shadcn), **one SQLite file** with continuous backup, an **append-only transactions ledger** whose full row shape is fixed in M1, and a **pure `core/` fold** that derives every number on request and returns a typed `known | stale | unavailable` value. Nothing is stored except the ledger and the daily price and FX data.

The council's main conclusion is that the old project's failures (architecture churn, AI-generated volume outrunning working features, docs as large as the code, 30 of 74 commits being fixes, wrong calculations, 14 widgets at partial parity) all trace to one cause: **nothing outside the agents defined "done"**. The fix is an external referee the agents cannot weaken. That referee is hand-reconciled golden fixtures from the user's real broker statements, protected append-only, plus a `make check` gate (under 60s) that runs in CI on `agent/*` branches. **Only CI can fast-forward `main`.** Weakening any expectation requires a commit signed with the user's key. A milestone is done only when three things hold: the golden test matches broker statements to 0.01 AUD, the code is deployed from `main`, and the user has used it for 7 days on real data without hand-fixing a number. WIP is one milestone at a time. Docs are capped at a five-file allow-list.

## Strategist — Scope, Sequencing and Success

- **Data model wide, behaviour narrow.** M1 captures the full ledger row but behaviour lands one milestone at a time. Columns are cheap to capture at parse time. Behaviour is where scope creep and wrong numbers come from.
- **Milestones (WIP = 1):**

| Phase | Scope | Gate (golden test) | Decision point |
|---|---|---|---|
| M0 | Stack and folder lock, `make check`, CI fast-forward from `agent/*`, protected-path and signed-commit check, login, route allow-list, deploy, empty-but-wired golden harness | CI green; URL live; harness fails until the user commits signed M1 fixtures | Last chance to change the stack |
| M1 | Two exact broker parsers, full ledger row, two-level dedupe, DRP quantity (SPLIT quantity only if the user's history has splits), price/FX fetch with cache and fallback, typed status, Import preview, Holdings with header totals | Quantity and market value per holding match the broker holdings statement on date D; re-importing adds 0 rows; stale-price fixture renders Partial | Is the price source reliable for 7 days? |
| M2 | FIFO lots, AUD cost base at trade-date FX, realised and unrealised gains, manual COST_BASE_ADJ (AMIT), provenance drawer showing lots | Cost base and realised gain per holding match the broker/tax statement | Is manual AMIT entry tolerable? |
| M3 | Income table by holding and AU FY (Jul–Jun), DRP as income plus linked buy, provenance down to source rows | FY income matches the annual tax statement | Is the spreadsheet retired? |

- **Definition of done:** (1) the golden test matches real statement figures, (2) the code is fast-forwarded to main and deployed, (3) the user runs it for 7 days on real data without hand-fixing a number.
- **Won't for v1:** v1.1 gets the mobile card view, WCAG audit, charts and TWR/MWR. v2 gets the CGT report, AMIT statement parsing and row-level correction chains. Modeling, simulation and optimisation come later, pulled one at a time, each with its own golden test. Multi-user and broker API sync are never in scope. The Modeling and Tax screens from dashboard-v2 are not ported.
- **Health metrics, checked at each milestone close:** fix-commit ratio above 25% means stop features and add golden coverage. The golden assertion count must only rise. More than 2 queue-freeze events per milestone means tasks are too big. The unhandled-row count on real imports must be 0.
- **v1 success metric:** for 4 consecutive weeks after M3, the user checks the portfolio weekly in this app instead of the spreadsheet or the broker.
- **Process budget:** a docs-to-code ratio under 1:10. No spec-kit, no constitution, no agent roster.

## Architecture (Architect + Alchemist)

**Stack (locked in M0).** TypeScript strict on Node 22 LTS. **Hono** runs as a single process serving the API and the built SPA. The UI is **Vite + React + shadcn/ui**, with only the needed primitives installed. **SQLite** via better-sqlite3 + Drizzle with forward-only migrations, on a persistent volume with Litestream (or the host equivalent) for backup. `decimal.js` is used only inside `core/money.ts`. Tests use Vitest, plus a weekly Playwright smoke run. Single-user auth is either one password hash or passkey, or the host's managed edge auth. There is no Python core, Postgres, Celery, Redis, BigQuery, queue, widget registry or storage adapter. A Python analysis worker becomes possible only when simulation is actually started, as a read-only process in its own milestone.

**Repo layout (lint-locked):** `core/` (pure: money, status, ledger, lots, income, value) · `import/` (one parser per broker version) · `server/` (HTTP, DB, market data) · `web/` · `fixtures/golden/<NN-scenario>/{input.csv, prices.json, fx.json, expected.json}` · `.guard/` (protected.txt, allowed_signers, baseline.json, limits.json) · `scripts/guard.ts`.

**Stored truth.** The only stored tables are `accounts`, `instruments` (UNIQUE(symbol, exchange)), `imports` (file sha256, parser_version, `retracted_at`, raw bytes archived), **`transactions`** (append-only), `price_daily` and `fx_daily`. Positions, lots, gains, income and totals are **never persisted**. They are recomputed on each request, which takes milliseconds at 200–2,000 rows.

**Ledger row (fixed at M1; any later column needs a signed DECISIONS.md entry).** The row holds lineage (import_id, source_row_no, raw_row), dedupe_key, account, instrument, type ∈ {BUY, SELL, DIV, DRP, SPLIT, COST_BASE_ADJ, FEE, FX, WITHHOLDING}, trade, settle and pay dates, quantity (decimal TEXT), split ratio, price (decimal TEXT), gross/fees/withholding/franking in integer minor units, ccy, and `fx_to_aud` plus `fx_source`. FX is **fixed at import**: the broker's rate where the CSV gives one, otherwise the `fx_daily` close for the trade date. It is never recomputed and never taken from today's rate.

**Handlers by milestone:** BUY/SELL/DRP affect quantity in M1. SPLIT affects quantity in M1 only if the user's real history contains a split; otherwise fixture 07 expects a loud `ImportError`. Lots, cost base and split re-basing land in M2. DIV, WITHHOLDING and DRP income land in M3. DIV and FEE rows are stored from M1 with no behaviour yet. `handlers: Record<Type, Handler | 'unimplemented'>`, where `unimplemented` throws, and a table test fails if a new enum member has neither.

**`core/` contract (frozen signatures; bodies grow by milestone):**
```ts
fold(txs): { positions; lots }                              // M1 qty, M2 lots
value(positions, prices, fx, asOf, limits): Valued<Money<'AUD'>>[]
gains(lots, sells, ...): { realised; unrealised: Valued<Money<'AUD'>> }[]   // M2
income(txs, fy): IncomeRow[]                                // M3
total(xs): { kind; sum; included; of }                      // worst-status roll-up, Unavailable excluded
```
`core/` is pure. It has no fs, fetch, DB, `Date.now` or `Math.random`, and imports nothing from `import/`, `server/` or `web/`. Both `asOf` and `limits` are passed in as arguments. The dependency-cruiser config that enforces this is protected, so **the config is the architecture**.

**Money types.** `Money` is a bigint minor-unit amount plus a currency, and adding across currencies is a type error. `Ratio` is formatted only in `web/format.ts`, which rules out the old double-`/100` bug by construction. A lint rule bans float arithmetic and numeric defaults (`?? 0`, `|| 0`, literal FX) in `core/`.

**API (complete for v1):** `POST /api/import/preview` (no write) · `POST /api/import/commit` (one transaction; 409 if there are blocking rows) · `POST /api/import/:id/retract` · `POST /api/jobs/refresh-market-data` (cron bearer token; upserts prices and FX behind a `PriceProvider` interface with one primary and one fallback). **No request path calls a market-data API.**

**Corrections.** The import is the unit of correction. Retracting an import soft-deletes it (`retracted_at`) and the fold ignores its rows. The user then re-imports the fixed CSV, and dedupe handles any overlap. A manual COST_BASE_ADJ entry is its own one-row `MANUAL` import, so it can be retracted the same way.

**Market data.** A once-daily job fetches closes. Day moves over ±25% are flagged and gaps are recorded. yfinance is acceptable only behind the interface, with stored history, so an outage shows as Stale, never as a wrong number.

**Architecture change policy.** The architecture is four things: the boundary config, `db/schema.ts`, the route allow-list and the `core/` signatures. Changing any of them requires a user-signed commit plus a DECISIONS.md entry of 5 lines or fewer.

**Before M0:** check whether the old GCP and Cloud Run resources are still billing, and rotate the Alpha Vantage key hard-coded in `config/settings.py`. Nothing is ported as infrastructure or schema. Old algorithms (FIFO, FY bucketing) may be read for reference, and code enters `core/` only by passing the new golden fixtures.

## User Experience (Advocate)

- **One job: "Can I trust my numbers?"** Screens arrive one milestone at a time. **Route allow-list (M0, protected):** `/login`, `/import`, `/` (Holdings), `/settings` (accounts and sign-out only), and `/income` from M3. Any other top-level route fails CI. There is no separate dashboard screen; summary numbers sit in the Holdings header.
- **Import (M1).** The broker is auto-detected from headers, with a manual override. Nothing is saved before Confirm. The preview shows counts by type, date range and currency, then a **needs-attention list**, expanded by default, with the raw row and a plain-language reason. That list has two tiers. *Blocking* rows (unknown type or header, over-sell, unknown instrument, missing trade-date FX, currency outside AUD/USD) disable Confirm. *Informational* rows ("12 already imported, skipped") do not. The Confirm count matches the preview exactly ("Import 51 rows"). An unknown file format shows the detected header row and saves nothing.
- **Holdings (M1 → M2).** In M1 the columns are Ticker, Market, Units, Price (native, as-of) and Market value (AUD). M2 adds Avg cost, Cost basis (AUD), unrealised gain in $ and %, and realised gain in the header. AUD comes first with the native currency as secondary text, and column headers say "(AUD)". There is no currency toggle.
- **Honest degradation.** The UI renders exactly the three engine states. A known value shows its as-of time and source. A stale value shows the last-known figure, a "stale" text marker and the date. An unavailable value shows an em dash with the reason. **A value is never shown as 0.00 or left blank.** Totals take the worst status. If any holding is unavailable, the header reads "Partial: 11 of 12 holdings", names the excluded ticker and hides total gain %. Each market gets a stale banner with a Retry button. A panel-level error leaves the rest of the page usable.
- **Provenance in stages.** Each stage shows only data the golden tests already cover. M1 shows the price source and time plus the FX rate and date in a small drawer. M2 adds lots (date, units, price, fees, trade-date FX, AUD cost, source file and row) and adjustments. M3 adds income source rows. The drawer is keyboard-operable: Esc closes it and focus returns to the cell.
- **AMIT (M2)** is entered through a small COST_BASE_ADJ form with ticker, FY, amount and note fields. It goes through the same preview-and-confirm flow as an import.
- **Accessibility from day one.** Holdings is a semantic `<table>` with `<th scope>` headers, tabular right-aligned numbers, and gains and losses marked with a +/- sign as well as colour. On small screens before v1.1, the table scrolls inside its own container with a sticky Ticker column, and the page has no horizontal scroll at 375px.
- **No placeholder UI.** Nothing unbuilt gets a nav entry, button or handler. The empty state is real copy with one action: "Import a CSV from your broker."
- **dashboard-v2 reuse:** borrow the sidebar and header layout, density, colours and type feel. Don't copy `components/ui` wholesale.

## Risk Assessment (Skeptic)

| Prior failure | Mechanism that prevents it |
|---|---|
| Wrong calculations (double /100, reconstructed cost basis, 0.655 FX fallback) | Hand-reconciled golden fixtures from real statements; `Money`/`Ratio` types; no numeric defaults; trade-date FX fixed at import; the full row captured in M1 so cost basis is never reconstructed; property invariants |
| 30 of 74 commits were fixes | Only CI moves `main`; parent tests are replayed against new code; the assertion count only rises; fix-ratio above 25% triggers a stop-features rule |
| Agents weakening tests to go green | Fixtures, invariants, limits and gate config are append-only; edits, loosening, `.skip`/`.only` or lowered thresholds need a commit signed with the user's key (`git verify-commit` against a protected `allowed_signers`); trailers alone are not trusted; the guard is itself tested |
| Architecture churn (about 5 rewrites in 6 days) | Stack locked in M0; protected boundary config, schema and route list; no new top-level directories; dependency allow-list |
| Scope creep to 14 widgets | WIP of 1 milestone; route allow-list test; no placeholder UI; dashboard-v2 is a reference, not a backlog |
| Silent data loss or double counting | Strict per-broker-version header schemas; explicit DD/MM parsing; two-level dedupe; all-or-nothing import transactions; blocking rows disable commit; over-sell fails |
| Provider outage shows wrong numbers | Stored history plus typed Stale/Unavailable; staleness limits in protected `.guard/limits.json` (price: 5 trading days; FX: ±3 business days); ±25% move flag |
| Data loss and secrets | Raw CSV bytes archived so the ledger can be rebuilt; continuous DB backup plus one restore drill before v1 is done; old API key rotated; agents get no production DB or deploy credentials |
| Parallel agent sessions conflicting | A lock file gives one agent at a time ownership of `core/` and the schema; CI rebases then gates and refuses to fast-forward a commit that isn't an ancestor ("rebase needed") |

**Required degraded-path fixtures:** a missing price, a price stale by 6 days, a missing FX date over a weekend, a US trade near midnight AEST, an overlapping re-import, a DRP, and a split (which must fail loudly until its handler exists).

**Property invariants:** the sum of lot quantities equals the position. Lots never go negative, so an over-sell fails the import. The AUD cost of remaining lots plus the AUD cost of disposed lots equals the total AUD cost of acquisitions, including fees and DRP. Re-importing is idempotent. Each total's sum equals the sum of its Known and Stale parts, and its status equals the worst part's status.

**Red main:** a red `main` freezes all fast-forwards and deploys and sends the user a push notification. The next agent task is the fix. There is **no auto-revert**, because reverting a commit that is no longer HEAD can drop good work from parallel sessions.

## Quality Strategy (Craftsman)

- **One gate, one command:** `make check` runs lint, types, tests, the money lint, `guard.ts`, the diff cap, protected paths and the md allow-list. It must finish **in under 60s** and runs in CI on every `agent/*` push. If the gate gets slower, a test moves to the weekly job; the budget does not grow. The pre-push hook is a local convenience only, since `--no-verify` exists.
- **CI (one protected workflow):** on push to `agent/*`, run the gate. If it is green and `origin/main` is an ancestor, fast-forward `main` and deploy. Otherwise mark the branch "rebase needed". There are no PRs and no human review step, which matches the user's merge-to-main workflow.
- **`scripts/guard.ts`:** it diffs against the merge base. Edits or deletions on protected paths, added `.skip`/`.only`/`.todo`, or lowered numbers in limits or coverage config all require a commit signed by an allowed signer. Any commit touching `core/**` replays the base's `core/` tests and fixtures against the new source and fails if the assertion count drops below `baseline.json`. CI updates the baseline on fast-forward. **Calc code and its new test may land in the same commit**, because test-first work needs that.
- **Diff size:** the CI summary warns above 400 changed lines (excluding lockfiles and fixtures). The gate fails above 1,000.
- **Golden batches:** M1 covers 01 (holdings), 05 (DRP quantity), 07 (split: loud failure, or quantity if the user's history has splits), re-import dedupe and degraded paths. M2 covers 02, 03, 06 and 08 (lots, cost base, gains, AMIT). M3 covers 04 plus DRP income. `expected.json` files are written and checked by the user against broker statements, then committed signed. **Agents cannot start M1 until the user commits the M1 golden table.**
- **Required tests:** `status.test.ts` (roll-up, exclusion, Partial count, limits read from config) · `ledger.test.ts` (every enum value has a handler or throws; dedupe) · `render-money.test.tsx` (Unavailable never renders as `0.00`, `$0` or `-`) · `routes.test.ts` (route list equals the allow-list) · `guard.test.ts` (an unsigned golden edit, a weakened assertion and a `.skip` are each caught).
- **Slower checks, run weekly:** Stryker mutation testing on `core/` starts at M2 and also runs before each milestone closes. It is informative and doesn't block, but a surviving mutant in a golden-covered function is logged as a bug. A Playwright smoke run happens weekly. A coverage threshold applies to `core/` only and is the least important of these measures.
- **Docs budget, enforced by a test:** the markdown allow-list is `README.md` (with the data-flow diagram), `CLAUDE.md`/AGENTS rules (no more than 150 lines), `DECISIONS.md` (entries of 5 lines or fewer), `MILESTONES.md` (checklists) and `fixtures/**/NOTES.md`. Any other `*.md` fails the gate. There is no `specs/`, no constitution and no persona files.
- **User-only inputs (blocking M1 done):** 2–3 real, redacted CSVs per broker plus broker-reported holdings, cost base and dividend totals. Fixtures stay in a private repo.
- **The user's SSH signing key** goes in `allowed_signers` in M0.

## Tension Resolutions

| Tension | Agents | Resolution | Reasoning |
|---|---|---|---|
| Thin M1 data model vs full ledger row up front | Strategist vs Alchemist | Capture the full ledger row in M1 and freeze it; gate behaviour by milestone | The fields come from the same CSV row M1 already parses. Omitting them repeats the old `Order` table gap and forces a migration plus a re-parse, which is the churn being avoided. Wrong numbers come from behaviour, so behaviour stays gated. |
| Where guardrails are enforced: local hooks and trailers vs CI | Craftsman vs Skeptic | Agents push to `agent/*`; only CI fast-forwards `main`; protected changes need a commit signed with the user's key | An agent can run `--no-verify` or type an approval trailer itself, but it can't forge the user's signature. This keeps the no-PR, sync-to-main workflow. |
| Ban calc and test changes in one commit vs allow test-first | Skeptic vs Craftsman | Allow them together; gate the weakening of existing assertions instead (append-only, parent-test replay, assertion count only rises) | The threat is weaker expectations, not new ones. A ban would push agents toward a red main or untested code. |
| Fail loudly vs degrade gracefully | Skeptic vs Advocate | `core/` and imports fail loudly with typed `known/stale/unavailable` and no defaults; the UI renders those states honestly, with Partial totals and no 0.00 | A UI that crashes on one missing price is unusable. A UI that silently estimates repeats the 0.655 FX bug. Typed status meets both needs. |
| An "Estimated FX" status | Advocate vs Skeptic, Alchemist | Dropped. A missing trade-date FX blocks the row; a missing current FX makes the value Unavailable; tolerance lives in protected limits | An estimated FX rate is exactly the bug class being removed. |
| All three screens in v1 at once vs one at a time | Advocate vs Strategist | One at a time: Import and Holdings in M1, gains in M2, Income in M3; mobile cards, charts and WCAG audit in v1.1 | Building screens in parallel is how the 14-widget sprawl started. |
| Python core plus TS UI vs one language | Architect, Craftsman, Strategist | TypeScript strict only, Hono + Vite + SQLite; a Python worker only for future simulation, read-only | One toolchain means one gate under 60s and fewer surfaces for agents to churn. |
| SQLite vs Postgres | Architect, Alchemist | SQLite with continuous backup and a restore drill | One user and a few thousand rows don't justify a network database. Drizzle keeps the schema portable. |
| Correction model: `superseded_by` chains vs void rows vs hard delete vs soft retract | Alchemist, Architect, Strategist | The import is the unit of correction: soft retract (`retracted_at`) and re-import; raw bytes kept; chains deferred to v2 | This is the simplest model that keeps the "rebuild from source" property and leaves an audit trail. Ledger rows are never UPDATEd. |
| Unhandled rows: store-and-flag vs block the commit | Alchemist vs Architect, Skeptic | Two tiers. Blocking rows (unknown type or header, over-sell, missing FX, bad currency) return 409 on commit. Known types with no behaviour yet are stored inert. Duplicates are informational. | Anything that could silently change quantity or value must not commit. Stored-but-inert rows let M1 capture DIV data without computing income yet. |
| SPLIT quantity in M1 vs deferred | Alchemist, Architect, Strategist, Craftsman | Fixture 07 exists from M1. If the user's real history has a split, its quantity handler is in M1; otherwise it fails loudly until it is needed. Lot re-basing is in M2. | The M1 holdings golden test must reconcile to the broker. A real split ignored would make it check a false number, and an absent split costs nothing to defer. |
| Hard vs soft diff cap (400 hard, soft, 1,000 hard) | Skeptic, Strategist, Craftsman | Warn above 400 changed lines; fail above 1,000 (excluding lockfiles and fixtures) | The protected-assertion rules do the real safety work. A hard cap at 400 would fragment legitimate parser or schema commits. |
| Auto-revert a red main | Craftsman (R1) vs Skeptic | No auto-revert. A red main freezes fast-forwards and deploys, the user is notified, and the next task is the fix. | With CI as the only writer, a red main means the gate or environment is at fault. Reverting across parallel sessions drops good work. |
| Mutation testing as a gate vs a scheduled job | Craftsman, Skeptic, Strategist | Weekly and before each milestone closes, from M2 onward, on `core/` only; doesn't block | It is too slow for the 60s gate, and a slow gate invites bypass. |
| Docs: two files vs four vs "decisions plus config" | Craftsman, Strategist, Skeptic | Test-enforced allow-list: README, CLAUDE/AGENTS (no more than 150 lines), DECISIONS (5-line entries), MILESTONES, fixture NOTES | It allows the minimal decision and checklist records the Strategist needs while structurally preventing the old docs-equal-to-code bloat. |
| Fix-ratio threshold of 25% per milestone vs 30% over the last 20 commits | Strategist vs Skeptic | 25% per milestone, checked at milestone close, as a convention rather than a gate | The stricter number suits a project whose last history was 40% fixes. Checking it per milestone fits the WIP-of-1 rhythm. |
| Price sanity band of ±50% vs ±25% | Alchemist vs Skeptic | Flag (don't reject) daily moves over ±25% | ETFs rarely move 25% in a day, so a tighter flag catches bad ticks and split artefacts earlier at no cost. |
| Provenance in M1 inline vs a drawer | Strategist vs Advocate, Architect | A minimal M1 drawer with price/FX source and as-of only; lots in M2; income rows in M3 | The lineage columns exist from M1, so each stage is only a read path. It shows only golden-covered data. |
| Route list: include `/settings`? | Advocate vs Architect | Include `/settings`, limited to accounts and sign-out | Two broker accounts need configuring. Anything beyond that would be a protected route change. |

## Decision Log

| Decision | Options Considered | Chosen | Reasoning |
|---|---|---|---|
| Revive vs rewrite | Resurrect etf-analysis; extend dashboard-v2; fresh repo | Fresh repo; dashboard-v2 as visual reference only; old CSVs as fixture material | Both old codebases embed the failure patterns (storage adapters, Celery, BigQuery, a currency converter using the latest rate, 14 partial widgets). |
| Stack | Python core + TS UI; Next.js full-stack; TS strict + Hono + Vite/React | TS strict, Hono single process, Vite + React + shadcn | One toolchain and one gate. It avoids RSC and server-action churn, and dashboard-v2 is already React + shadcn. |
| Datastore | SQLite; Neon/Postgres; BigQuery | SQLite via better-sqlite3 + Drizzle, with Litestream backup | It fits single-user scale and is transactional and trivially backed up. |
| Stored truth | Store holdings and snapshots; ledger plus derived on read | Append-only ledger plus price/FX only; everything else derived by a pure fold | Old bugs came from stored or inferred numbers that couldn't be traced back to a source. |
| Ledger shape timing | Grow per milestone; full row at M1 | Full row at M1; later columns need a signed DECISIONS entry | Avoids a re-parse migration. |
| Money representation | Floats; Decimal; integer minor units | Integer minor units plus currency (bigint); decimal strings for quantity, price and FX; `Ratio` formatted at the edge | Rules out float drift, cross-currency addition and the double `/100` bug by construction. |
| FX policy | Latest rate; estimated nearest day; trade-date fixed at import | Broker rate, else the trade-date close, fixed at import with `fx_source`; ±3 business-day tolerance; otherwise a blocking error | Correct AUD cost base, with no silent defaults. |
| Value status model | Numbers plus banner; known/estimated/stale/unavailable; known/stale/unavailable | `Valued<T>` = known / stale / unavailable; worst-status roll-up; Partial (N of M) with gain % hidden | Degradation becomes a property of the data, which can be tested. |
| Staleness limits | Hard-coded in UI; configurable; protected config | Protected `.guard/limits.json`: price 5 trading days, FX ±3 business days | Agents can't loosen them without the user's signature. |
| Import flow | Direct import; preview + confirm | Preview (no write) → confirm (one transaction); two-tier needs-attention; file- and row-level dedupe | Makes the 7-day broker-match check judgeable and re-imports safe. |
| Parsers | Generic CSV mapper; exact per-broker-version parsers | Exact parsers for the user's two brokers, versioned, with a golden fixture each | Generic parsing was old scope creep, and strict headers fail loudly. |
| Corrections | `superseded_by` chains; void rows; hard delete; soft retract | Soft-retract the whole import, then re-import | Simplest correction model that stays auditable. |
| AMIT handling | Parse AMMA statements; manual entry | Manual COST_BASE_ADJ as a one-row MANUAL import (M2) | A second ingestion pipeline isn't worth a few rows a year. |
| SPLIT | M1 handler; deferred; fail loudly | Fixture from M1; a quantity handler only if the user's history needs it; otherwise fail loudly | Correct without speculative work. |
| Market data | Fetch at render; daily job; queue workers | Daily authenticated cron endpoint upserting `price_daily`/`fx_daily`; `PriceProvider` with primary plus fallback; ±25% flag | No request path depends on a provider, and an outage shows as Stale. |
| Merge model | PRs with review; agents merge to main; CI fast-forward from `agent/*` | CI fast-forward only when green and an ancestor; otherwise "rebase needed" | Keeps the no-PR workflow and removes agents' ability to break main. |
| Protected-change override | Commit trailer; PR approval; signed commit | Commit signed with the user's SSH key, checked against protected `allowed_signers` | An agent can't forge it. |
| Test-weakening defence | Coverage %; same-commit ban; append-only plus replay plus ratchet | Append-only fixtures and invariants; parent-test replay; assertion-count ratchet; tested guard | Targets the actual threat of agents weakening tests to go green. |
| Red-main response | Auto-revert; freeze | Freeze fast-forwards and deploys, push-notify, fix next | Safe with parallel sessions. |
| Gate budget | Unbounded; 60s | `make check` under 60s; slow checks moved to the weekly job | A slow gate invites bypass. |
| Diff size | None; hard 400; soft 400 / hard 1,000 | Warn at 400, fail at 1,000 | Balances blast radius against legitimate commits. |
| Scope control | Backlog from dashboard-v2; milestone WIP = 1 plus route allow-list | WIP = 1; protected route allow-list (`/login`, `/import`, `/`, `/settings`, `/income` from M3); no placeholder UI | Makes "agent added a screen" a red build instead of a review catch. |
| Definition of done | Renders; tests pass; golden match plus deploy plus 7 days of real use | Golden match to 0.01 AUD against broker statements, deployed, and 7 days without hand-fixes | External truth replaces agent self-assessment. |
| Docs | Spec-kit/constitution; minimal allow-list | Five-file md allow-list enforced by a test; docs-to-code under 1:10 | Directly counters docs being as large as the code. |
| Concurrency | Free-for-all; lock on `core/` and schema | Lock file gives one agent ownership of `core/` and the schema; CI rebase-then-gate | Catches semantic conflicts that textual merges miss. |
| Accessibility and mobile | Full WCAG and cards in v1; semantic baseline now, audit later | Semantic table, keyboard drawer and ± signs from day one; a 375px floor; cards and audit in v1.1 | Cheap now and expensive to retrofit, without scope bloat. |
| Data safety | Backup only; backup plus restore drill | Raw CSV archive, continuous backup, one restore drill before v1; rotate the old Alpha Vantage key; check old GCP billing | The ledger can be rebuilt and old secrets are retired. |
| v1 success metric | Feature count; parity %; real usage | 4 consecutive weeks of weekly use after M3 instead of the spreadsheet or broker | Measures trust, which is the product's only value. |
