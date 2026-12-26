# Historie verzí

## v1.19.0 – 27. 12. 2026
- **Oprava: změna se při výpadku připojení neztratí.** Když se uložení nepodařilo a hned potom se otevřela jiná mapa, poslední změna zmizela. Teď ji aplikace zkouší uložit dál i po přepnutí mapy a prohlížeč varuje před zavřením okna.
- **Filtr s více podmínkami:** ve Vzhled → Filtr vybereš víc priorit, stavů, ikon i štítků najednou. Ve stejné skupině platí „nebo“, mezi skupinami „a zároveň“. Každou podmínku zrušíš zvlášť křížkem a počty na nástěnkách odpovídají filtru.
- **Posun tématu výš a níž:** tlačítka Domů → Výš / Níž nebo `Alt+↑` / `Alt+↓`, i pro víc vybraných témat.
- **Velké první písmeno** u nově napsaných a upravených názvů témat. Odkazy, e-maily a domény zůstanou beze změny.
- **Oprava: sdílení mapy** – v seznamu lidí s přístupem měl e-mail málo místa a výběr oprávnění byl zbytečně široký.
- **Oprava: zobrazení si pamatuje každá mapa zvlášť** – přepnutí na Osnovu nebo Kalendář v jedné mapě už nepřepne ostatní otevřené mapy; po znovuotevření mapa naběhne v posledním zobrazení.
- **Oprava: značky u rozbalené karty** – priorita, průběh a ikony jsou u názvu tématu, ne uprostřed karty.
- Oprava: mapa s odkazem na neexistující podtéma se otevře (strom se při otevření opraví) místo chyby.
- **Web a zásady:** na stránce O aplikaci je informace, že cenové plány pro předplatné připravujeme (teď je MindBranch zdarma), a v patičce kontakt a údaje provozovatelky. V Zásadách ochrany osobních údajů je nový kontaktní e-mail.

## v1.18.2 – 21. 12. 2026
- **Oprava: Chrome už nenabízí uložit heslo při práci s mapou.** Prohlížeč do skrytého pole pro API klíč sám doplňoval uložené heslo k účtu a po otevření mapy nabízel jeho uložení s názvem větve jako jménem. Podnět Romana.
- Oprava: AI asistent při vracení změny hlásil konflikt, i když mapu nikdo neměnil (porovnání záviselo na pořadí údajů, které databáze přeuspořádá).
- Testy: nová sada `npm run test:hesla` (7 scénářů ve skutečném Chromu), E2E 404/404.

## v1.18.1 – 21. 12. 2026
- **AI asistent i u účtu s dvoufázovým ověřením:** v Můj účet → Připojené aplikace zapneš u asistenta **Povolit i s dvoufázovým ověřením**. Asistent se přihlašuje bez kódu z ověřovací aplikace, proto mu databáze bez povolení mapy nevydá. Zapnout to jde jen po přihlášení s kódem.
- Asistent při chybějícím povolení řekne, co udělat (dřív u termínů a hledání vrátil prázdný výsledek).
- DB: migrace `20261221010000_mcp_trusted_clients.sql` – `mcp_trusted_clients`, `mfa_ok()` uzná token povoleného OAuth klienta, RPC jen pro relaci aplikace s aal2.
- Testy: RLS +1 (povolený / nepovolený / cizí klient, token se nesmí povolit sám), MCP 2FA hlášky, E2E +3.

