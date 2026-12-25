# Audit kódu – 2026-12-07 (rc.4)

**Rozsah:** statická kontrola rizikových vzorů v celém repozitáři, ruční čtení bezpečnostně citlivých částí
(kontaktní endpoint, přihlášení a relace admina, upload a servírování médií, obnova ze zálohy, rate limit, hlavičky),
audit závislostí, a opakovaný běh všech automatických testů. **Nejde o externí penetrační test.**

## Provedené kontroly a výsledek
| Kontrola | Výsledek |
|---|---|
| `pnpm audit` (všechny závislosti) | bez známých zranitelností |
| `eval`, `new Function`, `child_process` | nikde nepoužito |
| `dangerouslySetInnerHTML` | 2 místa: JSON-LD (escapuje `<`) a QR kód MFA (SVG generovaný serverem). V pořádku |
| SQL | všude parametrizované dotazy; dynamické části jsou jen konstanty (seznam sloupců, tabulek). Sloupce při obnově ze zálohy jsou omezeny regulárním výrazem `^[a-z_0-9]+$` |
| Tajné klíče v gitu / `.env` v gitu | nenalezeny |
| Servírování médií | ID musí být UUID, soubor jen `w480/960/1600.webp/avif/jpg`, značka jen povolené; originály se nikdy nevydávají, EXIF/GPS se z variant maže |
| Upload | kontrola magic bytes, limit 15 MB a 80 Mpx, dekódování přes sharp, potvrzení práv k fotce |
| Kontaktní formulář | kontrola původu (Origin), omezení velikosti a typu, rate limit v databázi (hash IP, ne IP), honeypot a minimální doba vyplnění, v e-mailu pro majitele nejsou osobní údaje |
| Admin | scrypt hesla, zámek po 5 chybách, povinné MFA, relace v DB jako SHA-256, cookie `HttpOnly`+`SameSite=Strict`(+`Secure`,`__Host-` v produkci), role vynucené na serveru, audit log |
| Hlavičky | CSP jen s vlastními skripty (admin s nonce), HSTS a `X-Robots-Tag` počítané za běhu (oprava v rc.2), `X-Frame-Options: DENY`, `nosniff` |
| Automatické testy | lint 0, typy 6/6, 53 unit/DB testů, 181 E2E (stav rc.3; aplikační kód od té doby beze změny) |
| Instalátor | otestován (viz `docs/INSTALACE-CZ.md`) |

## Nálezy (žádný kritický ani vysoký)
| # | Závažnost | Nález | Stav / doporučení |
|---|---|---|---|
| 1 | střední (provoz) | Bez `TRUST_PROXY=true` za reverzní proxy sdílí všichni návštěvníci jeden bucket rate limitu (5 zpráv / 10 min dohromady) a všechna přihlášení admina jeden limit | `install.sh` nastavuje `TRUST_PROXY=true` při zadání domén; nginx šablona přepisuje `X-Forwarded-For`. Při ruční instalaci nezapomenout |
| 2 | nízká (výkon) | HTML stránky mají `Cache-Control: no-store` kvůli CSP nonce na každý požadavek, nelze je kešovat v CDN | **Vyřešeno v 1.4.0-rc.1:** veřejné stránky nemají vložené skripty, nonce nepotřebují a dají se kešovat |
| 3 | nízká | Obnova ze zálohy nevaliduje obsah schématy (jen názvy sloupců) | Veřejné aplikace validují každý override při čtení (neplatná hodnota se nezobrazí); obnovu smí jen vlastník |
| 4 | informativní | Cookie `__Host-…` vyžaduje HTTPS; admin přes SSH tunel na `http://localhost` funguje v Chrome/Firefox, v Safari nemusí | Použít Chrome/Firefox nebo HTTPS na privátním hostname |
| 5 | informativní | Docker image obsahuje celý repozitář vč. dev závislostí (velký, ne zranitelný) | Možné zeštíhlení po prvním reálném buildu |
| 6 | informativní | Docker build, systemd a certbot nikdy neběžely (chybí démon/služby); nginx s keší vyzkoušen lokálně v 1.4.0-rc.1 | Vyzkoušet na soukromém stagingu |

## Co audit neřeší
Penetrační test, zátěžové testy, Safari/Firefox a skutečné čtečky obrazovky, integrace s FareHarbor/SMTP/GA4 (nejsou přístupy).
