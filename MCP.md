# MindBranch – MCP connector (AI agent čte a upravuje mapy)

AI asistent uživatele (Claude a další MCP klienti) se připojí k MindBranch přes OAuth 2.1 a pak umí mapy číst i upravovat. Přihlašuje se stejným účtem jako do aplikace a platí pro něj stejná pravidla v databázi (RLS).

**Stav:** kód, migrace a testy jsou hotové ve větvi `claude/mcp` (PR do `vyvoj`). **Nic není nasazené.** OAuth server v Supabase je potřeba zapnout ručně (kroky níže).

## Co v balíčku je

| Soubor | Co dělá |
|---|---|
| `supabase/functions/mcp/index.ts` | Serverová funkce `mcp` (nasadit s `verify_jwt = false`) |
| `supabase/functions/_shared/mcp.ts` | Protokol MCP (Streamable HTTP, JSON-RPC, bez relací) a 12 nástrojů, bez závislosti na Deno/Supabase |
| `supabase/functions/_shared/mcpdeps.ts` | Napojení na Supabase **pod tokenem uživatele** (anon klíč + JWT). Service role se nepoužívá. |
| `supabase/migrations/20261221000000_mcp.sql` | Tabulka `mcp_audit`, RPC `mcp_apply_patch`, `mcp_mark_undone`, `my_deadlines` (i pro kalendář na úvodní stránce), `private.mb_date` |
| `web/oauth-souhlas.html`, `web/oauth.js` | Stránka se souhlasem (povinná pro OAuth server) |
| `web/index.html` | Můj účet → **Připojené aplikace** (adresa MCP, seznam povolených aplikací, Odebrat přístup); návrat na souhlas po přihlášení; **každá nezamčená mapa se ukládá po tématech a poslouchá živé změny** (jinak by otevřená mapa přepsala zápis agenta) |
| `test/mcp.test.ts` | 19 testů protokolu a nástrojů (`npm run test:mcp`) |
| `test/rls.test.mjs` | +6 testů migrace na skutečném Postgresu (PGlite) |
| `test/e2e_prod.py` | +12 testů UI (kalendář, živé změny ve vlastní mapě, ukládání po tématech, odemčení mapy) |

## Nástroje

| Nástroj | Typ | Co dělá |
|---|---|---|
| `list_maps` | čtení | Vlastní a sdílené mapy s ID (zamčené označené 🔒) |
| `get_map` | čtení | Osnova mapy s ID témat a značkami; `branch_id`, `max_depth`, `include_details` (text karet) |
| `get_node` | čtení | Detail tématu: karta, termíny, přílohy (jen názvy a odkazy, ne soubory), cesta, podtémata |
| `search` | čtení | Fulltext bez diakritiky v názvech, kartách, štítcích a zodpovědných, ve všech mapách nebo v jedné |
| `list_deadlines` | čtení | Termíny ze všech map podle data (hotové volitelně) |
| `list_changes` | čtení | Historie změn přes connector (`change_id`) |
| `add_nodes` | zápis | Přidá témata (i vnořená) pod `parent_id`, max. 200 najednou |
| `update_node` | zápis | Změní jen zadaná pole; `null` maže; `append_desc`, `add_tags`/`remove_tags`, `add_links` |
| `move_node` | zápis | Přesun větve (ochrana proti cyklu a přesunu kořene) |
| `delete_node` | zápis | Smaže větev (max. 500 témat); jde vrátit |
| `undo_change` | zápis | Vrátí změnu podle `change_id`; když se témata mezitím změnila, chce `force: true` |
| `create_map` | zápis | Nová vlastní mapa, volitelně se stromem témat |

Agent **nemůže**: číst ani měnit zamčené mapy, stahovat soubory příloh, mazat celé mapy, měnit sdílení, veřejné odkazy, heslo, e-mail, 2FA ani API klíče.

## Bezpečnost

- **Token uživatele, ne service role.** Funkce vytvoří Supabase klienta s anon klíčem a JWT z hlavičky. Platí RLS, `map_role()` (vlastník / editor / čtenář), blokace účtu i 2FA.
- **Jen OAuth tokeny.** Token bez claimu `client_id` (přihlášení v aplikaci) funkce odmítne (`401`). Pro ladění jde povolit proměnnou `MCP_ALLOW_SESSION=1`.
- **Ověření tokenu** přes `auth.getUser()`: podpis, platnost a existence relace. Odebraný přístup (revokeGrant) smaže relace klienta, další volání tedy skončí `401`.
- **Zápis jen přes `mcp_apply_patch`** (security definer): ověří aktivní účet, odmítne zamčenou mapu, zavolá `apply_map_patch` (role owner/editor) a ve stejné transakci zapíše audit. `client_id` se bere z tokenu, ne z požadavku.
- **Audit `mcp_audit`**: kdo, který klient, mapa, nástroj, popis, stav témat před a po. Uživatel vidí jen své záznamy, zapisovat přímo nemůže. Mažou se po 90 dnech.
- **Soft delete = audit.** Smazaná větev zůstává v auditu a `undo_change` ji vrátí.
- **Souhlas** (`oauth-souhlas.html`): ukáže jméno aplikace, **adresu, kam se po povolení vrátí**, účet a přesný rozsah. Nic se nepovolí bez kliknutí. Účet s 2FA musí mít relaci aal2, jinak jde nejdřív na přihlášení.
- **Limity:** požadavek ≤ 1 MB, dávka ≤ 20 volání, ≤ 200 nových témat a ≤ 500 mazaných v jednom volání, výstup ≤ 60 000 znaků, text tématu ≤ 500 znaků, karta ≤ 20 000.

