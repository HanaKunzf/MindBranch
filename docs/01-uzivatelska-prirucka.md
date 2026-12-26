# Uživatelská příručka

MindBranch je aplikace na myšlenkové mapy ve stylu MindManageru: témata se sama přeskupují, každé může mít kartu s textem, přílohami a termínem a s mapou pomáhá AI přes tvůj vlastní API klíč.

Stejné informace v kratší podobě najdeš přímo v aplikaci pod tlačítkem **?** nebo klávesou **F1**.

---

## 1. Přihlášení

> Nový účet dostane ukázkovou mapu **Začínáme s MindBranch** (s ukázkovým projektem stěhování) a na úvodní stránce průvodce **Jak začít** s pěti klikacími kroky. Při prvním otevření ukázky aplikace nabídne **prohlídku**, která krok za krokem představí všechny funkce. Prohlídku jde přeskočit (✕ nebo Esc) a spustit znovu v Nápovědě. Průvodce Jak začít skryješ křížkem a vrátíš v Nápovědě.

- Do aplikace se dostaneš jen na pozvánku. Z e-mailu klikni na odkaz a nastav si heslo (aspoň 10 znaků).
- Příště se přihlásíš e-mailem a heslem, nebo si necháš poslat přihlašovací odkaz.
- **Pokračovat přes Google** (pokud ho správce zapnul): funguje jen pro Google účet se **stejným e-mailem, na který přišla pozvánka**. Pozvánku nejdřív přijmi (nastav heslo), pak už stačí Google.
- Zapomenuté heslo obnovíš odkazem na přihlašovací obrazovce.
- **Můj účet** (ikona účtu vpravo nahoře): změna hesla a e-mailu, vzhled a dvoufázové ověření. Při změně e-mailu přijde potvrzení na starou i novou adresu – e-mail se změní, až potvrdíš oba odkazy.
- **Dvoufázové ověření (2FA):** Můj účet → *Zapnout dvoufázové ověření* → v ověřovací aplikaci (Google Authenticator, Microsoft Authenticator, 1Password…) naskenuj QR kód → zadej šestimístný kód. Od té doby po heslu (nebo Googlu) zadáváš kód z aplikace. Ověření vyžaduje i databáze – kdo zná jen heslo, k mapám se nedostane. Ztratíš-li telefon, požádej správkyni: v *Uživatelé a pozvánky* ti 2FA zruší a ty si ho zapneš znovu.
- **Další e-maily:** v Můj účet si můžeš přidat až 5 dalších adres (třeba pracovní). Na každou přijde ověřovací odkaz (platí 24 hodin); po potvrzení z ní můžeš posílat e-maily do map. Přihlašuješ se dál jen hlavním e-mailem. Adresu jde kdykoli odebrat; ověřenou adresu může mít jen jeden účet.
- **Vzhled:** světlý, tmavý nebo podle nastavení systému – v Můj účet, nebo rychle v menu účtu (*Vzhled: …*). Volba se pamatuje v prohlížeči i v účtu.
- Na sdíleném počítači se vždy odhlas: ikona účtu vpravo nahoře → **Odhlásit**.

## 2. Obrazovka

- **Horní lišta:** název mapy (klikni a přepiš), stav ukládání, zpět/znovu, nápověda, účet.
- **Úvodní stránka (klik na logo):** všechny mapy jako dlaždice – ikona, název, popis a čas poslední úpravy. Vyhledávání (i bez diakritiky) a řazení podle data nebo názvu.
- **Pás karet (ribbon)** – uspořádaný jako ve Wordu, skupiny s popiskem dole, všechna tlačítka vidět najednou:
  - **Soubor:** Sdílet, Export, Zámek, E-mail do mapy.
  - **Domů:** Schránka (Vložit, Kopírovat, Vyjmout), Písmo (Tučné, Kurzíva, Podtržené, Zvýraznit), Témata (Podtéma, Téma, Přejmenovat, Odstranit, Duplikovat), Výběr (Vybrat více, Sbalit větev, Vycentrovat).
  - **Vložení:** Karta (Karta, Rozbalit), Do tématu (Termín, Příloha, Odkaz, Štítek – otevřou kartu tématu rovnou na daném poli), Větev (Do nové mapy).
  - **Značky:** Priorita, Průběh úkolu, Ikony, Bez značek.
  - **Vzhled:** Zobrazení (Mapa, Osnova, Kalendář, Gantt…), Rozvržení (Mindmapa, Vpravo, Organigram), Barva větve, Filtr (priorita, stav, důležitost, štítky), Úrovně mapy, Pohled.
  - **AI:** Nápady, Rozdělit na kroky, Najít rizika, Uspořádat, Nová mapa z AI, Z audia / videa.
  - Na telefonu nebo v úzkém okně se pás karet posouvá do strany (vpravo vybledne, když pokračuje) a pamatuje si, kde jsi na každé kartě skončila.
- **Záložky map:** když máš otevřené aspoň dvě mapy, pod pásem karet je pruh záložek (na telefonu tlačítko s počtem map vedle názvu mapy).
- **Plocha:** mapa. Tažením posouváš, kolečkem nebo dvěma prsty přibližuješ.
- **Dole:** pole pro pokyny AI.