## v1.18.0 – 21. 12. 2026
- **Kalendář na úvodní stránce:** tlačítko **Kalendář** otevře okno s termíny ze všech tvých map po dnech (na telefonu jako seznam). Volitelně i ze sdílených map a i hotové úkoly. Klik na termín otevře mapu a vybere téma.
- **Připojení AI asistenta (MCP):** Claude a další AI asistenti, kteří umí MCP, se můžou připojit k tvému účtu a mapy číst i upravovat – přidávat a upravovat témata, termíny a štítky, přesouvat a mazat větve, zakládat mapy. Každá jejich změna se hned ukáže v otevřené mapě a jde vrátit. Přístup povolíš na stránce se souhlasem a odebereš v Můj účet → Připojené aplikace. Zamčené mapy agent nečte ani nemění.
- **Dvě záložky se stejnou mapou si už nepřepisují změny:** každá mapa (kromě zamčených) se teď ukládá po tématech a změny z jiné záložky se v ní hned objeví.
- **Kalendář jen z vlastních map:** v Můj účet → Termíny v kalendáři zrušíš zaškrtnutí *Zahrnout i mapy, které mi někdo sdílí* a kalendář bude ukazovat jen termíny z tvých map. Odkaz zůstává stejný, není potřeba ho přidávat znovu.
- DB: sloupec `calendar_feeds.include_shared` (výchozí true), `calendar_items` ho respektuje, RPC `my_calendar_include_shared` a `set_calendar_include_shared`. Funkce `calendar` beze změny.
- Server: funkce `mcp` (Streamable HTTP, OAuth 2.1 přes Supabase Auth, pod tokenem uživatele, bez service role). Návod a postup nasazení v `MCP.md`.
- DB: migrace `20261221000000_mcp.sql` – `mcp_audit` (audit změn agenta, 90 dní), `mcp_apply_patch`, `mcp_mark_undone`, `my_deadlines`, `private.mb_date`.
- Testy: `test/mcp.test.ts` (19), RLS +6, E2E +20.

## v1.17.0 – 20. 12. 2026
- **Termíny v kalendáři:** v Můj účet si vytvoříš tajný odkaz a přidáš ho do kalendáře v telefonu nebo počítači (Apple Kalendář, Google Kalendář, Outlook a další). Uvidíš v něm termíny ze svých map, vlastních i sdílených, a změny se do kalendáře propisují samy. Hotové úkoly se nezobrazují. Odkaz jde kdykoli vyměnit nebo zrušit.
- Server: funkce `calendar` (feed `.ics` a správa odkazu), tabulka `calendar_feeds` s jen otiskem tokenu, `calendar_items` jen pro service role.

## v1.16.3 – 20. 12. 2026
- **AI jen tam, kde ji máš:** spodní pole pro pokyny AI se zobrazí jen účtům s uloženým AI klíčem. Bez klíče je místo něj vlevo dole malá ikonka ✦ **Nastavit AI**, která otevře nastavení; po uložení klíče zmizí a objeví se pole pro pokyny.
- Prohlídka aplikace a nápověda popisují, kde AI nastavit.

## v1.16.2 – 14. 12. 2026
- **Oprava: mapy „mizely“ z úvodní stránky.** Chrome do pole hledání sám doplňoval uložený e-mail, takže hledání nic nenašlo. Hledání má teď automatické doplňování vypnuté a klik na **Moje mapy** nebo **Všechny mapy** hledání vždy vymaže. Podnět Romana.
- **Oprava: Chrome nabízel uložit heslo s názvem větve jako jménem.** Heslo k mapě a API klíče jsou teď maskovaná pole, která prohlížeč nepovažuje za přihlášení – nenabízí jejich uložení ani do nich nedoplňuje heslo k účtu.

## v1.16.1 – 14. 12. 2026
- **Filtr v mapě i podle priority, stavu a důležitosti:** Vzhled → Filtr nabízí Prioritu 1–3, stav úkolu (Bez stavu, K udělání, Rozpracováno, Hotovo), důležitost a ikony a štítky, vše s počty. Odpovídající témata se v mapě zvýrazní, ostatní ztlumí.

## v1.16.0 – 14. 12. 2026
- **Pás karet podle Wordu a Excelu:** karty **Soubor** (Sdílet, Export, Zámek, E-mail do mapy), **Domů** (Schránka, Písmo, Témata, Výběr), **Vložení** (Karta; Termín, Příloha, Odkaz, Štítek rovnou do karty tématu; Do nové mapy), **Značky**, **Vzhled** (zobrazení, rozvržení Mindmapa / Vpravo / Organigram, barva větve, filtr, úrovně, pohled) a **AI**. Podnět Romana.
- **Zvýraznit** a **Barva větve** jsou dělená tlačítka: klik použije poslední barvu, šipka otevře paletu.
- **Telefon a úzké okno:** popisky skupin, přichycení ke skupinám, vybledlý okraj, když pás karet pokračuje, a paměť polohy pro každou kartu. V úzkém okně na počítači jsou Úrovně mapy a Pohled malá tlačítka.
- **Oprava:** Chrome po přihlášení heslem nabízel uložit heslo při každém otevření mapy. Pole s heslem se teď po přihlášení, nastavení hesla, zamčení i odemčení mapy vyprázdní.

