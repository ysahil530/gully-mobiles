# GullyMobiles

A small fictional Indian gadget store, built one reviewable phase at a time.
**Phones and cameras, curated.** Phases 1–6 are approved by the reviewer;
recorded Phase 6 live-evaluation, deployment and manual-accessibility limitations
still apply. Phase 7 uses the GullyMobiles rebrand and deep evergreen palette
(`#006B55`); the [design brief](docs/design-brief.md) was approved.
Photorealistic product images are not yet supplied: see the
[24 image prompts](docs/product-image-prompts.md).

Browser cart/chat data and the local Chroma collection migrate to the
GullyMobiles identity without discarding existing data. Historical prompts
and test outcomes are preserved; recorded local folder paths have been
normalized to `GullyMobiles` after the folder rename. See the
[hosting readiness review](docs/hosting-readiness.md) for the current status.
For the first deployment, follow the
[staging hosting walkthrough](docs/hosting-quickstart.md); it uses the new
repository-root `vercel.json` so the shared catalogue is included.
The running assistant uses `backend/prompts/shopping-v4.txt`; earlier prompt
versions are historical records and are not selected by the server.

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
with the backend **off**. Ask AI needs the backend running.

In another terminal, optionally:

```powershell
cd backend
uv sync --locked
# On a fresh clone only, create .env if it does not already exist:
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Edit .env locally and set GEMINI_API_KEY. Never paste or commit the key.
uv run python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

The same `uv run python -m uvicorn ...` command works in Git Bash. It uses
the configured model and avoids relying on a virtual-environment script
launcher that may contain an old absolute path after a folder rename.

From a new Git Bash terminal, the backend command is:

```bash
cd ~/Desktop/RAG-Store/GullyMobiles/backend
uv run python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

If the assistant cannot complete an answer, `/api/health` only confirms that
the backend is reachable; it does not test Gemini. Retry once and check the
backend terminal for `assistant_provider_failure`. Its `stage` identifies
token counting, generation or embedding; an HTTP status can help narrow the
cause (401/403: credentials or access, 404: model or endpoint, 429: quota or
rate limit, 5xx: provider failure). `category=network` indicates a transport
problem; `category=configuration` may indicate a missing key. An
`assistant_failure category=unexpected` is an internal failure, not proof of a
model block. These diagnostic lines omit prompts, keys and provider messages.
Do not share your `.env` or API key when seeking help. Restart the backend
after changing configuration; shell environment variables override `.env`.

### Repeated 503s and slow answers

`MAX_PROVIDER_RETRIES=1` permits one automatic generation retry per request,
only for an explicit HTTP 503. It waits roughly one second with jitter and
reports progress in the assistant. Set it to `0` to disable retries; values
above `2` are rejected. Authentication, permission, invalid-request, quota
and transport errors are not automatically retried.

Retries remain inside the request timeout and count toward `MAX_ITERATIONS`.
A failed generation's full input/output reservation is retained as unknown
usage and deducted from the request and session token allowances before a
retry is admitted. Reported usage never pretends to include unreported
provider tokens. Existing reported-output limits remain unchanged.
Retries can add latency and API usage; they do not fix a persistent outage.
If a model error or invalid answer occurs on a question naming exactly one
catalogue product, the assistant can display a local product card while
clearly reporting that it could not complete an AI answer. It does not invent
an answer, and this limited fallback cannot replace the model for comparisons,
reviews or general questions.

Slow operations emit `assistant_timing` and `assistant_timing_summary` in
the backend terminal. The summary includes count, generation and tool
durations plus the retry count, without prompts, answers or credentials.
Short individual timings are logged at INFO; durations of at least five
seconds are logged at WARNING so they appear with normal logging settings.
The answer still waits for validation before being displayed.

