# Phase 3 — direct RAG (ready for review)

This is the historical Phase 3 snapshot. Phase 3 was subsequently approved and
Phase 4 is documented separately in `docs/phase-4.md`.

The implementation checks and genuine ten-query Gemini smoke gate passed.
**Phase 4 has not started.** The private `.env` was not inspected, printed,
changed or committed. An initial missing-key/parser error was resolved in the
local configuration during the run; a subsequent sandboxed transport failure
was resolved by the approved outside-sandbox network retry.

## The pipeline

`backend/app/rag.py` implements the steps directly, without LangChain or
LlamaIndex:

1. **Standalone chunks.** Each product has an overview/spec chunk and an
   offers/stock chunk. Each knowledge entry has a title-prefixed chunk, also
   prefixed with the linked product name when applicable. The approved JSON
   produces 88 chunks (48 product + 40 knowledge). A future passage longer
   than 200 words is split into non-overlapping 200-word pieces; the current
   catalogue's 60–150-word validation remains unchanged.
2. **Embeddings.** A small protocol separates the pipeline from Gemini.
   Documents use `RETRIEVAL_DOCUMENT`; queries use `RETRIEVAL_QUERY`.
   The adapter requests 768 dimensions, validates response counts, dimensions
   and finite nonzero vectors, then normalizes them. Batches default to 32.
   Tenacity makes at most three attempts per batch for HTTP 429/5xx and
   transport failures, with exponential jitter. Other API errors are not retried.
   SDK retry attempts are set to one to avoid nested retry multiplication.
   Client creation is lazy; errors expose fixed messages/status codes, not keys
   or SDK response bodies.
3. **One persistent Chroma collection.** `gadget-galli` uses cosine distance,
   explicit embeddings and no default embedding function/download.
   Every chunk stores `type`, `product_id`, `category`, `brand`, `price_inr`,
   `title`, `source_id` and `chunk_hash`. Collection metadata records model,
   dimension, chunk version and completion state. A model/dimension/version
   mismatch fails with an explicit `--rebuild` instruction.
4. **Hash synchronization.** SHA-256 covers chunk text, metadata and chunk
   version. Startup embeds only new/changed chunks and deletes stale IDs.
   Unchanged starts make no embedding requests. All new vectors are obtained
   and validated before mutations, including forced rebuilds. Incomplete
   writes are marked incomplete and searches refuse them until synchronization
   succeeds. This is recoverable synchronization, not a transactional rebuild.
5. **Hybrid retrieval.** BM25 is rebuilt from the exact persisted chunk set.
   Unicode tokenization preserves Hindi vowel marks. Both rankings apply the
   same Chroma eligibility filter **before** candidate truncation. Search takes
   up to `max(20, 4*k)` candidates per ranking, skips nonpositive BM25 matches,
   and applies one-based `sum(1/(60+rank))`. Ties use stable chunk IDs.
   `--vector-only` skips BM25 entirely; the displayed score is still a rank
   score, not confidence or a calibrated similarity.

Startup indexing runs in a worker thread, not on the ASGI event loop.
`GET /api/health` now reports phase 3; OpenAPI remains health-only. There are
no agent tools, prompts, chat calls, SSE endpoints or frontend changes.

## Run on Windows

From `backend/`, after setting the key privately in a valid `.env`:

```powershell
uv run python -m app.rag
uv run python -m app.rag --demo --report ../docs/reports/retrieval-phase-3.json
uv run python -m app.rag --query "camera phone under 25000" --category phones --max-price 25000
uv run python -m app.rag --query "no cost EMI fees" --vector-only
uv run uvicorn app.main:app --host 127.0.0.1 --port 8000
```

To intentionally replace the local collection after changing the embedding
model (this re-embeds the full corpus):

```powershell
uv run python -m app.rag --rebuild --demo --report ../docs/reports/retrieval-phase-3.json
```

`--rebuild` deletes only this named Chroma collection, after obtaining valid
replacement embeddings. Do not use it casually to resolve a network/key error.
The index directory and `.env` are gitignored.

The demo's ten English/Hindi/Hinglish queries and expected source IDs are in
`eval/retrieval-samples.json`. The CLI prints passages, records full retrieved
text/filter/rank evidence, and exits nonzero on a missing expected source at
top five or a configuration/embedding failure. Expected-ID intersection is a
small smoke gate, **not** a held-out quality benchmark or proof every passage
is useful. Formal hit rate/MRR, vector-versus-hybrid evaluation, agent metrics
and latency/token accounting remain Phase 6 work.

## Offline tests and evidence

```powershell
uv run ruff check app tests
uv run ruff format --check app tests
uv run mypy app tests
uv run pytest
# Or from the project root:
python scripts/check.py
```

Tests use genuine persistent Chroma in isolated temporary directories and
deterministic fake vectors for plumbing. The Gemini adapter is tested with
mock SDK responses, tasks, batches, retries, normalization and redacted errors.
An autouse guard prevents real Gemini embedding requests. Fake embeddings
are explicitly named `offline-test-embedding`; no fake retrieval report is
presented as live Gemini evidence.

