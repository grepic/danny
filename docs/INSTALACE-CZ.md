# Instalace jedním příkazem

## Na jaký hosting to jde
| Typ hostingu | Funguje? | Poznámka |
|---|---|---|
| **VPS / cloudový server** s Ubuntu nebo Debianem a root přístupem (Hetzner, DigitalOcean, Vultr, Contabo, WEDOS VPS apod.) | **Ano – doporučeno** | `./install.sh docker` nebo `./install.sh native` |
| Hosting s „Node.js aplikací" v panelu (Node ≥ 20.9) | Možná | Bez vlastní PostgreSQL použít `--no-db` nebo externí databázi (`--db-url`). **Netestováno.** |
| Klasický sdílený hosting jen s PHP/MySQL (cPanel bez Node) | **Ne** | Tuhle aplikaci tam spustit nejde. Potřebujete VPS. |

**Databáze:** používá se **PostgreSQL** (MySQL/MariaDB ne). Je potřeba pro admin, kontaktní formulář a knihovnu fotek.
Veřejné stránky běží i **bez databáze** (`--no-db`): web se zobrazí z vestavěného obsahu, admin a formulář jsou vypnuté a
návštěvník vidí telefon/e-mail. Databázi lze mít i spravovanou u poskytovatele (`--db-url postgres://… --db-ssl`).

## Postup
```bash
# 1) na serveru: rozbalit ZIP a vejít do složky
unzip destin-complete-1.0.0-rc.3-source.zip && cd destin-complete

# 2) zkontrolovat server (nic nemění)
./install.sh check
```
**A) Docker (nejjednodušší, vše včetně PostgreSQL v kontejnerech):**
```bash
./install.sh docker --domain-aloha alohapontoonrentals.com --domain-rent rentboatsdestinfl.com \
  --owner-email vy@example.com --nginx --certbot --email vy@example.com
```
**B) Bez Dockeru (Node.js + PostgreSQL na serveru):**
```bash
./install.sh native --create-db --domain-aloha alohapontoonrentals.com --domain-rent rentboatsdestinfl.com \
  --owner-email vy@example.com --nginx --certbot --email vy@example.com
```
**C) Soukromý náhled bez domén** (jen IP serveru, vždy `noindex`): vynechte `--domain-*` a `--nginx`:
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

## Co je skutečně vyzkoušeno
**Otestováno** (čistá kopie, lokální PostgreSQL 16, Node 22): `check`, `native --create-db` (instalace, build, migrace, založení vlastníka),
spuštění všech tří aplikací, přihlášení vlastníka s vynuceným MFA, režim `--no-db`.
**Neotestováno:** režim `docker` (v dostupném prostředí neběžel Docker démon), generování služeb systemd, nginx a certbot.
Při prvním použití na serveru počítejte s drobnými opravami a pošlete mi případný výpis chyby.

## Ukázková (demo) data
`pnpm demo:seed` naplní vývojovou databázi označenými ukázkovými daty (obrázky „DEMO PHOTO“, vymyšlené ceny a fakta, demo majitel `demo-owner@example.com` / `Demo-Owner-Password-123`). `pnpm demo:clear` je smaže. Demo data blokují release gate (`demo.removed`) – před ostrým spuštěním je vždy smažte. Nikdy je nespouštějte na produkční databázi.
