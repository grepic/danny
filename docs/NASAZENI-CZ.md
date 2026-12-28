# Nasazení na ostrý hosting (krok za krokem)

> **Rychlá cesta:** `./install.sh` (viz `docs/INSTALACE-CZ.md`) udělá kroky 2–5 automaticky. Tento dokument je ruční postup.

> **Stav:** kód je otestovaný lokálně (lint, typy, 42 unit testů, 3 buildy, 181 E2E testů). Na skutečném serveru
> s Dockerem a doménami **ještě nic neběželo** – první nasazení proto proveď jako *soukromý staging* (krok 6) a
> teprve potom ostře. Žádná část tohoto postupu nemění stávající produkční weby, dokud sám nepřepneš DNS.

## Co potřebuješ
- VPS s Ubuntu 22.04/24.04 (min. 2 vCPU, 4 GB RAM, 40 GB disk), root/sudo.
- Domény `alohapontoonrentals.com`, `rentboatsdestinfl.com` a **soukromý** hostname pro admin (např. `admin.tvoje-domena.cz`).
- Přístup ke správě DNS.

## 1. Server
```bash
sudo apt update && sudo apt install -y docker.io docker-compose-v2 nginx certbot python3-certbot-nginx git
sudo mkdir -p /opt/destin && sudo chown $USER /opt/destin
```
Nahraj zdrojový ZIP (`destin-complete-1.0.0-rc.1-source.zip`) do `/opt/destin` a rozbal (`unzip ... && mv destin-complete/* .`).

## 2. Konfigurace
```bash
cd /opt/destin
cp deploy/env.production.example .env
# vygeneruj tajemství a vlož je do .env (HASH_SECRET, ADMIN_ENCRYPTION_KEY, PREVIEW_SECRET, DB_PASSWORD):
openssl rand -base64 48
chmod 600 .env
```
`INDEXING_APPROVED` a `LEGAL_APPROVED` nech `false`. Web je pak veřejně dostupný, ale s `noindex`, bez sitemap a s `Disallow: /`.

## 3. Build a start
```bash
docker compose build
docker compose up -d db
docker compose run --rm migrate
docker compose up -d aloha rent-boats admin
docker compose ps
```
Porty jsou vázané jen na `127.0.0.1` (3001 Aloha, 3002 Rent Boats, 3010 admin).

## 4. Prvního vlastníka (admin) založit
```bash
docker compose run --rm admin node --experimental-strip-types packages/db/scripts/create-owner.ts --email TVUJ@EMAIL --name "Owner"
```
(zeptá se na heslo; žádné výchozí účty neexistují; MFA se nastaví při prvním přihlášení).

## 5. Nginx + HTTPS
1. Z `deploy/nginx.example.conf` vytvoř `/etc/nginx/sites-available/destin`, doplň druhou doménu (stejný vzor, port 3002),
   hostname admina a **svoji IP** v `allow` (admin nesmí být veřejný).
2. DNS A záznamy domén nasměruj na server **až po staging testu (krok 6)**.
3. `sudo certbot --nginx -d alohapontoonrentals.com -d www.alohapontoonrentals.com` (stejně druhá doména a admin).
4. `sudo nginx -t && sudo systemctl reload nginx`.
Admin je dostupný i bez veřejné domény přes SSH tunel: `ssh -L 3010:127.0.0.1:3010 uzivatel@server` → http://localhost:3010.

## 6. Soukromý staging (doporučeno jako první)
Použij pomocné domény (např. `aloha.staging.tvoje-domena.cz`), nastav `ALOHA_PUBLIC_URL`/`RENT_BOATS_PUBLIC_URL` na ně a v `.env`
vyplň `SITE_PASSWORD` (oba weby se ptají na heslo). Projdi web, formulář (SMTP), plánovač, admin. Teprve potom ostré domény.

## 7. Ostrý start – pořadí (nikdy dřív, než jsou splněné podmínky)
1. `docker compose run --rm admin node --experimental-strip-types scripts/release-gate.ts` → musí hlásit **READY** (dnes 0/35 owner items (+ `demo.removed`, passes only after `pnpm demo:clear`),
   potřebné vstupy viz `OWNER-INPUTS.md`: fotky, adresa, právní texty, FareHarbor ověření, SMTP, GA4, podpisy).
2. Zálohuj (`./deploy/backup.sh`) a připrav přesměrování starých URL (`packages/core/src/redirects.ts`) z exportu Search Console.
3. V `.env` smaž `SITE_PASSWORD` a nastav `INDEXING_APPROVED=true` (a `LEGAL_APPROVED=true` po schválení textů) → `docker compose up -d aloha rent-boats`
   (**bez rebuildu** – hlavičky a robots se vyhodnocují za běhu). Ověř: `curl -I https://…/` bez `X-Robots-Tag`, `/robots.txt`, `/sitemap.xml`.
4. Search Console: ověř doménu, odešli sitemap. Analytika: viz `docs/ANALYTICS.md`.

## Zálohy, rollback
- Cron (`/etc/cron.d/destin`): `15 3 * * * root cd /opt/destin && ./deploy/daily.sh >> /var/log/destin-daily.log 2>&1`; obnova `./deploy/restore.sh`
- Rollback: vrátit předchozí image/ZIP + `docker compose up -d`; DB migrace jsou pouze přidávací. Podrobnosti `docs/OPERATIONS.md`.

## Co je opravdu otestováno a co ne
Otestováno: produkční režim aplikací (HSTS, noindex/robots/sitemap přepínané za běhu, 404 pro design-review route, admin za loginem).
**Neotestováno:** `docker build` (v dostupném prostředí neběžel Docker démon), nginx konfigurace, certbot, reálný SMTP, FareHarbor, GA4.
