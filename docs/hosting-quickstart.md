# GullyMobiles: first staging deployment

Prepared December 7, 2026; repository checks updated December 8, 2026.
**No hosted deployment has been made or verified.** This
walkthrough uses the existing Render backend recipe and a repository-root
Vercel static build. Hosting does not resolve Gemini 503s, create real
checkout, or supply authentication and account-wide spending controls.

## Current repository connection — December 8, 2026

The local `origin` is now `https://github.com/ysahil530/gully-mobiles.git`.
The user has confirmed that the repository is private. Git authentication now
works: after the user signed in as `ysahil530`, the authenticated remote branch
check succeeded with exit code zero and no branches. The remote was empty at
this check. Reviewed application changes were committed locally as `8eefdcc`
on `master`; no new raw reports, private `.env` or local Chroma files were
included. Previously tracked reports remain in earlier Git history.

If authentication needs to be restored later, run the following in your own
regular Git Bash terminal through the installed Git Credential Manager:

```bash
cd ~/Desktop/RAG-Store/GullyMobiles
git credential-manager github login --username ysahil530 --browser --force
git credential-manager github list
git ls-remote --heads origin
```

The account list should include the signed-in account. An empty repository may
produce no output from `ls-remote` while still returning exit code zero.
Keep the target repository **Private**. Do not share credentials, browser
login codes, access tokens or API keys in chat. After sign-in, verify the remote
branches and review the source commit before pushing. Do not force-push over
an existing remote branch.

## 1. Create and review a private Git repository

Create a private repository named `GullyMobiles` with your approved Git
provider. Use the existing local repository; do not delete `.git` or reinitialize
it. Do not share a personal access token, `.env`, or API key in chat.

From Git Bash:

```bash
cd ~/Desktop/RAG-Store/GullyMobiles
git status --short

# Stage application files deliberately, not all the raw reports.
git add .gitignore .gitattributes README.md package.json render.yaml vercel.json
git add .github backend data frontend scripts
git add docs/*.md eval/questions.jsonl eval/retrieval-samples.json

git diff --cached --stat
git diff --cached
```

The existing ignore rules exclude the private `.env`, dependencies, build
outputs and local Chroma directory. Check staged content and run a dedicated
secret scan, including Git history, before committing. Historical reports
already in previous commits remain in history; selective staging does not
remove them. New raw report folders are not included by the commands above.
Confirm rights to the supplied images before publishing.

The reviewed application changes are already committed locally as `8eefdcc`.
For future changes, review and commit only intended files. Authenticate and
verify the configured remote before pushing. Do not copy a token into a remote
URL. The first authenticated remote branch check returned no branches; the
local branch is `master`. Use a normal push, never a force-push:

```bash
git push -u origin master
```

## 2. Create the backend service

Connect the repository to your approved backend host. For the existing Render
recipe, use the repository root, not the `backend` subdirectory:

| Setting | Value |
|---|---|
| Runtime | Python |
| Build command | `pip install uv==0.13.13 && uv sync --locked --no-dev --project backend` |
| Start command | `backend/.venv/bin/uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port $PORT` |
| Health path | `/api/health` |
| Instances/workers | One, pending shared-state design |

`render.yaml` contains the initial environment settings. Confirm the host
supports the pinned Python runtime before creating the service. Set
`GEMINI_API_KEY` privately in the backend host dashboard and set
`GEMINI_CHAT_MODEL` to a model actually available to your account. Do not
change the embedding model or delete the existing local index just to fix
generation errors.

### Storage, spending and access: decide before creating resources

The existing blueprint specifies a free instance and no persistent disk.
That is not a durable index deployment. Render's disk documentation states
that disks attach to paid services and only files beneath the mount path are
preserved. Do not enable a paid plan without approving its current cost.

If you choose a supported persistent-disk plan, mount a disk at `/var/data`
and set `CHROMA_PATH=/var/data/chroma` in the backend dashboard. Back up and
test restoration of the index. A fresh hosted index requires embedding API
access and may incur usage charges; startup health waits for index setup.

Keep staging access restricted **at both frontend and backend**. A private
Git repository and an unlisted URL do not make a web service private, and
frontend protection alone does not protect the direct backend URL. The app
currently has no authentication or distributed rate/spend controls. Use
approved host/network access restrictions or add application protection before
exposing the AI endpoint. Configure provider quota, billing alerts and an
emergency shutoff.

## 3. Configure the actual backend origin

After the backend starts, obtain its public HTTPS origin. Run this with the
actual origin, not the example:

```bash
python scripts/configure-deployment.py --api-origin https://YOUR-SERVICE.onrender.com
```

This synchronizes `vercel.json` and `frontend/vercel.json`. It only accepts an
HTTPS origin without credentials, an API path, query or unusual port. Never
pass an API key to it. Review, commit and push the two public configurations.

The default `.invalid` destination is intentionally unusable until this step.
`/api/health` confirms startup, not Gemini generation quality.

## 4. Create the frontend project

Import the same repository into Vercel, using the **repository root** as the
Root Directory. The new root `vercel.json` uses no framework preset and
explicit commands:

| Setting | Value |
|---|---|
| Framework preset | Other / no preset |
| Root Directory | Repository root, not `frontend` |
| Install command | `npm --prefix frontend ci` |
| Build command | `npm --prefix frontend run build` |
| Output Directory | `frontend/dist` |

This includes `data/products.json`, which the frontend imports from outside
its own directory. Commit the optimized images, product image manifest,
fonts and source files; a pre-existing local `dist/` must not be required.
The older `frontend/vercel.json` remains a synchronized alternative but is
not the configuration to use for this repository-root setup.

Do not add `GEMINI_API_KEY` or any other secret as a `VITE_` variable.
Leave `VITE_API_BASE_URL` unset for the same-origin `/api` proxy.

## 5. Verify staging before sharing

- Verify a clean repository checkout can install and build.
- Check health, backend logs and model access independently.
- Check home, search, category and product deep links, refresh, images and cart.
- Check POST `/api/chat` through the frontend proxy: incremental SSE events,
  error responses, disconnect/cancellation and timeouts. External rewrites
  exist, but this application's hosted stream has not been verified.
- Re-run representative AI questions and follow-ups. Persistent 503s or
  invalid answers are failures, even if a catalogue fallback card appears.
- Confirm both direct API access and frontend access are restricted; check
  quota, billing, backups, rollback and secret handling.
- Re-measure hosted performance and accessibility rather than relying on
  local results.

Do not advertise the fictional catalogue, delivery, reviews or cart as real
commerce. See `hosting-readiness.md` for the remaining public-launch blockers.

## Documentation verification

Official Render disk docs, Vercel configuration docs and rewrite docs were
retrieved directly on December 7, 2026. The official Vercel JSON schema
confirmed the root configuration's `framework: null`, custom commands and
output-directory fields. These checks do not validate a deployed service,
plan prices, account permissions, runtime availability or this application's
end-to-end streaming.

Reference URLs:
`https://render.com/docs/disks`,
`https://vercel.com/docs/project-configuration`,
`https://vercel.com/docs/rewrites`,
`https://openapi.vercel.sh/vercel.json`.

## Local preparation checks

The repository-root frontend build, backend lint, deployment-file formatting,
backend typecheck and 200 backend tests passed. This includes tests for both
proxy configurations and the configuration command's secret-file preservation.
Results are in `reports/hosting-preparation/checks.json`. The initial sandbox
run could not access test temporary directories; it is retained separately.
No frontend end-to-end tests, hosted stream or live Gemini evaluation were
rerun in this preparation step.