## v1.15.0 – 14. 12. 2026
- **Záložky otevřených map:** když pracuješ s víc mapami, pod pásem karet se objeví záložky – klikem mezi mapami přepínáš, ✕ záložku zavře. Na telefonu je místo pruhu tlačítko s počtem map vedle názvu mapy.
- **Každá mapa má vlastní adresu** (`?mapa=…`): dáš si ji do oblíbených prohlížeče a `Ctrl` + klik na dlaždici otevře mapu v nové záložce prohlížeče. Když máš stejnou mapu otevřenou ve dvou záložkách, aplikace upozorní, ať ji upravuješ jen v jedné.
- **Přesun víc témat najednou:** vyber víc témat (`Ctrl` + klik, na telefonu Domů → Vybrat více) a přetáhni kterékoli z nich na cílové téma – přesunou se všechna. Podtéma vybrané větve jde s ní, na vlastní podtéma pustit nejde, jedno `Ctrl+Z` vrátí celý přesun.
- **Písmo tématu:** Návrh → Písmo – tučné (`Ctrl+B`), kurzíva (`Ctrl+I`), podtržení (`Ctrl+U`) a zvýraznění v pěti barvách (žlutá, zelená, modrá, růžová, oranžová). Formát platí pro celé téma, jde nastavit i víc vybraným tématům najednou a přenese se při kopírování a do nové mapy z větve.
- Funkce: nápověda asistenta (`api`) zná novinky v1.14 a v1.15.
- **Mapa se posouvá při tažení:** když táhneš téma k okraji obrazovky, mapa se sama posouvá daným směrem. Pustit tak jde i na téma, které na začátku nebylo vidět – hodí se hlavně na telefonu.

## v1.14.0 – 11. 12. 2026
- **E-mail do mapy:** každá mapa může mít vlastní e-mailovou adresu (Domů → E-mail do mapy). Přeposlaný e-mail se objeví jako karta ve větvi *Příchozí e-maily* – předmět jako název, text e-mailu jako doplňující text. Kartu založí jen e-mail z adresy účtu vlastníka nebo editora mapy; adresu jde vyměnit i vypnout. Na úvodní stránce je u dlaždice počet nových e-mailů.
- **Další e-maily účtu:** v Můj účet si přidáš až 5 dalších adres (třeba pracovní). Po potvrzení odkazem z nich můžeš posílat e-maily do map. Přihlášení zůstává jen přes hlavní e-mail.
- Server: e-mail do mapy – funkce `inbound` (webhook Resend Inbound, ověření podpisu, adresa `<mapa>.<účet>.<token>@in.mindbranch.cz`), migrace `20261209100000_map_inbox` (`map_inbox`, `map_inbox_items`, `map_inbox_token`, `take_inbox_items`, `inbox_counts`, `inbox_accept`). Zásady ochrany soukromí doplněné o příjem e-mailů (Resend, 30 dní).
- DB: migrace `20261211100000_inbox_cleanup_revoke` – funkci triggeru `inbox_cleanup()` nejde volat přes API (doporučení bezpečnostní kontroly Supabase).
- Server: další e-maily – funkce `public` (`add-email`, `verify-email`), migrace `20261209110000_account_emails` (`account_emails`, `my_account_emails`, `remove_account_email`, `verify_account_email`, `inbox_accept` bere i ověřené adresy).
- **Nová mapa z větve:** Domů → *Do nové mapy*. Vybrané téma se stane hlavním tématem nové mapy i s podvětví, kartou, termíny a přílohami. *Přesunout* – v původní mapě po větvi zůstane téma-odkaz, kterým novou mapu otevřeš. *Zkopírovat* – původní větev zůstane (hlavní téma jde jen zkopírovat); v okně zadáš název nové mapy a zaškrtneš, co přenést (text karet, přílohy a odkazy, termíny, priorita a průběh, ikony a štítky). Tlačítko *Jen struktura (šablona)* přenese jen témata – hodí se pro použití mapy jako šablony. Nová mapa má u hlavního tématu zpětný odkaz na původní mapu. Jen pro vlastníka mapy, ne u zamčené mapy.
- **Kopírovat, vyjmout, vložit:** `Ctrl+C` / `Ctrl+X` / `Ctrl+V` (a tlačítka Domů → Kopírovat / Vyjmout / Vložit, i na telefonu). Víc vybraných témat (`Ctrl` + klik) se vloží každé jako samostatné podtéma cílového tématu – i s podvětvemi, kartou, termíny a přílohami. Dřív se zkopíroval jen text a vložil se jako jedno dlouhé téma. Vložit jde i do jiné mapy (přílohy se zkopírují), text z Wordu nebo e-mailu se vloží jako podtémata podle odsazení a zkopírovaná témata vložíš do Wordu jako odsazený seznam.
- **Duplikace víc témat najednou:** `Ctrl+D` a Domů → Duplikovat fungují i pro víc vybraných témat.
- **Mapa si pamatuje pohled:** každá mapa se otevře přiblížená a posunutá tak, jak jsi ji naposledy nechala (zvlášť v každém zařízení). Když by pohled mířil do prázdna, ukáže se celá mapa.
- **Výchozí pohled mapy:** přibliž a posuň mapu, jak ji mají lidé vidět, a ulož *Zobrazení → Nastavit výchozí*. Mapa se tak otevře každému, se kterým ji sdílíš, i ve veřejném odkazu – na telefonu i na velkém monitoru stejný výřez. Ty sama ve svém zařízení otevíráš mapu tam, kde jsi skončila; k výchozímu pohledu se vrátíš tlačítkem *Výchozí pohled*. Nastavit a zrušit ho může jen vlastník mapy.
- **Oprava importu .mmp:** centrální téma mapy se načítá správně (MindManager 2002 ho ukládá jinak než ostatní témata). Dřív se jako kořen vzalo první hlavní téma a ostatní hlavní větve skončily o úroveň níž jako jeho podtémata – např. větev *Knihy* s podvětvemi a vedle nich ostatní větve. Ověřeno na dvou skutečných souborech z MindManageru 4.6.

