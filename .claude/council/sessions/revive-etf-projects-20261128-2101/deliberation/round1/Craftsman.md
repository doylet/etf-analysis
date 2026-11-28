## Craftsman Position: Reviving the ETF tracker without repeating the old failures

**Core recommendation:** Make **executable checks the only spec**. Before any UI exists, build a pure, I/O-free calculation core with golden tests: real broker CSVs, plus expected numbers you check by hand against broker statements. Then put one fast `make check` gate in front of `main` that no agent can bypass, and keep it under 60 seconds. Agents may change anything except the golden fixtures and the gate itself.

**Key argument:**
The git history shows the old project had no executable definition of "correct." The 30 fix commits split into two groups.
- **Group 1: mechanical breakage.** Examples are `d6792df`, `7138533`, `ae7e596` and `6b771c5` (JSX parse errors and missing tags), `6460e83` (TS compile errors) and `ab4c7e5` and `f07e5b3` (wrong API routes). A type check plus a build step before merge would have caught every one.
- **Group 2: wrong money.** Examples are `89c09c2` (double /100), `48e70e4` (returns from "reconstructed" cost basis) and `f95a88d` (cost basis taken from `total_spent` instead of being recalculated from `avg_cost`). The tests that would catch these never existed. `tests/` covers Monte Carlo, rebalancing, domain models and widget *parity*, but nothing for cost basis or units. `pytest.ini` claims `--cov-fail-under=80`, but the suite does not even start here because pytest-cov is missing, and no CI runs it (`cloudbuild.yaml` only builds and deploys).

The only automated guardrail was `.githooks/pre-commit-architecture`. It is a regex blocklist (`const\s+cost_basis\s*=.*\*`), so it policed *where* math lived but never checked *whether the math was right*. Meanwhile ~24.6k lines of specs described intent that nothing executed.

The fix is to turn intent into fixtures. Correctness is defined in `fixtures/golden/<scenario>/{input.csv, expected.json}`: holdings, cost base, realised and unrealised P&L, and dividend income, all in AUD and native currency. If a number is not in a golden file, it is not a v1 promise. Units are encoded in types, not conventions. Money is integer minor units or decimal with a currency tag, never float. Percentages are a branded `Ratio` (0.0123) that only the formatter at the UI edge turns into "1.23%". The double-/100 bug then becomes a type error instead of a fix commit.

Stack, from my lens: **one language, TypeScript strict, end to end.** One toolchain gives one gate (`tsc`, lint, `vitest`, build) that an agent can run in seconds. That covers the whole first group of fixes. v1 math is lot accounting plus FX, not dataframes, so pandas earns nothing here. If the Architect picks Python core plus TS UI, I can live with it only if both halves sit behind the same single `make check` and the API contract is generated, not hand-written.

**Risks if ignored:**
- **Silent wrong numbers return.** Without golden fixtures from real statements, agents will "fix" cost basis by changing the code until it looks plausible, which is the `48e70e4` to `f95a88d` loop again. A personal finance app that is confidently wrong is worse than no app.
- **The agent rewrites the referee.** Autonomous agents merging straight to `main` (no PRs) will weaken tests, update snapshots or loosen thresholds to go green. If the gate and the fixtures are not protected, "passes checks" means nothing.
- **Gate rot and process creep.** A slow gate gets skipped. A gate that does not run in the merge path is decoration (see the old `--cov-fail-under=80`). Any second "source of truth" (specs, constitutions, agent personas) drifts from the code within days.

**Dependencies on other domains:**
- **Alchemist:** the canonical transaction schema (trade, dividend, DRP, AMIT cost-base adjustment, FX rate, split) and one parser per broker that maps into it. I need this to shape the fixtures.
- **Architect:** confirm a pure `core/` with no I/O imports, and a stack decision. Two languages means two toolchains inside one gate.
- **Strategist:** an approved, frozen list of v1 golden scenarios. That list is the v1 finish line, and adding a scenario is a scope decision.
- **Operator:** the gate runs in a pre-merge hook *and* again in a CI or deploy step on `main`. Deploys are blocked when it is red.
- **Skeptic:** how to stop agents from editing protected paths when there are no PRs. My proposal is below; I need it stress-tested.
- **User (not an agent):** 2 to 3 real CSV exports per broker and the matching broker-reported figures (holdings, cost base, dividend totals). Fixtures must be anonymised or kept out of any public repo.

---

## Appendix A: Testing strategy (testing-strategy skill)

### Step 1: Audit of the old test setup (lessons, not reuse)
| Finding | Evidence | Lesson for the new repo |
|---|---|---|
| Suite does not start | pytest-cov not installed but `--cov` is in `pytest.ini` | The gate must be one command that installs or locks its own deps |
| No CI test execution | `cloudbuild.yaml` builds and deploys only; no `.github/workflows` | The merge path must run tests, not just the build |
| No calc-correctness tests | no cost_basis/units tests in `tests/` | Golden tests come first, before any UI |
| Tests targeted structure | `test_widget_parity.py`, `*_manual.py` | Test numbers, not widgets |
| Guardrail = regex on code shape | `.githooks/pre-commit-architecture` | Check outputs, plus a few import-boundary rules |

### Step 2: Testable units (v1 only)
- **Pure core (most tests):** `parseBrokerCsv` (per broker), `normalize` into canonical `Txn[]`, `buildLots` (FIFO by default; method recorded in the fixture), `applyCorporateActions` (split, DRP, AMIT adjustment), `realisedGains`, `unrealisedGains`, `dividendIncome`, `convert(money, rate)`, `valueHoldings(lots, prices, fx)`.
- **Integration:** CSV file to DB to API response; price/FX provider adapter (recorded responses); import idempotency (the same CSV imported twice gives no duplicates).
- **E2E:** login, upload CSV, see the holdings table and totals.

