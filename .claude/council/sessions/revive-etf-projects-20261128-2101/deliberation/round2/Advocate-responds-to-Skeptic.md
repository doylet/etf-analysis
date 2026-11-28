## Advocate Response to Skeptic

**Their position:** A missing price or FX rate must never be replaced by a default (0, 1.0, "latest"). The calculation code raises an error or returns an explicit unavailable state, so a wrong AUD number can never look plausible.

**My response:** Modify

**Reasoning:**
We disagree less than the framing suggests. The Skeptic's own failure-mode table already says "return a `PriceUnavailable` state and show stale/unknown in the UI", and my Round 1 already said "never show zero or blank as a value". The split we should agree on is this: **fail loud in the calculation layer, degrade honestly in the UI.** The calc engine has no numeric defaults anywhere. Each price-derived figure comes back as a typed result, `Known(value, as_of, source)` or `Unavailable(reason)`. The engine never invents a number. The screen still renders: one holding without a price must not blank the whole Holdings page or show a 500, because then the user can't even see the 11 holdings that are fine. On the user's side, an exception and a silent default fail the same way. Either way they stop trusting the app.

I'm conceding two things to the Skeptic. (1) **No "estimated" money figures in v1.** In Round 1 I proposed "FX estimated (nearest day)". I'm withdrawing that. A trade-date FX rate comes from the broker's settlement amount or from the previous business day's published rate, with the rule written down and the date shown in the provenance drawer. If neither exists, the lot is `Unavailable`, the import preview lists it under "Needs attention", and the affected cost basis shows "FX missing" instead of a number. (2) **Totals must not pretend to be complete.** If any component is unavailable, the header total is labelled "Partial: 11 of 12 holdings priced" and leaves out the unknown one. It never adds it in as zero. Gain % is not shown for a partial total.

What stays non-negotiable for me: a last-known price that is *honestly stale* is still a real number with a real date. Showing "A$8,412 · price as of 25 Nov (3 days old)" with a stale marker is true and useful. Hiding it is not more correct, it's just less informed. So staleness is a display state on a `Known` value, with a hard cutoff (for example 5 trading days). After that cutoff the value becomes `Unavailable` and shows as "No price". The UI never computes or substitutes a value itself. It only renders the three states it is given: fresh, stale with an as-of date, or unavailable with a reason.

**Proposed shared contract (small, testable, cheap for agents to follow):**

| Calc result | Holdings cell shows | Header total | Test |
|---|---|---|---|
| `Known`, fresh | value + as-of in header | included | golden fixture |
| `Known`, stale (under the cutoff) | value + "stale · 25 Nov" marker (text, not colour alone) | included; banner "US prices last updated 3 days ago" + Retry | fixture with an old price date |
| `Unavailable(reason)` | "No price" / "FX missing" with the reason in a tooltip/drawer | excluded; total labelled "Partial (11 of 12)" and gain % hidden | fixture with a missing price/FX |
| Import row with no FX source | listed under "Needs attention"; not saved silently | n/a | importer test |

A lint/grep rule for money code (no `.get(x, 0)`, no `return 1.0`, no `or 0`) and a UI test that checks no monetary cell ever renders `0.00` for an `Unavailable` result enforce both sides with no extra process.
