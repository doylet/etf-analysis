## Architect Position — Reviving the ETF tracker without repeating the failure

**Core recommendation:** Build one TypeScript deployable whose heart is a pure, append-only transaction ledger: broker CSV rows become immutable `transactions` with native-currency amounts and trade-date FX, and holdings, lots, gains and income are always *derived* by one pure function that is tested against real broker statements. Lock three module boundaries on day one (`core` pure / `adapters` IO / `app` UI), enforce them mechanically, and add no queue, no second language, and no second datastore in v1.

**Key argument:**
The old project's wrong numbers were a data-model failure before they were a testing failure. In `src/models/database.py` the `Order` entity has no price, no fees, no currency and no FX rate. So `src/services/portfolio_service.py` (lines 88-107) *reconstructs* cost basis from the day's `close_price` multiplied by the *current* `usd_to_aud` rate. It silently drops any buy with no price row, ignores brokerage, and computes average cost over all buys regardless of sells. Dividends were per-share figures from Yahoo multiplied by shares held, not the cash the broker actually paid. No amount of SOLID layering, widget adapters or spec-kit could fix numbers whose source facts were never stored. The architecture churn (Streamlit, then FastAPI+Celery+BigQuery, then adapters, then SOLID) happened at the presentation and infrastructure layers because the domain core never stabilised. The fix is to get the shape of the data right: record what the broker says happened (quantity, price, fees, currency, settlement FX), never infer it, and make every displayed number a deterministic fold over that ledger. A pure `core` with no IO, no clock and no network is also the best guardrail for autonomous agents. It is the one place where a golden-file test ("these 3 years of my CommSec + IBKR CSVs produce exactly this holdings statement") gives a binary pass/fail that an agent cannot argue with. On stack: v1 is lot arithmetic, not dataframes, so pandas buys nothing. dashboard-v2 is already React + shadcn + Recharts, and one language gives agents one typechecker, one test runner and no cross-language API contract to drift. That contract is the boundary the old repo tried to police with regex pre-commit hooks. Python can come back later as an isolated analysis worker reading the same DB, only when simulation/optimisation is actually started.

**Risks if ignored:**
- **Structural/data:** If transactions stay lossy (no fees, no trade FX, no source row link) or derived values get stored as mutable truth, cost basis and gains will be wrong again. They also become unauditable, because there is no path from a number on screen back to the CSV row that produced it.
- **Performance/integration:** Calling a price API (yfinance is unofficial) in the request path, or adding Celery/Redis/BigQuery-style infrastructure for a single user, recreates the old fragility. Market data must be cached in the DB and refreshed by one scheduled job. The UI shows "prices as of <date>" and degrades instead of breaking.
- **Migration/churn:** Without a mechanically enforced module boundary and a frozen core interface, agents will "improve" the architecture every session. Per-broker CSV quirks will leak into calc code, and every new broker format becomes a core change instead of a new adapter file.

**Dependencies on other domains:**
- **Alchemist:** exact CSV column mappings for the AU broker and US broker, plus the dedupe key (hash of normalised source row). I also need a decision on the FX source when the broker omits settlement FX (RBA daily rate is my default).
- **Craftsman:** golden-dataset harness (real anonymised CSVs, then a hand-verified expected JSON) and property tests (quantity conservation; value = cost + unrealised; realised + unrealised + income reconcile). These must block merge to main.
- **Strategist:** a hard v1 boundary. Transaction types beyond trade/dividend/DRP/split/fee are out until a real CSV contains them. AMIT cost-base adjustments get a typed slot in the schema but manual entry only in v1.
- **Operator:** host choice. SQLite on a persistent volume with Litestream/backup (Fly/Railway), or managed Postgres (Neon) if Cloud Run is preferred. The schema works on both. Also needs one scheduled price/FX refresh.
- **Guardian:** single-user auth at the edge or a single password/passkey session; no multi-tenant model.
- **Advocate:** which dashboard-v2 screens map to v1 (Dashboard, Holdings, Income only; Modeling and Tax stay parked).

---

## Appendix A — Target architecture (C4 container + component)

```
+---------------------- single deployable (Next.js or Vite+Hono, TS strict) ----------------------+
|                                                                                                  |
|  app/  (UI routes, server actions)          -- may import --> core, adapters                     |
|     Dashboard | Holdings | Income | Import                                                       |
|                                                                                                  |
|  adapters/  (all IO lives here)             -- may import --> core (types only)                   |
|     brokers/au-broker.ts  brokers/us-broker.ts   (CSV -> RawRow -> TransactionDraft)              |
|     market/prices.ts (one provider behind interface, writes price_daily)                          |
|     market/fx.ts     (RBA/ECB/provider -> fx_daily)                                               |
|     db/  (schema, migrations, queries)                                                            |
|                                                                                                  |
|  core/  (PURE: no fs, no fetch, no Date.now, no db)  -- imports nothing from app/adapters         |
|     ledger.ts   fold(transactions) -> Positions + Lots                                            |
|     gains.ts    realised (FIFO parcels) / unrealised, AUD + native, price vs FX split             |
|     income.ts   dividends by period, franking/withholding as recorded                             |
|     money.ts    Decimal/integer-minor-unit arithmetic; no JS float for money                      |
+--------------------------------------------------------------------------------------------------+
            |                                   |
            v                                   v
     SQLite (volume + backup) or Postgres   Price/FX provider (cached, scheduled, never in request path)
```