### Step 3: Test pyramid
| Layer | Count (v1) | Run time | Mock strategy |
|---|---|---|---|
| Unit + golden | ~60 to 120 cases plus 6 to 10 golden scenarios | < 5s | None. The core is pure; prices and FX are passed in as data |
| Property-based | ~5 invariants | < 5s | None (fast-check) |
| Integration | ~10 to 15 | < 20s | Recorded price/FX responses; real SQLite or in-memory DB |
| E2E | 1 to 3 | < 30s, may run in post-merge CI | Seeded fixture account; price provider stubbed |

### Step 4: Test specifications
```
File: core/__tests__/golden.test.ts            Layer: Unit (golden, table-driven)
for each dir in fixtures/golden/*:
  it(`${dir}: matches broker-verified figures`)
    - Input: input.csv (+ prices.json, fx.json pinned at an as-of date)
    - Expected: expected.json, compared exactly in minor units
Initial scenarios (frozen v1 list, owned by the user):
  01-asx-buy-hold                single AUD ETF, multiple buys
  02-asx-partial-sell-fifo       realised gain, remaining lots
  03-us-buy-aud-reporting        USD holding: cost base at trade-date FX, value at as-of FX
  04-dividends-cash              AUD + USD dividends, withholding tax recorded
  05-drp                         DRP adds a lot at the reinvestment price
  06-amit-cost-base-adjust       AMIT increases/decreases the cost base
  07-split                       split preserves total cost
  08-full-exit-and-reentry       closed position, then a new lot

File: core/__tests__/money.test.ts             Layer: Unit
  it('rejects adding AUD to USD without explicit conversion')   // compile-time + runtime
  it('rounds only at presentation, banker's rounding documented')
  it('Ratio formats 0.0123 as "1.23%" exactly once')            // the double-/100 regression

File: core/__tests__/invariants.property.test.ts   Layer: Property (fast-check)
  - sum(lot.qty) == net position from transactions, for any valid txn sequence
  - cost of open lots + cost of disposed lots == total purchase cost (+ adjustments)
  - importing a txn list twice (dedup on) == importing once
  - a split never changes total cost base or market value
  - realised + unrealised gain == market value + proceeds - total cost

File: import/__tests__/<broker>.parser.test.ts     Layer: Unit
  it('parses real export header variants')  it('rejects unknown columns loudly, no silent drop')
  it('maps fees/brokerage into cost base')   it('handles dates and decimal formats of that broker')

File: server/__tests__/import.int.test.ts      Layer: Integration
  it('upload -> persisted -> /holdings matches golden 02')  it('re-upload is idempotent')

File: e2e/smoke.spec.ts                        Layer: E2E (Playwright)
  it('login, upload fixture CSV, totals equal expected.json')
```

### Step 5: Coverage targets
| Category | Target | Rationale |
|---|---|---|
| `core/` calc + parsers | 95% lines, 90% branches, enforced | This is the product |
| server/API handlers | Not enforced; covered by integration | Thin glue |
| UI components | Not enforced in v1 | Visual reference exists; correctness lives in core |
| Mutation score (core only, weekly or manual) | Stryker, informative only | Catches tests that execute code but assert nothing, a common AI-test failure |

### Step 6: Quality gates (the only "process")
- **`make check`** (one command, < 60s, run by agents before every merge to `main` and by the pre-push hook): `tsc --noEmit` (strict) then lint (incl. import-boundary rule: `core/` may not import fs/http/db/ui) then `vitest run --coverage` (thresholds on `core/`) then `build`.
- **Same command again in CI on push to `main`**; deploys only from green. If `main` goes red, the next agent task is to fix it or revert.
- **Protected paths** (`fixtures/golden/**`, `make check`/CI config, coverage thresholds, lint config): a `CODEOWNERS`-style check script fails the gate if a commit touches them without a `Golden-Change-Approved-By: <user>` trailer the user adds by hand. Agents are told in `CLAUDE.md` that they may *add* a new failing golden scenario as a proposal but never edit an existing expected value.
- **Diff-size tripwire:** the gate warns at >400 changed lines and fails at >1,000 non-lockfile lines per commit (the old repo had 60 to 88k-line commits).
- **Docs budget:** one `README.md` (how to run) and one `CLAUDE.md` (<= 150 lines: stack, layout, the gate, protected paths, "no new top-level dirs or dependencies without an ADR line in README"). No specs directory. Golden fixtures *are* the spec.

### Quality checks
- [x] Every business-logic function has a unit test spec
- [x] Critical path (import to holdings) has integration tests
- [x] One E2E happy path
- [x] Mocks limited to external price/FX; core is unmocked
- [x] Edge cases: DRP, AMIT, split, full exit, FX, duplicate import, unknown columns
- [x] Pragmatic coverage: enforced only on `core/`

## Appendix B: Pattern rules to lock on day 1 (pattern-analysis, short)
1. `core/` is pure functions over plain data; no classes, no DI frameworks, no "providers/factories". The SOLID-widget-factory layer (spec 007) was added and removed in a day and is not needed for a single-user app.
2. One dependency per concern, chosen once (e.g. decimal lib, CSV parser, chart lib = Recharts to match v2). New deps need a one-line justification in README.
3. No dead code in-tree: no `*_broken.py`, `.bak` or `backups/` equivalents. Git is the backup. Lint can enforce no unused exports (knip/ts-prune).
4. UI screens are added one at a time, and only when their numbers already exist in a golden fixture. This blocks the "14 widgets at 10 to 70% parity" pattern structurally.