## 3. Práce s mapou

| Akce | Jak |
|---|---|
| Nové podtéma | vyber téma → `Tab` (nebo `Insert`, Domů → Podtéma) |
| Nové téma vedle | `Enter` (Domů → Téma) |
| Přejmenovat | dvojklik, `F2`, mezerník, nebo rovnou začni psát |
| Smazat | `Delete` (smaže i celou větev) |
| Duplikovat | Domů → Duplikovat. U tématu s podtématy si vybereš: i s podřízenou větví, nebo jen téma. Zkratky `Ctrl+D` (s větví) a `Ctrl+Shift+D` (jen téma). Kopie se objeví hned pod originálem i se značkami, termíny, textem a přílohami. Hlavní téma duplikovat nejde – na to je duplikace celé mapy. Funguje i pro víc vybraných témat najednou (`Ctrl` + klik). |
| Kopírovat, vyjmout, vložit | `Ctrl+C`, `Ctrl+X`, `Ctrl+V` (Domů → Kopírovat / Vyjmout / Vložit). Zkopírují se vybraná témata i s podvětvemi, textem karty, termíny a přílohami. Vyber cílové téma a vlož – každé zkopírované téma se vloží jako jeho samostatné podtéma. Víc témat označíš `Ctrl` + klikem (na telefonu Domů → Vybrat více). Vložit jde i do jiné mapy, přílohy se pak zkopírují; ze zamčené mapy nebo do ní se soubory příloh nepřenášejí. Text z Wordu, e-mailu nebo Notionu se vloží jako podtémata – každý řádek jedno téma, odsazení určí úroveň. Zkopírovaná témata vložíš i do Wordu nebo e-mailu jako odsazený seznam. Hlavní téma jde zkopírovat, ne vyjmout. |
| Do nové mapy | Vložení → Do nové mapy. Vybrané téma se stane hlavním tématem nové mapy i s podvětví, kartou, termíny a přílohami (přílohy se zkopírují). **Přesunout** – větev z mapy zmizí a na jejím místě zůstane téma-odkaz (ikonka ↗ otevře novou mapu). **Zkopírovat** – původní větev zůstane, v okně zadáš název nové mapy a zaškrtneš, co přenést: text karet, přílohy a odkazy, termíny, priorita/průběh/zodpovědný, ikony a štítky. **Jen struktura (šablona)** přenese jen témata – takhle uděláš z hotové mapy (vyber hlavní téma) nebo větve šablonu. Hlavní téma jde jen zkopírovat. Nová mapa má u hlavního tématu ikonku ↗ zpět na původní mapu. Jen vlastník mapy, ne u zamčené mapy. U zkopírovaných termínů se nepřenáší značka exportu do Google Kalendáře – do kalendáře je případně přidej znovu. |
| Přesunout | přetáhni téma na jiné téma, nebo vyjmi (`Ctrl+X`) a vlož (`Ctrl+V`). Víc vybraných témat (`Ctrl` + klik, na telefonu Domů → Vybrat více) přesuneš najednou: přetáhni kterékoli z nich na cílové téma. Když táhneš k okraji obrazovky, mapa se posouvá za tebou – pustit tak jde i na téma, které na začátku nebylo vidět. |
| Změnit pořadí | `Alt+↑` / `Alt+↓` nebo Domů → **Výš** / **Níž** (funguje i pro víc vybraných témat), nebo přetáhni téma do prázdného místa nad nebo pod sourozence. V organigramu Výš posune téma doleva, Níž doprava. |
| Sbalit větev | kolečko u tématu nebo Domů → Sbalit větev |
| Zpět / znovu | `Ctrl+Z` / `Ctrl+Y` |
| Pohyb | šipky |

Mapa se po každé změně sama uspořádá a ukládá se automaticky.

**Velké první písmeno:** nově napsaný nebo upravený název tématu dostane na začátku velké písmeno. Odkazy, e-maily, domény (`firma.cz`) a slova jako iPhone zůstanou, jak je napíšeš. Když velké písmeno sama vrátíš na malé, aplikace to nechá být. Starší témata se sama nemění.

**Výpadek připojení:** když se změna nepodaří uložit, nahoře svítí *Neuloženo!* a aplikace to zkouší dál, i když mezitím otevřeš jinou mapu. Okno do té doby nezavírej, prohlížeč tě na to upozorní.

**Pohled se pamatuje:** každá mapa se otevře přiblížená a posunutá tak, jak jsi ji naposledy nechala. Pamatuje si to prohlížeč zvlášť v každém zařízení (telefon a počítač mají každý svůj pohled). Kdyby uložený pohled po změnách mapy mířil do prázdna, ukáže se celá mapa; celou mapu zobrazíš i kdykoli přes Domů → Vycentrovat.

