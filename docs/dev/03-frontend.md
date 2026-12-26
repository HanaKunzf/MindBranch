# 3. Frontend

[← Rozcestník](../04-vyvojova-dokumentace.md)

Celá aplikace je v [`web/index.html`](../../web/index.html): `<style>` (design tokeny a komponenty), HTML kostra (hlavička, pás karet, plátno SVG, karta tématu, dialogy `.sheet`) a **jeden `<script>`**. Neexistuje build krok ani moduly – kód je rozdělený komentářovými sekcemi.

## 3.1 Mapa souboru

Pořadí sekcí ve skriptu (vyhledej `/* ---------- název`):

| Sekce | Obsah |
|---|---|
| *(začátek skriptu)* | přesměrování nepřihlášených na `o-aplikaci.html`, pomocné funkce (`$`, `esc`, `uid`, `mid`), ikony `I` a `ic()` |
| `state` | globální stav (`M`, `sel`, `T`, `view`, `undo/redo`), `newMap`, `addNode`, šablona ukázkové mapy `SAMPLE_TREE` + `sampleMap()`, barvy větví |
| `measure + layout` | měření textu (canvas), styly úrovní `ST`, rozvržení `layout()` – mapa do stran, vpravo, organigram |
| `render` | vykreslení SVG (`renderStructure`), spojnice, značky, štítky, karty v mapě, animace (`animate`) |
| `view` | posun a zoom plátna, `fit()`, `ensureVisible()` |
| `history + mutations` | `KEYS`, `strip()`, `snap()/restore()`, `commit()`, `changed()`, přidání/přesun/mazání uzlů, výběr (`select`, `togglePick`, `MULTI`) |
| `inline edit` | editace názvu přímo v mapě (`startEdit`, `endEdit`) |
| `pointer` | klik, dvojklik, přetahování uzlů a plátna, pinch zoom |
| `keyboard` | klávesové zkratky mapy |
| `ribbon` | definice pásu karet `RIB`, `renderRibbon`, stav tlačítek `isOn` |
| `topic card pane` | karta `#props` (`syncProps`, ukládání polí `saveField`, přílohy, odkazy) |
| `štítky` | štítky v kartě, filtr podle štítku (`TAGF`, `tagDim`, `#tagMenu`) |
| `calendar` | `calTimes`, odkazy do Google / Outlook kalendáře |
| `agenda` | přehled termínů |
| `AI` | `say()`, `ask()`, generování mapy, nápady, operace nad mapou (`aiOps`) |
| `úvodní stránka` | dlaždice map (`showHome`, `renderHome`), ikony `MICONS`, menu dlaždice, průvodce „Jak začít“ |
| `views` | zobrazení Osnova, Kalendář, Priority, Stav úkolů, Matice, společné přetahování (`vd`) |
| `Gantt a časová osa` | `spans()`, `vGantt()`, `vTimeline()`, měřítko, přetahování pruhů (`gd`) |
| `backend (Supabase)` | `makeSupabaseBE(cfg)` – jediné místo, které zná Supabase |
| `saving` | `pack()`, `scheduleSave()`, `flush()` |
| `sdílení a živá spolupráce` | `isShared`, `RO`, `diffFrom`, `applyRemote`, Realtime, dialog Sdílet, veřejný odkaz, `openMap` |
| `auth` | přihlašovací obrazovka, nastavení hesla, Můj účet, `startApp()` |
| `AI settings` | Nastavení AI, ceny pro odhad `PRICE_DEF`, přehled spotřeby |
| `admin` | Uživatelé a pozvánky, žádosti o pozvánku |
| `audio/video → mapa` | odhad nákladů, přepis, vytvoření mapy |
| `záloha a obnova účtu` | ZIP export a import |
| `.ics` | export události |
| `import` | MindManager, XMind, FreeMind, OPML, Markdown / text, JSON |
| `boot` | inicializace, veřejný náhled `startView()`, `window.__mm` (pro testy) |

## 3.2 Globální stav

| Proměnná | Význam |
|---|---|
| `M` | otevřená mapa `{id, title, description, icon, root, layout, nodes, role, shareCount, updated}` |
| `sel` | ID vybraného tématu; `MULTI` = `Set` při výběru více, `PICK` = režim „Vybrat více“ (dotyk) |
| `T` | vypočtené pozice uzlů `{x, y, dir}`; `cur` = aktuální animované pozice |
| `view` | posun a zoom plátna `{x, y, k}` |
| `undo`, `redo` | pole JSON snapshotů (max. 100) |
| `VIEW` | aktivní zobrazení (`map`, `outline`, `cal`, `gantt`, `timeline`, `prio`, `board`, `matrix`) |
| `TAGF`, `TAGG` | aktivní podmínky filtru (pole) a tytéž podmínky seskupené po druzích |
| `LATE` | neuložené změny map, které už nejsou otevřené (fronta úloh) |
| `HOME`, `homeList` | úvodní stránka zobrazena / seznam map |
| `ME`, `PROFILE`, `AIS` | přihlášený uživatel, profil (role, prefs), metadata nastavení AI |
| `SAVED`, `SENT`, `LIVE`, `PEERS` | stav uložení a vysílání sdílené mapy, Realtime kanál, lidé online |
| `TL` | nastavení Ganttu / časové osy `{scale, all, sx}` |

