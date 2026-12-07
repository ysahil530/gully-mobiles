# Performance — Phase 2 and Phase 6

The sections before **Phase 6** below preserve the historical Phase 2
measurements and decisions. They are not claims about the current assistant.

## Production methodology

Measure the built app with the backend off. Never use the Vite dev server:

```powershell
# Terminal 1, frontend/
npm run build:analyze
node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort

# Terminal 2, project root/
python scripts/lighthouse.py
node scripts/measure-browser.mjs
python scripts/performance.py
```

Run the commands sequentially without other browser/tests competing for CPU.
The navigation matrix uses mobile form factor and simulated mobile throttling
for home, phone listing, product and search, at 360/768/1280px. Wider widths
are still mobile-profile audits, not desktop-profile scores. Each saved
report contains the Lighthouse/browser versions, flags and throttling settings.
The combined gate verifies both complete matrices and the same build hash.

**Exact before/after numbers:** `reports/performance-phase-2.md`, generated
from the recorded reports, not entered manually. JSON/HTML evidence is in
`reports/lighthouse-phase-2/`; the initial failed baseline is preserved in
`reports/lighthouse-phase-2-baseline/`. Intermediate measured failures are
also retained rather than selecting only a passing run.
The Lighthouse HTML is kept verbatim, including its generator's whitespace-only
line. Git whitespace checks exclude only those generated `*.report.html` files;
source code and the hand-written documentation are checked normally.

## Optimizations and measured fixes

- The knowledge JSON is no longer shipped to the storefront; only the small
  catalogue is imported and runtime validated. Route-level lazy modules
  remain separate. No assistant bundle exists until Phase 5.
- `rollup-plugin-visualizer` produces `reports/bundle.html`. Actual home
  script responses before interaction are summed using gzip in
  `reports/initial-js-phase-2.json` against a stricter decimal 120,000-byte
  budget, rather than assuming the entry bundle alone is the whole payload.
- A short Suspense placeholder inside an already-painted shell moved visible
  content/footer when the page arrived. Initial route warming and a
  full-height nonvisual outer fallback remove that temporary layout. The
  measured before/after CLS appears in the generated table.
- A missing favicon caused a real browser console error and reduced Best
  Practices. An original SVG favicon fixes the failed audit.
- Labels below 12px failed Lighthouse's legible-font diagnostic. They were
  increased, with the decorative header tagline omitted on narrow screens
  instead of shrinking it or forcing horizontal overflow.
- SVG illustrations have fixed dimensions/aspect ratios. The hero is
  preloaded and visible immediately; below-fold illustrations are lazy and
  async-decoded. There is one self-hosted variable WOFF2 font, swap/preload,
  with its OFL license. No third-party script/video is loaded.
- Motion uses transform/opacity only; reduced-motion disables continuous
  decoration. No animation library or speculative memoization was added.
- Cart announcements now subscribe in their own small component rather than
  rerendering the whole routed layout for every update. Modal focus uses
  `preventScroll` so focusing a translated, animating drawer does not ask the
  browser to scroll its off-screen close button into view. The pre-fix paced
  tablet-home sample and post-fix diagnostic are saved as
  `reports/interactions-phase-2-paced-before-focus-fix.json` and
  `reports/interactions-phase-2-smoke-768.json`.
- React's built-in `startTransition` schedules opening the larger modal subtree
  and resetting a grid of up to 24 cards without making the input wait for that
  entire render. Close/Escape and normal field input stay synchronous.
  `reports/interactions-phase-2-before-concurrent-render.json` preserves the
  earlier sampled delays. No animation library, memo cache or architecture
  change is involved.

These are single local before/after lab runs, not statistically isolated
causal estimates for every optimization. In particular, machine contention
can change TBT; the first run overlapped other tooling, final measurements
were sequential. Do not attribute the entire change to a byte-size reduction.

## INP is not a navigation metric

