# GullyMobiles hosting readiness

Review date: December 7, 2026. **Not yet ready for an unrestricted public
launch.** A local production build and offline tests are available, and
deployment recipes exist, but no deployment has been made or verified.
The catalogue, reviews, delivery estimates and cart are fictional; this is
not a functioning merchant or payment system.

## What was checked

- Local configuration identified the chat model without exposing the key.
  Isolated live provider checks produced a mix of successes and HTTP 503s
  for the configured model. Two checks of a separately listed Flash Lite
  model also returned 503. These small checks do not prove an outage,
  identify its cause, or establish full-agent reliability. See the sanitized
  `reports/gullymobiles-hosting-review/*-probe.json` files.
- The backend now gives an explicitly limited local catalogue card for a
  uniquely named product after a model failure or invalid answer, while still
  reporting an error. It is not an AI answer or a replacement for reviews,
  comparisons, policy answers or arbitrary follow-ups.
- One local end-to-end question took 31.98 seconds, used seven model
  generations and a retry, and ended in `invalid_response` before the
  fallback was expanded to cover that outcome. This is a failed quality
  check, not a successful follow-up or proof the final fallback works live.
- The frontend production dependency audit returned zero **reported**
  vulnerabilities on this run. This is not a complete security audit;
  development dependencies and backend packages need independent review.
- The local Phase 7 check passed frontend lint, typecheck, production
  build and 134 Jest tests; backend lint, formatting, typecheck and 189
  pytest tests; and 78 Playwright tests. These checks do not establish
  live-model reliability or deployed hosting readiness. See
  `reports/gullymobiles-hosting-final/checks.json`.
- Subsequent hosting preparation passed 200 backend tests, backend checks
  and the new repository-root frontend build. It did not rerun live-model or
  hosted integration checks. See `reports/hosting-preparation/checks.json`.
- On December 8, 2026, `origin` was configured for the repository supplied by
  the user, who has confirmed private visibility. Git authentication now
  works, and the authenticated remote branch check succeeded with no
  branches. Reviewed source, images, `data/`, prompts and lockfiles were
  committed locally as `8eefdcc` on `master`. New raw reports, private `.env`
  and local Chroma files were excluded. Previously tracked reports remain
  in Git history; local report changes remain uncommitted. A source commit
  and a successful Git connection do not establish hosted readiness.
- Git ignores the local `.env` and Chroma directory. This is not a scan of
  earlier Git history or a guarantee no secrets exist elsewhere.

## Blockers before sharing publicly

1. **AI reliability and quality.** Resolve or mitigate persistent 503s with
   the provider/account or an independently tested model; run representative
   questions and follow-ups from the deployed environment. Current fallback
   handles only a narrow, unambiguous product case. The previous live quality
   evaluation did not pass.
2. **Abuse and spending.** The AI API has no authentication or durable,
   per-user rate/spend limits. Session IDs are not authentication. Limits
   are per process and reset on restart. The 256-session in-memory capacity
   can be exhausted until restart. Implement access control, distributed
   rate limits, retention/expiry, provider-side quota and cost monitoring,
   and a documented shutoff before open public access.
3. **Index persistence.** Startup builds/synchronizes Chroma and can call
   the embedding API. Ephemeral storage can require rebuilding after a
   restart, adding cost and delaying or preventing startup. Choose durable
   storage with backups and a tested restore/reindex process, or use a
   managed vector store. Keep one worker until session/rate/index state is
   designed for multiple instances. Back up an existing Chroma directory
   before upgrading; its legacy collection is renamed in place on startup.
4. **Real hosting configuration.** Both Vercel configurations still contain
   an intentionally invalid placeholder backend. The new preferred
   repository-root `vercel.json` includes the shared `data/` directory by
   building `frontend` from the repository root; its deployed build remains
   unverified. Use a private host secret for the API key, and pick an accessible
   chat model. Do not put the key in any `VITE_` variable.
5. **Deployed integration.** Test the real `/api/health`, model access,
   POST SSE streaming, cancellation, retries, proxy timeouts, cold starts,
   browser refresh/deep links, images, error handling and responsive
   accessibility. A healthy API does not prove Gemini works. Measure
   deployed performance separately; local results are not hosted results.
6. **Product and legal readiness.** This app has no real inventory, checkout,
   payments, orders, identity, merchant policies or customer support. Keep
   the demo disclosure and do not represent its fictional claims as real.
   Before operating a real store, supply real catalogue/fulfilment data,
   compliant policies, privacy and consent handling, real support, and
   independently reviewed payment and security architecture.

## Proposed deployment path

1. Create a private Git repository, review the diff and commit intended
   project files. Connect it to your chosen hosts. Configure CI and confirm it
   passes in the hosted environment.
2. Create the backend service from `render.yaml`, select a supported Python
   runtime and storage plan, and provide the Gemini key and chat model as
   private backend-only environment variables. Keep a single worker.
   The blueprint's token settings are **per-request/session safeguards,
   not a project-wide billing cap**.
3. Create the frontend project using the repository-root configuration, set the
   backend origin using `scripts/configure-deployment.py`, and verify the
   proposed external rewrite handles SSE without buffering or short timeouts.
   The backend remains separately reachable and needs its own access controls.
4. Test the deployed application privately, then review billing alerts,
   access restrictions, retention, incident response and a rollback plan.
   Publish only after the above blockers are addressed.

The initial review could not re-fetch the vendors' documentation. During
staging preparation, official disk, configuration and rewrite documentation
and the Vercel configuration schema were retrieved directly; see
`hosting-quickstart.md`. Confirm current prices, runtime support and
account-specific restrictions before buying or deploying, and test the actual
streaming path. No hosted application was verified. `deployment.md` records
the earlier proposed topology, not a deployed service.

## Rename scope and continuity

The public application, active prompt, package/service names and new Chroma
collection use GullyMobiles. Old browser-storage keys and the old Chroma
collection name remain only as compatibility inputs so existing data can
migrate; regression tests require them too. Historical prompts and recorded
outcomes are preserved rather than falsified. Saved filesystem paths in reports
were normalized to `GullyMobiles` at the user's request after relocation; this
does not mean the historical checks were rerun. The fictional product OS
name is a catalogue specification, not the project name. The rename scan
lists these intentional exceptions.

The user has now renamed the local folder to
`C:\Users\11049869\Desktop\RAG-Store\GullyMobiles`. The earlier automated rename
was denied by Windows, but the old folder is no longer present. Recorded paths
have been updated; `reports/path-relocation/changes.json` records the
path-only normalization, including before/after file hashes. The backend
environment's activation scripts and console launchers were regenerated using
cached, locked dependencies; `uvicorn.exe` and `pytest.exe` run from the new
location. No API-key, model or Chroma-data settings were changed. Reopen the
renamed folder and use fresh terminals when restarting services; see the README
for commands.
