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
products, dialogs/focus/Escape, axe and the skip link. Phase 5 adds mocked SSE,
handoff, retry, offline, stop, restoration, citations, block validation,
error boundaries and demo EMI/delivery tests. Test doubles never call the
backend or Gemini.

Coverage thresholds enforce **80% lines and branches in `src/lib` and the
assistant block components**. The
environment module is excluded because Jest replaces it; its mock is tested.
Do not interpret the library coverage summary as global application coverage.

Playwright uses the production build and Vite preview, not the dev server.
Home, listing, product, search and missing routes are checked at 360, 768 and
1280px with API requests blocked, no horizontal overflow and axe. Browser flows
cover search/filter/sort, cart persistence/update/remove, modal focus wrap and
restoration, exact weak-search AI handoff, mocked streams, comparison and
keyboard EMI controls, mock delivery, reduced motion, 44px controls, 320px
reflow and a 200% zoom-equivalent CSS viewport. The worker count is limited to two for
repeatability; do not run Lighthouse concurrently with the browser suite.

## Backend

Run from `backend/`:

```powershell
uv run ruff check app scripts tests
uv run ruff format --check app scripts tests
uv run mypy app scripts tests
uv run pytest
```

Tests validate catalogue composition, original image paths, review references,
invalid schema values, broken catalogue references, environment overrides,
secret redaction, health and the committed OpenAPI contract. Phase 3 also tests
chunking, Gemini request tasks/batches/retries with mock responses, vector
validation, persistent Chroma synchronization/rebuilds in isolated temporary
directories, BM25, exact RRF, metadata filters, Hindi tokenization, vector-only
mode and the retrieval CLI. Phase 4 adds EMI, pincode, tool input and block
contract tests, mocked Gemini agent loops, grounding and adversarial review
tests, and individual limit/usage tests. An autouse guard rejects live Gemini
embedding, token counting and generation in pytest. Fake vectors and fake
responses test plumbing, not live quality. Phase 5 adds SSE sequence, validation
and disconnect cancellation tests. See `docs/phase-5.md`.

Phase 6 adds ten offline evaluation cases (including strict judge validation,
metrics, labels, usage/redaction and safe reports), plus deployment-proxy
validation. No live quality score comes from a fake judge. The React Profiler
test is an opt-in development/jsdom diagnostic; it is not production INP.

The complete Phase 6 check run on December 7, 2026 passed **152 pytest tests,
85 Jest tests and 42 Playwright tests**, including axe. All nine checks
(lint/types/coverage/build/backend checks/browser tests) passed.
`reports/checks.json` and each command's output are the source of these counts.

`eval/retrieval-samples.json` contains ten small retrieval smoke cases. The live
CLI and genuine passing Gemini demo are documented in `docs/phase-3.md`.
Missing keys/transport failures return a nonzero exit and are not treated as
passing retrieval checks.

## Saved evidence

From the project root, `python scripts/check.py` repeats the whole check set,
captures output and exit codes, and writes `docs/reports/checks.json`.

- `frontend-lint.txt`, `frontend-typecheck.txt`, `frontend-build.txt`
- `jest.txt`, `jest-results.json`, `coverage-summary.json`
- `backend-lint.txt`, `backend-format.txt`, `backend-typecheck.txt`, `pytest.txt`
- `playwright.txt`, `playwright.json`
- `agent-smoke-phase-4.json`: configured model failure, no fabricated usage
- `agent-smoke-alternate-phase-4.json`: live alternative-model CLI response
- `phase-5-website-smoke.json`: real website chat and initial JS measurement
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

## Phase 6 CI and audit commands

```bash
# Frontend: production preview is started/stopped by LHCI.
npm run build:analyze
npm run lhci

# Project root: run separately, not concurrently with LHCI/tests.
python scripts/audit.py --phase 6
```

`frontend/lighthouserc.cjs` performs three runs per route at 360px. Assertions
use median Performance/LCP/TBT and pessimistic Accessibility/Best Practices/CLS;
reports upload to the **local filesystem**, not a public LHCI server.
`scripts/audit.py` measures all four routes at 360/768/1280px, browser Event
Timing, initial JS and contrast, then checks build identity and complete grids.
It saves output and always stops its hidden preview subprocess.

`.github/workflows/checks.yml` runs the offline check suite, then a separate
production performance job, with artifacts uploaded even on failure. It pins
Node 22.19.0, uses Python 3.13 and never requests a Gemini key. The workflow
has **not been run on GitHub**; a local pass is not remote CI evidence.

See `docs/evaluation.md` for deliberate, potentially billable live commands.
Deployed audits and true manual screen-reader/browser-zoom verification are
still pending. See `docs/deployment.md` and `docs/accessibility.md`.
