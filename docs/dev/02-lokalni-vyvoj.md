# 2. Lokální vývoj a konvence

[← Rozcestník](../04-vyvojova-dokumentace.md)

## 2.1 Prerekvizity

| Nástroj | Verze | K čemu |
|---|---|---|
| Node.js | 22+ (kvůli `--experimental-strip-types` v testech funkcí; pro build stačí 20) | testy, `tools/*.mjs`, Supabase CLI přes `npx` |
| Python | 3.10+ | E2E testy (Playwright) |
| Playwright + Chromium | aktuální | `pip install playwright && python -m playwright install chromium` |
| Supabase CLI | `npx supabase` | migrace, nasazení funkcí, volitelně lokální stack (Docker) |
| Deno | volitelně (`npx deno`) | typová kontrola funkcí `npx deno check supabase/functions/api/index.ts` |
| Git, účet GitHub | | PR workflow |

## 2.2 Spuštění

```bash
npm install
cp web/config.example.js web/config.js
```

`web/config.js` (není v Gitu):

```js
window.MINDMAPA_CONFIG = {
  appName: 'MindBranch',
  supabaseUrl: 'https://<ref>.supabase.co',
  supabaseAnonKey: '<anon nebo sb_publishable_… klíč>'   // nikdy service_role / sb_secret_
};
```

Spusť statický server nad `web/` (soubor nelze otevřít přes `file://` s reálným backendem kvůli OAuth a CORS):

```bash
npx serve web            # http://localhost:3000
# nebo
python3 -m http.server -d web 8080
```

Aby lokální adresa fungovala proti projektu Supabase:

| Co | Kde |
|---|---|
| Přihlášení přes Google / magic link vrací na localhost | Supabase → Authentication → URL Configuration → Redirect URLs: `http://localhost:3000/**` |
| Volání funkcí `api` a `public` (CORS) | `private.app_config.app_origin` (nebo secret `APP_ORIGIN`) doplň o `http://localhost:3000` – **jen dočasně**, produkční seznam pak vrať zpět |
| Uložená CSP hlavička | lokální server `_headers` nečte, CSP se tedy lokálně neuplatní – ověř ji v náhledu na Netlify |

### Varianta: lokální Supabase stack

```bash
npx supabase start                    # Docker: Postgres, Auth, Storage, Realtime, Studio
npx supabase db reset                 # aplikuje migrace na čistou DB
npx supabase functions serve --env-file supabase/.env.local   # KEY_ENCRYPTION_SECRET, APP_ORIGIN, APP_URL, RESEND_API_KEY
```

V `config.js` pak použij lokální URL a anon klíč z výstupu `supabase start`. Pozor: `tools/netlify-config.mjs` přijímá jen `https://*.supabase.co`, lokální `config.js` proto piš ručně.

### Varianta bez backendu (jen UI)

E2E testy vkládají simulovaný backend `window.__MM_BACKEND` (viz `MOCK` v [`test/e2e_prod.py`](../../test/e2e_prod.py)). Stejný objekt můžeš vložit ručně do konzole před načtením aplikace, nebo si UI zkoušet přes `python3 test/e2e_prod.py` a screenshoty v `test/shots/`.

## 2.3 Proměnné a konfigurace (přehled)

| Název | Kde se nastavuje | Použití |
|---|---|---|
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `APP_NAME` | Netlify → Environment variables | `tools/netlify-config.mjs` z nich při buildu vytvoří `web/config.js` (odmítne service_role klíč) |
| `KEY_ENCRYPTION_SECRET` | Supabase Vault (vytvoří migrace) nebo secret funkcí (má přednost) | šifrování API klíčů AI |
| `APP_ORIGIN` | `private.app_config.app_origin` nebo secret | povolené originy CORS (čárkou oddělené) |
| `APP_URL` | `private.app_config.app_url` nebo secret | cílová adresa odkazů v e-mailech a pozvánkách |
| `RESEND_API_KEY`, `MAIL_FROM` | secrets funkcí | e-maily z funkce `public` |
| `SUPABASE_SERVICE_ROLE_KEY` | dodá Supabase funkcím automaticky | admin klient ve funkcích |

Konfigurace auth (signup vypnutý, šablony, předměty, `verify_jwt`) je popsaná v [`supabase/config.toml`](../../supabase/config.toml); u hostovaného projektu se nastavuje v dashboardu Supabase.

## 2.4 Konvence kódu

