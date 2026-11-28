## Advocate Position: Revive ETF projects without repeating the failure patterns

**Core recommendation:** Ship v1 as three screens built around one job: "Can I trust my numbers?" The screens are **Import**, **Holdings** (the home screen) and **Income**. Every figure on them should be traceable: click it and you see the trades, lots, FX rate and price behind it, with an "as of" date. Use dashboard-v2 only as a visual reference (layout, density, colour). Don't port its 5-screen nav or its components. Write the screen list into the repo as the UI scope fence, so agents can't add screens or widgets without the user's say-so.

**Key argument:**
Picture the user, alone, on a Sunday evening. They download a CSV from their AU broker and another from their US broker. They want one answer: what do I own, what is it worth in AUD, what have I gained, and what has it paid me? The old app never answered this with confidence. It had 14 widgets at 10-70% parity, and its numbers were wrong (double /100, broken cost basis). A wrong number on a pretty card does more harm than no card, because the user stops trusting everything else on the screen.

So the UX job for v1 is **trust, not breadth**. Here is the journey. The user drops in a CSV. A preview shows what was parsed: "42 trades, 9 dividends, 2 rows not understood". Nothing is saved until they confirm. They land on Holdings: one table, per-holding cost basis, market value, unrealised gain, in AUD with native currency shown beside it. The top line has totals and a "prices as of" timestamp. They check one row against their broker statement. They click the cost basis cell, a drawer shows the lots and FX rates used, and the number matches. That moment of checking a figure and finding it matches, every time, is what makes the app worth using.

dashboard-v2 already shows the look the user likes: sidebar, compact cards, Recharts. It also carries the trap. It has Modeling and Tax Reports in the nav, mock data, and placeholder onRefresh/onExport/onNew handlers (`App.tsx` logs to the console). Copying it in would bring back the scope creep on day one: empty screens that agents will try to "complete". Copy the visual language, not the screens.

**Risks if ignored:**
- **Trust collapse.** If the app shows numbers without provenance or freshness, the user can't tell a stale price or a wrong FX rate from a real loss. One wrong number they find themselves means they go back to the broker spreadsheet, and the app dies again.
- **Scope creep comes back through the UI.** If agents can see a Modeling or Tax nav item, or a widget registry, they will build it. Last time the UI surface (14 widgets, a widget adapter layer, SOLID widget factories) grew faster than working calculations.
- **Silent import failures.** CSV rows that fail to parse or get misclassified (DRP reinvestment, AMIT adjustments, fees, splits) and are dropped without a word give wrong holdings with no error shown. The user finds out months later, if ever.
- **Accessibility and mobile debt.** Financial tables built from Figma Make exports tend to be div soup. A plain semantic `<table>` with right-aligned tabular numerals is cheaper and works with a keyboard and a screen reader. Mobile should be a read-only glance (totals plus a list), not the full table squeezed down.

**Dependencies on other domains:**
- **Alchemist:** an import result that includes rejected and unclassified rows with reasons (never silently dropped), plus a lot/provenance model so any figure can be traced back to source rows.
- **Craftsman:** golden-file tests that cover the figures the UI shows (holdings, cost basis, gains, income in AUD), and a check that fails if a screen or route is added outside the scope-fence file.
- **Architect:** one API endpoint per screen that returns display-ready values plus provenance and as-of metadata. No widget framework, no adapter layer. Business math stays out of the frontend.
- **Strategist:** agreement that the v1 nav is exactly Import, Holdings, Income (plus Settings/login). Modeling and Tax have no nav entry and no placeholder.
- **Operator:** price and FX freshness exposed to the UI (last successful fetch time and source) so stale data can be shown instead of hidden.

---

## Appendix A: Journey map (journey-mapping skill)

**Persona:** The single owner-user. Financially literate and technical. Holds ASX ETFs through an AU broker and US-listed holdings through a US broker, and reports in AUD. They arrive task-focused and a little sceptical, because the last attempt gave wrong numbers. The job they're hiring the app for: "Tell me what I own, what it's worth and what it's paid me, correctly, without me keeping a spreadsheet."

**Entry points:**
- Direct URL or bookmark, then login (single user, long-lived session).
- First visit after deploy: an empty state that doubles as onboarding.
- Monthly or after a trade: the user has a new broker CSV, so they go straight to Import.
- Phone: a quick glance at total value and recent income (read-only).

```
[Bookmark/URL] --> [Login] --> [Holdings (home)]
                                   |  (empty) --> [Import CTA] --> [Upload] --> [Preview & confirm] --> [Holdings]
                                   |                                   |
                                   |                                   +--> [Rejected rows list] --> [Fix/skip] --> [Confirm]
                                   +--> [Click figure] --> [Provenance drawer: lots, FX, price, source rows]
                                   +--> [Income] --> [Dividends by month/holding, AUD + native]
[Phone] --> [Holdings glance: totals + list] (no editing)
```

**Happy path:**

