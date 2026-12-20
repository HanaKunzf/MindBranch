# 1. Architektura

[← Rozcestník](../04-vyvojova-dokumentace.md)

## 1.1 Kontext systému

| Aktér / systém | Role | Rozhraní |
|---|---|---|
| Uživatel (člen) | pracuje se svými a sdílenými mapami | prohlížeč, `index.html` |
| Správkyně (admin) | zve uživatele, schvaluje žádosti, blokuje | prohlížeč (menu Uživatelé a pozvánky), e-mail se schvalovacím odkazem |
| Návštěvník bez účtu | čte landing, žádá o pozvánku, otevírá veřejný náhled | `o-aplikaci.html`, `soukromi.html`, `/#v=<token>` |
| Supabase | identita, data, soubory, realtime, serverový kód | supabase-js (REST/PostgREST, Storage, Realtime WS), `/functions/v1/*` |
| Netlify | hosting statických souborů, náhledy PR, DNS | Git integrace, `netlify.toml`, `_headers` |
| Poskytovatelé AI | generování textu, přepis audia/videa | HTTPS API, klíč uživatele |
| Resend | odchozí e-maily | SMTP (Supabase Auth) a HTTP API (funkce `public`) |
| Google | OAuth přihlášení | přes Supabase Auth |

## 1.2 Komponenty

```
web/                                   ← statický frontend (Netlify)
├── index.html          aplikace: HTML + CSS + jeden <script> (~1700 řádků, bez build kroku)
├── o-aplikaci.html     landing + formulář žádosti o pozvánku (request.js)
├── soukromi.html       zásady ochrany osobních údajů
├── schvalit.html       schválení / zamítnutí žádosti odkazem z e-mailu (approve.js)
├── site.css            styly veřejných stránek
├── config.js           generovaný: URL + anon klíč Supabase (není v Gitu)
├── _headers, .htaccess bezpečnostní hlavičky (generuje tools/csp.mjs)
└── favicony, manifest, robots.txt

supabase/
├── migrations/*.sql    schéma, RLS, funkce, úložiště, realtime politiky
├── functions/api       Edge Function pro přihlášené (AI klíče, AI, přepis, správa uživatelů)
├── functions/public    Edge Function bez JWT brány (žádosti o pozvánku, schvalování)
├── functions/_shared   logika (handlers.ts, requests.ts), poskytovatelé AI, šifrování, CORS, napojení na Supabase (deps.ts, reqdeps.ts)
├── templates/*.html    české e-mailové šablony Supabase Auth
└── config.toml         konfigurace Supabase CLI (auth, funkce, šablony)

tools/                  csp.mjs (CSP hlavičky), netlify-config.mjs (config.js při buildu)
test/                   rls.test.mjs, functions.test.ts, e2e_prod.py, fixtures/
docs/                   dokumentace
```

## 1.3 Technologie a verze

| Vrstva | Technologie | Verze / poznámka |
|---|---|---|
| UI | HTML5, CSS (custom properties, `light-dark()`), SVG, vanilla JavaScript (ES2022) | žádný framework ani bundler |
| Klient Supabase | `@supabase/supabase-js` z jsDelivr | **pevně 2.120.0** (CSP povoluje jen tento CDN) |
| ZIP (import .mmap/.xmind, záloha) | JSZip z cdnjs | **3.10.1**, načítá se líně |
| Písmo | Segoe UI → Figtree (Google Fonts) → system-ui | |
| Backend | Supabase: Postgres 15+, PostgREST, GoTrue (Auth), Storage, Realtime | spravovaná služba |
| Serverový kód | Deno (Supabase Edge Functions), TypeScript | `npm:@supabase/supabase-js@2` |
| Šifrování klíčů | WebCrypto AES-256-GCM | `_shared/crypto.ts` |
| Testy | PGlite (Postgres ve WASM), Node 22 `--experimental-strip-types`, Playwright (Python) + Chromium | `@electric-sql/pglite ^0.6.1` |
| Hosting | Netlify (Git deploy, Deploy Previews) | kreditový tarif |
| E-mail | Resend (SMTP + HTTP API) | doména ověřená SPF/DKIM |

