# Codebase Map: /home/user/etf-analysis (+ sibling)

Surveyed 2026-11-28. Sampled, not exhaustively read.

## Two projects in /home/user
1. **etf-analysis** (primary, git, 74 commits, 2025-12-06 to 2025-12-12 - ~11 months dormant). Remote: github doylet/etf-analysis, Cloud Build deploys on push to master.
2. **etf-portfolio-daashboard-v2** (sibling): single "first commit" (2025-08-01), ~69 files, React/TSX (App.tsx, components, hooks, styles, types, constants, guidelines, Attributions.md) - looks like a Figma Make / design-tool export frontend prototype. No README, no package.json, no backend, not runnable as-is. Likely the origin of the UI design later re-done in etf-analysis/frontend/v1 (Next.js + shadcn).

## etf-analysis: shape
Portfolio/ETF analytics dashboard. Python backend + Next.js frontend, mid-migration from Streamlit.
- Backend: FastAPI (`src/api/main.py`, run by `start_api_server.py`, `Dockerfile.api`, `docker-compose.yml` with api + celery + redis + postgres). Pydantic 2, Celery/Redis for async tasks (`src/api/tasks.py`, `routers/tasks.py`), JWT auth (`src/api/auth.py`, `auth/widget_auth.py`).
- Frontend: `frontend/v1` Next.js (App Router, `src/app/{dashboard,login,api}`, `components/{features,layout,ui}`, `contexts`, `hooks/use-portfolio-widgets.ts`, `lib/design-tokens`, shadcn via `components.json`, own tests in `frontend/v1/tests/{unit,integration,utils}`). `frontend/v0` is an older Vite/React attempt (dead). Root `package.json` is a stray with a few UI deps.
- Legacy: Streamlit widgets in `src/widgets/*_widget.py` (+ `layered_base_widget.py`, `base_widget.py`, `ui_helpers.py`), `src/components/`, `src/compat/streamlit_bridge.py`. README says Streamlit "will be removed soon"; docs/streamlit-* describe a deprecation plan.
- Data/Cloud: SQLite local (`./data/etf_analysis.db`), Postgres in compose, BigQuery in prod (`src/services/bigquery_client.py`, `storage_adapter.py` switches via USE_BIGQUERY), GCP Cloud Run/Cloud Build (`cloudbuild.yaml`, `trigger.yaml`, `scripts/deploy.sh`, `setup-cloud-build.sh`).
- Python dep pins from late 2023 (fastapi 0.104, pydantic 2.5, pandas 2.1, numpy 1.26, sqlalchemy 2.0.23, yfinance 0.2.66); likely stale vs Nov 2026.

## Key modules (backend, `src/`)
- `api/routers/`: instruments, portfolio, optimization, simulation, rebalancing, tasks, widgets (552 lines), plus `widgets_extended.py` and `widgets_broken.py` (dead/abandoned code still in tree).
- `api/widgets/`: server-side widget adapters (base.py + portfolio_summary, performance, holdings_breakdown, correlation_matrix, monte_carlo, portfolio_optimizer, constrained_optimization, benchmark_comparison, dividend_analysis, news_event_analysis, timeseries_analysis, portfolio_transition) plus `management.py`, `exceptions.py`. `api/services/`: widget_registry, widget_cache, performance_monitor, data_quality. `api/schemas/`: pydantic request/response.
- `domain/`: pure models (portfolio, optimization, simulation, rebalancing, news).
- `repositories/`: base, instrument, order, price_data, dividend (data access).
- `services/`: portfolio_service (shared calc, centralized in last commits), monte_carlo, optimization, rebalancing, risk_analysis, news_analysis, data_fetcher.py (821 lines, plus `.bak`), yfinance_client, alphavantage_client, bigquery_client, storage_adapter (438).
- `models/database.py`: SQLAlchemy models Instrument, Order (buy/sell, soft delete), PriceData (OHLCV), plus dividends etc. `migrations/add_orders_table.py` is a one-off script, no Alembic.
- `utils/`: performance_metrics, currency_converter (multi-currency), symbol_validation, gcp_utils. `config/settings.py` (feature flag ETF_USE_NEW_SERVICES default false).
- `src/backups/`: 8 stale "original"/pre-migration widget copies kept in-tree.
- `scripts/`: ad hoc data/currency scripts (several named test_* but are scripts, not tests).

