## Advocate Final Position: Revive ETF projects without repeating the failure patterns

**Revised recommendation:** v1 is still built around one job, "Can I trust my numbers?", but the screens now arrive one milestone at a time instead of all together. M1 ships Import (preview plus a needs-attention list) and Holdings, showing quantity and market value with as-of and stale markers. M2 adds cost basis and gains to the same Holdings table, plus the lots view in the drawer. M3 adds Income. The calc layer fails loud. The UI degrades honestly, so it never crashes, never goes blank and never shows a missing value as 0.00. dashboard-v2 is a visual reference only, and a route allow-list (M0) keeps agents from adding screens.

**Concessions made:**
- **Screens follow the Strategist's milestone gates.** In Round 1 I asked for Import, Holdings and Income all in v1 at once. Now they arrive in sequence: Import and Holdings in M1, Income in M3. Building three screens in parallel is how the 14-widget sprawl began last time.
- **The provenance drawer arrives in stages.** It shows price/FX in M1, lots and cost adjustments in M2, and income source rows in M3. Each stage only shows data the golden tests already cover, so the drawer never explains a number nobody has verified.
- **No estimated FX** (conceded to the Skeptic). My Round 1 "FX estimated (nearest day)" label is gone. If the FX rate for a trade date is missing, the import flags the row in needs-attention. A missing current rate makes the value Unavailable. The ±3-business-day tolerance lives in the protected calc config, not in the UI.
- **Partial totals.** If any holding is Unavailable, the header total reads "Partial: 11 of 12 holdings" and lists the excluded ticker. Total gain % is hidden, because a percentage of a partial total misleads.
- **Moved to v1.1:** the mobile card view, the income bar chart (M3 ships a table), sortable/filter memory, holdings CSV export, and a full WCAG audit.
- **No separate dashboard screen.** Summary numbers go in the Holdings header.
- **I take no UX position on the merge mechanism.** I accept the Craftsman/Skeptic outcome: agents push to agent/* branches, CI fast-forwards main only when green, and protected test changes need the user's signed commit. My UI checks run inside the same `make check`.

**Non-negotiables:**
1. **Import preview, then Confirm. Nothing is saved before Confirm.** The preview shows counts by type, date range and currency, plus a needs-attention list of every row that was skipped, unparsed, has an unhandled type or is a duplicate, each with the raw row and a plain-language reason. Rows are never dropped silently. Without this list the 7-day broker-match check can't be judged. (M1)
2. **Re-import is safe.** Overlapping rows are deduplicated, and the preview says "N already imported, skipped". (M1)
3. **Every price- or FX-derived figure shows its status.** Fresh values show as-of time and source. Stale values show the last-known value, a "stale" text marker and the date (under the protected cutoff of 5 trading days). Past the cutoff, or with no data, the figure is Unavailable: an em dash with a reason, never 0.00 and never blank. A test asserts that an Unavailable value never renders as a number. (M1)
4. **Every monetary figure shows its currency.** AUD comes first, with the native currency as secondary text. Column headers say "(AUD)". No currency toggle in v1.
5. **Route allow-list test in M0.** The allowed routes are `/login`, `/import`, `/` (Holdings), `/income` (allowed from M3), `/settings`. CI fails on any other top-level route. Only the user can add a screen.
6. **Holdings is a semantic `<table>`.** It has `<th scope>` headers, right-aligned tabular numerals, and gain/loss marked with a +/- sign as well as colour. The drawer is keyboard-operable (Esc closes it, focus returns to the cell). This costs nothing if done from day one and is expensive to retrofit.
7. **No placeholder UI.** There is no nav entry, button or handler for anything unbuilt: no Modeling, no Tax, no `console.log` onExport. An empty state is real copy with one primary action ("Import a CSV from your broker").

**Implementation notes:**
- **Engine-to-UI contract** (Architect/Alchemist): every displayed value is `{status: "known"|"stale"|"unavailable", value?, currency, as_of?, source?, reason?}`. The UI renders exactly these three states and never computes money itself. A money-code lint blocks arithmetic on monetary fields in the frontend.
- **Status roll-up:** the header total takes the worst status among its components. Unavailable holdings are excluded and named. They are never summed as zero.
- **M1 screens:**
  - Import: broker auto-detected from headers, with a manual override. A preview table, a needs-attention section expanded by default when it isn't empty, and a confirm button whose count matches the preview exactly ("Import 51 rows"). After confirm, a toast: "Imported 51, skipped 2 (view)". An unknown file format shows the detected header row and saves nothing.
  - Holdings: columns Ticker, Market, Units, Price (native, as-of), Market value (AUD). The header shows total value plus "Prices as of …". Stale data gets a banner per market ("US prices last updated 3 days ago", with Retry). Skeleton rows while loading. A panel-level error leaves the rest of the page usable.
  - Drawer (M1 stage): price source and time, the FX rate and its date.
- **M2:** add Avg cost, Cost basis (AUD), Unrealised gain $ / % and realised gain to the header. The drawer gains lots (date, units, price, fees, trade-date FX, AUD cost, source file and row) and adjustments. AMIT is entered through a small manual COST_BASE_ADJ form with fields for ticker, FY, amount and note. The form goes through the same preview-and-confirm flow as imports.
- **M3:** Income table by holding (gross, withholding, franking where present, AUD at payment-date FX), grouped by AU financial year (Jul-Jun). DRP is shown as income plus a linked buy. The drawer shows source rows.
- **v2 reuse:** keep the sidebar and header layout, density, colour and type feel. Install only the shadcn primitives you need (table, button, sheet, dialog, toast, skeleton). Don't copy `components/ui` wholesale. No widget registry or adapter layer.
- **Small-screen floor before v1.1:** the table scrolls horizontally inside its own container with the Ticker column sticky, and the page itself has no horizontal scroll at 375px. The real card view comes in v1.1.
