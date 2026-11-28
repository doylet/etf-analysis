## Craftsman Final Position: Reviving the ETF tracker without repeating the old failures

**Revised recommendation:**
Executable checks are still the only spec. The golden fixtures from real broker statements define v1, and one fast gate (`make check`, under 60s) decides what reaches `main`. Two things change from Round 1, both taken from the Skeptic. First, enforcement moves out of the agent's own machine. Agents push to `agent/*` branches, and CI fast-forwards `main` only when the gate is green. That still uses no PRs and keeps the user's merge-to-main flow. Second, the override for protected changes is the user's **signed commit**, not a text trailer. The gate's real job is to stop tests getting *weaker*, not to forbid code and tests changing together. A calc change should land in one small commit with its own new test.

TypeScript strict end to end is still my preference for the stack, because one toolchain means one gate. If the Architect lands on Python core plus TS UI, my conditions are the same as in Round 1: one `make check` covering both halves, and a generated API contract.

**Concessions made:**
- **Pre-push hooks and trailers are not the enforcement point.** The Skeptic is right that an agent can skip `--no-verify` or type `Golden-Change-Approved-By:` itself. The hook stays as a fast local convenience. CI on `agent/*` is the authority, and the protected-path override needs a commit signed with the user's key, which the agent does not hold. I gave up "agents merge straight to main". I kept "no PR ceremony", because CI does the fast-forward with no human review step.
- **No auto-revert.** I proposed reverting only when the bad commit is still HEAD. With CI as the only writer to `main`, a red `main` should almost never happen, so if it does the cause is the gate or the environment, not one commit. A red `main` freezes the fast-forward queue and deploys and notifies the user. The next agent task is the fix. Reverts across parallel sessions cost more than they save.
- **Wide ledger row in M1, behaviour gated by milestone.** I accept the Alchemist/Strategist split. The full row shape (price, fees, currency, trade-date FX, dedupe key, raw-row lineage, event-type enum incl. DRP/AMIT/SPLIT) is captured in M1. Each calc arrives one milestone at a time, with its golden scenarios. So my frozen list of 8 golden scenarios becomes three batches: M1 = 01, 05 (DRP qty), 07 (split qty), and re-import dedupe; M2 = 02, 03, 06, 08; M3 = 04 plus DRP income. The Strategist deferred the SPLIT handler, so 07 becomes a **must-fail-loudly** fixture in M1 until its handler exists. The Alchemist wants SPLIT quantity effects in M1, and that is a scheduling call I leave to them. Either way the fixture exists from M1.
- **Mutation testing stays informative but is now scheduled.** It runs weekly in CI on `core/` only, plus before each milestone is marked done. A surviving-mutant report on a golden-covered function is a bug to fix, but it does not block `main`. It is too slow to sit inside the 60s gate.
- **Coverage threshold matters less.** The parent-test replay and the assertion ratchet do more against weak AI tests than a 95% line target. I keep the threshold on `core/` but would drop it before I drop either of those.
- **UI scope.** I accept the Advocate/Strategist sequencing (Import + Holdings in M1, provenance drawer in M2, Income in M3, mobile cards, charts and WCAG audit in v1.1). From the quality side I only ask that each screen ships with the tests listed below, not that more screens ship.

**Non-negotiables:**
1. **One gate, one command, under 60s, run by CI on every `agent/*` push.** `main` moves only by CI fast-forward from a green commit. Deploys come only from `main`. If the gate gets slower than 60s, a test moves to the weekly job. The budget does not grow.
2. **The referee cannot get weaker without the user's signature.** Golden `expected.json` values, invariants, staleness limits, gate/CI config, lint config and thresholds are append-only. Editing or deleting existing values, loosening tolerances, adding `.skip`/`.only`, or lowering thresholds needs a commit signed by the user's key. CI checks this against an allowed-signers file that is itself protected.
3. **Parent tests replay against new code.** Any commit touching `core/**` also runs `main`'s current `core/` tests against the new code. The assertion count on `core/` can only go up.
4. **Money and status are types, not conventions.** `Money` carries currency in integer minor units (or decimal) and cannot be added across currencies. `Ratio` is formatted once, at the UI edge. Every price- or FX-dependent value is `Known(value, asOf, source) | Stale(value, asOf, source) | Unavailable(reason)`. There is no `Estimated` in v1, following the Advocate's concession to the Skeptic. The worst status rolls up to totals. An `Unavailable` holding is left out of the sum, and the total is labelled `Partial (N of M)` with gain % hidden.
5. **Fail loudly in the calc layer.** An event type with no handler, an unknown CSV column, or a missing trade-date FX causes an import error listed in the needs-attention preview. It is never silently dropped and never defaulted to 0.
6. **Small diffs.** The gate fails above 1,000 changed non-lockfile, non-fixture lines per commit and warns above 400.
7. **Docs budget.** One `README.md` and one `CLAUDE.md` (no more than 150 lines). No `specs/`, no constitution, no agent persona files in the repo. A test enforces the file allow-list for `*.md`, so a new markdown file outside it fails the gate.

