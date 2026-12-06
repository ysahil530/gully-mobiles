# Catalogue review decisions

Everything in the catalogue is fictional. Please approve or edit the JSON
before storefront work begins. SVGs are original geometric illustrations.
No real product or manufacturer names are used intentionally; a public
brand/trademark clearance check remains unresolved.

## Products

| Category | Count | Sale-price range | Brand direction |
| --- | ---: | --- | --- |
| Phones | 14 | ₹8,499–₹89,999 | Aarvya, Nivaanq, Taarq |
| Cameras | 6 | ₹16,999–₹72,999 | Drishyaq, Nivaanq, Taarq |
| Accessories | 4 | ₹1,999–₹3,499 | Dhvaniq and catalogue device brands |

Phone names progress from Udaan Mini through Roshni/Nazar to Shikhar Ultra.
Chipsets and GalliOS versions are invented too. Phone specifications follow
the required fields; camera data specifies sensor, mount, video and body
weight. Camera categories are recognisable from names, highlights and specs:
two mirrorless, two compact, two action.

The catalogue includes:

- `ph-13` Nazar Studio at zero stock; every other item has positive stock.
- `ph-01` and all accessories without EMI.
- `ph-02` with interest-bearing EMI eligibility but no no-cost term.
- Progressively larger no-cost term lists on premium phones.
- Exchange bonuses only on eligible phones; **bonus is not old-device value**.
- Included kit lens for Nayan M1; body-only Nayan M2.
- No invented battery runtime or unsupported water depth for cameras.
- Earbud playback listed as the fictional combined case figure, not a
  performed measurement. Charger maximum output is not universal compatibility.

MRP never undercuts sale price. All image paths, IDs and slugs are validated.

## Knowledge

Forty individually authored entries: twelve product reviews, twenty guides,
eight policies. The review product references cover eight phones, three
cameras and one accessory. Word counts come from the recorded validation
command, not estimates (`reports/data-validation.txt`).

Reviews make their fictional/editorial nature explicit. Strengths and
weaknesses cover low-light cameras, battery and warmth where relevant;
earbuds correctly treat camera quality as irrelevant.
Hindi/Hinglish examples are query guidance, not multiple storefront locales.

## Policy choices to approve

| Subject | Fictional decision |
| --- | --- |
| Returns | Replacement request within 7 days for defects, damage or wrong item; no change-of-mind returns |
| Warranty | Phones/cameras: 12 months; accessories: 6 months; exclusions are in `kn-34` |
| Delivery | Valid 6 digits, nonzero first digit; prefixes 1–3: 3 days, 4–6: 4 days, 7–8: 5 days; 9 unserviceable |
| Stock | Zero stock has no delivery estimate; cart does not reserve inventory |
| EMI | 3–24 months, 0–36% annual interest; no-cost only for terms present in product JSON |
| Exchange | Listed bonus only; no valuation or automatic cart deduction |
| Diwali | Catalogue sale prices and eligible offers only; no extra hidden discount or timed sale |
| Privacy | Planned localStorage cart/sessionStorage chat; backend-only API key; no personal details needed |

These policy choices will constrain future tool implementations. They are
not assertions of real postal coverage, legal entitlements or lender terms.

Review priorities: name/brand direction, price ladder, stock, camera kit
contents, offer eligibility, authored opinions and the policy rules above.
