# 6. Testy, nasazení a provoz

[← Rozcestník](../04-vyvojova-dokumentace.md)

## 6.1 Testovací sady

| Sada | Příkaz | Technologie | Pokrytí | Stav (v1.11.0) |
|---|---|---|---|---|
| RLS | `npm run test:rls` | PGlite (Postgres ve WASM), migrace se spouštějí nad emulací `auth`/`storage` | izolace map, souborů, klíčů, profilů; zákaz povýšení role; blokace; anon; sdílení owner/editor/viewer; `apply_map_patch`; veřejný odkaz; žádosti o pozvánku; 2FA (`aal1`/`aal2`) v RLS; pojistky zamčených map; tabulky asistenta nápovědy | 57/57 |
| Funkce | `npm run test:functions` | Node 22 `--experimental-strip-types`, falešné `Deps`/`ReqDeps` a `fetch` | šifrování a vazba na uživatele; nezveřejnění klíče v chybách; SSRF; limity; cizí soubory; práva správce; žádosti, honeypot, limity IP, tokeny; 2FA v `auth()`, `mfa-reset`; asistent nápovědy (limity, prompt, historie, chyby) | 43/43 |
| E2E | `npm run test:e2e` | Playwright (Python) + Chromium, `file://web/index.html` se simulovaným backendem | přihlášení, pozvánka, úvodní stránka, onboarding, ukládání, karta, štítky, značky, výběr více, filtr, Gantt a časová osa, AI (mock), nahrávky s odhadem, přílohy, .ics, importy (mmap, xmind, opml, mm, text), sdílení a live (mock kanál), veřejný náhled, záloha a obnova, správa uživatelů, mobilní rozložení, prohlídka aplikace, vzhled (světlý/tmavý), 2FA (zapnutí, kód při přihlášení, vypnutí), zamčené mapy (šifra v DB, odemčení, blokace AI a sdílení, šifrované přílohy, změna hesla, odemknutí), asistent nápovědy, klikací odkazy, duplikace mapy a tématu, export do Excelu a PDF, složky, banner Novinky a O aplikaci, e-mail do mapy (adresa, převzetí do větve, počet na dlaždici), žádné JS chyby | 262/262 |
| Hesla v Chromu | `npm run test:hesla` | skutečný Chrome se zapnutým správcem hesel (bez obrazovky `xvfb-run -a npm run test:hesla`) | kdy se nabídka „Uložit heslo“ objevit nesmí, viz níže | 8/8 (v1.19.0) |

### Hesla v Chromu: kdy je nabídka uložit heslo chyba

Playwright má správce hesel vypnutý, proto tohle běžné E2E testy nezachytí. `test/chrome_hesla.py` čte rozhodnutí Chromu z `chrome://password-manager-internals`.

| # | Situace | Očekávání |
|---|---|---|
| H1 | Přihlášení ručně psaným heslem | Chrome se **smí** zeptat, právě jednou (zároveň kontrola, že test nabídku umí zachytit) |
| H2 | Práce s mapami po přihlášení | znovu se **neptá** |
| H3 | Chrome má uložené heslo k účtu | **nedoplní** ho do hesla k mapě ani do API klíčů |
| H4 | Otevření mapy, přejmenování větve, návrat na Moje mapy | **neptá se** (dřív nabízel název větve jako jméno) |
| H5 | Obnovení stránky s `?mapa=` | **neptá se** |
| H6 | Uložení API klíče | **neptá se** |
| H7 | Zamčení a odemčení mapy heslem | **neptá se** |
| H8 | Ve správci hesel zůstaly staré záznamy s názvem větve, tři mapy, otevření z dlaždice i z adresy `?mapa=` | **neptá se**, mapy nezmizí |

Pravidlo: tajný údaj, který není přihlašovací heslo, má `class="sec" type="text"` už v HTML. Přepnutí `type=password` na `text` skriptem nestačí, Chrome si původní typ pamatuje. Spouštět před každým vydáním a při každé změně polí nebo přihlášení.

E2E podrobnosti:
- Mock `window.__MM_BACKEND` je v řetězci `MOCK` na začátku `test/e2e_prod.py`; stav drží v `sessionStorage['__mock']` (přežije reload), volání loguje do `window.__calls` (`calls(pg, 'saveMap')`).
- Pomocníci: `tab(pg, 'Zobrazení')`, `rb(pg, 'Gantt', 'Zobrazení')`, `node(pg, 'Název tématu')` (vrátí uzel), `check(název, podmínka, info)`.
- Screenshoty v `test/shots/` (gitignored) – rychlá vizuální kontrola.
- Testovací soubory v `test/fixtures/`.
- Test selže i při jakékoli nezachycené JS chybě (`pageerror`).

Typová kontrola funkcí: `npx deno check supabase/functions/api/index.ts supabase/functions/public/index.ts`.

## 6.2 Pipeline nasazení