`localStorage`: `mm.view` (poslední zobrazení), `mm.tlScale` (měřítko Ganttu), `mm.last` (poslední mapa), `mb.tabs.<uživatel>` (záložky otevřených map `[{id, t}]`, max. 12 – `loadTabs`, `tabOpen`, `tabClose`, `renderTabs`; adresa `?mapa=<id>` přes `setUrl()` / `openWanted()`, zálohovaná v `sessionStorage mb.want` kvůli přihlášení přes Google; `BroadcastChannel('mb-tabs')` upozorní na stejnou nesdílenou mapu ve dvou záložkách), `mb.v.<mapa>` (pohled mapy `{x,y,k,t}` – `restoreView()` při otevření, jinak `fit()`; max. 200 map, nejstarší se mažou), klíč relace Supabase `sb-<ref>-auth-token`. Uživatelské preference (ceny AI, skrytý průvodce) jsou v `profiles.prefs` (`prices`, `onboardDone`).

## 3.3 Životní cyklus

```
boot → BE.init() → (bez relace) showAuth → přihlášení → startApp()
startApp → getProfile → loadAiSettings → listMaps → [žádná mapa a !prefs.sampleSeeded: sampleMap + flush (záloha – ukázku jinak zakládá server)] → showHome
dlaždice → openMapById → BE.loadMap → openMap(m) → refresh(true) + fit() [+ startLive při sdílení]
úprava → commit(fn) → changed() → refresh() + scheduleSave() + scheduleBroadcast()
```

`refresh()` = `measureAll()` → `layout()` → `animate()` → `syncUI()` (+ `renderView()` mimo mapu).

## 3.4 Datový model mapy

Mapa se ukládá jako `maps.data = {root, nodes}`; ostatní metadata jsou sloupce tabulky (`title`, `description`, `icon`, `layout`).

```json
{ "root": "r1", "nodes": {
  "r1": { "id": "r1", "text": "Projekt", "parent": null, "children": ["a1"] },
  "a1": { "id": "a1", "text": "Fáze 1", "parent": "r1", "children": [], "side": "r",
          "priority": 1, "progress": 50, "start": "2027-01-10", "due": "2027-01-31",
          "time": "09:00", "dur": 60, "who": "Hana", "tags": ["EHS"], "desc": "…",
          "files": [{ "kind": "file", "path": "<uid>/<mapa>/ab12cd34-smlouva.pdf", "name": "Smlouva.pdf", "type": "application/pdf", "size": 12345 },
                    { "kind": "link", "url": "https://…", "name": "Disk" }],
          "open": true, "collapsed": false, "color": "#2f6fd0" } } }
```

| Pole | Typ | Význam |
|---|---|---|
| `id`, `text`, `parent`, `children` | povinné | struktura stromu (ploché uložení) |
| `side` | `'l'` / `'r'` | strana hlavní větve v rozvržení Mapa |
| `color` | hex | vlastní barva větve (jinak paleta `PAL` podle pořadí) |
| `collapsed` | bool | sbalená větev |
| `open` | bool | karta rozbalená přímo v mapě |
| `priority` | 1–3 | značka priority |
| `progress` | 0 / 50 / 100 (AI zaokrouhluje na 25) | průběh úkolu |
| `icons` | pole z `phone`, `wait`, `mail`, `alert`, `question` (pořadí podle `MKI`) | ikony; `iconsOf(n)` vrací jen platné, `setIcon(k)` přepíná u výběru, filtr `TAGF='§<k>'`; import mapuje ikony MindManageru/FreeMindu přes `iconFrom()` |
| `fmt` | `{b, i, u, hl}` | formát celého tématu: tučné, kurzíva, podtržení (1), zvýraznění `hl` = klíč palety `HL` (`y`, `g`, `b`, `p`, `o`). `fmtOf(n)` vrací jen platné hodnoty, `setFmt(k, v)` mění výběr (`targets()`); prázdný objekt se maže. Měření (`measure`) počítá s tučným a kurzívou, zvýraznění = `rect.hl` pod každým řádkem textu |
| `desc` | text | doplňující text (max ~4 000 znaků z AI) |
| `files` | pole | přílohy (`kind: file` s cestou ve Storage, nebo `kind: link`) |
| `start` | `YYYY-MM-DD` | začátek úkolu (Gantt, časová osa, vícedenní událost v kalendáři) |
| `due` | `YYYY-MM-DD` | konec / termín |
| `time`, `dur` | `HH:MM`, minuty | čas a délka události (jen s `due`) |
| `who` | text | zodpovědná osoba |
| `tags` | pole řetězců (max. 10, á 30 znaků) | štítky |
| `remind`, `gcal` | – | **zastaralé**, ponechané kvůli starým datům (připomínky byly zrušeny; `gcal` se při přesunu termínu maže) |
| `_…` | – | runtime hodnoty z měření (`_l`, `_w`, …), **neukládají se** |

