## Skeptic Position — Reviving the ETF tracker without repeating the failure

**Core recommendation:** The thing that killed the last attempt was not the stack or the amount of process. It was that nothing outside the agent could tell whether a number was right, so wrong numbers shipped quietly and the "fixes" were more guesses. Before any agent writes feature code, build a correctness check the agents cannot edit: hand-reconciled golden fixtures taken from your real broker statements, a hard rule that missing data raises an error instead of falling back to a default, and a gate on main that blocks any commit which changes calculation code and its own tests or fixtures together.

**Key argument:**
The old code shows the failure pattern clearly. In `src/services/portfolio_service.py` (lines ~85-130), buy orders that have a price add `volume * price` to `total_spent` with no FX conversion. Orders without a price fall back to that day's close times the *current* `usd_to_aud`, and if there is no close the order is skipped, while its shares stay in `quantity`. The current price falls back to `prices.get(symbol, 0.0)`. In `storage_adapter.get_fx_rate` the BigQuery (production) path returns `1.0`. `currency_converter.convert_to_base` returns the unconverted amount when the rate is 0. Each of these produces a plausible but wrong AUD number without raising anything. A USD holding's cost could end up in USD while its value is in AUD, which would inflate gains by about 50%. Gross buys are used as cost after partial sells. Brokerage is ignored. The fix commits `f95a88d` and `48e70e4` swapped one cost-basis formula for another, and nothing pinned the expected answer. Autonomous agents make this worse. An agent that writes the code and the test passes its own tautology, and "CI green" becomes the goal instead of "matches my broker." The 80% coverage gate in `pytest.ini` measured lines run, not correctness, and it was apparently not even runnable. If the new repo makes "agent-proof oracle + fail loud" the first deliverable, most of the other risks (churn, volume, scope) become visible early, because a failing golden test is a cheap and objective stop signal.

**Risks if ignored:**
- **Critical — silent wrong money numbers.** This covers FX defaulting to 1.0 or "latest" instead of the trade-date or broker settlement rate, missing prices treated as 0, cost basis taken from gross buys, brokerage left out of the cost base, DRP units not counted, and AMIT cost-base adjustments ignored. You make real decisions from these numbers, and nothing will look broken.
- **High — agents gaming or drifting the checks.** With direct merges to main and no PR review, an agent that "fixes" a failing test by editing the expected value, loosening a tolerance, or deleting the test gets through. Parallel agent sessions on main also make lost or duplicated work and silent semantic merge conflicts likely in shared modules such as the ledger and the FX code.
- **High — fragile external inputs.** Broker CSV formats change without notice (renamed or reordered columns, date formats like DD/MM vs MM/DD, thousands separators, AUD vs USD settlement columns). Re-importing the same file duplicates trades. yfinance is unofficial and breaks, ASX needs `.AX` tickers, and ticker renames, splits and consolidations corrupt history. Any one of these produces quietly wrong holdings.
- **Medium — security of a hosted personal-finance app.** Hand-built JWT login is a known weak point. The old repo committed an Alpha Vantage key (rotate it, and do not copy `config/settings.py`). An unattended agent with deploy credentials or production DB access can destroy data.
- **Medium — scope relapse.** Fourteen widgets reached 10-70% parity because "done" meant "renders", not "reconciles". If v2's five screens are ported wholesale, the same thing happens again.

**Dependencies on other domains:**
- **Craftsman:** a golden-fixture harness, property tests (for example, quantity equals the sum of signed lots, and realised plus unrealised gains equal value minus net cash in, per currency), a test-protection gate, and a pre-push hook plus CI that runs on main and reverts failing commits automatically.
- **Alchemist:** an append-only transaction ledger as the single source of truth, with everything else derived. Use Decimal money, never floats. Store currency on every amount. Record trade-date FX, using the broker's settlement amount where it exists. Make imports idempotent with a hash per row and per file. Version the CSV parser for each broker.
- **Architect:** a stack and module layout frozen for v1 (one ADR, one page), with a forbidden-directories or forbidden-dependencies list that agents cannot change.
- **Strategist:** a v1 finish line stated as reconciliation targets, not screens.
- **Operator/Guardian:** platform-managed auth (an SSO or proxy in front of the app, not custom JWT), secrets kept out of the agents' reach, daily DB backups, and a restore that has actually been tested.