## 1.4 Hlavní toky dat

### Přihlášení a start aplikace
1. Nepřihlášený návštěvník bez `?`/`#` v URL je hned přesměrován na `o-aplikaci.html` (skript na začátku `index.html` hledá v `localStorage` klíč `sb-*-auth-token`).
2. `BE.init()` načte supabase-js, vytvoří klienta (`persistSession`, `detectSessionInUrl`) a vrátí uživatele.
3. Bez relace se ukáže přihlašovací obrazovka (heslo / magic link / Google, `BE.providers()` zjistí, zda je Google zapnutý).
4. `startApp()` → `BE.getProfile()` (zablokovaný účet se odhlásí) → `loadAiSettings()` → `listMaps()`; nový účet dostane ukázkovou mapu (`sampleMap()`) → úvodní stránka (`showHome()`).

### Uložení vlastní (nesdílené) mapy
`commit(fn)` → snapshot do undo → `changed()` → `refresh()` + `scheduleSave()` (debounce 900 ms) → `flush()` → `BE.saveMap(pack(M))` = `upsert` celého řádku `maps` (RLS: vlastník). Stav vpravo nahoře: *Ukládám… / Uloženo / Neuloženo!* (opakuje se po 5 s).

### Uložení a synchronizace mapy
- Od v1.18 se **každá nezamčená, už uložená mapa** (`collab()` = `!M.lock`, `patchMode()` = `collab() && M.stored && !M.full`) ukládá po uzlech a poslouchá Realtime kanál – kvůli zápisům AI agenta přes MCP a druhé záložce. Celá mapa (`saveMap`) se ukládá jen poprvé (nová mapa, `M.stored = false`), u zamčené mapy a hned po zamčení / odemčení (`M.full`).
- `isShared()` (`M.role !== 'owner'` nebo `M.shareCount > 0`) dál řídí UI sdílení.
- Ukládá se **rozdíl po uzlech**: `diffFrom(SAVED)` → `BE.patchMap()` = RPC `apply_map_patch(map, upserts, deletes, meta)`. Server ověří roli (`owner`/`editor`) a sloučí uzly do JSONB. Dvě osoby tak nepřepíšou práci druhé, pokud needitují tentýž uzel.
- Živě: změny se vysílají do soukromého Realtime kanálu `map:<id>` (debounce 150 ms, `scheduleBroadcast()`), ostatní je aplikují (`applyRemote()`), přítomnost (kdo je online, vybrané téma) běží přes Presence.
- Po výpadku spojení nebo návratu na kartu prohlížeče `resync()` načte mapu ze serveru a dorovná rozdíly.

### Volání AI
Prohlížeč → `POST /functions/v1/api/ai-complete` s JWT → funkce ověří uživatele a blokaci, zkontroluje limit (30 / 10 min), dešifruje klíč uživatele, zavolá poskytovatele, zaloguje spotřebu (`ai_usage`, bez obsahu) a vrátí text. Frontend očekává JSON (struktura mapy nebo seznam operací) a aplikuje ho přes `commit()`.

### Mapa z nahrávky
Soubor se nahraje do Storage (`<uid>/<mapa>/…`) → odhad ceny v prohlížeči → po potvrzení `api/transcribe` (funkce stáhne soubor service rolí, ověří cestu a limit) → text → `ai-complete` → mapa. Nahrávka se případně smaže.

### Žádost o pozvánku
`o-aplikaci.html` → `public/request-invite` (honeypot, limit IP, stejná odpověď vždy) → uložení do `invite_requests` (jen SHA-256 tokenu) → e-mail správkyním přes Resend s odkazem `schvalit.html#t=<token>` → `public/decide-invite` (náhled, schválení = `inviteUserByEmail`, zamítnutí). V aplikaci totéž přes `public/admin-requests` (JWT + role admin).

### Veřejný náhled
`/#v=<64 hex>` → `startView()` → anon klient → RPC `public_map(token)` → mapa se otevře s `role:'viewer'` a třídou `body.view` (skryté editační prvky, jen karta Zobrazení).

## 1.5 Architektonická rozhodnutí (ADR)

