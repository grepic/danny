# Analytics, consent and conversion tracking — setup checklist

Current state: **no analytics loaded** (no GA4 ID configured). Instrumentation is implemented and verified offline.

## Events (allow-list, `packages/core/src/analytics.ts`)
`booking_handoff` (service_id, operator, target_id, placement) · `phone_click` · `email_click` · `directions_click` ·
`inquiry_submit` (topic; only after server success) · `dining_referral` · `service_select` · `planner_complete`
(service_id, capacity_status) · `search` · `share` · `save_experience` · `map_load`.
Parameters are truncated and anything resembling an email/phone is dropped. **`purchase` is never sent from the
website**: a click is not a booking.

## Owner/agency steps
1. Create GA4 properties (one per brand recommended) and grant analyst access by role — no shared passwords.
2. Set `NEXT_PUBLIC_GA4_ID` per app; optionally `ANALYTICS_CROSS_DOMAINS=fareharbor.com,<brand domain>`.
3. Legal review of `/cookies/` and `/privacy/`; regional consent requirements documented by counsel.
4. Test plan (staging): deny → zero requests to google-analytics.com; allow → `page_view` + events in DebugView;
   withdraw → `_ga*` cookies removed, no further hits; verify no PII in any parameter.
5. Purchases: configure FareHarbor's supported GA4 integration (FareHarbor dashboard → analytics settings) so the
   authoritative completed-booking event (value, currency, transaction_id) is sent by FareHarbor, deduplicated by
   transaction id. Mark `purchase` as the key event; `booking_handoff` stays a micro-conversion.
6. Search Console: verify both domains (DNS TXT), submit `/sitemap.xml` only after launch.
7. Google Ads / Meta: not configured; only after written authorization, using imported GA4 key events.
8. Record evidence (screenshots of DebugView, consent tests) and sign `consent-analytics-tested` in the admin.
