# Booking, measurement and attribution plan — not connected
Existing live provider link targets were verified as published on https://rentboatsdestinfl.com/ on December 4, 2026. Individual checkout pages were inaccessible in web retrieval. No bookings, payments, GA4 properties or ad campaigns were created.

## Implemented offline QA
`measurement-preview.js` is loaded in the 52 static source pages, separate staging export, and standalone/combined previews. It is OFF by default, does not transmit or persist anything, has no analytics tag/measurement ID, and stores at most 100 synthetic/explicitly opted-in debug records in memory. DevTools: `DestinMeasurement.enableLocalDebug()` then `DestinMeasurement.getLocalEvents()`; `DestinMeasurement.disableLocalDebug()` clears records. This is not a production tracker or consent manager. Output is four allowlisted fields only: event, brand, page, operator. Never send email drafts, query values, names, phone values, search text or personal data. Actual contact form delivery is still pending.

## Event specification
| Event | Producer | Purpose |
|---|---|---|
| booking_handoff_click | website, debug only | Click to one of the three allowed FareHarbor providers; secondary diagnostic |
| phone_click | website, debug only | Click known business number, not a completed call |
| email_draft_open | website, debug only | Click contact draft; not a sent message or lead |
| directions_click | website, debug only | Maps link click, not arrival |
| dining_referral_click | website, debug only | Marina Cafe referral, not dining revenue |
| view_item_grid / view_calendar / view_calendar_single_item / view_item_description / view_book_form / add_to_cart | FareHarbor when supported by actual flow | booking funnel; no local synthetic copies |
| purchase | FareHarbor confirmed transaction only | primary conversion, real transaction ID, value/currency and item details |
| refund | approved accounting/provider implementation | reconcile refunded bookings; avoid duplicate reporting |

## Account setup, pending access
- Inventory existing GA4 properties/data streams, Search Console, Ads, FareHarbor dashboards and affiliate agreement. Prefer no duplicate properties or events. Agree on brand segmentation and whether partner booking dashboards can be tracked for both sites. One merchant-confirmed transaction should not be counted twice across brands. Confirm ownership and revenue attribution; partner gross booking value is not necessarily Danny's revenue.
- Configure website GA4 and FareHarbor using official instructions https://help.fareharbor.com/hc/en-us/articles/42957815081883-Setting-up-Google-Analytics-4-GA4-to-work-with-FareHarbor. Settings > Analytics & Tracking > Add analytics service; use authorized company shortname and actual measurement ID. FareHarbor explains multi-website checkbox limitations for direct links or third-party embeds; test each path rather than assuming it works. Configure unwanted referrals including fareharbor.com and the approved website domains as appropriate; verify cross-domain attribution separately. Do not enable Google Signals or advertising cookies by default; privacy/consent review and applicable legal requirements first.
- Implement production consent manager and consent-aware tag loading after approval; separate staging from production measurement. No PII in URL, event fields or analytics. Check that opting out and withdrawal prevent nonessential tracking as required. Configure actual CSP for approved endpoints, never broadly allow all scripts. No placeholder G- or GTM- identifiers injected into live pages.
- Configure GA4 funnel matching real FareHarbor flows: https://help.fareharbor.com/hc/en-us/articles/42957829280923-How-to-gain-visibility-inside-the-lightframe-with-a-conversion-funnel . Purchase schema https://developers.google.com/analytics/devguides/collection/ga4/reference/events . Use confirmed `transaction_id`, `currency`, `value` and items; record tax/refunds according to the agreed definition. Test an authorized test transaction using provider's supported test procedure; do not charge a real card without explicit authorization. Validate deduplication (Google https://developers.google.com/analytics/devguides/collection/ga4/validate-ecommerce), compare GA4 against FareHarbor reports and account for consent/blockers.
- Import purchase into Google Ads as primary once validated: https://help.fareharbor.com/hc/en-us/articles/42957830296475-Tracking-conversions-in-Google-Ads-using-GA4 . Do not make click and purchase both primary for the same booking. Calls can be separately measured as qualified leads when supported. No campaigns or spend before approval.

## Acceptance checks
1. Each of three booking targets opens exact product / provider and correct location; date and guests reselected in provider; verify desktop/mobile/cancellation and fees. No test payment without authorized test environment.
2. Analytics disabled for nonconsenting sessions as required; debug only staging; production event data contains no user-entered personal information. Phone/booking click counted once; back/forward and reload tested.
3. In approved test checkout: verified transaction appears once; value and currency match merchant report; channel and site attribution correct; cancel path does not generate purchase; no false confirmation.
4. Report: sessions, booking handoffs, real bookings, gross booking value, refunds, approved net revenue/commission, CPA and ROAS. CPA=ad spend/attributed bookings; ROAS=attributed revenue/ad spend using an agreed revenue basis. Do not interpret clicks as bookings. Account data unavailable, no current figures.
