## Strategist Position: Reviving the ETF projects without repeating the failure

**Core recommendation:** Pick one thin vertical slice and get it right first: import my two broker CSVs, then show one Holdings table whose numbers match my real broker statements to the cent. Write that match down as an executable golden-file test. Only then add cost basis and gains, then dividends, as separate gated milestones. Defer everything else: analysis, charts beyond one, and the Modeling and Tax screens. Freeze the stack and architecture on day 1, and spend roughly 50x less on docs than last time.

**Key argument:**
The old project did not fail for lack of features. It failed because nothing was ever "done". It has 14 widgets at 10-70% parity, 8 specs left partly open, and an architecture rewritten about 5 times in 6 days. It has 30 fix commits out of 74, and the numbers were wrong (double /100, cost basis reconstruction). For a single-user tracker, the only value that matters is: "I trust this number more than my spreadsheet." Every hour spent on a feature before that trust exists has close to zero value, because I will not use a dashboard I don't believe. So the 20% that delivers 80% of the value is:
(1) a parser for my two actual CSV formats, and nothing generic;
(2) a ledger of transactions with a deterministic positions/lots calculation;
(3) one screen.

The finish line for each milestone is a golden test: real (anonymised) CSVs, plus the holdings, cost base and income figures expected from broker statements. "Done" means the golden test passes, not "the widget renders". The work is sequenced so each milestone is independently useful and shipped to the hosted URL:
- M0: skeleton deployed with login, no features.
- M1: holdings and market value, in AUD and USD, with FX at today's rate.
- M2: cost basis, plus realised and unrealised gains, using trade-date FX.
- M3: dividend income, with DRP treated as a buy.

The next milestone starts only after the previous one is merged to main and I have used it for a week. dashboard-v2 is a visual reference for 2 screens (Dashboard summary, Holdings) and is not a backlog. Its 5 screens are the scope-creep vector, so Income becomes a table in M3 and Modeling and Tax are explicitly Won't-have for v1. The process budget is one README, one short AGENTS.md/CLAUDE.md (rules, not essays, under ~150 lines), one decisions log of short entries, and a milestone checklist. No spec-kit, no constitution, no agent zoo. Autonomous agents get the most freedom inside a narrow box: a fixed stack, a fixed folder layout, golden tests that cannot be edited without my sign-off, and a cap on diff size per merge.

**Risks if ignored:**
- **Breadth before trust (repeat of 14 widgets at partial parity).** Without a hard gate between milestones, agents happily generate screens. Volume goes up and working value stays flat. The project feels busy and is useless.
- **Wrong numbers ship and kill adoption.** Tests that agents write about their own code only prove the code agrees with itself, so correctness has to come from external truth (broker statements). Without golden files I'll stop trusting the app within a month and go back to the spreadsheet, which ends the project again.
- **Architecture churn restarts.** Without a day-1 stack lock and an explicit "no refactor without a failing user-visible need" rule, agents and novelty-seeking will reopen the stack question. Each rewrite resets parity to 0%.

**Dependencies on other domains:**
- **Architect:** commit to ONE stack I can lock for v1. My scope preference is a single language and repo, which cuts the API contract and two test suites. That probably means TypeScript end to end, unless Architect shows the Python calc port saves more than it costs. I also need a decision on the price/FX source with a fallback.
- **Craftsman:** golden-file test harness design; which files are protected (golden fixtures, calc module) and the merge gate that runs before main; the diff-size cap.
- **Alchemist:** transaction ledger and lot model; the CSV mapping for the specific AU and US brokers; DRP, splits, and the AMIT cost-base adjustment. Is AMIT a v1 must-have or a manual-adjustment escape hatch? I propose a manual adjustment row for v1.
- **Skeptic:** pressure-test the milestone gates and the "agent cannot edit golden tests" rule for loopholes.
- **Advocate:** confirm that 2 screens plus 1 income table is enough to replace my spreadsheet.
- **Operator:** the cheapest hosted target with auth for one user, deployable from main in one step.

---

## Appendix A: MoSCoW Table (mvp-scoping)

