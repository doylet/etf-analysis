## Alchemist Position — Reviving the ETF portfolio tracker

**Core recommendation:** Make the data model the architecture. Build v1 around one append-only, immutable `transactions` ledger (one row = one broker-confirmed event, carrying its own price, fees, currency and trade-date FX), with every number (holdings, cost basis, gains, income) computed by one pure, deterministic function `ledger -> positions`, verified against golden files built from your real broker statements. Use a single Postgres/SQLite database with five tables and plain SQL; no warehouse, no medallion layers, no BigQuery.

**Key argument:**
The old wrong numbers were a data-model defect, not a coding slip. In the old `src/models/database.py`, `Order` has `symbol, order_type, volume, order_date` and no price, no fees, no currency, no FX. So `src/services/portfolio_service.py` (lines 82-115) had to *reconstruct* cost basis by looking up the day's `close_price` in `price_data`, converting it at the *latest* AUDUSD rate (with a hard-coded fallback of 0.655), silently skipping orders that had no price row, leaving a `price` path unconverted to AUD, and ignoring sells, fees and brokerage entirely. No test suite catches that, because the inputs needed to be right were never stored. Broker CSVs already contain the truth: trade price, quantity, brokerage, settlement currency, and for the US broker often the FX applied. The fix is to keep that truth as an immutable bronze-equivalent (the raw CSV file plus its hash), parse it into a typed `transactions` table with a natural idempotency key (`broker, broker_ref` or a hash of the row), and derive everything else. Positions are a pure function of the ledger, so re-importing is safe, backfills are trivial, and any number on screen can be traced to the CSV rows that produced it. That traceability (a "why is this number this?" drill-down from holding to lots to source rows) is also the cheapest guardrail for autonomous agents: an agent can change UI freely, but the ledger schema and the calc function are locked behind golden tests. For a single user with maybe 200-2,000 transactions and ~30 instruments, this is all small data; the entire derived state recomputes in milliseconds, so there should be no caches, no materialised tables, no Celery, no Redis. Store money as integer minor units or `NUMERIC` / `Decimal`, never float, and store every amount in its native currency together with the FX rate that applied, converting to AUD only at the edge. Cost basis method for v1: per-lot (FIFO by default, because AU CGT works on parcels and you will want it later) with average cost as a derived display; this choice must be made once, in the schema, not in a widget.

**Risks if ignored:**
- Data integrity: without price/fees/currency/trade-FX on each transaction, cost basis must be guessed from market prices and today's FX, reproducing exactly the old bug class (wrong AUD cost base for USD holdings, gains that drift as AUDUSD moves, missing brokerage).
- Pipeline reliability: non-idempotent CSV import (blind inserts, no dedupe key, no raw-file retention) means overlapping exports double-count holdings and dividends, and a parser bug cannot be fixed by reprocessing because the source was not kept.
- Scope/cost: reaching for the old stack (BigQuery + SQLite + Postgres switchable via adapter, Celery/Redis, per-widget caches) adds three storage paths to keep consistent for a data set that fits in a spreadsheet; this is where the old architecture churn lived.

**Dependencies on other domains:**
- Architect: agree that the calc core is a pure library module with no DB or HTTP access (input: list of transactions + prices + FX; output: positions), and pick one language for it. My lean is TypeScript-only if the UI is React, because one language means agents cannot duplicate calc logic across a boundary; Python only if the user wants the later analysis features (optimisation, Monte Carlo) badly enough to justify two runtimes.
- Craftsman: golden-file tests are the merge gate: 2-3 real (redacted) broker CSVs per broker, hand-reconciled expected outputs (holdings, cost base per lot, realised/unrealised gain, dividend totals by FY) checked into `fixtures/`, with any diff to those files requiring the user's explicit approval. Plus property tests: re-import is idempotent; sum of lot quantities equals position; sells never exceed holdings.
- Operator: one small managed Postgres (or SQLite on a volume) with daily backup; raw CSV files kept in object storage or a `raw_imports` table. Price/FX fetch as a once-daily job with a stored history, never fetched at render time.
- Skeptic/Strategist: hold the line that DRP, AMIT cost-base adjustments, corporate actions (splits, consolidations) are modelled as ledger event types from day one even if only BUY/SELL/DIVIDEND/DRP are implemented in v1, so adding them later is a new row type, not a schema rewrite.
- Guardian: the CSVs and DB contain real financial data; the golden fixtures must be redacted (account numbers) before they go into the repo.

---

## Appendix A — Schema Evaluation (schema-evaluation skill)

### Grain definitions

| Table | Grain (one row = ...) | Est. rows | Growth |
|---|---|---|---|
| raw_imports | one uploaded broker CSV file | 10-100 | ~1-4/month |
| transactions | one broker-confirmed economic event (trade, cash dividend, DRP allotment, split, cost-base adjustment, fee) for one instrument | 200-2,000 | ~5-30/month |
| instruments | one listed security on one exchange (VAS on ASX is not VAS anywhere else) | 10-60 | rare |
| prices_daily | one instrument close on one trading day | ~15k/yr at 60 instruments | ~60/day |
| fx_daily | one currency pair on one day (AUDUSD) | ~260/yr | 1/day |

Derived (computed in code on read, never stored in v1): lots, positions, realised gains, income summary.

