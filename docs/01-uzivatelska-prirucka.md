# Uživatelská příručka

MindBranch je aplikace na myšlenkové mapy ve stylu MindManageru: témata se sama přeskupují, každé může mít kartu s textem, přílohami a termínem a s mapou pomáhá AI přes tvůj vlastní API klíč.

Stejné informace v kratší podobě najdeš přímo v aplikaci pod tlačítkem **?** nebo klávesou **F1**.

---

## 1. Přihlášení

> Nový účet dostane ukázkovou mapu **Začínáme s MindBranch** a na úvodní stránce průvodce **Jak začít** (4 kroky). Průvodce skryješ křížkem a vrátíš v Nápovědě.

- Do aplikace se dostaneš jen na pozvánku. Z e-mailu klikni na odkaz a nastav si heslo (aspoň 10 znaků).
- Příště se přihlásíš e-mailem a heslem, nebo si necháš poslat přihlašovací odkaz.
- **Pokračovat přes Google** (pokud ho správce zapnul): funguje jen pro Google účet se **stejným e-mailem, na který přišla pozvánka**. Pozvánku nejdřív přijmi (nastav heslo), pak už stačí Google.
- Zapomenuté heslo obnovíš odkazem na přihlašovací obrazovce.
- **Můj účet** (ikona účtu vpravo nahoře): změna hesla a e-mailu. Při změně e-mailu přijde potvrzení na starou i novou adresu – e-mail se změní, až potvrdíš oba odkazy.
- Na sdíleném počítači se vždy odhlas: ikona účtu vpravo nahoře → **Odhlásit**.

## 2. Obrazovka

- **Horní lišta:** název mapy (klikni a přepiš), stav ukládání, zpět/znovu, nápověda, účet.
- **Úvodní stránka (klik na logo):** všechny mapy jako dlaždice – ikona, název, popis a čas poslední úpravy. Vyhledávání (i bez diakritiky) a řazení podle data nebo názvu.
- **Pás karet (ribbon):** Domů, Značky, Návrh, Zobrazení, AI.
- **Plocha:** mapa. Tažením posouváš, kolečkem nebo dvěma prsty přibližuješ.
- **Dole:** pole pro pokyny AI.

## 3. Práce s mapou

| Akce | Jak |
|---|---|
| Nové podtéma | vyber téma → `Tab` (nebo `Insert`, Domů → Podtéma) |
| Nové téma vedle | `Enter` (Domů → Téma) |
| Přejmenovat | dvojklik, `F2`, mezerník, nebo rovnou začni psát |
| Smazat | `Delete` (smaže i celou větev) |
| Přesunout | přetáhni téma na jiné téma |
| Změnit pořadí | přetáhni téma do prázdného místa nad nebo pod sourozence |
| Sbalit větev | kolečko u tématu nebo Domů → Sbalit větev |
| Zpět / znovu | `Ctrl+Z` / `Ctrl+Y` |
| Pohyb | šipky |

Mapa se po každé změně sama uspořádá a ukládá se automaticky.

**Návrh:** rozvržení Mapa (do obou stran), Vpravo nebo Organigram a barva větve.
**Zobrazení → Úrovně:** jen hlavní větve, dvě úrovně nebo vše.

## 4. Značky

Na kartě **Značky**:

- **Priorita 1–3** (zkratka `Ctrl+1` až `Ctrl+3`),
- **Průběh úkolu** 0 %, 50 %, Hotovo,
- **Termín** otevře kartu tématu na datu.

## 5. Karta tématu

**Domů → Karta** otevře podrobnosti vybraného tématu:

- **Název a doplňující text.** V mapě je text schovaný. Šipkou u tématu kartu rozbalíš přímo v mapě a uvidíš celý text i přílohy.
- **Přílohy:** libovolný soubor do 50 MB (Word, Excel, PDF, obrázky, audio, video) nebo odkaz na OneDrive či Google Disk. Soubory jsou soukromé.
- **Termín:** datum, čas (nepovinný), délka, kdo zodpovídá. Po termínu se datum zbarví červeně.
- **Do kalendáře:** *Google Kalendář* a *Outlook 365* otevřou předvyplněnou událost. *Stáhnout .ics* vytvoří soubor pro Apple Kalendář a další kalendáře.
- **Upozornění** si nastavíš v kalendáři (použije se jeho výchozí). Aplikace sama e-maily ani notifikace neposílá.

- **Značky v kartě:** priorita a průběh jdou nastavit i přímo v kartě tématu.
- **Více témat najednou:** Ctrl (Mac: ⌘) + klik přidá téma do výběru; na telefonu zapni Domů → Vybrat více a klepej na témata. Karta pak nastaví značky a štítky všem vybraným.
- **Štítky:** v kartě tématu napiš štítek a stiskni Enter (víc najednou oddělíš čárkou). Klik na štítek zvýrazní v mapě všechna témata se stejným štítkem; přehled všech štítků s počty je v **Zobrazení → Štítek**. Filtr zrušíš křížkem v liště vlevo nahoře.