| # | Rozhodnutí | Důvod | Důsledky |
|---|---|---|---|
| 1 | **Jeden HTML soubor bez build kroku** | Jednoduché nasazení na libovolný hosting, žádné závislosti, snadná revize; aplikace je malá | Soubor je velký a hustě psaný; CSP hash se musí přegenerovat po každé změně skriptu; žádné moduly – sekce jsou oddělené komentáři |
| 2 | **Supabase jako celý backend** a přímý přístup z klienta | Auth + DB + Storage + Realtime v jednom, bezplatný tarif, EU region | Bezpečnost stojí **výhradně na RLS a security definer funkcích** – každá nová tabulka musí mít RLS a testy |
| 3 | **Uzly mapy ploše v JSONB** (`data.nodes[id]`) | Jednoduché ukládání, snadné operace AI, malá hloubka dokumentu | Bez relačních dotazů nad tématy; limit ~3 MB na mapu; sdílené úpravy se slučují po uzlech |
| 4 | **Vlastní API klíč uživatele, šifrovaný na serveru** | Aplikace je zdarma, náklady nese uživatel, klíč nikdy neopustí server | Nutná Edge Function, trezorový klíč (`KEY_ENCRYPTION_SECRET` / Vault), limity proti vyčerpání kreditu |
| 5 | **Registrace jen na pozvánku** (vypnutý signup + trigger `invite_only`) | Uzavřená aplikace pro malý okruh lidí | Google přihlášení funguje jen pro pozvané e-maily; žádosti o pozvánku řeší funkce `public` |
| 6 | **Sdílení přes `map_shares` + patch po uzlech + Realtime broadcast** (ne CRDT) | Dostatečné pro pár souběžných uživatelů, minimum kódu | Souběžná editace téhož uzlu = vyhrává poslední zápis; undo se po vzdálené změně maže |
| 7 | **Veřejný náhled tokenem v `#` fragmentu** | Token neodchází na server Netlify ani do logů/Refereru | Náhled vždy ukazuje aktuální uložený stav; soubory příloh se nezpřístupňují |
| 8 | **Mock backend se stejným rozhraním** (`window.__MM_BACKEND`) | E2E testy bez sítě a bez tajemství | Každá nová metoda `BE` musí mít i mock v `test/e2e_prod.py` |
| 9 | **Netlify z GitHubu, změny sdružovat do jednoho PR** | Produkční deploy stojí kredity (15 / deploy, 300 / měsíc), náhledy jsou zdarma | Méně častá vydání; před merge vždy otestovat v náhledu |
| 10 | **Čeština v UI i dokumentaci, kód a identifikátory anglicky / zkratkovitě** | Cílová skupina jsou čeští uživatelé | Texty jsou přímo v kódu (bez i18n vrstvy) |

## 1.6 Nefunkční požadavky a limity

| Oblast | Hodnota | Kde |
|---|---|---|
| Velikost mapy | < 3 MB JSONB (`pg_column_size(data) < 3000000`) | DB constraint |
| Velikost patche | < 2 MB | `apply_map_patch` |
| Příloha | ≤ 50 MB / soubor | bucket `attachments` + UI |
| Import souboru | ≤ 60 MB | `importFile()` |
| AI dotaz | ≤ 30 000 znaků, ≤ 8 000 výstupních tokenů, 30 požadavků / 10 min / uživatel | `handlers.ts` |
| Přepis | OpenAI ≤ 25 MB, Gemini ≤ 18 MB | `providers.ts` |
| Žádosti o pozvánku | 3 / hod / IP, max. 100 čekajících, token 30 dní, mazání po 90 dnech | `requests.ts` |
| Undo historie | 100 kroků | `commit()` |
| Debounce | uložení 900 ms, broadcast 150 ms, presence 250 ms | frontend |
| Podepsané URL souborů | 1 hodina (cache 55 min) | `BE.signedUrl` |
| Prohlížeče | aktuální Chrome, Edge, Firefox, Safari (iOS 16+) – kvůli `light-dark()` a `color-mix()` | |
| Přístupnost | klávesové ovládání mapy, ARIA popisky, kontrast v obou režimech | |
| Bezpečnost | viz [03-zabezpeceni.md](../03-zabezpeceni.md) | |