**Ukládá se jen to, co je v `KEYS`** – `strip()` vybere `id/text/parent/children` + klíče z `KEYS`, prázdné hodnoty vynechá. Štítky normalizuje na řetězce (`tagStr`); `fixTags()` při otevření mapy opraví případná starší poškozená data.

## 3.5 Vykreslování mapy

1. **Měření** (`measure(id)`): typ tvaru podle hloubky (`root` / `box` / `line`, v organigramu vždy `box`), zalomení textu na canvasu (`wrapText`), šířka značek a ikon, výška včetně rozbalené karty (`CW = 320` px).
2. **Rozvržení** (`layout()`): `stack()` skládá podstromy svisle podle jejich výšky `shOf()`, v rozvržení Mapa rozdělí hlavní větve na stranu `l`/`r`; organigram (`orgPlace`) skládá vodorovně podle `swOf()`. Výsledek je v `T`.
3. **Kreslení** (`renderStructure`): SVG skupiny `#edges` (Bézierovy křivky) a `#nodes` (obdélníky, text, značky, meta řádek s termínem a štítky, ikona karty). Peer výběr (`PEERSEL`) = čárkovaný rámeček.
4. **Animace** (`animate`): interpolace z `cur` do `T` (vypnuto při `instant`).

Plátno se ovládá tažením, kolečkem a pinch zoomem; `fit()` vycentruje celou mapu, `ensureVisible(id)` posune mapu tak, aby téma nebylo pod kartou.

## 3.6 Úpravy, historie, práva

- `commit(fn)`: když je mapa jen ke čtení (`RO()` = role `viewer` nebo veřejný náhled), zobrazí hlášku a nic neprovede. Jinak uloží snapshot do `undo`, provede `fn`, zavolá `changed()`.
- `snap()` = `JSON.stringify` titulku, rozvržení a `strip(nodes)`; `restore()` vrací stav pro undo/redo.
- Po vzdálené změně ve sdílené mapě se `undo/redo` maže (`applyRemote`), aby uživatel omylem nevrátil práci kolegy.
- Hromadné operace (značky, štítky) pracují s `targets()` = `MULTI` nebo `sel`.

## 3.7 Pás karet (`RIB`)

`RIB` je objekt `{'Karta': [[název skupiny, [[ikona, popisek, akce, potřebuje výběr (1/0), klíč stavu]]]]}`. `renderRibbon()` z něj generuje tlačítka; `isOn(klíč)` určuje zvýraznění (`v:<view>` pro zobrazení, `map/right/org` pro rozvržení, `tagf`, `pick`). Novou akci přidáš řádkem v `RIB` a případně ikonou v `I`.

**Filtr:** `setTagF(podmínka | pole | null)`, `togTagF(podmínka)`. `fKind()` určí druh (`¶p`, `¶s`, `§`, `#`), `hasTagF(id)` = v každém druhu aspoň jedna shoda. Kalendář, nástěnky a matice berou témata přes `fpass()`, osnova, Gantt a časová osa ostatní ztlumí (`tdim`).

**Pořadí sourozenců:** `moveSib(-1 | 1)`; v rozvržení Mindmapa se u hlavních větví počítá každá strana zvlášť. **Velké první písmeno:** `capFirst(nový, starý)` v `endEdit` a u `#pName`.

## 3.8 Zobrazení

Všechna zobrazení renderuje `renderView()` do `#vw` (překryv přes plátno). Hlavička `vHead()` obsahuje název, ovládací prvky a filtr větve (`vFilter`). Filtr štítku přidává třídy `tdim` / `thide`.

| VIEW | Funkce | Interakce |
|---|---|---|
| `outline` | `vOutline` | sbalování větví, klik = karta |
| `cal` | `vCal` | měsíční mřížka (mobil: seznam dní), přetažení mezi dny / do „Bez termínu“ (`vDrop`) |
| `gantt` | `vGantt` | pruhy, milníky, souhrnné čáry, měřítko, přetahování a změna délky |
| `timeline` | `vTimeline` | řádky podle hlavních větví, skládání překryvů, stejné přetahování |
| `prio`, `board` | `vBoard` | nástěnky podle priority / průběhu, přetažení mezi sloupci |
| `matrix` | `vMatrix` | Eisenhowerova matice (důležité = P1–2, naléhavé = termín ≤ 7 dnů) |

Přetahování v kalendáři a na nástěnkách: `pointerdown` na `.it` → ghost element → `data-drop` cíl → `vDrop(spec, id)`; na dotyku jen za úchyt `.gr`.

