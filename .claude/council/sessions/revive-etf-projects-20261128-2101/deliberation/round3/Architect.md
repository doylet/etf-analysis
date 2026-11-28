## Architect Final Position — Reviving the ETF tracker without repeating the failure

**Revised recommendation:** Build one TypeScript (strict) deployable with a single Node process and a single SQLite file, and lock it in M0. Its only stored truth is an append-only ledger whose full row shape is fixed in M1. Every number on screen (positions, lots, gains, income, totals) is derived on request by a pure `core/` fold that takes `asOf` as an argument, and every price- or FX-dependent result is a typed `Valued<T>`. The council's guardrails (CI fast-forward from `agent/*`, protected append-only fixtures, signed-commit override, route allow-list) are what keep this architecture fixed. In return, the architecture is small enough that agents have nothing to "improve".

My Round 1 position still holds. What changed is that the data model now has milestone gates and the status types are made exact. Those changes came from the Alchemist, Strategist, Skeptic and Advocate.

---

### Concessions made (and why)

1. **Stack decided as TS-only, with no Python core.** The user asked the council to decide, and every Round 2 position either preferred one language or accepted it (Craftsman: one toolchain, one gate). I am closing the question rather than leaving a "Python later" door open in v1. A Python analysis worker becomes possible only when simulation or optimisation is actually started. It would then be a separate process that **reads** the same DB, never writes ledger rows, and arrives as its own milestone with its own golden test.
2. **Adopting Craftsman's folder names** (`core/ import/ server/ web/`) instead of my `core/adapters/app`. The names mean the same thing, and one shared vocabulary across the council's outputs matters more than mine. `import/` is the broker adapter layer. `server/` holds DB and market-data IO.
3. **Corrections model simplified: the import is the unit of correction.** In Round 1 I proposed `void`/`adjustment` rows with `voids_id`. The Strategist deferred `superseded_by`, and I agree that correction chains are v2. For one user the simpler contract is that an import can be **retracted as a whole**. That soft-deletes its rows (`imports.retracted_at`, and the fold ignores those rows). A corrected CSV is then re-imported, and dedupe handles any overlap. Ledger rows are still never UPDATEd in place. The only exception is a manual `COST_BASE_ADJ` row, which is its own one-row "manual" import, so it can be retracted the same way.
4. **Status type taken from the Skeptic, Advocate and Craftsman merge:** `known | stale | unavailable`, with no `estimated`. I had proposed a UI "prices as of" banner. The typed status is stricter and better, because degradation becomes a property of the data and not of the page.
5. **Postgres option dropped for v1.** In Round 1 I left "SQLite or Neon Postgres" open for the Operator. One user, a few thousand rows and a fold that runs in milliseconds do not justify a network database. SQLite on a persistent volume with continuous backup (Litestream, or the host's equivalent) is the choice. The schema stays portable through Drizzle, but portability is not a v1 goal.
6. **Provenance is staged as the Strategist and Advocate proposed** (price/FX source in M1, lots in M2, income source rows in M3). Architecturally this is free, because lineage columns exist from M1, so each stage is only a new read path over data that is already stored.

---

### Non-negotiables

1. **The ledger is the only stored truth. Derived values are never persisted in v1.** Positions, lots, gains, income and totals are computed on each request from `transactions` + `price_daily` + `fx_daily`. No `holdings` table, no `snapshots` table, no cached totals. The old project's bugs came from stored or inferred numbers that could not be traced back to a source row. If performance ever needs a cache, it must be droppable, rebuildable and tested as equal to the fold. That case cannot arise at this data volume.
2. **The full ledger row is fixed in M1, and there are no new columns after M1 without a user-signed DECISIONS.md entry.** The schema file sits on the protected list (`.guard/protected.txt`). Adding a column needs a forward-only migration in the same commit, and a migration test runs in `make check`.
3. **`core/` is pure, and the boundary is enforced mechanically.** It has no `fs`, `fetch`, DB, `Date.now` or `Math.random`, and it imports nothing from `import/`, `server/` or `web/`. `asOf` and the market data are function arguments. The dependency-cruiser (or `no-restricted-imports`) config is protected. That config file *is* the architecture, and agents cannot edit it.
4. **Money is never a JS float.** `Money` is integer minor units plus a currency, and it cannot be added across currencies (this is a type error). Quantities and FX rates are decimal strings parsed into a decimal type. They are stored as TEXT, never REAL. Percentages are `Ratio` and are formatted once, at the edge in `web/format.ts`. This rules out the old double `/100` bug by construction.
5. **One deployable, one process, one datastore, no queue.** Market data is refreshed by one scheduled, authenticated endpoint (host cron or a GitHub Actions schedule) that upserts `price_daily`/`fx_daily`. No request path ever calls a price or FX API. There is no Celery, no Redis, no BigQuery and no widget endpoints.
6. **Minimal API surface.** There are three write endpoints, listed below. Everything else is page reads over `core`. A new endpoint is a route allow-list change, which is protected, so it is visible and deliberate.

---

### Implementation notes

#### Stack (locked in M0)

| Concern | Choice | Why |
|---|---|---|
| Language | TypeScript strict, Node 22 LTS | one typechecker, one test runner, one gate |
| Server | Hono (single process, serves API + built SPA) | tiny, stable API surface; avoids RSC/server-action churn that the old Next.js 16 front end invited |
| UI | Vite + React + shadcn/ui (+ Recharts only in v1.1) | dashboard-v2 is already React + shadcn, so it can be used as a visual reference directly |
| DB | SQLite via better-sqlite3 + Drizzle (schema + forward-only migrations) | one file, transactional, trivially backed up |
| Decimal | `decimal.js` (or big.js) inside `core/money.ts` only | single choke point for arithmetic |
| Tests | Vitest (+ Playwright smoke weekly) | Craftsman's gate under 60s |
| Auth | single-user session (one password hash in env, or passkey); or the host's edge auth | Guardian/Operator detail; no users table |

(If the Operator strongly prefers Next.js for hosting reasons, I accept it only with server actions banned and `core` unchanged. My recommendation is Hono + Vite.)

#### Final v1 schema (fixed at M1)

```sql
accounts(
  id TEXT PK, name TEXT, broker TEXT CHECK (broker IN ('AU_BROKER','US_BROKER')),
  base_ccy TEXT CHECK (base_ccy IN ('AUD','USD')))

instruments(
  id TEXT PK, symbol TEXT, exchange TEXT, ccy TEXT, name TEXT,
  UNIQUE(symbol, exchange))                 -- identity is (symbol, exchange), never 'VEU.AX'

imports(
  id TEXT PK, account_id TEXT FK, kind TEXT CHECK (kind IN ('CSV','MANUAL')),
  filename TEXT, file_sha256 TEXT, parser_version TEXT,
  imported_at TEXT, retracted_at TEXT NULL,
  UNIQUE(account_id, file_sha256))          -- same file twice = no-op

transactions(                               -- APPEND-ONLY; no UPDATE except via import retraction
  id TEXT PK, import_id TEXT FK NOT NULL, source_row_no INTEGER, raw_row TEXT,  -- lineage
  dedupe_key TEXT NOT NULL,                 -- hash of normalised (account, date, type, symbol, qty, price, amount, broker ref)
  account_id TEXT FK, instrument_id TEXT FK NULL,
  type TEXT CHECK (type IN ('BUY','SELL','DIV','DRP','SPLIT','COST_BASE_ADJ','FEE','FX')),
  trade_date TEXT, settle_date TEXT NULL, pay_date TEXT NULL,
  quantity TEXT NULL,                       -- decimal string; SPLIT uses ratio_num/ratio_den instead
  ratio_num INTEGER NULL, ratio_den INTEGER NULL,
  price TEXT NULL,                          -- native, decimal string
  gross_minor INTEGER NULL, fees_minor INTEGER NULL,
  withholding_minor INTEGER NULL, franking_minor INTEGER NULL,
  ccy TEXT NOT NULL,
  fx_to_aud TEXT NULL, fx_source TEXT NULL, -- fixed at import: broker rate, else fx_daily(trade_date)
  notes TEXT NULL,
  UNIQUE(account_id, dedupe_key))

price_daily(instrument_id TEXT, date TEXT, close TEXT, source TEXT, fetched_at TEXT, PK(instrument_id, date))
fx_daily(pair TEXT, date TEXT, rate TEXT, source TEXT, fetched_at TEXT, PK(pair, date))
```

Rules attached to the schema:
- **Fail loud at import.** A USD row with no broker FX and no `fx_daily` within ±3 business days raises `ImportError` and goes on the needs-attention list. It is never committed with a null FX. A type whose handler is `'unimplemented'` raises the same way. The commit is all-or-nothing per import, in one DB transaction.
- **Dedupe works at two levels.** The file level uses `file_sha256` and the row level uses `dedupe_key`, so overlapping CSV date ranges work. The M1 golden test asserts that a second import adds 0 rows.
- **M1 handlers**: BUY/SELL/DRP quantity, SPLIT quantity (Alchemist's call that a split's quantity belongs in M1. If SPLIT slips, fixture 07 expects `ImportError`), and DIV/COST_BASE_ADJ/FEE/FX stored but with no behaviour until their milestone. **M2**: lot allocation including split lot re-basing, cost base and gains. **M3**: income.

#### `core/` contract (frozen signatures; bodies grow per milestone)

```ts
fold(txs: LedgerRow[]): { positions: Position[]; lots: Lot[] }                 // M1 qty, M2 lots
value(p: Position[], prices: PriceTable, fx: FxTable, asOf: IsoDate, limits: Limits): Valued<Money<'AUD'>>[]
gains(lots: Lot[], sells: LedgerRow[], ...): { realised: Money<'AUD'>; unrealised: Valued<Money<'AUD'>> }[]  // M2
income(txs: LedgerRow[], fy: AuFinancialYear): IncomeRow[]                        // M3
total<T>(xs: Valued<Money<'AUD'>>[]): { kind: Valued['kind']; sum: Money<'AUD'>; included: number; of: number }
```
`total` applies the worst-status roll-up and leaves out Unavailable values. `web/` renders `Partial (included of of)` and hides gain % when `included < of`. `Limits` is loaded from protected `.guard/limits.json` (5 trading days for a price, ±3 business days for FX) by `server/`, never read inside `core/`.

#### API surface (complete for v1)

| Method | Path | Contract |
|---|---|---|
| POST | `/api/import/preview` | multipart CSV + account_id. Returns `{drafts, duplicates, needsAttention[]}`. **No write.** |
| POST | `/api/import/commit` | preview token. Writes in one transaction. 409 if `needsAttention` is non-empty |
| POST | `/api/import/:id/retract` | sets `retracted_at`. The fold excludes the rows |
| POST | `/api/jobs/refresh-market-data` | cron bearer token. Upserts `price_daily`/`fx_daily`. One primary price source plus one fallback, each behind a `PriceProvider` interface in `server/market/` |

Pages: `/import`, `/holdings` (header totals, plus the drill-down in M2), `/income` (M3), `/login`. This exact list is the M0 route allow-list test.

#### Data-flow (the only path a number can take)

```
broker CSV --import/<broker>.ts--> LedgerRow drafts --preview--> commit --> transactions (append-only)
                                                                               |
price/FX provider --cron--> price_daily / fx_daily ----------------------------+
                                                                               v
                                    server/ loads rows + limits + asOf --> core/ fold/value/gains/income
                                                                               v
                                                     Valued<Money> --> web/format.ts --> table
```

#### Porting from the old repo
Nothing from the old repo is ported as infrastructure or schema. Algorithms such as FIFO and FY bucketing may be consulted, but only as reading material. Code enters `core/` only by passing the new golden fixtures. Before M0, check whether the old GCP project and Cloud Run service are still billing, and rotate the Alpha Vantage key hard-coded in `config/settings.py`.

#### Architecture change policy
The architecture consists of the protected boundary config, `db/schema.ts`, the route allow-list and the four `core/` signatures above. A change to any of them needs a user-signed commit plus a DECISIONS.md entry of 5 lines or fewer. There is no separate ARCHITECTURE.md. The README carries the diagram above and nothing more.