**Výchozí pohled:** přibliž a posuň mapu tak, jak ji mají lidé vidět, a klikni na **Vzhled → Nastavit výchozí**. Mapa se tak otevře každému, se kterým ji sdílíš, i ve veřejném odkazu (na každé obrazovce stejný výřez). Ty sama ve svém zařízení otevíráš mapu tam, kde jsi skončila – výchozí pohled se ti ukáže jen poprvé a kdykoli se k němu vrátíš tlačítkem **Výchozí pohled**. **Zrušit výchozí** ho smaže. Nastavit a zrušit ho může jen vlastník mapy.

**Vzhled:** rozvržení Mindmapa (do obou stran), Vpravo nebo Organigram a barva větve. **Domů → Písmo** nastaví celému tématu tučné (`Ctrl+B`), kurzívu (`Ctrl+I`), podtržení (`Ctrl+U`) a zvýraznění v pěti barvách (třeba podle priority nebo místa, kde věc vyřešíš). Platí i pro víc vybraných témat najednou a formát se přenese při kopírování. **Zvýraznit** a **Barva větve** jsou dělená tlačítka jako ve Wordu: klik použije naposledy vybranou barvu (je vidět v proužku pod ikonou), šipka vedle otevře paletu.
**Vzhled → Úrovně mapy:** jen hlavní větve, dvě úrovně nebo vše.

## 4. Značky a hromadné úpravy

Značky nastavíš v **kartě tématu** (sekce Značky) nebo na kartě **Značky** v pásu karet:

- **Priorita 1–3** (zkratka `Ctrl+1` až `Ctrl+3`),
- **Průběh úkolu** 0 %, 50 %, Hotovo,
- **Ikony:** Zavolat (telefon), Čeká se (hodiny), Napsat (obálka), Důležité (!), Otázka (?) – jedno téma může mít víc ikon najednou, klikem je zapneš i vypneš,
- **Bez značek** smaže prioritu, průběh i ikony.

Termín, přílohu, odkaz a štítek přidáš přes **Vložení → Do tématu** – otevře se karta tématu rovnou na daném poli.

**Více témat najednou:** `Ctrl` (Mac: `⌘`) + klik přidá téma do výběru; na telefonu zapni **Domů → Vybrat více** a klepej na témata. Karta pak hromadně nastaví značky a přidá nebo odebere štítky u všech vybraných, stejně fungují i tlačítka na kartě Značky. `Esc` výběr zruší.

## 5. Karta tématu

Kliknutím na téma se na počítači vpravo otevře jeho karta (na telefonu přes **Vložení → Karta**):

- **Název a doplňující text.** V mapě je text schovaný. Šipkou u tématu ho rozbalíš přímo v mapě a uvidíš celý text i přílohy.
- **Značky:** priorita a průběh (viz kapitola 4).
- **Štítky:** napiš štítek a stiskni `Enter` (víc najednou oddělíš čárkou). Aplikace našeptává štítky, které už v mapě jsou; odebereš je křížkem nebo `Backspace`. V mapě se štítky zobrazí jako `#štítek`.
- **Klikací odkazy:** adresa začínající `http://`, `https://` nebo `www.` v názvu tématu nebo v doplňujícím textu se rozpozná sama. V mapě se u tématu ukáže ikonka ↗ (s počtem, když je odkazů víc) – klik otevře odkaz v nové záložce, u více odkazů nabídne výběr. Stejná ikonka je v seznamových pohledech (osnova, kanban…). V kartě i v rozbalené kartě v mapě jsou odkazy klikací přímo v textu – v kartě se text upravuje po kliknutí do textu mimo odkaz nebo na tužku ✎. Odkazů může být v jednom textu kolik chceš. Holá doména bez `www` (např. `firma.cz`) se odkazem nestane, aby z textu bez mezery za tečkou nevznikl odkaz omylem – napiš `www.firma.cz` nebo `https://firma.cz`. Odkazy v přílohách jdou v rozbalené kartě v mapě taky rozkliknout.
- **Přílohy:** libovolný soubor do 50 MB (Word, Excel, PDF, obrázky, audio, video) nebo odkaz na OneDrive či Google Disk. Soubory vidíš ty a lidé, se kterými mapu sdílíš. Klik na přílohu ji otevře v nové záložce prohlížeče: obrázky, PDF, text, audio a video prohlížeč rovnou zobrazí, ostatní soubory (Word, Excel…) stáhne.
- **Termín a trvání:** *Začátek* a *Konec / termín* (obojí nepovinné), čas (nepovinný), délka, kdo zodpovídá. Po termínu se datum zbarví červeně. Úkol se začátkem i koncem se v Ganttu a na časové ose ukáže jako pruh, jen s koncem jako milník ◆.
- **Do kalendáře:** *Google Kalendář* a *Outlook 365* otevřou předvyplněnou událost. *Stáhnout .ics* vytvoří soubor pro Apple Kalendář a další kalendáře.
- **Termíny v kalendáři (odběr):** Můj účet → *Termíny v kalendáři* → **Vytvořit odkaz**. Na iPhonu a Macu stačí **Přidat do kalendáře**. Do Google Kalendáře (i pro Android) nebo Outlooku odkaz **zkopíruj** a přidej jako kalendář z adresy URL (Google: Další kalendáře → + → Z adresy URL; Outlook: Přidat kalendář → Přihlásit se k odběru z webu). V kalendáři pak vidíš termíny ze všech svých map, vlastních i sdílených, kromě hotových úkolů. Když zrušíš zaškrtnutí *Zahrnout i mapy, které mi někdo sdílí*, uvidíš jen termíny ze svých map (odkaz zůstává stejný). Změna termínu v mapě se do kalendáře propíše sama (Google obnovuje pomaleji, obvykle po několika hodinách). Odkaz je tajný a ukáže se jen při vytvoření. Kdyby se dostal k někomu dalšímu, dej **Vytvořit nový odkaz** (starý přestane fungovat), nebo **Zrušit odkaz**.
- **Upozornění** si nastavíš v kalendáři (použije se jeho výchozí). Aplikace sama e-maily ani notifikace neposílá.

