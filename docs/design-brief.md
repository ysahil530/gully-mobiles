# Phase 7 design brief

**Approved on December 7, 2026:** store name **GullyMobiles**, palette
**A — deep evergreen (`#006B55`)**, and this design brief. Tagline:
**Phones and cameras, curated**. The notes below preserve the approved design
intent and the before-redesign observations; current implementation and
remaining limitations are recorded in [Phase 7 notes](phase-7.md).

The previously requested name was set aside because of a visible retailer
naming conflict. The replacement is the user's choice; no formal brand or
trademark clearance is claimed.

The store remains a fictional demo: product details, prices, ratings, offers,
stock, delivery estimates and policies are not real transactions or services.
Keep that disclosure in the footer and in context wherever needed.

## Reference patterns — structure only

Observed on December 7, 2026. These are independent references for patterns,
not sources for assets, branding, wording, data or claims of affiliation:

1. [Vijay Sales](https://www.vijaysales.com/): prominent shopping navigation
   and structured paths from device categories to brand and price choices.
   **Apply:** make search and category-to-filter discovery easy to find.
2. [Poorvika](https://www.poorvika.com/): identifiable device departments and
   shopping utilities such as location and cart. **Apply:** make departments
   and the cart easy to reach; do not add accounts or authentication.
3. [myG Digital](https://www.myg.in/): separately named deal and product
   discovery sections. **Apply:** give each rail a distinct, factual purpose,
   rather than repeating the same generic product grid.

Do not reproduce a retailer's layout exactly, or use its logo, product
images, offer copy or brand identity.

## What feels generic today

The current home has a purple/lime animated hero, abstract device art,
decorative orbits and stars, and broad lifestyle copy that says little about
the products. Equal-sized pastel category tiles, repeated icon treatments,
similar card grids, and an icon-led benefits strip add visual repetition.
Product images are geometric illustrations; the result feels more like a
concept than a working electronics retailer.

Search cards show a name, highlight, fictional rating and price, but leave
many data-backed details for the product page. That page has one illustration
with a large gallery area, a short title and generous whitespace. The footer
is comparatively thin. On mobile, filters precede results, and the same visual
treatments repeat. These are design observations, not usability measurements.

Baseline captures, from a local **production preview** with the API blocked and
reduced motion enabled:

| Page | 360 px | 1280 px |
| --- | --- | --- |
| Home | [mobile](reports/phase-7-before-redesign/home-360.png) | [desktop](reports/phase-7-before-redesign/home-1280.png) |
| Search | [mobile](reports/phase-7-before-redesign/search-360.png) | [desktop](reports/phase-7-before-redesign/search-1280.png) |
| Product | [mobile](reports/phase-7-before-redesign/product-360.png) | [desktop](reports/phase-7-before-redesign/product-1280.png) |

See the [capture manifest](reports/phase-7-before-redesign/manifest.json) for
routes and conditions. These screenshots are not proof of true 200% zoom,
screen-reader accessibility or field INP.

## Palette — option A selected

The comparison below preserves both proposals; **only option A** was selected
for the redesign.

Both options use warm off-white `#FAF7F0` for the page, white `#FFFFFF` for
surfaces, near-black `#1C1B19` for main text and `#5A5651` for secondary
text. A neutral such as `#D8D2C8` can separate surfaces; its final use needs
checking. Each option uses only its one accent:

| | Option A — deep evergreen | Option B — terracotta |
| --- | --- | --- |
| Accent | `#006B55` | `#9F351D` |
| Character | Calm, technical, considered | Warm, confident, editorial |
| Accent text on page | 6.07:1 | 6.54:1 |
| White text on solid accent | 6.49:1 | 7.00:1 |

Main text on the page calculates to 16.09:1 and secondary text to 6.80:1.
These are **calculated opaque color-pair ratios**, not an accessibility audit.
Test actual text, links, focus indicators, borders, disabled states, image
overlays and interaction states in context. Calculations and method:
[palette contrast report](reports/phase-7-palette-contrast.json).

## Typography and visual rules

- **Heading:** propose Space Grotesk for a distinctive, compact retail
  hierarchy. **Body:** the existing self-hosted Manrope variable font for
  readable labels and product information. No Inter or system font as the
  primary identity. Check the heading font's license, appropriate character
  coverage, file size and availability before using it; no font was added
  for this brief.
- Self-host at most two WOFF2 families, subset where appropriate, limit
  weights and use `font-display: swap`; preload the primary font only after
  validating the effect on performance. Preserve sensible fallbacks.
- Use a 4 px spacing base: `4 / 8 / 12 / 16 / 24 / 32 / 48 / 64` px. Use
  asymmetric section rhythm rather than applying the same spacing everywhere.
- Use a consistent **8 px** corner radius, with borders and dividers preferred
  over prominent shadows. Let content, dimensions and hierarchy—not an icon
  in a colored circle—distinguish sections.
- Design mobile-first at 360 px, then 768 px and 1280 px; verify reflow at
  320 px and actual 200% browser zoom. Controls should reach 44 × 44 px on
  touch layouts and retain clear visible focus.
- Set retailer-style product titles from actual catalogue fields; do not
  imply that a color option is selected or depicted unless that is supported
  by the product data and image.

## Product image direction

Use consistent, realistic studio-style imagery for all 24 fictional
products: unbranded devices and accessories, neutral background, coherent
lighting and perspective, and category-appropriate geometry. Images must not
copy real product designs, logos or photos or imply an unsupported product
feature, included accessory or color. Optimise images, set explicit dimensions
or aspect ratios, and lazy-load those below the fold.

No images have been generated or replaced yet. After approval, if convincing,
consistent images cannot be produced, supply specific prompts for the user to
generate and place in `frontend/public/products/` rather than claiming the
current geometric illustrations are final photography. Any missing asset
must be reported honestly.

## Proposed page structure

- **Home:** a compact announcement bar and header with search, a single hero
  carousel, mixed-size bento-style promotional panels, a deal strip and
  distinct product rails. Make the first offer legible immediately and use
  direct category and product links. Use the approved wordmark as text only.
- **Listing/search:** filters and sort remain available; denser cards show
  catalogue-backed specifications and offers. Keep the Ask AI fallback for
  empty or weak results. Add page-size-8 URL-based pagination only after brief
  approval.
- **Product:** make the image, variant information, price, offers, pincode
  check and purchase action easy to scan; add the requested mobile sticky
  price/Add to cart bar without obscuring content or browser safe areas.
- **Finishing:** design footer link columns and demo-policy links, not-found,
  empty-cart and no-results states, and layout-matched skeletons. The
  seven-day *replacement request* conditions and warranty periods must match
  the fictional policy; no unsupported customer-care hours or real-service
  guarantee. Do not introduce a checkout or payments.

These are directions, not implemented UI. Functional search, filters, cart,
assistant, delivery checks, accessibility and existing data contracts must
continue to work.

## Factual-content guardrails

- Prices, MRP, stock, rating, specifications and offers come from the existing
  catalogue. Derive percentage off consistently from price and MRP; define
  and test the rounding rather than inventing discounts.
- The catalogue has a fictional rating but **no review-count field**. Do not
  make up counts to satisfy the requested card design. Show the existing
  fictional rating without a count unless explicit, reviewed data is supplied.
- Delivery depends on a valid pincode and stock. The current demo policy uses
  first digits 1–3 for 3 days, 4–6 for 4 days, 7–8 for 5 days, and marks 9
  unserviceable; zero stock is unavailable. Never imply universal service or
  show a delivery estimate before the necessary check.
- Show no-cost monthly EMI only for listed eligible terms, with a clear term
  and consistent rounding; not every product qualifies. Exchange bonus is
  separate from any old-device valuation. Do not name real banks.
- The data does not establish a launch date, time-limited sale or countdown,
  customer-care hours, or actual review totals. A festival panel can refer to
  existing catalogue prices and eligible offers, not invented extra discounts.
  A camera discovery panel can replace a claimed launch unless dated launch
  information is added and reviewed.
- The catalogue lists available colors but does not associate each image with
  a color variant. Avoid a false image-to-variant claim. Low-stock hints must
  use a clearly defined threshold and actual stock. Trust and policy labels
  must accurately describe fictional, conditional demo policies.

## Interaction and accessibility direction

For implementation **after approval**, keep the requested detailed behavior
and test requirements in the Phase 7 specification:

- **Hero:** four data-defined slides; first slide visible immediately, with
  appropriately prioritized/preloaded image and reserved geometry at each
  breakpoint. Controls, swipe, keyboard navigation, looping, six-second
  autoplay, visible pause/play, and the specified hover/focus/hidden-tab and
  reduced-motion pauses are required. Use accessible carousel/slide labels,
  appropriate live-region behavior and remove off-screen controls from focus.
  Put text on a solid or subtly tinted panel with measured contrast.
- **Product rails:** scroll-snap, natural focus order, named region and
  controls, no autoplay, and instant scrolling for reduced motion. Show a
  partial next card and keep every item reachable. If controls are hidden on
  touch devices, do not strand keyboard users on hybrid devices.
- **Pagination:** preserve query, filters and sort in the URL, validate page
  numbers and reset when the query, filters or sort changes. Numbered controls
  have a current-page indicator; after navigation focus the results heading,
  scroll to it and announce the requested range. Omit pagination for zero
  results or a single page.
- Meaningful transitions only; animate transform and opacity for 150–300 ms
  and respect reduced motion. Keep motion from delaying the LCP content.
- Verify keyboard, automated axe, 320 px reflow, real 200% zoom and a manual
  screen-reader pass. Automated checks do not substitute for manual review.

## Do not

- Use purple-to-blue or pink gradients, animated gradients, gradient text,
  glassmorphism, blurred glows, floating hero art or looping decoration.
- Copy the references' visuals, marks, wording, layouts or product photos.
- Use unsupported review counts, launch dates, countdowns, statistics,
  testimonials, discounts, service hours or delivery promises.
- Use generic filler such as “elevate”, “seamless”, “unleash”, “next-level”
  or “revolutionary”; use concrete, supported product wording instead.
- Add authentication, checkout, payments, dark mode, voice input, SEO work,
  heavy libraries or new architecture.
- Hide focus, force motion, create horizontal page overflow, or present a
  measurement or accessibility pass that has not actually been verified.

## Rename and verification considerations

The store name is resolved. The rename changes application copy, document
metadata, package identifiers, API title and the active agent prompt. Validated
browser cart/chat data migrates to new keys, preserving the chat session ID;
legacy keys are removed only after a successful write. The internal Chroma
collection name stays unchanged to avoid discarding or re-embedding the local
index. See [Phase 7 rename notes](phase-7.md).
`GalliOS` is a fictional product specification, so changing it would also
change catalogue facts and affected indexed content. Decide separately
whether to change it and account for any required re-indexing.

Earlier reports, evaluation results, older prompt versions and these baseline
screenshots are historical evidence; rewriting them or claiming they never
contained the old name would falsify that evidence. The rename notes report
the scope and intentional historical/compatibility exceptions to the requested
whole-repository search. The existing local folder name is also retained.

The baseline production build passed; its actual output is saved at
[frontend-build-phase-7-before-brief.txt](reports/frontend-build-phase-7-before-brief.txt).
This is not a Phase 7 final performance audit. Phase 6 was approved by the
user, but its recorded live-evaluation API errors, actual deployment and
manual accessibility checks remain unresolved; approval does not change
those results. See [phase-6.md](phase-6.md), [evaluation.md](evaluation.md),
[deployment.md](deployment.md), and [accessibility.md](accessibility.md).

The brief is approved; see Phase 7 notes for verification and outstanding work.
