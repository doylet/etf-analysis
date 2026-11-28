# Acceptance Contract: Personal ETF tracker (fresh rebuild)
Session: revive-etf-projects-20261128-2101 | PRD: prd.md | Status: locked

## Quality Gates
| Gate | Command | Required |
|---|---|---|
| all | `make check` (<60s) | yes |
| golden | `vitest run fixtures` | yes, per milestone |

## Verification Summary
| ID | Criterion | Method | Status |
|---|---|---|---|
| AC-001 | Top-level folder lock | unit-test (`repo.test.ts`) | pending |
| AC-002 | `make check` <60s | build-output (CI timing) | pending |
| AC-003 | `core/` purity via dependency-cruiser | build-output | pending |
| AC-004 | Only CI and the user can move main | manual-check (ruleset) | pending |
| AC-005 | Green + ancestor → fast-forward + deploy; else "rebase needed" | integration-test (CI run) | pending |
| AC-006 | Red main stops fast-forwards and notifies | manual-check | pending |
| AC-007 | Guard catches fixture edit/delete and `.skip`/`.only` | unit-test (`guard.test.ts`) | pending |
| AC-008 | Routes equal the allow-list | unit-test (`routes.test.ts`) | pending |
| AC-009 | Markdown files limited to the allow-list | unit-test (`docs.test.ts`) | pending |
| AC-010 | Unauthenticated requests are blocked | integration-test | pending |
| AC-011 | Deployed with backup; one restore drill | manual-check | pending |
| AC-012 | Harness fails when scenarios are missing | unit-test | pending |
| AC-013 | Unknown header saves nothing | unit-test (`import/*.test.ts`) | pending |
| AC-014 | FX fixed at import; missing FX blocks the row | unit-test | pending |
| AC-015 | Cross-currency add is a type error | build-output (`tsc` expect-error) | pending |
| AC-016 | Every transaction type handled or throws | unit-test (`ledger.test.ts`) | pending |
| AC-017 | Preview writes nothing | integration-test | pending |
| AC-018 | Blocking rows → 409 | integration-test | pending |
| AC-019 | Re-import adds 0 rows | unit-test | pending |
| AC-020 | Retract excludes rows from the fold | unit-test | pending |
| AC-021 | No request path calls a provider | unit-test (mocked provider asserts no calls) | pending |
| AC-022 | known/stale/unavailable from limits | unit-test (`status.test.ts`) | pending |
| AC-023 | Unavailable never renders as 0.00 | unit-test (`render-money.test.tsx`) | pending |
| AC-024 | Partial total names the excluded tickers | unit-test | pending |
| AC-025 | No horizontal page scroll at 375px | e2e-test (weekly Playwright) | pending |
| AC-026 | M1 golden fixtures pass | unit-test (golden) | pending |
| AC-027 | M1 7-day real use | manual-check | pending |
| AC-028 | FIFO invariants hold | unit-test (property) | pending |
| AC-029 | M2 golden fixtures pass | unit-test (golden) | pending |
| AC-030 | AMIT adjustment is retractable | integration-test | pending |
| AC-031 | M3 FY income matches the tax statement | unit-test (golden) | pending |

Progress: 0/31 verified
