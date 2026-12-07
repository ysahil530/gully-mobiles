# Phase 7 components

## HeroSlider

`HeroSlider` renders four catalogue-backed entries from `heroSlides.ts`. The
first slide is rendered immediately; the viewport has a reserved aspect
ratio at each breakpoint. Forward navigation, including wraparound, slides
left over 600ms; backwards navigation slides right. The outgoing slide is
inert and hidden from assistive technology during the transition, then uses
the native `hidden` attribute. Dots, arrow keys and touch swipes navigate
with wraparound. Reduced motion uses an immediate change.

A five-second timer runs only when autoplay is enabled, the tab is visible,
neither hover nor keyboard focus is inside, and reduced motion is not requested.
The live region is off during autoplay and polite when paused. The pause/play
button is visible. React's effect cleanup clears the timer and listeners.

The first slide uses the supplied responsive hero artwork in an absolutely
positioned `<picture>` and is preloaded on initial home-page requests. Its
copy sits on an opaque, high-contrast panel; the image is decorative.
The other slides use the supplied category artwork, loaded lazily and
labelled as illustrative rather than as specific products. The slide dots
and adjacent pause/play icon are centred below the artwork. Previous/next
arrows and the visible slide counter have been removed; keyboard arrows and
touch swipes still navigate. Mouse dots use a compact 32px width; coarse-pointer
dots and the pause/play button retain 44px targets. Individual product photographs remain pending;
see `product-image-prompts.md`.

## ProductCarousel

Each rail takes a title and a list of real products. Its horizontal native
scroller uses scroll snap and renders a partial next card; its controls scroll
one viewport and use measured scroll position to disable at the ends. The
cards remain in natural keyboard order, and the scroller itself supports arrow
keys. There is no autoplay. Reduced motion requests instant scrolling.
Below-fold sections use CSS `content-visibility` with an intrinsic-size
reservation; product photos, once supplied, have dimensions and lazy loading.
Carousel and listing cards prefer an individual product photo when available;
otherwise they show the corresponding category artwork with a visible
illustrative-image label. `ProductImage` shares that behaviour with product
pages, the assistant and the bag, and falls back safely on image-load failures.

## Search and assistant

The header search is keyed to router navigation: its query comes from the
search URL on search pages and clears on other routes. Optional recent searches
are validated, limited to five, saved locally and shown in a dropdown anchored
to the search wrapper. Native autofill is disabled. Tab, Escape, selecting an
entry and clearing history work without a custom keyboard trap.

Selecting an assistant product image or title closes the assistant and follows
the product link; modified clicks retain normal browser link behaviour.
Follow-up history retains card product references, at most 12 turns and
12,000 characters, so card-only answers do not lose their context.

Layouts and responsive styling now use Tailwind utilities in TSX. `styles.css`
contains theme tokens, self-hosted font declarations, shared Tailwind utility
primitives and motion/accessibility rules rather than a legacy component cascade.

## Pagination

`usePagination.ts` derives the page, bounds and numbered/ellipsis range from
the result count and a configurable page-size constant. `Pagination.tsx` is
a reusable labelled navigation component; the current button has
`aria-current="page"`.

The listing uses URL search parameters for query, category, brand, price,
sort and page. Filter/query/sort changes reset the page; invalid values are
normalized. Explicit page changes scroll and focus the results heading and
announce the result range. Browser history and reload restore the URL state.
The existing weak-result Ask AI handoff remains available.

## Tests

The colocated Jest tests cover carousel controls, autoplay pauses, reduced
motion, focus visibility, pagination ranges and URL restoration, and
jest-axe. `frontend/tests/e2e/store.spec.ts` exercises the first hero slide
and pagination across 360, 768 and 1280 px in a production preview.
Automated tests do not replace a manual screen-reader or true browser-zoom
walkthrough.
