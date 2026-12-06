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
Debounce tests use fake timers with user-event's advanceTimers hook.

Current tests cover catalogue/schema integrity, rupee grouping, English/
Hindi/Hinglish keyword intent, price parsing, category/brand filtering and
sorting; cart add/update/remove/totals, stock clamps, duplicate/corrupt/blocked
storage; local delivery; fly-to-cart and progressive page transitions;
offline storefront rendering, filters/debounce, offers, missing/out-of-stock
products, dialogs/focus/Escape, axe and the skip link. Test doubles never call
the backend or Gemini.

Coverage thresholds enforce **80% lines and branches in `src/lib`**. The
environment module is excluded because Jest replaces it; its mock is tested.
There are no block components yet. Their thresholds arrive with Phase 5.
Do not interpret the library coverage summary as global application coverage.

Playwright uses the production build and Vite preview, not the dev server.
Home, listing, product, search and missing routes are checked at 360, 768 and
1280px with API requests blocked, no horizontal overflow and axe. Browser flows
cover search/filter/sort, cart persistence/update/remove, modal focus wrap and
restoration, exact weak-search AI draft, mock delivery, reduced motion,
44px controls, 320px reflow and a 200% zoom-equivalent CSS viewport. Real AI streams and
EMI slider tests arrive with Phase 5. The worker count is limited to two for
repeatability; do not run Lighthouse concurrently with the browser suite.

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

## Production performance gate

After `npm run build:analyze` and starting the preview on port 4173:

```powershell
python scripts/lighthouse.py
node scripts/measure-browser.mjs
python scripts/performance.py
```

Navigation audits assert P≥90, A=100, BP=100, LCP<2500ms, CLS<0.05 and
TBT<200ms for four routes at three widths. The browser runner measures
scripted trusted input with Event Timing under 4× CPU throttling, verifies
the actual loaded home JS gzip sum and computes hero contrast.
The combined gate rejects stale builds and incomplete grids.

Lighthouse navigation has no INP measurement; null is not a passing zero.
The separate script checks a conservative worst-duration upper bound from
its lab interaction sample. It does not establish field INP or real-user
percentiles. Raw entries and the methodology are saved with the results.

Formal GitHub Actions/Lighthouse CI, deployed audits and full manual
accessibility verification remain Phase 6 tasks.
