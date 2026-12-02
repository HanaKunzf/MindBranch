# MindBranch

Interaktivní myšlenkové mapy ve stylu MindManageru s AI přes vlastní API klíč každého uživatele. Uzavřená aplikace na pozvánku, kde má každý své soukromé prostředí v cloudu (Supabase).

**Funkce:** automatické rozvržení s animací · ribbon · priority, průběh, termíny, karty s textem a přílohami · zobrazení Mapa / Osnova / Kalendář / Priority / Stav úkolů / Matice · AI (Claude, ChatGPT, Gemini, Mistral, OpenAI-kompatibilní) · mapa z audia nebo videa s odhadem nákladů a potvrzením · import z MindManageru, XMind, FreeMind, OPML · export do Markdownu, Google/Outlook/.ics · záloha celého účtu do ZIP · čeština, mobil, tmavý režim.

## Dokumentace

| Dokument | Pro koho |
|---|---|
| [Uživatelská příručka](docs/01-uzivatelska-prirucka.md) | uživatelé |
| [Správa a nasazení](docs/02-sprava-a-nasazeni.md) | správce – instalace krok za krokem, provoz, řešení potíží |
| [Zabezpečení dat a účtů](docs/03-zabezpeceni.md) | správce, kdokoho zajímá ochrana dat |
| [Architektura a vývoj](docs/04-architektura.md) | vývojář – struktura, API, testy |

V aplikaci je nápověda pod tlačítkem **?** (klávesa F1).

## Rychlé nasazení

```bash
npx supabase link --project-ref TVUJ_PROJECT_REF
npx supabase db push
npx supabase secrets set KEY_ENCRYPTION_SECRET="$(openssl rand -base64 32)" APP_ORIGIN="https://mapa.domena.cz" APP_URL="https://mapa.domena.cz"
npx supabase functions deploy save-ai-key ai-complete transcribe admin-users
cp web/config.example.js web/config.js   # doplň URL a anon klíč
node tools/csp.mjs https://TVUJ_PROJECT_REF.supabase.co
# nahraj složku web/ na hosting, vypni registraci v Supabase Auth, pozvi sebe a nastav roli admin
```

Podrobně v [docs/02-sprava-a-nasazeni.md](docs/02-sprava-a-nasazeni.md).

## Testy

`node test/rls.test.mjs` · `node --experimental-strip-types test/functions.test.ts` · `python test/e2e_prod.py`. Stav při vydání: RLS 26/26, funkce 27/27, E2E 66/66.