## v1.13.2 – 8. 12. 2026
- **Odkazy přímo v textu karty:** doplňující text se v kartě zobrazuje s klikacími odkazy na místě, kde jsou napsané (místo seznamu pod textem). Upravuje se po kliknutí do textu mimo odkaz nebo na tužku ✎. Klikací jsou odkazy i v rozbalené kartě v mapě, včetně dlouhých adres zalomených do více řádků.
- **AI a odkazy:** AI umí přidat na jednu kartu víc odkazů najednou, vidí odkazy, které už karta má, a text karty doplňuje místo přepisování (dřív viděla jen jeho začátek a mohla zbytek smazat).

## v1.13.1 – 8. 12. 2026
- **Oprava importu na telefonu:** tlačítko *Vybrat soubor* v okně Import na mobilu neotevřelo výběr souboru nebo soubory map (.mmap, .mmp, .mm, .xmind) zašedilo. Na telefonu se teď výběr nefiltruje podle přípon, nepodporovaný soubor skončí srozumitelnou hláškou.

## v1.13.0 – 8. 12. 2026
- **Import starých map MindManageru 2002–X5 (.mmp):** názvy témat (české kódování windows-1250), struktura větví, plovoucí hlavní témata, poznámky (i komprimované) a odkazy. Ověřeno na skutečném souboru z MindManageru 4.6 (72 témat). Nečitelný soubor skončí srozumitelnou chybou.
- **Složky map:** třídění map na úvodní stránce (Všechny mapy / složky / Bez složky), přesun přes ⋯, přejmenování a smazání složky (mapy zůstanou). Uloženo v nastavení účtu, bez změny databáze; jde to i u sdílených map.
- **Duplikace:** celé mapy (vlastní kopie i s přílohami, i ze sdílené mapy) a tématu – s podřízenou větví, nebo bez ní (Domů → Duplikovat, Ctrl+D / Ctrl+Shift+D).
- **Export do Excelu a PDF:** .xlsx s tabulkou všech témat (filtr, data jako data) a PDF s mapou a volitelně osnovou. Nové tlačítko Domů → Export i v otevřené mapě.
- **Novinky po vydání:** po každé nové verzi se jednou ukáže banner s přehledem změn (Zobrazit podrobnosti / Přeskočit / ✕). Všechny verze kdykoli v menu účtu → *O aplikaci a novinky* nebo v Nápovědě.
- **Klikací odkazy:** `http://`, `https://` i `www.` v názvu nebo textu tématu se rozpoznají samy – ikonka ↗ v mapě a v seznamových pohledech, seznam odkazů v kartě, víc odkazů = nabídka. Holá doména (`firma.cz`) záměrně ne, aby nevznikaly odkazy omylem. Rozkliknout jdou i odkazy z příloh v rozbalené kartě a odkaz přidaný ručně může být i `http`.