| Feature | MoSCoW | Effort | Value | Quadrant | Phase |
|---|---|---|---|---|---|
| Repo skeleton + stack lock + CI gate + deploy + single-user login | Must | S | High (enabler) | Quick Win | M0 |
| Golden-file fixtures from real broker statements (anonymised) | Must | S | High | Quick Win | M0-M3 |
| CSV import: AU broker format (exact, not generic) | Must | M | High | Strategic Bet | M1 |
| CSV import: US broker format | Must | S | High | Quick Win | M1 |
| Transaction ledger (buy/sell/div/DRP/fee) as single source of truth | Must | M | High | Strategic Bet | M1 |
| Holdings: qty, price, market value in native currency + AUD | Must | S | High | Quick Win | M1 |
| Daily price + FX fetch with cache and one fallback source | Must | M | High | Strategic Bet | M1 |
| Cost basis (lots; AUD at trade-date FX) | Must | M | High | Strategic Bet | M2 |
| Realised / unrealised gains | Must | S | High | Quick Win | M2 |
| Dividend income table (by month/holding, AUD) | Must | S | High | Quick Win | M3 |
| DRP handled as dividend + buy | Must | S | High | Quick Win | M3 |
| Manual adjustment row (AMIT cost-base, corrections, splits) | Should | S | Medium | Quick Win | M2 |
| Re-import idempotency (dedupe on re-upload) | Should | S | Medium | Fill-in | M1 |
| Allocation pie / one portfolio-value chart | Could | S | Medium | Fill-in | v1.1 |
| Dashboard summary cards in v2 visual style | Should | S | Medium | Quick Win | M1 (2-4 numbers only) |
| Full AMIT statement automation | Won't (v1) | L | Medium | Avoid | v2 |
| TWR / MWR returns | Won't (v1) | M | Medium | Strategic Bet | v1.1 |
| CGT report (discount, parcels for ATO) | Won't (v1) | L | High (seasonal) | Strategic Bet | v2 (before June 30) |
| Modeling / Monte Carlo / optimisation / rebalancing | Won't (v1) | XL | Low now | Avoid | Future, one at a time |
| Broker API sync | Won't | L | Low | Avoid | Future |
| Multi-user, roles, sharing | Won't | M | None | Avoid | Never |
| Correlation, news, benchmark widgets | Won't | L | Low | Avoid | Future |

## Appendix B: Value-Effort Matrix

```
 High Value |  STRATEGIC BETS                 QUICK WINS
            |  AU CSV parser, ledger,          skeleton+deploy, golden files,
            |  price/FX fetch, cost basis      US CSV, holdings view, gains,
            |  (lots), [v2: CGT report]        dividend table, DRP, summary cards,
            |                                  manual adjustment row
 -----------+-----------------------------------------------------------
 Low Value  |  AVOID                           FILL-INS
 (for now)  |  Monte Carlo, optimisation,      re-import dedupe, one chart,
            |  AMIT automation, broker APIs,   allocation pie
            |  multi-user, 14-widget parity
            +-----------------------------------------------------------
               High Effort  <------------->  Low Effort
```

## Appendix C: MVP Feature Set (v1) and cut line

- [ ] M0 Skeleton: stack locked, CI gate (lint + types + tests) before main, deploy from main, login (Must, S)
- [ ] M1 Holdings & market value: both CSV parsers, ledger, prices + FX, Holdings screen + 3-4 summary numbers (Must, ~L total)
- [ ] M2 Cost basis & gains: lots, trade-date FX, realised/unrealised, manual adjustment row (Must, M)
- [ ] M3 Dividend income: income table, DRP (Must, S-M)
- **Total estimated effort:** about 2 L-sized blocks of agent-plus-review work. Calendar time depends on review cadence, not agent speed.
- **Cut line rationale:** v1 contains exactly the three numbers the user said must be correct, plus the plumbing they need. Every item above the line is checkable against a broker statement, and every item below it is not needed to retire the spreadsheet.

**Milestone "done" definition (identical for all):** (1) the golden test for that milestone passes against real statement figures; (2) it is merged to main and deployed; (3) I have used it on my real data for 7 days without having to fix a number by hand. Only then does the next milestone open.

## Appendix D: Phase Roadmap

| Phase | Features | Effort | Milestone | Decision point |
|---|---|---|---|---|
| M0 | Skeleton, stack lock, CI gate, login, deploy | S | URL live | Is the stack friction-free? (last chance to change it) |
| M1 | CSV import x2, ledger, prices/FX, Holdings | L | Holdings match broker | Price source reliable for 7 days? |
| M2 | Cost basis, gains, manual adjustments | M | Cost base matches statement | Is AMIT manual entry tolerable? |
| M3 | Dividends, DRP | S-M | Income matches annual tax statement | v1 DONE: spreadsheet retired? |
| v1.1 | TWR/MWR, one value-over-time chart, allocation | M | | Which analysis question do I actually ask? |
| v2 | CGT report (target: before 30 June), AMIT automation | L | | Is it worth it vs the accountant's own tools? |
| Future | Modeling/simulation/optimisation, ONE at a time, each with its own golden test | XL | | Pull-based only: built when a real decision needs it |

## Appendix E: Anti-churn and anti-overhead guardrails (scope view)

1. **WIP limit = 1 milestone.** Agents may not start work outside the open milestone's checklist.
2. **Stack and folder layout frozen after M0.** Changing them requires a decisions-log entry with a user-visible reason, and a refactor for "cleanliness" alone is not one.
3. **Docs budget:** README, AGENTS.md (under ~150 lines), a DECISIONS.md log with entries of 5 lines or fewer, and MILESTONES.md. A rough ratio of docs to code under 1:10 instead of about 1:1.6.
4. **Merge size cap,** for example under ~400 changed lines excluding fixtures and lockfiles, so each merge can be reviewed and reverted.
5. **No dead code in tree:** no backups/, no *_broken, no .bak. Git is the backup.
6. **Fix-commit ratio is a health metric.** If more than 25% of commits in a milestone are fixes, stop features and add golden coverage.
7. **Success metric for v1:** I check my portfolio in this app instead of the spreadsheet or broker, weekly, for 4 consecutive weeks.
