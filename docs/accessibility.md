# Accessibility status — Phase 6

This is implementation and test evidence, **not a WCAG conformance claim**.

## Implemented

- Skip link; header/navigation/main/footer landmarks; one h1 per page.
- Native search, filters, sorting, pincode and quantity controls; icon names;
  visible focus; route-change main focus; document titles/descriptions.
- Cart and assistant dialogs: modal semantics, inert background, focus trap,
  Escape close, focus restoration, body scroll lock, safe-area/dvh sizing.
- Cart announcements live outside the inert shell; result counts and delivery
  feedback are polite live regions. The assistant has `role="log"` with live
  output off and a separate polite completed/stopped/error announcement.
  Stream progress is not read token by token.
- Comparison uses a real captioned table with column/row header scope, sticky
  first column and a keyboard-focusable horizontal-scroll region.
- EMI uses a labelled native range control, keyboard bounds and a named output.
  The visual amount counts up for 250ms, but is aria-hidden; its accessible
  target updates once per control change, not on every animation frame.
- Citations open a labelled, nonmodal source section inside the assistant.
  It is not the separate nested sources drawer from the original spec
  (retained Phase 5 deviation). It remains in the modal's keyboard order.
- Pincode and price-range errors have labeled fields, aria-invalid and
  aria-describedby. Colour labels do not pretend the single illustration is
  a photograph or a selectable variant.
- Fixed illustration dimensions; reduced-motion behavior for floating art,
  reveals, page transitions, drawer and fly-to-cart animation.
- Touch targets are at least 44×44px on the tested routes. Small decorative
  labels were increased to at least 12px, including the footer.

## Automated verification

Production-preview Playwright runs axe on home, listing, product, search and
the missing route at 360/768/1280px, with API traffic blocked. It also checks
the cart and assistant dialogs, keyboard search, skip link, focus wrap and
restoration, delivery errors, 320px reflow and reduced motion. Mocked streams
render comparison/EMI/delivery/source content without using the real API.
Phase 6 adds a true Tab/Enter-only assistant open/send/source/slider/Escape
walkthrough, with generated content checked at 320px and 640px. Home/End keys
exercise range bounds. The new walkthrough runs in each browser-width project.

The automated 200% **zoom-equivalent viewport** case halves the CSS viewport
from 1280×900 to 640×450, exercising responsive media queries. This is not
true browser zoom and must not be reported as a manual zoom pass. A previous
CSS body-zoom approximation was replaced because it does not change media
queries and therefore does not reproduce browser-zoom layout.

`reports/hero-contrast-phase-6.json` records WCAG relative-luminance arithmetic
for the actual hero text colours against every opaque animated-gradient stop
and the underlying/label backgrounds, plus CTA/sticker contrast. Checking the
brightest stop for every light text colour conservatively covers the gradient
interpolations; this is not inferred from an axe score alone.

See `reports/playwright.json`, `reports/jest-results.json` and the unmodified
Lighthouse reports for command-derived evidence.

## Manual checks still pending

**No manual screen-reader pass or actual browser-zoom pass has been performed.**
These remain blocking Phase 6 limitations, rather than claims inferred
from automation. Suggested reviewer checklist on Windows:

1. With NVDA and Chrome, traverse each route's headings, landmarks, search and
   filters. Confirm rupee/spec labels and pincode errors make sense.
2. Add an item, open the bag, Tab/Shift+Tab, change quantities, remove, Escape;
   verify focus returns and the update is announced once.
3. Open the actual assistant from a weak search; verify focus, the saved query,
   status/error/limit/retry/stop announcements and completed-answer behavior.
   Review comparison headers, source chips/section, range labels and output.
   Change EMI with arrows/Home/End and confirm intermediate animation values
   are not announced. Close sources, then Escape; verify focus returns.
4. Use real Chrome 200% zoom on each route; inspect all controls, content,
   overflow and focus. Repeat on a 320px viewport.
5. Check coarse-pointer/tablet and keyboard-only use on a physical device.

Record browser/NVDA versions, date, exact routes/widths, issues and remediation
in a separate manual-pass note before marking this gate complete. Automated
axe cannot establish screen-reader usability, complete contrast coverage,
mobile assistive-technology behavior or WCAG 2.2 AA conformance.
