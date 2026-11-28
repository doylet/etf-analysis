## Strategist Response to Alchemist

**Their position:** Make the data model the architecture. From day one, keep one append-only transactions ledger where every row carries price, fees, currency, trade-date FX, a dedupe key and lineage to its source CSV row. DRP, AMIT and SPLIT are first-class event types, FIFO lots are computed by a pure `ledger -> positions` function, and every number on screen has a drill-down to its source rows.

**My response:** Modify

**Reasoning:**
The Alchemist is right about the ledger, and I was wrong to let "M1 = holdings only" imply a thin schema. The old project lost its cost basis because `Order` never stored price, fees, currency or FX, so it had to be reconstructed later. That is exactly the shortcut that "costs us more later". The fields come from the same CSV row the M1 parser already reads, so storing them costs almost nothing: perhaps half a day more parser work, and no new screens. Adding them in M2 would mean a migration and re-parsing, which is churn. So I accept the full row shape in M1: price, fees, tax_withheld, currency, fx_to_aud with fx_source, dedupe_key, and import_id/source_row. I also accept the event-type enum (BUY, SELL, DIVIDEND, DRP, SPLIT, COST_BASE_ADJ, FEE, WITHHOLDING_TAX), NUMERIC money and the no-UPDATE/DELETE rule. My manual AMIT adjustment row is simply a hand-entered `COST_BASE_ADJ`, so on AMIT we have converged.

What I keep is the split between **schema** and **behaviour**. The schema is complete on day one, but the calc logic and UI still ship one gated milestone at a time, with WIP = 1.
- **M1** computes quantity and market value from BUY/SELL only, plus dedupe and re-import idempotency.
- **M2** adds the FIFO lot fold, trade-date-FX cost base, realised and unrealised gains, manual COST_BASE_ADJ entry, and the holding -> lots -> source rows drill-down. Drill-down only makes sense once lots exist, and it is one expandable row, not a feature area.
- **M3** adds the DIVIDEND, DRP and WITHHOLDING_TAX folds and the income table.
- SPLIT stays an enum value with no handler until a split actually shows up in my data.

Any event type without an implemented handler must **fail the import loudly**. It must never be silently skipped, because the old code silently skipped rows.

`superseded_by` correction chains are deferred. For v1, a wrong row is fixed by re-importing a corrected file, and that path is already idempotent.

This keeps the Alchemist's insurance against wrong numbers at nearly zero schema cost. It also keeps the thing that killed the last attempt out of M1: agents building lot, dividend and drill-down behaviour in parallel before any one of them matches a broker statement.

**Adjusted milestone contract:**
| Milestone | Schema | Behaviour implemented | Golden gate |
|---|---|---|---|
| M1 | Full ledger row shape, all event-type enum values, raw_imports with file hash | Parse both CSVs into complete rows; BUY/SELL quantity fold; market value via latest price x FX; dedupe | Qty and market value match broker holdings. Contract test: every parsed row has non-null price, fees and currency, plus fx_to_aud where currency=USD. Re-import gives no change. |
| M2 | no change | FIFO lots, AUD cost base at trade-date FX, realised/unrealised gains, manual COST_BASE_ADJ, holding -> lots -> rows drill-down | Cost base per holding matches statement to the cent |
| M3 | no change | DIVIDEND/DRP/WITHHOLDING_TAX folds, income by month/FY | FY income matches annual tax statement |
| Deferred | `superseded_by`, SPLIT handler, FX price/FX-effect split | n/a | n/a |