### Frontend (`web/index.html`)
- **Vanilla JS, žádné závislosti v runtime** kromě supabase-js a JSZip z CDN v pevných verzích. Novou knihovnu přidávej jen výjimečně – musí se doplnit do CSP v `tools/csp.mjs`.
- **Hustý styl:** krátké názvy (`M` mapa, `sel` vybraný uzel, `T` pozice, `$` = `querySelector`), jednořádkové funkce. Drž se ho kvůli konzistenci; sekce odděluj komentářem `/* ---------- název ---------- */`.
- **Žádné vkládání nedůvěryhodného HTML.** Text z map, importů a AI vždy přes `textContent` nebo `esc()`. URL z příloh jen `https://` (`safeUrl`).
- **Každá změna mapy přes `commit(() => …)`** – zajistí undo, uložení, broadcast a kontrolu práv (`roBlock()` pro čtenáře).
- **Nové pole uzlu přidej do `KEYS`**, jinak se neuloží (viz [frontend 3.4](03-frontend.md#34-datový-model-mapy)).
- **Texty UI česky**, hlášky přes `say(text, isError)`; tón přátelský a věcný.
- **Mobil:** cíle dotyku ≥ 44 px, přetahování na dotyku přes úchyty, `innerWidth < 700` = úzký režim.
- Po změně skriptu: `node tools/csp.mjs` (aktualizuje `web/_headers` a `web/.htaccess`).

### Databáze
- Každá změna schématu = **nová migrace** `supabase/migrations/YYYYMMDDHHMMSS_popis.sql`, nikdy úprava staré.
- Nová tabulka: `enable row level security`, `revoke all … from anon, authenticated`, politiky jen to nutné, test v `test/rls.test.mjs`.
- Security definer funkce: `set search_path = ''`, plně kvalifikované názvy (`public.…`), `revoke all on function … from public, anon` + explicitní `grant execute`.
- Detaily v [04-databaze.md](04-databaze.md#48-pravidla-pro-nové-migrace).

### Serverové funkce
- Logika v `_shared/*.ts` jako čisté funkce s **injektovanými závislostmi** (`Deps` / `ReqDeps`), aby šly testovat bez Supabase; `deps.ts` / `reqdeps.ts` je jen napojení.
- Chybové hlášky česky, bez interních detailů; nikdy nelogovat klíče ani obsah.

## 2.5 Git workflow

1. Větev z `main` (`feature/…`, `fix/…`; větve od Claude mají prefix `claude/…`).
2. Commity v češtině, krátký předmět v rozkazovacím nebo popisném tvaru („Gantt a časová osa…“).
3. Před push: všechny tři testovací sady zelené, `node tools/csp.mjs` spuštěné.
4. PR do `main` → Netlify postaví **Deploy Preview** (zdarma) → ruční kontrola v náhledu.
5. **Pořadí nasazení:** nejdřív migrace a funkce do Supabase, až potom merge PR (web očekává nové schéma). Viz [06](06-testy-nasazeni-provoz.md#62-pipeline-nasazení).
6. Merge = produkční deploy na mindbranch.cz. Kvůli kreditům Netlify **sdružuj více změn do jednoho PR**.

## 2.6 Verzování a changelog

- Sémantické verze `vMAJOR.MINOR.PATCH` vedené v [`CHANGELOG.md`](../../CHANGELOG.md) (nová funkce = MINOR, oprava = PATCH). `package.json` verzi nesleduje.
- Každý PR doplní záznam do changelogu česky z pohledu uživatele + zmínku o změnách databáze.
- Při změně funkcí aktualizuj i nápovědu v aplikaci (`#helpSheet`), [uživatelskou příručku](../01-uzivatelska-prirucka.md) a případně [zabezpečení](../03-zabezpeceni.md).

## 2.7 Checklist změny

- [ ] Kód + testy (E2E pro UI, RLS pro DB, functions pro funkce); mock `BE` doplněn o nové metody.
- [ ] Nové pole uzlu v `KEYS`, v exportu Markdownu (`mdOf`), případně v importech a v AI (`outline()`, operace `mark`).
- [ ] `node tools/csp.mjs`.
- [ ] Migrace je idempotentní (`if not exists`, `create or replace`, `drop policy if exists`).
- [ ] Nápověda, příručka, changelog, vývojová dokumentace.
- [ ] Ověřeno v Deploy Preview (desktop i mobil, světlý i tmavý režim).
- [ ] Migrace a funkce nasazené do Supabase **před** merge.
