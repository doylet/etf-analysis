## Skeptic Response to Craftsman

**Their position:** Executable checks are the only spec. A pure TypeScript `core/` is verified by golden fixtures taken from real broker statements, and one `make check` under 60 seconds runs pre-push and again in CI on `main`. Agents may change anything except the golden fixtures and the gate config, and changes to those need a `Golden-Change-Approved-By: <user>` commit trailer. If `main` goes red, the next agent fixes or reverts it.

**My response:** Modify

**Reasoning:**
Craftsman's version is better than my Round 1 rule in one place, and weaker in the place that matters. **What I concede:** blocking every commit that touches `src/calc/**` together with its tests is too blunt. It would punish normal test-first work, where a new case and the code that satisfies it belong in the same commit. It would also push agents into the kind of split commits that make the history unreadable, and it would bring back the approval overhead the user is trying to escape. The real thing to protect is narrower: **existing expected values and existing assertions.** New tests and new code together are fine. What must not happen without the user is editing or deleting an expected number, loosening a tolerance, adding a skip, deleting a test, or lowering a coverage threshold.

**Where Craftsman's design leaks (High):** the trailer is self-attested. In a no-PR, direct-to-main workflow the agent writes the commit message, so an agent that is "trying to get green" can type `Golden-Change-Approved-By: user` as easily as it can edit `expected.json`. A pre-push hook is also skipped with `--no-verify`, and CI on `main` only runs after the bad commit has already landed.

**What I need before I accept it, all cheap:**
1. **Agents cannot push to `main`.** They push to `agent/*` branches. A CI job runs `make check` on the rebased tip and fast-forwards `main` only if it is green. That is a merge queue without PRs, so the user's "merge straight to main, stay in sync" habit survives, and the user can still push directly.
2. **Unforgeable approval.** Golden-file and gate-config changes must come in a commit signed with the user's key, which agents never hold. Alternatively, CI checks `fixtures/golden/**` against a checksum manifest that only the user's signed commits can change. Drop the trailer.
3. **An append-only rule for tests, enforced mechanically.** CI diffs the test files and fails on removed or changed `expect`/assertion lines, new `.skip`/`.only`, tolerance changes, or threshold edits, unless the commit is signed by the user. Added lines pass.
4. **Replace my auto-revert with "red `main` freezes the queue".** With the fast-forward gate, `main` should almost never go red. If it does (flaky provider, clock), parallel agents auto-reverting each other is a revert storm. So the queue stops merging and the user gets one push notification.
5. **Keep Stryker or a periodic mutation run on `core/`.** That is the only check that catches the AI pattern of tests that execute code but assert nothing, which line coverage rewards.

With those five in place, Craftsman's single fast gate is the right shape, and I drop the stricter calc-plus-tests rule.
