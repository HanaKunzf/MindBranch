# Zabezpečení dat a uživatelských účtů

Tento dokument popisuje, jak MindBranch chrání data, účty a API klíče uživatelů, jaká rizika řeší, co je odpovědnost správce a kde jsou hranice zabezpečení.

Stav k 2. 12. 2026, verze databázového schématu `20261202000000_init`.

---

## 1. Shrnutí

| Oblast | Jak je chráněna |
|---|---|
| Přístup do aplikace | Jen pozvaní uživatelé. Veřejná registrace je vypnutá. Heslo min. 10 znaků nebo přihlašovací odkaz e-mailem. |
| Oddělení uživatelů | Pravidla Row Level Security (RLS) přímo v databázi: každý řádek map, příloh i nastavení patří jednomu uživateli a nikdo jiný ho nepřečte ani nezmění. |
| API klíče k AI | Šifrované AES-256-GCM na serveru, vázané na ID uživatele. Do prohlížeče se nikdy nevrátí. Tabulka s klíči je pro klienty zcela nepřístupná. |
| Přílohy | Soukromé úložiště, složka pro každého uživatele zvlášť, přístup jen přes dočasné podepsané odkazy (platnost 1 hodina). |
| Volání AI | Jen přes serverovou funkci, která ověří přihlášení, omezí počet a velikost požadavků a nikdy neloguje klíč ani obsah. |
| Přenos dat | Vždy HTTPS (TLS). |
| Data v klidu | Databáze a úložiště Supabase jsou šifrované na úrovni disku (AES-256). API klíče jsou navíc šifrované aplikací. |
| Prohlížeč | Přísná Content-Security-Policy, zákaz vložení do cizích stránek, žádné skripty třetích stran kromě pevně daných knihoven. |
| Zablokovaný uživatel | Nepřihlásí se a ani s platnou relací nevidí svá data, nepoužije AI ani soubory. |

Všechny body v sekcích 3–7 jsou pokryté automatickými testy (viz kapitola 10).

---

## 2. Model hrozeb – před čím se aplikace brání

| Hrozba | Opatření |
|---|---|
| Cizí člověk se zaregistruje | Registrace vypnutá v Supabase Auth a navíc databázový trigger `invite_only`, který odmítne každý nový účet bez pozvánky (platí, i kdyby někdo registraci v nastavení omylem zapnul). |
| Přihlášený uživatel se pokusí číst cizí mapy (např. upraveným požadavkem z konzole prohlížeče) | RLS v databázi: dotaz vrátí prázdný výsledek, zápis selže. Nezáleží na tom, co pošle frontend. |
| Uživatel si zkusí povýšit roli na správce | Uživatel smí v profilu měnit jen sloupce `display_name` a `prefs` (oprávnění na úrovni sloupců). Změna role nebo blokace je zakázaná. |
| Krádež API klíčů z databáze (únik zálohy, chyba v RLS) | Klíče jsou v DB jen jako šifra. Bez tajného klíče `KEY_ENCRYPTION_SECRET`, který je jen v prostředí serverových funkcí, jsou nečitelné. |
| Podvržení šifry jiného uživatele | Šifra je vázaná na ID vlastníka (AES-GCM „associated data“). Zkopírovaný řádek pod jiným uživatelem nejde dešifrovat. |
| Škodlivý skript nebo rozšíření prohlížeče čte klíč | Klíč se po uložení v prohlížeči nikde nevyskytuje: neexistuje žádné API, které by ho vrátilo. |
| XSS (podstrčený kód v textu mapy, importu, odpovědi AI) | Veškerý text od uživatele, z importů i od AI se vkládá jako text (escapovaný), nikdy jako HTML. CSP navíc povolí jen skript s ověřeným hashem. |
| Zneužití vlastní adresy API ke skenování interní sítě (SSRF) | Vlastní adresa musí být `https://` a veřejná doména. IP adresy, `localhost`, `.internal`, `.local` a metadata cloudu jsou zakázané. |
| Vyčerpání kreditu u poskytovatele AI (smyčka, útok) | Limit 30 AI požadavků za 10 minut na uživatele, max. 30 000 znaků na dotaz, max. 8 000 výstupních tokenů. Navíc doporučený limit útraty přímo u poskytovatele. |
| Únik klíče v chybové hlášce | Odpovědi poskytovatelů se před vrácením čistí: výskyt klíče se nahradí `••••`. Serverové funkce nic z obsahu nelogují. |
| Clickjacking (vložení aplikace do cizí stránky) | `frame-ancestors 'none'` a `X-Frame-Options: DENY`. |
| Přístup k cizímu souboru přes uhodnutou cestu | Úložiště je soukromé. RLS povolí jen cesty začínající ID přihlášeného uživatele. Funkce přepisu navíc kontroluje cestu i zákaz `..`. |
| Bývalý člen týmu dál používá aplikaci | Správce ho zablokuje: Supabase mu zakáže přihlášení (ban) a RLS mu zároveň odepře všechna data, i kdyby měl ještě platný token. |