Lighthouse navigation reports have **null INP** here. That is neither zero nor
a pass. `reports/interactions-phase-2.json` records Chromium Event Timing for
real trusted scripted inputs under 4× CPU throttling and a 1.6Mbps/150ms network.
Each page exercises local form/cart/modal behavior; the backend is blocked.

For this small sample, the maximum observed interaction duration is used
conservatively rather than discarding outliers. Chromium quantizes durations;
later interactions under 16ms may be omitted. The observer also captures
first-input. The reported upper bound adds a full 8ms quantization margin to
the worst recorded duration and is never lower than 16ms.
The gate fails if evidence is unavailable or its upper bound reaches 200ms.

The initial unpaced browser harness started costly Playwright locator queries
immediately after input, overlapping the input's next paint. The corrected
harness allows 150ms between separate actions (typing still uses 50ms/key),
so the next automation query does not compete with that frame. No application
processing or paint time is subtracted from Event Timing. Both the original
failed sample (`interactions-phase-2-initial.json`) and the paced pre-focus-fix
sample are retained; this harness change is not claimed as an app optimization.

This is **scripted lab responsiveness evidence, not deployed field/CrUX INP**,
and does not establish the 75th percentile for real users. Field verification
belongs after Phase 6 deployment and sufficient traffic.

## Tool version and dependency risks

The environment has Node 22.14.0. Lighthouse 12.8.2 is pinned because the newer
tool release investigated requires a newer Node patch; this phase does not
silently upgrade the user's runtime. Audit reports show:

- `reports/npm-audit-phase-2-production.json`: no production dependency findings.
- `reports/npm-audit-phase-2-final.json`: unresolved development-tool findings,
  including the older Lighthouse/Puppeteer dependency chain and existing
  Jest/glob tooling. The full audit retains severity, affected versions and
  suggested changes.

Do not run the old audit tooling against untrusted sites or feed untrusted
archives/proxies to its browser tooling. No `npm audit fix --force`, untested
major override, or misleading "all dependencies secure" claim was applied.
A runtime/toolchain upgrade and re-audit should be reviewed before deployment.
One sandbox audit returned an empty advisory response; it was rechecked with
approved unrestricted registry access, whose real findings are preserved.

At the end of Phase 2, formal Lighthouse CI/GitHub Actions, deployed URL audits
and field data remained future work. The Phase 6 status is below.

## Phase 6 production methodology and evidence

```bash
# frontend/
npm run build:analyze
npm run lhci
# project root/ — run after LHCI exits, not concurrently
python scripts/audit.py --phase 6
```

The audit wrapper starts/stops a hidden production-preview subprocess and
saves actual command output. Phase-specific filenames preserve the previous
reports. The before measurement used `--phase 6 --baseline`: four navigation
routes at 360px and twelve route/width interaction cases. The post-optimization
measurement audits all twelve navigation and interaction cases. Wider
navigation baselines were **not measured**, and the generated table says so.

`reports/performance-phase-6.md` is generated from the saved direct Lighthouse
reports, with the initial JS before/after and conservative interaction bounds.
`reports/lighthouse-phase-6-baseline/` preserves the failed baseline:
360px product TBT was 214.5ms, and the interaction upper bounds missed 200ms on
search360 (232ms), phones768 (224ms) and product1280 (216ms). Budgets were not
relaxed. Do not discard failures or mistake a missing INP value for zero.

### Targeted optimizations and polish

| Change | Recorded before | Recorded after | Interpretation |
|---|---|---|---|
| Memoize unchanged product cards during pre-debounce typing | 17 React commits, 126.2ms total actual render duration | 17 commits, 24.4ms | Development/jsdom Profiler diagnostic; **not browser INP** |
| Move assistant block validators out of catalogue schemas | Shared initial schema module initialized block contracts | Validators imported only by lazy assistant; exact loaded-byte before/after is in generated report | Zod remains shared for product validation; no assumed byte reduction |
| EMI count-up accessibility | Live output could expose intermediate animated amounts | Stable accessible target plus aria-hidden visual; regression and keyboard tests pass | Accessibility/motion correctness, not a measured latency optimization |

