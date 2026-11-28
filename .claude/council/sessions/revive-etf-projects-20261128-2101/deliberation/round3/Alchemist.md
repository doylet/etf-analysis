## Alchemist Final Position — Reviving the ETF portfolio tracker

**Revised recommendation:** Build the fresh repo around one immutable store of raw broker CSVs and one typed `transactions` ledger whose columns are frozen at M1. Every number comes from one pure function, `calc(transactions, prices, fx, as_of)`. That function has no numeric defaults and returns typed `Known` / `Stale` / `Unavailable` values. Behaviour arrives one milestone at a time, as the Strategist sequenced it: M1 quantity and market value, M2 FIFO lots and cost base, M3 dividends and income. Any event type that has no handler yet fails the import loudly.

### What one row is (unchanged)

| Table | Grain | Volume |
|---|---|---|
| raw_imports | one uploaded CSV file (bytes + sha256 + parser_version) | 10-100 |
| transactions | one broker-confirmed event for one instrument | 200-2,000 |
| instruments | one security on one exchange, UNIQUE(exchange, ticker) | 10-60 |
| prices_daily | one instrument close on one trading day | ~15k/yr |
| fx_daily | one AUDUSD rate on one day | ~260/yr |

Lots, positions, gains and income are computed on read and never stored. At this size a full recompute takes milliseconds.

### Concessions made

1. **Behaviour is gated by milestone, as the Strategist proposed.** FIFO lots, realised and unrealised gains, the lot drill-down and AMIT logic wait for M2. Dividend income, withholding and franking totals wait for M3. I had argued for designing per-lot FIFO up front. I now accept that it is built in M2, because M1's golden test only needs quantity and market value.
2. **AMIT is entered by hand.** It is a `COST_BASE_ADJ` row the user types in from the annual AMMA statement. There is no parser for tax statements in v1, because that would be a second ingestion pipeline for a few rows a year.
3. **`superseded_by` is deferred.** I drop row-level correction chains. Corrections work at the file level instead. Because `raw_imports` keeps the original bytes, `transactions` can be rebuilt from source. To fix a bad import, void that `import_id`, which deletes its rows in one transaction, then re-import. `raw_imports` itself stays append-only. This is simpler than per-row supersession and keeps the "reproduce from source" property.
4. **The SPLIT handler is deferred.** `SPLIT` stays in the enum. An import that contains one fails loudly with "unsupported event type: SPLIT, row N". If the user's real history has no splits, M1 loses nothing.
5. **There is no Estimated status.** I accept Advocate's and Skeptic's position that FX is never estimated or defaulted. The old hard-coded 0.655 fallback is the exact bug class we are removing.
6. **No warehouse, no layers, no orchestration.** One SQLite file (or one small Postgres), plain SQL, and one daily price/FX fetch job on a cron. No Celery, Redis, BigQuery or storage adapters.

### Non-negotiables