## Účty s dvoufázovým ověřením (rozhodnuto: varianta C)

OAuth tokeny od Supabase mají `aal: "aal1"` (ověřeno 21. 12. 2026 v produkci). Databáze (`mfa_ok()`) u účtu s 2FA chce `aal2`, takže by token aplikace neprošel.

**Řešení:** v Můj účet → Připojené aplikace má každá aplikace přepínač **Povolit i s dvoufázovým ověřením**. Migrace `20261221010000_mcp_trusted_clients.sql`:
- `mcp_trusted_clients (user_id, client_id)` – bez klientského přístupu, nejvýš 10 aplikací na účet,
- `set_mcp_trusted_client` / `my_mcp_trusted_clients` – jen **relace aplikace** (bez `client_id`) s `aal2`. Token aplikace se sám povolit nemůže a seznam nevidí,
- `mfa_ok()` uzná token, jehož `client_id` je na seznamu účtu.

Kdo zná jen heslo (aal1), seznam nezmění. Jeho vlastní schválená aplikace má jiné `client_id`, takže neprojde. Odebrání přístupu povolení zruší. Zbývá: token povolené aplikace platí bez kódu, stejně jako kterákoli přihlášená relace.

## Nasazení (až řekneš „nasaď“)

Pořadí: databáze → funkce → OAuth v Supabase → web.

1. **Migrace:** `20261221000000_mcp.sql` (přidává tabulku a funkce, nic nemaže). `supabase db push`, nebo přes Supabase MCP `apply_migration`.
2. **Funkce:** `npx supabase functions deploy mcp --no-verify-jwt --project-ref zkqhhhgwfxxicuekbekb`
   - Proměnné nejsou potřeba, `SUPABASE_URL` a `SUPABASE_ANON_KEY` dává Supabase sama.
   - Volitelné: `MCP_AUTH_ISSUER` (jen s vlastní doménou pro Auth), `MCP_ALLOW_SESSION=1` (jen pro ladění).
3. **Supabase → Authentication → OAuth Server:**
   - zapnout **OAuth 2.1 server**,
   - **Authorization Path:** `/oauth-souhlas.html` (připojí se k Site URL `https://mindbranch.cz`; ověř v Authentication → URL Configuration),
   - zapnout **Allow Dynamic OAuth Apps** (Claude se registruje sám).
   - OAuth server je v betě, během bety zdarma na všech plánech.
4. **Web:** sloučit do `main` (Netlify). Bez webu neexistuje stránka souhlasu, takže **OAuth nezapínej dřív, než je web venku**.
5. **Test:** Claude → Settings → Connectors → *Add custom connector*, URL `https://zkqhhhgwfxxicuekbekb.supabase.co/functions/v1/mcp` → přihlásit → souhlas → „Jaké mám mapy?“.

### Rychlá kontrola po nasazení

```bash
# metadata pro OAuth (bez tokenu) – musí vrátit resource a authorization_servers
curl https://zkqhhhgwfxxicuekbekb.supabase.co/functions/v1/mcp/.well-known/oauth-protected-resource
# bez tokenu 401 + hlavička WWW-Authenticate s resource_metadata
curl -i -X POST https://zkqhhhgwfxxicuekbekb.supabase.co/functions/v1/mcp -d '{}'
```

## Dopady

| Oblast | Dopad |
|---|---|
| Databáze | Nová tabulka `mcp_audit` (RLS, jen čtení vlastních záznamů), 4 funkce. Stávající data beze změny. |
| RLS | Beze změny. Agent běží pod JWT uživatele. |
| Auth | Nový přístupový kanál (OAuth server). Největší bezpečnostní změna od spuštění. |
| API klíče | Žádné. AI běží u agenta, MCP klíče uživatelů nepotřebuje ani nečte. |
| Aplikace | **Každá nezamčená mapa se ukládá po tématech** (dřív jen sdílené) a má Realtime kanál. Výhoda navíc: dvě záložky se stejnou mapou si změny už nepřepíšou. Zamčené mapy beze změny. |
| Náklady / limity Free | Edge Function: 1 volání ≈ 1 invokace (Free 500 000 / měsíc). Realtime: 1 spojení na otevřenou mapu (Free 200 souběžných). Audit ≈ pár kB na změnu, mazání po 90 dnech. |
| Tarif | Vyšší (AI + projektové funkce). |

## Známá omezení

- Změny od agenta se v otevřené mapě objeví přes Realtime broadcast. Když broadcast selže, aplikace si je načte při návratu na kartu (`resync`).
- Souběžná úprava **stejného** tématu v aplikaci a agentem: vyhrává poslední zápis (stejně jako u sdílení). `undo_change` to pozná a bez `force` nic nepřepíše.
- Agent vidí přílohy jen jako názvy a odkazy, soubory nestahuje.
- Rozlišení oprávnění čtení / zápis při souhlasu (scopes) zatím není: Supabase OAuth server v betě vlastní scopes nedokumentuje. Až je bude mít, přidáme scope `maps:write`.