### Entity relationship summary

```
raw_imports 1---* transactions *---1 instruments 1---* prices_daily
                       |
                       +-- fx_rate_used (on the row, from broker)   fx_daily (market FX, for valuation only)

calc(transactions, prices_daily, fx_daily, as_of) -> lots -> positions / gains / income
```

### Modeling approach
**Chosen:** Ledger (event-sourced fact table) + two small reference/time-series tables. Effectively a single fact with conformed dimensions; no star schema, no warehouse.
**Rationale:** The ledger is the source of truth and is append-only; every analytic view is a deterministic fold over it. At this volume, recomputing beats storing derived state and removes cache-invalidation bugs entirely.

### transactions (fact)

| Column | Type | Description | Aggregation |
|---|---|---|---|
| id | uuid/int PK | surrogate | - |
| import_id | FK raw_imports | lineage to source file | - |
| source_row | int | row number in CSV | - |
| dedupe_key | text UNIQUE | broker + broker_ref, or sha256 of normalised row | - |
| broker | text | e.g. 'au_broker', 'us_broker' | - |
| account | text | broker account (redacted in fixtures) | - |
| instrument_id | FK instruments | - | - |
| type | enum | BUY, SELL, DIVIDEND, DRP, SPLIT, COST_BASE_ADJ (AMIT), FEE, WITHHOLDING_TAX | - |
| trade_date | date | - | - |
| settle_date | date null | - | - |
| quantity | numeric(20,6) | signed by type convention, positive stored + type | SUM |
| price | numeric(20,6) | per unit, in `currency` | - |
| gross_amount | numeric(20,4) | in `currency` | SUM |
| fees | numeric(20,4) | brokerage, in `currency` | SUM |
| tax_withheld | numeric(20,4) | e.g. US 15% withholding on dividends | SUM |
| currency | char(3) | AUD/USD, native currency of the event | - |
| fx_to_aud | numeric(20,8) null | rate applied by broker or trade-date market rate; provenance in `fx_source` | - |
| fx_source | enum | BROKER, MARKET_TRADE_DATE | - |
| franking_credit | numeric(20,4) null | captured now, used later | SUM |
| superseded_by | FK null | corrections are new rows, never updates | - |
| created_at | timestamptz | - | - |

Rule: no UPDATE or DELETE on transactions. A correction is a new row plus `superseded_by` on the old one.

### instruments (dimension)

| Column | Type | Description | SCD |
|---|---|---|---|
| id | PK | surrogate | - |
| exchange | text | ASX, NYSE, NASDAQ, ARCA | 1 |
| ticker | text | broker ticker | 1 |
| price_symbol | text | data-provider symbol, e.g. VAS.AX | 1 |
| currency | char(3) | listing currency | 1 |
| name | text | - | 1 |
UNIQUE (exchange, ticker). The old `symbol String(10) UNIQUE` without exchange is a known collision risk.

### SCD

| Dimension | Attribute | Type | Rationale |
|---|---|---|---|
| instruments | name, price_symbol | 1 | single user, history of names not needed |
| instruments | ticker change (rename/merger) | handled as ledger event, not SCD | keeps history in the fact |

### Data contracts

| Source -> Target | Freshness | Quality checks (import fails loudly, no silent skip) | Breaking change policy |
|---|---|---|---|
| Broker CSV -> transactions | on upload | header matches a known parser version; required fields non-null; dedupe_key unique; currency in {AUD,USD}; quantity>0; sells <= running holding; reconciles to broker-stated holding totals if present | new broker format = new parser version + new golden fixture; old parser kept |
| Price provider -> prices_daily | daily, after close of ASX and US | no gaps > 5 trading days; no >50% daily move without flag; stale flag shown in UI | provider is swappable behind one `fetchCloses(symbols, from, to)` function |
| FX provider -> fx_daily | daily | rate within plausible band; never fall back to a constant | same |

### Query validation

| Query | Tables | Joins | Notes |
|---|---|---|---|
| Current holdings and AUD market value | transactions, instruments, prices_daily (latest), fx_daily (latest) | 3 | fold in code, ms at this size |
| Cost basis and realised/unrealised gain per holding | transactions (lots via FIFO) | 1 | AUD cost base uses fx_to_aud at trade date |
| Dividend income by month/FY, net and gross of withholding | transactions where type in (DIVIDEND, DRP) | 1 | AU FY = 1 Jul-30 Jun |
| "Why is this number this?" | positions -> lots -> transactions -> raw_imports | 2 | lineage drill-down; key correctness guardrail |

## Appendix B — FX rule (decision to lock)
- Cost base in AUD: native price + fees at the trade-date FX (broker rate if the CSV gives one, else market close on trade date). Never today's FX.
- Market value in AUD: latest close x latest FX.
- Unrealised gain in AUD therefore includes FX gain; show the split (price effect vs FX effect) as a later feature, but the data supports it from day one because native amounts are stored.

## Appendix C — What to port vs discard from the old repo
- Discard: models/database.py schema, storage_adapter (SQLite/BigQuery switch), bigquery_client, Celery tasks, widget caches, currency_converter (latest-rate default).
- Keep as reference only: the list of entity types (dividends, FX, prices) and any real CSVs in ./data as golden-fixture raw material.
