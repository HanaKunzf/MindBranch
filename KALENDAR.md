# MindBranch – odběr kalendáře (iCal)

Každý uživatel si v nastavení vytvoří tajný odkaz a přidá ho do svého kalendáře. V kalendáři pak vidí termíny ze svých map (vlastních i sdílených).

## Co je v balíčku

| Soubor | Co dělá |
|---|---|
| `supabase/migrations/20261220213001_calendar_feeds.sql` | Tabulka `calendar_feeds` (jen SHA-256 otisk tokenu) a funkce `calendar_items(uuid)` jen pro service role |
| `supabase/functions/calendar/index.ts` | Serverová funkce `calendar` (nasadit s `verify_jwt = false`) |
| `supabase/functions/_shared/ical.ts` | Sestavení `.ics` (RFC 5545): escapování, skládání řádků, časová zóna Europe/Prague |
| `supabase/functions/_shared/calendar.ts` | Logika odkazu a feedu, bez závislosti na Deno/Supabase |
| `supabase/functions/_shared/caldeps.ts` | Napojení na Supabase (stejný vzor jako `reqdeps.ts`) |
| `supabase/functions/_shared/calendar.test.ts` | 9 testů (`deno test`) |

Používá existující `_shared/cors.ts` a `_shared/mfa.ts`.

## Co obsahuje kalendář

- Témata s termínem (`due`), která nejsou hotová (progress < 100), z vlastních map a – pokud má uživatel zapnuté `include_shared` (výchozí) – i z map, které mu někdo sdílí.
- Okno: 60 dní zpět až 400 dní dopředu, nejvýš 1000 událostí.
- Bez času = celodenní událost. S časem = začátek v Europe/Prague, délka z `dur` (minuty), jinak 1 hodina.
- Název události = „Text tématu · název mapy“ (úkol první, aby zůstal vidět i ve zkráceném zobrazení).
- Text události = celý popis karty (nejvýš 8000 znaků), pod ním název mapy, postup v % a odkaz `https://mindbranch.cz/?mapa=<id>`.
- UID je stálé (`<mapa>-<téma>@mindbranch.cz`), takže změna termínu událost přesune, nevytvoří novou.

## Nasazení

1. Migrace: `supabase db push` (nebo spustit SQL v SQL editoru).
2. Funkce: `supabase functions deploy calendar --no-verify-jwt`
   Volitelně proměnná `APP_URL` (výchozí `https://mindbranch.cz`), jinak se vezme z `get_server_config`.
3. Testy: `deno test supabase/functions/_shared/calendar.test.ts`

## API pro aplikaci (přihlášený uživatel, hlavička `Authorization: Bearer <JWT>`)

| Volání | Odpověď |
|---|---|
| `GET  /functions/v1/calendar/token` | `{ active, created_at, last_used_at }` |
| `POST /functions/v1/calendar/token` | `{ active: true, url, webcal }`: nový odkaz, starý tím přestane platit. Odkaz se ukáže jen teď. |
| `DELETE /functions/v1/calendar/token` | `{ active: false }`: odkaz zrušen |

Feed: `GET /functions/v1/calendar/feed/<token>.ics` (bez přihlášení). Neplatný token = vždy 404.

## Texty do nastavení (Můj účet → Kalendář)

- **Nadpis:** Termíny v kalendáři
- **Popis:** Termíny z tvých map se ti zobrazí v kalendáři v telefonu nebo počítači. Odkaz je tajný, nikomu ho neposílej.
- **Tlačítko (bez odkazu):** Vytvořit odkaz
- **Po vytvoření:** pole s odkazem, tlačítka *Kopírovat* a *Přidat do kalendáře* (otevře `webcal://`, na iPhonu a Macu se kalendář přidá rovnou)
- **Když odkaz existuje:** „Odkaz je aktivní. Naposledy ho kalendář načetl {last_used_at}.“ Tlačítka *Vytvořit nový odkaz* (potvrzení: „Starý odkaz přestane fungovat. Kalendáře, kde je přidaný, bude potřeba přidat znovu.“) a *Zrušit odkaz*.

## Volba „Zahrnout i sdílené mapy“

- Sloupec `calendar_feeds.include_shared` (výchozí `true`), migrace `20261220230000_calendar_include_shared.sql`. Čte ho přímo `calendar_items`, funkce `calendar` se nemění.
- Aplikace volbu čte a mění přes RPC `my_calendar_include_shared()` a `set_calendar_include_shared(boolean)` (jen přihlášený aktivní účet, při 2FA na úrovni aal2; `null` = odkaz neexistuje).
- Nový odkaz volbu zachová (upsert), zrušení odkazu ji smaže.

## Návod pro uživatele

- **iPhone / Mac (Kalendář):** klepni na *Přidat do kalendáře*. Ručně: Nastavení → Kalendář → Účty → Přidat účet → Jiné → Přidat odebíraný kalendář → vložit odkaz.
- **Google Kalendář (i Android):** na webu calendar.google.com → Další kalendáře → + → Z adresy URL → vložit odkaz. Google obnovuje odebírané kalendáře pomaleji, obvykle po několika hodinách.
- **Outlook (web, Microsoft 365):** Kalendář → Přidat kalendář → Přihlásit se k odběru z webu → vložit odkaz.
- **Další:** Thunderbird, Proton Calendar a jiné aplikace, které umí odběr kalendáře přes adresu (iCal/ICS).

## Bezpečnost

- Token má 256 bitů, v DB je jen jeho SHA-256 otisk. Ukáže se jen při vytvoření.
- Zablokovaný účet (`profiles.disabled`) feed nevrací. Smazaný účet smaže i odkaz (`on delete cascade`).
- `calendar_items` je `security definer` a smí ji spustit jen `service_role`, klient ji volat nemůže.
- Kalendář obsahuje názvy témat a map i celé popisy karet. Kdo odkaz získá, uvidí je, proto jde odkaz kdykoli vyměnit nebo zrušit.
