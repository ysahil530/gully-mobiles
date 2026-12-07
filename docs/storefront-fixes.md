# Storefront follow-up fixes

This follow-up supersedes the old six-second hero/control and repeated
disclosure requirements without changing catalogue facts.

- Product detail, catalogue cards, assistant cards and bag entries use
  `ProductImage`. Individual WebP photos take precedence; supplied category
  illustrations fill missing photos. Load errors fall back to existing
  catalogue SVGs instead of repeatedly requesting a broken asset.
- Removed non-interactive colour chips from product pages; colour data is
  retained in the catalogue, not presented as a selectable variant.
- Routine UI labels and metadata no longer repeat fictional/demo boilerplate.
  The footer explicitly discloses products, prices, ratings, offers, stock,
  delivery, policy and illustration limitations. Source text is not rewritten.
  Prompt `shopping-v4` avoids repeated qualifiers in routine shopping answers,
  but must answer honestly when users ask whether the store is real.
- Hero autoplay is 5,000ms, with existing hover/focus/hidden-tab/reduced-motion
  safeguards. Dots and an icon-only pause/play control form a centred group.
  Visible arrows and counter are removed; swipes and keyboard arrows remain.
- Assistant product images and titles share one link. Selecting it closes the
  modal and navigates; conversation history is retained.
- Header search follows router state. Other routes clear the query.
  Optional recent searches are a validated five-entry, local-only history.
  The dropdown is positioned relative to the same wrapper as the form.
- Tailwind utility classes now implement page/component layouts and responsive
  states. Custom CSS is limited to theme/fonts, shared Tailwind primitives,
  base accessibility and variable-driven motion.

## Token settings

| Limit | Previous default | Updated |
| --- | ---: | ---: |
| Input per model invocation | 8,000 | 16,000 |
| Aggregate output/thinking per request | 800 | 2,048 |
| Total request tokens | 12,000 | 48,000 |
| Total session tokens | 60,000 | 300,000 |

Defaults, `.env.example` and the four corresponding local `.env` entries were
updated without displaying or changing keys/model names. Restart the backend
to load the settings; explicitly exported shell variables still take precedence.
Limits remain enforced, including failed/cancelled-call reservations.
Reaching a genuine session limit requires starting a new conversation; the
frontend does not silently reset the server session or bypass accounting.
Higher limits permit more token consumption, not unlimited access or provider
quota increases.

Follow-up history carries references from card/comparison/widget blocks, at
most 12 turns, 4,000 characters per turn and 12,000 characters total. History
is not a substitute for retrieving current catalogue facts.

## Verification

Regression output is stored in fresh `docs/reports/storefront-issues-*`
directories. Tests include real image loading, assistant-to-product navigation,
colour removal, footer-only boilerplate, recent-search geometry, compact hero
controls, touch targets, offline follow-up accounting and responsive axe checks.
The final suite at `docs/reports/storefront-issues-final-verified/` passed
127 Jest tests, 154 offline backend tests and 75 production-preview browser
tests, plus lint/type checks and the production build. Browser tests include
axe audits at 360, 768 and 1280px, with additional 320px/coarse-pointer checks.
Screenshots at 320, 768 and 1280px are in
`docs/reports/storefront-issues-visual-final/`; the assistant uses a local
response fixture, not a live model.
Individual product photography is still unavailable; category illustrations
must not be represented as exact product photographs. No live model evaluation
or Lighthouse result is claimed by this follow-up.
