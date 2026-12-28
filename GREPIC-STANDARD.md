# GREPIC standard — project file

| | |
|---|---|
| Standard | GREPIC web standard v1.0 (the full text is kept by GREPIC, not in this repository) |
| Project | Two marketing sites with FareHarbor booking links + private admin. Own Next.js/Node application, not WordPress |
| Status | Release candidate, not public. Release gate blocked by owner inputs (`OWNER-INPUTS.md`) |

## Limits
| What | Limit | Checked by |
|---|---|---|
| JavaScript on a public page | 10 kB compressed (now about 5 kB) | by hand, `QA-REPORT.md` |
| Third-party requests before consent | 0 | e2e |
| axe WCAG 2.2 AA findings | 0 | e2e, every page |
| Photo size hint | within −3 % / +45 % of the real size | `scripts/check-image-sizes.mjs` |
| Known high/critical vulnerabilities in production packages | 0 | CI, `pnpm audit --prod` |

## Not applicable
WordPress items (plugins, themes, wp-admin), own shop and card payments (booking and payment happen at FareHarbor), public user accounts, more languages (US English only).

## Exceptions
| Item | Reason | Until |
|---|---|---|
| Inline `style` attributes allowed by CSP | crop position of photos; scripts stay strict | permanent |
| HSTS one day, no preload | subdomains of the live domains are unknown | after launch |
| No default share image | no approved photos and colours | owner |
| Backup copy elsewhere, encryption, outside monitoring | prepared, need a target and a passphrase from the owner/host | before launch |
| Enquiry deletion off | period not approved | owner |

## Not tested
Real hosting, HTTPS/certbot, Docker images, systemd, real SMTP, live FareHarbor and GA4, Safari, Firefox, screen readers, real devices, field data from visitors.

## Audit commands
`pnpm audit --prod` · `pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm build` · `pnpm test:e2e` · `pnpm release:gate` · `pnpm sbom` · `node scripts/check-image-sizes.mjs <site> <site>`
