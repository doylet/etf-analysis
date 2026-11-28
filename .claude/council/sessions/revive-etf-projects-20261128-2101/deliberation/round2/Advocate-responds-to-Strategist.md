## Advocate Response to Strategist

**Their position:** Build one thin vertical slice at a time behind gated milestones. M0 is a skeleton with login. M1 is CSV import and one Holdings table that matches the broker statement to the cent. M2 adds cost basis and gains. M3 adds a dividend income table. Each milestone opens only after the previous one passes its golden test and has had 7 days of real use. dashboard-v2 is a reference for 2 screens, and Modeling and Tax are Won't-have.

**My response:** Modify

**Reasoning:**
I accept the Strategist's sequencing. My three screens were a picture of v1 when it is finished, not the first thing to build, and they line up with the milestones. Import and Holdings arrive in M1 and Income arrives in M3. The drawer and the mobile layout should follow the same gates, so I'm dropping "all of it in v1 at once". Two of my items still have to ship in M1, because without them the Strategist's own finish line ("matches my broker statement, used for 7 days") can't be checked by a person.

The first is the **import preview with the needs-attention list**. Picture the Sunday evening again. The user drops in the AU CSV, Holdings shows 60 VAS, and the statement says 100. The golden test passes on the anonymised fixture, but the real file had a transfer-in row the parser didn't recognise and dropped without a word. Without a list of skipped rows, the user can't tell a parser gap from a calculation bug. That turns the 7-day trial into debugging, which is how the 30 fix commits happened last time. The preview is one table plus a "Needs attention (n)" list. It's an S-sized task, and it's the parser's own error output, not a new feature.

The second is **"prices as of" and stale markers** on M1 Holdings. M1 introduces live prices and FX. A stale price that looks current is the failure most likely to make the user stop trusting the app.

Everything else moves to a later milestone:
- **Provenance drawer:** moves to M2. Lots and trade-date FX only exist from M2, and there the drawer is the reconciliation tool for the cost basis golden test. In M1, clicking Units opens a plain list of the source transactions. That's the same component with fewer columns.
- **Mobile card view:** moves to v1.1. M1 only needs no horizontal page scroll, so a table that scrolls inside its own container on a phone is acceptable.
- **Income by AU financial year:** stays in M3 as the Strategist's table, with FY as the default group-by. That's a sort key, not a screen.
- **Summary cards:** go in the Holdings header (3-4 numbers), not on a separate Dashboard screen. That keeps the nav at Import, Holdings, Income.

Two things are non-negotiable, and both cost almost nothing. The **route allow-list** is one constant plus one test, and it enforces the Strategist's Won't-have list mechanically. Without it, a Modeling nav item is one agent run away. The **semantic `<table>`** with tabular numerals and +/- signs (not colour alone) is cheaper than div soup, and the agents' first draft won't rewrite it later.

On the Strategist's question: yes, Holdings plus an Import screen plus one Income table is enough to retire the spreadsheet. That holds only if Import is a real screen with a preview, not a bare upload button.

### Revised UI per milestone

| Milestone | Screens / UI | UX acceptance (manual check or test) |
|---|---|---|
| M0 | `/login`, an empty Holdings page with an Import CTA, the route allow-list constant and its test | Nav shows only the allowed routes. The test fails on any route outside the list. |
| M1 | `/import` (upload, parsed counts, needs-attention list, confirm, re-import dedupe), Holdings table plus 3-4 header totals, "prices as of" time, stale markers, Units click opens the source-transaction list | No row is dropped without being listed. No price shows as 0 or blank. Every money figure has a currency label. Semantic table, keyboard-sortable. |
| M2 | Cost basis and gain columns, provenance drawer (lots, fees, trade-date FX, source file and row, manual adjustment rows) | Any cost basis cell can be traced to its lots and FX rate in at most 1 click. |
| M3 | `/income`: table by holding and month, AU FY default group-by, gross / withholding / franking / AUD at payment-date FX, DRP shown as dividend plus buy | Totals match the annual tax statement. |
| v1.1 | Mobile card list, one income bar chart, allocation | 375px glance view |

**What I conceded:** the three-screen v1 is no longer a single delivery. The drawer moves to M2, mobile cards and charts move to v1.1, and there's no separate dashboard screen.

**What stays:** import preview with a list of rejected rows (M1), as-of and stale markers (M1), the route allow-list (M0), and a semantic, accessible table (M1).