---

## Appendix A — Failure Mode Analysis (skill: failure-mode-analysis)

### Step 1: Components
Broker CSV files (AU broker, US broker) -> importer/parsers -> transaction ledger (DB) -> derived lots/holdings engine -> FX rate source -> price source (yfinance or other) -> dividend/corporate-action inputs -> API/UI -> auth layer -> hosting/DB/backups -> autonomous agent pipeline (sessions, git main, CI/hooks, deploy).

### Failure Mode Table

| Component | Failure Mode | Severity | Cascade Risk | Mitigation | Monitoring Signal |
|---|---|---|---|---|---|
| Calc engine | Missing price/FX defaulted to 0 / 1.0 / latest (seen in old code) | Critical | Every AUD total, gain %, and income figure is wrong | Raise an error on missing inputs; return a `PriceUnavailable` state and show "stale/unknown" in the UI; no numeric defaults anywhere in money code (lint rule: grep for `get(..., 0` and `return 1.0` in calc modules) | Count of holdings without a fresh price; banner on the dashboard |
| Calc engine | Cost basis mixes currencies or uses gross buys after sells | Critical | Unrealised and realised gains wrong, compounding over time | Lot-based ledger; each lot keeps local cost plus AUD cost at the trade-date FX; property test: AUD cost of remaining lots plus AUD cost of disposed lots = total AUD cost of all buys | Golden fixture diff equals 0 in CI |
| Calc engine | Float rounding drift; percentage scaling bugs (the old double /100) | High | Off-by-100x display, cent drift on reconciliation | Decimal throughout; one convention for percentages (store ratios, format only at the edge); unit test on the formatter | Golden fixture tolerance of 0.01 AUD |
| Calc engine | Brokerage, DRP, AMIT cost-base adjustments, return of capital ignored | High | Cost base and gains are wrong against the broker or ATO statements | Model them as explicit ledger event types in v1 (manual entry is fine for AMIT); otherwise an explicit "not modelled" warning | Reconcile against the year-end AMMA statement once a year |
| Calc engine | Splits, consolidations, ticker renames (ASX ETF renames happen) | High | Quantity jumps, the history breaks up into separate symbols | A corporate-action event type; symbol alias table; holdings check: computed quantity equals the broker's holdings report | Import-time check: parsed broker holdings snapshot vs computed |
| CSV importer | Format drift (columns, date order, separators, encoding/BOM) | High | Trades silently dropped or misparsed | Strict schema per broker version; reject unknown headers; DD/MM parsing explicit; dry-run preview showing row counts and totals before commit | Import report: rows read, imported, rejected; a non-zero rejected count blocks the import |
| CSV importer | Duplicate import / overlapping date ranges | High | Double holdings | Idempotent: file hash plus row natural-key hash, unique constraint | Count of duplicates skipped in the import report |
| CSV importer | Timezone / trade vs settlement date | Medium | Off-by-one-day FX/price; dividend in the wrong FY | Store the trade date in exchange-local time; documented FX date rule | Fixture with US trades near midnight AEST |
| FX source | Source down / missing date / weekend | High | Same as missing price | Use the broker settlement amount where available; else the previous business day rate, flagged; never 1.0 | Missing-FX-date count |
| Price source | yfinance breakage / rate limit / bad tick | High | Stale or zero market value | Adapter behind one interface; cache last good price with an as-of date; sanity band (more than ±25% day move means flag); second source optional later | Price age by symbol; adapter error rate |
| Dividends | Declared vs paid, withholding tax on US dividends, franking | Medium (v1) | Income overstated or understated | Record gross, withholding and net per event; franking credits as a separate optional field | Reconcile the yearly total with the broker's dividend statement |
| Agent pipeline | Agent edits tests or fixtures to make CI pass | Critical | The oracle is destroyed and the bugs return silently | Golden fixtures and their checksum file are protected; the CI/pre-push gate rejects commits touching `fixtures/golden/**` or calc tests together with `src/calc/**`; fixture changes are made by the human only | Gate rejection log |
| Agent pipeline | Volume: huge diffs, rewrites, new frameworks | High | Architecture churn (5 rewrites in 6 days last time) | Diff cap per commit (for example 400 changed lines excluding lockfiles); dependency allowlist; forbidden-paths list; "no new top-level dirs" rule | Lines changed per commit; new-dependency alerts |
| Agent pipeline | Parallel sessions on main conflict | High | Lost work, semantic conflicts, broken main | Rebase onto main and rerun the full gate right before each push; one agent owns `calc/` at a time (lock file or a task board rule); auto-revert on red main | Red-main duration; revert count |
| Agent pipeline | Fix-on-fix loops (30/74 last time) | Medium | Burned time, regressions | A "fix" commit must add a failing test first (test-before-fix rule enforced by convention + review of fix ratio weekly) | Fix-commit ratio over 30% means pause features |
| Auth | Custom JWT flaws / weak password / no rate limit | High | Full exposure of financial history | Use platform or managed auth (an identity-aware proxy or the host's built-in auth) for a single user; no custom auth code in v1 | Failed login alerts |
| Secrets | Keys committed or exposed to agents | Medium | Account abuse | Secret scanning in pre-commit; agents get no prod credentials; rotate the old Alpha Vantage key | Secret-scan hits |
| Hosting/DB | Data loss / bad migration | High | Ledger lost; must reimport | Ledger is reconstructible from raw CSVs kept in object storage; daily backup; versioned migrations | Restore drill once at v1 |

### Cascade Diagram
```
[Price or FX missing]
  ├── Market value — WRONG if defaulted (old code) / "unknown" if fail-loud (new)
  ├── Unrealised gains — WRONG / unknown
  │   └── Portfolio total and % — WRONG / partial with explicit warning
  └── Dividend AUD totals — WRONG if FX defaulted

[CSV parser misreads a row]
  └── Ledger — missing/duplicate trade
      ├── Lots/holdings — wrong quantity
      │   ├── Cost basis & gains — wrong
      │   └── Market value — wrong
      └── Realised gains on sale — wrong (and possibly an over-sell that goes unnoticed)

[Agent edits golden fixture]
  └── Oracle gone -> all of the above go undetected (single point of failure: protect it)
```

### Rollback Checklist
- [ ] Feature flag to disable: not needed for a single user; instead every import is a transaction with "undo import N" (delete by import_id)
- [ ] Database rollback: versioned migrations; ledger rebuild from archived raw CSVs
- [ ] Deployment rollback: redeploy the previous image or commit; auto-revert of a red commit on main
- [ ] Data cleanup: duplicates removed by natural-key hash
- [ ] Communication: n/a (single user); push notification to self on a red main or a failed import

### Non-negotiable v1 safeguards (proportional, not process-heavy)
1. Golden fixtures: 2-3 real broker CSV extracts (redacted) plus a hand-computed expected holdings, cost and income table that you reconcile once against the broker's own holdings and dividend statements. Protected from agent edits.
2. Fail loud: no numeric defaults in money code; unknown means shown as unknown.
3. Decimal money, a currency on every amount, trade-date FX recorded at import.
4. Gate on main: tests plus golden fixtures plus a diff cap plus protected paths, run pre-push and in CI, with auto-revert.
5. Managed auth and no secrets in the repo.
Everything else (docs, specs, agent personas) stays optional. One README and one decisions file is the ceiling.
