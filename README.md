# Gadget Galli

A small fictional Indian gadget store, built one reviewable phase at a time.
**Phase 1 is implemented; later phases are not started.**

## Run on Windows (PowerShell)

From this folder:

```powershell
cd frontend
npm ci
npm run dev
```

Open the local address printed by Vite. The Phase 1 catalogue review works with
the backend **off**; it is not yet the finished storefront.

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

## Small layout

```text
data/                          Single-source product and knowledge JSON
frontend/src/                  React review surface, schemas and data boundary
frontend/public/products/      Original SVGs
frontend/tests/                Jest setup/mocks and Playwright smoke test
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

1. **Setup and data — awaiting review.**
2. Storefront, responsive interactions and production Lighthouse targets.
3. Direct chunking, Gemini embeddings, Chroma, BM25 and rank fusion.
4. Tools, agent loop, budgets, grounding and safety.
5. POST-SSE and lazy generative assistant UI.
6. Evaluation, polish, complete accessibility, CI and deployment.
7. Voice input only if requested.

No performance score, retrieval metric, latency or token usage is claimed
without a corresponding recorded command. Phase 1 does not include Lighthouse,
live Gemini evaluation, deployment or a manual screen-reader pass.
