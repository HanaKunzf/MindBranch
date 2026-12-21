# MindBranch

Interaktivní myšlenkové mapy ve stylu MindManageru s AI přes vlastní API klíč každého uživatele. Uzavřená aplikace na pozvánku, kde má každý své soukromé prostředí v cloudu (Supabase).

**Funkce:** automatické rozvržení s animací · ribbon · priority, průběh, štítky, začátek a termín, karty s textem a přílohami · hromadné úpravy · zobrazení Mapa / Osnova / Kalendář / Gantt / Časová osa / Priority / Stav úkolů / Matice · živé sdílení s dalšími uživateli a veřejný odkaz pro náhled · AI (Claude, ChatGPT, Gemini, Mistral, OpenAI-kompatibilní) · mapa z audia nebo videa s odhadem nákladů a potvrzením · import vloženého textu, MindManageru, XMind, FreeMind, OPML · export do Markdownu, Google/Outlook/.ics · záloha celého účtu do ZIP · přihlášení heslem, odkazem nebo přes Google · čeština, mobil, tmavý režim.

## Dokumentace

| Dokument | Pro koho |
|---|---|
| [Uživatelská příručka](docs/01-uzivatelska-prirucka.md) | uživatelé |
| [Správa a nasazení](docs/02-sprava-a-nasazeni.md) | správce – instalace krok za krokem, provoz, řešení potíží |
| [Zabezpečení dat a účtů](docs/03-zabezpeceni.md) | správce, kdokoho zajímá ochrana dat |
| [Vývojová dokumentace](docs/04-vyvojova-dokumentace.md) | vývojář – architektura, frontend, databáze, serverové funkce, testy, nasazení, provoz ([kapitoly v docs/dev/](docs/dev/)) |
| [Historie verzí](CHANGELOG.md) | všichni |

V aplikaci je nápověda pod tlačítkem **?** (klávesa F1).

## Rychlé nasazení

```bash
npx supabase link --project-ref TVUJ_PROJECT_REF
npx supabase db push                                   # schéma, RLS, úložiště, Vault klíč
npx supabase functions deploy api
npx supabase functions deploy public --no-verify-jwt
# SQL: private.app_config → app_origin, app_url (adresa webu); secrets: RESEND_API_KEY
# Netlify: napojit repozitář, proměnné SUPABASE_URL a SUPABASE_ANON_KEY → deploy
# Supabase Auth: vypnout registraci, Site URL + Redirect URLs, SMTP, šablony; pozvat sebe a nastavit roli admin
```

Podrobně v [docs/02-sprava-a-nasazeni.md](docs/02-sprava-a-nasazeni.md).

## Testy

```bash
npm install
npm run test:rls         # pravidla databáze (PGlite)
npm run test:functions   # serverové funkce (Node 22+)
npm run test:e2e         # aplikace v prohlížeči (Playwright + Chromium)
npm run test:hesla       # skutečný Chrome: kdy nesmí nabízet uložení hesla
```

Stav ve vývoji (v1.14.0): RLS 67/67, funkce 55/55, E2E 271/271.
- [docs/dev/07-vyvojovy-proces.md](docs/dev/07-vyvojovy-proces.md) – týdenní sprinty, větve, kontrolní seznam vydání
