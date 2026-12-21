# Smart delivery — Manila Café pilot

The distance-based pricing and existing delivery scheduling are separate. The
new pricing is **off by default**; previous postal-code pricing is unchanged.
The following gross product amounts are calculated after any product discount:

| Actual driving distance (one way) | Minimum SEK | Delivery SEK | Free from SEK |
| --- | ---: | ---: | ---: |
| 0–3 km | None | 0 | Any non-empty order |
| >3–5 km | 199 | 59 | 449 |
| >5–7 km | 249 | 79 | 549 |
| >7 km | Manual contact / pickup | — | — |

The default origin coordinates correspond to the intended dispatch location;
verify the pin and real routes before activation. Distance is rounded up to
the next metre, never down. Availability and capacity still govern booking.
A threshold is a pilot, not a guarantee of profit. The model does not
automatically combine deliveries or plan vehicle routes. Monitor actual
round-trip travel, time, order contribution and conversion by zone.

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
   - MANILA_SMART_DELIVERY_OUTER_TIERS (optional JSON array of ascending
     maxMeters/minimum/fee/freeFrom integer fields, maxMeters >7000 and <=30000;
     amounts are SEK and nondecreasing. No outer tiers approved yet.)
3. Test quote endpoint throttling and trusted proxy/IP handling on the
   actual hosting infrastructure; do not blindly trust client-supplied IPs.
4. Verify pickup, quotes near thresholds, customer edits, discount changes,
   booking, cancellation, order payment, and manual area fallback. Confirm
   operating capacity, route costs, business terms and privacy notice.
5. Turn on the feature flag only after approval. Revert to false to restore
   the existing checkout pricing (already created orders keep their price).

The server binds the signed 30-minute quote to the normalized address, checks
the current tier, recalculates the product total from the catalog and discount,
and rejects stale/mismatched prices before reserving products or starting a
payment. The order stores only a pricing-tier snapshot, not the signed quote,
routing coordinates or exact provider distance. The customer requests a new
quote when their address changes. No provider request is made when disabled.
