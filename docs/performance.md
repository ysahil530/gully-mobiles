# Performance — Phase 2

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

Formal Lighthouse CI/GitHub Actions, deployed URL audits and field data remain
Phase 6. Local budget assertions are already repeatable and saved.
