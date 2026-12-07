# Deployment preparation — Phase 6

For the current first-deployment steps, use `hosting-quickstart.md`.
It prefers the repository-root `vercel.json`, keeping shared `data/` available
to the frontend build. The earlier frontend-root topology below remains an
alternative; the origin-configuring script now synchronizes both configs.

**Not deployed yet.** No hosting account, project, public backend origin or
deployed URL was supplied. These files are a reviewable deployment recipe,
not evidence of a live service. No resource was provisioned, paid plan enabled,
secret uploaded, repository pushed or cloud CI executed.

## Proposed small topology

- Render: one Python FastAPI service from the repository root, using
  `render.yaml`. Automatic deployment is off and the proposed plan is free.
- Vercel: static Vite build, with project root directory `frontend`.
  `frontend/vercel.json` proposes proxying `/api/*` to the backend **before** the SPA
  fallback. An API failure must not become a successful HTML page.
- The browser stays on the frontend origin; the proxy avoids adding CORS or
  exposing a Gemini key. Store/search/cart still work when the API is down.

The committed backend destination is deliberately `example.invalid`.
After creating the backend, set **its public origin only**:

```bash
python scripts/configure-deployment.py --api-origin https://YOUR-SERVICE.onrender.com
```

This validates an HTTPS origin without credentials, path, query or nonstandard
port and writes only the public rewrite configuration. Never supply an API
key to this command. Review the resulting diff before deploying the frontend.

## Backend setup checklist

1. Connect the repository in your hosting account and review the blueprint.
   The root must include `data/`, `backend/prompts/` and `backend/uv.lock`.
2. Configure `GEMINI_API_KEY` privately in the host dashboard, not Git, Vercel
   frontend variables, build logs or chat. Set `GEMINI_CHAT_MODEL` to a model
   your account can actually use; the live evaluation had many API failures.
3. The proposed runtime is Python 3.13.15, matching the local interpreter.
   Confirm host support at deployment time. Build uses pinned uv 0.13.13 and
   `uv sync --locked --no-dev --project backend`.
4. The blueprint starts `backend/.venv/bin/uvicorn app.main:app --app-dir backend`
   bound to the host's `$PORT`. Keep **one worker**: session budgets, request
   admission limits and cancellation are process-local.
5. Health is `/api/health`. App startup prepares the Chroma index before
   serving; an empty index requires embedding access and can delay startup.
6. Verify health, then a small private test question on the deployed website.
   Do not paste raw provider exceptions or credentials into reports.

### Environment variables

| Variable | Proposed value / purpose |
|---|---|
| `GEMINI_API_KEY` | Private host secret; never a browser variable |
| `GEMINI_CHAT_MODEL` | Required private account choice; not hard-coded in blueprint |
| `GEMINI_EMBEDDING_MODEL` | `gemini-embedding-001`; changing it requires explicit reindex |
| `CHROMA_PATH` | `.chroma`, resolved under backend; free-host storage is ephemeral |
| `MAX_ITERATIONS` / `MAX_TOOL_CALLS` | `6` / `6` |
| `MAX_PROVIDER_RETRIES` | `1`; only an explicit chat-generation HTTP 503 |
| `MAX_INPUT_TOKENS` / `MAX_OUTPUT_TOKENS` | `16000` / `2048` |
| `REQUEST_TOKEN_BUDGET` / `SESSION_TOKEN_BUDGET` | `48000` / `300000` |
| `REQUEST_TIMEOUT_S` | `60`; model/tool work deadline, not cold-start allowance |
| `RATE_LIMIT_PER_MIN` | `20` process-wide admitted requests |
| `TEMPERATURE` | App default `0.2` |

The frontend uses its existing default `/api` endpoint. No key is needed in
its build. `VITE_API_BASE_URL` should remain unset for this same-origin topology.
The frontend build also reads `../data/products.json`, outside the proposed
`frontend` project root. Confirm the host includes repository files outside
the selected root in its build environment before relying on this recipe.

## Cold starts, streaming and public-demo limitations

Render's free-service documentation describes idle spin-down after 15 minutes
and ephemeral files. Cold starts can therefore include both service wake-up
and fresh embedding/index construction; an unchanged local-index smoke test
does not establish cloud startup time. No paid persistent disk is configured.
Check current host allowances before using the recipe.

External Vercel rewrites provide a proxy, but **end-to-end SSE has not been
verified here**. Check actual POST response `Content-Type: text/event-stream`,
incremental status delivery, stop/cancellation, disconnect handling, retry,
and timeout behavior through both hosts. Do not add CDN caching or response
buffering for `/api/chat`. Cold-start delays can exceed the application's
per-request deadline before the request even reaches the running app.

This is an unauthenticated demo, not a hardened public service. Session IDs
are not authentication; users can start fresh sessions. Process-local limits
reset on restart and do not coordinate across workers/replicas. These limits
are **not an account-wide spend cap or abuse protection**. Review provider
quota/spend controls and exposure before sharing a public AI endpoint. There
is deliberately no authentication/payment architecture added in this phase.
`?debug=1` exposes tool evidence and token details to the user; do not send
personal data. Phone/email redaction is not comprehensive PII detection.

## Deployed acceptance checks — pending

After setting the real proxy and publishing:

```bash
# From the project root; audits the static frontend, not private chat queries.
python scripts/lighthouse.py --base-url https://YOUR-FRONTEND.vercel.app \
  --report-directory lighthouse-phase-6-deployed
```

The runner records the actual served HTML identity and raw JSON/HTML reports
for four routes at 360/768/1280px. Do not compare deployed evidence against
the local-build-only combined gate. Verify deep links, health, no exposed key,
SSE and backend-off fallback separately. Navigation Lighthouse does not prove
field INP; real-user traffic is needed for that.

Local dependency audits show zero **reported production frontend** findings,
but 55 unresolved development-tool advisories (including 13 high).
See `reports/npm-audit-phase-6*.json`; this is not a backend security audit
or a guarantee of safety. Review the older Lighthouse/LHCI toolchain before
running it against untrusted origins. No forced dependency upgrade was made.

## Historical references checked December 7, 2026

- Official Render free-service docs: `https://render.com/docs/free`
- Official Vercel rewrite docs: `https://vercel.com/docs/rewrites`
- Verification record: `reports/phase-6-docs-verification.json`

Host plan/runtime support, external rewrites and proxy limits can change. The
current review could not re-fetch the official documentation, so recheck
these details when selecting the actual accounts. There is no deployed
performance result yet. See `hosting-readiness.md` for the current blockers.
