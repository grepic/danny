# aloha-pontoon-rentals — standalone GoDaddy staging candidate

Source: 6f3ee118499bf7bf81eeebb3e03ca4a9df62854c, public app only; original development branch is unchanged. The source and static assets are copied into this independent branch; shared libraries are local copies, not runtime services. There is no shared database connection.

This is a **read-only test candidate**, not production or a validated deployment. `npm install`, `npm run build`, `npm start` (honors PORT). GoDaddy must be tested. No lockfile yet; generate and verify before release. The launch wrapper forces staging, noindex, disables booking, analytics and removes database/SMTP configuration. Do not publish, change DNS or connect production data. Intended future domain: alohapontoonrentals.com; ownership and approval must be verified separately.

Missing before production: app-specific admin, separate managed MySQL database with migrated schema and queries, platform email gateway, file storage/backup strategy, authenticated security testing, full release gate, owner-approved content/media/booking and final domain configuration. The original project uses PostgreSQL and is not directly compatible with GoDaddy's MySQL/HTTP-only contract. Marina Café is not implemented in the source project.
