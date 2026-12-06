# Analýza konkurence – Destin (stav 2026-12-06)

> **Rozsah a omezení (čti první).** Přímé čtení webů konkurentů se **nepovedlo**: prostředí, ve kterém aplikace vzniká, nemá
> povolený přístup na jejich domény (`getaddrinfo ENOTFOUND` u všech 7 pokusů). Technické měření (rychlost, schema, robots,
> sitemap, obrázkové formáty) proto **není provedeno** a žádná čísla konkurence zde nejsou.
> Níže jsou jen údaje z **výsledků vyhledávání** (úryvky z roku 2025, mohou být zastaralé, neověřené na samotných webech).
> Tabulka s kroky, jak analýzu dokončit, je v sekci 4.

## 1. Co se o konkurenci ví (z vyhledávání, neověřeno na webech)
| Konkurent | Co nabízí (podle úryvku) | Ceny uvedené v úryvku | Poznámky |
|---|---|---|---|
| Destin Vacation Boat Rentals | pontony z Destin Harbor (až 12 osob), dvoupatrový ponton se 2 skluzavkami pro 14 z Okaloosa Island (1318 Miracle Strip Pkwy SE) | – | parkování zdarma při check-inu; plná refundace při zrušení 24 h předem; zdůrazňuje vzdálenost ke Crab Island |
| CrabIsland.com | dvoupatrové pontony se 2 skluzavkami do 14 osob z Destin Harbor | – | – |
| Xtreme H2O | pontony i dvoupatrové se skluzavkou, palivo v ceně | 350 $ půlden / 400 $ celý den (ponton); 500 $ / 600 $ (dvoupatrový) | – |
| Gilligan's Watersports | pontony, 530 Harbor Blvd | stejné stupně 350 / 400 / 500 / 600 $ | – |
| Original Crab Island | pronájmy pontonů z Harbor Blvd | „od 225 $" | – |
| S.E.A. Chase Charters | pontony s kapitánem, trampolína, skluzavky | – | – |
| Fun Destin Adventures | charty s kapitánem; v ceně paddleboardy, šnorchly, hračky | – | – |
| Double Fun Pontoons | dvoupatrový ponton, 2 skluzavky, 14 osob | podzimní sazba 495 $ půlden / 695 $ celý den (Visit Destin) | partner/kontakt s Rent Boats – vztah není potvrzen |
| Destiny Water Adventures | pontony; parkování, palivo a chladicí box zdarma; 12místný s toaletou | – | – |
| Portály (Boatsetter, GetMyBoat, Tripshock, AAA, Marriott) | agregují cizí lodě, fotky, recenze | od ~56 do ~223 $/h (Boatsetter), od 400 $ (Waverez, Fort Walton) | předbíhají ve vyhledávání |

Zdroje: výsledky vyhledávání 2026-12-06 (Tripshock, Boatsetter, AAA Tripcanvas, GetMyBoat, Visit Destin a weby výše).

## 2. Co zákazník porovnává (opakuje se ve všech zdrojích)
palivo v ceně · parkování · chladicí box · kapitán / bez kapitána · kapacita (12 vs 14) · skluzavky · toaleta na lodi ·
vzdálenost od Crab Island · storno podmínky · **viditelná cena bez odchodu ze stránky**.

## 3. Naše pozice (z našeho kódu, ne z měření konkurence)
| Oblast | Stav teď | Co chybí |
|---|---|---|
| Ceny na webu | **Hotové:** sezónní/víkendový/svátkový ceník v adminu, zobrazení na Rates, v rezervačním panelu a v plánovači podle data. Skryje se po expiraci. | Skutečné ceny od majitele (nic nevymýšlím) |
| Zahrnuto v ceně (palivo, parkování, box, kapitán) | Pole existují, hodnoty jsou „neznámé" | Potvrdit s majitelem; zveřejnit na Rates/Compare |
| Srovnání a plánovač | Stránky Compare a Plan hotové | Ověřené kapacity |
| Průvodce, bezpečnost, příjezd/parkování, FAQ | Hotové (obsah je původní, bez vymyšlených faktů) | Doplnit lokální detaily od majitele |
| Skutečné fotky a recenze | **Nejsou** (zástupné obrázky) | Fotky, hodnocení od zákazníků (nelze koupit ani vymyslet) |
| Rychlost (lab) | Lighthouse mobil 91–96, bez fotek | Změřit na HTTPS stagingu se skutečnými fotkami |
| Google Business Profile, citace | Připraveno v `docs/LOCAL-SEO.md` | Účty a ověření provádí majitel |

**Z toho plyne:** nejrychlejší způsob, jak být před konkurencí, jsou (1) viditelné ceny, (2) jasný výčet toho, co je v ceně,
(3) vlastní fotky a skutečné recenze. Technicky je web připraven; obsah a fotky jsou na majiteli.

## 4. Jak analýzu dokončit
1. **Povolit síťový přístup** pro čtení těchto veřejných domén (nastavení prostředí, rozhoduje uživatel):
   `destinvacationboatrentals.com`, `crabisland.com`, `xtremeh2o.net`, `gilliganswatersportsdestin.com`,
   `originalcrabisland.com`, `seachasecharters.com`, `fundestinadventures.com`.
2. Pak pro každý web zjistit: titulek/H1, meta popis, canonical, OG, JSON-LD typy, sitemap/robots, obrázkové formáty,
   Lighthouse (mobil), počet stránek a hloubku obsahu, rezervační systém, viditelné ceny, recenze, GBP.
3. Alternativa bez síťového přístupu: pošli exporty (Search Console, Ahrefs/Semrush, Lighthouse reporty) a doplním tabulku.
