# Instalace jedním příkazem

## Na jaký hosting to jde
| Typ hostingu | Funguje? | Poznámka |
|---|---|---|
| **VPS / cloudový server** s Ubuntu nebo Debianem a root přístupem (Hetzner, DigitalOcean, Vultr, Contabo, WEDOS VPS apod.) | **Ano – doporučeno** | `./install.sh docker` nebo `./install.sh native` |
| Hosting s „Node.js aplikací" v panelu (Node ≥ 22.9) | Možná | Databázi MySQL/MariaDB založte v panelu (phpMyAdmin) a předejte přes `--db-url`. **Na skutečném hostingu netestováno.** |
| Klasický sdílený hosting jen s PHP/MySQL (cPanel bez Node) | **Ne** | Databáze by stačila, ale chybí Node.js, na kterém weby běží. Potřebujete VPS nebo hosting s Node.js. |

**Databáze:** běžná **MySQL 8** nebo **MariaDB 10.6+** (PostgreSQL už se nepoužívá), spravovat ji lze v phpMyAdmin. Je potřeba pro admin, kontaktní formulář a knihovnu fotek.
Veřejné stránky běží i **bez databáze** (`--no-db`): web se zobrazí z vestavěného obsahu, admin a formulář jsou vypnuté a
návštěvník vidí telefon/e-mail. 

**Databáze z hostingu (phpMyAdmin):** v panelu založte prázdnou databázi a uživatele se všemi právy k ní, pak:
```bash
./install.sh native --db-url 'mysql://UZIVATEL:HESLO@HOST:3306/DATABAZE' --owner-email vy@example.com
```
Znaky jako `@ : / # %` v hesle zapište URL-kódovaně (`@` → `%40`, `#` → `%23`). Tabulky se vytvoří samy; ruční import souboru
`packages/db/migrations/001_init.sql` a `002_password_resets.sql` (v tomto pořadí) přes phpMyAdmin je také možný a neškodí. Časy v tabulkách jsou v UTC.
Je-li databáze na jiném stroji, přidejte `--db-ssl`; bez TLS na MySQL 8 jen v důvěryhodné síti (`DATABASE_ALLOW_PUBLIC_KEY=true`).
Potřebná práva: SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES.

## Postup
```bash
# 1) na serveru: rozbalit ZIP a vejít do složky
unzip destin-complete-1.5.0-rc.1-source.zip && cd destin-complete

# 2) zkontrolovat server (nic nemění)
./install.sh check
```
**A) Docker (nejjednodušší, vše včetně MariaDB v kontejnerech):**
```bash
./install.sh docker --domain-aloha alohapontoonrentals.com --domain-rent rentboatsdestinfl.com \
  --owner-email vy@example.com --nginx --certbot --email vy@example.com
```
**B) Bez Dockeru (Node.js + MySQL/MariaDB na serveru):**
```bash
./install.sh native --create-db --domain-aloha alohapontoonrentals.com --domain-rent rentboatsdestinfl.com \
  --owner-email vy@example.com --nginx --certbot --email vy@example.com
```
**C) Soukromý náhled bez domén** (jen IP serveru, vždy `noindex`, weby chrání heslo, které instalátor vypíše): vynechte `--domain-*` a `--nginx`:
```bash
./install.sh native --create-db --owner-email vy@example.com
```
**D) Bez databáze:** `./install.sh native --no-db`

Co instalátor udělá: vygeneruje tajné klíče do `.env` (práva 600), nainstaluje závislosti, zbuilduje všechny 3 aplikace,
spustí migrace, založí prvního vlastníka (zeptá se na heslo, min. 12 znaků), nainstaluje služby systemd (nebo spustí kontejnery),
volitelně nastaví nginx a HTTPS. Opakované spuštění je bezpečné (existující `.env` se nepřepisuje, `--force-env` ho zálohuje a vytvoří nový).