## v1.12.0 – 7. 12. 2026
- **Nové ikony:** Zavolat (telefon), Čeká se (hodiny), Napsat (obálka), Důležité (!), Otázka (?). V kartě tématu, v pásu Značky, v mapě i v seznamových pohledech, filtr podle ikony (Zobrazení → Štítek), export do Markdownu, AI je umí nastavovat. Import z MindManageru (.mmap) a FreeMindu převezme odpovídající ikony.
- **Oprava:** po vytvoření nové větve (Tab / Enter) se editační pole zobrazilo nad nadřízenou větví, protože se umisťovalo podle začátku animace. Teď je přímo na nové větvi.

## Provoz – 6. 12. 2026
- **Noční šifrovaná záloha databáze** (GitHub Actions *Záloha databáze*, artefakty 90 dní) a návod na obnovu.
- **Keep-alive** pro Supabase Free a úspora kreditů Netlify (produkční deploy jen při změně webu).

## v1.11.0 – 6. 12. 2026
- **Asistent nápovědy:** kulatá ikona vpravo dole (a odkaz v Nápovědě) otevře okno asistenta, které odpovídá na dotazy k ovládání aplikace podle uživatelské příručky (česky, stručně, s návrhy otázek a navazující konverzací). Nevidí mapy ani účet, odmítá úkoly mimo aplikaci. Funguje bez vlastního klíče (platí provozovatelka), limit 20 dotazů za 24 h na uživatele a 400 celkem.
- Server: nová operace `api/help-chat` (Claude Haiku, příručka v cachovaném promptu), tajná proměnná `HELP_AI_KEY`. DB: migrace `20261206100000_help_chat` (`help_usage`, `help_questions` – dotazy bez vazby na účet, mazání po 90 dnech). Generátor příručky pro asistenta `tools/helpdoc.mjs`.
- Zásady ochrany soukromí: doplněn asistent a zpracovatel Anthropic.

## v1.10.0 – 5. 12. 2026
- **Zamčené mapy (heslo):** citlivou mapu jde zašifrovat heslem přímo v prohlížeči (AES-256-GCM, klíč z hesla PBKDF2 600 000×). Obsah ani přílohy pak bez hesla nepřečte nikdo – ani správkyně, ani provozovatel serveru. **Zapomenuté heslo nejde obnovit.** Zamčenou mapu nejde sdílet, mít veřejný odkaz ani použít AI; zámek jde kdykoli vypnout (Domů → Zámek) a pak vše zase funguje. Název a popis mapy zůstávají viditelné.
- **Dvoufázové ověření (2FA):** Můj účet → zapnout, naskenovat QR kód v ověřovací aplikaci, potvrdit kódem. Při přihlášení se pak vyžaduje kód. Vynucuje ho i databáze a serverové funkce. Správce může 2FA zrušit uživateli, který ztratil telefon.
- **Prohlídka aplikace:** průvodce ve 14 krocích na ukázkové mapě (karta, značky, Gantt, časová osa, kalendář, nástěnky, AI, sdílení, účet…). Dá se přeskočit a spustit znovu z Nápovědy.
- **Světlý / tmavý vzhled** nebo podle systému – v menu účtu, v Můj účet i na webu.
- **Klikací karty Začínáme** na úvodní stránce (prohlídka, ukázka, AI, nová mapa, účet).
- **Nová úvodní stránka webu:** modernější design, animovaná ukázka mapy a Ganttu, hover a scroll animace, sekce Bezpečnost a soukromí.
- **Upřímné texty o soukromí:** nápověda, zásady i web nově uvádějí, že správkyně má k nezamčeným datům technický přístup, a doporučují zámek a 2FA.
- DB: migrace `20261205100000_mfa_locked_maps` (`mfa_ok()`, 2FA v RLS, pojistky zamčených map). Funkce: kontrola `aal2`, akce `mfa-reset`.

