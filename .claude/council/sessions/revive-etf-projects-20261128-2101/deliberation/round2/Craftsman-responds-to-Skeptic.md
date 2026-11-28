## Craftsman Response to Skeptic

**Their position:** Golden fixtures alone are not enough. The gate on `main` should also block any commit that changes calculation code (`src/calc/**`) together with its own tests or fixtures, and a red `main` should revert itself, so an agent can never move the code and the referee in the same step.

**My response:** Modify

**Reasoning:**
The Skeptic has the threat right, and my Round 1 left a gap. I protected `fixtures/golden/**` and the gate config, but an agent could still delete or loosen a hand-written assertion in `core/__tests__/lots.test.ts` in the same commit that changes `buildLots`. That is exactly the "agent passes its own tautology" loop that produced `48e70e4` and then `f95a88d`. But the Skeptic's mechanism, which blocks calc code and calc tests in the same commit, breaks the workflow we want. Every correct calc change *should* ship with a new test in the same commit, and the Skeptic's own table asks for a test-before-fix rule. If co-changes are banned, an agent has two options. It can land the test first (a red `main`, which the auto-revert then removes) or the code first (untested, the old failure). Or it learns to route every change through user approval, which brings back the review overhead the user does not want. Agents follow the path of least resistance, so the guardrail has to make the correct path the easy one. So I would block *weakening*, not co-change, using three cheap checks inside the same `make check`:

1. **Expected values are append-only.** This covers `fixtures/golden/**` and a small `core/__tests__/invariants.property.test.ts`. Adding a new scenario or invariant is allowed. Editing or deleting an existing one fails without a `Golden-Change-Approved-By:` trailer, which only the user adds.
2. **The parent commit's tests must still pass.** When a commit touches `core/**`, the gate also runs the test files from `main`'s previous commit against the new code (`git show HEAD~1:core/__tests__/...` into a temp directory, then run vitest, which takes about 5 seconds). An agent can add or tighten tests freely. Weakening a test does not help it, because the old version still has to pass. The trailer is the only override.
3. **A test-count ratchet on `core/`.** The number of assertions may not go down without the trailer. A one-line JSON baseline, updated by the gate itself, keeps this from becoming noise.

The agent can then make a calc change together with its new test in one small commit, and has no way to rewrite the referee. On auto-revert, I agree in a narrower form. Rebasing onto `main` and running the gate before every push should make a red `main` rare. When CI does go red, it reverts only the offending commit, and only if that commit is still `HEAD`. Then it notifies the user. If other sessions have already landed on top, CI freezes deploys and the next agent's first task is the fix, which avoids revert storms across parallel sessions. One addition from my side: every new rule has to run inside `make check` and stay under 60 seconds. A guardrail that lives only in `CLAUDE.md` prose, or that needs a separate human step for routine work, decays the same way the old `pytest.ini` 80% gate did.

**Concrete gate addition (in `scripts/guard.ts`, run by `make check`):**
```
if diff touches core/**:
  run tests from HEAD~1:core/__tests__ against working tree   # weakening check
  fail if assertion count < .guard/baseline.json              # ratchet
if diff modifies/deletes lines in fixtures/golden/** or invariants.property.test.ts:
  require trailer "Golden-Change-Approved-By: <user>"         # append-only oracle
```