1. **The full ledger row is captured at M1, and no columns are added after M1.** The row carries type, trade_date, quantity, price, gross_amount, fees, tax_withheld, currency, fx_to_aud plus fx_source, franking_credit, dedupe_key, and lineage (import_id plus source_row). All of these fields are in the CSV row M1 already parses, so capturing them costs nothing. Leaving them out recreates the old `Order` table, which had no price, fees or FX and forced cost basis to be reconstructed. Fixing that in M2 would mean a migration plus a re-parse. Any schema change after M1 is a protected change and needs the user's signed commit.
2. **Idempotent import is part of M1, not later.** The dedupe key is `UNIQUE(dedupe_key)`, built from broker_ref, or else a sha256 of the normalised row. Re-importing the same CSV, or an overlapping export, must leave holdings unchanged, and a property test checks this. Without it, the 7-day broker-match check is meaningless, because overlapping exports double-count.
3. **Every event that changes quantity in the user's real CSVs is handled in M1.** This includes DRP allotments, which change quantity in M1 and income in M3. An event that is not handled fails loudly. The holdings golden test must reconcile to the broker's own holdings statement, not to whatever our parser happens to support.
4. **Trade-date FX is fixed when the row is imported.** fx_to_aud is the broker's rate when the CSV gives one, else the market close on the trade date, with `fx_source` recording which. It is never recomputed and never uses today's rate. The AUD cost base uses the trade-date FX. The AUD market value uses latest price times latest FX.
5. **Money is never a float.** Use Decimal or NUMERIC, or integer minor units. Amounts are stored in their native currency and converted to AUD only at the output edge. A lint rule bans float arithmetic in `calc/`.
6. **The calc layer fails loudly; the UI degrades honestly.** Every value that depends on a price or FX rate is `Known(value, as_of, source)`, `Stale(value, as_of)` or `Unavailable(reason)`. The staleness limits are 5 trading days for a price and ±3 business days for FX, and they live in a protected `calc/limits.*` file. The worst status rolls up to totals. An `Unavailable` holding is left out of the sum and shown as "Partial (N of M)", with gain % hidden. It is never counted as zero, and a test asserts that `Unavailable` never renders as 0.00.
7. **Golden fixtures come from the user's real, redacted broker CSVs, with hand-reconciled expected outputs.** They are append-only. Expected values, tolerances and skips can change only through a signed user commit. This follows the Skeptic's model: agents push to `agent/*` branches, and CI fast-forwards main only when the build is green.

### Implementation notes

**Ledger enum (M1, complete):** BUY, SELL, DIVIDEND, DRP, SPLIT, COST_BASE_ADJ, FEE, WITHHOLDING_TAX. Handlers by milestone:

| Type | M1 | M2 | M3 |
|---|---|---|---|
| BUY / SELL | quantity | FIFO lots, realised gain | - |
| DRP | quantity | new lot at the DRP price | income |
| DIVIDEND / WITHHOLDING_TAX | stored, not summed | - | income gross/net, by AU FY |
| COST_BASE_ADJ | rejected | manual entry, reduces lot cost base | - |
| FEE | stored | added to the lot cost base | - |
| SPLIT | rejected loudly | rejected loudly | handler when first needed |

Row validation also sets which rows are "rejected". If a row type has no handler in the current milestone, the import still succeeds, but the row is listed in the import preview's needs-attention list and left out of calculations. That list shows type, row number and reason. Rows that would silently change quantity (SELL above the running holding, an unknown instrument, a currency outside {AUD, USD}) block the import.

**Import contract (M1):**
- The header must match a known `parser_version`. A new broker format means a new parser, the old parser is kept, and the new one gets its own golden fixture.
- Every row gets a dedupe_key, and duplicates within or across files are skipped and counted in the preview ("12 already imported").
- Optional check: if the broker CSV states holdings totals, reconcile them and refuse the import on a mismatch.
- Import is one database transaction per file: all rows commit, or none do.

**Price and FX (M1):** One function, `fetchCloses(symbols, from, to)`, sits behind a provider interface, so the provider can be swapped without touching anything else. A once-daily job upserts on (instrument_id, date). There is no fetch at render time. Gaps and moves over 50% are flagged. yfinance is acceptable only behind this interface, with stored history, so a provider outage shows as `Stale`, never as wrong.

**Provenance, in stages, from data the golden tests cover:** M1 shows price and FX as_of and source. M2 shows lots back to source rows and raw_imports (the "why is this number this?" drill-down). M3 shows the income source rows.

**Tests that gate main (in `make check`):**
- Golden files: `fixtures/<broker>/<case>/input.csv` paired with `expected.json` for holdings (M1), lots and gains (M2), and income by FY (M3).
- Properties: re-import is idempotent; the sum of lot quantities equals the position; sells never exceed holdings; native amount times fx_to_aud equals the AUD cost base; the total equals the sum of Known and Stale parts, and its status equals the worst part's status.
- Degraded-path fixtures: a missing price, a price stale by 6 days, a missing FX date.

**Port vs discard from the old repo:** Discard `models/database.py`, storage_adapter, the BigQuery client, Celery, the widget caches, and currency_converter (it defaulted to the latest rate). Keep the real CSVs in `./data` only as raw material for golden fixtures, after redaction.
