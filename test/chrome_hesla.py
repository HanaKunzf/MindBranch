"""Chrome a hesla: kdy se nabídka „Uložit heslo“ objevit nesmí (a kdy smí).

Běží ve skutečném Chromu se zapnutým správcem hesel a čte jeho rozhodnutí z chrome://password-manager-internals.
Běžné E2E testy tohle nezachytí – Playwright má správce hesel vypnutý.

Spuštění:  npm run test:hesla        (na serveru bez obrazovky: xvfb-run -a npm run test:hesla)
Potřebuje Google Chrome / Chrome for Testing; cestu lze zadat v CHROME_PATH.
"""
import functools, http.server, json, os, re, shutil, sys, tempfile, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.environ.get('WEB_DIR') or f'{ROOT}/web'
CHROME = os.environ.get('CHROME_PATH') or shutil.which('google-chrome') or shutil.which('chrome')
MOCK = re.search(r'MOCK = r"""(.*?)"""', open(f'{ROOT}/test/e2e_prod.py', encoding='utf8').read(), re.S).group(1)
MAIL, PW = 'roman@example.cz', 'spravneheslo1'
SEC = ['lkPw', 'lkPw2', 'lkNew', 'lkNew2', 'ulPw', 'sKey', 'tKey']
results = []
def check(name, cond, info=''):
    results.append(bool(cond)); print(('PASS ' if cond else 'FAIL ') + name + (f'  -> {info}' if info != '' and not cond else ''), flush=True)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=WEB))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://localhost:{srv.server_port}/index.html'

class Chrome:
    """Čistý profil Chromu; saved=True v něm má uložené heslo k účtu (jako Roman)."""
    def __init__(s, p, saved, logged, old=(), maps=0):
        s.dir = tempfile.mkdtemp(prefix='mb-chrome-')
        s.c = p.chromium.launch_persistent_context(s.dir, executable_path=CHROME, headless=False, no_viewport=True,
            ignore_default_args=['--enable-automation', '--disable-save-password-bubble'], args=['--password-store=basic', '--window-size=1280,900'])
        if saved:
            pm = s.c.new_page(); pm.goto('chrome://password-manager/passwords'); pm.wait_for_timeout(1200)
            pm.evaluate("([url,username,password])=>chrome.passwordsPrivate.addPassword({url,username,password,note:'',useAccountStore:false})", [URL, MAIL, PW])
            for name in old:   # záznamy, které Chrome omylem uložil ve starších verzích: název větve jako jméno
                pm.evaluate("([url,username,password])=>chrome.passwordsPrivate.addPassword({url,username,password,note:'',useAccountStore:false})", [URL, name, PW])
        s.log = s.c.new_page(); s.log.goto('chrome://password-manager-internals'); s.log.wait_for_timeout(400)
        s.pg = s.c.new_page()
        s.pg.add_init_script("try{sessionStorage.setItem('mb.tourAsked','1')}catch(e){}\n" + MOCK.replace('%LOGGED%', 'true' if logged else 'false').replace('%ROLE%', 'admin'))
        if maps:
            M = {f'map-hesla{i}': {'id': f'map-hesla{i}', 'title': f'Mapa {i}', 'layout': 'map', 'root': 'r', 't': i, 'nodes': {'r': {'id': 'r', 'text': f'Mapa {i}', 'parent': None, 'children': ['a']}, 'a': {'id': 'a', 'text': f'Větev {i}', 'parent': 'r', 'children': []}}} for i in range(1, maps + 1)}
            seed = json.dumps({'logged': True, 'role': 'admin', 'maps': M, 'prefs': {'onboardDone': True, 'tourDone': True, 'sampleSeeded': True, 'seenVer': '99'}, 'keys': {}, 'users': [], 'files': {}, 'shares': {}})
            s.pg.goto(URL.replace('index.html', 'robots.txt')); s.pg.evaluate("v=>localStorage.setItem('__mock',v)", seed)
        s.pg.goto(URL); s.pg.bring_to_front(); s.pg.wait_for_timeout(2500)
        s.pg.mouse.click(640, 850); s.pg.wait_for_timeout(600)   # Chrome zpřístupní doplněné hodnoty až po kliknutí
    def asks(s): return s.log.inner_text('body').count('Decision: ASK')
    def filled(s): return s.pg.evaluate("ids=>ids.filter(i=>document.getElementById(i).value!=='')", SEC)
    def open(s): s.pg.locator('.tile[data-o]').first.click(); s.pg.wait_for_timeout(1500)
    def home(s): s.pg.click('#bHome'); s.pg.wait_for_timeout(1500)
    def rename(s, t):
        s.pg.locator('#nodes > *').nth(1).dblclick(); s.pg.wait_for_timeout(300)
        s.pg.keyboard.press('Control+A'); s.pg.keyboard.type(t, delay=20); s.pg.keyboard.press('Enter'); s.pg.wait_for_timeout(800)
    def close(s): s.c.close(); shutil.rmtree(s.dir, ignore_errors=True)