| Step | Screen/View | User Action | System Response | User Emotion | Notes |
|---|---|---|---|---|---|
| 1 | Login | Signs in | Session persists for weeks | Neutral | Single user. No signup flow to build. |
| 2 | Holdings (empty) | Sees first-run state | "No holdings yet. Import a CSV from your broker." One primary button, with the supported brokers listed | Curious, oriented | The empty state is the onboarding. No sample/mock data. |
| 3 | Import | Picks broker + drops file | Parses on the server and shows a preview: counts by type (trades, dividends, other), date range, currency | Cautiously hopeful | Broker auto-detected from headers where possible, with a dropdown to override. |
| 4 | Import preview | Reviews rows | Table of parsed rows plus a "Needs attention" section (unparsed or ambiguous rows with reasons). Duplicates of already-imported rows are flagged and skipped by default | In control | Nothing is saved until Confirm. This is the main guard against wrong numbers. |
| 5 | Import preview | Clicks "Import 51 rows" | Commits, then toast: "Imported 51 rows. 2 skipped (see details)". Goes to Holdings | Relieved | The count on the button matches the preview count exactly. |
| 6 | Holdings | Scans table | Columns: Ticker, Market, Units, Avg cost, Cost basis (AUD), Market value (AUD), Unrealised gain $/%. Native currency shown smaller beneath. Header: total value, total gain, realised gain YTD, "Prices as of 28 Nov 16:10 AEST" | Confident | Right-aligned tabular numbers. Sign shown by colour plus a +/- character (not colour alone). |
| 7 | Holdings | Clicks a cost basis cell | Side drawer: lots (date, units, price, fees, FX rate on trade date, AUD cost), adjustments (DRP, AMIT), and the source CSV file and row numbers | Trust established | This is the delight moment and the reconciliation tool. |
| 8 | Income | Opens Income | Dividends by month (bar chart) and a table by holding: gross, withholding, franking (if present in the CSV), AUD at the payment-date FX | Satisfied | Financial-year selector (AU FY Jul-Jun) as the default grouping. |
| 9 | Return visit | Imports the next month's CSV | Overlapping rows from the previous import are de-duplicated automatically | Effortless | Re-importing a full-history CSV must be safe (idempotent). |

**Alternate paths:**
- *First-time vs returning:* first-time sees the empty state and Import CTA. Returning lands on populated Holdings, and the Import button moves to a secondary header position (the primary action on Holdings is reading, not importing).
- *Power user:* sortable columns, a remembered sort and market filter (AU / US / All) in local storage, a CSV export of the holdings table (a real handler, not a placeholder).
- *Mobile:* Holdings collapses to a summary header plus a card list (ticker, value, gain). The provenance drawer becomes a full-screen sheet. Import works on mobile but is not optimised for it.

**Error and edge paths:**

| Where | Failure | What the user sees | Recovery |
|---|---|---|---|
| Import | Unknown CSV format | "We don't recognise this file. Expected columns from [Broker A] or [Broker B]." Shows the detected header row | Pick the broker manually, or stop. Nothing saved. |
| Import | Some rows unparseable or unclassified (splits, transfers, corporate actions) | "Needs attention (3)" list with the raw row and the reason | Skip, or classify via a small set of choices. Skipped rows stay listed in import history. |
| Import | Sell exceeds units held (missing history) | Blocking warning: "Selling 100 VAS but only 60 held. Earlier trades may be missing." | Import the earlier CSV first, or confirm anyway with a persistent warning badge on that holding. |
| Holdings | Price fetch failed or is stale | Stale cells show the last-known value with a muted "stale" marker, and a banner: "US prices last updated 3 days ago" | Retry button. Never show zero or blank as a value. |
| Holdings | FX rate missing for a trade date | Holding flagged "FX estimated (nearest day)" in the drawer | Shown transparently. No silent fallback to today's rate. |
| Any | API error | Inline error in the affected panel, with the rest of the page still usable | Retry. Error text names what failed. |
| Any | Slow load | Skeleton rows matching the table layout | No spinner-only screens. |

**Friction and delight annotations:**
- **Friction:** Step 3, choosing a broker. *Mitigation:* auto-detect from headers, remember the last choice.
- **Friction:** Step 4, ambiguous corporate actions (DRP, AMIT). *Mitigation:* plain-language reasons and a short list of choices, never free-text JSON.
- **Friction:** Step 6, AUD vs native confusion. *Mitigation:* AUD is primary and native is secondary text. The column header says "(AUD)" explicitly. There is no global currency toggle in v1 (a toggle doubles the test surface).
- **Delight:** Step 7, the provenance drawer: "I can see exactly why this number is what it is."
- **Delight:** Step 9, re-importing is safe: "I just throw the whole CSV at it every month."
- **Delight:** the as-of timestamp: the user always knows how fresh the data is.

**Quality checks:** emotions annotated per step (yes), error paths per failing step (yes), empty state designed as onboarding (yes), mobile path (yes, as a read-only glance), entry points (yes), first-time vs returning (yes), friction mitigations (yes), delight moments (yes, 3).

---

## Appendix B: UI scope fence and v2 reuse rules (proportional, one file)

**`SCREENS.md` (or a constant in code)** is the single allowed list of routes: `/login`, `/import`, `/` (Holdings), `/income`, `/settings` (price/FX source status, logout). CI or a check fails if a new top-level route appears that isn't on the list. Adding a screen is a one-line change the user makes, not something an agent decides.

**Reuse from dashboard-v2 (visual reference only):**
- Keep: sidebar plus header layout pattern, card density, colour and typography feel, Recharts for the one income bar chart.
- Drop: the Modeling and Tax Reports screens and nav items, PortfolioMetrics mock cards, the placeholder Refresh/Export/New header actions (each header action must have a real handler or not exist), and the copied `components/ui` folder (48 files). Install fresh shadcn primitives on demand: table, card, button, sheet, dialog, toast, skeleton.
- No widget registry, widget adapter, or "MetricCard framework". Screens are plain components that render one API response.

**Non-negotiable UI acceptance criteria for v1 (each is a test or a manual check):**
1. Every monetary figure shows its currency, and every AUD figure derived from USD can be traced to the FX rate used.
2. Every price-derived figure shows an as-of time. Stale data is visibly marked, never zero or blank.
3. Import never saves without a preview, and never drops a row without listing it.
4. Holdings is a semantic `<table>` with header cells, works by keyboard (sortable headers are buttons), and meets WCAG AA contrast. Gain/loss is not conveyed by colour alone.
5. Mobile at 375px: no horizontal page scroll. Holdings is shown as a card list.