---

## 3. Uživatelské účty

### 3.1 Vznik účtu (pozvánka)

1. Správce zadá e-mail v **Uživatelé a pozvánky**.
2. Serverová funkce `admin-users` ověří, že volající je přihlášený, aktivní a má roli `admin`. Teprve potom zavolá `inviteUserByEmail` se service role klíčem, který je jen na serveru.
3. Uživatel dostane e-mail s jednorázovým odkazem do aplikace a nastaví si heslo (min. 10 znaků, kontrola i v aplikaci).
4. Databázový trigger `handle_new_user` vytvoří profil s rolí `member`.

Veřejná registrace je vypnutá (`enable_signup = false` a stejné nastavení v Supabase Auth). Přihlašovací odkaz e-mailem se posílá s `shouldCreateUser: false`, takže ani touto cestou nový účet nevznikne.

### 3.1b Žádosti o pozvánku z webu

- Formulář na `o-aplikaci.html` volá veřejnou funkci `public/request-invite`. Ochrana: skryté pole proti robotům, max. 3 žádosti za hodinu z jedné IP (ukládá se jen otisk IP, ne adresa), max. 100 čekajících žádostí.
- Odpověď je vždy stejná – formulář neprozradí, zda účet nebo žádost už existuje. Majiteli existujícího účtu přijde na jeho adresu připomínka s odkazem na přihlášení a obnovu hesla (nejvýš 1× za 24 h).
- Správkyni přijde e-mail s odkazem `schvalit.html#t=…`. Token (256 bitů) je za `#`, takže se neposílá serveru Netlify ani do logů; v databázi je jen jeho SHA-256. Platí 30 dní, schválení i zamítnutí je jednorázové a provede se až po kliknutí na tlačítko (antivirové skenery odkazů nic neschválí).
- Tabulka `invite_requests` má zapnuté RLS bez politik – z prohlížeče se k ní nedostane nikdo, ani přihlášený uživatel. Správcovské akce v aplikaci ověřují JWT a roli `admin` přímo ve funkci. Vyřízené žádosti se mažou 90 dní po rozhodnutí.

### 3.1c E-maily

- Systémové e-maily (pozvánka, přihlašovací odkaz, nové heslo, změna e-mailu) odesílá Supabase Auth přes SMTP služby Resend z `noreply@mindbranch.cz` (doména ověřená přes SPF a DKIM).
- Oznámení o žádostech posílá funkce `public` přes Resend API; klíč je jen v tajných proměnných funkce (`RESEND_API_KEY`).

### 3.1d Sdílení map

- Sdílet lze jen s existujícími aktivními uživateli; o přístupu rozhoduje funkce `map_role()` (vlastník / editor / čtenář) použitá v pravidlech RLS.
- Čtenář mapu jen čte; zápis jde výhradně přes `apply_map_patch()`, která roli ověří. Smazat mapu a sdílet ji může jen vlastník.
- Živé změny a přítomnost běží přes soukromé kanály Supabase Realtime `map:<id>`; pravidla na `realtime.messages` pustí do kanálu jen lidi s přístupem a vysílat změny jen vlastníka a editory.
- Veřejný náhled: 256bitový token v části URL za `#` (neodchází na server Netlify ani do logů). Funkce `public_map()` (jediná dostupná nepřihlášeným) vrátí podle tokenu jen název, rozvržení a obsah mapy; soubory příloh nezpřístupní. Zrušením nebo výměnou odkazu náhled okamžitě přestane fungovat.
- Přílohy sdílené mapy čtou všichni s přístupem (podepsané odkazy na 1 hodinu); nahrávat může každý jen do své složky.

### 3.2 Přihlášení a relace