## 6. Zobrazení

Karta **Vzhled**, skupina **Zobrazení**:

- **Mapa:** klasický pohled.
- **Osnova:** celá mapa jako odrážkový seznam. Klik otevře kartu.
- **Gantt:** úkoly jako pruhy od začátku do konce, milníky ◆ (jen termín), nadřazené větve s čárou přes rozsah svých podúkolů, výplň pruhu = průběh, červená čára = dnes. Měřítko Den / Týden / Měsíc, tlačítko Dnes, volba *I témata bez termínu*. Přetažením pruhu posuneš začátek i konec, tažením za levý/pravý okraj změníš jen začátek nebo konec (na dotykovém displeji jen za okraje). Klik na název nebo pruh otevře kartu.
- **Časová osa:** jeden řádek pro každou hlavní větev s nejvyššími tématy, která mají termín (fáze, milníky), seřazenými podle data. Podúkoly fází uvidíš v Ganttu. Hodí se jako přehled fází projektu; ovládá se stejně jako Gantt.
- **Kalendář:** témata s termínem po dnech. Přetažením změníš datum, dole jsou témata bez termínu (přetáhni je do dne). Na telefonu se kalendář zobrazí jako seznam dní.
- **Priority:** nástěnka podle priority. Přetažením prioritu změníš.
- **Stav úkolů:** nástěnka Bez stavu / K udělání / Rozpracováno / Hotovo.
- **Matice priorit (Eisenhower):** důležité (priorita 1–2) × naléhavé (termín do 7 dnů).

Ve všech pohledech funguje filtr podle hlavní větve. Na telefonu se přetahuje za úchyt ⋮⋮.

**Filtr:** **Vzhled → Filtr** nabídne **prioritu 1–3**, **stav úkolu** (Bez stavu, K udělání, Rozpracováno, Hotovo), **důležitost a ikony** (Důležité, Zavolat, Čeká se, Napsat, Otázka) a všechny **štítky** z mapy – u každé volby je počet témat. Podmínek můžeš vybrat víc najednou, nabídka zůstane otevřená, dokud neklikneš jinam. Ve stejné skupině stačí splnit jednu podmínku (priorita 1 *nebo* 2), mezi skupinami musí platit všechny (priorita 1 *a zároveň* štítek EHS). Štítek jde vybrat i klikem v kartě tématu. Odpovídající témata se zvýrazní, ostatní ztlumí a sbalené větve se rozbalí; v osnově, Ganttu a na časové ose se ostatní ztlumí, v kalendáři, na nástěnkách a v matici se skryjí. V liště nahoře zrušíš křížkem u podmínky jen ji, křížkem na konci všechny.

## 7. AI

### 7.1 Nastavení vlastního klíče

Účet → **Nastavení AI**:

1. Vyber poskytovatele: Claude (Anthropic), ChatGPT (OpenAI), Gemini, Mistral, nebo OpenAI-kompatibilní službu (OpenRouter, Groq, DeepSeek…).
2. Zadej model (u Claude a Gemini je předvyplněný) a vlož API klíč.
3. **Uložit** a potom **Otestovat připojení**.

Kde vzít klíč: console.anthropic.com, platform.openai.com, aistudio.google.com, console.mistral.ai, openrouter.ai.

> Předplatné ChatGPT Plus nebo Claude Pro **není** API klíč. API se platí zvlášť podle spotřeby.
> Doporučení: vytvoř si **samostatný klíč jen pro tuto aplikaci** a u poskytovatele nastav **měsíční limit útraty**.

Klíč se uloží šifrovaně na serveru a do aplikace se už nevrátí. Uvidíš jen jeho poslední 4 znaky.

### 7.2 Co AI umí

- **Nová mapa z AI:** napiš téma do spodního pole a AI vytvoří celou mapu.
- **AI → Nápady:** návrhy podtémat k vybranému tématu.
- **Rozdělit na kroky, Najít rizika, Uspořádat** mapu.
- **Volný pokyn** do spodního pole, např. „označ nejdůležitější úkoly prioritou 1“ nebo „přidej ke každé větvi termín v lednu“. AI umí přidávat, přejmenovávat, přesouvat i mazat témata a nastavovat značky, texty, termíny a odkazy (i víc odkazů na jednu kartu). Text karty AI doplňuje, nepřepisuje – pokud ji výslovně nepožádáš o přepsání.

