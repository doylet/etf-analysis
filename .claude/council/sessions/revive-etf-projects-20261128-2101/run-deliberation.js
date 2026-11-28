// Canonical deliberation workflow for agentic-council (all themes).
// The engine writes a per-session copy of this file with the single line marked
// "ENGINE REPLACES THIS LINE" rewritten to a literal `INPUT` object, then runs
// THAT copy via the Workflow tool's `scriptPath` (no `args` parameter). Passing
// large nested payloads through the runtime `args` global proved unreliable
// (roster.skillContent, interviewTranscript); injecting literals is deterministic.
// Everything below the INPUT line is invoked byte-for-byte unchanged.
//
// INPUT contract:
//   sessionDir          absolute path to $SESSION_DIR (must exist, with deliberation/round{1,2,3}/)
//   workspace           absolute workspace path
//   idea                the idea under deliberation
//   contextBlock        PROJECT_CONTEXT block text
//   interviewTranscript interview transcript (or topic summary)
//   pairingRules        $CHALLENGE_RULES text from the theme ("organic" or themed rules)
//   roster              [{ name, agentType, model, color, skillContent }]
//   rounds              3 (default) | 1 for position-only invocations (quick-style, guided gate)
//   maxPairs            max tension pairs (default 4)
//   challengeModel      model tier for Round 2 challenge agents (null → each member's own model)
//   guidedFeedback      user feedback injected into pairing (guided mode, second invocation)
//   startAtRound        1 (default) | 2 to resume from pairing using round1 files on disk
//   surveyModel         model tier for the shared codebase-survey agent (cheap tier recommended)
//   designTemplate      reserved; "engine" = the engine's design.md section layout
//   scribePath          optional absolute path to render-session.py; when set, agents
//                       rerun the live session page after saving their round files

export const meta = {
  name: 'council-deliberation',
  description: 'Council deliberation: parallel positions, tension-pair challenges, convergence, synthesis',
  phases: [
    { title: 'Survey', detail: 'one agent maps the codebase for all members to share' },
    { title: 'Position', detail: 'all members write positions in parallel' },
    { title: 'Pairing', detail: 'judge selects 2-4 tension pairs from positions' },
    { title: 'Challenge', detail: 'pair members rebut each other' },
    { title: 'Converge', detail: 'all members write final positions' },
    { title: 'Synthesis', detail: 'conductor persona writes design.md' },
  ],
}

