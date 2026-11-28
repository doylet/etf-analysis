## Alchemist Response to Strategist

**Their position:** Ship strictly sequenced, golden-gated milestones (M1 holdings and market value at today's FX, M2 cost basis and gains, M3 dividends and DRP), one milestone in progress at a time, with AMIT handled as a manual adjustment row rather than a modelled feature.

**My response:** Modify

**Reasoning:** I accept the sequencing of *calculation and UI* completely, and I drop the parts of my Round 1 position that were really M2/M3 work dressed up as schema: the FIFO lot engine, realised-gain logic, the lineage drill-down screen, split-ratio handling and any AMIT automation all move to the milestone that needs them, and I agree AMIT in v1 is just a manually entered `COST_BASE_ADJ` row with an amount and a note. Where I push back is on what gets *captured* in M1, because capture and computation have different cost curves. Writing the full transaction row on first import (price, fees, currency, trade-date `fx_to_aud` with `fx_source`, `dedupe_key`, `import_id` + `source_row`, and the raw CSV kept with its hash) costs the M1 parser maybe 20 extra lines, since those fields are already in the CSV it is reading. Omitting them costs a schema migration plus a re-parse of every historical file at M2, which is the exact "rebuild the data model mid-flight" churn that killed the last attempt, and it recreates the old bug where `portfolio_service.py` had to reconstruct cost basis from market closes and the latest AUDUSD because the `Order` table had no price or FX. So the M1 migration freezes the ledger columns, and the later milestones only add functions, never columns. Two items in Strategist's list also need to move *earlier*, not later, for M1's own golden test to be honest: re-import idempotency (listed as Should) must be a Must, because overlapping broker exports double-count quantity and the holdings test fails; and the `type` enum must include `DRP` and `SPLIT` from M1, because a DRP allotment or a split changes share count, so "holdings match the broker statement" is false without them. In M1 those types only contribute quantity; their cost and income meaning arrives in M2/M3. The compromise rule I propose for agents: the enum may list a type before it is implemented, but the importer must reject any unimplemented type loudly (import fails, nothing written), never skip it silently. That keeps the schema stable, keeps WIP at one milestone, and gives Strategist's golden gates a data model they can actually pass against.

---

### Concrete split (what lands where)

| Item | Strategist R1 | Alchemist R2 (modified) | Why |
|---|---|---|---|
| Full transaction columns (price, fees, currency, fx_to_aud, fx_source, tax_withheld) | implied M2 | **M1 schema, captured on import** | already in the CSV; avoids M2 migration + re-parse |
| dedupe_key + raw CSV retention (hash, import_id, source_row) | Should, M1 | **Must, M1** | overlap double-counts holdings; M1 golden test fails otherwise |
| type enum: BUY, SELL, DIVIDEND, DRP, SPLIT, COST_BASE_ADJ, FEE, WITHHOLDING_TAX | partial | **M1 enum; unimplemented types rejected loudly** | stable schema, no silent skips |
| DRP / SPLIT affecting quantity | M3 / M2 | **M1 (quantity only)** | holdings must match broker share count |
| FIFO lots, AUD cost base at trade-date FX, realised/unrealised | M2 | M2 (agree) | computation, not capture |
| COST_BASE_ADJ (AMIT) as manual row | M2 | M2 (agree), no automation in v1 | proportional |
| Dividend income, withholding, franking display | M3 | M3 (agree); columns already present from M1 | computation, not capture |
| "Why is this number?" drill-down UI | not listed | v1.1 or M2 if cheap (concede) | lineage data exists from M1; screen can wait |

### Non-negotiable from this exchange
- No new columns on `transactions` after M1. A later milestone that needs a column means the M1 schema was wrong, and that is a decisions-log entry, not a quiet migration.
- No UPDATE/DELETE on `transactions`; corrections are new rows.
- Money as Decimal/NUMERIC in native currency, converted to AUD only at the edge.
