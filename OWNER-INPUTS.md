# Owner inputs required (from OWNER-INPUTS-v0.21.csv, mapped to the new system)

| # | Brand | Input | Where it goes | Gate check |
|---|---|---|---|---|
| 01 | Aloha | Original photos/videos with permission (vessel, location, date, rights per file) | Admin → Media (upload, rights evidence, approve, assign slots) | `aloha.media` |
| 02 | Rent Boats | Own + authorized partner photos for the exact advertised services | Admin → Media (subject owner enforced per slot) | `rent-boats.media`, `operator.*.relationship` |
| 03/04 | Both | Approved logo & identity assets | Replace `apps/*/public/assets/brand/*`; sign-off `brand-assets-approved` | signoff |
| 05 | Both | Legal company names / DBAs | Admin → Content → Business profile → Legal name | `*.legal-name` |
| 06 | Both | Exact address + map pin (194 vs 404 Harbor), partner launch points | `packages/core/src/brands.ts` address + status `approved` (code change, reviewed) | `*.address` |
| 07 | Both | Hours, seasonal hours, phone, email, staffed signage | Admin → Content → Business profile | `*.phone`, `*.hours` |
| 08 | Rent Boats | Relationship to Double Fun & Black Diamond (merchant, media rights) | `packages/core/src/catalog.ts` operators[*].relationship | `operator.*` |
| 09 | Both | Fleet, capacity, fees, terms | Admin → Content → Services (capacity, pricing reference) | `*.capacity` |
| 10 | Both | Privacy, terms, cancellation, weather, refund, accessibility statements | `packages/core/src/content/shared.ts` legal texts; `LEGAL_APPROVED=true` | signoff `legal-texts-approved` |
| 11 | Both | GBP managers and profile IDs | `docs/LOCAL-SEO.md` checklist | — |
| 12 | Both | Domains, DNS, TLS, hosting, legacy URL inventory | `docs/OPERATIONS.md`, `packages/core/src/redirects.ts` | `*.site-url`, signoffs |
| 13 | Both | GA4, GSC, Ads, FareHarbor access (roles, no shared passwords) | env vars, `docs/ANALYTICS.md` | `analytics.ga4` |
| 14 | Both | Authorized booking test procedure + consent approval | `docs/ANALYTICS.md` §test plan | `*.booking`, signoff |
| 15 | Both | Contact delivery provider + recipient inboxes | `SMTP_URL`, `INQUIRY_RECIPIENT_*` | `contact.delivery` |
| 16 | Both | Final private preview approval + rollback plan | Admin → Release gate sign-offs | signoffs |

Owner admin profile setup: run `pnpm admin:create-owner -- --email <owner>` on the server, sign in, enrol MFA with an
authenticator app, then add editors in Admin → Users (temporary password, MFA enforced at first login).

## Pricing table (optional, new in rc.3)
Provide, per service: seasons (name + start/end MM-DD), weekday / weekend / holiday prices per duration, holiday dates for the year,
whether Friday counts as weekend, what is included (fuel, parking, cooler, captain), and the date through which the prices are valid.
Enter them in Admin → Pricing (status `approved` + source), preview, then an owner publishes. Without this nothing is shown.