## Co zůstává zavřené (záměrně)
- `INDEXING_APPROVED=false` – web má `noindex`, `Disallow: /` a žádný sitemap, dokud majitel neschválí start (`OWNER-INPUTS.md`, `pnpm release:gate`).
- Admin (port 3010) **není veřejný**. Připojení: `ssh -L 3010:127.0.0.1:3010 uzivatel@server` → http://localhost:3010. Po přihlášení nastavíte dvoufázové ověření.
- E-mail z formuláře nefunguje, dokud nevyplníte `SMTP_URL` a příjemce v `.env`.
- Odkaz „Forgot your password?“ posílá e-mail, potřebuje tedy `SMTP_URL`, `MAIL_FROM` a `ADMIN_PUBLIC_URL` (adresa, na které admin otevíráte). Bez e-mailu vypíše jednorázový odkaz na serveru `pnpm admin:reset-password -- --email vy@example.com`.
- **Aktualizace ze starší verze:** zkopírujte svůj `.env`, spusťte `pnpm install`, **`pnpm db:migrate`** (přidá tabulku `password_resets`) a `pnpm build`.

## Co je skutečně vyzkoušeno
**Otestováno** (čistá kopie, lokální MariaDB 10.11, Node 22): `native --create-db` (instalace, build, migrace, založení vlastníka),
spuštění všech tří aplikací, přihlášení vlastníka s vynuceným MFA, režim `--no-db` (ve starší verzi rc.4). Databázová vrstva a admin navíc na MySQL 8.0.
**Neotestováno:** skutečný sdílený hosting, vzdálená databáze přes TLS, MySQL 5.7, režim `docker` (v dostupném prostředí neběžel Docker démon), generování služeb systemd a certbot.
Při prvním použití na serveru počítejte s drobnými opravami a pošlete mi případný výpis chyby.

## Zálohy, údržba, hlídání
- Instalátor nastaví noční úlohu `/etc/cron.d/destin`: záloha databáze i fotek do `/var/backups/destin`, promazání starých poptávek, kontrola. Poprvé si ji spusťte ručně: `sudo ./deploy/daily.sh`.
- **Nastavte kopii mimo server** (`BACKUP_COPY_TO`) a šifrování (`BACKUP_PASSPHRASE_FILE`), jinak o zálohy přijdete spolu se serverem.
- Obnova: `sudo ./deploy/restore.sh` vypíše zálohy, `sudo ./deploy/restore.sh <datum> --yes` obnoví.
- Staré poptávky se mažou až po vyplnění `INQUIRY_RETENTION_DAYS` (dobu schvaluje majitel).
- Údržba: `sudo ./deploy/maintenance.sh on` a `off`. Zdraví webu: `/healthz/`.
- Náhled s heslem: `SITE_PASSWORD` v `.env`, při ostrém startu smazat a restartovat.

## Rychlost a keš
- `--nginx` nastaví i serverovou keš: stránky se drží minutu, takže zveřejněná změna je vidět zhruba do minuty. Bez nginx je vidět hned.
- Kdo má nginx nastavený z dřívějška, přidá řádky `proxy_cache…` z `deploy/nginx.example.conf`. Hlavička `X-Cache: HIT` znamená, že keš funguje.
- Styl, skript a písma mají v názvu otisk obsahu a prohlížeč si je nechá rok. Po aktualizaci se jméno změní samo, nic se nemaže ručně.

## Ukázková (demo) data
`pnpm demo:seed` naplní vývojovou databázi označenými ukázkovými daty (obrázky „DEMO PHOTO“, vymyšlené ceny a fakta, demo majitel `demo-owner@example.com` / `Demo-Owner-Password-123` – jen pokud v databázi ještě není žádný účet). `pnpm demo:clear` je smaže. Demo data blokují release gate (`demo.removed`) – před ostrým spuštěním je vždy smažte. Nikdy je nespouštějte na produkční databázi.