### 7.3 Mapa z audia nebo videa

1. V Nastavení AI ulož i klíč **pro přepis** (OpenAI, nebo Gemini, které umí i obraz z videa). Pokud máš pro mapy stejného poskytovatele, stačí zaškrtnout „Použít stejný klíč“.
2. **AI → Z audia / videa** a vyber soubor.
3. Aplikace zjistí délku nahrávky a ukáže **odhad nákladů**: přepis, zpracování AI a celkem.
4. Vyber, jestli chceš novou mapu, nebo doplnit aktuální. Rozhodni, jestli se má nahrávka uložit jako příloha.
5. **Potvrdit a zpracovat.** Bez potvrzení se nic neodešle.
6. Přepis se uloží do tématu „Zdroj“. Na konci uvidíš skutečnou spotřebu.

Limity: OpenAI 25 MB, Gemini 18 MB. Delší nahrávku převeď do MP3 nebo M4A, případně rozděl.

Ceny pro odhad (výchozí: Claude Sonnet 5.5, Gemini 3.5 Flash, OpenAI gpt-4o-mini-transcribe) uprav v Nastavení AI podle ceníku svého modelu. Odhad je orientační, účtuje tvůj poskytovatel.

### 7.4 Spotřeba

Nastavení AI → **Moje spotřeba za 30 dní**: počet požadavků, tokeny, minuty přepisu a orientační cena.

## 8. Mapy, import a export

- **Záložky otevřených map:** jakmile otevřeš druhou mapu, objeví se pod pásem karet pruh se záložkami map, se kterými pracuješ. Klik přepne mapu (rozpracovaná se předtím uloží), ✕ záložku zavře (prostředním tlačítkem myši taky). Na telefonu je místo pruhu tlačítko s počtem map vedle názvu mapy. Záložky si pamatuje prohlížeč, maximálně 12.
- **Adresa mapy:** každá otevřená mapa má v adrese `?mapa=…`. Dáš si ji do oblíbených, nebo ji pošleš kolegovi, se kterým mapu sdílíš (bez sdílení ji neotevře). `Ctrl` + klik na dlaždici (nebo kolečkem myši) otevře mapu v nové záložce prohlížeče. Stejnou mapu ale neupravuj ve dvou záložkách najednou – aplikace na to upozorní, jinak by si změny přepisovaly.
- **Úvodní stránka → Kalendář:** okno s termíny ze všech tvých map po dnech (na telefonu jako seznam dní). Šipkami listuješ měsíci, **Dnes** skočí na aktuální měsíc. Zaškrtávátka **I sdílené mapy** a **I hotové** si aplikace pamatuje. Termín po splatnosti je červeně, hotový přeškrtnutý. Klik na termín otevře mapu a vybere téma (sbalené větve se rozbalí). Zamčené mapy v kalendáři nejsou – jejich obsah je zašifrovaný.
- **Úvodní stránka → dlaždice:** klik mapu otevře. Přes **⋯** změníš název, popis a ikonu (18 na výběr), přesuneš mapu do složky, zduplikuješ ji, exportuješ nebo smažeš (s potvrzením).
- **Složky:** nad dlaždicemi je řádek složek – *Všechny mapy*, tvoje složky a *Bez složky*. Novou složku založíš polem **Nová složka** (nebo rovnou v nabídce ⋯ → Přesunout do složky). Mapu do složky dáš přes **⋯ → Přesunout do složky**. U otevřené složky jde **Přejmenovat** a **Smazat složku** – smažeš jen složku, mapy zůstanou v *Bez složky*. Nová mapa založená uvnitř složky se do ní rovnou zařadí. Hledání prohledává vždy všechny složky. Složky jsou jen tvoje (uložené v tvém účtu) – můžeš do nich řadit i mapy, které ti někdo sdílí, a on to nevidí. Jedna mapa je vždy nejvýš v jedné složce.
- **⋯ → Duplikovat mapu:** vytvoří tvou vlastní kopii „… (kopie)“ i se všemi přílohami (zkopírují se, takže smazání jedné mapy druhé nevadí). Jde to i u mapy, kterou ti někdo sdílí. Zamčenou mapu duplikovat nejde – nejdřív zruš zámek.
- **Úvodní stránka → Nová mapa / Z AI / Z nahrávky:** prázdná mapa, mapa vygenerovaná AI nebo mapa z audia či videa.
- **Úvodní stránka → Import → Vložit text:** vlož osnovu z Notionu, Wordu, e-mailu nebo chatu s AI a klikni na **Vytvořit mapu z textu**. Lze vložit i JSON z exportu. Pravidla:
  - řádek začínající `#` = název mapy (nepovinný, použije se první),
  - řádek bez odsazení = hlavní téma (pokud je jen jeden, stane se kořenem mapy),
  - každé další odsazení (mezery nebo tabulátor) = o úroveň níž,
  - odrážky `-`, `*`, `•`, `–`, `1.`, `1)` a zaškrtávátka `[ ]` jsou nepovinné, dají se míchat a do textu tématu se nepřenesou,
  - prázdné řádky se ignorují.

  Ukázka (najdeš ji i v okně importu pod **Ukázka, jak má text vypadat**):

  ```text
  # Projekt nový web
  Web pro kavárnu
    Cíle
      Více rezervací
      Denní menu online
    Struktura webu
      - Úvod
      - Menu
        - Snídaně
        - Polední menu
      - Kontakt
    Harmonogram
      1. Brief s klientem
      2. Texty a fotky
      3. Spuštění
  ```

  **Odkud to vzít:** Notion (označ bloky → kopírovat, odrážkový seznam zachová odsazení), Word / Google Dokumenty (víceúrovňový seznam), e-mail nebo poznámky. ChatGPT / Claude požádej: *„Napiš to jako odrážkovou osnovu s odsazením, bez dalšího textu.“*

  Z vloženého textu se převezme jen struktura a názvy témat. Značky, štítky, termíny a poznámky přenese jen JSON z exportu.
