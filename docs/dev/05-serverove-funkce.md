# 5. Serverové funkce (Supabase Edge Functions)

[← Rozcestník](../04-vyvojova-dokumentace.md)

Dvě funkce v Deno. Každá má jeden vstupní soubor s tabulkou cest; logika je v `_shared/` a dostává závislosti jako parametr (`Deps`, `ReqDeps`), takže ji testy spouštějí v Node bez Supabase.

```
supabase/functions/
├── api/index.ts           cesty /api/<route> → handlers.ts, závislosti deps.ts      verify_jwt = true
├── public/index.ts        cesty /public/<route> → requests.ts, závislosti reqdeps.ts verify_jwt = false
├── _shared/handlers.ts    save-ai-key, ai-complete, transcribe, admin-users (+ auth, limity, CORS, wrap)
├── _shared/requests.ts    request-invite, decide-invite, admin-requests, e-mailové šablony, sendMail
├── _shared/emails.ts      add-email, verify-email (další ověřené e-maily účtu)
├── _shared/providers.ts   volání AI poskytovatelů, SSRF kontrola, čištění chyb
├── _shared/crypto.ts      AES-256-GCM pro API klíče
├── _shared/cors.ts        CORS hlavičky (sdílené)
├── _shared/deps.ts        napojení handlers.ts na Supabase (service role, Vault konfigurace)
├── _shared/reqdeps.ts     napojení requests.ts na Supabase
└── deno.json
```

URL: `https://<ref>.supabase.co/functions/v1/api/<route>` a `…/functions/v1/public/<route>`.

## 5.1 Společné chování

- Jen `POST` s JSON (`OPTIONS` → 204 pro CORS preflight, jiné metody → 405).
- CORS: `Access-Control-Allow-Origin` jen pro originy z `APP_ORIGIN` (čárkou oddělené, `*` jen pro vývoj), `Vary: Origin`, `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`.
- Odpověď vždy JSON. Chyba = `{ "error": "česká hláška" }` + HTTP kód. Neočekávaná výjimka → 500 „Interní chyba serveru.“ bez detailů.
- Nic z obsahu požadavků ani klíče se neloguje.
- **2FA:** `getUser` vrací i `mfa` (má ověřený TOTP faktor) a `aal` z JWT (`_shared/mfa.ts`: `hasMfa`, `jwtAal`). Účet s 2FA a relací bez `aal2` dostane 401 „Dokonči dvoufázové ověření…“. Totéž `adminFromJwt` v `public/admin-requests`.
- Konfigurace: `refreshConfig()` načte nejvýš 1× za minutu `get_server_config()` (Vault klíč, `app_origin`, `app_url`); **proměnné prostředí mají přednost**.

## 5.2 Funkce `api` (přihlášení uživatelé)

Každá cesta: `Authorization: Bearer <JWT uživatele>`, ověření `getUser(jwt)`, profil musí existovat a nebýt zablokovaný (jinak 401 / 403).

### `POST /api/save-ai-key`
| Pole | Typ | Popis |
|---|---|---|
| `purpose` | `chat` \| `transcribe` | účel klíče (default `chat`) |
| `provider` | `anthropic` \| `openai` \| `gemini` \| `mistral` \| `compatible` | přepis jen `openai` / `gemini` |
| `model` | string ≤ 100 | prázdné = výchozí (`claude-sonnet-5-5`, `gemini-3.5-flash`, `mistral-medium-latest`, přepis `gpt-4o-mini-transcribe`) |
| `base_url` | https URL | jen `compatible`; kontrola SSRF (`checkBaseUrl`) |
| `api_key` | string (10–500 znaků, bez mezer) | nový klíč; když chybí, změní se jen model u existujícího klíče (změna poskytovatele vyžaduje nový klíč) |
| `copy_from_chat` | bool | přepis použije klíč z `chat` (stejný poskytovatel) |
| `action` | `delete` | smazání klíče |

Odpověď `{ok, provider, model, base_url, last4}`. Klíč se zašifruje (`encryptKey`, AES-GCM, `additionalData = user_id`) a uloží do `ai_keys`.

### `POST /api/ai-complete`
Vstup `{prompt, max_tokens?, test?}`; `test: true` pošle krátký testovací dotaz. Limity: prompt ≤ 30 000 znaků (413), `max_tokens` 16–8 000 (výchozí 3 000), **30 požadavků / 10 min / uživatel** (429, počítá se z `ai_usage`). Odpověď `{text, usage:{input_tokens, output_tokens}, provider, model}`. Každé volání (i neúspěšné) se zapíše do `ai_usage`.