## External integrations / boundaries
Yahoo Finance (yfinance, unofficial, rate-limit/breakage-prone), Alpha Vantage (symbol search), BigQuery, Cloud Storage, Secret Manager, Cloud Run, Redis, Postgres. Frontend -> FastAPI via `frontend/v1/src/lib/api` and widget endpoints. Boundary rule (docs/ARCHITECTURE-PRINCIPLES.md): frontend = display only, all business math in backend services.

## Testing
pytest (`pytest.ini`): testpaths tests; markers unit/integration/regression/slow; asyncio_mode auto; `--cov-fail-under=80`. Dirs: `tests/unit` (domain, monte_carlo, rebalancing, services_with_repos, api/), `tests/integration` (api_minimal, repositories, widgets/), `tests/regression` (widget_parity, integration_validation), `tests/widgets` (several `*_manual.py`), `tests/test_database.py`. Frontend has separate tests dir. NOTE: in this sandbox `pytest` failed at startup (pytest-cov not installed, so --cov args rejected); the suite's health is UNVERIFIED. No evidence of CI test running (cloudbuild.yaml only builds/deploys; no `.github/workflows`).

## Process / conventions
- Spec Kit (`.specify/`, `.github/agents|prompts/speckit.*`, `specs/001..007`) drives work; Copilot instructions in `.github/agents/copilot-instructions.md`.
- Spec status (checkbox counts in tasks.md, some files use [X] caps so counts understate): 005 design system 37 done/0 open; 006 portfolio-widget-api 23 done/74 open; 003 architecture-migration ~20 open; 007 solid-widget-architecture ~26 open (interfaces/factories/providers - contracts as .ts files); 004 shadcn 4 open; 001-correlation-widget-tidy 36 open; 002 marked complete.
- `.githooks/pre-commit-architecture` (installed by `setup-hooks.sh`) regex-blocks business logic in frontend and duplicated backend calc.
- Last commits (Dec 2025): widget decomposition Phases 1-5, MetricCard/MetricGroup standardization, centralizing portfolio calc, enforcing frontend/backend separation, many `fix:` commits for double /100, cost basis, JSX parse errors.
- Docs sprawl: 20 files in `docs/` (ARCHITECTURE_*, WIDGET-*GAP*, PHASE*-COMPLETE, streamlit-*), README + quick-start.md with overlapping/stale structure sections.

## Things a reviewer must know
- Observed failure patterns: repeated rewrites/migrations in 6 days (Streamlit -> FastAPI -> Next.js; base-ui -> shadcn -> design system -> SOLID widget factories) with each spec left partly open; dead code and backups kept in-tree (`widgets_broken.py`, `data_fetcher.py.bak`, `src/backups/`, frontend v0); documentation/process overhead (8 specs, 20 docs, 9 speckit agents) outsizing shipped working surface; correctness bugs in financial math (cost basis, percent scaling) fixed reactively, suggesting thin test coverage on calculation correctness; two parallel widget implementations (Streamlit + API adapters) behind a feature flag defaulting off.
- SECURITY: `config/settings.py` has a hardcoded Alpha Vantage API key committed (in git history; rotate it). docker-compose has default postgres/SECRET_KEY dev creds. `.env.example` is fine.
- Real portfolio data (orders, holdings) may exist locally in `./data` (not in repo; `data/` mounted in compose). Do not assume a seeded DB.
- Deps are ~3 years stale on the Python side; yfinance behavior changes often; expect upgrade friction.
- Unknown/unverified: whether the app currently boots end to end, whether deployed Cloud Run service still exists/costs money, GCP project `conda-portfolio-dashboard` state, whether tests pass.
