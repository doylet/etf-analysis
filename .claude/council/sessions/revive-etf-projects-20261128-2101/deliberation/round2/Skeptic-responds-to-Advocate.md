## Skeptic Response to Advocate

**Their position:** The screen should always render. Stale prices and estimated FX should be shown with as-of times and "stale" or "FX estimated" badges, never as zero or blank, and every figure should link to a provenance drawer.

**My response:** Modify

**Reasoning:**
We disagree less than the framing suggests. My Round 1 position already says the calc engine should return a `PriceUnavailable` state and the UI should show "stale/unknown". The Advocate rules out zero, blank and a silent fallback to today's rate, which are the same defects I found in `portfolio_service.py` (`prices.get(symbol, 0.0)`, FX `1.0`, current FX used for historical cost). So I accept graceful degradation in the UI. I keep fail-loud in the calc layer, and the line between the two matters. "Fail loud" means a money function can never quietly turn a missing input into a number. It does not mean the page crashes. My concern with the Advocate's version is that "estimated" and "stale" can drift back into silent defaults unless their limits are enforced in code rather than only shown in the UI. A badge in the provenance drawer that nobody opens does not protect the total at the top of the page. I can accept the Advocate's approach if these safeguards are in place:

1. **A typed status on every derived value.** The calc layer returns `Known | Stale(as_of) | Estimated(method, source_date) | Unknown(reason)`, never a bare Decimal for a price- or FX-dependent figure. The UI badges are rendered from this type, so a badge cannot be forgotten.
2. **Hard staleness bounds.** A last-known price is `Stale` only up to N trading days (for example 5). Past that it becomes `Unknown`. Nearest-day FX is `Estimated` only within ±3 business days, and past that the import is blocked. These numbers are constants that can only be changed in a protected file.
3. **Status propagates to totals.** If any part of a total is `Stale`, `Estimated` or `Unknown`, the total carries the worst status. An `Unknown` holding is left out of the sum, and the header says so explicitly, for example "Total excludes 1 holding (no price)". It is never summed as zero. The header badge appears at the same level as the total, not only in the drawer.
4. **Trade-date FX is settled at import, not degraded at render.** Use the broker's settlement amount first, then the exact-date rate, then a bounded nearest day stored with `fx_method=estimated` and shown in the import preview. Cost basis must not change because an FX feed was down on the day you looked at it.
5. **Golden fixtures test the degraded paths too.** There should be one fixture with a missing price, one with a weekend FX date and one past the staleness bound. Each one checks the status and the excluded-total wording, not just the happy-path numbers.

With these safeguards the Advocate's "always render, always show provenance" approach and my "never default silently" approach become a single rule. Values may degrade, but only in the open: the status is typed, bounded, carried up to every total and tested.