### `POST /api/transcribe`
Vstup `{path, duration?, mime?}`. `path` musí začínat `<uid>/` a nesmí obsahovat `..` (403). Soubor se stáhne service rolí ze Storage, musí být `audio/*` nebo `video/*`, limit OpenAI 25 MB / Gemini 18 MB. Timeout 5 min. Odpověď `{text, usage:{input_tokens, output_tokens, seconds}, provider, model}`.

### `POST /api/admin-users` (role `admin`)
| `action` | Pole | Efekt |
|---|---|---|
| `list` | – | `{users:[{id, email, invited_at, last_sign_in_at, confirmed, role, disabled, display_name}]}` |
| `invite` | `email` | `inviteUserByEmail(email, APP_URL)` |
| `disable` / `enable` | `id` | `profiles.disabled` + Auth ban 876 000 h; sama sebe ne |
| `role` | `id`, `role` | `admin` / `member`; sama sebe ne |
| `mfa-reset` | `id` | smaže všechny MFA faktory uživatele (Admin API `mfa.listFactors` + `deleteFactor`); sama sebe ne. `list` vrací u uživatele i `mfa` |

### `POST /api/help-chat` (asistent nápovědy)
Tělo `{q, history?:[{role:'user'|'assistant', text}]}` → `{text, left}`.
- Platí **provozovatel** (`HELP_AI_KEY`, Anthropic), ne uživatel. Bez klíče → 503 „Asistent nápovědy zatím není zapnutý.“
- Model `claude-haiku-5-5` (přepsatelné `HELP_MODEL`), `max_tokens` 700, časový limit 60 s.
- Systémový prompt = pravidla (`_shared/help.ts`) + celá uživatelská příručka (`_shared/helpdoc.ts`, **generováno** `node tools/helpdoc.mjs` z `docs/01`) s `cache_control: ephemeral`, takže se příručka platí jen při zápisu do cache.
- Vstup: dotaz ≤ 800 znaků, historie max. 6 zpráv po 1 500 znacích, jen role user/assistant (ostatní se zahodí), střídání rolí se opraví.
- Limity: 20 dotazů / uživatel / 24 h, 400 / celkem / 24 h (`help_usage`) → 429.
- Zápis: `help_usage` (tokeny vč. cache, bez textu), `help_questions` (jen znění dotazu, bez uživatele, mazání po 90 dnech). Chyba poskytovatele → 502 bez detailů.
- Asistent nedostává žádná data uživatele (mapy, soubory, e-mail).

## 5.3 Funkce `public` (bez JWT brány)

Nasazuje se s `--no-verify-jwt`; tam, kde je potřeba, ověřuje JWT sama.

### `POST /public/request-invite`
Vstup `{name, email, note?, mb_trap?}`. Vyplněné `mb_trap` nebo `website` (honeypot) → tiché `{ok:true}`. Validace e-mailu, jméno povinné. Limit **3 žádosti / hod / IP** (ukládá se `sha256('mindbranch-ip:'+ip)`), max. **100 čekajících** (503). Vždy `{ok:true}` (nic neprozradí):
- e-mail má účet → uživateli e-mail „Účet v MindBranch už máš“ (max. 1× / 24 h, záznam se stavem `existing`),
- čekající žádost už existuje → nic,
- jinak uloží žádost (token 256 bitů, v DB jen SHA-256) a pošle e-mail všem aktivním správcům s odkazem `APP_URL/schvalit.html#t=<token>`.
Zároveň maže vyřízené žádosti starší 90 dní.

### `POST /public/decide-invite`
Vstup `{token, action: 'peek' | 'approve' | 'reject'}`. Token `^[A-Za-z0-9_-]{40,60}$`, platnost 30 dní (404 po vypršení). `peek` vrátí `{email, name, note, status, created_at}`; vyřízená žádost → 409. `approve` pozve uživatele (pokud účet neexistuje) a nastaví `approved`.

### `POST /public/admin-requests` (JWT správce)
`{action: 'requests'}` → `{requests:[…]}`; `{action: 'decide-request', id, decision: 'approve' | 'reject'}`. Frontend volá přes `BE.admin()`.

### `POST /public/add-email` (JWT uživatele)
`{email}` → `{ok:true}` (nebo `{ok:true, already:true}`, když je adresa už ověřená). Chyby: 401 bez přihlášení, 400 neplatný / hlavní e-mail / limit 5, 409 adresu používá jiný účet, 429 znovu do minuty, 502 Resend selhal. Uloží řádek do `account_emails` s otiskem tokenu a pošle odkaz `APP_URL/?overit-email=<token>`. Kód v `_shared/emails.ts`, napojení `emailDeps` v `_shared/reqdeps.ts`.

