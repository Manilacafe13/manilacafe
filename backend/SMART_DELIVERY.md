# Smart delivery — Manila Café pilot

Area-based pricing and existing delivery scheduling are separate. The feature
remains off by default; when enabled, the server uses the following gross
product amounts after any product discount:

| Verified delivery area | Minimum SEK | Delivery SEK |
| --- | ---: | ---: |
| Local Tynnered–Axel Dahlströms torg zone | None (non-empty order) | 0 |
| Frölunda / Västra Göteborg outside local zone | 150 | 39 |
| Hisingen | 250 | 69 |
| Mölndal / Södra Göteborg (Askim, Hovås, Lindome) | 250 | 69 |
| Centrum (including Majorna outside local zone) | 250 | 59 |
| Nordöstra Göteborg (Bergsjön, Angered, Kortedala) | 330 | 79 |
| Partille / Lerum | 600 | 110 |
| Kungsbacka | 600 | 130 |

No additional free-delivery threshold applies outside the local zone.
Classification uses a geocoder-verified Swedish postcode: 421/426 and
Högsbo 41477–41483 (west); 417/418/422/423/425 (Hisingen);
427/428/431/436/437 (south); 411/412/413/414/416 (central);
415/424 (northeast); 433/443 (Partille/Lerum); 434/439 (Kungsbacka).
The local free zone is operationally approximated by a 3 km road-distance
limit within eligible western postcodes, not an exact neighborhood polygon.
Unlisted postcodes, routes above 30 km, or drive times above 50 minutes
require manual contact or pickup. Actual driving distance and duration still
determine travel capacity and scheduling; distance no longer raises an
eligible area's minimum or fee.

The prices are owner-approved operating terms, not measured profit. Monitor
actual round-trip travel, time, order contribution and conversion by zone.
A threshold does not guarantee profitability. Delivery batching is not
automatically optimized.

## Deployment checklist (do not skip)

1. Review Mapbox account terms, applicable privacy/processor arrangements,
   retention, geocoding/directions billing and service availability; verify
   actual address matching and destination road distance for Tynnered,
   Axel Dahlströms torg and boundaries. Use a test/staging backend and
   non-customer test addresses. Verify order flow through Stripe TEST.
2. Configure server-only Render environment variables (never add keys to git
   or browser Vite variables):
   - MANILA_SMART_DELIVERY_ENABLED=false (default; turn on only after validation)
   - MAPBOX_ACCESS_TOKEN (restricted to the needed APIs by account settings)
   - MANILA_DELIVERY_QUOTE_SECRET (random >=32 characters; separate from JWT)
   - Legacy MANILA_SMART_DELIVERY_OUTER_TIERS is ignored; the area
     pricing table is authoritative. No environment changes are required
     for an already activated installation.
3. Test quote endpoint throttling and trusted proxy/IP handling on the
   actual hosting infrastructure; do not blindly trust client-supplied IPs.
4. Verify pickup, quotes near thresholds, customer edits, discount changes,
   booking, cancellation, order payment, and manual area fallback. Confirm
   operating capacity, route costs, business terms and privacy notice.
5. Turn on the feature flag only after approval. Revert to false to restore
   the existing checkout pricing (already created orders keep their price).

The server binds the signed 30-minute quote to the normalized address, checks
the current area and policy version, recalculates the product total from the catalog and discount,
and rejects stale/mismatched prices before reserving products or starting a
payment. The order stores only a pricing-area snapshot, not the signed quote,
routing coordinates or exact provider distance. The customer requests a new quote automatically when the address changes.
Only if free-text geocoding returns no verified match is a structured query
attempted. Both require matching country, postcode, street and building
number, with a unique coordinate. An ambiguous address or interpolated house
number is not accepted. The quote remains separate from the product price,
so changing the cart does not require another map request. Confirmed
out-of-range addresses return a manual delivery message, and temporary
provider errors offer a retry. The delivery booking ETA uses conservative
existing travel buckets (30–50 minutes for the longer tiers) and the existing
kitchen, closure, stock and payment checks. No provider request is made when
disabled or when pickup is selected.