with sync_playwright() as p:
    # Kontrola, že test nabídku vůbec umí zachytit: po ručním přihlášení je oprávněná, právě jednou.
    b = Chrome(p, saved=False, logged=False)
    b.pg.fill('#aEmail', MAIL); b.pg.click('#aPw'); b.pg.keyboard.type(PW); b.pg.keyboard.press('Enter'); b.pg.wait_for_timeout(3000)
    n = b.asks(); check('H1 po přihlášení ručně psaným heslem se Chrome zeptá (smí, právě jednou)', n == 1, n)
    b.pg.keyboard.press('Escape'); b.open(); b.rename('Větev po přihlášení'); b.home(); b.open(); b.home()
    check('H2 po přihlášení se při práci s mapami už znovu neptá', b.asks() == n, b.asks())
    b.close()

    b = Chrome(p, saved=True, logged=True)
    check('H3 uložené heslo k účtu se nedoplní do hesla k mapě ani do API klíčů', b.filled() == [], b.filled())
    b.open(); b.rename('Název větve A'); b.home(); b.open(); b.rename('Název větve B'); b.home()
    check('H4 otevření mapy a přejmenování větve: žádná nabídka uložit heslo', b.asks() == 0, b.asks())
    b.open(); b.pg.reload(); b.pg.wait_for_timeout(2500); b.pg.mouse.click(640, 850); b.rename('Název po obnovení'); b.home()
    check('H5 obnovení stránky s ?mapa=: žádná nabídka', b.asks() == 0 and b.filled() == [], (b.asks(), b.filled()))
    b.pg.evaluate("document.getElementById('setSheet').hidden=false"); b.pg.click('#sKey'); b.pg.keyboard.type('sk-test-1234567890abcdef'); b.pg.click('#sSave'); b.pg.wait_for_timeout(1000)
    b.pg.evaluate("document.getElementById('setSheet').hidden=true"); b.open(); b.home()
    check('H6 uložení API klíče: žádná nabídka', b.asks() == 0, b.asks())
    b.open(); b.pg.click('.tab[data-tab="Soubor"]'); b.pg.locator('.rb', has_text='Zámek').first.click(); b.pg.wait_for_timeout(500)
    for i in ('#lkPw', '#lkPw2'): b.pg.click(i); b.pg.keyboard.type('dlouheheslo123')
    b.pg.check('#lkAck'); b.pg.click('#lkDo'); b.pg.wait_for_timeout(3000)
    b.pg.reload(); b.pg.wait_for_timeout(2500)
    if b.pg.locator('#unlockSheet').is_hidden(): b.open()
    b.pg.click('#ulPw'); b.pg.keyboard.type('dlouheheslo123'); b.pg.click('#ulGo'); b.pg.wait_for_timeout(3000)
    opened = b.pg.locator('#unlockSheet').is_hidden(); b.home()
    check('H7 zamčení a odemčení mapy: žádná nabídka', opened and b.asks() == 0, (opened, b.asks()))
    b.close()

    # H8: jako u Romana – ve správci hesel zůstaly staré záznamy s názvem větve, víc map, oba způsoby otevření
    b = Chrome(p, saved=True, logged=True, old=('Název větve A', 'Větev 2'), maps=3)
    tiles = lambda: b.pg.locator('.tile[data-o]').count()
    ok = b.filled() == [] and tiles() == 3
    for i in (1, 2, 3):
        b.pg.click(f'.tile[data-o="map-hesla{i}"]'); b.pg.wait_for_timeout(1200); b.rename(f'Přejmenovaná {i}'); b.home(); ok = ok and tiles() == 3
    n1 = b.asks()
    for i in (1, 2, 3):
        b.pg.goto(f'{URL}?mapa=map-hesla{i}'); b.pg.wait_for_timeout(2500); b.pg.mouse.click(640, 850); b.pg.wait_for_timeout(400); ok = ok and b.pg.evaluate('__mm.M.id') == f'map-hesla{i}'; b.rename(f'Z adresy {i}')
    ok = ok and b.filled() == []; b.home()
    check('H8 staré záznamy ve správci hesel, 3 mapy, otevření z dlaždice i z adresy: žádná nabídka, mapy nezmizí', ok and tiles() == 3 and n1 == 0 and b.asks() == 0, (ok, tiles(), n1, b.asks(), b.filled()))
    b.close()

print(f'\nHesla v Chromu: {sum(results)}/{len(results)} passed'); sys.exit(0 if all(results) else 1)