**Implementation notes:**

*Repo layout (M0, locked by a lint rule):*
```
core/            pure TS: money.ts, status.ts, ledger.ts, lots.ts, income.ts, value.ts
import/          one parser per broker -> LedgerRow[]
server/          thin HTTP + DB glue
web/             UI (v2 used as visual reference only)
fixtures/golden/<NN-scenario>/{input.csv, prices.json, fx.json, expected.json}
.guard/          baseline.json (assertion count), allowed_signers, protected.txt, limits.json
scripts/guard.ts the weakening checks below
```
The lint import-boundary rule says `core/` may not import `fs`, `http`, the DB, `web/` or `Date.now`. "As of" is always passed in.

*Type sketch (load-bearing):*
```ts
type Currency = 'AUD' | 'USD';
type Money<C extends Currency = Currency> = { readonly minor: bigint; readonly ccy: C } & { __brand: 'Money' };
type Ratio = number & { __brand: 'Ratio' };            // 0.0123, formatted only in web/format.ts
type Valued<T> =
  | { kind: 'known';   value: T; asOf: IsoDate; source: string }
  | { kind: 'stale';   value: T; asOf: IsoDate; source: string }
  | { kind: 'unavailable'; reason: string };
type LedgerEventType = 'BUY' | 'SELL' | 'DIV' | 'DRP' | 'COST_BASE_ADJ' | 'SPLIT' | 'FX';
// handlers: Record<LedgerEventType, Handler | 'unimplemented'>  -> 'unimplemented' throws ImportError
```

*`scripts/guard.ts` (runs inside `make check` and again in CI):*
```
base = merge-base(HEAD, origin/main)
if diff(base..HEAD) touches protected.txt paths with modified/deleted lines
   or adds .skip/.only/.todo in core/**  or lowers numbers in limits.json/coverage config:
     require every such commit to verify against .guard/allowed_signers   (CI only; local = warn)
if diff touches core/**:
     checkout base:core/__tests__ + base:fixtures into tmp; run vitest against HEAD src   # replay
     fail if assertion count < .guard/baseline.json; CI rewrites baseline on fast-forward
fail if non-lockfile/non-fixture changed lines > 1000 in any commit
fail if any *.md outside {README.md, CLAUDE.md, fixtures/**/NOTES.md} exists
```

*CI (one workflow file, protected):* on push to `agent/*`, run `make check`. If it is green and `origin/main` is an ancestor, fast-forward `main` and deploy. If it is not an ancestor, mark it "rebase needed" and do nothing. The agent rebases and pushes again, which keeps parallel sessions in sync with `main` as the user wants. On red `main`, a freeze flag blocks the fast-forward job until a green commit lands. A weekly job runs Stryker on `core/` and Playwright smoke.

*Tests added by this round, on top of Round 1 Appendix A:*
- `core/__tests__/status.test.ts`: the worst status rolls up; `Unavailable` is left out of the sum; `Partial (N of M)` count is correct; staleness limits are read from `.guard/limits.json` (5 trading days price, ±3 business days FX).
- `core/__tests__/ledger.test.ts`: every `LedgerEventType` either has a handler or throws; a table-driven test fails when a new enum member has neither. Re-import dedupe uses the dedupe key.
- `web/__tests__/render-money.test.tsx`: no `Unavailable` value ever renders as `0.00`, `$0` or `-`. It renders the reason text. This is the Advocate's lint backed by a test.
- `web/__tests__/routes.test.ts` (M0): the route list equals an allow-list, so a new screen needs a protected-file change. This is the structural stop on "14 widgets".
- `fixtures/golden/07-split/`: an M1 fixture that expects `ImportError('SPLIT unimplemented')` until its handler milestone. It is then replaced by a user-signed commit with real expected numbers.
- `guard.test.ts`: the guard itself is tested (weakened assertion caught, unsigned golden edit caught, `.skip` caught) so the referee does not rot silently.

*User-only inputs (blocking M1 done):* 2 to 3 real CSVs per broker plus broker-reported holdings, cost base and dividend totals. The user's SSH signing key goes in `allowed_signers`. Fixtures stay in a private repo or are anonymised.