- Heslo nebo jednorázový odkaz e-mailem (magic link). Obnova hesla odkazem e-mailem.
- Volitelně Google (OAuth 2.0 / OpenID Connect přes Supabase Auth). Aplikace nevidí heslo ke Googlu ani Google tokeny, dostane jen vlastní relaci Supabase. Google identita se připojí jen k existujícímu účtu se stejným ověřeným e-mailem; nový účet přes Google nevznikne (vypnutá registrace + trigger `invite_only`). Zrušení přístupu: blokace účtu v aplikaci platí i pro Google přihlášení.
- Hesla ukládá Supabase Auth (GoTrue) jako bcrypt hash. Aplikace heslo nikdy nevidí ani neukládá.
- Relace je JWT s krátkou platností, automaticky obnovovaná. Uložená je v prohlížeči (localStorage) a při odhlášení se smaže.
- Supabase Auth má vestavěné omezení počtu pokusů o přihlášení a odeslání e-mailů.

### 3.3 Role

| Role | Smí |
|---|---|
| `member` | Pracovat se svými mapami, přílohami a nastavením AI. |
| `admin` | Navíc zvát uživatele, blokovat a odblokovat je a měnit roli jiných uživatelů. Sám sebe zablokovat ani degradovat nemůže. |

**Správce nevidí obsah map ani soubory jiných uživatelů.** RLS nemá žádnou výjimku pro správce. Funkce `admin-users` vrací jen e-mail, roli, stav a datum posledního přihlášení.

### 3.4 Blokace

Blokace nastaví `profiles.disabled = true` a v Supabase Auth ban na 100 let. Účinek:

- přihlášení selže,
- funkce `is_active()` vrátí `false`, takže všechna RLS pravidla (mapy, soubory, nastavení) přestanou platit i pro ještě platný token,
- serverové funkce vrátí 403.

Data zůstávají uložená a po odblokování jsou zpět. Úplné smazání účtu provede správce projektu v Supabase (Authentication → Users → Delete). Smazání se kaskádově promítne do profilu, map, klíčů a záznamů spotřeby. Soubory v úložišti je potřeba smazat ve Storage (složka s ID uživatele).

### 3.5 Doporučení navíc

- **Vícefaktorové ověření (MFA):** Supabase podporuje TOTP (aplikace typu Google Authenticator). V této verzi ho aplikace v rozhraní nenabízí. Je to doporučený další krok, hlavně pro účty správců.
- Pokud to tvůj tarif Supabase umožňuje, zapni ochranu proti uniklým heslům (kontrola proti databázi HaveIBeenPwned).
- V e-mailových šablonách Supabase nastav češtinu a vlastní odesílací SMTP (viz dokument o nasazení).

---

## 4. Oddělení dat – pravidla v databázi (RLS)

Každá tabulka má zapnuté Row Level Security. Pravidla platí pro každý dotaz bez ohledu na to, odkud přijde.

| Tabulka | Čtení | Zápis | Poznámka |
|---|---|---|---|
| `profiles` | jen vlastní řádek | jen `display_name`, `prefs` vlastního řádku | role a blokaci mění jen server |
| `maps` | jen `owner_id = auth.uid()` a aktivní účet | totéž; vlastníka nelze změnit na jiného | velikost mapy max. ~3 MB |
| `ai_keys` | **nikdo z klientů** | **nikdo z klientů** | přístup jen serverové funkce se service role |
| `ai_usage` | jen vlastní záznamy | **nikdo z klientů** | zapisuje jen server |
| `storage.objects` (bucket `attachments`) | jen soubory ve složce `<moje ID>/…` | totéž | bucket je soukromý, limit 50 MB na soubor |

Klient smí z nastavení AI zjistit jen metadata (poskytovatel, model, poslední 4 znaky klíče) přes funkci `get_my_ai_settings()`. Ta běží s právy definujícího účtu, ale vrací výhradně řádky přihlášeného uživatele a nikdy šifru.

Nepřihlášený návštěvník (role `anon`) nemá přístup k žádné tabulce ani funkci aplikace.

---

## 5. API klíče k AI (trezor)

### 5.1 Uložení

1. Uživatel vloží klíč do **Nastavení AI**. Klíč jde jednou přes HTTPS do funkce `save-ai-key`.
2. Funkce ověří přihlášení, poskytovatele, model (povolené znaky, max. 100), formát klíče (10–500 znaků, bez mezer) a u vlastní adresy její bezpečnost.
3. Klíč zašifruje **AES-256-GCM** s náhodným 96bitovým IV. Jako „associated data“ použije ID uživatele.
4. Do tabulky `ai_keys` uloží jen šifru, IV, poskytovatele, model a poslední 4 znaky (pro rozpoznání v rozhraní).
5. Prohlížeč dostane zpět jen `ok` a poslední 4 znaky. Pole s klíčem se vymaže.