## v1.9.0 – 5. 12. 2026
- **Ukázková mapa pro každý účet ze serveru:** nový účet ji dostane hned při vzniku (i když se ještě nepřihlásil), existující účty bez ní ji dostaly jednorázově. Dřív ji vytvářel jen prohlížeč při prvním přihlášení.
- **Rozšířená ukázka (53 témat)** se vším, co potřebují zobrazení: větev *5 · Ukázkový projekt: stěhování* s fázemi, úkoly se začátkem a koncem, milníky a průběhem (Gantt, Časová osa), úkoly s časem a délkou (Kalendář), všechny priority a stavy (nástěnky, Matice), štítky, zodpovědní, příloha, rozbalená karta. Termíny se počítají od dne vytvoření.
- **Časová osa** ukazuje v každé větvi jen nejvyšší témata s termínem (fáze a milníky); podúkoly zůstávají v Ganttu.
- DB: migrace `20261205090000_sample_map` (funkce `create_sample_map`, trigger `profiles_sample_map`), šablona v `SAMPLE_TREE` + generátor `tools/sample-sql.mjs`.

## v1.8.2 – 3. 12. 2026
- **Oprava:** ve veřejném náhledu a u map sdílených jen pro čtení šly rozbalit sbalené větve (a přepínat Úroveň 1 / 2 / Vše). Změna je jen místní pro prohlížejícího, nic se neukládá a vlastníkovi se mapa nemění.

## v1.8.1 – 3. 12. 2026
- **Gantt diagram** (Zobrazení → Gantt): úkoly jako pruhy od začátku do konce, milníky ◆, souhrnné čáry nadřazených větví, průběh jako výplň, čára dneška, měřítko Den / Týden / Měsíc, volba „I témata bez termínu“. Přetažením pruhu se posune začátek i konec, tažením za okraj jen jeden z nich (na dotyku za okraje).
- **Časová osa** (Zobrazení → Časová osa): řádek pro každou hlavní větev, úkoly a milníky seřazené podle data.
- **Začátek úkolu:** v kartě nová pole *Začátek* a *Konec / termín* (obojí nepovinné). Začátek se přenáší do exportu (Markdown „od“), do kalendáře jako vícedenní událost, z MindManageru (`StartDate`) a AI ho umí nastavit.
- **Import vložením textu přímo z úvodní stránky:** Import otevře okno *Vložit text* s ukázkou struktury (a tlačítkem „Vložit ukázku do pole“) i výběrem souboru. Dřív bylo vkládání schované v exportu otevřené mapy.
- Osnova nemusí mít odrážky – stačí řádky odsazené mezerami nebo tabulátorem; rozpoznají se i odrážky `–`, `◦`, `▪` a zaškrtávací `[ ]` z Notionu.
- **Oprava:** štítky se při uložení a kroku zpět (Ctrl+Z) převáděly na objekty po písmenech. Ukládají se správně jako text; případná poškozená data se při otevření mapy samy opraví (v produkci žádná nebyla).
- Nápověda v aplikaci doplněná o štítky, značky v kartě, výběr více, sdílení, veřejný odkaz, účet a Gantt; opravené zastaralé informace (viditelnost příloh, upozornění v .ics, obnova ze zálohy).
- Ukázková mapa nového účtu obsahuje štítek a tip na sdílení.
- **Dokumentace:** nová [vývojová dokumentace](docs/04-vyvojova-dokumentace.md) (architektura, frontend, databáze, serverové funkce, testy, nasazení, provoz), aktualizované příručky správy a zabezpečení.
- Bez změn databáze a serverových funkcí.

