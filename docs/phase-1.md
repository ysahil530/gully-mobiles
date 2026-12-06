# Phase 1 — setup and data

Date: December 6, 2026 (Asia/Calcutta).

## Environment

Step 0 confirmed Node 22.14.0, npm 10.9.2, Python 3.13.15, Git 2.41.0 and
uv 0.13.13 on Windows. Full output is in `reports/environment.txt`.
All requested backend dependencies installed on Python 3.13; no 3.12 fallback
or pip/venv fallback was necessary. Use the checked-in locks for repeat installs.

## Built

- A local Git repository, frontend and backend manifests, strict TypeScript,
  ESLint, Ruff, mypy, Jest/SWC/jsdom, Playwright and axe.
- A single browser environment boundary, mocked under Jest; stream and
  browser-API polyfills are present for later tests.
- All requested backend environment defaults. The key is a `SecretStr`,
  never a browser environment variable. A gitignored local `.env` template
  exists; only `.env.example` belongs in version control.
- Product and knowledge contracts in Pydantic/Zod, including offer consistency,
  category-specific specs, unique IDs and catalogue references.
- A health-only FastAPI app and exported OpenAPI contract; no LLM or Chroma
  activity yet.
- Hand-authored JSON and original code-generated SVGs for review. A temporary
  one-time asset builder is ignored; product facts are not generated at runtime.
- A minimal offline catalogue-review screen, not Phase 2 storefront work.
- Repeatable checks with actual output saved to `reports/`.

## Why these boundaries exist

JSON is small enough to validate at startup and import directly in the browser.
That keeps the storefront independent of backend uptime. Pydantic and Zod
duplicate *contracts*, not facts; accepting a little schema maintenance is
clearer than adding a code generator this early. RAG will later retrieve
opinions and explanations, while catalogue tools will remain authoritative
for numerical product facts.

Four backend application files are present. Leaving out an unnecessary
`__init__.py` reserves room for `rag.py`, `tools.py`, `agent.py` and the
evaluation script within the requested source-file target. Seven frontend
source files exist, excluding tests.

## Deviations and unresolved checks

1. **Google documentation verification is blocked.** The attempt to access
   `https://ai.google.dev/gemini-api/docs/models` was redirected to a domain
   denied by the corporate Zscaler policy. No attempt was made to bypass that
   policy. `gemini-2.5-flash` and `gemini-embedding-001` are provisional defaults,
   not a claim about the newest or currently available models. Confirm current
   documentation and account availability before Phase 3 uses the API.
   SDK installation does not prove model availability.
2. **Store name is provisional.** Public brand-clash searching yielded no
   usable verification. Gadget Galli is retained for the local demo, not
   represented as trademark-cleared. Review the name before public deployment.
   The device artwork has no real logos, photos or copied product designs.
3. **Accessory specs were unspecified.** A small discriminated accessory
   contract was added for earbuds, power bank, charger and tripod.
4. **Tiny support tooling:** mypy enables actual Python type checks;
   python-dotenv loads the local environment file; `@axe-core/playwright`
   supports the requested browser accessibility checks. These are not
   architecture changes. No unrequested major runtime dependency was added.
5. **Lighthouse CI is deferred to its intended phase.** Its initial installation
   introduced high-severity transitive audit findings; removing it eliminated
   those high/low findings. The saved full npm audit still reports 18 moderate
   *development-tooling* findings in the Jest/glob dependency chain. Compatible
   fixes and the audit-suggested Jest downgrade were tried; the downgrade
   retained the findings, so the current Jest release was restored. No force
   upgrade or untested cross-major override was applied. The separate
   production audit reports zero findings. This is not a general security
   certification; revisit the tooling before adding Lighthouse.

## Trade-offs and review gate

The catalogue includes an out-of-stock phone and products without EMI so
later UI and agent tests exercise honest negative states. Policies are mock
rules, not statements about actual Indian courier or bank serviceability.
Reviews are fictional authored opinions, not performed lab tests.

The review screen uses system fonts and no rich animations. Full design
tokens, self-hosted fonts, route splitting, search and cart are Phase 2 work.
No Lighthouse or manual accessibility score is claimed at this stage.
**Stop here until the user approves the data and authorises Phase 2.**