Šifrovací klíč se ve výchozím nastavení vygeneruje přímo v databázi do **Supabase Vault** (32 náhodných bajtů, uložené šifrovaně klíčem spravovaným Supabase mimo databázi) a číst ho smí jen serverová funkce přes funkci `get_server_config()` povolenou výhradně roli `service_role`. Nikdo z lidí ho nikdy neviděl. Alternativně lze použít proměnnou prostředí: tajný šifrovací klíč `KEY_ENCRYPTION_SECRET` (32 náhodných bajtů v base64, nebo náhodné heslo o délce aspoň 32 znaků, ze kterého se klíč odvodí přes SHA-256) je jen v proměnných prostředí serverových funkcí. Není v databázi, v kódu ani ve frontendu.

### 5.2 Použití

Funkce `ai-complete` a `transcribe` klíč dešifrují v paměti jen na dobu jednoho požadavku k poskytovateli. Klíč posílají v hlavičce (u Gemini v `x-goog-api-key`, ne v URL, aby se nedostal do logů). Klientovi vracejí jen text odpovědi a počty tokenů.

### 5.3 Co klíč nikdy neudělá

- Neobjeví se v odpovědi žádného API.
- Není v záloze účtu (ZIP obsahuje jen poskytovatele a model).
- Neloguje se. Funkce nelogují ani obsah dotazů a odpovědí.

### 5.4 Hranice – kdo by klíč teoreticky mohl získat

Kdo má zároveň přístup k databázi **i** k tajnému klíči serverových funkcí (tj. vlastník projektu Supabase), mohl by klíče dešifrovat. To je vlastnost každé aplikace, která volá AI jménem uživatele ze serveru. Proto uživatelům doporučujeme:

- vytvořit **samostatný klíč jen pro tuto aplikaci**,
- nastavit u poskytovatele **měsíční limit útraty**,
- při jakémkoli podezření klíč u poskytovatele zrušit a vytvořit nový.

---

## 6. Přílohy a nahrávky

- Bucket `attachments` je soukromý. Cesta má tvar `<id uživatele>/<id mapy>/<náhodný prefix>-<název souboru>`.
- Nahrávat, číst a mazat lze jen vlastní složku (RLS na `storage.objects`).
- Zobrazení a stažení přes podepsaný odkaz s platností 1 hodina. Odkaz se generuje až při otevření karty.
- Funkce přepisu stahuje soubor serverově a kontroluje, že cesta patří volajícímu a neobsahuje `..`. Přijme jen audio nebo video a ověří velikostní limit poskytovatele **dřív**, než cokoli odešle.
- Pokud uživatel nahrávku nechce uložit jako přílohu, smaže se hned po zpracování.
- Při smazání mapy se smažou i soubory ve složce této mapy.

---

## 7. Serverové funkce (Edge Functions)

Všechny čtyři operace (`save-ai-key`, `ai-complete`, `transcribe`, `admin-users`, cesty funkce `api`):

- vyžadují platný JWT (ověřuje brána Supabase i samotná funkce),
- ověří, že profil existuje a není zablokovaný,
- přijímají jen `POST` s JSON a omezenou velikostí těla,
- odpovídají s CORS hlavičkami jen pro domény v `APP_ORIGIN`, s `Cache-Control: no-store` a `X-Content-Type-Options: nosniff`,
- při neočekávané chybě vrátí obecnou hlášku bez detailů (nic neprozradí o vnitřku),
- mají časový limit na volání poskytovatele (2 min, přepis 5 min).

Limity: 30 AI požadavků / 10 minut / uživatel (počítá se z tabulky `ai_usage`), dotaz max. 30 000 znaků, výstup max. 8 000 tokenů, přepis max. 25 MB (OpenAI) / 18 MB (Gemini).

---

## 8. Frontend a prohlížeč

- Žádná data z map, importů ani z AI se nevkládají jako HTML: všude `textContent` nebo escapování.
- Odkazy z příloh se otevírají jen pro `https://` adresy s `rel="noopener noreferrer"`.
- **Content-Security-Policy** (soubor `web/_headers` nebo `web/.htaccess`, generuje `tools/csp.mjs`):
  - skripty jen s ověřeným hashem a z `cdn.jsdelivr.net` (Supabase JS, pevná verze 2.120.0) a `cdnjs.cloudflare.com` (JSZip 3.10.1),
  - síťová spojení jen na vlastní projekt Supabase,
  - zákaz vložení do rámců, `object`, změny `base`.
- Další hlavičky: HSTS, `Referrer-Policy: no-referrer`, `Permissions-Policy` (bez kamery, mikrofonu, polohy), `X-Content-Type-Options`.
- Anon klíč Supabase v `config.js` je veřejný z principu. Bezpečnost nestojí na jeho utajení, ale na RLS. **Service role klíč do frontendu nikdy nepatří.**