const INPUT = {"sessionDir": "/home/user/etf-analysis/.claude/council/sessions/revive-etf-projects-20261128-2101", "workspace": "/home/user/etf-analysis", "idea": "Recommend the best way to revive the etf-analysis and etf-portfolio-daashboard-v2 projects as a fresh single-user hosted portfolio tracker (AU ASX + US holdings, broker CSV imports, AUD/USD; v1 = holdings & market value, cost basis & gains, dividend income), built mostly by autonomous AI agents with guardrails, while mitigating the prior failure patterns: architecture churn, AI-generated volume outpacing working features, docs/spec overhead ~equal to code, 30/74 fix commits, wrong portfolio calculations, scope creep to 14 widgets at 10-70% parity.", "contextBlock": "PROJECT_CONTEXT:\n  workspaces: /home/user/etf-analysis (old: FastAPI + pandas analytics ~26k py lines, Celery/Redis, SQLite/BigQuery, Next.js 16 frontend/v1 ~13.5k TS, docs/ and specs/ ~24.6k md lines, .specify/ spec-kit, .github/agents/), /home/user/etf-portfolio-daashboard-v2 (Figma Make export, React + shadcn/ui + Recharts, 5 screens Dashboard/Holdings/Income/Modeling/Tax with mock data, no package.json)\n  claude_md: none\n  key_evidence: git log of etf-analysis (74 commits 2025-12-06..12, 30 fix commits, SOLID architecture added and removed same day, calc bugs: double /100, cost basis), docs/WIDGET-FEATURE-GAPS-CONSOLIDATED.md (10-70% parity), docs/ARCHITECTURE_SUMMARY.md, src/services/portfolio_service.py, src/repositories/, migrations/add_orders_table.py, docs/multi-currency-implementation.md\n  user_preferences: does not use PRs; merge to main directly; keep branches in sync with main; parallel agent sessions must stay synced with main.\n  decision_context: The user will start a FRESH repo. The question is how to build it so it does not fail the same way. Keep recommendations proportional: a single-user personal app. Avoid recommending heavy process; the prior failure was partly process/doc overhead.", "interviewTranscript": "## Round 1\n\n**Q:** What should the revived app mainly do for you?\n**A:** Both, tracking first.\n\n**Q:** How much of the old code are you willing to give up?\n**A:** Fresh start.\n\n**Q:** Where do your actual transactions come from today?\n**A:** Broker CSV exports.\n\n**Q:** How do you want AI coding agents involved this time?\n**A:** Autonomous with guardrails.\n\n## Round 2\n\n**Q:** Which brokers and markets are your holdings in?\n**A:** AU broker with ASX ETFs, plus US-listed holdings.\n\n**Q:** Which numbers must be correct before v1 counts as done?\n**A:** Holdings and market value; cost basis and gains; dividend income. (Returns/TWR and tax figures excluded from v1.)\n\n**Q:** Who will use the app, and where should it run?\n**A:** Just me, hosted.\n\n**Q:** Language preference?\n**A:** Council decides.\n\n\n# Interview Summary: Revive ETF projects without repeating prior failure patterns\n\n## Core Intent\nA single-user, hosted portfolio tracker for AU (ASX, AUD) and US-listed (USD) holdings, fed by broker CSV exports. v1 must show correct holdings/market value, cost basis with realised/unrealised gains, and dividend income. Analysis features (simulation, optimisation) come later, one at a time.\n\n## Key Decisions Made\n- Purpose: tracking first, analysis later.\n- Fresh repo. Old Python calc logic may be ported only after verification. dashboard-v2 is a visual reference.\n- Data input: broker CSV exports (AU broker + US broker), multi-currency AUD/USD.\n- v1 done = holdings & market value, cost basis & gains, dividend income. TWR/MWR and CGT reporting are out of v1.\n- Hosting: just me, hosted, simple login.\n- AI workflow: autonomous agents with guardrails (must pass tests/checks before merging to main; user does not use PRs).\n\n## Prior failure patterns to mitigate (evidence from etf-analysis git history)\n- Architecture rewritten ~5 times in 6 days (Streamlit \u2192 shadcn \u2192 adapters \u2192 SOLID \u2192 removed SOLID \u2192 refactor phases).\n- 74 commits, 30 of them fixes; commits of 60\u201388k lines; 16 commits from Copilot agent PRs.\n- ~24.6k lines of specs/docs vs ~26k Python + 13.5k TS; spec-kit + constitution v1.0\u21921.3.1 in a week; 9 agent definitions.\n- Wrong financial numbers (double /100, cost basis reconstruction).\n- Scope creep: 14 widgets at 10\u201370% feature parity after rewrites.\n\n## Open Questions for Deliberation\n- Stack: TypeScript-only vs Python core + React UI (user deferred to council).\n- What guardrails make unattended agents safe (tests, golden files, diff-size limits, architecture lock)?\n- How to verify financial correctness (golden datasets from real broker statements; AU-specific rules like AMIT cost-base adjustments, DRP).\n- FX handling: trade-date FX vs current FX for AUD reporting of USD holdings.\n- Price data source reliability (yfinance is unofficial).\n- How much of v2's UI to reuse, and how to stop UI work from expanding scope.\n- How to cap process/documentation overhead.\n\n## Perspective Relevance Scores\n| Perspective | Score (0-5) | Rationale |\n|---|---|---|\n| Strategist | 5 | Scope control and a hard v1 finish line are the core problem |\n| Craftsman | 5 | Guardrails for autonomous agents, test strategy for calc correctness |\n| Skeptic | 5 | Failure-mode analysis of the previous attempt and of autonomous agents |\n| Architect | 4 | Stack decision, minimal architecture that won't churn |\n| Alchemist | 4 | CSV ingestion, multi-currency, cost-basis data model |\n| Advocate | 3 | Minimal useful UI; how to reuse v2 without scope growth |\n| Operator | 3 | Cheap single-user hosting, CI gates (overlaps Craftsman) |\n| Guardian | 2 | Personal financial data, single user |\n| Others | 0-1 | Not relevant |\n", "pairingRules": "organic: select 2-4 tension pairs from direct contradictions, resource conflicts, priority clashes, or trade-off surfaces in Round 1 positions; focus on tensions whose resolution would meaningfully change the design.", "roster": [{"name": "Strategist", "agentType": "agentic-council:Strategist", "model": "opus", "color": "#facc15", "skillContent": "---\nname: mvp-scoping\ndepartment: \"strategist\"\ndescription: \"Use when defining minimum viable scope for a product or feature launch. Covers MoSCoW prioritization, value-effort matrix analysis, MVP cut-line definition, and phased roadmap planning. Do not use for quantified feature comparison (use impact-estimation) or measurement instrumentation (use analytics-design).\"\nversion: 1\ntriggers:\n- \"MVP\"\n- \"scope\"\n- \"priority\"\n- \"phase\"\n- \"launch\"\n- \"v1\"\n- \"minimum viable\"\n- \"cut scope\"\n- \"roadmap\"\n---\n\n# MVP Scoping\n\n## Purpose\n\nDefine the smallest viable scope that delivers maximum learning and value, using MoSCoW prioritization and value-effort analysis to draw a clear MVP cut line.\n\n## Scope Constraints\n\nAnalyzes proposed features and requirements to produce prioritized scope recommendations. Does not make implementation decisions, estimate engineering timelines with precision, or commit resources. Scoping outputs are advisory and require stakeholder validation.\n\n## Inputs\n\n- Full list of proposed features and capabilities\n- Target users and their primary jobs-to-be-done\n- Timeline or launch constraints\n- Team capacity (number of developers, available time)\n- Key assumptions to validate\n- Business goals or success criteria\n\n## Input Sanitization\n\nNo user-provided values are used in commands or file paths. All inputs are treated as read-only analysis targets.\n\n## Procedure\n\n### Progress Checklist\n- [ ] Step 1: Features enumerated\n- [ ] Step 2: MoSCoW classification applied\n- [ ] Step 3: Effort estimated\n- [ ] Step 4: Value/impact estimated\n- [ ] Step 5: Value-effort matrix plotted\n- [ ] Step 6: MVP cut line defined\n- [ ] Step 7: Phased roadmap planned\n\n### Step 1: Enumerate All Proposed Features\n\n- List every feature, capability, and requirement mentioned\n- Break large features into independently shippable increments\n- Include both functional features and non-functional requirements (performance, security, accessibility)\n- Note the source of each request (user research, stakeholder, assumption, competitive parity)\n\n### Step 2: Apply MoSCoW Classification\n\nFor each feature, classify:\n- **Must have** \u2014 Without this, the product doesn't work or solve the core problem. Launch blocker.\n- **Should have** \u2014 Important but the product is usable without it. Ship soon after launch.\n- **Could have** \u2014 Nice to have, improves experience but not essential. Include if time permits.\n- **Won't have (this time)** \u2014 Explicitly out of scope for this phase. Documented for future.\n\nDecision test: \"If we launched without this, would users still get value from the core use case?\"\n\n### Step 3: Estimate Effort for Each Feature\n\nUse T-shirt sizing:\n- **XS** \u2014 Less than half a day. Trivial change, well-understood.\n- **S** \u2014 Half day to one day. Small feature, low complexity.\n- **M** \u2014 Two to three days. Moderate complexity, some unknowns.\n- **L** \u2014 One week. Significant feature, multiple components.\n- **XL** \u2014 Two or more weeks. Large feature, many unknowns, high complexity.\n\nFlag any estimates with high uncertainty for spike/prototype first.\n\n### Step 4: Estimate Value/Impact for Each Feature\n\nRate each feature:\n- **High** \u2014 Directly enables the core use case or removes a major friction point. Users would choose this product because of it.\n- **Medium** \u2014 Improves the experience meaningfully. Users would notice if it were missing.\n- **Low** \u2014 Polish or convenience. Users wouldn't choose or reject the product based on this.\n\nInclude rationale for each rating tied to user needs or business goals.\n\n### Step 5: Plot Value-Effort Matrix\n\nArrange features into four quadrants:\n\n```\n  High Value \u2502\n             \u2502  Strategic Bets    Quick Wins\n             \u2502  (High value,      (High value,\n             \u2502   High effort)      Low effort)\n  \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u253c\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n             \u2502  Avoid             Fill-ins\n             \u2502  (Low value,       (Low value,\n             \u2502   High effort)      Low effort)\n             \u2502\n             \u2514\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n               High Effort \u2190\u2500\u2500\u2192 Low Effort\n```\n\n- **Quick Wins** (high value, low effort) \u2014 Do first\n- **Strategic Bets** (high value, high effort) \u2014 Plan carefully, consider phasing\n- **Fill-ins** (low value, low effort) \u2014 Include if time permits\n- **Avoid** (low value, high effort) \u2014 Cut from MVP\n\n### Step 6: Define the MVP Cut Line\n\n- Start with all Must Haves (these are non-negotiable)\n- Add Quick Wins (high value, low effort)\n- Evaluate Strategic Bets for phased inclusion (can the first phase be smaller?)\n- Total the effort and compare against available capacity\n- Adjust until the MVP fits within timeline constraints\n- Everything below the cut line becomes v1.1 or v2\n\n### Step 7: Plan Phased Roadmap\n\n- **v1 (MVP):** [Features above the cut line] \u2014 [Timeline]\n- **v1.1 (Fast Follow):** [Should haves and remaining quick wins] \u2014 [Timeline]\n- **v2 (Next Major):** [Strategic bets and could haves] \u2014 [Timeline]\n- **Future:** [Won't haves and speculative features] \u2014 No timeline\n\nInclude milestones and key decision points between phases.\n\n> **Compaction resilience**: If context was lost during a long session, re-read the Inputs section to reconstruct the feature list and constraints, check the Progress Checklist for completed steps, then resume from the earliest incomplete step.\n\n## Output Format\n\n### MoSCoW Table\n\n| Feature | MoSCoW | Effort | Value | Quadrant | Phase |\n|---------|--------|--------|-------|----------|-------|\n| ... | Must | S | High | Quick Win | v1 |\n| ... | Should | M | Medium | Fill-in | v1.1 |\n| ... | Could | XL | High | Strategic Bet | v2 |\n| ... | Won't | L | Low | Avoid | Future |\n\n### Value-Effort Matrix\n\n```\n[Visual diagram with features plotted in quadrants]\n```\n\n### MVP Feature Set (v1)\n\n- [ ] Feature A (Must, S)\n- [ ] Feature B (Must, M)\n- [ ] Feature C (Should, XS) \u2014 Quick Win\n- **Total estimated effort:** [sum]\n- **MVP cut line rationale:** [why these features and not others]\n\n### Phase Roadmap\n\n| Phase | Features | Effort | Milestone | Decision Point |\n|-------|----------|--------|-----------|----------------|\n| v1 | ... | ... | Launch | Validate core assumption |\n| v1.1 | ... | ... | ... | Review user feedback |\n| v2 | ... | ... | ... | Evaluate expansion |\n\n## Handoff\n\n- Hand off to impact-estimation if quantified RICE scoring is needed to resolve prioritization ties between features.\n- Hand off to analytics-design if the MVP requires measurement instrumentation to validate key assumptions.\n\n## Quality Checks\n\n- [ ] All proposed features enumerated (nothing forgotten)\n- [ ] MoSCoW classification justified with user-need rationale\n- [ ] Effort estimates use consistent T-shirt sizing\n- [ ] Value ratings tied to specific user needs or business goals\n- [ ] Value-effort matrix plotted with all features\n- [ ] MVP cut line is explicitly defined and justified\n- [ ] Phased roadmap includes milestones and decision points\n- [ ] Won't-haves are documented (not just deleted)\n\n## Evolution Notes\n<!-- Observations appended after each use -->\n"}, {"name": "Craftsman", "agentType": "agentic-council:Craftsman", "model": "opus", "color": "#a78bfa", "skillContent": "---\nname: \"testing-strategy\"\ndepartment: \"craftsman\"\ndescription: \"Use when designing test plans for new features or improving existing test coverage. Covers test pyramid design, coverage targets, quality gates, and test file specifications. Do not use for codebase pattern audits or convention enforcement (use pattern-analysis).\"\nversion: 1\ntriggers:\n- \"test\"\n- \"testing\"\n- \"unit test\"\n- \"integration test\"\n- \"e2e\"\n- \"coverage\"\n- \"CI\"\n- \"quality gate\"\n- \"regression\"\n- \"TDD\"\n---\n\n# Testing Strategy\n\n## Purpose\n\nDesign comprehensive test strategies with test pyramid coverage, test file structure, and quality gates.\n\n## Scope Constraints\n\n- Covers test plan design, pyramid layering, coverage targets, and CI quality gates.\n- Does not cover codebase pattern auditing or convention enforcement \u2014 hand off to pattern-analysis.\n- Does not cover architectural decisions about system boundaries \u2014 hand off to architect department.\n\n## Inputs\n\n- Feature description and scope\n- Existing test infrastructure (framework, runner, coverage tools)\n- CI/CD pipeline details (if relevant)\n- Existing test conventions in the codebase\n- Coverage targets or requirements (if any)\n\n## Input Sanitization\n\nNo user-provided values are used in commands or file paths. All inputs are treated as read-only analysis targets.\n\n## Procedure\n\n### Progress Checklist\n\n- [ ] Step 1: Audit existing test infrastructure\n- [ ] Step 2: Identify testable units\n- [ ] Step 3: Design test pyramid\n- [ ] Step 4: Write test specifications\n- [ ] Step 5: Define coverage targets\n- [ ] Step 6: Plan quality gates\n\n### Step 1: Audit Existing Test Infrastructure\n\n- Test framework (Jest, Vitest, Playwright, Cypress, etc.)\n- Test runner and configuration\n- Coverage tools (Istanbul, c8, etc.)\n- CI integration (GitHub Actions, etc.)\n- Existing test patterns (file location, naming, describe/it structure)\n- Existing mocking patterns (jest.mock, vi.mock, MSW, etc.)\n\n### Step 2: Identify Testable Units\n\nFrom the feature, extract:\n- **Pure functions and utilities** \u2014 deterministic, no side effects, easiest to test\n- **Data transformations** \u2014 input/output mapping, validation logic\n- **API handlers/endpoints** \u2014 request/response contracts, error handling\n- **UI components** \u2014 render output, interaction behavior, state changes\n- **Integration points** \u2014 database queries, external API calls, file I/O\n- **Business logic** \u2014 rules, calculations, conditional flows\n\n### Step 3: Design the Test Pyramid\n\n```\n        /  E2E  \\        <- Few: critical user paths only (expensive, slow)\n       /----------\\\n      / Integration \\    <- Some: cross-boundary, API contracts, DB queries\n     /----------------\\\n    /    Unit Tests     \\ <- Many: fast, isolated, 80%+ of test count\n   /--------------------\\\n```\n\n- **Unit tests (base):** Fast, isolated, test one thing. Target 80%+ of total test count.\n- **Integration tests (middle):** Cross-boundary tests. Database interactions, API contracts, service-to-service.\n- **E2E tests (top):** Critical user paths only. Expensive to write and maintain, keep count low.\n\n### Step 4: Write Test Specifications\n\nFor each layer, specify:\n\n| Layer | Test File | Test Cases | Mocks Needed | Priority |\n|-------|-----------|------------|--------------|----------|\n| Unit | ... | ... | ... | ... |\n| Integration | ... | ... | ... | ... |\n| E2E | ... | ... | ... | ... |\n\nFor each test case:\n- **Location:** Follow existing convention (co-located `__tests__/`, top-level `tests/`, or `.test.ts` suffix)\n- **Description:** `describe('ModuleName', () => { it('should ...') })` format\n- **Key assertions:** What exactly are we verifying?\n- **Mock strategy:** What to mock (external deps), what to keep real (internal logic)\n- **Edge cases:** Boundary values, empty inputs, error conditions\n\n### Step 5: Define Coverage Targets\n\n- **Line coverage:** Pragmatic target (70-90%, not 100%)\n- **Branch coverage:** Focus on critical paths and business logic branches\n- **Not worth testing:** Glue code, framework boilerplate, simple pass-through, type-only files\n- **Must test:** Business rules, data transformations, error handling, security-sensitive code\n\n### Step 6: Plan Quality Gates\n\n- **Pre-commit:**\n  - Lint (ESLint, Biome)\n  - Type check (tsc --noEmit)\n  - Affected unit tests (if tooling supports)\n- **CI pipeline:**\n  - Full test suite\n  - Coverage threshold check\n  - Build verification\n- **Manual review checklist:**\n  - [ ] New business logic has unit tests\n  - [ ] Error paths are tested\n  - [ ] No snapshot tests for logic (only for stable UI)\n  - [ ] Mocks don't hide real bugs\n  - [ ] Test descriptions read as documentation\n\n> **Compaction resilience:** If context is compacted mid-task, check the Progress Checklist for completed steps, re-read this Procedure section, and continue from the next incomplete step.\n\n## Handoff\n\n- If pattern inconsistencies are discovered in test file structure or naming conventions, hand off to **pattern-analysis** for a full codebase convention audit.\n- If test boundaries reveal unclear architectural boundaries or service decomposition issues, hand off to **architect department** for structural analysis.\n\n## Output Format\n\n### Test Pyramid Summary\n\n| Layer | Count | Run Time | Mock Strategy |\n|-------|-------|----------|---------------|\n| Unit | ... | ... | ... |\n| Integration | ... | ... | ... |\n| E2E | ... | ... | ... |\n\n### Test Specifications\n\nFor each test file:\n\n```\nFile: src/__tests__/feature.test.ts\nLayer: Unit\n\ndescribe('FeatureName')\n  it('should handle the happy path')\n    - Input: ...\n    - Expected: ...\n  it('should handle invalid input')\n    - Input: ...\n    - Expected: throws/returns error\n  it('should handle edge case')\n    - Input: ...\n    - Expected: ...\n\nMocks: ExternalService (return mock data)\n```\n\n### Coverage Targets\n\n| Category | Target | Rationale |\n|----------|--------|-----------|\n| Business logic | 90%+ | Core value, must be correct |\n| API handlers | 80%+ | Contract compliance |\n| UI components | 70%+ | Render + key interactions |\n| Utilities | 90%+ | Pure functions, easy to test |\n| Glue/config | Skip | Not worth testing |\n\n### Quality Gate Checklist\n\n- [ ] Pre-commit hooks configured\n- [ ] CI runs full test suite\n- [ ] Coverage thresholds enforced\n- [ ] New code has corresponding tests\n\n## Quality Checks\n\n- [ ] Every business logic function has a unit test spec\n- [ ] Critical user paths have integration tests\n- [ ] At least 1 E2E test for the main happy-path flow\n- [ ] Mock strategy documented and doesn't hide real bugs\n- [ ] Test file locations follow existing project conventions\n- [ ] Edge cases and error paths included in test specs\n- [ ] Coverage targets are pragmatic (not aspirational 100%)\n\n## Evolution Notes\n<!-- Observations appended after each use -->\n"}, {"name": "Skeptic", "agentType": "agentic-council:Skeptic", "model": "opus", "color": "#f87171", "skillContent": "---\nname: failure-mode-analysis\ndepartment: \"skeptic\"\ndescription: \"Use when systematically identifying failure scenarios for proposed features and infrastructure changes. Covers component enumeration, failure mode discovery, cascade analysis, mitigation design, monitoring signals, and rollback planning. Do not use for security threat modeling (use threat-model) or input boundary testing (use edge-case-enumeration).\"\nversion: 1\ntriggers:\n- \"failure\"\n- \"error\"\n- \"crash\"\n- \"downtime\"\n- \"resilience\"\n- \"availability\"\n- \"recovery\"\n- \"rollback\"\n- \"degradation\"\n- \"timeout\"\n- \"retry\"\n---\n\n# Failure Mode Analysis\n\n## Purpose\nSystematically identify failure scenarios for proposed features and design mitigations that maintain system resilience.\n\n## Scope Constraints\n\nAnalyzes system architecture, dependency graphs, and infrastructure configurations for failure scenarios. Does not modify infrastructure, execute chaos tests, or access production systems. Limited to design-time failure identification and mitigation planning.\n\n## Inputs\n- Feature or infrastructure change being analyzed\n- System architecture (services, databases, APIs, third-party dependencies)\n- Current reliability requirements (SLA/SLO targets)\n- Existing monitoring and alerting setup\n\n## Input Sanitization\n\nNo user-provided values are used in commands or file paths. All inputs are treated as read-only analysis targets.\n\n## Procedure\n\n### Step 1: List System Components\nEnumerate all components involved: services, databases, APIs, third-party dependencies, caches, queues, CDNs, DNS, and any shared infrastructure.\n\n### Step 2: Enumerate Failure Modes Per Component\nFor each component, systematically consider:\n\n- **Network failures**: Timeout, DNS resolution failure, TLS handshake failure, connection reset, packet loss\n- **Data failures**: Corruption, inconsistency between stores, migration errors, schema drift, encoding issues\n- **Resource exhaustion**: Memory leak, CPU saturation, connection pool exhaustion, disk full, file descriptor limits\n- **Dependency failures**: Third-party API down, rate limited, schema change, authentication revoked, region outage\n- **State failures**: Race conditions, stale cache serving wrong data, split-brain in distributed systems, phantom reads\n\n### Step 3: Assess Cascade Potential\nMap the failure tree: if component X fails, what else breaks? Identify single points of failure and shared dependencies. Determine blast radius for each failure mode.\n\n### Step 4: Design Mitigations\nFor each failure mode, define:\n\n- **Graceful degradation**: What functionality survives? What's the user experience during failure?\n- **Retry strategy**: Exponential backoff with jitter, circuit breaker thresholds, max retry limits\n- **Fallback behavior**: Cached data, default values, error states, read-only mode\n- **Recovery procedure**: Automatic vs manual recovery, estimated time to recovery, data reconciliation steps\n\n### Step 5: Define Monitoring Signals\nFor each failure mode, specify the metric, log pattern, or alert that detects it. Include detection latency \u2014 how quickly will you know?\n\n### Step 6: Plan Rollback Strategy\nDefine rollback approach: feature flags for instant disable, database rollback scripts, deployment rollback procedure, data cleanup if needed.\n\n### Progress Checklist\n- [ ] Step 1: System components listed\n- [ ] Step 2: Failure modes enumerated per component\n- [ ] Step 3: Cascade potential assessed\n- [ ] Step 4: Mitigations designed\n- [ ] Step 5: Monitoring signals defined\n- [ ] Step 6: Rollback strategy planned\n\n> **Compaction resilience**: If context was lost during a long session, re-read the Inputs section to reconstruct what system is being analyzed, check the Progress Checklist for completed steps, then resume from the earliest incomplete step.\n\n## Output Format\n\n### Failure Mode Table\n\n| Component | Failure Mode | Severity | Cascade Risk | Mitigation | Monitoring Signal |\n|---|---|---|---|---|---|\n| [Component] | [What fails] | Critical/High/Medium/Low | [What else breaks] | [Specific mitigation] | [Metric/alert] |\n\n### Cascade Diagram\n```\n[Component A fails]\n  \u251c\u2500\u2500 [Component B] \u2014 degraded (uses cached data)\n  \u251c\u2500\u2500 [Component C] \u2014 down (hard dependency)\n  \u2502   \u2514\u2500\u2500 [Component D] \u2014 down (depends on C)\n  \u2514\u2500\u2500 [Component E] \u2014 unaffected (independent)\n```\n\n### Rollback Checklist\n- [ ] Feature flag to disable: [flag name]\n- [ ] Database rollback: [migration name / script]\n- [ ] Deployment rollback: [procedure]\n- [ ] Data cleanup: [steps if needed]\n- [ ] Communication: [who to notify]\n\n## Handoff\n\n- Hand off to threat-model if security vulnerabilities are discovered during failure analysis.\n- Hand off to operator/observability-design if monitoring gaps require comprehensive observability planning.\n\n## Quality Checks\n- [ ] Every external dependency has failure analysis\n- [ ] Cascade paths are fully mapped with blast radius\n- [ ] Mitigations don't introduce new failure modes\n- [ ] Monitoring covers detection of each identified failure\n- [ ] Rollback strategy is defined and tested\n- [ ] Recovery time estimates are documented\n\n## Evolution Notes\n<!-- Observations appended after each use -->\n"}, {"name": "Architect", "agentType": "agentic-council:Architect", "model": "opus", "color": "#60a5fa", "skillContent": "---\nname: \"codebase-context\"\ndepartment: \"architect\"\ndescription: \"Use when analyzing an existing codebase for architecture, tech stack, conventions, and infrastructure. Covers project structure mapping, data model discovery, integration point cataloging, and constraint identification. Do not use for schema changes (use schema-design) or API contract definition (use api-design).\"\nversion: 1\ntriggers:\n- \"codebase\"\n- \"context\"\n- \"architecture\"\n- \"infrastructure\"\n- \"tech stack\"\n- \"project structure\"\n---\n\n# Codebase Context\n\n## Purpose\n\nAnalyze the existing codebase and produce a comprehensive context briefing covering architecture, data model, patterns, and constraints. This output becomes shared context for ALL council agents \u2014 it is the foundation every other skill builds on.\n\n## Scope Constraints\n\n- Produces read-only analysis; does not modify any project files.\n- Covers architecture, data model, conventions, infrastructure, and integrations.\n- Does not design new schemas or API contracts \u2014 hand off to schema-design or api-design.\n\n## Inputs\n\n- Project root directory ($WORKSPACE)\n- Any existing CLAUDE.md or project documentation\n- Package manifests (package.json, pyproject.toml, Cargo.toml, etc.)\n- Configuration files (tsconfig.json, next.config.js, .env.example, etc.)\n\n## Input Sanitization\n\nNo user-provided values are used in commands or file paths. All inputs are treated as read-only analysis targets.\n\n## Procedure\n\n### Progress Checklist\n<!-- Track completion across compaction boundaries -->\n- [ ] Step 1: Read Project Configuration\n- [ ] Step 2: Map Directory Structure\n- [ ] Step 3: Identify Core Architectural Patterns\n- [ ] Step 4: Map the Existing Data Model\n- [ ] Step 5: Catalog Key Conventions\n- [ ] Step 6: Note Infrastructure Constraints\n- [ ] Step 7: Identify Integration Points\n\n### Step 1: Read Project Configuration\n\nRead CLAUDE.md, package.json (or equivalent), tsconfig, and any config files at the project root. Extract framework, language version, key dependencies, and build tooling.\n\n### Step 2: Map Directory Structure\n\nList top-level directories and identify their purposes. Recurse one level into key directories (src/, app/, lib/, components/, etc.) to understand the organizational pattern.\n\n### Step 3: Identify Core Architectural Patterns\n\nDetermine the routing approach (file-based, config-based), data fetching strategy (SSR, SSG, CSR, RSC), state management solution, and component patterns (atomic, feature-based, etc.).\n\n### Step 4: Map the Existing Data Model\n\nRead database schema files, migration history, or ORM models. List tables, their relationships, key entities, and access control policies (e.g., RLS policies for Supabase).\n\n### Step 5: Catalog Key Conventions\n\nIdentify naming conventions (camelCase vs snake_case, file naming), file structure patterns, import conventions (barrel exports, path aliases), and error handling patterns used throughout the codebase.\n\n### Step 6: Note Infrastructure Constraints\n\nDocument hosting platform, database type and version, auth provider, CDN configuration, edge function usage, environment variable patterns, and deployment pipeline.\n\n### Step 7: Identify Integration Points\n\nCatalog external APIs, webhooks, third-party services, and any inter-service communication patterns. Note authentication methods for each integration.\n\n> **Compaction resilience**: If context was lost during a long session, re-read the Inputs section to reconstruct what system is being analyzed, check the Progress Checklist for completed steps, then resume from the earliest incomplete step.\n\n## Handoff\n\n- If the analysis reveals schema issues, inconsistencies, or new entity requirements, recommend loading architect/schema-design.\n- If the analysis reveals API surface gaps, endpoint inconsistencies, or missing contracts, recommend loading architect/api-design.\n\n## Output Format\n\n```markdown\n# Context Briefing\n\n## Tech Stack\n- **Framework**: [name + version]\n- **Language**: [name + version]\n- **Database**: [type + provider]\n- **Auth**: [provider + method]\n- **Hosting**: [platform]\n- **Key Dependencies**: [list with versions]\n\n## Directory Structure\n```\n[tree output with annotations]\n```\n\n## Architectural Patterns\n- **Routing**: [approach]\n- **Data Fetching**: [strategy]\n- **State Management**: [solution]\n- **Component Pattern**: [style]\n\n## Data Model\n| Entity | Key Fields | Relationships |\n|--------|-----------|---------------|\n| ...    | ...       | ...           |\n\n[ASCII relationship diagram if complex]\n\n## Conventions\n1. [Convention with example]\n2. [Convention with example]\n3. [Convention with example]\n\n## Infrastructure Constraints\n- [Constraint and implication]\n- [Constraint and implication]\n\n## Integration Points\n| Service | Purpose | Auth Method |\n|---------|---------|-------------|\n| ...     | ...     | ...         |\n\n## Warnings / Tech Debt\n- [Known issue or constraint that affects design decisions]\n```\n\n## Quality Checks\n\n- [ ] No hardcoded file paths \u2014 all paths are relative to $WORKSPACE\n- [ ] All 7 process areas are covered in the output\n- [ ] At least 3 conventions are identified and documented with examples\n- [ ] Tech stack versions are specified (not just names)\n- [ ] Data model section includes relationships, not just entity lists\n- [ ] Integration points include auth methods\n- [ ] Warnings section flags any constraints that would affect new feature design\n\n## Evolution Notes\n<!-- Observations appended after each use -->\n"}, {"name": "Alchemist", "agentType": "agentic-council:Alchemist", "model": "opus", "color": "#818cf8", "skillContent": "---\nname: schema-evaluation\ndepartment: \"alchemist\"\ndescription: \"Use when evaluating or designing data warehouse schemas for analytical workloads. Covers star schemas, snowflake schemas, data vault, OBT patterns, grain definition, SCD strategies, normalization trade-offs, and data contracts between producers and consumers. Do not use for pipeline orchestration or ETL flow design (use pipeline-design).\"\nversion: 1\ntriggers:\n- \"schema\"\n- \"data model\"\n- \"warehouse\"\n- \"dimension\"\n- \"fact table\"\n- \"SCD\"\n- \"grain\"\n- \"normalization\"\n- \"data vault\"\n- \"star schema\"\n- \"snowflake schema\"\n- \"data contract\"\n- \"slowly changing\"\n---\n\n# Schema Evaluation\n\n## Purpose\n\nEvaluate and design data warehouse schemas for analytical workloads. Covers star schemas, snowflake schemas, data vault, and One Big Table (OBT) patterns. Assesses grain definition, normalization trade-offs, slowly changing dimension strategies, and data contracts between producers and consumers.\n\n## Scope Constraints\n\nReads schema definitions, DDL, ERDs, data dictionaries, and query patterns for analysis. Does not execute queries, modify databases, or manage pipeline orchestration.\n\n## Inputs\n\n- Business domain and key entities (e.g., e-commerce: orders, products, customers)\n- Analytical queries the schema must support (e.g., \"revenue by product category by month\")\n- Data volume estimates (row counts, growth rate)\n- Source systems and their update patterns (CDC, full refresh, event stream)\n- Existing schema (if evaluating rather than designing from scratch)\n\n## Input Sanitization\n\nNo user-provided values are used in commands or file paths. All inputs are treated as read-only analysis targets.\n\n## Procedure\n\n### Progress Checklist\n- [ ] Step 1: Define the grain\n- [ ] Step 2: Identify facts and dimensions\n- [ ] Step 3: Choose a modeling approach\n- [ ] Step 4: Design SCD strategy\n- [ ] Step 5: Define data contracts\n- [ ] Step 6: Validate against query patterns\n- [ ] Step 7: Document the schema\n\n### Step 1: Define the Grain\n\nIdentify the grain of each fact table \u2014 what does one row represent? A single transaction? A daily snapshot? A session event? The grain determines everything downstream. Document the grain as a clear English sentence: \"One row = one order line item\" or \"One row = one daily active user per product.\"\n\n### Step 2: Identify Facts and Dimensions\n\nSeparate measurable facts (revenue, quantity, duration, count) from descriptive dimensions (customer, product, date, geography). For each:\n- **Facts:** Data type, aggregation method (SUM, AVG, COUNT DISTINCT), nullability\n- **Dimensions:** Cardinality, hierarchy levels, whether it changes over time (SCD candidate)\n\n### Step 3: Choose a Modeling Approach\n\nEvaluate which pattern fits the requirements:\n- **Star schema** \u2014 Simple, fast queries, denormalized dimensions. Best for straightforward BI with a known query pattern.\n- **Snowflake schema** \u2014 Normalized dimensions for storage efficiency and consistency. Best when dimensions are large or shared across many facts.\n- **Data vault** \u2014 Hub, link, satellite pattern for auditability and flexibility. Best when source systems change frequently or full history is required.\n- **One Big Table (OBT)** \u2014 Fully denormalized single table. Best for small teams, simple analytics, or when query simplicity outweighs storage concerns.\n\nDocument the chosen approach and the reasoning behind it.\n\n### Step 4: Design Slowly Changing Dimension Strategy\n\nFor each dimension that changes over time, specify the SCD type:\n- **Type 1** \u2014 Overwrite. No history. Simple, but you lose the old value.\n- **Type 2** \u2014 Add new row with effective dates. Full history, but increases row count and query complexity.\n- **Type 3** \u2014 Add column for previous value. Limited history (only one prior value), but simple to query.\n- **Type 6** \u2014 Hybrid (1+2+3). Current value column plus history rows. Best of both but most complex.\n\nDocument which SCD type applies to each changing attribute and why.\n\n### Step 5: Define Data Contracts\n\nFor each source-to-warehouse interface, specify the contract:\n- Schema expectations (required fields, data types, allowed values)\n- Freshness SLA (how soon after source update must the warehouse reflect it?)\n- Quality thresholds (max null rate, uniqueness constraints, referential integrity)\n- Breaking change policy (how are schema changes communicated and handled?)\n\n### Step 6: Validate Against Query Patterns\n\nTest the proposed schema against the required analytical queries:\n- Can each query be answered with at most 2-3 joins?\n- Are the most common filters (date, category, status) on dimension keys?\n- Is the grain appropriate \u2014 not too fine (wasteful) or too coarse (lossy)?\n- Are aggregate tables or materialized views needed for high-frequency dashboards?\n\n### Step 7: Document the Schema\n\nProduce a complete schema specification with DDL, relationships, and usage notes.\n\n> **Compaction resilience**: If context was lost during a long session, re-read the Inputs section to reconstruct what system is being analyzed, check the Progress Checklist for completed steps, then resume from the earliest incomplete step.\n\n## Handoff\n\n- Hand off to pipeline-design if the evaluation reveals ETL/ELT orchestration or data flow architecture needs.\n- Hand off to guardian/compliance-review if schema design surfaces data governance, PII handling, or regulatory compliance concerns.\n\n## Output Format\n\n```markdown\n# Schema Evaluation: [Domain/Project Name]\n\n## Grain Definitions\n\n| Fact Table | Grain (one row = ...) | Estimated Rows | Growth Rate |\n|------------|----------------------|----------------|-------------|\n| ...        | ...                  | ...            | ...         |\n\n## Entity Relationship Summary\n\n```\n[ASCII diagram showing fact and dimension relationships]\n```\n\n## Modeling Approach\n\n**Chosen:** [Star / Snowflake / Data Vault / OBT]\n**Rationale:** [1-2 sentences]\n\n## Fact Tables\n\n### fct_[name]\n| Column | Type | Description | Aggregation |\n|--------|------|-------------|-------------|\n| ...    | ...  | ...         | SUM/AVG/... |\n\n## Dimension Tables\n\n### dim_[name]\n| Column | Type | Description | SCD Type |\n|--------|------|-------------|----------|\n| ...    | ...  | ...         | 1/2/3    |\n\n## Slowly Changing Dimensions\n\n| Dimension | Attribute | SCD Type | Rationale |\n|-----------|-----------|----------|-----------|\n| ...       | ...       | ...      | ...       |\n\n## Data Contracts\n\n| Source \u2192 Target | Freshness SLA | Quality Checks | Breaking Change Policy |\n|-----------------|---------------|----------------|----------------------|\n| ...             | ...           | ...            | ...                  |\n\n## Query Validation\n\n| Query Pattern | Tables Involved | Join Count | Performance Notes |\n|---------------|----------------|------------|-------------------|\n| ...           | ...            | ...        | ...               |\n```\n\n## Quality Checks\n\n- [ ] Every fact table has a clearly stated grain in plain English\n- [ ] Facts and dimensions are properly separated \u2014 no business logic in fact tables\n- [ ] SCD strategy is specified for every dimension attribute that changes\n- [ ] Data contracts define freshness SLA, schema expectations, and quality thresholds\n- [ ] The schema supports all required analytical queries with minimal joins\n- [ ] Cardinality estimates are documented for key dimensions\n- [ ] Surrogate keys vs natural keys decision is documented and consistent\n- [ ] Indexing strategy is defined for common filter and join columns\n\n## Evolution Notes\n<!-- Observations appended after each use -->\n"}, {"name": "Advocate", "agentType": "agentic-council:Advocate", "model": "opus", "color": "#4ade80", "skillContent": "---\nname: journey-mapping\ndepartment: \"advocate\"\ndescription: \"Use when mapping complete user journeys through multi-step flows, onboarding sequences, or feature workflows. Covers entry points, happy paths, alternate paths, error states, friction analysis, and delight opportunities. Do not use for individual component interaction specs (use interaction-design).\"\nversion: 1\ntriggers:\n- \"user flow\"\n- \"journey\"\n- \"onboarding\"\n- \"experience\"\n- \"workflow\"\n- \"entry point\"\n- \"happy path\"\n- \"user story\"\n- \"persona\"\n---\n\n# Journey Mapping\n\n## Purpose\n\nMap complete user journeys with entry points, states, emotions, and decision points to ensure features serve real user needs.\n\n## Scope Constraints\n\nReads feature descriptions, user stories, and existing screen documentation for journey analysis. Does not modify files or execute code. Does not access user analytics data or production systems directly.\n\n## Inputs\n\n- Feature description or user story\n- Target user persona (or enough context to infer one)\n- Existing screens/views if modifying an existing flow\n- Any known constraints (platform, auth requirements, data dependencies)\n\n## Input Sanitization\n\nNo user-provided values are used in commands or file paths. All inputs are treated as read-only analysis targets.\n\n## Procedure\n\n### Progress Checklist\n- [ ] Step 1: Identify the user persona\n- [ ] Step 2: Define entry points\n- [ ] Step 3: Map the happy path\n- [ ] Step 4: Map alternate paths\n- [ ] Step 5: Map error and edge paths\n- [ ] Step 6: Identify friction points\n- [ ] Step 7: Design delight moments\n\n### Step 1: Identify the User Persona\n\n- Who is this for?\n- What is their context (new user, power user, admin)?\n- What job are they hiring this feature to do?\n- What is their emotional state when they arrive (frustrated, curious, task-focused)?\n\n### Step 2: Define Entry Points\n\nHow does the user discover or arrive at this feature:\n- Direct navigation (sidebar, menu)\n- Deep link / URL\n- Notification or alert\n- Search result\n- Redirect from another flow\n- First-time onboarding prompt\n\n### Step 3: Map the Happy Path\n\nWalk through step by step:\n\n| Step | Screen/View | User Action | System Response | User Emotion | Notes |\n|------|-------------|-------------|-----------------|--------------|-------|\n| 1 | ... | ... | ... | ... | ... |\n\nFor each step capture:\n- What does the user see?\n- What action do they take?\n- What feedback do they receive?\n- What emotion do they feel? (confident, confused, delighted, anxious, neutral)\n\n### Step 4: Map Alternate Paths\n\n- **First-time user vs returning user** \u2014 different onboarding needs, remembered preferences\n- **Power user shortcuts** \u2014 keyboard shortcuts, bulk actions, saved presets\n- **Mobile vs desktop** \u2014 layout differences, touch vs pointer, reduced screen real estate\n\n### Step 5: Map Error and Edge Paths\n\n- What happens when something fails (API error, validation failure)?\n- Empty states (no data yet) \u2014 what does the user see and do?\n- Permission denied \u2014 clear messaging and recovery path\n- Network failure mid-flow \u2014 data preservation, retry strategy\n- Timeout or slow response \u2014 loading states, skeleton screens\n\n### Step 6: Identify Friction Points\n\nWhere users might:\n- Hesitate (unclear next action)\n- Get confused (ambiguous UI, unexpected behavior)\n- Abandon (too many steps, too much required input)\n- Make errors (easy to misclick, unclear consequences)\n\n### Step 7: Design Delight Moments\n\nWhere can we exceed expectations:\n- Instant feedback (optimistic updates, real-time validation)\n- Smart defaults (pre-filled from context, remembered preferences)\n- Progressive disclosure (show basics first, reveal complexity on demand)\n- Micro-interactions (subtle animations that confirm actions)\n- Shortcuts (auto-complete, recent items, suggested actions)\n\n> **Compaction resilience**: If context was lost during a long session, re-read the Inputs section to reconstruct what feature is being mapped, check the Progress Checklist for completed steps, then resume from the earliest incomplete step.\n\n## Output Format\n\n### Journey Map Table\n\n| Step | Screen/View | User Action | System Response | User Emotion | Notes |\n|------|-------------|-------------|-----------------|--------------|-------|\n| ... | ... | ... | ... | ... | ... |\n\n### Entry Point Diagram\n\n```\n[Entry Point A] \u2500\u2500\u2192 [Step 1] \u2500\u2500\u2192 [Step 2] \u2500\u2500\u2192 ...\n[Entry Point B] \u2500\u2500\u2192 [Step 1]\n                        \u2193\n                   [Error Path] \u2500\u2500\u2192 [Recovery]\n```\n\n### Friction and Delight Annotations\n\n- **Friction:** [Step X] \u2014 [description of friction and mitigation]\n- **Delight:** [Step Y] \u2014 [description of delight opportunity]\n\n## Handoff\n\n- Hand off to interaction-design if component-level interaction specs are needed for UI elements identified in the journey.\n- Hand off to craftsman/pattern-analysis if implementation patterns are needed for the mapped user flows.\n\n## Quality Checks\n\n- [ ] Every step has an emotion annotation\n- [ ] Error paths are mapped for each step that can fail\n- [ ] Empty states are designed (not just \"no data\")\n- [ ] Mobile path is considered\n- [ ] Entry points cover all discovery methods\n- [ ] First-time vs returning user differences noted\n- [ ] Friction points have mitigation strategies\n- [ ] At least one delight moment identified\n\n## Evolution Notes\n<!-- Observations appended after each use -->\n"}], "rounds": 3, "maxPairs": 4, "challengeModel": null, "surveyModel": "sonnet", "designTemplate": "engine", "scribePath": "/home/user/etf-analysis/.claude/council/sessions/revive-etf-projects-20261128-2101/render-session.py"}