For interactive testing, consider `MAX_ITERATIONS=6` and
`REQUEST_TIMEOUT_S=60` rather than allowing many model calls and several
minutes per question. These are caps, not guaranteed response times. Keep
the token allowances unchanged and restart after editing your private `.env`.
Open the website and select **Ask AI**, or use it from search or a product.
`GET /api/health` and `POST /api/chat` are implemented. The backend
validates JSON and automatically builds/synchronizes its Chroma index on
startup. Empty or changed indexes need Gemini; unchanged indexes make no
embedding calls. The embedding model is confirmed by live API calls. The chat
default is `gemini-3.8-flash`; it returned a provider timeout during the Phase 4
smoke test. A live tool-calling test succeeded with `gemini-3.5-flash-lite`
set for that command only. An existing `.env` overrides defaults. Do not
overwrite it or share the key. See `docs/phase-4.md` for limitations.

## Agent demo (Phase 4)

From `backend/`, with your key configured privately:

```powershell
uv run python -m app.agent --message "What is the price and camera of Aarvya Roshni?"
uv run python -m app.agent --interactive
```

If the configured model times out, try the account-verified alternative for
the current PowerShell session (without modifying `.env`):

```powershell
$env:GEMINI_CHAT_MODEL = "gemini-3.5-flash-lite"
uv run python -m app.agent --message "What is the price and camera of Aarvya Roshni?"
Remove-Item Env:GEMINI_CHAT_MODEL
```

The CLI returns validated blocks, sources, tool activity, limits and token
usage. The website also exposes the agent through the Phase 5 SSE endpoint.

## RAG demo (Phase 3)

From `backend/`, with `GEMINI_API_KEY` set privately:

```powershell
uv run python -m app.rag --demo --report ../docs/reports/retrieval-phase-3.json
uv run python -m app.rag --query "sasta phone" --category phones --max-price 15000
uv run python -m app.rag --query "no cost EMI fees" --vector-only
```

Use `--rebuild` only to explicitly replace the named local collection after a
model change. Chunking, indexing, filters, RRF and retries are explained in
`docs/phase-3.md`. The saved live demo returned expected sources for all ten
smoke queries; a subsequent unchanged run embedded zero chunks. These are
smoke checks, not the Phase 6 quality benchmark.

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

## Measure the production storefront (Phase 6)

Run sequentially, with the backend off and no competing browser/tests:

```bash
# frontend/
npm run build:analyze
npm run lhci

# project root/ ? manages its own hidden production preview
python scripts/audit.py --phase 6
```

Lighthouse CI performs three mobile runs per route. The separate audit measures
home, listing, product and search at 360/768/1280px, scripted Event Timing,
initial JS and hero contrast. Both save raw reports in `docs/reports/`.
Navigation INP is null; the interaction evidence is **a lab sample, not
field/CrUX INP**. Before/after reports and limitations: `docs/performance.md`.

## Evaluate the agent (Phase 6)

From `backend/`, with the key configured privately:

```bash
GEMINI_CHAT_MODEL=gemini-3.5-flash-lite uv run python -m scripts.evaluate
```

This attempts 40 bounded agent runs and up to 36 judge calls, plus embeddings
and token counting; it can consume provider quota/money. Use `--retrieval-only`,
`--no-judge`, `--limit 2`, or a new `--output` directory deliberately.
Never paste a key. The saved full run retrieved accepted IDs on 18/18 fixed
in-scope queries per mode, but had 16 API errors and one token-budget stop per
mode. Only one factual answer per mode was judged. **This is not a quality
pass or evidence that hybrid is better.** See `docs/evaluation.md` and
`eval/results/phase-6/results.md`; manual sample review is pending.

## Deployment preparation

`render.yaml` proposes a one-worker backend; `frontend/vercel.json` prepares
a same-origin static-host API proxy. Its backend destination is intentionally
nonworking until a real public backend origin is supplied. No deployment has
been performed. See `docs/deployment.md` for setup, private variables,
cold-start/index limitations and deployed audit commands. Do not expose this
unauthenticated demo without reviewing account spend and public access.

## Architecture