---

## 9. Ochrana osobních údajů (GDPR) – podklady pro správce

Toto je technický podklad, ne právní rada. Pro ostrý provoz s cizími uživateli si podmínky ověř s odborníkem.

| Údaj | Kde je | Účel |
|---|---|---|
| E-mail, hash hesla, časy přihlášení | Supabase Auth | přihlášení |
| Obsah map, přílohy | Supabase DB a Storage | hlavní funkce |
| Šifrované API klíče | Supabase DB | volání AI jménem uživatele |
| Záznamy spotřeby AI (bez obsahu) | Supabase DB | limity a přehled nákladů |

- **Zpracovatelé:** Supabase (hosting DB, úložiště, funkce; zvol region EU, např. Frankfurt), poskytovatel e-mailů (SMTP), hosting frontendu. Obsah, který uživatel pošle AI, zpracovává **jeho vlastní** poskytovatel AI podle svých podmínek (uživatel s ním má smlouvu přes svůj API klíč).
- **Právo na přístup a přenositelnost:** každý uživatel si stáhne kompletní zálohu účtu (ZIP).
- **Právo na výmaz:** smazání účtu v Supabase kaskádově odstraní profil, mapy, klíče a záznamy spotřeby. Soubory smaž ve Storage.
- **Minimalizace:** aplikace nesbírá analytiku, nepoužívá sledovací cookies ani skripty třetích stran.

---

## 10. Ověření – automatické testy

| Sada | Co ověřuje | Výsledek |
|---|---|---|
| `test/rls.test.mjs` | Pravidla RLS na skutečném Postgresu (PGlite): izolace map, souborů, klíčů, profilů, zákaz povýšení role, blokace, anonymní přístup | 26/26 |
| `test/functions.test.ts` | Serverové funkce s falešným poskytovatelem: šifrování, vazba šifry na uživatele, nezveřejnění klíče v chybách, SSRF, limity, přístup k cizím souborům, práva správce | 27/27 |
| `test/e2e_prod.py` | Aplikace v prohlížeči: přihlášení, pozvánka, ukládání, přílohy, nastavení klíčů, správa uživatelů, nahrávky s odhadem, záloha, importy | 66/66 |

Spuštění popisuje `docs/04-architektura.md`.

---

## 11. Provozní postupy při incidentu

| Situace | Postup |
|---|---|
| Uživatel ztratil zařízení nebo má podezření na únik hesla | Správce ho zablokuje. Uživatel si po odblokování změní heslo přes „Zapomenuté heslo“. Případně v Supabase zneplatni jeho relace (Authentication → Users → Sign out user). |
| Podezření na únik API klíče | Uživatel klíč zruší u poskytovatele, vytvoří nový a uloží ho v aplikaci. |
| Únik `KEY_ENCRYPTION_SECRET` | Vygeneruj nový (`openssl rand -base64 32`), nastav ho přes `supabase secrets set` a všem uživatelům vzkaž, ať klíče uloží znovu. Staré šifry pak nepůjdou dešifrovat, což je žádoucí. Zároveň doporuč zrušení starých klíčů u poskytovatelů. |
| Únik service role klíče | V Supabase ho okamžitě vyměň (Project Settings → API). Funkce si nový klíč načtou automaticky. |
| Podezřelá aktivita | Zkontroluj tabulku `ai_usage` (počty požadavků) a logy autentizace v Supabase. |

---

## 12. Kontrolní seznam před spuštěním

- [ ] Registrace v Supabase Auth je vypnutá.
- [ ] `KEY_ENCRYPTION_SECRET` je nastavený (32 bajtů v base64, nebo náhodné heslo aspoň 32 znaků) a nikde jinde uložený jen v trezoru hesel správce.
- [ ] `APP_ORIGIN` a `APP_URL` odpovídají skutečné adrese aplikace (https).
- [ ] V Supabase Auth je nastavená Site URL a povolené přesměrování na adresu aplikace.
- [ ] Vlastní SMTP pro e-maily (pozvánky, obnova hesla).
- [ ] Na hostingu jsou aktivní hlavičky z `web/_headers` nebo `web/.htaccess` (vygenerované s adresou tvého projektu).
- [ ] Projekt Supabase je v regionu EU.
- [ ] Účet správce má silné heslo (ideálně správce hesel).
- [ ] Uživatelům předáno doporučení: samostatný API klíč a limit útraty.