const {
  sessionDir, workspace, idea,
  contextBlock = '', interviewTranscript = '', pairingRules = 'organic',
  roster = [], rounds = 3, maxPairs = 4,
  challengeModel = null, guidedFeedback = null, startAtRound = 1,
  surveyModel = null, scribePath = null,
} = INPUT

if (!sessionDir || !idea || !Array.isArray(roster) || roster.length === 0) {
  throw new Error('council-deliberation requires inputs: sessionDir, idea, roster[]')
}

const POSITION_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    agent: { type: 'string' },
    coreRecommendation: { type: 'string' },
    summary: { type: 'string', description: 'Position summary in 120 words or fewer' },
    risks: { type: 'array', items: { type: 'string' } },
    dependencies: { type: 'array', items: { type: 'string' } },
    filePath: { type: 'string' },
  },
  required: ['agent', 'coreRecommendation', 'summary', 'filePath'],
}

const PAIRING_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    pairs: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          a: { type: 'string' },
          b: { type: 'string' },
          tension: { type: 'string' },
          whyItMatters: { type: 'string' },
        },
        required: ['a', 'b', 'tension', 'whyItMatters'],
      },
    },
  },
  required: ['pairs'],
}

const CHALLENGE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    agent: { type: 'string' },
    stance: { type: 'string', enum: ['Maintain', 'Modify', 'Defer'] },
    summary: { type: 'string', description: 'Exchange summary in 80 words or fewer' },
    filePath: { type: 'string' },
  },
  required: ['agent', 'stance', 'summary', 'filePath'],
}