```
 větev ──push──► PR na GitHubu ──► Netlify Deploy Preview (zdarma, deploy-preview-N--mindbranch.netlify.app)
                     │
                     ├── 1. testy lokálně zelené (RLS, funkce, E2E)
                     ├── 2. ruční kontrola v náhledu
                     ├── 3. migrace → Supabase (db push / apply_migration)     ← vždy PŘED merge
                     ├── 4. funkce → Supabase (functions deploy), pokud se změnily
                     └── 5. merge do main ──► Netlify production deploy (≈ 1–2 min, stojí kredity)
```

- Netlify build: `node tools/netlify-config.mjs` vytvoří `web/config.js` z proměnných prostředí, publikuje se složka `web/` (`netlify.toml`). Hlavičky z `web/_headers` (CSP s hashem skriptu – **musí být přegenerované a commitnuté**).
- Netlify kreditový tarif: produkční deploy ≈ 15 kreditů, měsíční limit 300, reset k datu obnovy tarifu. Náhledy PR kredity nečerpají. **Sdružuj změny** a merguj méně často.
- Repozitář je veřejný – Netlify na free plánu jinak blokuje deploye commitů od „nerozpoznaných“ autorů.
- Migrace jsou zpětně kompatibilní se starou verzí webu (přidávají, nemažou), takže krok 3 před merge je bezpečný.

### Přihlášení v náhledu PR
Supabase po OAuth / magic linku přesměruje jen na povolené adresy. Pro náhledy přidej do Redirect URLs `https://*--mindbranch.netlify.app/**`. Funkce AI v náhledu nefungují (CORS `APP_ORIGIN` obsahuje jen produkční domény) – záměrně.

## 6.3 Prostředí

| Prostředí | Web | Backend | Poznámka |
|---|---|---|---|
| Produkce | mindbranch.cz (+ www, mindbranch.netlify.app) | Supabase `zkqhhhgwfxxicuekbekb` | větev `main` |
| Náhled PR | deploy-preview-N--mindbranch.netlify.app | **stejný produkční Supabase** | pozor: data jsou ostrá |
| Lokálně | localhost | produkční nebo lokální Supabase (`supabase start`) | viz [02](02-lokalni-vyvoj.md) |

Samostatné stagingové Supabase zatím není – rizikové změny schématu proto testuj na lokálním stacku nebo na větvi Supabase (Branching), než je aplikuješ do produkce.

### Úspora kreditů Netlify a keep-alive Supabase
- `netlify.toml` → `ignore`: produkční build proběhne jen při změně `web/` nebo `tools/netlify-config.mjs`. Merge, který mění jen dokumentaci, testy, migrace, serverové funkce nebo workflow, nový deploy nespustí (a nestojí kredity). Náhledy PR se stavějí vždy.
- `.github/workflows/keepalive.yml`: na Free plánu Supabase pozastavuje projekty po týdnu bez aktivity. Workflow jednou denně načte veřejný `config.js` z mindbranch.cz a zavolá `rpc/public_map` s neplatným tokenem (skutečný dotaz do DB, odpověď `null`). Spustit ručně: GitHub → Actions → *Supabase keep-alive* → *Run workflow*. GitHub plánované workflow ve veřejném repu vypne po 60 dnech bez commitu – pak ho stačí znovu zapnout v Actions. Po přechodu na Pro workflow smaž.

## 6.4 Monitoring a logy

