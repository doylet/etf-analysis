## Strategist Response to Advocate

**Their position:** v1 is three screens built around trust: Import (preview, with a needs-attention list and nothing saved until confirm), Holdings (home), and Income by AU financial year. Every figure opens a provenance drawer showing lots, FX and source rows. A route allow-list fences the UI scope, and accessibility and a 375px mobile card view are acceptance criteria.

**My response:** Modify

**Reasoning:**
We disagree less than the framing suggests. My v1 also ends with Income, as a table in M3. The real question is what goes into each milestone, not whether Income ships. Most of Advocate's additions are cheap correctness tools, not scope. Here is how I'd place each one:

- **Import preview with a needs-attention list.** Take it into M1 as a Must. M1 needs an import path anyway. A dry-run parse that lists every rejected or unclassified row is the cheapest guard against wrong numbers I've seen in this council. It turns silent data loss, which is the failure that killed trust last time, into something I can see. It costs around S on top of the parser.
- **Route allow-list.** Take it into M0. It's one constant plus one CI check, and it enforces mechanically what I proposed as a rule ("no screens outside the open milestone"). It gives the highest scope-control return per line of anything on the table.
- **Provenance drawer.** Take it in, but in stages and not "on every figure" from day one. In M1 it shows the price, its as-of time and source, and the FX rate. In M2 it adds lots and FX on cost basis, which is where it earns its keep: it's how I'll reconcile against the broker statement. In M3 it shows the source rows behind income. The drawer has to render data the API already returns for the golden tests. If it needs its own calculation path, it gets cut.
- **Income by AU financial year.** Stays in M3, gated like the others. Grouping by financial year is free once the ledger exists.
- **Semantic table, currency labels, stale markers.** Accept these as defaults, not as features. They cost about the same as div soup.
- **Formal WCAG AA audit and a dedicated mobile card view.** Defer both to v1.1. For one user on a desktop-first reconciliation tool, a responsive table with no horizontal scroll is enough at 375px. A second layout doubles the UI test surface for a phone glance I haven't shown I need.

What I won't give up is the milestone gate. All three screens can exist by the end of v1, but they arrive one at a time, each behind its golden test and a week of real use. Building Import, Holdings and Income in parallel, each with its own drawer, is how we got 14 widgets at 10-70% parity last time.

**Net effect on scope:** about +1 S-sized block across M0-M1 (preview, allow-list, as-of drawer). In return it removes a whole class of silent-failure bugs, which is a good trade. The mobile and accessibility polish (about 1 M block) moves out of v1.

| Advocate item | Strategist placement | MoSCoW |
|---|---|---|
| Route allow-list + CI check | M0 | Must |
| Import preview, confirm before save, needs-attention list | M1 | Must |
| Re-import dedupe | M1 | Must (raised from Should) |
| As-of timestamp, stale markers, currency labels | M1 | Must (default, ~0 cost) |
| Provenance drawer: price/FX | M1 | Should |
| Provenance drawer: lots/FX on cost basis | M2 | Must |
| Provenance drawer: income source rows | M3 | Should |
| Income by AU FY with bar chart | M3 | Must (table) / Could (chart) |
| Semantic table, keyboard-sortable, not colour-only | M1 | Must (default) |
| Dedicated mobile card view | v1.1 | Won't (v1) |
| Formal WCAG AA audit | v1.1 | Could |
| Sell-exceeds-holdings blocking warning | M1 | Must |