### Gantt a časová osa – detail
- `ownSpan(n)`: interval tématu ve dnech od epochy (`dnum`) – `start..due`; jen `due` = milník (`ms: true`); jen `start` = jednodenní pruh.
- `spans()`: pro každý uzel `own`, `kids` (rozsah potomků) a `sum` (sjednocení). Nadřazené téma bez vlastních dat se kreslí jen jako souhrnná čára `.gsum`, s vlastními daty pruh + tenká čára rozsahu podúkolů pod ním.
- `rangeOf()` přidá okraje podle měřítka a vždy zahrne dnešek; v týdenním a měsíčním měřítku zarovná začátek na pondělí.
- Měřítko `TSC = {day: 34, week: 14, month: 4}` px na den; hlavička `tlScaleHtml()` (měsíce + dny nebo týdny s ISO číslem týdne), víkendy jako `repeating-linear-gradient`, dnešek `.tlt`.
- Přetahování (`gDown/gMove/gUp`): myš = celý pruh (`move`) nebo okraj (`s` / `e`); dotyk jen okraje (aby šlo posouvat obsah). Změna se zapíše jedním `commit()` (undo funguje); když se začátek rovná konci, `start` se smaže (z pruhu je milník).
- Časová osa: pro každou hlavní větev sbírá **nejvyšší** potomky s vlastními daty (pod tématem s daty už nesestupuje – podúkoly ukazuje Gantt), seřadí je a hladovým algoritmem rozmístí do řádků (šířka včetně odhadu popisku `7 px × znak`).
- Pozice vodorovného posunu se drží v `TL.sx`, při změně měřítka se vycentruje na dnešek.

## 3.9 Karta tématu

`syncProps()` plní pole z vybraného uzlu (nepřepisuje pole, které má fokus). Každé pole má `saveField(selektor, klíč, transformace)` → `setProp` → `commit`. Hromadný režim (`#props.multi`) skryje vše kromě prvků s třídou `.keep` (značky, štítky). Přílohy: `BE.upload` → cesta `<uid>/<mapa>/<8 znaků uuid>-<bezpečný název>`, zobrazení přes `BE.signedUrl` (cache 55 min).

## 3.10 Backend rozhraní `BE`

Frontend komunikuje se serverem **výhradně** přes objekt `BE`. V produkci ho vytvoří `makeSupabaseBE(CFG)`, v testech ho nahradí `window.__MM_BACKEND`. Při přidání metody ji doplň i do mocku v `test/e2e_prod.py`.

| Metoda | Implementace (Supabase) | Poznámka |
|---|---|---|
| `init(onChange)` | načte supabase-js, `createClient`, `onAuthStateChange` | vrací `{id, email}` nebo `null` |
| `signIn`, `magic`, `reset`, `setPassword`, `changeEmail`, `google`, `signOut` | `sb.auth.*` | magic link s `shouldCreateUser: false`; redirect na aktuální adresu |
| `providers()` | `GET /auth/v1/settings` | zjistí zapnuté OAuth poskytovatele |
| `signInMethods()` | `session.user.identities` | např. `['email','google']` |
| `getProfile()`, `savePrefs(prefs)` | `profiles` | |
| `listMaps()` | `maps` (500 nejnovějších) + RPC `my_map_access` | doplní `role`, `owner_email`, `share_count` |
| `loadMap(id)` | `maps` + RPC `map_role`, `list_map_shares` | |
| `saveMap(m)` | `upsert` do `maps` | jen vlastní mapy |
| `updateMapMeta(id, {title, description, icon})` | `update maps` | |
| `patchMap(id, up, del, meta)` | RPC `apply_map_patch` | sdílené mapy |
| `deleteMap(id)` | smaže soubory složky mapy + řádek | |
| `listShares`, `share`, `unshare` | RPC `list_map_shares`, `share_map`, `unshare_map` | `share` vrací `ok` / `not_found` / `self` |
| `getLink`, `createLink`, `deleteLink` | RPC `get_map_link`, `create_map_link`, `delete_map_link` | |
| `publicMap(token)` | anon klient, RPC `public_map` | bez relace |
| `live(id, {patch, presence, status})` | `sb.channel('map:'+id, {private: true})` | vrací `{send, track, close}` |
| `upload(file, mapId)`, `downloadFile`, `removeFile`, `signedUrl` | Storage bucket `attachments` | |
| `aiSettings()` | RPC `get_my_ai_settings` | jen metadata, nikdy klíč |
| `saveKey(b)`, `ai(prompt, o)`, `transcribe(b)` | `POST /functions/v1/api/<route>` | JWT v hlavičce |
| `admin(b)` | `api/admin-users`, nebo `public/admin-requests` pro akce `requests` / `decide-request` | |
| `usage(days)` | `ai_usage` | přehled spotřeby |