- **Úvodní stránka → Import → soubor:** MindManager (`.mmap`, i starý `.mmp` z verzí 2002–X5), XMind (`.xmind`), FreeMind (`.mm`), OPML, Markdown (odrážky), JSON. Z MindManageru se převezmou témata, poznámky, priority, průběh, termíny, zodpovědní, odkazy, plovoucí témata a ikony, které odpovídají ikonám MindBranch (telefon, hodiny, obálka, vykřičník, otazník). Ze starého `.mmp` se převezmou názvy témat, struktura větví, plovoucí hlavní témata, poznámky a odkazy (odkazy `https` jako odkaz v kartě, starší `http` do textu tématu); značky, priority a formátování ne. Vložené přílohy, obrázky a vztahové čáry se nepřevádějí.
- **⋯ u dlaždice → Exportovat** (nebo v otevřené mapě Soubor → Export):
  - **Excel (.xlsx):** všechna témata jako tabulka – úroveň (téma odsazené podle úrovně), větev, nadřízené téma, priorita, průběh, od, termín, čas, zodpovědný, ikony, štítky, doplňující text a odkazy. Hlavička je ukotvená a se zapnutým filtrem, termíny jsou skutečná data.
  - **PDF:** mapa tak, jak ji vidíš (sbalené větve zůstanou sbalené; vždy ve světlém vzhledu), na stránku A4 nebo u velké mapy A3, a volitelně celá osnova na dalších stránkách (s texty, značkami a odkazy). Text v PDF je jako obrázek – nejde v něm vyhledávat ani kopírovat; na to slouží Excel nebo osnova.
  - **Osnova v Markdownu** (vložíš do Wordu, Notionu, e-mailu) nebo **JSON**.

## 8a. E-mail do mapy

Každá mapa může mít vlastní e-mailovou adresu, podobně jako kanál v Teams. Co na ni přepošleš, objeví se v mapě jako nová karta.

- **Soubor → E-mail do mapy** (nebo **⋯ u dlaždice → E-mail do mapy…**) → **Zapnout adresu mapy**. Adresa vypadá třeba `doma.hana.7k3x…@in.mindbranch.cz` – obsahuje název mapy a účtu, aby ji šlo poznat, a tajnou část na konci. Tlačítkem **Kopírovat** ji zkopíruješ, třeba do kontaktů nebo do pravidla pro přeposílání v Gmailu či Outlooku.
- Přeposlaný e-mail se v mapě objeví ve větvi **Příchozí e-maily** (když větev ještě neexistuje, založí se sama): **předmět** je název karty (bez „Fwd:“, „Re:“ apod.), **text e-mailu** je doplňující text a pod ním odesílatel a čas. Odkazy v textu jsou klikací.
- E-mail se do mapy přidá při jejím otevření (a když ji máš otevřenou, do dvou minut). Na úvodní stránce je u dlaždice vidět, kolik nových e-mailů čeká.
- **Kartu založí jen e-mail z adresy tvého účtu** (hlavní, nebo ověřená v *Můj účet → Další e-maily*) – nebo editora, se kterým mapu sdílíš. Cizí pošta i spam se zahodí. Kdyby se adresa dostala k někomu dalšímu, dej **Vyměnit adresu** (stará přestane fungovat), nebo **Vypnout adresu**.
- Adresa funguje i po přejmenování mapy. Nastavuje ji jen vlastník mapy. **Zamčená mapa** e-maily přijímat nemůže.
- Přílohy e-mailu se zatím nepřenášejí. Text se ukládá bez formátování, nejvýš 20 000 znaků. Nepřevzaté e-maily se po 30 dnech smažou.

## 8b. Sdílení a spolupráce

