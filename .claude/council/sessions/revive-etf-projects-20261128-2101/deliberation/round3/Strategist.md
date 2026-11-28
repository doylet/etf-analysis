## Strategist Final Position: Reviving the ETF projects without repeating the failure

**Revised recommendation:** Build one vertical slice at a time, and treat each one as "done" only when an external truth says so. That truth is a golden test against real broker statements, followed by 7 days of real use. The data model is complete from day one: the full ledger row is captured in M1 and gets no new columns after that. Behaviour arrives in strict sequence: M0 skeleton, M1 holdings and market value, M2 cost base and gains, M3 dividend income. Agents work unattended on `agent/*` branches. CI fast-forwards main only when the build is green, and the expected values are protected so that no agent can weaken them.

The headline shift from Round 1: I gave up a thinner M1 *data* model to protect a thinner M1 *feature* surface. Capturing columns is cheap at parse time. Behaviour is where scope creep and wrong numbers come from, so behaviour stays gated.

---

### Concessions made (and why)

1. **Full ledger row in M1 (from Alchemist).** M1 captures price, fees, currency, trade-date FX, `dedupe_key`, raw CSV lineage (file hash + row number), and an event-type enum: BUY, SELL, DIV, DRP, SPLIT, COST_BASE_ADJ, FEE. *Why:* M1 already parses these fields from the same CSV row. Dropping them means a migration and a re-parse in M2, which is the kind of churn that killed the last project. **Rule: no new ledger columns after M1 without a DECISIONS.md entry.**
2. **Re-import dedupe, DRP quantity and SPLIT quantity move into M1 (from Alchemist).** If a share count ignores DRP shares or a split, it is wrong. M1's holdings golden test would then be checking a false number. Only the *quantity* effect lands in M1. DRP cost base is M2 and DRP income is M3. A split's lot re-allocation is M2. `superseded_by` (correction chains) stays deferred.
3. **Fail loud on unknown types.** Any event type or CSV row without a handler fails the import and appears in the needs-attention list. Nothing is silently skipped and nothing is defaulted.
4. **Typed status in the calc layer, honest degradation in the UI (Skeptic + Advocate).** Every price- or FX-dependent value returns `Known(value, as_of, source)`, `Stale(value, as_of, source)` or `Unavailable(reason)`. There are no numeric defaults and no estimated FX. Hard limits live in a protected config file: 5 trading days for a price, and ±3 business days for FX. The worst status carries up to totals. A total that includes an Unavailable holding is labelled **"Partial (N of M)"**, leaves that holding out of the sum, and hides gain %. Trade-date FX is fixed at import. A test asserts that Unavailable never renders as `0.00`.
5. **Cheap UX correctness items enter M1 (Advocate).** The 7-day broker-match check can't be judged without them:
   - an import preview with a needs-attention list of skipped or unhandled rows;
   - an as-of date and a stale marker on every price/FX-derived figure;
   - a semantic, accessible `<table>`;
   - 3-4 summary numbers in the Holdings header, with no separate dashboard screen.
6. **Provenance drawer, staged.** M1 shows price/FX source and as-of on hover or inline. The full drawer lands in **M2**, where it reconciles cost base against lots. M3 extends it to income source rows. Each stage shows only data that the golden tests already cover.
7. **Route allow-list test in M0.** It costs one test file, and it makes "agent added a Modeling screen" a red build instead of a code-review catch.
8. **Guardrail shape (Craftsman + Skeptic).** I dropped my "diff-size cap only" stance in favour of their combined design:
   - Agents push to `agent/*` branches. CI runs `make check` and fast-forwards main only on green. There are no PRs, which matches the user's workflow, and main stays the single synced trunk.
   - Golden fixtures, invariants and the staleness config are **append-only**. Editing or deleting an expected value, loosening a tolerance, adding a skip or lowering a threshold requires **the user's signed commit**. An agent can fake a trailer, so a trailer alone is not enough.
   - The parent commit's tests run against the new code, and the assertion count may only rise.
   - A red main **freezes the queue** (no further fast-forwards). There is no auto-revert.
   - Calc code and its test may land in the same commit. Test-first work needs that.
   - Mutation testing runs on the calc module weekly and does not block. It starts after M2, when there is enough calc code to be worth mutating.