Chyby se vyhazují jako `{code, message}` s českou hláškou; volající je zobrazí přes `say()`.

## 3.11 Ukládání

- `scheduleSave()` (900 ms) → `flush()` → `saveOnce()`. Uložená nezamčená mapa posílá jen rozdíl (`diffFrom(SAVED)` → `BE.patchMap`), nová a zamčená mapa jde celá (`BE.saveMap`). Čtenář neukládá.
- `flush()` vrací slib `saveP`, který doběhne až po uložení všeho, co mezitím přibylo (`dirty`).
- **Při chybě** svítí „Neuloženo!“ a `saveT` drží další pokus za 5 s, takže mapa se dál bere jako neuložená (`unsaved()`), `beforeunload` varuje a otevření jiné mapy nejdřív uloží.
- **Odchod z mapy** (`saveNow()` v `openMap`): rozdíl převezme úloha `saveJob()` ve frontě `LATE`. `runLate()` ji zkouší v pořadí po mapách každých 5 s a hned po události `online`. Mapa s čekající úlohou se neotevře ve staré podobě ze serveru. Ztracené oprávnění (`42501`) se neopakuje.
- Fronta je jen v paměti – zavření okna přes varování změny zahodí. Trvalé uložení v zařízení je další etapa (práce offline).

## 3.12 Živá spolupráce (protokol)

Kanál se otevírá pro každou nezamčenou uloženou mapu (`collab()`), nejen pro sdílenou – stejný protokol používá i funkce `mcp` (broadcast `patch` po zápisu agenta) a druhá záložka se stejnou mapou.

- Kanál: `map:<uuid>`, soukromý (`config.private = true`), RLS na `realtime.messages` pustí jen uživatele s rolí k mapě; vysílat (`broadcast`) smí jen `owner` a `editor`.
- Zpráva `broadcast` / event `patch`: `{map, up: {id: uzel}, del: [id], meta: {title?, layout?}}`, odesílá se 150 ms po změně jako rozdíl proti `SENT`.
- Presence: klíč = ID uživatele, stav `{uid, email, sel}`; `renderPeers()` kreslí avatary, `PEERSEL` rámečky vybraných témat.
- `applyRemote()` aplikuje rozdíl, opraví strom (`repairTree()` – osiřelé uzly pod kořen, duplicity pryč), aktualizuje `SAVED/SENT` a vymaže undo.
- Při znovupřipojení (`status` → `SUBSCRIBED` po výpadku) a při návratu na kartu (`visibilitychange`) proběhne `resync()` proti DB.
- Konflikty: poslední zápis daného uzlu vyhrává (server slučuje `nodes || upserts`). Struktura `children` je součástí uzlu rodiče, proto souběžné přidání pod stejného rodiče může jeden přírůstek „schovat“ – `repairTree()` ho vrátí pod rodiče podle `parent`.

## 3.13 AI ve frontendu

- `ask(prompt)` volá `BE.ai` a z odpovědi vytáhne první JSON objekt (`parseJSON`).
- **Nová mapa** (`aiGenerate`): očekává `{root, children:[{text, children}]}`, max. 8 položek na úroveň, 3 úrovně.
- **Nápady** (`aiExpand`): `{items: [..]}` pod vybrané téma.
- **Operace** (`aiOps`): mapa se pošle jako osnova s ID (`outline()`), AI vrátí `{message, ops:[…]}`:

| op | pole | efekt |
|---|---|---|
| `add` | `parent`, `text`, `ref?` | nové téma (`ref` lze použít jako rodiče v dalších operacích) |
| `rename` | `id`, `text` | přejmenování |
| `delete` | `id` | smazání větve (ne kořene) |
| `move` | `id`, `parent` | přesun |
| `mark` | `id`, `priority?`, `progress?`, `icons?`, `text_more?`, `start?`, `due?`, `time?`, `who?` | značky, ikony, text, termíny |

Max. 100 operací v jednom `commit()` (jedno undo). Prompty jsou anglicky s pravidlem „odpovídej jazykem mapy“.

## 3.14 Import, export, záloha