const CONVERGE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    agent: { type: 'string' },
    summary: { type: 'string', description: 'Final position summary in 100 words or fewer' },
    nonNegotiables: { type: 'array', items: { type: 'string' } },
    filePath: { type: 'string' },
  },
  required: ['agent', 'summary', 'filePath'],
}

const SYNTHESIS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    overview: { type: 'string', description: '2-3 sentence executive summary' },
    tensionResolutions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          tension: { type: 'string' },
          agents: { type: 'string' },
          resolution: { type: 'string' },
          reasoning: { type: 'string' },
        },
        required: ['tension', 'agents', 'resolution', 'reasoning'],
      },
    },
    decisionLog: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          decision: { type: 'string' },
          optionsConsidered: { type: 'string' },
          chosen: { type: 'string' },
          reasoning: { type: 'string' },
        },
        required: ['decision', 'chosen', 'reasoning'],
      },
    },
    designPath: { type: 'string' },
  },
  required: ['overview', 'tensionResolutions', 'decisionLog', 'designPath'],
}

const byName = {}
for (const m of roster) byName[m.name] = m

const identityBlock = (m) => `You are ${m.name}, the ${m.color} Lens.

## Project Context
${contextBlock}

## The Idea
${idea}

## Interview Transcript
${interviewTranscript}`