- **Sdílet** (ikona vpravo nahoře v otevřené mapě nebo ⋯ u dlaždice): zadej e-mail uživatele MindBranch a zvol *Může upravovat* nebo *Jen čtení*.
- Kdo má mapu otevřenou, vidí změny ostatních hned. Nahoře jsou kolečka s iniciálami lidí online, téma, na kterém zrovna pracují, má čárkovaný rámeček.
- Sdílené mapy uvidíš na úvodní stránce se štítkem „Sdílí …“. Přes ⋯ je můžeš opustit. Smazat je může jen vlastník.
- **Veřejný odkaz pro náhled** (v dialogu Sdílet, jen vlastník): mapu uvidí kdokoli s odkazem, i bez účtu – jen ke čtení, bez souborů z příloh. Odkaz můžeš zrušit nebo vyměnit (starý pak přestane platit).
- Krok zpět (Ctrl+Z) se po změně od kolegy vynuluje, aby se omylem nevrátila jeho práce.

## 8c. Zamčené mapy (ochrana heslem)

Pro mapy s citlivými údaji: **Soubor → Zámek** (nebo ⋯ u dlaždice → *Zámek heslem…*).

- Obsah mapy i nahrané soubory se zašifrují **přímo v tvém prohlížeči** (AES-256-GCM, klíč odvozený z hesla – PBKDF2, 600 000 iterací). Na server jde jen šifra. Bez hesla mapu nepřečte nikdo – ani správkyně aplikace, ani provozovatel serveru, ani AI.
- **Zapomeneš-li heslo, mapa je nenávratně ztracená.** Heslo se nikde neukládá a obnovit nejde – ani přes správkyni. Zamknutí proto vyžaduje potvrzení, že tomu rozumíš. Heslo (aspoň 10 znaků) si ulož do správce hesel.
- **Zamčenou mapu nejde sdílet** (ani veřejným odkazem) a **nefungují u ní funkce AI** (generování, nápady, úpravy, mapa z nahrávky do této mapy). Sdílenou mapu nejde zamknout – nejdřív zruš sdílení a veřejný odkaz.
- **Zámek můžeš kdykoli zrušit:** Soubor → Zámek → *Zrušit zámek*. Mapa i přílohy se uloží znovu nešifrovaně a sdílení i AI zase fungují. Ve stejném okně změníš heslo.
- Při otevření zamčené mapy (na dlaždici je 🔒) zadáš heslo. Aplikace si ho pamatuje jen do zavření nebo obnovení stránky.
- Název a popis mapy zůstávají viditelné, ať ji na úvodní stránce poznáš – nepiš do nich nic citlivého.
- V záloze účtu je zamčená mapa jako zašifrovaný `.json` (bez čitelné osnovy). Po obnově ji otevřeš původním heslem; její přílohy fungují, dokud existují v původní mapě.

## 9. Záloha účtu

**Úvodní stránka → Zálohovat vše** nebo účet → **Záloha účtu (ZIP)** stáhne jeden soubor se vším, co patří tobě (mapy, které ti někdo nasdílel, zálohuje jejich vlastník):

- `mapy/*.json`: kompletní mapy pro obnovu,
- `mapy/*.md`: čitelné osnovy,
- `prilohy/`: všechny nahrané soubory,
- `profil.json`, `nastaveni-ai.json`: nastavení (API klíče se z bezpečnostních důvodů nezálohují),
- `spotreba-ai.csv`: přehled AI požadavků za poslední rok.

**Úvodní stránka → Obnovit** nahraje mapy i přílohy zpět jako nové kopie, nic se nepřepíše. Zálohu uchovávej bezpečně, obsahuje všechna tvá data.

## 9a. Novinky a O aplikaci

- Po každé nové verzi se po přihlášení jednou ukáže **banner s novinkami**. **Zobrazit podrobnosti** otevře celý popis, **Přeskočit** nebo **✕** banner zavře – pro tuto verzi se už neukáže (pamatuje si to účet, platí na všech zařízeních).
- **Menu účtu → O aplikaci a novinky** (nebo Nápověda → *Co je nového*) ukáže popis všech verzí, které šly do provozu, nejnovější nahoře.

## 9b. Asistent nápovědy

Kulatá ikona s bublinou **vpravo dole** (nebo v **Nápovědě** tlačítko **Zeptej se asistenta**) otevře okno asistenta. Napiš dotaz k ovládání aplikace (třeba „Jak zamknu mapu heslem?“) nebo klikni na jeden z návrhů. Asistent odpovídá podle této příručky, česky a stručně, a na předchozí odpovědi můžeš navazovat.

- Asistent **nevidí tvoje mapy, soubory ani účet** a pomáhá jen s ovládáním aplikace. Na práci s obsahem mapy slouží AI funkce v záložce AI.
- Funguje bez vlastního API klíče, platí ho provozovatelka. Limit je **20 dotazů za 24 hodin**.
- Když odpověď neví, řekne to. Pak napiš správkyni (kontakt je v Ochraně osobních údajů).
- Text dotazu jde poskytovateli AI (Anthropic) bez tvého jména a e-mailu. Znění dotazů se 90 dní uchovává bez vazby na účet, aby šlo nápovědu zlepšovat.

## 9c. AI asistent v Claude (MCP)