## 6. Zobrazení

Karta **Zobrazení**:

- **Mapa:** klasický pohled.
- **Osnova:** celá mapa jako odrážkový seznam. Klik otevře kartu.
- **Kalendář:** témata s termínem po dnech. Přetažením změníš datum, dole jsou témata bez termínu (přetáhni je do dne). Na telefonu se kalendář zobrazí jako seznam dní.
- **Priority:** nástěnka podle priority. Přetažením prioritu změníš.
- **Stav úkolů:** nástěnka Bez stavu / K udělání / Rozpracováno / Hotovo.
- **Matice priorit (Eisenhower):** důležité (priorita 1–2) × naléhavé (termín do 7 dnů).

Ve všech pohledech funguje filtr podle hlavní větve. Na telefonu se přetahuje za úchyt ⋮⋮.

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
- **Volný pokyn** do spodního pole, např. „označ nejdůležitější úkoly prioritou 1“ nebo „přidej ke každé větvi termín v lednu“. AI umí přidávat, přejmenovávat, přesouvat i mazat témata a nastavovat značky, texty a termíny.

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

- **Úvodní stránka → dlaždice:** klik mapu otevře. Přes **⋯** změníš název, popis a ikonu (18 na výběr), exportuješ nebo smažeš mapu (s potvrzením).
- **Úvodní stránka → Nová mapa / Z AI / Z nahrávky:** prázdná mapa, mapa vygenerovaná AI nebo mapa z audia či videa.
- **Úvodní stránka → Import → Vložit text:** vlož osnovu z Notionu, Wordu, e-mailu nebo chatu s AI. Každý řádek je téma, odsazení (mezery/tabulátor) nebo odrážky `-`, `*`, `1.` určují podúroveň, první nadpis `#` je název mapy. Lze vložit i JSON z exportu.
- **Úvodní stránka → Import → soubor:** MindManager (`.mmap`), XMind (`.xmind`), FreeMind (`.mm`), OPML, Markdown (odrážky), JSON. Z MindManageru se převezmou témata, poznámky, priority, průběh, termíny, zodpovědní, odkazy a plovoucí témata. Vložené přílohy, obrázky a vztahové čáry se nepřevádějí.
- **⋯ u dlaždice → Exportovat:** osnova v Markdownu (vložíš do Wordu, Notionu, e-mailu) nebo JSON.

## 8b. Sdílení a spolupráce

- **Sdílet** (ikona vpravo nahoře v otevřené mapě nebo ⋯ u dlaždice): zadej e-mail uživatele MindBranch a zvol *Může upravovat* nebo *Jen čtení*.
- Kdo má mapu otevřenou, vidí změny ostatních hned. Nahoře jsou kolečka s iniciálami lidí online, téma, na kterém zrovna pracují, má čárkovaný rámeček.
- Sdílené mapy uvidíš na úvodní stránce se štítkem „Sdílí …“. Přes ⋯ je můžeš opustit. Smazat je může jen vlastník.
- **Veřejný odkaz pro náhled** (v dialogu Sdílet, jen vlastník): mapu uvidí kdokoli s odkazem, i bez účtu – jen ke čtení, bez souborů z příloh. Odkaz můžeš zrušit nebo vyměnit (starý pak přestane platit).
- Krok zpět (Ctrl+Z) se po změně od kolegy vynuluje, aby se omylem nevrátila jeho práce.

## 9. Záloha účtu

**Úvodní stránka → Zálohovat vše** nebo účet → **Záloha účtu (ZIP)** stáhne jeden soubor se vším:

- `mapy/*.json`: kompletní mapy pro obnovu,
- `mapy/*.md`: čitelné osnovy,
- `prilohy/`: všechny nahrané soubory,
- `profil.json`, `nastaveni-ai.json`: nastavení (API klíče se z bezpečnostních důvodů nezálohují),
- `spotreba-ai.csv`: přehled AI požadavků za poslední rok.

**Úvodní stránka → Obnovit** nahraje mapy i přílohy zpět jako nové kopie, nic se nepřepíše. Zálohu uchovávej bezpečně, obsahuje všechna tvá data.

## 10. Časté otázky

**Vidí správkyně moje mapy?** Ne. Pravidla v databázi nemají pro správce výjimku. Správkyně vidí jen e-mail, roli a datum přihlášení.

**Kam jdou data, která posílám AI?** K tvému poskytovateli AI přes tvůj klíč, podle jeho podmínek.

**Proč nevidím AI funkce?** Nemáš uložený klíč. Spodní tlačítko „Nastavit AI“ tě dovede do nastavení.

**Funguje to na telefonu?** Ano, včetně přetahování (za úchyt ⋮⋮) a nahrávek z telefonu.