### `POST /public/verify-email` (bez přihlášení)
`{token}` → `{status: 'ok' | 'expired' | 'invalid' | 'taken'}`. Volá RPC `verify_account_email` (jen `service_role`). Frontend zpracuje parametr `?overit-email=` hned po startu, i když uživatel není přihlášený.

## 5.3c Funkce `mcp` – AI agent přes MCP (bez JWT brány)

MCP server (Streamable HTTP, bezstavový JSON-RPC 2.0, verze protokolu 2024-11-05 až 2025-11-25). Logika `_shared/mcp.ts` (testy `test/mcp.test.ts`), napojení `_shared/mcpdeps.ts` – **anon klíč + JWT uživatele, žádná service role**.

- `GET /mcp/.well-known/oauth-protected-resource` – metadata RFC 9728 (`resource`, `authorization_servers` = `<SUPABASE_URL>/auth/v1`).
- `POST /mcp` – bez tokenu `401` + `WWW-Authenticate: Bearer … resource_metadata="…"`; token se ověří `auth.getUser()`, musí mít `client_id` (OAuth). `GET`/`DELETE` → `405` (bez SSE a relací).
- Nástroje: `list_maps`, `get_map`, `get_node`, `search`, `list_deadlines`, `list_changes`, `add_nodes`, `update_node`, `move_node`, `delete_node`, `undo_change`, `create_map`. Zápis přes RPC `mcp_apply_patch`, po zápisu broadcast `patch` do kanálu `map:<id>` (Realtime REST, JWT uživatele).
- Proměnné: `SUPABASE_URL`, `SUPABASE_ANON_KEY` (automaticky), volitelně `MCP_AUTH_ISSUER`, `MCP_RESOURCE_URL`, `MCP_ALLOW_SESSION=1` (ladění). Nasazení `--no-verify-jwt`. Detail: `MCP.md`.

## 5.3b Funkce `inbound` – e-mail do mapy (bez JWT brány)

Webhook Resend `email.received` (Resend Inbound na doméně `in.mindbranch.cz`, MX v Netlify DNS). Logika v `_shared/inbound.ts`, testy v `test/functions.test.ts`.

1. Ověří podpis Svix (`svix-id`, `svix-timestamp`, `svix-signature`, HMAC-SHA256 přes `id.timestamp.tělo`, tajemství `RESEND_WEBHOOK_SECRET`, okno 5 min). Špatný podpis → 401.
2. Najde adresu mapy mezi `to`, `cc`, `received_for`: `<mapa>.<účet>.<token>@in.mindbranch.cz` – název mapy a účtu jsou jen pro čitelnost (`inboxAddress`), rozhoduje token (16–32 znaků `a-z0-9`), takže adresa platí i po přejmenování mapy.
3. Stáhne obsah přes `GET https://api.resend.com/emails/receiving/{email_id}` (`RESEND_API_KEY`) – webhook nese jen metadata. HTML se převede na text, předmět bez `Fwd:/Re:/PŘ:/Odp:`, tělo max. 20 000 znaků.
4. Zavolá `inbox_accept` (jen service role): ověří token, že odesílatel je vlastník nebo aktivní editor mapy (e-mail účtu), že mapa není zamčená, limit 200 čekajících, duplicitu podle `message_id`. Výsledek `ok | unknown | sender | locked | full | dup` → vždy 200 (opakování by nepomohlo). Dočasná chyba (Resend API, DB, chybí klíč) → 503 a Resend doručení zopakuje.
5. Do mapy server nezapisuje: e-mail čeká v `map_inbox_items`, prohlížeč ho při otevření mapy převezme přes `take_inbox_items` (vrátí a smaže) a založí kartu ve větvi **Příchozí e-maily** (když neexistuje, vytvoří ji). Důvod: nesdílené mapy ukládá prohlížeč celé, přímý zápis by se při dalším uložení přepsal.
6. Do logu jde jen výsledek (`ok`, `sender`…), nikdy obsah ani adresy.

## 5.4 Poskytovatelé AI (`providers.ts`)