Claude (a další AI asistenti, kteří umí MCP) se může připojit k tvému účtu a pracovat s mapami za tebe – třeba „přidej do mapy Stěhování úkoly z tohohle e-mailu“ nebo „co mě tento týden čeká?“.

- **Připojení:** Můj účet → *Připojené aplikace* → **Kopírovat** adresu. V Claude: Nastavení → Konektory → *Přidat vlastní konektor* → vlož adresu. Claude tě přesměruje na MindBranch: přihlas se a na stránce se souhlasem zkontroluj **jméno aplikace a adresu, kam se vrátíš**, a klikni na **Povolit přístup**.
- **Co asistent umí:** číst mapy (osnova, karty, termíny, hledání), přidávat, upravovat, přesouvat a mazat témata a zakládat nové mapy. Neumí číst zamčené mapy, stahovat soubory příloh, mazat celé mapy ani měnit sdílení a nastavení účtu.
- **Změny vidíš hned** v otevřené mapě. Každá má číslo změny a asistent ji umí **vrátit** – stačí ho požádat („vrať poslední změnu“).
- **Odebrání přístupu:** Můj účet → *Připojené aplikace* → **Odebrat přístup**. Asistent se k mapám okamžitě přestane dostat.
- U účtu s **dvoufázovým ověřením** po připojení zapni v Můj účet → *Připojené aplikace* u asistenta **Povolit i s dvoufázovým ověřením**. Asistent se přihlašuje bez kódu z ověřovací aplikace, takže bez tohoto povolení mu databáze mapy nevydá. Přepínač jde zapnout jen v MindBranch po přihlášení s kódem.

## 10. Časté otázky

**Vidí správkyně moje mapy?** V aplikaci ne – pravidla v databázi nemají pro správce výjimku a správkyně v aplikaci vidí jen e-mail, roli a datum přihlášení. Jako provozovatelka má ale technický přístup k databázi (stejně jako provozovatelé Miro, Notionu nebo Google Docs). Obsah map bez tvé žádosti nečte. Chceš-li jistotu, že mapu nepřečte nikdo, **zamkni ji heslem** (kapitola 8c).

**Kdo vidí moji mapu?** Jen ty, lidé, se kterými ji sdílíš, a kdokoli s veřejným odkazem, pokud jsi ho vytvořila. Sdílení i odkaz můžeš kdykoli zrušit.

**Kam jdou data, která posílám AI?** K tvému poskytovateli AI přes tvůj klíč, podle jeho podmínek.

**Claude po připojení hlásí dvoufázové ověření.** V Můj účet → Připojené aplikace zapni u Claude **Povolit i s dvoufázovým ověřením** a zkus to znovu.

**Proč nevidím AI funkce ani spodní pole pro pokyny?** Nemáš uložený klíč. Klikni na ikonku ✦ **vlevo dole** (nebo účet → **Nastavení AI**) a ulož klíč. Pole pro pokyny se pak dole objeví a ikonka zmizí.

**Funguje to na telefonu?** Ano, včetně přetahování (za úchyt ⋮⋮) a nahrávek z telefonu.

**Jde přílohu otevřít rovnou ve Wordu nebo Excelu bez stahování?** Ne – webová aplikace z bezpečnostních důvodů nemůže spouštět programy v počítači. Prohlížeč to ale umí za tebe: v Chrome nebo Edge po prvním stažení klikni u staženého souboru na ⋮ → *Vždy otevírat soubory tohoto typu*, ve Firefoxu nastav program v *Nastavení → Aplikace*. Příště se soubor po kliknutí otevře sám.

**Jde zvýraznit jen část textu tématu?** Ne, písmo (tučné, kurzíva, podtržení, zvýraznění) platí pro celé téma. Pro rychlou orientaci můžeš kombinovat zvýraznění s ikonami, štítky a prioritou.

**Můžu mít stejnou mapu otevřenou ve dvou záložkách prohlížeče?** Otevřít ano, ale upravuj ji jen v jedné – jinak si záložky změny navzájem přepíšou. Aplikace na to upozorní. Sdílené mapy se synchronizují živě.

**Jak dostanu mapu do Excelu nebo PDF?** Soubor → Export (nebo ⋯ u dlaždice → Exportovat) → Excel (.xlsx) nebo PDF.

**Jak pošlu e-mail do mapy?** Soubor → E-mail do mapy → Zapnout adresu mapy, adresu zkopíruj a přepošli na ni e-mail ze svého účtu. Objeví se ve větvi Příchozí e-maily.

**Můžu do mapy posílat i z pracovního e-mailu?** Ano: Můj účet → Další e-maily → přidej adresu a potvrď odkaz, který na ni přijde. Pak z ní e-maily do map projdou.

**Vidí ostatní moje složky?** Ne. Složky jsou jen tvoje, i když do nich dáš mapu, kterou ti někdo sdílí.

**Proč se `firma.cz` v textu nezměnila na odkaz?** Holá doména se záměrně nerozpoznává, aby z textu bez mezery za tečkou nevznikal odkaz omylem. Napiš `www.firma.cz` nebo `https://firma.cz`.