// Live session page: non-fatal regeneration after each artifact save (F11).
const scribeNote = scribePath
  ? `\nAfter saving your file, run this exact command via Bash (non-fatal, it regenerates the live session page): python3 "${scribePath}" "${sessionDir}" || true`
  : ''

// ---- Survey: one shared codebase map (replaces N redundant explorations) ----
// Seven members each exploring the same repo costs ~30k tokens apiece. One
// shared map read from disk collapses that to a single survey + cheap reads.
const codebaseMapPath = `${sessionDir}/context/codebase-map.md`
if (startAtRound <= 1) {
  phase('Survey')
  await agent(`You are the council's codebase surveyor. Produce ONE shared map that every council member reads instead of each independently exploring ${workspace}.

Explore ${workspace} efficiently — sample entry points, configs, key modules, data models, test setup, and conventions. Do NOT read every file.

Write a concise map (target under ~1500 words) to ${codebaseMapPath} (create the directory if it does not exist) covering:
- Project shape: languages, frameworks, how it builds/runs, directory layout
- Key modules and their responsibilities, with paths
- Data models / schemas and where they live
- External integrations and system boundaries
- Testing setup and conventions
- Anything a reviewer must know before proposing changes

Return a one-line confirmation.`,
    { label: 'Survey', phase: 'Survey', model: surveyModel || undefined })
  log('Codebase survey complete — members share one map instead of exploring separately')
}

