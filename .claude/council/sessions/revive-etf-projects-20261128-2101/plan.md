# Plan: Personal ETF tracker (fresh rebuild)
WIP = 1 milestone. Order within a milestone follows the dependencies listed.

| # | Story | Milestone | Depends on | Owner |
|---|---|---|---|---|
| U-1 | Rotate Alpha Vantage key; check GCP billing | — | — | User |
| U-3 | Name brokers; confirm host | M0 | — | User |
| 1 | US-001 Scaffold + `make check` | M0 | U-3 | agent |
| 2 | US-002 CI fast-forward + ruleset | M0 | 1 | agent (user sets ruleset) |
| 3 | US-003 Lite guard, routes and docs tests | M0 | 1 | agent |
| 4 | US-005 Golden harness | M0 | 1 | agent |
| 5 | US-004 Login + deploy + backup | M0 | 2 | agent |
| U-2 | M1 golden fixtures, hand-checked | M1 gate | 4 | User |
| 6 | US-006 Ledger + parsers | M1 | U-2 | agent |
| 7 | US-008 Market data + status | M1 | 6 | agent |
| 8 | US-007 Import preview/commit/retract | M1 | 6 | agent |
| 9 | US-009 Holdings screen | M1 | 7, 8 | agent |
| — | M1 done: golden + deploy + 7 days | M1 | 9 | User |
| 10 | US-010 FIFO lots + gains | M2 | M1 done, M2 fixtures | agent |
| 11 | US-011 AMIT adjustment | M2 | 10 | agent |
| 12 | US-012 Lots drawer | M2 | 10 | agent |
| 13 | US-013 Income by AU FY | M3 | M2 done, M3 fixtures | agent |

Health check at each milestone close: fix-commit ratio ≤25%, unhandled rows on real imports = 0, docs:code < 1:10.
