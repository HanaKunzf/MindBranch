# Vývojová dokumentace MindBranch

Rozcestník pro vývojáře. Popisuje systém, kód, databázi, serverové funkce, nastavení, testy, nasazení a provoz. Uživatelské a správcovské postupy jsou v [01](01-uzivatelska-prirucka.md), [02](02-sprava-a-nasazeni.md) a [03](03-zabezpeceni.md).

Stav dokumentu: **3. 12. 2026, aplikace v1.8.1**, poslední migrace `20261203060000_map_links`.

---

## Obsah

| # | Dokument | Co v něm najdeš |
|---|---|---|
| 1 | [Architektura](dev/01-architektura.md) | Přehled systému, komponenty, technologie a verze, toky dat, architektonická rozhodnutí (ADR), nefunkční požadavky |
| 2 | [Lokální vývoj a konvence](dev/02-lokalni-vyvoj.md) | Prerekvizity, spuštění, konfigurace, styl kódu, Git workflow, verzování, checklist změny |
| 3 | [Frontend](dev/03-frontend.md) | Struktura `web/index.html`, stav aplikace, datový model mapy, vykreslování, zobrazení (včetně Ganttu), backend rozhraní `BE`, ukládání, živá spolupráce, AI, importy, záloha, jak přidat funkci |
| 4 | [Databáze](dev/04-databaze.md) | Tabulky, funkce, triggery, RLS, úložiště, Realtime, konfigurace serveru, migrace a pravidla pro nové |
| 5 | [Serverové funkce](dev/05-serverove-funkce.md) | `api` a `public`: endpointy, vstupy/výstupy, chyby, limity, poskytovatelé AI, šifrování, e-maily, tajné proměnné |
| 6 | [Testy, nasazení a provoz](dev/06-testy-nasazeni-provoz.md) | Testovací sady, pipeline nasazení, prostředí, monitoring, zálohy, incidenty, release checklist, známá omezení a roadmapa |

---

## Rychlý start pro vývojáře (10 minut)

```bash
git clone https://github.com/HanaKunzf/MindBranch.git && cd MindBranch
npm install                                   # PGlite + JSZip (jen pro testy)
pip install playwright && python -m playwright install chromium

npm run test:rls                              # 46 testů pravidel databáze (PGlite, bez sítě)
npm run test:functions                        # 35 testů serverových funkcí (Node 22+)
npm run test:e2e                              # 153 testů UI v Chromiu se simulovaným backendem
npm run test:hesla                            # 7 scénářů: kdy Chrome nesmí nabízet uložení hesla (skutečný Chrome)

cp web/config.example.js web/config.js        # doplň URL a anon klíč Supabase
npx serve web                                 # nebo: python3 -m http.server -d web 8080
```

Aplikace nemá build krok: celé UI je jeden soubor [`web/index.html`](../web/index.html). Po každé změně jeho `<script>` spusť `node tools/csp.mjs`, jinak CSP zablokuje skript (hash se změní).

---

## Systém v jedné větě

Statická jednostránková aplikace (vanilla JS, SVG) hostovaná na Netlify, která mluví přímo se Supabase (Auth, Postgres s RLS, Storage, Realtime) a pro operace s tajemstvími (API klíče k AI, e-maily, pozvánky) volá dvě Deno Edge Functions.

```
 prohlížeč ── HTTPS ──► Netlify (statické soubory web/, hlavičky _headers)
     │
     ├── supabase-js ──► Supabase Auth · Postgres + RLS · Storage · Realtime (WebSocket)
     └── fetch ────────► Edge Functions: api (JWT) · public (bez JWT)
                              ├──► Anthropic / OpenAI / Gemini / Mistral / OpenAI-kompatibilní
                              └──► Resend (e-maily)
```

---

## Klíčové údaje o produkčním prostředí

| Položka | Hodnota |
|---|---|
| Aplikace | https://mindbranch.cz (landing `o-aplikaci.html`, přihlášení `/?prihlaseni`) |
| Repozitář | `HanaKunzf/MindBranch` (veřejný), větev `main` = produkce |
| Hosting | Netlify site `mindbranch`, DNS domény spravuje Netlify |
| Náhledy PR | `https://deploy-preview-<číslo PR>--mindbranch.netlify.app` |
| Supabase projekt | `zkqhhhgwfxxicuekbekb` (region EU) |
| E-maily | Resend, odesílatel `noreply@mindbranch.cz` |
| Přihlášení | heslo, magic link, Google OAuth; registrace vypnutá (jen pozvánky) |

Tajné hodnoty (service role klíč, `KEY_ENCRYPTION_SECRET`, `RESEND_API_KEY`, Google client secret) **nejsou v repozitáři ani v dokumentaci** a nikdy se neposílají do chatu ani do issue. Žijí jen v Supabase (Vault / secrets funkcí) a v Netlify (proměnné prostředí).

---

## Slovníček

| Pojem | Význam |
|---|---|
| **mapa** | jeden dokument (řádek `public.maps`), obsahuje strom témat v `data` (JSONB) |
| **téma / uzel (node)** | položka mapy; ploché úložiště `nodes[id]` s odkazy `parent` / `children` |
| **kořen (root)** | centrální téma mapy |
| **karta** | panel vlastností tématu vpravo (`#props`) |
| **značky** | priorita 1–3 a průběh 0/50/100 % |
| **štítky** | volné textové štítky `tags[]` |
| **zobrazení (view)** | alternativní pohled na mapu: Osnova, Kalendář, Gantt, Časová osa, Priority, Stav úkolů, Matice |
| **BE** | objekt backendu ve frontendu (`makeSupabaseBE`), v testech nahrazený mockem `window.__MM_BACKEND` |
| **role k mapě** | `owner` / `editor` / `viewer` (funkce `map_role`) |
| **patch** | rozdíl po jednotlivých uzlech (`{up, del, meta}`), kterým se ukládají a vysílají změny sdílených map |
| **veřejný odkaz** | `https://…/#v=<64 hex>` – náhled jen ke čtení bez účtu |
| **ribbon** | pás karet s tlačítky (Soubor, Domů, Vložení, Značky, Vzhled, AI) |