// ---- Round 1: Position (parallel) ----
let positions = []
if (startAtRound <= 1) {
  phase('Position')
  positions = (await parallel(roster.map((m) => () =>
    agent(`${identityBlock(m)}

## Your Loaded Skills
${m.skillContent || '(none loaded)'}

## Round 1: Position
A shared codebase map is at ${codebaseMapPath} — read it FIRST to ground your
position in the actual code. Explore ${workspace} directly ONLY for specifics
your ${m.color} lens needs that the map does not already cover.
Ground your position using the Process steps from your loaded skills; include
skill-formatted outputs as appendices.

Write your position statement:
- Core recommendation (1-2 sentences)
- Key argument (1 paragraph)
- Risks if ignored (2-3 bullets)
- Dependencies on other agents' domains

Save the FULL position to ${sessionDir}/deliberation/round1/${m.name}.md and
return the structured summary (the summary field must stand alone — the
conductor reads only summaries).${scribeNote}`,
      { agentType: m.agentType, model: m.model, label: `R1:${m.name}`, phase: 'Position', schema: POSITION_SCHEMA }),
  ))).filter(Boolean)
  log(`Round 1 complete: ${positions.length}/${roster.length} positions`)
}

if (rounds === 1) {
  return { positions }
}

// ---- Pairing: judgment over R1 summaries (genuine barrier) ----
phase('Pairing')
const positionDigest = positions.length
  ? JSON.stringify(positions, null, 2)
  : `(positions not in memory — read all files under ${sessionDir}/deliberation/round1/)`
