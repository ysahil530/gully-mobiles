# Gadget Galli

A small fictional Indian gadget store, built one reviewable phase at a time.
**Phase 1 is approved. Phase 2 storefront is implemented for review.
Phase 3 and later have not started.**

## Run on Windows (PowerShell)

From this folder:

```powershell
cd frontend
npm ci
npm run dev
```

Open the local address printed by Vite. Browse `/`, `/shop`,
`/shop?category=phones`, `/search?q=sasta%20phone` and
`/product/aarvya-roshni`. The storefront, search, cart and mock delivery work
with the backend **off**. Ask AI opens an explicitly labeled future-feature
preview; no assistant request is sent.

In another terminal, optionally:

```powershell
cd backend
uv sync --locked
# .env already exists locally. On a fresh clone, create it:
Copy-Item .env.example .env
# Edit .env locally and set GEMINI_API_KEY. Never paste or commit the key.
uv run uvicorn app.main:app --host 127.0.0.1 --port 8000
```

`GET /api/health` is the only implemented application endpoint. The backend
validates the JSON on startup and makes no Gemini calls in this phase.
Model names are configurable but **provisional** until Google's current
documentation can be verified; see `docs/phase-1.md`.

## Review these first

- `data/products.json`: 14 phones, 6 cameras, 4 accessories.
- `data/knowledge.json`: 12 reviews, 20 buying guides, 8 policies.
- `frontend/public/products/`: 24 original SVG device illustrations.
- `docs/data-review.md`: price ladder, offer conventions and policy decisions.

Prices, ratings, brands, stock, products and opinions are fictional. There is
no checkout, payment, authentication or real delivery service.

## Check everything implemented

```powershell
cd frontend
npm exec -- playwright install chromium
cd ..
python scripts/check.py
```

This runs frontend lint, strict TypeScript, Jest coverage, a production build,
Ruff lint/format, mypy, pytest and production-preview Playwright/axe tests at
360, 768 and 1280 px. Command output is saved in `docs/reports/`.
In the restricted coding-agent environment, subprocesses and pytest temporary
files required approved execution outside the sandbox. Normal local terminals
do not need that agent approval mechanism.

Individual commands and coverage scope: `docs/testing.md`.

## Measure the production storefront

From `frontend/`, in the first terminal:

```powershell
npm run build:analyze
node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort
```

From the project root, in another terminal, with the backend off:

```powershell
python scripts/lighthouse.py
node scripts/measure-browser.mjs
python scripts/performance.py
```

These save Lighthouse JSON/HTML, real scripted Event Timing data, actual
initial home JavaScript sizes and a combined budget assertion. Run them
sequentially, without other browser tests competing for CPU. INP evidence
here is **a lab sample, not field/CrUX INP**. See `docs/performance.md`.

## Small layout

```text
data/                          Single-source product and knowledge JSON
frontend/src/                  Lazy pages, cart context, hooks, schemas and JSON search
frontend/public/products/      Original SVGs
frontend/tests/                Jest setup/mocks and responsive Playwright flows
backend/app/                   config.py, schemas.py, data.py, main.py
backend/tests/                 Offline tests
backend/openapi.json           Generated health-only API contract
scripts/check.py               Repeatable checks and saved evidence
docs/                          Stage notes, review decisions and reports
eval/results/                  Reserved for Phase 6 measured evaluation
```

`backend/uv.lock` and `frontend/package-lock.json` lock the installed versions.
React stays on 18.3.1; Tailwind uses the official Vite plugin. There is no
LangChain, LlamaIndex, UI component library or animation library.

## Phase gates

1. **Setup and data — approved.**
2. **Storefront — implemented; awaiting review of evidence and limitations.**
3. Direct chunking, Gemini embeddings, Chroma, BM25 and rank fusion.
4. Tools, agent loop, budgets, grounding and safety.
5. POST-SSE and lazy generative assistant UI.
6. Evaluation, polish, complete accessibility, CI and deployment.
7. Voice input only if requested.

No performance score, retrieval metric, latency or token usage is claimed
without a corresponding recorded command. Live Gemini evaluation, deployment,
full CI and manual screen-reader verification remain future work.
