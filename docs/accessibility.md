# Accessibility status — Phase 1

This is an implementation status note, **not** a WCAG conformance claim.

The catalogue-review screen has a skip link, header/main/footer landmarks,
one h1, structured product headings, illustration alternative text, fixed
image aspect ratios and a visible keyboard focus style. It has no animated
content or purchase/assistant controls yet. Reduced-motion CSS is in place.

Jest-axe covers the review component, and Playwright/axe covers the production
review route at 360, 768 and 1280 px. The keyboard unit test checks that the
skip link receives focus first. See actual reports under `reports/`.

**Not yet performed:** a manual screen-reader pass, 200% zoom walkthrough,
320 px final-storefront check, animated-hero contrast check, drawer/sheet focus
management or every-route keyboard walkthrough. Those must be performed and
documented as the corresponding UI is built; do not mark them complete from
automated axe results.
