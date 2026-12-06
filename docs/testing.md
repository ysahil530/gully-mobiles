# Testing the implemented phase

## Frontend

Run from `frontend/`:

```powershell
npm run lint
npm run typecheck
npm test
npm run test:watch
npm run test:coverage
npm run test:e2e
```

`jest.config.ts` uses jsdom and SWC, CSS via identity-obj-proxy, assets via a
tiny mock, and `@/` path aliases. `@/lib/env` is mapped to a test module before
the general alias, so Jest never evaluates Vite's `import.meta.env`.
ESLint prevents environment access outside that single production module.

`tests/setup.ts` installs jest-dom/jest-axe matchers and mocks matchMedia
(including reduced motion), IntersectionObserver, ResizeObserver and scrollTo.
Node TextEncoder/TextDecoder and ReadableStream supply missing stream
primitives. Setup resets localStorage/sessionStorage for each test.
Future debounce tests will use fake timers and user-event; no debounce exists
in Phase 1.

Current tests cover rupee grouping and invalid values, catalogue composition,
image existence, product references, offer and spec errors, word-range errors,
an offline review render, its skip-link keyboard target, axe and the test
environment's reduced-motion/stream primitives. Test doubles never call Gemini.

Coverage thresholds enforce **80% lines and branches in `src/lib`**. The
environment module is excluded because Jest replaces it; its mock is tested.
There are no block components yet. Their thresholds arrive with Phase 5.
Do not interpret the library coverage summary as global application coverage.

Playwright uses the production build and Vite preview, not the dev server.
The current single review route is checked at 360, 768 and 1280 px with API
requests blocked, no horizontal overflow, and axe. Full browse/search/cart,
assistant and per-route tests follow their implementation phases.

## Backend

Run from `backend/`:

```powershell
uv run ruff check app tests
uv run ruff format --check app tests
uv run mypy app tests
uv run pytest
```

Tests validate catalogue composition, original image paths, review references,
invalid schema values, broken catalogue references, environment overrides,
secret redaction, health and the committed OpenAPI contract. No Chroma index,
embedding request or chat request occurs. Agent/RRF/EMI tests belong to their
future phases, not passing placeholders.

## Saved evidence

From the project root, `python scripts/check.py` repeats the whole check set,
captures output and exit codes, and writes `docs/reports/checks.json`.

- `frontend-lint.txt`, `frontend-typecheck.txt`, `frontend-build.txt`
- `jest.txt`, `jest-results.json`, `coverage-summary.json`
- `backend-lint.txt`, `backend-format.txt`, `backend-typecheck.txt`, `pytest.txt`
- `playwright.txt`, `playwright.json`
- `environment.txt`, `data-validation.txt`, `frontend-dependencies.txt`
- `npm-audit-before.json`, `npm-audit-after.json`, `npm-audit-production.json`

On-demand network audit reports are separate from the offline check runner:

```powershell
npm audit --json
npm audit --omit=dev --json
```

There are no fabricated Lighthouse, retrieval, token or latency reports.
