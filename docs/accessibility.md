# Accessibility status — Phase 2

This is implementation and test evidence, **not a WCAG conformance claim**.

## Implemented

- Skip link; header/navigation/main/footer landmarks; one h1 per page.
- Native search, filters, sorting, pincode and quantity controls; icon names;
  visible focus; route-change main focus; document titles/descriptions.
- Cart and AI-preview dialogs: modal semantics, inert background, focus trap,
  Escape close, focus restoration, body scroll lock, safe-area/dvh sizing.
- Cart announcements live outside the inert shell; result counts and delivery
  feedback are polite live regions. The future assistant does not fake a log.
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
the cart and AI-preview dialogs, keyboard search, skip link, focus wrap and
restoration, delivery errors, 320px reflow and reduced motion.

The automated 200% **zoom-equivalent viewport** case halves the CSS viewport
from 1280×900 to 640×450, exercising responsive media queries. This is not
true browser zoom and must not be reported as a manual zoom pass. A previous
CSS body-zoom approximation was replaced because it does not change media
queries and therefore does not reproduce browser-zoom layout.

`reports/hero-contrast-phase-2.json` records WCAG relative-luminance arithmetic
for the actual hero text colours against every opaque animated-gradient stop
and the underlying/label backgrounds, plus CTA/sticker contrast. Checking the
brightest stop for every light text colour conservatively covers the gradient
interpolations; this is not inferred from an axe score alone.

See `reports/playwright.json`, `reports/jest-results.json` and the unmodified
Lighthouse reports for command-derived evidence.

## Manual checks still pending

**No manual screen-reader pass or actual browser-zoom pass has been performed.**
These remain explicit limitations, to complete in Phase 6 rather than claim
from automation. Suggested reviewer checklist on Windows:

1. With NVDA and Chrome, traverse each route's headings, landmarks, search and
   filters. Confirm rupee/spec labels and pincode errors make sense.
2. Add an item, open the bag, Tab/Shift+Tab, change quantities, remove, Escape;
   verify focus returns and the update is announced once.
3. Open/close the AI preview from a weak search; verify its saved query and
   future-feature wording, without implying a completed answer.
4. Use real Chrome 200% zoom on each route; inspect all controls, content,
   overflow and focus. Repeat on a 320px viewport.
5. Check coarse-pointer/tablet and keyboard-only use on a physical device.

Comparison semantics, EMI range control, streaming answer announcements and
assistant log are Phase 5 UI, not already-passing placeholders.