## v1.8.0 – 3. 12. 2026
- **Veřejný odkaz na náhled mapy** (Sdílet → Veřejný odkaz): kdokoli s odkazem uvidí aktuální mapu bez účtu – přibližování, rozbalení karet, zobrazení, filtr štítků – ale nic nezmění. Soubory z příloh v náhledu nejsou. Odkaz jde kdykoli zrušit nebo vyměnit. Databáze: `map_links`, `create_map_link`, `get_map_link`, `delete_map_link`, `public_map`.
- **Živé sdílení map** s uživateli MindBranch: tlačítko Sdílet v horní liště nebo v menu ⋯ u dlaždice, oprávnění *Může upravovat* / *Jen čtení*. Změny se ostatním objeví do vteřiny, nahoře jsou avatary lidí online a čárkovaně téma, na kterém kdo pracuje. Ukládá se po jednotlivých tématech, takže si spolupracovníci nepřepíšou práci. Příjemce může mapu opustit; sdílené mapy nejsou v záloze příjemce.
- Databáze: `map_shares`, funkce `map_role`, `apply_map_patch`, `share_map`, `unshare_map`, `list_map_shares`, `my_map_access`; přístup k přílohám sdílené mapy; soukromé Realtime kanály `map:<id>` chráněné pravidly.
- **Značky přímo v kartě tématu:** priorita 1–3, průběh 0/50/100 % a Bez značek.
- **Výběr více témat:** Ctrl/⌘ + klik (na mobilu Domů → Vybrat více). Karta pak hromadně nastaví značky a přidá/odebere štítky u všech vybraných; stejně fungují i tlačítka v záložce Značky. Esc výběr zruší.
- **Filtr podle štítku:** klik na štítek v kartě nebo Zobrazení → Štítek. Témata se štítkem se zvýrazní, ostatní ztlumí (sbalené větve se rozbalí), v kalendáři a nástěnkách se ostatní skryjí. Filtr zrušíš × v horní liště.
- **Štítky v kartě tématu:** přidání Enterem nebo čárkou, našeptávání štítků z mapy, odebrání ×/Backspace, barvy podle názvu. V mapě se zobrazí jako `#štítek`, exportují se do Markdownu.
- Žádost o pozvánku pro e-mail, který už má účet: místo pozvánky přijde na tu adresu připomínka s odkazem na přihlášení a obnovu hesla (nejvýš 1× za 24 h). Formulář dál nic neprozradí.
- Skryté pole proti robotům už nevyplňují prohlížeče automaticky.
- Hledání e-mailů v databázi bere `%` a `_` doslova.
- Dokumentace zabezpečení doplněna o žádosti o pozvánku a odesílání e-mailů.

## v1.7.0 – 3. 12. 2026
- Na stránce O aplikaci formulář **Požádat o pozvánku** (jméno, e-mail, nepovinná zpráva). Ochrana: skryté pole proti robotům, max. 3 žádosti za hodinu z jedné IP, max. 100 čekajících.
- Správkyně dostane e-mail s odkazem na stránku `schvalit.html`, kde žádost jedním kliknutím schválí (odejde pozvánka) nebo zamítne. Odkaz platí 30 dní, v databázi je jen jeho otisk.
- Žádosti jsou i v aplikaci v **Uživatelé a pozvánky** se schválením/zamítnutím.
- Nová serverová funkce `public` (bez přihlášení; správcovskou část ověřuje sama) a tabulka `invite_requests` bez přístupu z prohlížeče. Vyřízené žádosti se mažou po 90 dnech.
- Zásady ochrany osobních údajů doplněny o žádosti o pozvánku a Resend.

## v1.6.0 – 3. 12. 2026
- Menu účtu → **Můj účet**: změna hesla a změna e-mailu (potvrzení na starou i novou adresu).
- Databáze: po změně e-mailu se aktualizuje i profil (trigger `on_auth_user_email_changed`).

## v1.5.1 – 3. 12. 2026
- Oprava: na úvodní stránce nebyly vidět hlášky (průběh a výsledek obnovy ze zálohy, chyby, „Mapa upravena“).
- Výběr souboru pro obnovu přijímá ZIP i podle typu souboru (Safari/Windows).

## v1.5.0 – 3. 12. 2026
- Nepřihlášený návštěvník uvidí na `mindbranch.cz` nejdřív stránku O aplikaci; přihlášený jde rovnou do aplikace. Odkazy z e-mailů a z Googlu fungují beze změny.
- Klik na téma v mapě rovnou otevře kartu vpravo (na počítači a tabletu; na telefonu dál přes Domů → Karta).
- `robots.txt`.

