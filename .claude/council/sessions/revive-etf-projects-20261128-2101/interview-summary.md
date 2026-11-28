# Interview Summary: Revive ETF projects without repeating prior failure patterns

## Core Intent
A single-user, hosted portfolio tracker for AU (ASX, AUD) and US-listed (USD) holdings, fed by broker CSV exports. v1 must show correct holdings/market value, cost basis with realised/unrealised gains, and dividend income. Analysis features (simulation, optimisation) come later, one at a time.

## Key Decisions Made
- Purpose: tracking first, analysis later.
- Fresh repo. Old Python calc logic may be ported only after verification. dashboard-v2 is a visual reference.
- Data input: broker CSV exports (AU broker + US broker), multi-currency AUD/USD.
- v1 done = holdings & market value, cost basis & gains, dividend income. TWR/MWR and CGT reporting are out of v1.
- Hosting: just me, hosted, simple login.
- AI workflow: autonomous agents with guardrails (must pass tests/checks before merging to main; user does not use PRs).

## Prior failure patterns to mitigate (evidence from etf-analysis git history)
- Architecture rewritten ~5 times in 6 days (Streamlit → shadcn → adapters → SOLID → removed SOLID → refactor phases).
- 74 commits, 30 of them fixes; commits of 60–88k lines; 16 commits from Copilot agent PRs.
- ~24.6k lines of specs/docs vs ~26k Python + 13.5k TS; spec-kit + constitution v1.0→1.3.1 in a week; 9 agent definitions.
- Wrong financial numbers (double /100, cost basis reconstruction).
- Scope creep: 14 widgets at 10–70% feature parity after rewrites.

## Open Questions for Deliberation
- Stack: TypeScript-only vs Python core + React UI (user deferred to council).
- What guardrails make unattended agents safe (tests, golden files, diff-size limits, architecture lock)?
- How to verify financial correctness (golden datasets from real broker statements; AU-specific rules like AMIT cost-base adjustments, DRP).
- FX handling: trade-date FX vs current FX for AUD reporting of USD holdings.
- Price data source reliability (yfinance is unofficial).
- How much of v2's UI to reuse, and how to stop UI work from expanding scope.
- How to cap process/documentation overhead.

## Perspective Relevance Scores
| Perspective | Score (0-5) | Rationale |
|---|---|---|
| Strategist | 5 | Scope control and a hard v1 finish line are the core problem |
| Craftsman | 5 | Guardrails for autonomous agents, test strategy for calc correctness |
| Skeptic | 5 | Failure-mode analysis of the previous attempt and of autonomous agents |
| Architect | 4 | Stack decision, minimal architecture that won't churn |
| Alchemist | 4 | CSV ingestion, multi-currency, cost-basis data model |
| Advocate | 3 | Minimal useful UI; how to reuse v2 without scope growth |
| Operator | 3 | Cheap single-user hosting, CI gates (overlaps Craftsman) |
| Guardian | 2 | Personal financial data, single user |
| Others | 0-1 | Not relevant |
