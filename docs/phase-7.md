# Phase 7 — GullyMobiles redesign

This is the historical Phase 7 record. Subsequent changes, including the
in-place Chroma collection migration, are described in `hosting-readiness.md`.

On December 7, 2026 the reviewer selected **GullyMobiles** and **deep evergreen
`#006B55`**. Tagline: **Phones and cameras, curated**.

## Scope

- Updated header/footer text wordmarks, store copy, document titles and meta
  descriptions, API title/OpenAPI snapshot, package names and deployment service
  configuration. No dependency versions or product facts were changed.
- Published an otherwise unchanged shopping prompt as `shopping-v3`; retained
  older versions so earlier logged prompt versions still identify real content.
- Migrated validated cart/chat storage to new keys. A new key takes precedence,
  including an intentionally empty cart/chat. A successful save removes the old
  key; a failed save leaves the old copy available for retry. Chat session IDs,
  history validation and cart stock bounds are preserved.
- Kept the internal Chroma collection name and catalogue specifications
  unchanged: the rebrand does not require paid re-embedding or index deletion.
- Updated the design brief with the confirmed selections. At this initial
  checkpoint only the text wordmark/copy had changed; the later approved
  redesign is documented below.

## Intentional old-name exceptions

This is not a claim that zero old-name strings remain in every file:

- Legacy storage constants and migration regression tests need the exact old
  keys to recover browser data.
- The internal Chroma collection identifier is a compatibility detail, not
  user-visible branding.
- `GalliOS` is a fictional product specification; changing it changes product
  facts and indexed chunks. It is not renamed as part of the storefront brand.
- Historical phase notes, older prompt versions, recorded outcomes and baseline
  screenshots retain their original content. Saved filesystem paths were later
  normalized at the reviewer's request; this is not a rerun of historical checks.
- At the initial Phase 7 checkpoint the local directory was retained for editor
  continuity. The reviewer has since renamed it to `GullyMobiles/`; current
  paths and run commands use that folder. There is no configured Git remote
  to rename.
- Rename documentation mentions these exceptions explicitly.

The public app and active prompt use the new name. The
[saved scan](reports/phase-7/rename-scan.json) records remaining matches
and their exceptions rather than concealing them. Re-run it with:

```powershell
python scripts/verify-rebrand.py
```

It scans tracked and non-ignored untracked text files, not private environment
files, dependencies, caches, binary images, generated builds or Git internals.
The earlier `phase-7-rename/rename-scan.json` was inadvertently refreshed
during the redesign verification; it is not the original checkpoint scan.

## Verification

Run offline checks with fresh phase-specific evidence, without replacing
earlier reports:

```powershell
python scripts/check.py --phase 7 --report-subdir phase-7-rename
```

This runs lint, strict TypeScript, Jest coverage, production build, Ruff,
backend mypy, pytest and production-preview Playwright. New tests cover
legacy cart/chat recovery, precedence, corrupt storage, failed saves, session
continuity, clearing history and the renamed metadata/wordmark.

Results are recorded in `reports/phase-7-rename/`. This partial-phase check
is not the Phase 7 final Lighthouse or design/accessibility sign-off.
Historical Phase 6 live-evaluation, deployment and manual-accessibility
limitations remain unchanged.

### Recorded results — December 7, 2026

All nine checks in [checks.json](reports/phase-7-rename/checks.json) passed:

| Check | Result |
| --- | --- |
| Frontend ESLint / strict TypeScript | Passed |
| Jest | 96 passed |
| Production build | Passed |
| Backend Ruff lint / formatting / mypy | Passed |
| pytest | 153 passed; one existing Chroma deprecation warning |
| Playwright / axe, 360 / 768 / 1280 px | 45 passed, zero skipped/flaky/unexpected |

The initial sandbox run could not load Jest's installed native binding; its
output is preserved. The first unrestricted run exposed a new test expecting
the wordmark's accessible name without its tagline. The assertion was corrected
to include the optional tagline; the failure evidence is retained. The final
run above passed without weakening the application accessibility behavior.

`uv lock --check --offline` also passed using the existing local cache;
dependency versions were not changed. The saved rename scan found **zero
unexpected matching lines**, with the historical/compatibility exceptions
listed explicitly. This does not assert a globally old-name-free repository
or formal brand clearance.

The design brief was subsequently approved; work continued with Steps 3–7.

## Approved redesign

- The storefront uses deep evergreen, warm off-white and near-black, with
  self-hosted Space Grotesk headings and Manrope body type. The home page now
  has four accessible featured slides, department panels of different sizes,
  a catalogue-backed offer, and three horizontal product rails.
- Product cards use catalogue prices, MRP, rating, eligible EMI, exchange
  bonus and low-stock information. The product page adds a mobile sticky
  purchase bar. Search and category results share URL-backed pagination.
  No review counts, generic delivery promises or bank offers were fabricated.
- The footer links to the fictional warranty, replacement and delivery terms.
  There is no customer-care service or invented operating schedule. The
  loading fallback uses a static skeleton; the design has no looping
  decorative motion.
- `components.md` explains the interaction and accessibility decisions.
  Before-redesign captures are in `reports/phase-7-before-redesign/` and
  production redesign captures are in `reports/phase-7-after-final/`.
  Their capture script forces below-fold product rails to render for the
  full-page screenshot; normal browsing keeps content-visibility enabled.

### Photography and other limits

No image generation tool was available in this environment. The storefront
therefore displays clearly labelled, non-illustrated pending-image states
instead of the old cartoon shapes. The 24 specific prompts and filenames are
in `product-image-prompts.md`; put reviewed WebP files in
`frontend/public/products/`, then restart the dev server or rebuild. The
manifest and first-image preload are generated only for files present.
The requested **image as LCP and its visual quality remain unverified** until
those files exist. Current performance measurements describe the pending-image
build, not a photographic final design.

The Phase 6 live evaluation remains a non-passing quality gate (32 API errors
in 40 requests); no new live evaluation was run. Hosting, field INP, manual
screen-reader checks and real browser zoom likewise remain unverified.

The requested review counts and customer-care hours do not exist in the demo
data, so they were not invented. The offer strip is catalogue-backed rather
than claiming a time-limited deal of the day. An actual delivery estimate
requires a pincode and stock check. The application is client-rendered, so
the first slide is available on initial render but is not server-rendered HTML.

### Offline checks

`python scripts/check.py --phase 7 --report-subdir phase-7` passed all nine
checks: lint and strict TypeScript, **111 Jest tests**, production build, Ruff
lint/formatting, mypy, **153 pytest tests**, and **57 Playwright tests** across
360, 768 and 1280 px. The tests include axe checks, URL history, reduced
motion, policy-link focus and page overflow after each rail is rendered.
There is one existing Chroma deprecation warning. Evidence and initial failures
are retained in `reports/phase-7/`.

The separate production Lighthouse matrix and Lighthouse CI assertions passed
on the pending-image build; details and the historical comparison are in
`performance.md`. The final scan found zero unexpected old-name matches while
preserving the documented legacy, indexed-data and historical exceptions.

### Subsequent supplied-image update

The user later provided desktop/mobile hero and three category images in
`frontend/public/{hero-images,mobile-images,camera-images,accessories-images}/`.
Responsive optimized WebPs are in `frontend/public/images/`; originals remain
untouched. The first slide now uses the hero image and the category tiles use
lazy-loaded descriptive images. An earlier build measured the image as LCP;
the subsequent route-preload change has not had its Lighthouse measurements
repeated. Individual catalogue photos remain pending. The before/after
measurements, failed CI run and remaining verification are documented in
`performance.md`.