Enforcement: `dependency-cruiser` (or ESLint `no-restricted-imports`) rules in CI. Example rules: core cannot import adapters/app/node:fs/fetch; adapters cannot import app. This replaces the old regex `.githooks/pre-commit-architecture`.

Architecture change policy: the boundary rules file is the architecture. Agents may not edit it. Changing it needs a human-written one-paragraph note in `ARCHITECTURE.md` (one page max, total).

## Appendix B — Minimal data model (v1)

| Entity | Key fields | Notes / relationships |
|---|---|---|
| `accounts` | id, name, broker, base_ccy | 2 rows in practice (AU broker, US broker) |
| `instruments` | id, symbol, exchange (ASX/NYSE/...), ccy, name | unique (symbol, exchange); fixes old `VEU.AX` suffix-as-identity |
| `imports` | id, account_id, filename, sha256, imported_at, row_count | the whole file is idempotent by sha256 |
| `transactions` | id, account_id, instrument_id?, import_id?, source_row_hash UNIQUE, type, trade_date, settle_date, quantity (decimal), price (decimal, native), gross (minor units), fees (minor), ccy, fx_to_aud (decimal, nullable), fx_source, aud_amount (minor), notes | APPEND-ONLY. Corrections are new rows of type `adjustment` or `void` that reference `voids_id`. type ∈ {buy, sell, dividend, drp, split, fee, cost_base_adj, fx}. |
| `price_daily` | instrument_id, date, close, source | PK (instrument_id, date). Cache only. |
| `fx_daily` | pair, date, rate, source | PK (pair, date) |

Derived, never stored as truth: positions, lots/parcels, realised and unrealised gains, income totals. Compute them on request (a few thousand rows fold in milliseconds). An optional `snapshots` cache can be added later; it must be droppable and rebuildable.

FX rules (explicit, tested):
1. Cost base in AUD = native cost (incl. fees) × trade/settlement-date FX (broker's rate if given, else fx_daily on trade date).
2. Market value in AUD = qty × latest close × latest FX.
3. Unrealised gain AUD = value AUD − cost base AUD. Optionally decomposed into price effect and FX effect.
4. Dividend income AUD = cash received × payment-date FX (or broker's conversion).

Data-model errors in the old code that this schema rules out:
- `Order` without price/fees/ccy → cost inferred from close price (portfolio_service.py:88-107).
- Current FX applied to historical cost.
- Buys silently skipped when price row missing.
- Float columns for money (`Column(Float)` throughout).
- Dividends derived from Yahoo per-share × holdings rather than broker cash records.
- `symbol` denormalised into orders and used as identity across exchanges.

## Appendix C — API surface (minimise)

With server components/actions reading `core` directly there is almost no public API:
1. `POST /import` (multipart CSV, account_id) → preview: parsed drafts, duplicates, unmapped rows, no write.
2. `POST /import/:id/commit` → writes transactions in one DB transaction; rejects if any row unmapped.
3. `POST /jobs/refresh-market-data` (cron-authenticated) → upserts price_daily/fx_daily.
Everything else is page loads. There are no widget endpoints, no widget registry and no task queue.

## Appendix D — Context briefing (codebase-context skill, condensed)

**Tech stack (old):** FastAPI 0.104 / Pydantic 2.5 / pandas 2.1 / SQLAlchemy 2.0.23 / yfinance 0.2.66 (late-2023 pins), Celery+Redis, SQLite local + BigQuery prod via `storage_adapter.py`, Cloud Run/Cloud Build, Next.js App Router + shadcn frontend/v1 (frontend/v0 dead). dashboard-v2: React+shadcn+Recharts Figma Make export, no package.json.

**Directory pattern:** `src/{api,domain,repositories,services,models,widgets,utils,backups}`. The layering is nominal: `portfolio_service.py` runs raw SQL via a cursor despite `repositories/` existing.

**Architectural patterns:** two parallel widget stacks (Streamlit + API adapters) behind a default-off flag `ETF_USE_NEW_SERVICES`; widget-per-endpoint API (12 adapters).

**Data model:** Instrument, Order(buy/sell, volume, date, soft delete), PriceData(OHLCV float), Dividend(per-share), DividendCashFlow, FXRate(pair,date,rate), AppSetting(JSON blob). No migrations framework (`migrations/add_orders_table.py` one-off).

**Conventions:** snake_case Python, `*_widget.py` / `*_service.py` naming, dead code kept in-tree (`widgets_broken.py`, `data_fetcher.py.bak`, `src/backups/`).

**Infrastructure constraints:** no CI test gate (cloudbuild only builds/deploys); test suite health unverified; hardcoded Alpha Vantage key in `config/settings.py` (rotate).

**Integration points:** Yahoo (unauthenticated, unofficial), Alpha Vantage (API key), BigQuery/GCS/Secret Manager (GCP service account).

**Warnings for the new design:** nothing in the old schema is portable as-is. Port *algorithms* only after they pass the new golden tests, and port *no* infrastructure. Check if the GCP project/Cloud Run service is still billing.