| Poskytovatel | Endpoint | Auth | Poznámka |
|---|---|---|---|
| Anthropic | `https://api.anthropic.com/v1/messages` | `x-api-key`, `anthropic-version: 2023-06-01` | |
| Gemini | `…/v1beta/models/<model>:generateContent` | `x-goog-api-key` | přepis jako `inline_data` (base64) |
| OpenAI | `https://api.openai.com/v1/chat/completions` | Bearer | `max_completion_tokens`; přepis `/v1/audio/transcriptions` |
| Mistral | `https://api.mistral.ai/v1/chat/completions` | Bearer | |
| OpenAI-kompatibilní | `<base_url>/chat/completions` | Bearer | jen veřejná `https` doména (ne IP, localhost, `.local`, `.internal`) |

Chyby poskytovatele: 401/403 → 400 „Klíč byl odmítnut…“, 429 → 429, ostatní → 502; text chyby se zkrátí na 400 znaků a **výskyt klíče se nahradí `••••`**. Timeout 2 min (přepis 5 min).

**Přidání poskytovatele:** typ do `Provider` a `PROVIDERS` (+ `TRANSCRIBE_PROVIDERS`), větev v `chat()` / `transcribe()`, výchozí model v `DEFAULT_MODEL`, check constraint `ai_keys.provider` (nová migrace), volba v UI (`#sProv`, `PRICE_DEF`), testy v `functions.test.ts`.

## 5.5 Šifrování klíčů (`crypto.ts`)

- `KEY_ENCRYPTION_SECRET`: 32 B v base64, nebo heslo ≥ 32 znaků (klíč = SHA-256). Zdroj: secret funkce, jinak Vault `mindbranch_kek`.
- `encryptKey(key, plain, userId)` → `{cipher, iv}` (12B IV, AES-256-GCM, AAD = `userId`). Zkopírovaná šifra pod jiným uživatelem nejde dešifrovat.
- Změna tajemství = staré klíče nejdou dešifrovat (uživatelé je uloží znovu).

## 5.6 E-maily

| E-mail | Odesílá | Šablona |
|---|---|---|
| Pozvánka, magic link, obnova hesla, změna e-mailu | Supabase Auth přes SMTP Resend | `supabase/templates/*.html`, předměty v `supabase/config.toml` (u hostovaného projektu vložit v dashboardu) |
| Žádost o pozvánku (správcům), „účet už máš“ (uživateli) | funkce `public` přes Resend HTTP API | `adminMail()`, `existingMail()` v `requests.ts` |

Odesílatel `MAIL_FROM` (výchozí `MindBranch <noreply@mindbranch.cz>`). Bez `RESEND_API_KEY` se e-maily neodešlou a žádosti jsou vidět jen v aplikaci.

## 5.7 Tajné proměnné funkcí

| Proměnná | Funkce | Povinné | Zdroj |
|---|---|---|---|
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | obě | ano | automaticky od Supabase |
| `KEY_ENCRYPTION_SECRET` | api | ne (fallback Vault) | `supabase secrets set` |
| `APP_ORIGIN`, `APP_URL` | obě | ne (fallback `private.app_config`) | `supabase secrets set` nebo SQL |
| `RESEND_API_KEY` | public | pro e-maily | `supabase secrets set` |
| `MAIL_FROM` | public | ne | `supabase secrets set` |
| `HELP_AI_KEY` | api | pro asistenta nápovědy | `supabase secrets set` (Anthropic API klíč provozovatele, ideálně samostatný s měsíčním limitem útraty) |
| `HELP_MODEL` | api | ne (výchozí `claude-haiku-5-5`) | `supabase secrets set` |
| `RESEND_WEBHOOK_SECRET` | inbound | pro e-mail do mapy | Resend → Webhooks → signing secret (`whsec_…`) |
| `RESEND_API_KEY` | inbound | pro e-mail do mapy | Resend API klíč s přístupem k přijatým e-mailům (stejná proměnná jako u `public`) |
| `INBOUND_DOMAIN` | inbound | ne (výchozí `in.mindbranch.cz`) | `supabase secrets set` |

## 5.8 Nasazení a ladění

```bash
npx supabase functions deploy api
npx supabase functions deploy public --no-verify-jwt
npx supabase secrets set RESEND_API_KEY=… APP_ORIGIN="https://mindbranch.cz,https://www.mindbranch.cz"
npx deno check supabase/functions/api/index.ts supabase/functions/public/index.ts
npm run test:functions
```

Logy: Supabase → Edge Functions → *funkce* → Logs (jen metadata požadavků, obsah se neloguje). Typické potíže: 401 = vypršelý JWT; CORS chyba v prohlížeči = origin chybí v `APP_ORIGIN`; 500 bez detailu = podívej se do logů funkce (chybějící tajemství, Vault).