| Co | Kde |
|---|---|
| Chyby a výkon DB, bezpečnostní poradce | Supabase → Advisors (Security / Performance) |
| Logy funkcí | Supabase → Edge Functions → Logs |
| Logy přihlášení | Supabase → Authentication → Logs |
| Realtime | Supabase → Realtime → Inspector |
| Deploye webu | Netlify → Deploys (log buildu), e-mail při selhání |
| E-maily | Resend → Emails (doručení, odmítnutí) |
| Spotřeba AI | tabulka `ai_usage` (viz [04 – dotazy](04-databaze.md#47-užitečné-dotazy-pro-provoz)) |

Aplikace nemá vlastní analytiku ani error tracking (záměrně – soukromí). Uživatelé hlásí chyby screenshotem; hlášky v UI jsou česky a konkrétní.

## 6.5 Zálohy a obnova

- **Uživatelská záloha:** úvodní stránka → Zálohovat vše (ZIP, viz [frontend 3.14](03-frontend.md#314-import-export-záloha)).
- **Databáze – noční záloha (GitHub Actions `db-backup.yml`):** Free tarif Supabase nemá automatické zálohy, proto workflow *Záloha databáze* každou noc (1:23 UTC) udělá `supabase db dump` (role, struktura, data včetně `auth.users`), zabalí je a zašifruje GPG (AES-256) heslem `BACKUP_PASSPHRASE`. Výsledek je artefakt běhu, drží se 90 dní. Secrets: `SUPABASE_DB_URL` (Session pooler, GitHub runnery nemají IPv6) a `BACKUP_PASSPHRASE`. Jednou měsíčně si jednu zálohu stáhni mimo GitHub. Placený tarif: Database → Backups (+ PITR), workflow pak může zůstat jako druhá kopie.
- **Obnova ze zálohy** (vyzkoušet nanečisto na novém prázdném projektu, ne na produkci):
  1. GitHub → Actions → *Záloha databáze* → běh → Artifacts → stáhnout a rozbalit ZIP.
  2. `gpg --decrypt mindbranch-db-….tar.gz.gpg > zaloha.tar.gz` (zadat `BACKUP_PASSPHRASE`) a `tar -xzf zaloha.tar.gz`.
  3. Do cílového projektu: `psql --single-transaction --variable ON_ERROR_STOP=1 --file roles.sql --file schema.sql --command 'SET session_replication_role = replica' --file data.sql --dbname "<připojovací řetězec cíle>"`.
  4. Ručně znovu: nastavení Auth (Site URL, přesměrování, SMTP, Google, MFA), Vault (`mindbranch_kek` – **bez stejného klíče nejdou dešifrovat uložené AI klíče uživatelů**), `private.app_config`, secrets funkcí, nasazení funkcí, bucket `attachments` a soubory (DB záloha je neobsahuje), `config.js` na Netlify.
  5. Zamčené mapy jsou v záloze jako šifra a otevřou se původním heslem uživatele.
- **Storage:** soubory v bucketu `attachments` záloha DB nepokrývá; uživatelské ZIP zálohy je obsahují.
- **Kód:** GitHub; Netlify drží historii deployů – **rollback webu** = Deploys → starší deploy → *Publish deploy* (nic nestojí).
- **Rollback DB:** migrace nemají automatický „down“; vrácení = nová migrace, která změnu odstraní.

## 6.6 Incidenty

Postupy pro únik klíčů, blokaci účtu a podezřelou aktivitu jsou v [03-zabezpeceni.md, kapitola 11](../03-zabezpeceni.md). Doplňky pro vývojáře:

| Situace | Postup |
|---|---|
| Produkční deploy rozbil aplikaci | Netlify → Deploys → poslední funkční → Publish deploy; oprava v novém PR |
| Prázdná stránka, v konzoli CSP | v PR chybí přegenerované `web/_headers` (`node tools/csp.mjs`) |
| Ukládání selhává po vydání | zkontroluj, že je aplikovaná migrace, kterou nový web potřebuje (`npx supabase migration list`) |
| Funkce vrací 500 | logy funkce; chybí secret nebo Vault (`get_server_config`) |
| Sdílení / live nefunguje | Realtime → Inspector, politiky `mb_map_read` / `mb_map_write`, role v `map_shares` |
| E-maily nechodí | Resend dashboard (doména ověřená?), SMTP v Supabase Auth, `RESEND_API_KEY` |

## 6.7 Release checklist

- [ ] Testy: RLS, funkce, E2E zelené; `deno check` bez chyb.
- [ ] `node tools/csp.mjs` a commit `web/_headers` + `web/.htaccess`.
- [ ] `CHANGELOG.md` (verze, datum, změny DB).
- [ ] Nápověda v aplikaci, příručka, bezpečnost, vývojová dokumentace aktualizované.
- [ ] Změnila se příručka (`docs/01`)? → `node tools/helpdoc.mjs` a nasadit funkci `api`.
- [ ] Deploy Preview zkontrolovaný (desktop + mobil, světlý + tmavý režim, klíčové toky).
- [ ] Migrace aplikované do produkce, Advisors bez nových problémů.
- [ ] Funkce nasazené (pokud se měnily), secrets kompletní.
- [ ] Merge PR → po nasazení rychlý smoke test na mindbranch.cz (přihlášení, otevření mapy, uložení, sdílený náhled).
- [ ] Projektová karta v Notionu aktualizovaná.

## 6.8 Známá omezení a roadmapa

| Oblast | Stav | Možný další krok |
|---|---|---|
| Souběžná editace téhož tématu | poslední zápis vyhrává | zámky na téma / CRDT (Yjs) |
| Undo po vzdálené změně | maže se | selektivní undo vlastních změn |
| Vztahové čáry, plovoucí témata | nepodporováno (import plovoucích pod kořen) | nové pole `links[]` + vykreslení |
| Závislosti úkolů v Ganttu | nepodporováno | pole `deps[]` (finish-to-start), šipky, kontrola kolizí |
| Gantt: pracovní dny, export do PDF/PNG | ne | kalendář pracovních dnů, tisková šablona |
| MFA (TOTP) | Supabase umí, chybí UI | dialog v Můj účet |
| Přepis dlouhých nahrávek | limit souboru poskytovatele | dělení na části v prohlížeči |
| Staging prostředí | není | Supabase Branching + samostatný Netlify kontext |
| i18n | jen čeština | vytažení textů do slovníku |
| Velikost `index.html` | ~1 700 hustých řádků | rozdělení do ES modulů bez bundleru (`<script type="module">`) – vyžaduje úpravu CSP generátoru |
| Monitoring chyb | žádný | volitelný self-hosted error log přes Edge Function |