| Formát | Funkce | Co se převezme |
|---|---|---|
| Text / Markdown (vložení nebo `.md`/`.txt`) | `fromMd` | struktura podle odsazení (tab = 4 mezery) a odrážek `- * + • – ◦ ▪ 1. 1) [ ]`, první `#` nadpis = název; jeden nejméně odsazený řádek = kořen |
| JSON | v `importFile` / `#bImp` | celá mapa (nové ID) |
| MindManager `.mmap` | `parseMMAP` (ZIP → `Document.xml`) | témata, poznámky, priorita, průběh, `StartDate` → `start`, `DueDate` → `due`, zdroje → `who`, odkazy, plovoucí témata pod kořen |
| XMind `.xmind` | `parseXMind` / `parseXMindXml` | témata, poznámky |
| FreeMind `.mm`, OPML | `parseFreeMind`, `parseOPML` | témata, poznámky |
| MindManager 2002–X5 `.mmp` | `parseMMP` (async, `TextDecoder("windows-1250")`, `DecompressionStream("deflate")`) | centrální téma = CString za `32 FF 33` v hlavičce před prvním tématem, počet hlavních témat = WORD po `FF` těsně před prvním tématem; binární serializace MFC: témata = objekty `TopicC`/`ItemC` (značka třídy, bajt `0x33`, CString), počet potomků = WORD po `0x00 0xFF` před prvním potomkem, odkaz = CString za `0x32`, poznámka prostá (do značky `~`!@#…TeCfMt`) nebo zlib za `dule\x0f\0\0\0`; plovoucí `TopicC` pod kořen; název mapy z hlavičky. Testovací soubor generuje `test/fixtures/make_mmp.py`. |

**Novinky** – `web/novinky.js` (`window.MB_RELEASES`) generuje `node tools/novinky.mjs` z `CHANGELOG.md`: jen sekce `## vX.Y.Z – datum` (bez „rozpracováno“ a „Provoz“), vynechá technické řádky (`DB:`, `Server:`, `Funkce:`, `Dokumentace`, `Bez změn`, řádky s názvem migrace). `maybeShowNews` po startu porovná `prefs.seenVer` (záloha `localStorage mb.seenVer`) s poslední verzí a ukáže `#nwBanner` s body všech neviděných verzí; úplně nový účet (bez prohlídky, průvodce a s ≤ 1 mapou) jen tiše uloží aktuální verzi. `openAbout` → `#aboutSheet` se všemi verzemi.

**E-mail do mapy** – `#inboxSheet` (`openInbox`, `BE.inboxGet/inboxToken/inboxDisable`), adresa `inboxAddress(název mapy, účet, token)` – stejný formát jako `_shared/inbound.ts`. `pullInbox` (otevření mapy, návrat do okna, každé 2 min; ne u zamčené mapy a jen pro čtení) zavolá `take_inbox_items` a založí karty ve větvi `Příchozí e-maily` (vytvoří ji s ikonou obálky), hned uloží. Úvodní stránka: `loadInboxCounts` → odznak na dlaždici.

**Export Excel / PDF** – `exportXlsx` sestaví .xlsx ručně přes JSZip (inline řetězce, styly: hlavička, datum `d.m.yyyy`, odsazení 1–6 podle úrovně, zalamování textu; ukotvená hlavička, autofiltr). `exportPdf` načte jsPDF 2.5.1 z cdnjs (`loadJsPDF`), `mapCanvas` zkopíruje `#svg` s vypočtenými styly (CSS proměnné a `light-dark()` v obrázku SVG nefungují) dočasně ve světlém vzhledu a bez výběru, vykreslí do canvasu (max. 4200 px) a vloží jako obrázek; hlavička a osnova (`outlinePages`, A4 150 dpi) se kreslí do canvasu, protože standardní písma jsPDF neumí češtinu.

**Duplikace** – `dupNode(id,deep)` / `cloneNode` (přes `strip`, nová ID, kopie hned za originálem, přílohy sdílí stejný soubor v úložišti), `dupAsk` nabídka `#dupMenu`. `dupMap(id)` – nová mapa `… (kopie)`, přílohy se stáhnou a nahrají znovu pod nové ID mapy (`BE.deleteMap` maže složku `<uživatel>/<mapa>`); zamčené mapy odmítne.

**Složky** – `PROFILE.prefs.folders = [{id,n}]`, `PROFILE.prefs.mf = {mapId: folderId}` (per uživatel, uloženo přes `BE.savePrefs`; limit sloupce `prefs` je 20 kB ≈ stovky map). `saveFolders` při každém uložení vyhodí přiřazení neexistujících map a složek. Vybraná složka v `localStorage` `mb.folder`. UI: `foldersHtml`/`bindFolders`, `openFolderMenu` (⋯ → Přesunout do složky).

**Klikací odkazy** – `linksIn(text)` (regex `LK_RE`: jen `http(s)://…` a `www.…`; před `www` nesmí být `@`, písmeno ani tečka; koncová interpunkce se ořízne, závorka jen když je nepárová; validace přes `new URL`, chybějící schéma → `https://`). `nodeLinks(n)` sloučí odkazy z názvu, textu a příloh typu link (bez duplicit), `measure` přidá šířku ikonky (`_lkw`), render kreslí `<g class="lk" data-lk>`; pointer režim `lk` → `openNodeLinks` (1 odkaz = `window.open(…,'noopener,noreferrer')`, víc = `#lkMenu`). Řádky příloh v rozbalené kartě `<g class="lkf" data-u>` (režim `lkf`). Seznamové pohledy: `.lki` v `itemHTML` (klik zachycen v capture fázi, aby neotevřel téma). Karta: `#pDescView` (`linkifyHtml`, `descMode`, `editDesc`) – zobrazení textu s odkazy, úprava v `#pDesc` po kliknutí mimo odkaz nebo na `#pDescEd`. Rozbalená karta v mapě: `descLine` obalí části odkazů do `<tspan class="lkt" data-u>` (i zalomené adresy), pointer režim `lkf`. AI (`aiOps`, op `mark`): `links[]` přidá odkazy jako přílohy-odkazy bez duplicit, `text_add` doplní text; `outline()` posílá AI i existující odkazy. `safeUrl` povoluje `http` i `https`. Holá doména záměrně ne (riziko odkazu z „věty.Další“).

Export: Markdown osnova (`mdOf` – značky, štítky, `od`/`do`, text, odkazy) a JSON (`pack`). `.ics` pro jednotlivé téma (`icsFor`, vícedenní celodenní událost při `start < due`).

**Záloha účtu** (`backupAccount`) – ZIP: `manifest.json` (`format: mindbranch-backup`, `version: 1`), `mapy/<název>.json` + `.md` (jen mapy, kde je uživatel vlastník), `prilohy/<mapa>/<soubor>`, `profil.json`, `nastaveni-ai.json` (bez klíčů), `spotreba-ai.csv`, `CTI-ME.txt`. **Obnova** (`restoreBackup`) vytvoří kopie map s novými ID a nahraje přílohy znovu.

## 3.14b Zamčené mapy (modul `lk*`)

- `LOCKS: Map<mapId, {dek, meta}>` – odemčené klíče jen v paměti. `M.lock` = mapa je zamčená.
- `lkWrap(pw, dek)` / `lkUnwrap(pw, meta)` – PBKDF2-SHA256 (`LK_ITER = 600000`) → KEK, `wrapKey` AES-GCM. `lkSealMap(id, root, nodes)` → `{v, kdf, iter, salt, wiv, wk, iv, ct}`; `lkOpenMap(enc, pw)` → `{root, nodes, dek}`.
- Přílohy: `lkEncFile` / `lkDecFile` (`[IV 12 B][šifra]`), záznam souboru `enc:true`, cesta s `.enc`; `openEncFile(f, okno)` stáhne, dešifruje a otevře `blob:`. `lkConvertFiles(toEnc, dek)` při zamčení / odemčení přešifruje všechny přílohy a vrátí staré cesty ke smazání.
- Ukládání: `flush` i `saveNow` u zamčené mapy volají `lkSealMap` – **nikdy neukládej `pack(M)` zamčené mapy přímo**. `BE.saveMap` posílá `data: {enc}`.
- Otevření: `openMapById` → cache v `LOCKS`, jinak `askUnlock(m)` (Promise nad `#unlockSheet`); zrušení vrátí na úvodní stránku.
- Blokace: `lockBlock(co)` v `ask()` (všechna AI), `runMedia` (mimo režim `new`), `openShare`. Zamknout nejde mapu se sdílením nebo veřejným odkazem (kontrola v UI i v DB).
- UI: `openLock()` → `#lockSheet` (`#lkOn` zamknout, `#lkOff` změnit heslo / odemknout dvojklikem). Záloha ukládá zamčené mapy jako šifru (`locked_maps` v manifestu).

## 3.14c Dvoufázové ověření

- `BE.mfaState()` → `{factors, current, next}`, `mfaEnroll()` (smaže neověřené faktory, vrátí QR + secret), `mfaVerify(factorId, code)`, `mfaUnenroll(factorId)`.
- `startApp`: když `next === 'aal2'` a `current !== 'aal2'`, zobrazí `showAuth('mfa')` (formulář `#fMfa`) a aplikaci pustí až po ověření.
- Můj účet: `render2fa()`, sekce `#ac2…`. Správa uživatelů: štítek „2FA“ a tlačítko *Zrušit 2FA* (`admin-users` / `mfa-reset`).

## 3.14d Vzhled a prohlídka

- **Vzhled:** `theme.js` (v `<head>` všech stránek) nastaví `data-theme` na `<html>` z `localStorage['mb.theme']` (`system` = atribut chybí). CSS používá `color-scheme` + `light-dark()`. V aplikaci `applyTheme(t, save)` – uloží i do `profiles.prefs.theme`; přepínač v menu účtu (`#amTheme`) a v Můj účet (`[name=acTheme]`). Na webu tlačítko `[data-theme-toggle]`.
- **Prohlídka:** pole `TOUR` (krok = `{t, d, tab?, sel?, view?, before?}`), `startTour` / `showStep` / `endTour`. Zvýraznění `#tourSpot`, bublina `#tourBub`, klávesy Esc / šipky. Nabídka `#tourOffer` jednou za relaci (`sessionStorage['mb.tourAsked']`) v ukázkové mapě, dokud není `prefs.tourDone`. Znovu: Nápověda → *Spustit prohlídku aplikace*.
- **Onboarding:** karty `li.clk[data-onb]` (`tour`, `sample`, `ai`, `new`, `acc`) – klik i Enter/mezerník.

## 3.14e Asistent nápovědy

- Plovoucí tlačítko `#bAsk` vpravo dole (zobrazí se po přihlášení v `startApp`) otevře panel `#askBox` (`askOpen()`, Esc zavře); v Nápovědě odkaz `#bAskH`. Na úzkých displejích se tlačítko zvedá nad spodní lištu podle `--dockh` (ResizeObserver na `.dock` a `#viewBar`). Panel: návrhy `#askChips`, konverzace `#askLog`, formulář `#askForm` (Enter odešle, Shift+Enter nový řádek).
- `askSend(q)` → `BE.helpChat(q, ASK.slice(-6))` → `fn('help-chat')`. Historie `ASK` jen v paměti stránky.
- Odpověď se vykresluje `mdLite()`: nejdřív `esc()`, pak jen `**tučně**` a odrážky – žádné HTML z modelu.
- Po změně uživatelské příručky spusť `node tools/helpdoc.mjs`, jinak asistent odpovídá podle staré verze (a nasaď funkci `api`).

## 3.15 Veřejné stránky

- `o-aplikaci.html` + `request.js`: formulář žádosti (`name`, `email`, `note`, skryté pole `mb_trap`) → `POST public/request-invite`.
- `schvalit.html` + `approve.js`: token z `#t=…`, nejdřív `peek` (náhled žádosti), schválení / zamítnutí až po kliknutí.
- Sdílejí `site.css` a `theme.js`; `o-aplikaci.html` navíc `site.js` (scroll animace `.rv` → `.in` přes IntersectionObserver, lepivá hlavička; respektuje `prefers-reduced-motion`). Jsou statické, bez supabase-js.

## 3.16 Jak přidat…

**Nové pole tématu**
1. Přidej klíč do `KEYS` (jinak se neuloží ani nesynchronizuje).
2. UI v kartě (`#props`) + `syncProps()` + `saveField()`.
3. Zobrazení v mapě (`meta()` / `measure()`), v exportu `mdOf`, případně v importech a v AI (`outline()`, op `mark`).
4. E2E test.

**Nové zobrazení**
1. Klíč a název do `VNAMES`, funkce `vNazev()` vracející HTML, registrace v `renderView()`.
2. Tlačítko do `RIB['Zobrazení']` s klíčem stavu `v:<klíč>` a ikonou v `I`.
3. Interakce přes delegované posluchače na `#vw` (klik, `pointer*`), změny vždy přes `commit()`.
4. Filtr větve (`pass(n)`) a štítku (třídy `tdim`/`thide`).

**Změna ukázkové mapy**
1. Uprav JSON `SAMPLE_TREE` v `index.html` (`t` = text, `c` = podtémata, `due`/`start` = posun ve dnech od dneška, ostatní klíče = pole uzlu).
2. `node tools/sample-sql.mjs > supabase/migrations/<nové razítko>_sample_map.sql` (nová migrace přepíše šablonu na serveru; backfill na konci přidá ukázku jen účtům, které ji nemají).
3. Uprav testy, které na obsah ukázky spoléhají (E2E, RLS).

**Novou metodu backendu**
1. `makeSupabaseBE` → metoda; 2. mock v `test/e2e_prod.py`; 3. případně RPC v migraci + RLS test.

## Schránka témat

`clipCopy(cut)` / `clipPaste()` / `pasteText()` – obsluhují události `copy`, `cut`, `paste` na dokumentu (mimo pole formulářů, otevřená okna a označený text). `CLIP = {map, lock, ids, nodes, text}` drží v paměti stripnuté větve (`strip()`), `pickTop()` vybere z `MULTI` jen nejvyšší témata v pořadí mapy. Do systémové schránky jde `text` (osnova s tabulátory); když vkládaný text odpovídá `CLIP.text`, vkládá se z `CLIP` (s kartou, termíny, přílohami), jinak se text rozloží na řádky jako podtémata. Při vložení do jiné mapy se soubory příloh stáhnou a nahrají do složky cílové mapy (jako `dupMap`); u zamčené zdrojové nebo cílové mapy se soubory vynechají. Odebrání tématu soubory v úložišti nemaže, takže vyjmout + vložit v jedné mapě přílohy nepřijde. Hromadná duplikace `dupMany(deep)`.

## Výchozí pohled

`M.nodes[M.root].startView = {x,y,w,h}` – výřez mapy ve světových souřadnicích (ukládá se s mapou, je v `KEYS`). `openView()` při otevření: vlastník `restoreView() || applyStart() || fit()`, ostatní (sdílená mapa, veřejný náhled) nejdřív `applyStart()`. `applyStart()` vrátí false, když by výřez neukazoval žádné téma. Nastavení `setStart()` / zrušení `clearStart()` jen vlastník (commit, jde vrátit). `cloneNode` a vkládání ze schránky `startView` odstraňují.
