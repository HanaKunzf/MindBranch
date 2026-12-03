# Správa a nasazení

Návod pro správce: jak aplikaci spustit na vlastním projektu Supabase, pozvat uživatele a starat se o provoz. Počítá se s tím, že máš účet na supabase.com a kam nahrát statické soubory (Netlify, Cloudflare Pages, Vercel nebo běžný webhosting).

Odhad času: 45–60 minut poprvé.

---

## 1. Co budeš potřebovat

- Účet Supabase (stačí bezplatný tarif pro pár lidí).
- Node.js 20+ na počítači (kvůli příkazu `npx supabase`).
- Hosting pro složku `web/` a doménu s HTTPS (např. `mapa.webdesignlab.cz`).
- Volitelně SMTP pro odesílání e-mailů (MailerLite / Brevo / SMTP od hostingu). Vestavěný e-mail Supabase má nízké limity a je jen na testování.

---

## 2. Projekt Supabase

1. Na supabase.com vytvoř nový projekt. **Region: EU (Frankfurt)**, silné heslo k databázi si ulož do správce hesel.
2. Poznamenej si z **Project Settings → API**: `Project URL`, `anon public` klíč a `Project ref` (část adresy před `.supabase.co`).

## 3. Databáze, úložiště a serverové funkce

V terminálu ve složce s aplikací:

```bash
npx supabase login
npx supabase link --project-ref TVUJ_PROJECT_REF
npx supabase db push                      # vytvoří tabulky, pravidla RLS a bucket na přílohy
```

Šifrovací klíč pro API klíče uživatelů se při `db push` **vygeneruje sám** do Supabase Vault (nikdo ho nevidí). Adresu webu ulož do databáze (SQL Editor), jakmile ji znáš:

```sql
insert into private.app_config values ('app_origin','https://mapa.tvoje-domena.cz'),('app_url','https://mapa.tvoje-domena.cz')
  on conflict (key) do update set value = excluded.value;
```

Alternativně (mají přednost před databází) můžeš nastavit tajné hodnoty pro serverové funkce:

```bash
npx supabase secrets set \
  KEY_ENCRYPTION_SECRET="$(openssl rand -base64 32)" \
  APP_ORIGIN="https://mapa.tvoje-domena.cz" \
  APP_URL="https://mapa.tvoje-domena.cz"
```

- `KEY_ENCRYPTION_SECRET` šifruje API klíče uživatelů. Může to být 32 bajtů v base64 (`openssl rand -base64 32`), nebo náhodné heslo o délce aspoň 32 znaků ze správce hesel. **Ulož si ho bezpečně (správce hesel).** Když ho změníš nebo ztratíš, uživatelé musí své klíče uložit znovu.
- `APP_ORIGIN` jsou domény, ze kterých smí aplikace volat funkce (víc oddělíš čárkou, např. i adresa pro testování).
- `APP_URL` je adresa, kam vedou odkazy z pozvánek.
- `SUPABASE_URL` a `SUPABASE_SERVICE_ROLE_KEY` dodá Supabase funkcím automaticky.

Nasaď funkce:

```bash
npx supabase functions deploy api                      # přihlášení uživatelé (ověřuje JWT)
npx supabase functions deploy public --no-verify-jwt   # žádosti o pozvánku z webu, schvalování odkazem
```

## 4. Nastavení přihlašování (Supabase → Authentication)

