# Open issues & assumptions

| # | Issue | Impact | Owner action | Blocking |
|---|---|---|---|---|
| 1 | Zero verified original photos (81 slots) | Labelled placeholders on every image slot | Upload originals + permission in Admin → Media | Yes |
| 2 | Address conflict 404 vs 194 Harbor Blvd; exact dock/map pin | NAP + LocalBusiness address marked `conflict` | Confirm; approve in Admin → Content | Yes |
| 3 | Legal names/DBAs unknown | Footer/legal pages lack entity | Provide official records | Yes |
| 4 | Opening/seasonal hours unknown | Hours not shown, not in schema | Provide; approve | Yes |
| 5 | Capacities 12/14 published but unverified; fishing unknown | Planner shows "provisional"; fishing → contact only | Confirm per vessel incl. crew | Yes |
| 6 | Durations and prices unverified | "Live rate at checkout" everywhere | Optional approved price references | Yes (accuracy) |
| 7 | Double Fun phone conflict (850-316-4224 vs 850-910-3636) and relationship/merchant | Brand phone shown for slide boats | Decide contact path; confirm relationship & media rights | Yes |
| 8 | Black Diamond relationship and media rights | Listed as named provider only | Confirm | Yes |
| 9 | FareHarbor targets not verified with an authorized test | Links active but flagged `published-unverified` | Authorize test procedure; confirm item mapping | Yes |
| 10 | SMTP provider + recipients missing | Production form disabled (fail closed) | Provide SMTP + inbox | Yes |
| 11 | GA4/GSC/Ads access | Analytics off; no banner | Create/authorize property; test consent | Yes |
| 12 | Legal texts not approved | Legal pages noindex + draft notice | Counsel review | Yes |
| 13 | Legacy URL inventory incomplete (only `/boatrentals/` known) | Only .html + one candidate redirect | Export GSC/server logs; extend `redirects.ts` | Yes |
| 14 | Hosting/DNS/TLS, private staging | Only local preview delivered | Choose host; provide DNS access | Yes |
| 15 | Palette approval (Pacific Signature provisional) | Public uses Pacific | Sign-off in Admin → Release gate | Yes |
| 16 | Logo system is a proposal (README in assets) | Existing marks reused as-is | Approve or supply masters | Yes |
| 17 | Rent Boats title mentions jet ski/parasailing on live site | No pages created (unverified) | Confirm whether offered | No |
| 18 | Lighthouse "inspector issues: CSP" over http://localhost (upgrade-insecure-requests) | Lab-only | Re-check on HTTPS staging | No |
| 19 | Docker image build not executed (no Docker daemon in build environment); compose file validated | Deployment path untested | Build on target host | No |

Assumptions: US English public copy; Destin time zone America/Chicago; trailing-slash URLs; one shared MySQL/MariaDB database for
both brands (brand column + RBAC), separate public deployments per domain; admin on a private hostname.

20. `pnpm audit --prod` run 2026-12-06: no known vulnerabilities (re-run before every release). Docker daemon still unavailable here (#19).
21. Deployment path on a real server (docker build, nginx, certbot, DNS) still unexecuted; follow `docs/NASAZENI-CZ.md` step 6 (private staging) first.
22. Competitor analysis is partial: the build environment could not reach competitor domains (DNS ENOTFOUND). See `docs/KONKURENCE-CZ.md` §4.
23. Indicative price table needs real prices and inclusions from the owner; nothing is displayed until approved and published.
24. `INQUIRY_RETENTION_DAYS` is empty: enquiries are kept until the owner approves a period. Off-site backup target, backup passphrase and an outside uptime monitor also need the owner/host.
25. Default share images (Open Graph) need approved photos and the approved palette. Field data (real-visitor speed) needs the launch and, for GA4, consented analytics.
