# v0.20 — private staging and migration preparation

**NOT RELEASE READY.** This version adds a separate, reproducible staging export. The original source directories `aloha/` and `rent-boats/`, standalone previews, media tools and brand assets remain v0.19 and are deliberately unchanged. No original photographs have been obtained or integrated; no AI photographic substitutes. Marina Cafe is out of scope.

## What changed
- `staging/aloha/` and `staging/rent-boats/` contain clean routes, with root-relative asset and navigation URLs; 52 page designs including two genuine 404 responses. 2,505 rewritten navigation/form/cross-brand references, 497 rewritten asset references (counts include repeats). Dynamic JS navigation updated for clean URLs. Cross-brand staging references point to the other staging origin, not the inaccessible original Aloha HTTP domain.
- `staging/ROUTES.json` and `CANONICAL-REVIEW-v0.20.csv`: 52 routes, 28 possible production canonical URLs (13 Aloha, 15 Rent Boats); all unapproved. 24 excluded or pending approval. Staging has no canonical tags and no public sitemap. Offline draft sitemap XMLs in `release-drafts/` are not for submission. Production canonical/redirect activation requires approved URLs and complete legacy crawl; existing `/boatrentals/` mapping remains a proposal in URL-MIGRATION-DRAFT.csv. No live domain changes.
- Private staging OG URL and image URLs reference the configured staging origin, while production OG candidates remain in the manifest. 52 graphic OG images retained; final photography and external social crawler testing pending. Staging crawlers intentionally cannot access these images.
- `configure_staging.py`: generates Nginx configuration with Basic Auth, loopback-only listening, noindex response header and robots disallow, no-store cache, real 404, no directory listing, gzip, CSP, anti-framing, referrer/permissions policy, nosniff. POST to static contact route is rejected. No public HTTP exposure; public private preview needs TLS termination at a separately configured secure reverse proxy and authentication. Do not use this config as production configuration. No HSTS claim because loopback HTTP; HSTS should be assessed at actual HTTPS host. No secrets included.

## Run on Linux test machine
Requires Python 3, beautifulsoup4, requests, Pillow, Nginx, htpasswd. Install these using your approved environment. Run from this folder. To make a new export use a new directory (never overwrite existing staging). Default local URLs are http://127.0.0.1:18081/ and http://127.0.0.1:18082/. To prepare for a private HTTPS reverse proxy, set both --aloha-origin and --rent-boats-origin to their real approved HTTPS origins during export. Config only listens on loopback and must stay behind TLS/auth when accessed remotely. Configure firewall and proxy independently; make password file readable by the Nginx worker only as appropriate. Do not commit passwords or auth files.

```sh
python build_staging.py --out staging-local
mkdir -p /tmp/destin-review-runtime
htpasswd -cB /tmp/destin-review-runtime/auth reviewer
python configure_staging.py --stage staging-local --auth-file /tmp/destin-review-runtime/auth --runtime /tmp/destin-review-runtime
nginx -t -c /tmp/destin-review-runtime/nginx.conf
nginx -c /tmp/destin-review-runtime/nginx.conf
python verify_staging.py --stage staging-local --user reviewer --report qa-local.json
nginx -s quit -c /tmp/destin-review-runtime/nginx.conf
```

## Test evidence
Real Nginx 1.26.3 loopback HTTP: 52 anonymous 401 + authorized expected 200/404 route checks; 77 distinct referenced assets return 200 with auth and 401 without auth; 20 additional checks passed (robots, inaccessible source metadata, unknown routes, old .html paths, contact POST rejection, gzip). Checked all seven configured security/robots/cache headers on pages, 50 OG image dimensions via HTTP and all 52 OG image dimensions locally, clean internal link targets. Both JS files pass Node syntax check. Zero detected issues in these specified HTTP checks. Chromium direct HTTP navigation was blocked by administrator: 156 attempted viewport checks and 8 attempted interactions could not run; do NOT interpret these as site failures or passed tests. Previous v0.19 standalone review tests remain historical only. No external traffic during browser attempts, no real domain, TLS, CSP browser compatibility, physical device, live checkout or Lighthouse/CWV verification. See QA-staging-v0.20.json and RELEASE-GATE-v0.20.json.
