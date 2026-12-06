# Phase 2 — storefront

Phase 1 data was approved; the catalogue and backend remain unchanged.
No RAG, embedding, Gemini, agent or streaming code is implemented in this phase.
The local backend `.env` was not read, printed or overwritten.

## Built

- Premium light storefront with a purple/lime identity, original floating
  SVG artwork, demo Diwali offer, category tiles, featured products and footer.
- Lazy home, listing/search and product pages; a missing-route state.
- Direct runtime-validated catalogue import; no browser knowledge payload.
  Client keyword search includes name, brand, specs and small Hindi/Hinglish
  synonym rules. `sasta phone` prioritises price; phone intent excludes
  unrelated camera/accessory matches. Filters and sorting remain native.
- Stock-bounded Context cart with localStorage recovery, rupee totals,
  focus-managed drawer and accessible update announcements. No checkout.
- Single approved illustration per product, JSON-derived specifications and
  EMI/exchange offers, and policy-consistent local pincode delivery.
- Tailwind theme colour/font/radius/easing tokens; responsive CSS uses
  Tailwind's sm/lg/xl breakpoint tokens. Self-hosted Manrope with its OFL,
  font swap/preload, fixed image sizes and lazy below-fold SVGs.
- Transform/opacity-only CSS motion, reduced-motion handling, and native
  View Transitions as a safe enhancement for links and header search.

## Choices and limitations

1. Ask AI is an honest **future-feature preview**, with no request sent. A weak
   query is saved exactly in sessionStorage for the later assistant. Streaming,
   generative blocks, citations, comparisons and the EMI slider stay in Phase 5.
2. The approved catalogue has one illustration per product. The gallery
   explicitly shows 01/01; no fake photos or selectable colour variants.
3. The search is intentionally small and deterministic, not semantic or a
   complete Hindi language system. It does not require backend uptime.
4. BrowserRouter's Link viewTransition option is data-router-only. A tiny
   native wrapper/capture handler supplies the enhancement without migrating
   the router architecture or adding a dependency. Unsupported browsers and
   reduced motion navigate normally.
5. Memoization was not added without a demonstrated Profiler benefit.
6. A shell/footer displayed before a lazy route caused measured load-time CLS.
   Initial-route warming plus a full-height nonvisual Suspense fallback prevents
   a visible temporary layout. LCP content itself is never faded in. Cart
   announcements subscribe separately to avoid unnecessary routed-layout
   updates; modal focus prevents scrolling an animated off-screen target.
7. INP is verified only on scripted lab interactions; field INP cannot be
   established before deployment/traffic. Actual browser zoom and a manual
   screen-reader pass are pending; see `accessibility.md`.
8. Lighthouse 12.8.2 is pinned for the installed Node 22.14 environment.
   Tool-only dependency advisories remain; see `performance.md`. No force
   downgrade/major overrides were applied to silence npm audit.
9. The unresolved Phase 1 store-name clash/model-doc verification is unchanged.
   Full CI/Lighthouse CI and deployment are Phase 6, not silently implemented
   ahead of the user's phase approval.

## Review evidence

`reports/checks.json` and its command logs record lint/type/build/Jest/backend/
Playwright results. `performance.md` links the exact navigation, interaction,
bundle and contrast evidence and the before/after table.

- Frontend lint, strict TypeScript and production build: pass.
- Jest: 8 suites, 51 tests passed; `src/lib` coverage is 100% lines and
  96.77% branches (not global component coverage).
- Backend Ruff/format/mypy: pass; pytest: 16 tests passed.
- Playwright: 36 tests passed across the three configured widths.
- Source inventory: 19 frontend source files including CSS; four backend
  application files, with the backend/data unchanged.
- Production lab gate: all 12 route/width audits pass, Performance 96–99,
  Accessibility/Best Practices 100, maximum LCP 2323.8ms, CLS 0 and maximum
  TBT 171.8ms. Initial home JS is 95,180 gzip bytes. Scripted interaction
  upper bounds are 64–128ms, **not field INP**. Minimum hero contrast is 6.39:1.
- Final frontend npm audit: zero production findings; 37 moderate and 10 high
  development-tool findings remain disclosed rather than force-fixed.

**Stop here for user review; Phase 3 requires explicit approval.**