const pairing = await agent(`You are the deliberation conductor selecting tension pairs.

## Challenge Rules
${pairingRules}

## Round 1 Position Summaries
${positionDigest}
${guidedFeedback ? `\n## User Feedback To Weigh\n${guidedFeedback}\n` : ''}
Identify 2-${maxPairs} tension pairs — members whose positions directly
contradict, compete for resources, clash on priorities, or surface a real
trade-off that would change the design. Read the full position files under
${sessionDir}/deliberation/round1/ when a summary is insufficient. Member
names must come from: ${roster.map((m) => m.name).join(', ')}.`,
  { label: 'TensionPairing', phase: 'Pairing', schema: PAIRING_SCHEMA })

const validPairs = (pairing.pairs || [])
  .filter((p) => byName[p.a] && byName[p.b] && p.a !== p.b)
  .slice(0, maxPairs)
log(`Tension pairs: ${validPairs.map((p) => `${p.a}<>${p.b}`).join(', ') || '(none — converging directly)'}`)

// ---- Round 2: Challenge (parallel across pair members) ----
let challenges = []
if (validPairs.length > 0) {
  phase('Challenge')
  challenges = (await parallel(
    validPairs
      .flatMap((p) => [[p.a, p.b, p.tension], [p.b, p.a, p.tension]])
      .map(([selfName, otherName, tension]) => () => {
        const m = byName[selfName]
        return agent(`${identityBlock(m)}

## Round 2: Challenge
Your own Round 1 position is at ${sessionDir}/deliberation/round1/${selfName}.md — read it first; it is YOUR prior work.
${otherName}'s position is at ${sessionDir}/deliberation/round1/${otherName}.md — read it next.

The tension under examination: ${tension}

Respond using your Challenge format:
- Summarize their position
- State: Maintain, Modify, or Defer
- Your reasoning (1 paragraph)

Save the FULL response to ${sessionDir}/deliberation/round2/${selfName}-responds-to-${otherName}.md
and return the structured summary.${scribeNote}`,
          { agentType: m.agentType, model: challengeModel || m.model, label: `R2:${selfName}->${otherName}`, phase: 'Challenge', schema: CHALLENGE_SCHEMA })
      }),
  )).filter(Boolean)
}

// ---- Round 3: Converge (parallel, all members) ----
phase('Converge')
const exchangeSummary = challenges.length
  ? challenges.map((c) => `- ${c.agent}: ${c.stance} — ${c.summary}`).join('\n')
  : '(no tension pairs were challenged this session)'
const finals = (await parallel(roster.map((m) => () =>
  agent(`${identityBlock(m)}

## Round 3: Converge
Your Round 1 position is at ${sessionDir}/deliberation/round1/${m.name}.md — read it first; it is YOUR prior work.

Here is what happened in the Challenge round:
${exchangeSummary}

Write your final position using your Converge format:
- Revised recommendation
- Concessions made and why
- Non-negotiables
- Implementation notes

Save the FULL final position to ${sessionDir}/deliberation/round3/${m.name}.md
and return the structured summary.${scribeNote}`,
    { agentType: m.agentType, model: m.model, label: `R3:${m.name}`, phase: 'Converge', schema: CONVERGE_SCHEMA }),
))).filter(Boolean)
log(`Round 3 complete: ${finals.length}/${roster.length} final positions`)

// ---- Synthesis: write design.md, return only the structured payload ----
phase('Synthesis')
const synthesis = await agent(`You are the deliberation conductor synthesizing the unified Design Document.

Read ALL files under ${sessionDir}/deliberation/round3/ (and round1/round2 for
context where positions shifted). The idea: ${idea}

Write the Design Document to ${sessionDir}/design.md with exactly these sections:
# Design Document: <Idea>
## Overview (1-2 paragraph executive summary)
## Architecture / ## User Experience / ## Risk Assessment / ## Quality Strategy
   (one section per participating perspective: ${roster.map((m) => m.name).join(', ')})
## Tension Resolutions (table: Tension | Agents | Resolution | Reasoning)
## Decision Log (table: Decision | Options Considered | Chosen | Reasoning)

Return the structured payload mirroring the two tables — the conductor presents
your payload to the user without re-reading the file.${scribeNote}`,
  { label: 'Synthesis', phase: 'Synthesis', schema: SYNTHESIS_SCHEMA })

if (budget.total) log(`Token budget: ${budget.spent()} spent of ${budget.total}`)

return {
  pairs: validPairs,
  positions: positions.map((p) => ({ agent: p.agent, summary: p.summary })),
  finals: finals.map((f) => ({ agent: f.agent, summary: f.summary, nonNegotiables: f.nonNegotiables || [] })),
  ...synthesis,
}