The Profiler's actual samples/command output are
`reports/listing-profiler-before.txt` and `reports/listing-profiler-after.txt`;
the matching scripted scenario is `Listing.profile.test.tsx`. Memo is limited
to ProductCard: React context changes still update it, and cart behavior passed
the full suite. No speculative memoization of the whole application was added.

The direct Lighthouse post-optimization matrix measured Performance **98–99**,
Accessibility **100**, Best Practices **100**, LCP **1919.7–2237.0ms**, TBT
**0–30ms**, and CLS **0**. Its raw JSON/HTML/logs are in
`reports/lighthouse-phase-6/`. These are single local lab runs. Baseline
measurement overlapped some short unit-test tooling; the final performance
runners were sequential after the evaluation and full tests finished. Machine
contention and normal run variation can affect results. Do **not** attribute
all TBT changes to memoization or the small schema-boundary change.

The complete combined local gate passed. The actual initial home JS was
**96,488 → 96,229 gzip bytes**, below 120,000 both times; the assistant chunk
was absent from those initial script responses. Scripted interaction upper
bounds were **32–88ms** across the final twelve cases, and minimum computed hero
contrast was **6.39:1**. This does not turn null navigation INP into a field pass.

### Lighthouse CI and tool differences

`reports/lighthouse-ci-phase-6/` contains twelve actual reports (three per
360px route), the copied assertion results, manifest and derived summary.
All configured assertions passed; Performance medians were 99 on each route.
It uses median Performance/LCP/TBT, pessimistic A/BP/CLS and local filesystem
upload. No public results server or third-party application script was added.

`@lhci/cli` is pinned to **0.15.1**, compatible with local Node **22.14.0**.
The registry release investigated, 0.16.1, required Node >=22.19.0. LHCI's
bundled Lighthouse is **12.6.1**, whereas the direct runner stays **12.8.2**.
Do not use differences between these tools as a causal before/after comparison.
The workflow pins Node 22.19.0 but retains locked dependencies.
Remote GitHub Actions execution has **not** been verified.

### Remaining limits

Navigation Lighthouse still provides no field INP. Scripted Event Timing
remains the conservative laboratory sample described above; actual hosted
network/SSE/cold starts and real-user responsiveness remain unmeasured.
Deployment and sufficient field traffic are needed for those checks.

`reports/npm-audit-phase-6-production.json` reported zero production frontend
advisories. The full audit reported **55 unresolved development findings:
2 low, 40 moderate, 13 high**, including older browser/audit tooling.
This is not a comprehensive security assessment. No forced major upgrade,
runtime replacement or budget relaxation was applied.

## Phase 7 — redesign, measured December 7, 2026

The following is a historical Phase 6 final-build comparison, **not** a
fresh Phase 7 pre-redesign baseline. Both matrices used the direct
Lighthouse 12.8.2 runner, four routes and three viewport widths with mobile
emulation and simulated throttling, one local run per route/width. Variability
and machine conditions mean the differences are not causal evidence.

| Measure | Phase 6 final | Phase 7 pending-image build | Target |
| --- | ---: | ---: | --- |
| Performance | 98–99 | 97–99 | ≥90 |
| Accessibility / Best Practices | 100 / 100 | 100 / 100 | 100 / 100 |
| LCP | 1,920–2,237 ms | 1,865–2,263 ms | <2,500 ms |
| CLS | 0 | 0–0.0011 | <0.05 |
| TBT | 0–30 ms | 0–122 ms | <200 ms |
| Initial home JS, gzip | 96,229 bytes | 98,098 bytes | <120,000 bytes |

