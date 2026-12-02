# Architektura a vývoj

## 1. Přehled

```
Prohlížeč (web/index.html, čistý JS, bez build kroku)
  │  supabase-js 2.120.0 (CDN, pevná verze) · JSZip 3.10.1 (import/záloha)
  │
  ├── Supabase Auth ........ přihlášení, pozvánky, relace (JWT)
  ├── Postgres + RLS ....... profiles, maps, ai_keys (bez klientského přístupu), ai_usage
  ├── Storage .............. soukromý bucket "attachments" (<uid>/<mapa>/<soubor>)
  └── Edge Functions (Deno)
        save-ai-key ........ šifruje a ukládá API klíč (AES-256-GCM)
        ai-complete ........ volá AI poskytovatele s klíčem uživatele
        transcribe ......... přepis audia/videa (OpenAI / Gemini)
        admin-users ........ pozvánky, blokace, role (jen admin)
              │
              └── Anthropic · OpenAI · Google Gemini · Mistral · OpenAI-kompatibilní
```

## 2. Struktura projektu

```
web/
  index.html            celá aplikace (UI, editor, zobrazení, AI, import, záloha)
  config.example.js     šablona konfigurace (URL a anon klíč Supabase, název)
  _headers, .htaccess   bezpečnostní hlavičky (generuje tools/csp.mjs)
supabase/
  migrations/…init.sql  schéma, RLS, bucket
  functions/_shared/    handlers.ts (logika), providers.ts (AI), crypto.ts, deps.ts (napojení na Supabase)
  functions/api/index.ts  jediná funkce s cestami /api/save-ai-key, /api/ai-complete, /api/transcribe, /api/admin-users
  config.toml           nastavení pro Supabase CLI (vypnutá registrace, JWT)
tools/csp.mjs           generátor CSP s hashem skriptu
test/                   testy RLS, funkcí a E2E + testovací soubory
docs/                   tato dokumentace
```

## 3. Datový model

**maps.data** (JSONB):
```json
{ "root": "id", "nodes": { "id": {
  "id": "…", "text": "Název", "parent": "id|null", "children": ["…"],
  "side": "l|r", "color": "#2f6fd0", "collapsed": true,
  "priority": 1, "progress": 50, "desc": "doplňující text",
  "files": [{"kind": "file", "path": "<uid>/<mapa>/x-soubor.pdf", "name": "…", "type": "…", "size": 123},
            {"kind": "link", "url": "https://…", "name": "…"}],
  "open": true, "due": "2027-02-15", "time": "09:00", "dur": 60, "remind": 30, "who": "Hana"
}}}
```
Ploché uložení uzlů drží hloubku dokumentu malou a usnadňuje operace AI.

## 4. API serverových funkcí

Všechny jsou cesty jedné funkce `api` (`/functions/v1/api/<název>`): `POST`, hlavička `Authorization: Bearer <JWT>`, JSON. Chyba vrací `{ "error": "česká hláška" }`.

| Funkce | Vstup | Výstup |
|---|---|---|
| `save-ai-key` | `{purpose: "chat"\|"transcribe", provider, model, base_url?, api_key?, copy_from_chat?, action?: "delete"}` | `{ok, provider, model, base_url, last4}` |
| `ai-complete` | `{prompt, max_tokens?, test?}` | `{text, usage: {input_tokens, output_tokens}, provider, model}` |
| `transcribe` | `{path, duration?, mime?}` | `{text, usage: {input_tokens, output_tokens, seconds}, provider, model}` |
| `admin-users` | `{action: "list"\|"invite"\|"disable"\|"enable"\|"role", email?, id?, role?}` | `{users}` / `{ok}` |

Kódy: 400 neplatný vstup nebo chybějící klíč, 401 nepřihlášen, 403 zablokován nebo bez práv, 413 příliš velké, 429 limit, 502 chyba poskytovatele.

## 5. Výchozí modely a ceny pro odhad (k 2. 12. 2026)

| Účel | Poskytovatel | Model | Cena (USD) |
|---|---|---|---|
| Mapy | Anthropic | `claude-sonnet-5-5` | $2 / $10 za 1M tokenů |
| Mapy, přepis | Google | `gemini-3.5-flash` | $1,50 / $9 za 1M tokenů |
| Přepis | OpenAI | `gpt-4o-mini-transcribe` | ≈ $0,003 / min |
| Mapy | OpenAI, Mistral, kompatibilní | zadá uživatel | zadá uživatel |

Odhad nahrávky: přepis ≈ 240 tokenů na minutu řeči, Gemini účtuje audio ≈ 25 tokenů/s (video odhadem 300 tokenů/s), zpracování AI = přepis (max. ~30 000 znaků) + ~1 800 tokenů instrukcí, výstup ~2 000 tokenů. Ceny se mění: uprav je v Nastavení AI nebo v `PRICE_DEF` v `index.html`.

## 6. Testy

```bash
npm install                                   # PGlite, JSZip, deno (jen pro testy)
node test/rls.test.mjs                        # pravidla RLS na skutečném Postgresu
node --experimental-strip-types test/functions.test.ts   # serverové funkce (Node 22+)
npx deno check supabase/functions/api/index.ts  # typová kontrola funkcí
pip install playwright && python -m playwright install chromium
python test/e2e_prod.py                       # aplikace v prohlížeči se simulovaným backendem
```

E2E testy používají simulovaný backend se stejným rozhraním jako Supabase (`window.__MM_BACKEND`), takže nepotřebují síť ani skutečné klíče.

## 7. Známá omezení a další kroky

- Vztahové čáry a plovoucí témata v editoru (z MindManageru se plovoucí témata importují pod kořen).
- MFA (TOTP) v rozhraní. Supabase ho podporuje, chybí jen UI.
- Sdílení map mezi uživateli (záměrně vypnuto: každý má své soukromé prostředí).
- Přepis delších nahrávek po částech (nyní limit velikosti souboru podle poskytovatele).
- Gantt / časová osa.
