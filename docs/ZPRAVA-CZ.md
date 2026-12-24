# Souhrnná zpráva (CZ)

**Stav:** otestovaná lokální implementace, **není připravena k veřejnému spuštění** — release gate je BLOKOVÁN
(35 položek závisí na majiteli: originální fotografie, ověřená adresa 194 vs. 404 Harbor Blvd, právní názvy,
otevírací doba, kapacity, právní texty, ověření FareHarbor, SMTP, GA4, DNS/TLS, podpisy majitele).

**Co je hotové:** monorepo (Next.js 16, TypeScript, pnpm) se dvěma samostatně nasaditelnými weby — Aloha (Luxury
Coastal) a Rent Boats (Modern Marine, paleta Pacific Signature jako provizorní) — a privátním administrátorským
rozhraním. Všech 24 + 26 stránek z v0.21 převedeno na čisté URL s 308 přesměrováním, skutečná 404. Funkční plánovač
(časové pásmo Destinu, kontrola publikovaných kapacit, u rybaření s neznámou kapacitou jen kontakt), předání do
FareHarbor pouze na registrované URL, kontaktní formulář se serverovou validací, ochranou proti spamu a uložením do
MySQL/MariaDB (funguje i bez JavaScriptu), filtry, porovnání, vyhledávání, galerie s lightboxem, souhlas s cookies
(GA4 vypnuto, dokud není schváleno), technické SEO (kanonické URL, OG, JSON-LD, robots/sitemap uzavřené do schválení),
bezpečnostní hlavičky s CSP nonce. Admin: MFA (TOTP), role owner/editor/viewer, audit log, koncept → náhled →
publikace, knihovna médií s původem a schválením práv, poptávky, release gate, zálohy.

**Testy:** ESLint 0 problémů, typová kontrola OK, 38/38 unit + DB testů, 3/3 buildy, Playwright 181 prošlo / 0 selhalo
ve 4 viewportech, axe WCAG 2.2 AA 0 porušení na všech 50 stránkách, Lighthouse (lab) výkon 91–96, přístupnost 100.

**Neprovedeno:** živá rezervace/platba, reálné odeslání e-mailu, GA4, Search Console, GBP, hostovaný staging,
build Docker image (bez démona), testy čtečkami obrazovky a na reálných zařízeních. Žádné produkční weby ani účty
nebyly změněny. Nebyly použity AI/stock fotografie ani vymyšlené ceny či recenze.