The combined local gate passed; Phase 7 sampled interaction upper bounds
were 40–144 ms. These are scripted Event Timing samples, **not field INP**.
The opaque hero text/surface pairs computed to at least 6.49:1; this is not a
complete contrast or accessibility audit. Reports, commands, hashes and
limitations are in `reports/lighthouse-phase-7/`,
`reports/initial-js-phase-7.json`, `reports/interactions-phase-7.json`,
`reports/hero-contrast-phase-7.json` and
`reports/phase-7-production-gate.json`.

Lighthouse CI also passed its configured assertions on the final build:
three runs for each of four routes at 360 px. Its twelve raw reports are in
`reports/lighthouse-ci-phase-7-final/` and the command log is
`reports/lighthouse-ci-phase-7-final.txt`. LHCI uses Lighthouse 12.6.1,
not the direct runner's 12.8.2; its aggregate assertions are not the same
measurement as the single-run matrix above.

All 24 product photographs are still pending, including the first hero image.
The measured LCP is therefore **not the requested image LCP**; adding WebPs
may materially change performance and requires a fresh audit. Rails use
`content-visibility` with intrinsic-size reservation; screenshots that show
all rails explicitly override it for capture. Client-side route warm-up
continues to avoid painting the temporary fallback before the initial page.

## Supplied home imagery — December 7, 2026

These measurements supersede the pending-hero limitation above. Both columns
are **single** local Lighthouse 12.8.2 home-page runs using mobile emulation,
device scale factor 1 and simulated throttling. “Before” is the saved
Phase 7 pending-image build, not the large PNG files; it had no home image
requests. “After” is the earlier eager-home image build, **not the current
route-specific-preload build**, whose Lighthouse run was not authorized.
“Image transfer” includes response overhead and any category images fetched
during the navigation, not just the hero.

| Viewport | LCP before → after | CLS before → after | Image transfer before → after |
| --- | ---: | ---: | ---: |
| 360 px | 2,261 → 2,053 ms | 0.00109 → 0 | 0 → 30,946 bytes |
| 768 px | 2,263 → 2,123 ms | 0 → 0 | 0 → 31,022 bytes |
| 1280 px | 2,233 → 2,139 ms | 0.00018 → 0 | 0 → 42,782 bytes |

In those after runs the high-priority, preloaded hero transferred **7,016**,
**7,092** and **12,670** bytes respectively. Category images account for
the rest; native lazy loading can still fetch nearby images before scrolling.
The LCP element changed from a heading to the responsive hero `<img>`.
The reports are in `reports/lighthouse-phase-7/` and
`reports/lighthouse-hero-images-verified/`. Field performance is not measured.

The supplied PNG originals are retained unchanged, and responsive WebPs were
created with `python scripts/prepare-home-images.py` (Pillow required). The
copy panel is solid `#f5f7f3`; computed contrast for its least-contrast text
pair is 6.02:1 and white on its evergreen button is 6.49:1. Axe also passes
the tested home layouts. This does not substitute for manual accessibility
testing or verification of the content of illustrative photos.

The first two initial image-build Lighthouse runs missed LCP/TBT targets;
they remain in `reports/lighthouse-hero-images-update/` and
`reports/lighthouse-hero-images-repeat/`. An eager-home build met the
three direct home targets, but its Lighthouse CI run failed TBT on product
(225.5 ms median) and search (277.2 ms median); see
`reports/lighthouse-ci-hero-images-verified.txt`. An earlier CI run of a
similar eager-home build passed; results varied between runs.

The current build restores the lazy home chunk and preloads it only on the
home route to avoid loading that code on unrelated routes. Full tests and the
production build passed, but this **current build has not had Lighthouse
remeasured**, so its performance gate remains unverified. Measured initial
home script transfer in the preceding eager-home run was 99,269 → 97,642
bytes including HTTP overhead. No performance difference is claimed as causal
from single lab runs.

Individual catalogue product photographs and those used by slides 2–4 remain
pending. Additions to those images must be separately audited.
