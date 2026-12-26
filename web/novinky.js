// Vygenerováno z CHANGELOG.md (node tools/novinky.mjs) – needitovat ručně.
window.MB_RELEASES = [
 {
  "v": "1.19.0",
  "date": "27. 12. 2026",
  "items": [
   {
    "t": "Oprava: změna se při výpadku připojení neztratí.",
    "h": "<b>Oprava: změna se při výpadku připojení neztratí.</b> Když se uložení nepodařilo a hned potom se otevřela jiná mapa, poslední změna zmizela. Teď ji aplikace zkouší uložit dál i po přepnutí mapy a prohlížeč varuje před zavřením okna."
   },
   {
    "t": "Filtr s více podmínkami",
    "h": "<b>Filtr s více podmínkami:</b> ve Vzhled → Filtr vybereš víc priorit, stavů, ikon i štítků najednou. Ve stejné skupině platí „nebo“, mezi skupinami „a zároveň“. Každou podmínku zrušíš zvlášť křížkem a počty na nástěnkách odpovídají filtru."
   },
   {
    "t": "Posun tématu výš a níž",
    "h": "<b>Posun tématu výš a níž:</b> tlačítka Domů → Výš / Níž nebo <code>Alt+↑</code> / <code>Alt+↓</code>, i pro víc vybraných témat."
   },
   {
    "t": "Velké první písmeno",
    "h": "<b>Velké první písmeno</b> u nově napsaných a upravených názvů témat. Odkazy, e-maily a domény zůstanou beze změny."
   },
   {
    "t": "Oprava: sdílení mapy",
    "h": "<b>Oprava: sdílení mapy</b> – v seznamu lidí s přístupem měl e-mail málo místa a výběr oprávnění byl zbytečně široký."
   },
   {
    "t": "Oprava: zobrazení si pamatuje každá mapa zvlášť",
    "h": "<b>Oprava: zobrazení si pamatuje každá mapa zvlášť</b> – přepnutí na Osnovu nebo Kalendář v jedné mapě už nepřepne ostatní otevřené mapy; po znovuotevření mapa naběhne v posledním zobrazení."
   },
   {
    "t": "Oprava: značky u rozbalené karty",
    "h": "<b>Oprava: značky u rozbalené karty</b> – priorita, průběh a ikony jsou u názvu tématu, ne uprostřed karty."
   },
   {
    "t": "",
    "h": "Oprava: mapa s odkazem na neexistující podtéma se otevře (strom se při otevření opraví) místo chyby."
   },
   {
    "t": "Web a zásady",
    "h": "<b>Web a zásady:</b> na stránce O aplikaci je informace, že cenové plány pro předplatné připravujeme (teď je MindBranch zdarma), a v patičce kontakt a údaje provozovatelky. V Zásadách ochrany osobních údajů je nový kontaktní e-mail."
   }
  ]
 },
 {
  "v": "1.18.2",
  "date": "21. 12. 2026",
  "items": [
   {
    "t": "Oprava: Chrome už nenabízí uložit heslo při práci s mapou.",
    "h": "<b>Oprava: Chrome už nenabízí uložit heslo při práci s mapou.</b> Prohlížeč do skrytého pole pro API klíč sám doplňoval uložené heslo k účtu a po otevření mapy nabízel jeho uložení s názvem větve jako jménem. Podnět Romana."
   },
   {
    "t": "",
    "h": "Oprava: AI asistent při vracení změny hlásil konflikt, i když mapu nikdo neměnil (porovnání záviselo na pořadí údajů, které databáze přeuspořádá)."
   }
  ]
 },
 {
  "v": "1.18.1",
  "date": "21. 12. 2026",
  "items": [
   {
    "t": "AI asistent i u účtu s dvoufázovým ověřením",
    "h": "<b>AI asistent i u účtu s dvoufázovým ověřením:</b> v Můj účet → Připojené aplikace zapneš u asistenta <b>Povolit i s dvoufázovým ověřením</b>. Asistent se přihlašuje bez kódu z ověřovací aplikace, proto mu databáze bez povolení mapy nevydá. Zapnout to jde jen po přihlášení s kódem."
   },
   {
    "t": "",
    "h": "Asistent při chybějícím povolení řekne, co udělat (dřív u termínů a hledání vrátil prázdný výsledek)."
   }
  ]
 },
 {
  "v": "1.18.0",
  "date": "21. 12. 2026",
  "items": [
   {
    "t": "Kalendář na úvodní stránce",
    "h": "<b>Kalendář na úvodní stránce:</b> tlačítko <b>Kalendář</b> otevře okno s termíny ze všech tvých map po dnech (na telefonu jako seznam). Volitelně i ze sdílených map a i hotové úkoly. Klik na termín otevře mapu a vybere téma."
   },
   {
    "t": "Připojení AI asistenta (MCP)",
    "h": "<b>Připojení AI asistenta (MCP):</b> Claude a další AI asistenti, kteří umí MCP, se můžou připojit k tvému účtu a mapy číst i upravovat – přidávat a upravovat témata, termíny a štítky, přesouvat a mazat větve, zakládat mapy. Každá jejich změna se hned ukáže v otevřené mapě a jde vrátit. Přístup povolíš na stránce se souhlasem a odebereš v Můj účet → Připojené aplikace. Zamčené mapy agent nečte ani nemění."
   },
   {
    "t": "Dvě záložky se stejnou mapou si už nepřepisují změny",
    "h": "<b>Dvě záložky se stejnou mapou si už nepřepisují změny:</b> každá mapa (kromě zamčených) se teď ukládá po tématech a změny z jiné záložky se v ní hned objeví."
   },
   {
    "t": "Kalendář jen z vlastních map",
    "h": "<b>Kalendář jen z vlastních map:</b> v Můj účet → Termíny v kalendáři zrušíš zaškrtnutí <i>Zahrnout i mapy, které mi někdo sdílí</i> a kalendář bude ukazovat jen termíny z tvých map. Odkaz zůstává stejný, není potřeba ho přidávat znovu."
   }
  ]
 },
 {
  "v": "1.17.0",
  "date": "20. 12. 2026",
  "items": [
   {
    "t": "Termíny v kalendáři",
    "h": "<b>Termíny v kalendáři:</b> v Můj účet si vytvoříš tajný odkaz a přidáš ho do kalendáře v telefonu nebo počítači (Apple Kalendář, Google Kalendář, Outlook a další). Uvidíš v něm termíny ze svých map, vlastních i sdílených, a změny se do kalendáře propisují samy. Hotové úkoly se nezobrazují. Odkaz jde kdykoli vyměnit nebo zrušit."
   }
  ]
 },
 {
  "v": "1.16.3",
  "date": "20. 12. 2026",
  "items": [
   {
    "t": "AI jen tam, kde ji máš",
    "h": "<b>AI jen tam, kde ji máš:</b> spodní pole pro pokyny AI se zobrazí jen účtům s uloženým AI klíčem. Bez klíče je místo něj vlevo dole malá ikonka ✦ <b>Nastavit AI</b>, která otevře nastavení; po uložení klíče zmizí a objeví se pole pro pokyny."
   },
   {
    "t": "",
    "h": "Prohlídka aplikace a nápověda popisují, kde AI nastavit."
   }
  ]
 },
 {
  "v": "1.16.2",
  "date": "14. 12. 2026",
  "items": [
   {
    "t": "Oprava: mapy „mizely“ z úvodní stránky.",
    "h": "<b>Oprava: mapy „mizely“ z úvodní stránky.</b> Chrome do pole hledání sám doplňoval uložený e-mail, takže hledání nic nenašlo. Hledání má teď automatické doplňování vypnuté a klik na <b>Moje mapy</b> nebo <b>Všechny mapy</b> hledání vždy vymaže. Podnět Romana."
   },
   {
    "t": "Oprava: Chrome nabízel uložit heslo s názvem větve jako jménem.",
    "h": "<b>Oprava: Chrome nabízel uložit heslo s názvem větve jako jménem.</b> Heslo k mapě a API klíče jsou teď maskovaná pole, která prohlížeč nepovažuje za přihlášení – nenabízí jejich uložení ani do nich nedoplňuje heslo k účtu."
   }
  ]
 },
 {
  "v": "1.16.1",
  "date": "14. 12. 2026",
  "items": [
   {
    "t": "Filtr v mapě i podle priority, stavu a důležitosti",
    "h": "<b>Filtr v mapě i podle priority, stavu a důležitosti:</b> Vzhled → Filtr nabízí Prioritu 1–3, stav úkolu (Bez stavu, K udělání, Rozpracováno, Hotovo), důležitost a ikony a štítky, vše s počty. Odpovídající témata se v mapě zvýrazní, ostatní ztlumí."
   }
  ]
 },
 {
  "v": "1.16.0",
  "date": "14. 12. 2026",
  "items": [
   {
    "t": "Pás karet podle Wordu a Excelu",
    "h": "<b>Pás karet podle Wordu a Excelu:</b> karty <b>Soubor</b> (Sdílet, Export, Zámek, E-mail do mapy), <b>Domů</b> (Schránka, Písmo, Témata, Výběr), <b>Vložení</b> (Karta; Termín, Příloha, Odkaz, Štítek rovnou do karty tématu; Do nové mapy), <b>Značky</b>, <b>Vzhled</b> (zobrazení, rozvržení Mindmapa / Vpravo / Organigram, barva větve, filtr, úrovně, pohled) a <b>AI</b>. Podnět Romana."
   },
   {
    "t": "Zvýraznit",
    "h": "<b>Zvýraznit</b> a <b>Barva větve</b> jsou dělená tlačítka: klik použije poslední barvu, šipka otevře paletu."
   },
   {
    "t": "Telefon a úzké okno",
    "h": "<b>Telefon a úzké okno:</b> popisky skupin, přichycení ke skupinám, vybledlý okraj, když pás karet pokračuje, a paměť polohy pro každou kartu. V úzkém okně na počítači jsou Úrovně mapy a Pohled malá tlačítka."
   },
   {
    "t": "Oprava",
    "h": "<b>Oprava:</b> Chrome po přihlášení heslem nabízel uložit heslo při každém otevření mapy. Pole s heslem se teď po přihlášení, nastavení hesla, zamčení i odemčení mapy vyprázdní."
   }
  ]
 },
 {
  "v": "1.15.0",
  "date": "14. 12. 2026",
  "items": [
   {
    "t": "Záložky otevřených map",
    "h": "<b>Záložky otevřených map:</b> když pracuješ s víc mapami, pod pásem karet se objeví záložky – klikem mezi mapami přepínáš, ✕ záložku zavře. Na telefonu je místo pruhu tlačítko s počtem map vedle názvu mapy."
   },
   {
    "t": "Každá mapa má vlastní adresu",
    "h": "<b>Každá mapa má vlastní adresu</b> (<code>?mapa=…</code>): dáš si ji do oblíbených prohlížeče a <code>Ctrl</code> + klik na dlaždici otevře mapu v nové záložce prohlížeče. Když máš stejnou mapu otevřenou ve dvou záložkách, aplikace upozorní, ať ji upravuješ jen v jedné."
   },
   {
    "t": "Přesun víc témat najednou",
    "h": "<b>Přesun víc témat najednou:</b> vyber víc témat (<code>Ctrl</code> + klik, na telefonu Domů → Vybrat více) a přetáhni kterékoli z nich na cílové téma – přesunou se všechna. Podtéma vybrané větve jde s ní, na vlastní podtéma pustit nejde, jedno <code>Ctrl+Z</code> vrátí celý přesun."
   },
   {
    "t": "Písmo tématu",
    "h": "<b>Písmo tématu:</b> Návrh → Písmo – tučné (<code>Ctrl+B</code>), kurzíva (<code>Ctrl+I</code>), podtržení (<code>Ctrl+U</code>) a zvýraznění v pěti barvách (žlutá, zelená, modrá, růžová, oranžová). Formát platí pro celé téma, jde nastavit i víc vybraným tématům najednou a přenese se při kopírování a do nové mapy z větve."
   },
   {
    "t": "Mapa se posouvá při tažení",
    "h": "<b>Mapa se posouvá při tažení:</b> když táhneš téma k okraji obrazovky, mapa se sama posouvá daným směrem. Pustit tak jde i na téma, které na začátku nebylo vidět – hodí se hlavně na telefonu."
   }
  ]
 },
 {
  "v": "1.14.0",
  "date": "11. 12. 2026",
  "items": [
   {
    "t": "E-mail do mapy",
    "h": "<b>E-mail do mapy:</b> každá mapa může mít vlastní e-mailovou adresu (Domů → E-mail do mapy). Přeposlaný e-mail se objeví jako karta ve větvi <i>Příchozí e-maily</i> – předmět jako název, text e-mailu jako doplňující text. Kartu založí jen e-mail z adresy účtu vlastníka nebo editora mapy; adresu jde vyměnit i vypnout. Na úvodní stránce je u dlaždice počet nových e-mailů."
   },
   {
    "t": "Další e-maily účtu",
    "h": "<b>Další e-maily účtu:</b> v Můj účet si přidáš až 5 dalších adres (třeba pracovní). Po potvrzení odkazem z nich můžeš posílat e-maily do map. Přihlášení zůstává jen přes hlavní e-mail."
   },
   {
    "t": "Nová mapa z větve",
    "h": "<b>Nová mapa z větve:</b> Domů → <i>Do nové mapy</i>. Vybrané téma se stane hlavním tématem nové mapy i s podvětví, kartou, termíny a přílohami. <i>Přesunout</i> – v původní mapě po větvi zůstane téma-odkaz, kterým novou mapu otevřeš. <i>Zkopírovat</i> – původní větev zůstane (hlavní téma jde jen zkopírovat); v okně zadáš název nové mapy a zaškrtneš, co přenést (text karet, přílohy a odkazy, termíny, priorita a průběh, ikony a štítky). Tlačítko <i>Jen struktura (šablona)</i> přenese jen témata – hodí se pro použití mapy jako šablony. Nová mapa má u hlavního tématu zpětný odkaz na původní mapu. Jen pro vlastníka mapy, ne u zamčené mapy."
   },
   {
    "t": "Kopírovat, vyjmout, vložit",
    "h": "<b>Kopírovat, vyjmout, vložit:</b> <code>Ctrl+C</code> / <code>Ctrl+X</code> / <code>Ctrl+V</code> (a tlačítka Domů → Kopírovat / Vyjmout / Vložit, i na telefonu). Víc vybraných témat (<code>Ctrl</code> + klik) se vloží každé jako samostatné podtéma cílového tématu – i s podvětvemi, kartou, termíny a přílohami. Dřív se zkopíroval jen text a vložil se jako jedno dlouhé téma. Vložit jde i do jiné mapy (přílohy se zkopírují), text z Wordu nebo e-mailu se vloží jako podtémata podle odsazení a zkopírovaná témata vložíš do Wordu jako odsazený seznam."
   },
   {
    "t": "Duplikace víc témat najednou",
    "h": "<b>Duplikace víc témat najednou:</b> <code>Ctrl+D</code> a Domů → Duplikovat fungují i pro víc vybraných témat."
   },
   {
    "t": "Mapa si pamatuje pohled",
    "h": "<b>Mapa si pamatuje pohled:</b> každá mapa se otevře přiblížená a posunutá tak, jak jsi ji naposledy nechala (zvlášť v každém zařízení). Když by pohled mířil do prázdna, ukáže se celá mapa."
   },
   {
    "t": "Výchozí pohled mapy",
    "h": "<b>Výchozí pohled mapy:</b> přibliž a posuň mapu, jak ji mají lidé vidět, a ulož <i>Zobrazení → Nastavit výchozí</i>. Mapa se tak otevře každému, se kterým ji sdílíš, i ve veřejném odkazu – na telefonu i na velkém monitoru stejný výřez. Ty sama ve svém zařízení otevíráš mapu tam, kde jsi skončila; k výchozímu pohledu se vrátíš tlačítkem <i>Výchozí pohled</i>. Nastavit a zrušit ho může jen vlastník mapy."
   },
   {
    "t": "Oprava importu .mmp",
    "h": "<b>Oprava importu .mmp:</b> centrální téma mapy se načítá správně (MindManager 2002 ho ukládá jinak než ostatní témata). Dřív se jako kořen vzalo první hlavní téma a ostatní hlavní větve skončily o úroveň níž jako jeho podtémata – např. větev <i>Knihy</i> s podvětvemi a vedle nich ostatní větve. Ověřeno na dvou skutečných souborech z MindManageru 4.6."
   }
  ]
 },
 {
  "v": "1.13.2",
  "date": "8. 12. 2026",
  "items": [
   {
    "t": "Odkazy přímo v textu karty",
    "h": "<b>Odkazy přímo v textu karty:</b> doplňující text se v kartě zobrazuje s klikacími odkazy na místě, kde jsou napsané (místo seznamu pod textem). Upravuje se po kliknutí do textu mimo odkaz nebo na tužku ✎. Klikací jsou odkazy i v rozbalené kartě v mapě, včetně dlouhých adres zalomených do více řádků."
   },
   {
    "t": "AI a odkazy",
    "h": "<b>AI a odkazy:</b> AI umí přidat na jednu kartu víc odkazů najednou, vidí odkazy, které už karta má, a text karty doplňuje místo přepisování (dřív viděla jen jeho začátek a mohla zbytek smazat)."
   }
  ]
 },
 {
  "v": "1.13.1",
  "date": "8. 12. 2026",
  "items": [
   {
    "t": "Oprava importu na telefonu",
    "h": "<b>Oprava importu na telefonu:</b> tlačítko <i>Vybrat soubor</i> v okně Import na mobilu neotevřelo výběr souboru nebo soubory map (.mmap, .mmp, .mm, .xmind) zašedilo. Na telefonu se teď výběr nefiltruje podle přípon, nepodporovaný soubor skončí srozumitelnou hláškou."
   }
  ]
 },
 {
  "v": "1.13.0",
  "date": "8. 12. 2026",
  "items": [
   {
    "t": "Import starých map MindManageru 2002–X5 (.mmp)",
    "h": "<b>Import starých map MindManageru 2002–X5 (.mmp):</b> názvy témat (české kódování windows-1250), struktura větví, plovoucí hlavní témata, poznámky (i komprimované) a odkazy. Ověřeno na skutečném souboru z MindManageru 4.6 (72 témat). Nečitelný soubor skončí srozumitelnou chybou."
   },
   {
    "t": "Složky map",
    "h": "<b>Složky map:</b> třídění map na úvodní stránce (Všechny mapy / složky / Bez složky), přesun přes ⋯, přejmenování a smazání složky (mapy zůstanou). Uloženo v nastavení účtu, bez změny databáze; jde to i u sdílených map."
   },
   {
    "t": "Duplikace",
    "h": "<b>Duplikace:</b> celé mapy (vlastní kopie i s přílohami, i ze sdílené mapy) a tématu – s podřízenou větví, nebo bez ní (Domů → Duplikovat, Ctrl+D / Ctrl+Shift+D)."
   },
   {
    "t": "Export do Excelu a PDF",
    "h": "<b>Export do Excelu a PDF:</b> .xlsx s tabulkou všech témat (filtr, data jako data) a PDF s mapou a volitelně osnovou. Nové tlačítko Domů → Export i v otevřené mapě."
   },
   {
    "t": "Novinky po vydání",
    "h": "<b>Novinky po vydání:</b> po každé nové verzi se jednou ukáže banner s přehledem změn (Zobrazit podrobnosti / Přeskočit / ✕). Všechny verze kdykoli v menu účtu → <i>O aplikaci a novinky</i> nebo v Nápovědě."
   },
   {
    "t": "Klikací odkazy",
    "h": "<b>Klikací odkazy:</b> <code>http://</code>, <code>https://</code> i <code>www.</code> v názvu nebo textu tématu se rozpoznají samy – ikonka ↗ v mapě a v seznamových pohledech, seznam odkazů v kartě, víc odkazů = nabídka. Holá doména (<code>firma.cz</code>) záměrně ne, aby nevznikaly odkazy omylem. Rozkliknout jdou i odkazy z příloh v rozbalené kartě a odkaz přidaný ručně může být i <code>http</code>."
   }
  ]
 },
 {
  "v": "1.12.0",
  "date": "7. 12. 2026",
  "items": [
   {
    "t": "Nové ikony",
    "h": "<b>Nové ikony:</b> Zavolat (telefon), Čeká se (hodiny), Napsat (obálka), Důležité (!), Otázka (?). V kartě tématu, v pásu Značky, v mapě i v seznamových pohledech, filtr podle ikony (Zobrazení → Štítek), export do Markdownu, AI je umí nastavovat. Import z MindManageru (.mmap) a FreeMindu převezme odpovídající ikony."
   },
   {
    "t": "Oprava",
    "h": "<b>Oprava:</b> po vytvoření nové větve (Tab / Enter) se editační pole zobrazilo nad nadřízenou větví, protože se umisťovalo podle začátku animace. Teď je přímo na nové větvi."
   }
  ]
 },
 {
  "v": "1.11.0",
  "date": "6. 12. 2026",
  "items": [
   {
    "t": "Asistent nápovědy",
    "h": "<b>Asistent nápovědy:</b> kulatá ikona vpravo dole (a odkaz v Nápovědě) otevře okno asistenta, které odpovídá na dotazy k ovládání aplikace podle uživatelské příručky (česky, stručně, s návrhy otázek a navazující konverzací). Nevidí mapy ani účet, odmítá úkoly mimo aplikaci. Funguje bez vlastního klíče (platí provozovatelka), limit 20 dotazů za 24 h na uživatele a 400 celkem."
   },
   {
    "t": "",
    "h": "Zásady ochrany soukromí: doplněn asistent a zpracovatel Anthropic."
   }
  ]
 },
 {
  "v": "1.10.0",
  "date": "5. 12. 2026",
  "items": [
   {
    "t": "Zamčené mapy (heslo)",
    "h": "<b>Zamčené mapy (heslo):</b> citlivou mapu jde zašifrovat heslem přímo v prohlížeči (AES-256-GCM, klíč z hesla PBKDF2 600 000×). Obsah ani přílohy pak bez hesla nepřečte nikdo – ani správkyně, ani provozovatel serveru. <b>Zapomenuté heslo nejde obnovit.</b> Zamčenou mapu nejde sdílet, mít veřejný odkaz ani použít AI; zámek jde kdykoli vypnout (Domů → Zámek) a pak vše zase funguje. Název a popis mapy zůstávají viditelné."
   },
   {
    "t": "Dvoufázové ověření (2FA)",
    "h": "<b>Dvoufázové ověření (2FA):</b> Můj účet → zapnout, naskenovat QR kód v ověřovací aplikaci, potvrdit kódem. Při přihlášení se pak vyžaduje kód. Vynucuje ho i databáze a serverové funkce. Správce může 2FA zrušit uživateli, který ztratil telefon."
   },
   {
    "t": "Prohlídka aplikace",
    "h": "<b>Prohlídka aplikace:</b> průvodce ve 14 krocích na ukázkové mapě (karta, značky, Gantt, časová osa, kalendář, nástěnky, AI, sdílení, účet…). Dá se přeskočit a spustit znovu z Nápovědy."
   },
   {
    "t": "Světlý / tmavý vzhled",
    "h": "<b>Světlý / tmavý vzhled</b> nebo podle systému – v menu účtu, v Můj účet i na webu."
   },
   {
    "t": "Klikací karty Začínáme",
    "h": "<b>Klikací karty Začínáme</b> na úvodní stránce (prohlídka, ukázka, AI, nová mapa, účet)."
   },
   {
    "t": "Nová úvodní stránka webu",
    "h": "<b>Nová úvodní stránka webu:</b> modernější design, animovaná ukázka mapy a Ganttu, hover a scroll animace, sekce Bezpečnost a soukromí."
   },
   {
    "t": "Upřímné texty o soukromí",
    "h": "<b>Upřímné texty o soukromí:</b> nápověda, zásady i web nově uvádějí, že správkyně má k nezamčeným datům technický přístup, a doporučují zámek a 2FA."
   }
  ]
 },
 {
  "v": "1.9.0",
  "date": "5. 12. 2026",
  "items": [
   {
    "t": "Ukázková mapa pro každý účet ze serveru",
    "h": "<b>Ukázková mapa pro každý účet ze serveru:</b> nový účet ji dostane hned při vzniku (i když se ještě nepřihlásil), existující účty bez ní ji dostaly jednorázově. Dřív ji vytvářel jen prohlížeč při prvním přihlášení."
   },
   {
    "t": "Rozšířená ukázka (53 témat)",
    "h": "<b>Rozšířená ukázka (53 témat)</b> se vším, co potřebují zobrazení: větev <i>5 · Ukázkový projekt: stěhování</i> s fázemi, úkoly se začátkem a koncem, milníky a průběhem (Gantt, Časová osa), úkoly s časem a délkou (Kalendář), všechny priority a stavy (nástěnky, Matice), štítky, zodpovědní, příloha, rozbalená karta. Termíny se počítají od dne vytvoření."
   },
   {
    "t": "Časová osa",
    "h": "<b>Časová osa</b> ukazuje v každé větvi jen nejvyšší témata s termínem (fáze a milníky); podúkoly zůstávají v Ganttu."
   }
  ]
 },
 {
  "v": "1.8.2",
  "date": "3. 12. 2026",
  "items": [
   {
    "t": "Oprava",
    "h": "<b>Oprava:</b> ve veřejném náhledu a u map sdílených jen pro čtení šly rozbalit sbalené větve (a přepínat Úroveň 1 / 2 / Vše). Změna je jen místní pro prohlížejícího, nic se neukládá a vlastníkovi se mapa nemění."
   }
  ]
 },
 {
  "v": "1.8.1",
  "date": "3. 12. 2026",
  "items": [
   {
    "t": "Gantt diagram",
    "h": "<b>Gantt diagram</b> (Zobrazení → Gantt): úkoly jako pruhy od začátku do konce, milníky ◆, souhrnné čáry nadřazených větví, průběh jako výplň, čára dneška, měřítko Den / Týden / Měsíc, volba „I témata bez termínu“. Přetažením pruhu se posune začátek i konec, tažením za okraj jen jeden z nich (na dotyku za okraje)."
   },
   {
    "t": "Časová osa",
    "h": "<b>Časová osa</b> (Zobrazení → Časová osa): řádek pro každou hlavní větev, úkoly a milníky seřazené podle data."
   },
   {
    "t": "Začátek úkolu",
    "h": "<b>Začátek úkolu:</b> v kartě nová pole <i>Začátek</i> a <i>Konec / termín</i> (obojí nepovinné). Začátek se přenáší do exportu (Markdown „od“), do kalendáře jako vícedenní událost, z MindManageru (<code>StartDate</code>) a AI ho umí nastavit."
   },
   {
    "t": "Import vložením textu přímo z úvodní stránky",
    "h": "<b>Import vložením textu přímo z úvodní stránky:</b> Import otevře okno <i>Vložit text</i> s ukázkou struktury (a tlačítkem „Vložit ukázku do pole“) i výběrem souboru. Dřív bylo vkládání schované v exportu otevřené mapy."
   },
   {
    "t": "",
    "h": "Osnova nemusí mít odrážky – stačí řádky odsazené mezerami nebo tabulátorem; rozpoznají se i odrážky <code>–</code>, <code>◦</code>, <code>▪</code> a zaškrtávací <code>[ ]</code> z Notionu."
   },
   {
    "t": "Oprava",
    "h": "<b>Oprava:</b> štítky se při uložení a kroku zpět (Ctrl+Z) převáděly na objekty po písmenech. Ukládají se správně jako text; případná poškozená data se při otevření mapy samy opraví (v produkci žádná nebyla)."
   },
   {
    "t": "",
    "h": "Nápověda v aplikaci doplněná o štítky, značky v kartě, výběr více, sdílení, veřejný odkaz, účet a Gantt; opravené zastaralé informace (viditelnost příloh, upozornění v .ics, obnova ze zálohy)."
   },
   {
    "t": "",
    "h": "Ukázková mapa nového účtu obsahuje štítek a tip na sdílení."
   }
  ]
 },
 {
  "v": "1.8.0",
  "date": "3. 12. 2026",
  "items": [
   {
    "t": "Veřejný odkaz na náhled mapy",
    "h": "<b>Veřejný odkaz na náhled mapy</b> (Sdílet → Veřejný odkaz): kdokoli s odkazem uvidí aktuální mapu bez účtu – přibližování, rozbalení karet, zobrazení, filtr štítků – ale nic nezmění. Soubory z příloh v náhledu nejsou. Odkaz jde kdykoli zrušit nebo vyměnit. Databáze: <code>map_links</code>, <code>create_map_link</code>, <code>get_map_link</code>, <code>delete_map_link</code>, <code>public_map</code>."
   },
   {
    "t": "Živé sdílení map",
    "h": "<b>Živé sdílení map</b> s uživateli MindBranch: tlačítko Sdílet v horní liště nebo v menu ⋯ u dlaždice, oprávnění <i>Může upravovat</i> / <i>Jen čtení</i>. Změny se ostatním objeví do vteřiny, nahoře jsou avatary lidí online a čárkovaně téma, na kterém kdo pracuje. Ukládá se po jednotlivých tématech, takže si spolupracovníci nepřepíšou práci. Příjemce může mapu opustit; sdílené mapy nejsou v záloze příjemce."
   },
   {
    "t": "Značky přímo v kartě tématu",
    "h": "<b>Značky přímo v kartě tématu:</b> priorita 1–3, průběh 0/50/100 % a Bez značek."
   },
   {
    "t": "Výběr více témat",
    "h": "<b>Výběr více témat:</b> Ctrl/⌘ + klik (na mobilu Domů → Vybrat více). Karta pak hromadně nastaví značky a přidá/odebere štítky u všech vybraných; stejně fungují i tlačítka v záložce Značky. Esc výběr zruší."
   },
   {
    "t": "Filtr podle štítku",
    "h": "<b>Filtr podle štítku:</b> klik na štítek v kartě nebo Zobrazení → Štítek. Témata se štítkem se zvýrazní, ostatní ztlumí (sbalené větve se rozbalí), v kalendáři a nástěnkách se ostatní skryjí. Filtr zrušíš × v horní liště."
   },
   {
    "t": "Štítky v kartě tématu",
    "h": "<b>Štítky v kartě tématu:</b> přidání Enterem nebo čárkou, našeptávání štítků z mapy, odebrání ×/Backspace, barvy podle názvu. V mapě se zobrazí jako <code>#štítek</code>, exportují se do Markdownu."
   },
   {
    "t": "",
    "h": "Žádost o pozvánku pro e-mail, který už má účet: místo pozvánky přijde na tu adresu připomínka s odkazem na přihlášení a obnovu hesla (nejvýš 1× za 24 h). Formulář dál nic neprozradí."
   },
   {
    "t": "",
    "h": "Skryté pole proti robotům už nevyplňují prohlížeče automaticky."
   },
   {
    "t": "",
    "h": "Hledání e-mailů v databázi bere <code>%</code> a <code>_</code> doslova."
   }
  ]
 },
 {
  "v": "1.7.0",
  "date": "3. 12. 2026",
  "items": [
   {
    "t": "",
    "h": "Na stránce O aplikaci formulář <b>Požádat o pozvánku</b> (jméno, e-mail, nepovinná zpráva). Ochrana: skryté pole proti robotům, max. 3 žádosti za hodinu z jedné IP, max. 100 čekajících."
   },
   {
    "t": "",
    "h": "Správkyně dostane e-mail s odkazem na stránku <code>schvalit.html</code>, kde žádost jedním kliknutím schválí (odejde pozvánka) nebo zamítne. Odkaz platí 30 dní, v databázi je jen jeho otisk."
   },
   {
    "t": "",
    "h": "Žádosti jsou i v aplikaci v <b>Uživatelé a pozvánky</b> se schválením/zamítnutím."
   },
   {
    "t": "",
    "h": "Nová serverová funkce <code>public</code> (bez přihlášení; správcovskou část ověřuje sama) a tabulka <code>invite_requests</code> bez přístupu z prohlížeče. Vyřízené žádosti se mažou po 90 dnech."
   },
   {
    "t": "",
    "h": "Zásady ochrany osobních údajů doplněny o žádosti o pozvánku a Resend."
   }
  ]
 },
 {
  "v": "1.6.0",
  "date": "3. 12. 2026",
  "items": [
   {
    "t": "",
    "h": "Menu účtu → <b>Můj účet</b>: změna hesla a změna e-mailu (potvrzení na starou i novou adresu)."
   }
  ]
 },
 {
  "v": "1.5.1",
  "date": "3. 12. 2026",
  "items": [
   {
    "t": "",
    "h": "Oprava: na úvodní stránce nebyly vidět hlášky (průběh a výsledek obnovy ze zálohy, chyby, „Mapa upravena“)."
   },
   {
    "t": "",
    "h": "Výběr souboru pro obnovu přijímá ZIP i podle typu souboru (Safari/Windows)."
   }
  ]
 },
 {
  "v": "1.5.0",
  "date": "3. 12. 2026",
  "items": [
   {
    "t": "",
    "h": "Nepřihlášený návštěvník uvidí na <code>mindbranch.cz</code> nejdřív stránku O aplikaci; přihlášený jde rovnou do aplikace. Odkazy z e-mailů a z Googlu fungují beze změny."
   },
   {
    "t": "",
    "h": "Klik na téma v mapě rovnou otevře kartu vpravo (na počítači a tabletu; na telefonu dál přes Domů → Karta)."
   },
   {
    "t": "",
    "h": "<code>robots.txt</code>."
   }
  ]
 },
 {
  "v": "1.4.0",
  "date": "3. 12. 2026",
  "items": [
   {
    "t": "",
    "h": "Veřejná stránka „O aplikaci“ (<code>o-aplikaci.html</code>) a Zásady ochrany osobních údajů (<code>soukromi.html</code>) – podklad pro vlastní doménu a ověření u Googlu."
   },
   {
    "t": "",
    "h": "Odkazy na obě stránky z přihlášení a z Nápovědy."
   },
   {
    "t": "",
    "h": "Oprava: styly průvodce „Jak začít“ už neovlivňují ukazatel kroků při zpracování nahrávky."
   }
  ]
 },
 {
  "v": "1.3.1",
  "date": "3. 12. 2026",
  "items": [
   {
    "t": "",
    "h": "Favicon s logem aplikace (SVG + ICO), ikona pro plochu iPhonu a Androidu (<code>site.webmanifest</code>)."
   }
  ]
 },
 {
  "v": "1.3.0",
  "date": "3. 12. 2026",
  "items": [
   {
    "t": "",
    "h": "Nový uživatel dostane výukovou mapu „Začínáme s MindBranch“ (základy, karta s textem a přílohou, úkoly s termíny, zobrazení, AI)."
   },
   {
    "t": "",
    "h": "Průvodce „Jak začít“ na úvodní stránce: 4 kroky, automaticky odškrtává připojenou AI a vlastní mapu. Jde skrýt a znovu zapnout v Nápovědě."
   },
   {
    "t": "",
    "h": "Odebrána volba „Připomenout“ u termínu – fungovala jen v .ics; upozornění si každý nastaví ve svém kalendáři."
   }
  ]
 },
 {
  "v": "1.2.1",
  "date": "3. 12. 2026",
  "items": [
   {
    "t": "",
    "h": "Oprava: ochrana <code>invite_only</code> blokovala i samotné pozvánky (Supabase doplní <code>invited_at</code> až po vložení uživatele). Kontrola teď běží až na konci transakce."
   }
  ]
 },
 {
  "v": "1.2.0",
  "date": "3. 12. 2026",
  "items": [
   {
    "t": "",
    "h": "Přihlášení přes Google („Pokračovat přes Google“). Tlačítko se zobrazí jen tehdy, když je Google zapnutý v Supabase."
   },
   {
    "t": "",
    "h": "Přístup zůstává jen na pozvánku: Google se připojí k pozvanému účtu se stejným e-mailem, účet bez pozvánky dostane srozumitelnou hlášku."
   },
   {
    "t": "",
    "h": "Návod na nastavení Google OAuth v příručce správce."
   }
  ]
 },
 {
  "v": "1.1.0",
  "date": "3. 12. 2026",
  "items": [
   {
    "t": "",
    "h": "Nová úvodní stránka „Moje mapy“ (klik na logo, zobrazí se i po přihlášení): mapy jako dlaždice s ikonou, názvem, popisem a časem poslední úpravy."
   },
   {
    "t": "",
    "h": "Ke každé mapě lze nastavit popis (max. 500 znaků) a ikonu z 18 možností; vyhledávání bez diakritiky a řazení."
   },
   {
    "t": "",
    "h": "Záložka „Soubor“ zrušena – nová mapa, import, záloha a obnova jsou na úvodní stránce, export a smazání v menu ⋯ u dlaždice."
   }
  ]
 },
 {
  "v": "1.0.3",
  "date": "2. 12. 2026",
  "items": [
   {
    "t": "",
    "h": "Šifrovací klíč se generuje přímo v databázi do Supabase Vault a adresa webu je v privátní tabulce – žádné ruční zadávání tajemství."
   },
   {
    "t": "",
    "h": "Databázový trigger <code>invite_only</code>: nový účet vznikne jen z pozvánky."
   }
  ]
 },
 {
  "v": "1.0.2",
  "date": "2. 12. 2026",
  "items": [
   {
    "t": "",
    "h": "<code>KEY_ENCRYPTION_SECRET</code> může být i náhodné heslo (min. 32 znaků) – klíč se z něj odvodí přes SHA-256."
   }
  ]
 },
 {
  "v": "1.0.1",
  "date": "2. 12. 2026",
  "items": [
   {
    "t": "",
    "h": "Nasazení na Netlify přímo z GitHubu: <code>netlify.toml</code> a generování <code>config.js</code> z proměnných prostředí (s pojistkou proti vložení tajného klíče)."
   },
   {
    "t": "",
    "h": "Návod k nasazení doplněn o variantu Netlify + vlastní doména."
   }
  ]
 },
 {
  "v": "1.0.0",
  "date": "2. 12. 2026",
  "items": [
   {
    "t": "",
    "h": "Editor map ve stylu MindManageru: automatické rozvržení, ribbon, priority, průběh, termíny, karty s textem a přílohami."
   },
   {
    "t": "",
    "h": "Zobrazení: Mapa, Osnova, Kalendář, Priority, Stav úkolů, Matice priorit."
   },
   {
    "t": "",
    "h": "Přihlášení na pozvánku, správa uživatelů, oddělení dat pravidly RLS."
   },
   {
    "t": "",
    "h": "AI přes vlastní klíč (Claude, ChatGPT, Gemini, Mistral, OpenAI-kompatibilní), klíče šifrované na serveru."
   },
   {
    "t": "",
    "h": "Mapa z audia/videa s odhadem nákladů a potvrzením."
   },
   {
    "t": "",
    "h": "Import MindManager/XMind/FreeMind/OPML, export Markdown/JSON, Google/Outlook/.ics."
   },
   {
    "t": "",
    "h": "Záloha a obnova celého účtu (ZIP)."
   }
  ]
 }
];
