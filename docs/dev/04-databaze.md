# 4. Databáze

[← Rozcestník](../04-vyvojova-dokumentace.md)

Postgres v Supabase. Veškerý přístup z prohlížeče jde přes PostgREST s rolí `authenticated` (nebo `anon`) a **je omezený pravidly RLS**. Serverové funkce používají `service_role`, která RLS obchází – proto si práva ověřují samy.

## 4.1 ER přehled

```
auth.users 1─1 profiles
auth.users 1─N maps (owner_id) 1─N map_shares N─1 auth.users (user_id)
                maps 1─0..1 map_links
auth.users 1─N ai_keys (purpose: chat | transcribe)
auth.users 1─N ai_usage
invite_requests (samostatná, bez FK)
storage.objects (bucket attachments, cesta <uid>/<map_id>/<soubor>)
private.app_config, vault.secrets (konfigurace serveru)
```

## 4.2 Tabulky

### `public.profiles`
| Sloupec | Typ | Poznámka |
|---|---|---|
| `id` | uuid PK → `auth.users` (cascade) | |
| `email` | text | synchronizuje trigger `sync_profile_email` |
| `display_name` | text ≤ 80 | uživatel smí měnit |
| `role` | `admin` / `member` | mění jen server (`admin-users`) |
| `disabled` | bool | blokace |
| `prefs` | jsonb < 20 kB | `prices`, `onboardDone`; uživatel smí měnit |
| `created_at` | timestamptz | |