Important coverage includes standalone chunks, long splitting, exact RRF,
Hindi tokenization, filters on both rankings, vector-only skipping BM25,
lexical recovery beyond vector candidates, unchanged/update/delete/rebuild
indexing, persistence, incompatible models/dimensions, failed embedding
preserving the prior index, incomplete-index recovery, startup behavior,
health/OpenAPI and CLI evidence handling.

Saved evidence:

- `docs/reports/checks.json` and its per-command logs: implemented-phase checks.
- `docs/reports/phase-3-gate.json`: combines implementation and live smoke
  checks without treating them as user approval.
- `docs/reports/embedding-verification-phase-3.json`: installed SDK versions
  and a failed official Google documentation fetch, including an approved
  outside-sandbox retry. Browser search/open also returned no usable content.
- `docs/reports/chat-model-verification-phase-3.json`: genuine model metadata
  checks following the user's deprecation warning, without chat generation.
- `docs/reports/retrieval-phase-3.json` and `.txt`: the genuine live Gemini
  demo, with full retrieved passages and ranks.
- `docs/reports/retrieval-phase-3-first-build.json` and `.txt`: the first
  successful build/demo snapshot.
- `docs/reports/index-reuse-phase-3.json` and `.txt`: a subsequent unchanged
  run with 88 total chunks and **zero** embedded/deleted chunks.

The December 6, 2026 full check run passed all nine checks: frontend lint,
TypeScript, Jest (**51 tests**), production build, Ruff lint/format, mypy,
pytest (**59 tests**) and Playwright (**36 tests**). Frontend library coverage
remained **100% lines / 96.77% branches**, as recorded by that Jest run.
Sandboxed Jest could not load its native binding; the approved outside-sandbox
rerun passed. Pytest temporary directories and the uv cache lock also required
approved access. The existing lockfile passed `uv lock --check --offline`;
dependencies and the lockfile did not change.

The configured `gemini-embedding-001` is **confirmed by live document and query
embedding requests for this account** on December 6, 2026. Installed SDK
signatures were also inspected. Current official Google model documentation
could not be fetched (`ConnectError`); no claim is made that this is the latest
model. Following the user's warning about Gemini 2.5 Flash, the chat default
and `.env.example` now use `gemini-3.8-flash`. Google's API lists that model for
this account with `generateContent` support. It also still lists 2.5 Flash;
metadata listing alone does **not** settle deprecation status, and an official
deprecation date could not be independently verified here. Chat generation,
function calling and safety configuration still belong to Phase 4.
An existing `.env` overrides defaults: update its model line privately rather
than copying over the file. The private file was not edited by this work.
If corporate policy blocks the service, use an approved environment rather
than bypassing it.

## Ten real smoke results

The saved demo found an expected source in the top five for **10/10 queries**.
The relevant first passages were inspected; this remains a tiny, hand-written
smoke set, not a held-out evaluation. Some lower-ranked passages are less
relevant (for example general policies at the tail of a returns query).

| Query intent | First retrieved source |
| --- | --- |
| Aarvya Roshni RAM/storage/camera | `ph-06` overview |
| Low-light camera phone below INR 25,000 | `kn-04` Roshni review |
| Sasta phone for study/family calls | `kn-01` Udaan Mini review |
| कैमरा वाला फोन चुनने का आसान तरीका | `kn-30` camera-choice guide |
| First mirrorless/lens kit | `kn-15` complete-kit guide |
| Taarq Raahi A1 daylight weaknesses | `kn-11` Raahi A1 review |
| Dhvaniq Lehar Buds limitations | `kn-12` Lehar Buds review |
| No-cost EMI fees and total | `kn-17` EMI explanation |
| Exchange inspection/bonus rules | `kn-37` exchange policy |
| Returns/replacement/warranty | `kn-33` replacement-first policy |

## Trade-offs / deviations

- One new app source file; the backend now has five app modules, leaving room
  for Phase 4's tools and agent and Phase 6's evaluation script within the
  eight-source-file target. No dependencies were added.
- Generic guides/policies use empty product/category/brand metadata and
  `price_inr=-1` because Chroma cannot store null metadata. Product budget
  filters exclude these unassociated entries; knowledge-only retrieval should
  use type filters without a product budget.
- No stemming, synonym rewrite, reranker, query cache or diversity/grouping
  stage. Both chunks of one product may appear in the result; tools can
  group product IDs later. BM25 is an in-memory view, not another database.
- All changed vectors fit in memory before writes; appropriate for 88 chunks.
  Rebuilds are not transactional, and indexing assumes one local process.
  Do not run concurrent rebuilds or multiple Uvicorn workers for this demo.
- A cold empty index requires Gemini access; startup intentionally fails
  instead of pretending RAG is ready. The frontend still works with the
  backend off. Existing unchanged indexes can start without embedding calls.
- **Documentation verification deviation:** official Google docs remain
  inaccessible here; live API success confirms the embedding model instead.
- **Review gate:** all implementation and live smoke checks pass. Await user
  review before Phase 4; agent work is not authorized by this phase.