```mermaid
flowchart LR
  visitor[Browser] --> store[React storefront and cart]
  catalogue[(products.json)] --> store
  store --> assistant[Lazy assistant and validated blocks]
  assistant -->|POST SSE via same-origin proxy| api[FastAPI]
  api --> agent[Bounded agent loop]
  agent --> tools[Validated shopping tools]
  tools --> catalogue
  tools --> retrieval[Vector or hybrid retrieval]
  knowledge[(knowledge.json)] --> index[Chunking and idempotent indexing]
  catalogue --> index
  index --> chroma[(Chroma)]
  index --> bm25[BM25]
  retrieval --> chroma
  retrieval --> bm25
  agent -->|server-side only| gemini[Gemini chat]
  index --> embeddings[Gemini embeddings]
  retrieval --> embeddings
  tools --> facts[Tool facts and source evidence]
  facts --> agent
  agent --> grounding[grounding and block validation]
  grounding --> api
  api --> assistant
```

Backend diagram nodes are modules within one Python process, not independently
deployed services. Tool status streams while the agent works; final text/blocks are sent only
after grounding/validation. The browser's product numbers come from JSON,
not generated markup. Session limits are in-process, not authentication or
an account-wide cost cap. See the retained Phase 5 streaming/source deviations.

## Small layout

```text
data/                          Single-source product and knowledge JSON
frontend/src/                  Lazy pages, cart context, hooks, schemas and JSON search
frontend/public/products/      Original SVGs retained; reviewed WebPs may be supplied here
frontend/tests/                Jest setup/mocks and responsive Playwright flows
backend/app/                   config, schemas, data, main, rag, tools, agent
backend/scripts/evaluate.py    CLI vector/hybrid evaluation and safe reports
backend/tests/                 Offline tests
backend/openapi.json           Generated health and SSE API contract
scripts/check.py               Repeatable checks and saved evidence
docs/                          Stage notes, review decisions and reports
eval/retrieval-samples.json     Ten Phase 3 retrieval smoke queries
eval/questions.jsonl           Twenty labelled Phase 6 questions
eval/results/phase-6/          Measured comparison and pending manual sample
.github/workflows/checks.yml    Offline checks and production audit CI
```

`backend/uv.lock` and `frontend/package-lock.json` lock the installed versions.
React stays on 18.3.1; Tailwind uses the official Vite plugin. There is no
LangChain, LlamaIndex, UI component library or animation library.

## Phase gates

1. **Setup and data — approved.**
2. **Storefront — approved; documented manual/accessibility limitations remain.**
3. **RAG — approved; live ten-query smoke gate passed.**
4. **Agent — approved; see grounding limitations.**
5. **Streaming and generative UI — implemented for review.**
6. **Approved with recorded limitations.**
   Live answer quality, manual NVDA/true zoom, hosted SSE and deployed audits
   are not yet passing gates. See `docs/phase-6.md`.
7. **GullyMobiles redesign, slider, rails and pagination implemented for review.**
   Hero and category artwork is supplied; individual product photography is pending; see
   `docs/product-image-prompts.md` and `docs/phase-7.md`.

The follow-up storefront fixes use Tailwind utilities for layouts, shared image
fallbacks, a 5-second hero, footer-only disclosure and route-aware recent search.
Agent defaults now allow 48,000 request tokens and 300,000 session tokens.
Restart the backend after local settings change. See `docs/storefront-fixes.md`
for limits, preserved safeguards and verification scope.

The earlier Phase 7 pending-image production build measured 97–99 Performance,
100 Accessibility / Best Practices and 98,098 gzip bytes of initial home JS;
the historical Phase 6 figures were 98–99, 100 / 100 and 96,229 bytes.
These local lab results and their limitations are in `docs/performance.md`;
they must be remeasured when individual product photography is supplied.

No performance score, retrieval metric, latency or token usage is claimed
without a corresponding recorded command. The live evaluation failures are
preserved. GitHub CI execution, deployment and manual screen-reader/true zoom
verification remain pending. Voice input is not included.