9. **The diff-size cap stays, but as a soft signal.** Merges over ~400 changed lines (excluding fixtures and lockfiles) are flagged in the CI summary, not blocked. The protected-assertion rules do the real safety work.

---

### Non-negotiables

**In v1 (M0-M3), and nothing else:**
- M0: stack and folder layout locked, `make check` gate, CI fast-forward from `agent/*` to main, deploy from main, single-user login, route allow-list test.
- M1: two exact broker CSV parsers (the user's AU broker and US broker, not generic), the full ledger row, re-import dedupe, DRP/SPLIT quantity, price + FX fetch with cache and one fallback, typed status, the Holdings screen with header totals, import preview with needs-attention, as-of/stale markers.
- M2: FIFO lots, AUD cost base at trade-date FX, realised and unrealised gains, a manual COST_BASE_ADJ row for AMIT, the provenance drawer.
- M3: dividend income table by holding and by Australian financial year, DRP as dividend + buy, provenance down to source rows.

**Sequencing:**
- **WIP = 1 milestone.** The three screens (Import/Holdings, then gains in the drill-down, then Income) arrive in sequence, never in parallel. Agents may not open work outside the current milestone's checklist.
- **Done = (1) the golden test passes against real statement figures, (2) the code is fast-forwarded to main and deployed, and (3) the user has run 7 days on real data without hand-fixing a number.** The next milestone opens only after all three.

**Explicitly deferred (Won't for v1):**
- v1.1: mobile card view, WCAG audit, charts (value over time, allocation), TWR/MWR.
- v2: CGT report (aim for before 30 June), AMIT statement automation, `superseded_by` correction chains.
- Future, pulled one at a time, each with its own golden test: Modeling, simulation, optimisation. Never: multi-user, broker API sync.
- dashboard-v2 serves as a **visual reference only** for Holdings and the header. It is not a backlog. The Modeling and Tax screens are not ported.

**Process budget:** README, AGENTS.md (under ~150 lines of rules), DECISIONS.md (entries of 5 lines or fewer), MILESTONES.md (checklists). No spec-kit, constitution or agent roster. Target docs-to-code ratio: under 1:10.

---

### Implementation notes

**Phasing**

| Phase | Scope | Gate (golden test) | Decision point |
|---|---|---|---|
| M0 | Skeleton, stack lock, CI fast-forward, protected-file check, login, route allow-list, deploy | CI green; URL live | Last chance to change the stack |
| M1 | Parsers x2, full ledger, dedupe, DRP/SPLIT qty, price/FX + typed status, Holdings + header, import preview | Quantity per holding and market value match broker holdings statement on date D; a second import of the same CSV adds 0 rows; a stale-price fixture renders Partial | Is the price source reliable for 7 days? |
| M2 | FIFO lots, cost base, gains, COST_BASE_ADJ, provenance drawer | Cost base and realised gain per holding match broker/tax statement | Is manual AMIT entry tolerable? |
| M3 | Income table by holding/FY, DRP, provenance to source rows | FY income matches annual tax statement | v1 done: spreadsheet retired? |

**Health metrics (checked at each milestone close, no dashboards):**
- Fix-commit ratio per milestone: above 25% means stop features and add golden coverage.
- Golden assertion count: must only rise.
- Queue-freeze events: more than 2 per milestone means the agent's task size is too big, so split the checklist items.
- Unhandled-row count on real imports: must be 0 before a milestone closes.

**v1 success metric:** for 4 consecutive weeks after M3, the user checks the portfolio weekly in this app instead of the spreadsheet or broker.

**Feature flags:** none needed for one user. Each milestone's UI is on main only once it is done. Unfinished work lives on `agent/*` branches, which avoids flag debt.

**Dependencies still owned elsewhere:** Architect (final stack call; my preference stays a single language and repo), Operator (host and auth), Alchemist (exact CSV mappings and the lot algorithm), Craftsman (`make check` implementation of the protected-assertion rules).
