# 7. Vývojový proces – týdenní sprinty

Platí od 7. 12. 2026. Cíl: méně produkčních nasazení (kredity Netlify), ověřené vydání jednou týdně a přehled v Notionu.

## 7.1 Rytmus

| Kdy | Krok | Výstup |
|---|---|---|
| Pondělí | **Plánování** – z backlogu v Notionu vybrat 3–5 položek | úkoly sprintu v Notionu (✅ Úkoly, projekt MindBranch, název `MindBranch S<n> – …`, termín = pátek) |
| Út–čt | **Vývoj** – každá změna samostatný PR do větve `vyvoj` | náhled PR (zdarma), testy zelené |
| Pátek | **Vydání** – jeden PR `vyvoj` → `main` | 1 produkční nasazení (15 kreditů), případně migrace + nasazení funkcí |
| Pátek | **Shrnutí** – co je hotové, co se přesouvá | CHANGELOG, zápis do Notionu (projektová stránka + AI karta) |

## 7.2 Větve

- `main` = produkce (mindbranch.cz). Merge do `main` jen v pátek, výjimečně kritická oprava.
- `vyvoj` = rozpracovaný sprint. Netlify ho staví jako branch deploy: **https://vyvoj--mindbranch.netlify.app** (náhled celé verze sprintu, nestojí kredity).
- `claude/<téma>` = jednotlivé změny, PR do `vyvoj`.

Nastavení Netlify (jednorázově): Project configuration → Build & deploy → Branches and deploy contexts:
- *Branch deploys:* Let me add individual branches → `vyvoj`
- *Deploy Previews:* Any pull request against your production branch / branch deploy branches
- Netlify začne `vyvoj` stavět až při **dalším pushi** po uložení nastavení (už mergnuté PR samo nepřestaví). Stejně tak náhled PR vznikne až po dalším commitu do PR.
- Kontrola: v *Deploys* se objeví řádek `Branch deploy: vyvoj@…`.

> **Pozor:** náhledy i `vyvoj` používají **produkční Supabase** (stejná databáze, stejné účty). Proto se migrace a serverové funkce nasazují až v den vydání a musí být zpětně kompatibilní se stávající verzí webu (nové sloupce s výchozí hodnotou, žádné mazání, které starý web potřebuje).

## 7.3 Pravidla

- **Rozpočet kreditů:** 4–5 vydání měsíčně (60–75 kreditů z 300), zbytek je rezerva na opravy. Změny jen v dokumentaci, testech, migracích, funkcích nebo workflow produkční build přeskočí (`netlify.toml` → `ignore`).
- **Kritická oprava** (bezpečnost, nefunkční přihlášení, ztráta dat) jde hned: PR přímo do `main`, pak `main` → `vyvoj`.
- **Připomínky uživatelů a nápady** jdou průběžně do backlogu (Notion, projektová stránka → *Připomínky uživatelů – backlog*), ne rovnou do kódu.
- **Hotovo** = nasazeno na mindbranch.cz a ověřeno, ne jen zelené testy.
- **Databáze a funkce** jen s výslovným souhlasem Hany („nahraj“).

## 7.4 Kontrolní seznam vydání (pátek)

1. Všechny PR sprintu mergnuté do `vyvoj`, náhled `vyvoj--mindbranch.netlify.app` proklikaný.
2. Testy: `npm run test:rls`, `npm run test:functions`, `python3 test/e2e_prod.py`, `npm run test:hesla` – vše zelené.
3. Změnila se příručka? → `node tools/helpdoc.mjs`.
4. CHANGELOG: nová verze s datem (místo „rozpracováno“). Body pište srozumitelně pro uživatele – z nich vzniká banner Novinky. Technické řádky začínejte `DB:`, `Server:`, `Funkce:` – do banneru se nedostanou.
4b. `node tools/novinky.mjs` → `web/novinky.js` (banner a okno O aplikaci). Bez tohoto kroku uživatelé novinky neuvidí.
4c. Web `o-aplikaci.html` a Nápověda v aplikaci (`#helpSheet`) – doplnit nové funkce.
5. Migrace (pokud jsou) → aplikovat do produkce.
6. PR `vyvoj` → `main`, merge → Netlify nasadí web.
7. Serverové funkce (pokud se změnily, nebo příručka) → nasadit.
8. Rychlé ověření na mindbranch.cz (přihlášení, otevření mapy, změněné funkce).
9. Zápis do Notionu, úkoly sprintu → Hotovo, nedokončené → další sprint.