1. **Vypni registraci nových uživatelů** (volba typu „Allow new users to sign up“). Pozvánky fungují dál.
2. **URL Configuration:** Site URL = adresa aplikace. Do povolených přesměrování (Redirect URLs) přidej tutéž adresu. Chceš-li se přes Google nebo odkazem z e-mailu přihlašovat i v náhledech na Netlify (Deploy Preview), přidej také `https://*--mindbranch.netlify.app/**` (název webu na Netlify uprav podle sebe).
3. **Heslo:** minimální délka 10 znaků. Pokud to tarif umožňuje, zapni kontrolu uniklých hesel.
4. **SMTP:** nastav vlastní odesílání e-mailů (Authentication → Emails → SMTP).
5. **Přihlášení přes Google (volitelné):**
   1. [Google Cloud Console](https://console.cloud.google.com/) → nový projekt → **Google Auth Platform** (OAuth consent screen): typ *External*, název aplikace, e-mail podpory. Rozsahy stačí základní (`openid`, `email`, `profile`). Pro pár lidí můžeš nechat stav *Testing* a přidat je jako testovací uživatele, nebo aplikaci publikovat (u základních rozsahů bez ověřování Googlem).
   2. **Clients → Create client → Web application.** *Authorized JavaScript origins:* adresa aplikace (např. `https://mindbranch.netlify.app`). *Authorized redirect URIs:* `https://<ref-projektu>.supabase.co/auth/v1/callback`.
   3. Zkopíruj **Client ID** a **Client secret** do Supabase → Authentication → Sign In / Providers → **Google** → Enable → Save.
   4. Hotovo. Tlačítko „Pokračovat přes Google“ se v aplikaci objeví samo (aplikace se ptá Supabase, jestli je Google zapnutý).
   - Registrace zůstává vypnutá a databázový trigger `invite_only` odmítne každý účet bez pozvánky. Google přihlášení se připojí k existujícímu (pozvanému a potvrzenému) účtu se stejným e-mailem.
6. **E-mailové šablony:** přelož do češtiny pozvánku („Invite user“), přihlašovací odkaz („Magic link“) a obnovu hesla („Reset password“). Odkaz v šabloně ponech beze změny.

## 5. Frontend

### Varianta A (doporučeno): Netlify napojené na GitHub

1. Na netlify.com → **Add new site → Import an existing project → GitHub** → vyber repozitář `MindBranch`.
2. Nastavení sestavení se načte samo ze souboru `netlify.toml` (složka `web`, příkaz `node tools/netlify-config.mjs`).
3. **Site configuration → Environment variables** přidej:
   - `SUPABASE_URL` = `https://TVUJ_PROJECT_REF.supabase.co`
   - `SUPABASE_ANON_KEY` = veřejný anon / publishable klíč (nikdy service_role ani `sb_secret_…`, sestavení by se zastavilo)
   - volitelně `APP_NAME` = `MindBranch`
4. **Deploy.** Každé další sloučení do `main` na GitHubu = automaticky nová verze webu.
5. **Domain management** → přidej vlastní (sub)doménu, např. `mindbranch.webdesignlab.cz` (u registrátora CNAME na adresu z Netlify). HTTPS zařídí Netlify samo.
6. Adresu pak dopiš do `APP_ORIGIN`, `APP_URL` (secrets funkcí) a do Site URL v Supabase Auth.

Výchozí `web/_headers` povoluje spojení na `*.supabase.co`. Přísnější verzi jen pro tvůj projekt vytvoříš příkazem v kroku 2 varianty B.

### Varianta B: ruční nahrání na hosting

1. Ve složce `web/` zkopíruj `config.example.js` jako `config.js` a vyplň:
   ```js
   window.MINDMAPA_CONFIG = {
     appName: 'MindBranch',
     supabaseUrl: 'https://TVUJ_PROJECT_REF.supabase.co',
     supabaseAnonKey: 'anon public klíč'
   };
   ```
   Anon klíč je veřejný, to je v pořádku. **Service role klíč sem nikdy nedávej.**
2. Vygeneruj bezpečnostní hlavičky pro svou doménu Supabase:
   ```bash
   node tools/csp.mjs https://TVUJ_PROJECT_REF.supabase.co
   ```
   Vzniknou `web/_headers` (Netlify, Cloudflare Pages) a `web/.htaccess` (Apache, běžný webhosting). Generátor spusť znovu po každé úpravě `index.html`, protože CSP obsahuje hash skriptu.
3. Nahraj obsah složky `web/` na hosting:
   - **Netlify / Cloudflare Pages:** přetáhni složku do jejich rozhraní nebo propoj s Gitem. Soubor `_headers` načtou automaticky.
   - **Webhosting s Apache (i vedle WordPressu):** nahraj do podsložky nebo na subdoménu i se souborem `.htaccess`.
   - **Vercel:** hlavičky z `_headers` přepiš do `vercel.json` (sekce `headers`).
4. Otevři aplikaci. Měla by se ukázat přihlašovací obrazovka.

## 5b. Vlastní doména a ověření u Googlu

1. **Netlify → Domain management → Add a domain** → `mindbranch.cz`. U registrátora nastav DNS podle Netlify (A záznam `@` na load balancer Netlify, CNAME `www` na `mindbranch.netlify.app`, nebo přesuň nameservery na Netlify). HTTPS certifikát vystaví Netlify sám.
2. **Supabase → Authentication → URL Configuration:** Site URL `https://mindbranch.cz`, Redirect URLs přidej `https://mindbranch.cz` (starou adresu nech, dokud vše nefunguje).
3. **Serverová funkce – povolený původ a adresa pro pozvánky:**
   ```sql
   update private.app_config set value = 'https://mindbranch.cz,https://mindbranch.netlify.app' where key = 'app_origin';
   update private.app_config set value = 'https://mindbranch.cz' where key = 'app_url';
   ```
4. **Google Cloud → Clients → tvůj klient:** do *Authorized JavaScript origins* přidej `https://mindbranch.cz`.
5. **Google Search Console:** přidej doménu `mindbranch.cz` (typ *Doména*) a ověř TXT záznamem v DNS.
6. **Google Auth Platform → Branding:** název MindBranch, logo (`web/icon-512.png`, pozor – s logem je ověření povinné), domovská stránka `https://mindbranch.cz/o-aplikaci.html`, zásady `https://mindbranch.cz/soukromi.html`, Authorized domains `mindbranch.cz`. Pak **Verify branding**.

Veřejné stránky: `web/o-aplikaci.html` (popis aplikace), `web/soukromi.html` (zásady ochrany osobních údajů – před zveřejněním je zkontroluj).

## 5c. Odesílání e-mailů z vlastní domény (Resend)

Bez vlastního SMTP doručuje Supabase e-maily jen členům týmu projektu – pozvánky ostatním by selhaly.

1. [resend.com](https://resend.com) → účet zdarma (100 e-mailů denně) → **Domains → Add domain** `mindbranch.cz`, region EU.
2. Záznamy, které Resend ukáže (TXT pro DKIM, MX a TXT pro SPF na subdoméně `send`), vlož do **Netlify → Domains → mindbranch.cz → DNS records**. V Resend klikni **Verify**.
3. **API Keys → Create API key** (Sending access, doména mindbranch.cz). Klíč nikam neposílej, vlož ho jen do Supabase.
4. **Supabase → Authentication → Emails → SMTP Settings → Enable custom SMTP:** sender `noreply@mindbranch.cz`, název `MindBranch`, host `smtp.resend.com`, port `465`, username `resend`, password = API klíč.
5. **Authentication → Emails → Templates:** vlož české šablony ze `supabase/templates/` (Invite user, Magic link, Reset password, Change email) a předměty z `supabase/config.toml`.

## 5d. Žádosti o pozvánku z webu

- Funkce `public` (nasazení s `--no-verify-jwt`) přijímá žádosti z formuláře na `o-aplikaci.html`.
- E-mail správcům posílá přes Resend API: v Supabase → Edge Functions → **Secrets** přidej `RESEND_API_KEY` (samostatný klíč z Resend, Sending access). Volitelně `MAIL_FROM` (výchozí `MindBranch <noreply@mindbranch.cz>`).
- Bez klíče se žádosti jen ukládají – uvidíš je v aplikaci v Uživatelé a pozvánky.

## 6. První správce

1. V Supabase: **Authentication → Users → Invite user** a pozvi sama sebe.
2. Přijmi pozvánku z e-mailu a nastav si heslo.
3. V **SQL Editoru** spusť:
   ```sql
   update public.profiles set role = 'admin' where email = 'tvuj@email.cz';
   ```
4. Po novém přihlášení uvidíš v menu účtu položku **Uživatelé a pozvánky**. Další lidi už zveš přímo z aplikace.

## 7. Kontrola po nasazení (5 minut)

- [ ] Přihlášení funguje, mapa se ukládá (vpravo nahoře „Uloženo“).
- [ ] Nastavení AI: ulož klíč a klikni **Otestovat připojení**.
- [ ] Pozvi testovací e-mail, přihlas se jím v anonymním okně a ověř, že nevidíš mapy správce.
- [ ] Nahraj přílohu a otevři ji.
- [ ] Nasdílej mapu testovacímu účtu a vytvoř veřejný odkaz; otevři ho v anonymním okně.
- [ ] V prohlížeči (vývojářské nástroje → Console) nejsou chyby CSP.

---

## 8. Běžná správa

| Úkol | Kde |
|---|---|
| Pozvat uživatele | aplikace → účet → Uživatelé a pozvánky |
| Zablokovat nebo odblokovat | tamtéž (data zůstanou) |
| Udělat dalšího správce | tamtéž |
| Úplně smazat uživatele | Supabase → Authentication → Users → Delete. Soubory ve Storage → attachments → složka s ID uživatele |
| Zálohy | Každý uživatel: úvodní stránka → Zálohovat vše. Celý projekt: Supabase → Database → Backups (u placených tarifů denní) nebo `npx supabase db dump` |
| Přehled využití AI | tabulka `ai_usage` (počty a tokeny, bez obsahu) |
| Aktualizace aplikace | Netlify: sloučit PR do `main` (každé nasazení do produkce stojí kredity Netlify, náhledy PR jsou zdarma – změny proto sdružuj). Nejdřív vždy nové migrace (`db push`) a funkce (`functions deploy`), až potom web. Ruční hosting: nahraj nové `web/` a spusť `tools/csp.mjs`. Postup pro vývojáře: [dev/06-testy-nasazeni-provoz.md](dev/06-testy-nasazeni-provoz.md) |

## 9. Náklady

- **Supabase:** bezplatný tarif stačí pro pár uživatelů (limity databáze, úložiště a přenosů najdeš v ceníku Supabase). Bezplatný projekt se po týdnu nečinnosti uspí. Pro trvalý provoz zvaž placený tarif, který má i denní zálohy.
- **AI:** platí každý uživatel sám svému poskytovateli podle spotřeby. Aplikace ukazuje orientační odhad a přehled spotřeby.
- **Hosting frontendu:** Netlify a Cloudflare Pages mají pro statický web bezplatný tarif.

## 10. Řešení potíží

| Příznak | Příčina a řešení |
|---|---|
| „Aplikace není nastavená“ | Chybí nebo je prázdný `config.js`. |
| Přihlášení OK, ale „Server není dostupný“ u AI | Funkce nejsou nasazené nebo `APP_ORIGIN` neodpovídá adrese aplikace. |
| „Uložený klíč nejde dešifrovat“ | Změnil se `KEY_ENCRYPTION_SECRET`. Uživatel uloží klíč znovu. |
| Pozvánka nepřišla | Nastav vlastní SMTP, zkontroluj spam a limity e-mailů v Supabase. |
| Odkaz z pozvánky vede jinam | Zkontroluj `APP_URL`, Site URL a povolená přesměrování v Authentication. |
| Prázdná stránka a v konzoli chyba CSP | Po úpravě `index.html` jsi nespustila `tools/csp.mjs`, nebo je v něm jiná adresa Supabase. |
| Po přihlášení v náhledu PR skončím na ostré doméně | Supabase vrací po přihlášení přes Google / odkaz jen na povolené adresy. Přidej `https://*--mindbranch.netlify.app/**` do Redirect URLs (kapitola 4), nebo se v náhledu přihlas heslem. AI v náhledu nefunguje záměrně (CORS povoluje jen ostrou doménu). |
| Přepis selže „příliš velký soubor“ | Limit OpenAI 25 MB / Gemini 18 MB. Převeď na MP3/M4A (u videa jen zvuk) nebo rozděl. |