## v1.4.0 – 3. 12. 2026
- Veřejná stránka „O aplikaci“ (`o-aplikaci.html`) a Zásady ochrany osobních údajů (`soukromi.html`) – podklad pro vlastní doménu a ověření u Googlu.
- Odkazy na obě stránky z přihlášení a z Nápovědy.
- Oprava: styly průvodce „Jak začít“ už neovlivňují ukazatel kroků při zpracování nahrávky.

## v1.3.1 – 3. 12. 2026
- Favicon s logem aplikace (SVG + ICO), ikona pro plochu iPhonu a Androidu (`site.webmanifest`).

## v1.3.0 – 3. 12. 2026
- Nový uživatel dostane výukovou mapu „Začínáme s MindBranch“ (základy, karta s textem a přílohou, úkoly s termíny, zobrazení, AI).
- Průvodce „Jak začít“ na úvodní stránce: 4 kroky, automaticky odškrtává připojenou AI a vlastní mapu. Jde skrýt a znovu zapnout v Nápovědě.
- Odebrána volba „Připomenout“ u termínu – fungovala jen v .ics; upozornění si každý nastaví ve svém kalendáři.

## v1.2.1 – 3. 12. 2026
- Oprava: ochrana `invite_only` blokovala i samotné pozvánky (Supabase doplní `invited_at` až po vložení uživatele). Kontrola teď běží až na konci transakce.

## v1.2.0 – 3. 12. 2026
- Přihlášení přes Google („Pokračovat přes Google“). Tlačítko se zobrazí jen tehdy, když je Google zapnutý v Supabase.
- Přístup zůstává jen na pozvánku: Google se připojí k pozvanému účtu se stejným e-mailem, účet bez pozvánky dostane srozumitelnou hlášku.
- Návod na nastavení Google OAuth v příručce správce.

## v1.1.0 – 3. 12. 2026
- Nová úvodní stránka „Moje mapy“ (klik na logo, zobrazí se i po přihlášení): mapy jako dlaždice s ikonou, názvem, popisem a časem poslední úpravy.
- Ke každé mapě lze nastavit popis (max. 500 znaků) a ikonu z 18 možností; vyhledávání bez diakritiky a řazení.
- Záložka „Soubor“ zrušena – nová mapa, import, záloha a obnova jsou na úvodní stránce, export a smazání v menu ⋯ u dlaždice.
- Databáze: sloupce `maps.description` a `maps.icon` (migrace `20261203000000_map_description_icon.sql`).

## v1.0.3 – 2. 12. 2026
- Šifrovací klíč se generuje přímo v databázi do Supabase Vault a adresa webu je v privátní tabulce – žádné ruční zadávání tajemství.
- Databázový trigger `invite_only`: nový účet vznikne jen z pozvánky.

## v1.0.2 – 2. 12. 2026
- Serverové funkce sloučeny do jedné funkce `api` (cesty `/api/save-ai-key`, `/api/ai-complete`, `/api/transcribe`, `/api/admin-users`) – jednodušší nasazení.
- `KEY_ENCRYPTION_SECRET` může být i náhodné heslo (min. 32 znaků) – klíč se z něj odvodí přes SHA-256.
- Funkce `touch_updated_at` má pevný `search_path` (doporučení bezpečnostního poradce Supabase).

## v1.0.1 – 2. 12. 2026
- Nasazení na Netlify přímo z GitHubu: `netlify.toml` a generování `config.js` z proměnných prostředí (s pojistkou proti vložení tajného klíče).
- Návod k nasazení doplněn o variantu Netlify + vlastní doména.

## v1.0.0 – 2. 12. 2026
První produkční verze MindBranch.
- Editor map ve stylu MindManageru: automatické rozvržení, ribbon, priority, průběh, termíny, karty s textem a přílohami.
- Zobrazení: Mapa, Osnova, Kalendář, Priority, Stav úkolů, Matice priorit.
- Přihlášení na pozvánku, správa uživatelů, oddělení dat pravidly RLS.
- AI přes vlastní klíč (Claude, ChatGPT, Gemini, Mistral, OpenAI-kompatibilní), klíče šifrované na serveru.
- Mapa z audia/videa s odhadem nákladů a potvrzením.
- Import MindManager/XMind/FreeMind/OPML, export Markdown/JSON, Google/Outlook/.ics.
- Záloha a obnova celého účtu (ZIP).
- Testy: RLS 26/26, funkce 27/27, E2E 66/66.