### `public.maps`
| Sloupec | Typ | Poznámka |
|---|---|---|
| `id` | uuid PK | generuje klient (`crypto.randomUUID`) nebo DB |
| `owner_id` | uuid → `auth.users` (cascade), default `auth.uid()` | nelze změnit (`with check`) |
| `title` | text ≤ 200 | |
| `description` | text ≤ 500 | dlaždice na úvodní stránce |
| `icon` | text `^[a-z]{1,20}$` | klíč z `MICONS` |
| `layout` | `map` / `right` / `org` | |
| `data` | jsonb < 3 MB | `{root, nodes}` – viz [frontend 3.4](03-frontend.md#34-datový-model-mapy); **zamčená mapa** `{enc:{v, kdf, iter, salt, wiv, wk, iv, ct}}` (šifra z prohlížeče, server ji neumí číst) |
| `created_at`, `updated_at` | timestamptz | `updated_at` nastavuje trigger `maps_touch` |

Index `maps_owner_updated (owner_id, updated_at desc)`.

### `public.help_usage`, `public.help_questions`
Asistent nápovědy. `help_usage`: `user_id`, `model`, `ok`, `input_tokens`, `output_tokens`, `cache_read_tokens`, `cache_write_tokens`, `created_at` (limity a náklady, bez textu). `help_questions`: `q` ≤ 800, `created_at` – **bez vazby na uživatele**, trigger `help_questions_cleanup` maže dotazy starší 90 dní a počítadlo starší 400 dní. Obě RLS bez politik + `revoke all` = jen serverová funkce.

Užitečné: `select q, created_at from public.help_questions order by created_at desc limit 50;` (na co se lidi ptají) a `select date_trunc('day', created_at) d, count(*), sum(input_tokens) i, sum(output_tokens) o, sum(cache_read_tokens) c from public.help_usage group by 1 order by 1 desc;` (náklady).

### `public.map_shares`
`(map_id → maps cascade, user_id → auth.users cascade)` PK, `role` `viewer` / `editor`, `created_at`. Index `map_shares_user`. **Bez klientského přístupu** – jen přes funkce.

### `public.map_links`
`map_id` PK → maps (cascade), `token` text unique `^[0-9a-f]{64}$`, `created_at`. Jeden odkaz na mapu. **Bez klientského přístupu**.

### `public.ai_keys`
`(user_id, purpose)` PK; `provider` (`anthropic`, `openai`, `gemini`, `mistral`, `compatible`), `model` ≤ 100, `base_url` (`https://` nebo null), `cipher`, `iv` (base64 AES-GCM), `last4`, `updated_at`. RLS bez politik = **nikdo z klientů**.

### `public.ai_usage`
`id` bigserial, `user_id`, `kind` (`chat`, `transcribe`, `test`), `provider`, `model`, `input_tokens`, `output_tokens`, `seconds`, `ok`, `created_at`. Index `(user_id, created_at desc)`. Klient čte jen své řádky, zapisuje jen server. Slouží pro rate limit a přehled spotřeby – **neobsahuje obsah dotazů**.

### `public.mcp_audit`
`id` identity, `user_id` (default `auth.uid()`), `client_id` (z tokenu), `map_id` → maps (cascade), `tool`, `summary` ≤ 500, `before`/`after` jsonb `{id: téma | null}`, `undone_at`, `created_at`. Indexy `(user_id, created_at desc)`, `(map_id, created_at desc)`. Klient čte jen své řádky (`is_active()`), zapisuje jen `mcp_apply_patch` / `mcp_mark_undone`. Úklid po 90 dnech při každém zápisu.

### `public.invite_requests`
`id`, `email` (3–200), `name` ≤ 100, `note` ≤ 1000, `status` (`pending`, `approved`, `rejected`, `existing` = log upozornění pro existující účet), `token_hash` (SHA-256), `ip_hash`, `created_at`, `decided_at`, `decided_by`. Unikátní čekající žádost na e-mail (`lower(email) where status='pending'`), index `(ip_hash, created_at)`. **Bez klientského přístupu**.

### `private.app_config`
`key` PK, `value`. Klíče `app_origin` (čárkou oddělené originy pro CORS) a `app_url`. Schéma `private` je pro klienty zcela nepřístupné.

### Vault
Tajemství `mindbranch_kek` (32 B base64) vytvoří migrace `server_config`, pokud neexistuje. Čte ho jen `get_server_config()` pro `service_role`.

## 4.3 Funkce

Všechny `security definer` funkce mají `set search_path` a odebraná práva `public`/`anon`, pokud není uvedeno jinak.

| Funkce | Kdo smí volat | Účel |
|---|---|---|
| `mfa_ok()` → bool | authenticated | `true`, pokud uživatel nemá ověřený TOTP faktor, nebo má JWT `aal = aal2` |
| `is_active()` → bool | authenticated | přihlášený, nezablokovaný a `mfa_ok()` (používá se v RLS) |
| `get_my_ai_settings()` → table | authenticated | metadata vlastních klíčů AI (bez šifry) |
| `get_server_config()` → json | **service_role** | `kek`, `app_origin`, `app_url` pro funkce |
| `map_role(uuid)` → text | authenticated | `owner` / `editor` / `viewer` / null (null i pro zablokovaného a pro relaci bez `aal2` u účtu s 2FA) |
| `map_role_txt(text)` → text | authenticated | totéž pro text (cesty ve Storage, názvy kanálů) bez chyby při neplatném UUID |
| `apply_map_patch(map, upserts jsonb, deletes text[], meta jsonb)` → timestamptz | authenticated | sloučí uzly do `data.nodes` (owner/editor), max. 2 MB, `meta.title`, `meta.layout` |
| `list_map_shares(uuid)` → table(user_id, email, role) | authenticated | vlastník + sdílení; vidí každý s přístupem |
| `share_map(map, email, role)` → `ok` / `not_found` / `self` | authenticated (jen vlastník) | sdílení s existujícím aktivním účtem |
| `unshare_map(map, user)` | authenticated | vlastník komukoli, příjemce sám sobě (opustit mapu) |
| `my_map_access()` → table(map_id, role, owner_email, share_count) | authenticated | doplňky pro úvodní stránku |
| `create_map_link(uuid)` → token | authenticated (vlastník) | vytvoří nebo vymění veřejný odkaz (2× `gen_random_uuid` → 64 hex) |
| `get_map_link(uuid)` → table(token, created_at) | authenticated (vlastník) | |
| `delete_map_link(uuid)` | authenticated (vlastník) | |
| `public_map(token)` → jsonb | **anon**, authenticated | `{title, layout, updated_at, data:{root, nodes}}` podle tokenu; neplatný formát, zablokovaný vlastník nebo zamčená mapa (`data ? 'enc'`) = null |
| `create_sample_map(uuid)` → uuid | **jen DB** (trigger, migrace) | vytvoří ukázkovou mapu ze šablony `private.mb_sample_template()` (termíny relativně k dnešku) a nastaví `prefs.sampleSeeded` |
| `handle_new_user()` | trigger | vytvoří profil po vzniku uživatele |
| `enforce_invite_only()` | trigger | odmítne uživatele bez `invited_at` |
| `sync_profile_email()` | trigger | propsání změny e-mailu do profilu |
| `touch_updated_at()` | trigger | `maps.updated_at = now()` |

## 4.4 Triggery

| Trigger | Tabulka | Kdy | Funkce |
|---|---|---|---|
| `on_auth_user_created` | `auth.users` | after insert | `handle_new_user` |
| `invite_only` | `auth.users` | **constraint trigger, deferrable initially deferred**, after insert | `enforce_invite_only` – kontrola až při commitu, protože Supabase doplní `invited_at` až v téže transakci |
| `on_auth_user_email_changed` | `auth.users` | after update of email | `sync_profile_email` |
| `maps_touch` | `maps` | before update | `touch_updated_at` |
| `profiles_sample_map` | `profiles` | after insert | `private.mb_profile_sample` → `create_sample_map` (chyba nezablokuje vznik účtu) |
| `maps_lock_guard` | `maps` | before insert or update of data | `private.mb_lock_guard` – zamčenou (`data ? 'enc'`) mapu se sdílením nebo odkazem odmítne |
| `map_shares_no_locked`, `map_links_no_locked` | `map_shares`, `map_links` | before insert or update | `private.mb_no_locked_share` – zamčenou mapu nejde sdílet ani k ní vytvořit odkaz |

## 4.5 RLS politiky

| Tabulka | Politika | Operace | Podmínka |
|---|---|---|---|
| `profiles` | `profiles_select_own` | select | `id = auth.uid()` |
| `profiles` | `profiles_update_own` | update | vlastní řádek a `is_active()`; sloupcová práva jen `display_name`, `prefs` |
| `maps` | `maps_select_own` | select | `owner_id = auth.uid() and is_active()` |
| `maps` | `maps_select_shared` | select | `map_role(id) in ('editor','viewer')` |
| `maps` | `maps_insert_own`, `maps_update_own`, `maps_delete_own` | insert/update/delete | vlastník a `is_active()`; update nesmí změnit `owner_id` |
| `ai_usage` | `ai_usage_select_own` | select | `user_id = auth.uid()` |
| `ai_keys`, `map_shares`, `map_links`, `invite_requests` | – | – | RLS zapnuté **bez politik** + `revoke all` = žádný klientský přístup |
| `storage.objects` | `att_select_own`, `att_insert_own`, `att_update_own`, `att_delete_own` | vše | bucket `attachments`, první složka = `auth.uid()`, `is_active()` |
| `storage.objects` | `att_select_shared` | select | druhá složka cesty (ID mapy) má pro uživatele roli (`map_role_txt`) |
| `realtime.messages` | `mb_map_read` | select | téma `map:<id>` a role k mapě |
| `realtime.messages` | `mb_map_write` | insert | presence: role k mapě; broadcast: `owner` nebo `editor` |

Bucket `attachments`: soukromý, limit 52 428 800 B (50 MB).

## 4.6 Migrace

| Soubor | Obsah |
|---|---|
| `20261202000000_init.sql` | profily, mapy, AI klíče a spotřeba, bucket příloh, RLS, `is_active`, `handle_new_user` |
| `20261202010000_server_config.sql` | schéma `private`, `app_config`, Vault `mindbranch_kek`, `get_server_config`, první `invite_only` |
| `20261203000000_map_description_icon.sql` | `maps.description`, `maps.icon` (dlaždice) |
| `20261203010000_invite_only_deferred.sql` | `invite_only` jako deferred constraint trigger (oprava pozvánek) |
| `20261203020000_sync_profile_email.sql` | synchronizace e-mailu do profilu |
| `20261203030000_invite_requests.sql` | žádosti o pozvánku |
| `20261203040000_invite_requests_existing.sql` | stav `existing` (log upozornění existujícím účtům) |
| `20261203050000_map_shares.sql` | sdílení, `map_role`, `apply_map_patch`, funkce sdílení, RLS pro sdílené mapy a přílohy, Realtime politiky |
| `20261203060000_map_links.sql` | veřejné odkazy a `public_map` |
| `20261206100000_help_chat.sql` | asistent nápovědy: `help_usage`, `help_questions`, úklid po 90 dnech |
| `20261205100000_mfa_locked_maps.sql` | `mfa_ok()`, 2FA v `is_active()` a `map_role()`, pojistky zamčených map (triggery, `public_map`) |
| `20261205090000_sample_map.sql` | ukázková mapa pro nové i existující účty (**generovaná** `node tools/sample-sql.mjs` ze `SAMPLE_TREE` v `index.html`) |
| `20261220213001_calendar_feeds.sql` | odběr kalendáře (iCal): `calendar_feeds`, `calendar_items` (jen service role) |
| `20261221010000_mcp_trusted_clients.sql` | `mcp_trusted_clients`, `mfa_ok()` uzná token povoleného OAuth klienta, `set_mcp_trusted_client`, `my_mcp_trusted_clients`, `private.mb_app_session_ok` |
| `20261221000000_mcp.sql` | MCP: `mcp_audit`, `mcp_apply_patch`, `mcp_mark_undone`; `my_deadlines(from, to, shared)` (kalendář na úvodní stránce, nástroj `list_deadlines`); `private.mb_date` (bezpečný převod data) |

Aplikace: `npx supabase db push` (lokální propojený projekt) nebo SQL editor / MCP `apply_migration`. Seznam aplikovaných migrací: `npx supabase migration list`.

## 4.7 Užitečné dotazy pro provoz

```sql
-- uživatelé a role
select email, role, disabled, created_at from public.profiles order by created_at;

-- počet map a sdílení
select count(*) maps, (select count(*) from public.map_shares) shares, (select count(*) from public.map_links) links from public.maps;

-- spotřeba AI za 7 dní po uživatelích (bez obsahu)
select p.email, u.kind, count(*), sum(u.input_tokens) inp, sum(u.output_tokens) outp
  from public.ai_usage u join public.profiles p on p.id = u.user_id
 where u.created_at > now() - interval '7 days' group by 1, 2 order by 3 desc;

-- čekající žádosti o pozvánku
select email, name, created_at from public.invite_requests where status = 'pending' order by created_at;

-- konfigurace serveru (bez tajemství)
select * from private.app_config;
```

## 4.8 Pravidla pro nové migrace

1. **Nový soubor** s časovým razítkem, nikdy neupravuj aplikovanou migraci.
2. **Idempotence:** `create table if not exists`, `create or replace function`, `drop policy if exists` před `create policy`, `add column if not exists`.
3. **Každá tabulka v `public`:** `enable row level security` + `revoke all … from anon, authenticated` a teprve pak přidat nutná práva a politiky.
4. **Security definer funkce:** `set search_path = ''`, plně kvalifikované objekty, kontrola role uvnitř (`map_role`, `is_active`), `revoke all … from public, anon`, `grant execute … to authenticated` (nebo `service_role`).
5. **Validace vstupů v DB** (check constrainty, regex, velikosti) – klient je nedůvěryhodný.
6. **Test** v `test/rls.test.mjs` (PGlite emuluje `auth.uid()` a `storage`; politiky `realtime.messages` se v PGlite přeskočí, ověř je ručně ve dvou prohlížečích) pro povolený i zakázaný případ.
7. Po aplikaci zkontroluj **Supabase → Advisors → Security**; očekávaná upozornění jsou jen u záměrně volatelných security definer funkcí (viz [03-zabezpeceni](../03-zabezpeceni.md)).
8. Migraci nasaď **před** merge frontendu, který ji potřebuje.
