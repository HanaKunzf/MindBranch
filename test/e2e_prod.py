"""E2E testy produkční verze se simulovaným backendem (stejné rozhraní jako Supabase BE)."""
import json, sys, os, re
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = f'file://{ROOT}/web/index.html'
FIX = f'{ROOT}/test/fixtures'
OUT = f'{ROOT}/test/shots'; os.makedirs(OUT, exist_ok=True)
JSZIP = open(f'{ROOT}/node_modules/jszip/dist/jszip.min.js').read()
JSPDF = open(f'{ROOT}/node_modules/jspdf/dist/jspdf.umd.min.js').read()
results = []
def check(name, cond, info=''):
    results.append((name, bool(cond))); print(('PASS ' if cond else 'FAIL ') + name + (f'  -> {info}' if info and not cond else ''))

MOCK = r"""
(() => {
const S = JSON.parse(localStorage.getItem('__mock') || 'null') || {logged: %LOGGED%, role: '%ROLE%', maps: {}, prefs: {}, keys: {}, users: [], files: {}, shares: {}};
S.shares = S.shares || {}; window.__S = S;
const save = () => localStorage.setItem('__mock', JSON.stringify(S));
window.__calls = [];
const log = (n, a) => { window.__calls.push([n, a]); };
const err = (m, code) => { throw {code: code || 400, message: m}; };
window.__MM_BACKEND = {
  async init(cb) { window.__authcb = cb; return S.logged ? {id: 'u1', email: 'hana@example.cz'} : null; },
  async signIn(e, p) { log('signIn', e); if (p !== 'spravneheslo1') err('Nesprávný e-mail nebo heslo.'); S.logged = true; save(); },
  async providers() { return {google: true, email: true}; },
  async mfaState() { const m = S.mfa || {}; return {current: m.aal || 'aal1', next: m.on ? 'aal2' : 'aal1', totp: m.on ? [{id: 'f1', status: 'verified'}] : []}; },
  async mfaEnroll() { log('mfaEnroll'); S.mfa = {...(S.mfa || {}), pending: true}; save(); return {id: 'f1', qr: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>', secret: 'JBSWY3DPEHPK3PXP'}; },
  async mfaVerify(id, code) { log('mfaVerify', code); if (code !== '123456') err('Kód nesouhlasí.'); S.mfa = {on: true, aal: 'aal2'}; save(); },
  async helpChat(q, h) { log('helpChat', {q, h: h.length}); if (S.helpErr) err(S.helpErr); return {text: 'Zámek najdeš v **Domů → Zámek**.\n- zadej heslo\n- potvrď <img src=x onerror=alert(1)>', left: 2}; },
  async mfaUnenroll(id) { log('mfaUnenroll', id); S.mfa = {}; save(); }, async google() { log('google'); },
  async magic(e) { log('magic', e); }, async reset(e) { log('reset', e); },
  async changeEmail(e) { log('changeEmail', e); }, signInMethods() { return ['email', 'google']; },
  async setPassword(p) { log('setPassword', p.length); S.logged = true; save(); },
  async signOut() { log('signOut'); S.logged = false; save(); },
  async getProfile() { return {id: 'u1', email: 'hana@example.cz', role: S.role, disabled: false, prefs: S.prefs}; },
  async savePrefs(p) { log('savePrefs', p); S.prefs = p; save(); },
  async listMaps() { return Object.values(S.maps).sort((a, b) => b.t - a.t).map(m => ({id: m.id, title: m.title, description: m.description || '', icon: m.icon || 'map', updated_at: new Date(m.t).toISOString(), role: m.role || 'owner', locked: m.enc ? 1 : null, owner_email: m.owner_email || '', share_count: (S.shares[m.id] || []).length})); },
  async loadMap(id) { const m = S.maps[id]; return m ? {role: m.role || 'owner', shareCount: (S.shares[m.id] || []).length, id: m.id, title: m.title, description: m.description || '', icon: m.icon || 'map', layout: m.layout, root: m.root, nodes: m.nodes, enc: m.enc || null, updated: m.t} : null; },
  async saveMap(m) { log('saveMap', {id: m.id, title: m.title, n: Object.keys(m.nodes || {}).length, enc: !!m.enc}); const x = {...m, t: Date.now()}; if (x.enc) { delete x.root; delete x.nodes; } S.maps[m.id] = x; save(); },
  async updateMapMeta(id, x) { log('updateMapMeta', {id, ...x}); Object.assign(S.maps[id], x, {t: Date.now()}); save(); },
  async patchMap(id, up, del, meta) { log('patchMap', {id, up: Object.keys(up), del, meta}); const m = S.maps[id]; for (const k of del) delete m.nodes[k]; Object.assign(m.nodes, up); if (meta.title) m.title = meta.title; m.t = Date.now(); save(); },
  async publicMap(t) { log('publicMap', t); if (!t.startsWith('a')) return null; return {title: 'Veřejná mapa', layout: 'map', updated_at: new Date().toISOString(), data: {root: 'r', nodes: {r: {id: 'r', text: 'Projekt Vánoce', parent: null, children: ['k', 'g']}, k: {id: 'k', text: 'Karta s textem', parent: 'r', children: [], desc: 'Tajný plán večírku', open: false, tags: ['akce']}, g: {id: 'g', text: 'Sbalená větev', parent: 'r', children: ['g1'], collapsed: true}, g1: {id: 'g1', text: 'Skrytý úkol', parent: 'g', children: []}}}}; },
  async inboxGet(id) { return (S.inbox || {})[id] || null; },
  async myEmails() { return S.alt || []; },
  async addEmail(e) { log('addEmail', e); if (e.startsWith('cizi')) err('Tuhle adresu už používá jiný účet.'); S.alt = S.alt || []; if (!S.alt.find(x => x.email === e)) S.alt.push({id: 'e' + S.alt.length, email: e, verified_at: null}); save(); return {ok: true}; },
  async removeEmail(id) { log('removeEmail', id); S.alt = (S.alt || []).filter(x => x.id !== id); save(); },
  async verifyEmail(t) { log('verifyEmail', t); return t.startsWith('ok') ? 'ok' : t.startsWith('ex') ? 'expired' : 'invalid'; },
  async inboxToken(id, rotate) { log('inboxToken', {id, rotate}); S.inbox = S.inbox || {}; if (!S.inbox[id] || rotate) S.inbox[id] = (rotate ? 'b' : 'a') + '1b2c3d4e5f6a7b8c9d0e1f2'.slice(0, 23); save(); return S.inbox[id]; },
  async inboxDisable(id) { log('inboxDisable', id); delete (S.inbox || {})[id]; save(); },
  async takeInbox(id) { const it = ((S.inboxItems || {})[id]) || []; if (S.inboxItems) delete S.inboxItems[id]; save(); log('takeInbox', {id, n: it.length}); return it; },
  async inboxCounts() { return Object.entries(S.inboxItems || {}).map(([map_id, a]) => ({map_id, pending: a.length})); },
  async getLink(id) { return S.links && S.links[id] ? {token: S.links[id], created_at: new Date().toISOString()} : null; },
  async createLink(id) { S.links = S.links || {}; S.links[id] = 'b'.repeat(64); save(); log('createLink', id); return S.links[id]; },
  async deleteLink(id) { delete S.links[id]; save(); log('deleteLink', id); },
  async listShares(id) { return [{user_id: 'u1', email: 'hana@example.cz', role: 'owner'}, ...(S.shares[id] || [])]; },
  async share(id, email, role) { log('share', {id, email, role}); if (email.startsWith('nikdo')) return 'not_found'; S.shares[id] = (S.shares[id] || []).filter(x => x.email !== email).concat([{user_id: 'peer-' + email, email, role}]); save(); return 'ok'; },
  async unshare(id, uid) { log('unshare', {id, uid}); S.shares[id] = (S.shares[id] || []).filter(x => x.user_id !== uid); save(); },
  live(id, h) { const L = {id, h, sent: [], tracked: []}; window.__live = L; setTimeout(() => h.status('SUBSCRIBED'), 10); return {send: p => L.sent.push(p), track: st => L.tracked.push(st), close: () => { L.closed = true; }}; },
  async deleteMap(id) { log('deleteMap', id); delete S.maps[id]; save(); },
  async upload(f, mapId) { log('upload', {name: f.name, size: f.size, mapId}); const path = 'u1/' + mapId + '/x' + Math.random().toString(36).slice(2, 6) + '-' + f.name; S.files[path] = f.size; if (f.size < 200000) { const u = new Uint8Array(await f.arrayBuffer()); let b = ''; for (const c of u) b += String.fromCharCode(c); (S.blobs = S.blobs || {})[path] = btoa(b); } save(); return {path}; },
  async removeFile(p) { log('removeFile', p); delete S.files[p]; save(); },
  async downloadFile(p) { log('downloadFile', p); const d = (S.blobs || {})[p]; return d ? new Blob([Uint8Array.from(atob(d), c => c.charCodeAt(0))]) : new Blob(['OBSAH:' + p], {type: 'application/octet-stream'}); },
  async signedUrl(p) { return 'https://storage.example.com/signed/' + encodeURIComponent(p) + '?token=abc'; },
  async aiSettings() { return S.keys; },
  async saveKey(b) { log('saveKey', b); if (b.action === 'delete') { delete S.keys[b.purpose]; save(); return {ok: true}; }
    if (b.purpose === 'chat' && !b.api_key && !S.keys.chat) err('Vlož API klíč.');
    const last4 = b.api_key ? b.api_key.slice(-4) : (b.copy_from_chat ? S.keys.chat.last4 : S.keys[b.purpose].last4);
    S.keys[b.purpose] = {purpose: b.purpose, provider: b.provider, model: b.model, base_url: b.base_url || null, last4}; save(); return {ok: true, last4}; },
  async ai(prompt, o) { o = o || {}; log('ai', {len: prompt.length, test: !!o.test, head: prompt.slice(0, 60)});
    if (o.test) return {text: 'funguje', provider: S.keys.chat.provider, model: S.keys.chat.model, usage: {input_tokens: 10, output_tokens: 2}};
    if (prompt.includes('TRANSCRIPT')) return {text: JSON.stringify({root: 'Porada týmu', children: [{text: 'Úkoly', children: [{text: 'Objednat ochranné brýle'}]}, {text: 'Rozhodnutí', children: [{text: 'Audit v březnu'}]}]}), provider: S.keys.chat.provider, model: S.keys.chat.model, usage: {input_tokens: 2100, output_tokens: 900}};
    if (prompt.includes('Create a mind map')) return {text: '{"root":"Výlet","children":[{"text":"Doprava","children":[{"text":"Vlak"}]},{"text":"Jídlo"}]}', provider: 'anthropic', model: 'm', usage: {}};
    if (window.__aiNext) { const x = window.__aiNext; window.__aiNext = null; return {text: x, usage: {}}; }
    return {text: '{"message":"Hotovo","ops":[]}', usage: {}}; },
  async transcribe(b) { log('transcribe', b); return {text: 'Dobrý den, na poradě jsme se dohodli objednat ochranné brýle a audit bude v březnu.', provider: S.keys.transcribe.provider, model: S.keys.transcribe.model, usage: {seconds: b.duration}}; },
  async admin(b) { log('admin', b); if (b.action === 'requests') return {requests: S.reqDone ? [] : [{id: '33333333-3333-3333-3333-333333333333', email: 'petra@example.cz', name: 'Petra', note: 'Plánování akcí', status: 'pending', created_at: new Date().toISOString()}]}; if (b.action === 'decide-request') { S.reqDone = true; save(); return {ok: true}; } if (b.action === 'list') return {users: [{id: 'u1', email: 'hana@example.cz', role: 'admin', disabled: false, confirmed: true, last_sign_in_at: new Date().toISOString()}, {id: '22222222-2222-2222-2222-222222222222', email: 'petr@example.cz', role: 'member', disabled: b._dis || false, confirmed: false}]}; return {ok: true}; },
  async usage() { return [{kind: 'chat', provider: 'anthropic', input_tokens: 1000000, output_tokens: 100000, ok: true}, {kind: 'transcribe', provider: 'openai', seconds: 600, ok: true}]; },
};
})();
"""

def page_with(b, logged=True, role='admin', url=URL, viewport=None, mobile=False, mock=True):
    ctx = b.new_context(viewport=viewport or {'width': 1280, 'height': 800}, accept_downloads=True, has_touch=mobile, is_mobile=mobile)
    ctx.add_init_script("try{sessionStorage.setItem('mb.tourAsked','1')}catch(e){}")
    if mock: ctx.add_init_script(MOCK.replace('%LOGGED%', 'true' if logged else 'false').replace('%ROLE%', role))
    ctx.route('**/jszip.min.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=JSZIP))
    ctx.route('**/jspdf.umd.min.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=JSPDF, headers={'access-control-allow-origin': '*'}))
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(url); pg.wait_for_timeout(900)
    return ctx, pg, errs

calls = lambda pg, n: [c[1] for c in pg.evaluate('__calls') if c[0] == n]
def tab(pg, name): pg.click(f'.tab[data-tab="{name}"]'); pg.wait_for_timeout(80)
def rb(pg, label, t=None):
    if t: tab(pg, t)
    pg.locator('.rb', has_text=label).first.click(); pg.wait_for_timeout(350)
node = lambda pg, t: pg.evaluate("t=>{const n=Object.values(__mm.M.nodes).find(n=>n.text===t);return n?JSON.parse(JSON.stringify(n)):null}", t)

with sync_playwright() as p:
    b = p.chromium.launch()

    # ---- konfigurace chybí ----
    ctx, pg, errs = page_with(b, mock=False)
    check('bez config.js: srozumitelná hláška', pg.locator('#auth').is_visible() and 'config.js' in pg.inner_text('#aSub'))
    ctx.close()

    # ---- úvodní stránka pro nepřihlášené ----
    def cfg_page(url):
        ctx = b.new_context(viewport={'width': 1280, 'height': 800})
        ctx.route('**/config.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body='window.MINDMAPA_CONFIG={supabaseUrl:"https://x.supabase.co",supabaseAnonKey:"sb_publishable_test1234567890"};'))
        ctx.route('**/cdn.jsdelivr.net/**', lambda r: r.abort())
        pg = ctx.new_page(); pg.goto(url); pg.wait_for_timeout(1200); return ctx, pg
    ctx, pg = cfg_page(URL)
    check('nepřihlášený na / -> stránka O aplikaci', pg.url.endswith('o-aplikaci.html') and 'samy uspořádají' in pg.inner_text('h1'))
    check('tlačítko Přihlásit se míří na ?prihlaseni', pg.get_attribute('header .btn', 'href') == './?prihlaseni')
    ctx.close()
    ctx, pg = cfg_page(URL + '?prihlaseni')
    check('s ?prihlaseni se ukáže přihlášení', 'index.html' in pg.url and pg.locator('#auth').is_visible())
    ctx.close()
    # žádost o pozvánku
    sent = []
    ctx = b.new_context(viewport={'width': 1280, 'height': 900})
    ctx.route('**/config.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body='window.MINDMAPA_CONFIG={supabaseUrl:"https://x.supabase.co",supabaseAnonKey:"sb_publishable_test1234567890"};'))
    ctx.route('**/functions/v1/public/request-invite', lambda r: (sent.append(json.loads(r.request.post_data)), r.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body='{"ok":true}')))
    pg = ctx.new_page(); pg.goto(f'file://{ROOT}/web/o-aplikaci.html'); pg.wait_for_timeout(400)
    pg.click('#reqForm button'); pg.wait_for_timeout(200)
    check('žádost: bez jména se neodešle', not sent and 'jméno' in pg.inner_text('#reqMsg'))
    pg.fill('#reqForm [name=name]', 'Petra'); pg.fill('#reqForm [name=email]', 'petra@example.cz'); pg.fill('#reqForm [name=note]', 'Plánování akcí'); pg.click('#reqForm button'); pg.wait_for_timeout(500)
    check('žádost o pozvánku odeslána a potvrzena', sent and sent[0]['email'] == 'petra@example.cz' and sent[0]['mb_trap'] == '' and 'dorazila' in pg.inner_text('#pozvanka'))
    pg.screenshot(path=f'{OUT}/site_request_done.png')
    ctx.close()
    # schválení z e-mailu
    acts = []
    def dec(r):
        bd = json.loads(r.request.post_data); acts.append(bd['action'])
        body = {'email': 'petra@example.cz', 'name': 'Petra', 'note': 'Plánování akcí', 'status': 'pending', 'created_at': '2026-12-03T10:00:00Z'} if bd['action'] == 'peek' else {'ok': True, 'status': 'approved', 'email': 'petra@example.cz'}
        r.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(body))
    ctx = b.new_context(viewport={'width': 390, 'height': 844})
    ctx.route('**/config.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body='window.MINDMAPA_CONFIG={supabaseUrl:"https://x.supabase.co",supabaseAnonKey:"sb_publishable_test1234567890"};'))
    ctx.route('**/functions/v1/public/decide-invite', dec)
    pg = ctx.new_page(); pg.goto(f'file://{ROOT}/web/schvalit.html#t=' + 'A' * 43); pg.wait_for_timeout(500)
    check('schválení: náhled bez automatické akce', acts == ['peek'] and 'Petra' in pg.inner_text('#box'))
    pg.screenshot(path=f'{OUT}/site_approve.png')
    pg.click('#ok'); pg.wait_for_timeout(400)
    check('schválení: po kliknutí odejde pozvánka', acts == ['peek', 'approve'] and 'pozvánka odešla' in pg.inner_text('#box'))
    ctx.close()

    ctx, pg = cfg_page(URL + '#access_token=x&type=invite')
    check('odkaz z pozvánky se nepřesměruje', 'index.html' in pg.url)
    ctx.close()

    # ---- přihlášení ----
    ctx, pg, errs = page_with(b, logged=False)
    check('nepřihlášený vidí přihlášení', pg.locator('#fLogin').is_visible())
    check('tlačítko Google, když je zapnutý v Supabase', pg.locator('#aGoogle').is_visible())
    pg.click('#aGoogle'); pg.wait_for_timeout(200)
    check('klik na Google spustí OAuth', len(calls(pg, 'google')) == 1)
    pg.screenshot(path=f'{OUT}/p1_login.png')
    pg.fill('#aEmail', 'hana@example.cz'); pg.fill('#aPw', 'spatne'); pg.click('#fLogin button[type=submit]'); pg.wait_for_timeout(300)
    check('špatné heslo -> chyba', 'Nesprávný' in pg.inner_text('#aMsg'))
    pg.fill('#aPw', 'spravneheslo1'); pg.click('#fLogin button[type=submit]'); pg.wait_for_timeout(900)
    check('přihlášení -> úvodní stránka s dlaždicemi', pg.locator('#auth').is_hidden() and pg.locator('#home').is_visible() and pg.locator('.tile[data-o]').count() == 1)
    check('první mapa se uloží (s popisem a ikonou)', len(calls(pg, 'saveMap')) >= 1 and 'Začínáme s MindBranch' in pg.inner_text('.tile[data-o]'))
    check('úvodní stránka: skrytý pás karet a AI panel', pg.locator('.ribbon').is_hidden() and pg.locator('.dock').is_hidden() and pg.locator('.tab[data-tab="Soubor"]').count() == 0)
    check('průvodce Jak začít s 5 klikacími kroky', pg.locator('.onb').is_visible() and pg.locator('.steps li.clk').count() == 5)
    pg.screenshot(path=f'{OUT}/p0_home.png')
    check('ukázka: 7 větví s termíny, pruhy Ganttu, kartou a přílohou', pg.evaluate("(()=>{const n=Object.values(JSON.parse(localStorage.getItem('__mock')).maps)[0].nodes;const v=Object.values(n);return v.filter(x=>x.parent&&!n[x.parent].parent).length===7&&v.filter(x=>x.start&&x.due).length>=10&&v.some(x=>x.due)&&v.some(x=>x.files&&x.files.length)&&v.some(x=>x.open&&x.desc)})()"))
    pg.click('[data-onb=sample]'); pg.wait_for_timeout(600)
    check('klik na dlaždici otevře mapu', pg.locator('#home').is_hidden() and pg.locator('.n').count() > 10)
    check('správce vidí menu Uživatelé', pg.evaluate("!document.getElementById('amAdm').hidden"))
    # autosave
    n0 = len(calls(pg, 'saveMap'))
    pg.evaluate("Object.values(__mm.M.nodes).find(n=>n.text==='1 · Základy').id")
    cid = pg.evaluate("Object.values(__mm.M.nodes).find(n=>n.text==='1 · Základy').id")
    box = pg.locator(f'.n[data-id="{cid}"] rect.b').bounding_box(); pg.mouse.click(box['x'] + 20, box['y'] + 10); pg.wait_for_timeout(300)
    check('klik na téma rovnou otevře kartu vpravo', pg.locator('#props').is_visible() and pg.input_value('#pName') == '1 · Základy')
    check('mapa se posune, aby téma nebylo pod kartou', pg.evaluate("(()=>{const r=document.querySelector('.n[data-id=\"'+Object.values(__mm.M.nodes).find(n=>n.text==='1 · Základy').id+'\"]').getBoundingClientRect();return r.right<=document.getElementById('props').getBoundingClientRect().left})()"))
    pg.screenshot(path=f'{OUT}/p2_card_on_click.png')
    pg.click('#pTagIn'); pg.keyboard.type('EHS'); pg.keyboard.press('Enter'); pg.keyboard.type('#audit, ehs'); pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    check('štítky: přidání v kartě (bez duplicit, bez #)', node(pg, '1 · Základy').get('tags') == ['EHS', 'audit'] and pg.locator('#pTags .tag').count() == 2)
    check('štítky: zobrazí se v mapě', '#EHS #audit' in pg.evaluate("document.getElementById('nodes').textContent"))
    pg.locator('#pTags .tag .tl', has_text='EHS').click(); pg.wait_for_timeout(400)
    check('filtr: klik na štítek zvýrazní témata, ostatní ztlumí', pg.locator('#tagf').is_visible() and '#EHS' in pg.inner_text('#tagf') and pg.locator('.n.tmatch').count() == 1 and pg.locator('.n.dim').count() > 5)
    pg.screenshot(path=f'{OUT}/p2c_tag_filter.png')
    pg.click('#tagfX'); pg.wait_for_timeout(300)
    check('filtr: zrušení', pg.locator('#tagf').is_hidden() and pg.locator('.n.dim').count() == 0)
    tab(pg, 'Zobrazení'); pg.locator('.rb', has_text='Štítek').click(); pg.wait_for_timeout(300)
    check('filtr: nabídka štítků s počty v pásu karet', pg.locator('#tagMenu').is_visible() and pg.locator('#tagMenu [data-tag]').count() == pg.evaluate("new Set(Object.values(__mm.M.nodes).flatMap(n=>n.tags||[])).size") >= 8)
    pg.locator('#tagMenu [data-tag="audit"]').click(); pg.wait_for_timeout(300)
    check('filtr: výběr z nabídky', '#audit' in pg.inner_text('#tagf'))
    pg.click('#tagfX'); tab(pg, 'Domů')
    # značky v kartě
    pg.click('#pMarks [data-k=priority][data-v="2"]'); pg.wait_for_timeout(200)
    check('značky v kartě: priorita', node(pg, '1 · Základy').get('priority') == 2 and pg.get_attribute('#pMarks [data-k=priority][data-v="2"]', 'aria-pressed') == 'true')
    pg.click('#pMarks [data-k=progress][data-v="50"]'); pg.click('#pMarks [data-k=clear]'); pg.wait_for_timeout(200)
    check('značky v kartě: průběh a Bez značek', 'priority' not in node(pg, '1 · Základy') and 'progress' not in node(pg, '1 · Základy'))
    # hromadný výběr Ctrl+klikem
    ids = pg.evaluate("['2 · Karta tématu','4 · Zobrazení'].map(t=>Object.values(__mm.M.nodes).find(n=>n.text===t).id)")
    for i in ids:
        bx = pg.locator(f'.n[data-id="{i}"] rect.b').bounding_box(); pg.keyboard.down('Control'); pg.mouse.click(bx['x'] + 15, bx['y'] + 8); pg.keyboard.up('Control'); pg.wait_for_timeout(200)
    check('výběr více: Ctrl+klik označí 3 témata, karta v hromadném režimu', pg.locator('.n rect.sel').count() == 3 and 'Vybráno 3' in pg.inner_text('#pTitle') and pg.locator('#pName').is_hidden())
    pg.click('#pMarks [data-k=priority][data-v="1"]'); pg.click('#pTagIn'); pg.keyboard.type('Q1'); pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    three = ['1 · Základy', '2 · Karta tématu', '4 · Zobrazení']
    check('výběr více: značka a štítek u všech', all(node(pg, t).get('priority') == 1 and 'Q1' in (node(pg, t).get('tags') or []) for t in three))
    pg.screenshot(path=f'{OUT}/p2d_multi.png')
    pg.locator('#pTags .tag', has_text='Q1').locator('.tx').click(); pg.wait_for_timeout(200)
    check('výběr více: odebrání štítku ze všech', all('Q1' not in (node(pg, t).get('tags') or []) for t in three))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    check('Esc zruší výběr', pg.locator('.n rect.sel').count() == 0)
    tab(pg, 'Domů'); pg.locator('.rb', has_text='Vybrat více').click(); pg.wait_for_timeout(100)
    for i in ids:
        bx = pg.locator(f'.n[data-id="{i}"] rect.b').bounding_box(); pg.mouse.click(bx['x'] + 15, bx['y'] + 8); pg.wait_for_timeout(200)
    check('režim Vybrat více (dotyk): klepnutí přidávají', pg.locator('.n rect.sel').count() == 2)
    pg.locator('.rb', has_text='Vybrat více').click(); pg.wait_for_timeout(100)
    check('vypnutí režimu zruší hromadný výběr', pg.locator('.n rect.sel').count() <= 1)
    bx = pg.locator(f'.n[data-id="{cid}"] rect.b').bounding_box(); pg.mouse.click(bx['x'] + 20, bx['y'] + 10); pg.wait_for_timeout(300)
    pg.screenshot(path=f'{OUT}/p2b_tags.png')
    pg.locator('#pTags .tag', has_text='audit').locator('.tx').click(); pg.wait_for_timeout(200)
    check('štítky: odebrání', node(pg, '1 · Základy').get('tags') == ['EHS'])
    pg.click('#pTagIn'); pg.keyboard.press('Backspace'); pg.wait_for_timeout(200)
    check('štítky: Backspace v prázdném poli smaže poslední', 'tags' not in node(pg, '1 · Základy'))
    box = pg.locator(f'.n[data-id="{cid}"] rect.b').bounding_box(); pg.mouse.click(box['x'] + 20, box['y'] + 10); pg.wait_for_timeout(300)
    pg.keyboard.press('Tab'); pg.keyboard.press('Control+a'); pg.keyboard.type('Nový cíl'); pg.keyboard.press('Enter'); pg.wait_for_timeout(1400)
    check('automatické ukládání po změně', len(calls(pg, 'saveMap')) > n0 and pg.inner_text('#save') == 'Uloženo')
    # ---- Gantt a časová osa ----
    rb(pg, 'Gantt', 'Zobrazení'); pg.wait_for_timeout(300)
    check('Gantt: zobrazí témata s termínem a milníky', pg.locator('#vw .gt').is_visible() and pg.locator('#vw .gms').count() >= 2 and pg.locator('#vw .tlt').count() > 0)
    check('Gantt: souhrnná čára nadřazené větve', pg.locator('#vw .gsum').count() >= 1)
    pid = pg.evaluate("Object.values(__mm.M.nodes).find(n=>n.text==='Připravit podklady').id")
    pg.click(f'#vw .gnm[data-gid="{pid}"]'); pg.wait_for_timeout(300)
    check('Gantt: klik na název otevře kartu', pg.locator('#props').is_visible() and pg.input_value('#pName') == 'Připravit podklady')
    st = pg.evaluate("(()=>{const n=__mm.M.nodes[Object.values(__mm.M.nodes).find(n=>n.text==='Připravit podklady').id];const d=new Date(n.due+'T12:00:00');d.setDate(d.getDate()-4);return d.toISOString().slice(0,10)})()")
    pg.fill('#pStart', st); pg.dispatch_event('#pStart', 'change'); pg.wait_for_timeout(300)
    n1 = node(pg, 'Připravit podklady')
    check('karta: pole Začátek uloží start, v Ganttu vznikne pruh', n1.get('start') == st and pg.locator(f'#vw .gbar[data-gid="{pid}"]').count() == 1)
    due0 = n1['due']
    bx = pg.locator(f'#vw .gbar[data-gid="{pid}"]').bounding_box()
    pg.mouse.move(bx['x'] + bx['width'] / 2, bx['y'] + 10); pg.mouse.down(); pg.mouse.move(bx['x'] + bx['width'] / 2 + 21, bx['y'] + 10, steps=4); pg.mouse.move(bx['x'] + bx['width'] / 2 + 42, bx['y'] + 10, steps=4); pg.mouse.up(); pg.wait_for_timeout(300)
    n2 = node(pg, 'Připravit podklady')
    shift = pg.evaluate("([a,b])=>Math.round((new Date(b)-new Date(a))/864e5)", [due0, n2['due']])
    check('Gantt: přetažení pruhu posune začátek i termín o 3 dny', shift == 3 and pg.evaluate("([a,b])=>Math.round((new Date(b)-new Date(a))/864e5)", [st, n2['start']]) == 3, (due0, n2))
    rh = pg.locator(f'#vw .gbar[data-gid="{pid}"] .gh.r').bounding_box()
    pg.mouse.move(rh['x'] + 3, rh['y'] + 8); pg.mouse.down(); pg.mouse.move(rh['x'] + 20, rh['y'] + 8, steps=3); pg.mouse.move(rh['x'] + 31, rh['y'] + 8, steps=3); pg.mouse.up(); pg.wait_for_timeout(300)
    n3 = node(pg, 'Připravit podklady')
    check('Gantt: tažení za okraj prodlouží termín, začátek zůstane', n3['start'] == n2['start'] and pg.evaluate("([a,b])=>Math.round((new Date(b)-new Date(a))/864e5)", [n2['due'], n3['due']]) == 2, n3)
    pg.keyboard.press('Control+z'); pg.wait_for_timeout(200)
    check('Gantt: Ctrl+Z vrátí změnu', node(pg, 'Připravit podklady')['due'] == n2['due'])
    pg.wait_for_timeout(1500)
    check('štítky přežijí Ctrl+Z i uložení jako text (oprava v1.8.1)', node(pg, 'Úkol bez termínu').get('tags') == ['nápad'] and pg.evaluate("Object.values(JSON.parse(localStorage.getItem('__mock')).maps).every(m=>Object.values(m.nodes).every(n=>(n.tags||[]).every(t=>typeof t==='string')))"))
    pg.click('#pClose'); pg.click('#vw [data-tls="day"]'); pg.wait_for_timeout(200)
    check('Gantt: měřítko Den', pg.get_attribute('#vw [data-tls="day"]', 'aria-pressed') == 'true' and pg.locator('#vw .tld span').count() > 20)
    pg.click('#vw #tlAll'); pg.wait_for_timeout(200)
    check('Gantt: i témata bez termínu', pg.locator('#vw .gtr[data-id]').count() > 15)
    pg.click('#vw #tlAll'); pg.click('#vw [data-tls="week"]'); pg.wait_for_timeout(200)
    pg.screenshot(path=f'{OUT}/p3_gantt.png')
    rb(pg, 'Časová osa', 'Zobrazení'); pg.wait_for_timeout(300)
    check('Časová osa: řádek pro větev s úkoly', pg.locator('#vw .gn.lane').count() >= 1 and pg.locator('#vw .tlrow').count() >= 2 and '3 · Úkoly a termíny' in pg.inner_text('#vw .gt'))
    pg.screenshot(path=f'{OUT}/p3_timeline.png')
    rb(pg, 'Mapa', 'Zobrazení'); pg.wait_for_timeout(300); tab(pg, 'Domů')
    check('zpět do mapy', pg.locator('#vw').is_hidden())
    # bez klíče
    check('bez AI klíče tlačítko „Nastavit AI“', pg.inner_text('#send') == 'Nastavit AI')
    pg.click('#send'); pg.wait_for_timeout(300)
    check('klik otevře Nastavení AI', pg.locator('#setSheet').is_visible())
    check('nápověda ke klíči', 'console.anthropic.com' in pg.inner_text('#sHelp'))
    pg.fill('#sKey', 'sk-ant-test-1234567890wxyz'); pg.click('#sSave'); pg.wait_for_timeout(400)
    sk = calls(pg, 'saveKey')[-1]
    check('uložení klíče pošle poskytovatele, model a klíč', sk['provider'] == 'anthropic' and sk['model'] == 'claude-sonnet-5-5' and sk['api_key'].endswith('wxyz'))
    check('pole klíče se vyprázdní, zobrazí ••••last4', pg.input_value('#sKey') == '' and 'wxyz' in pg.inner_text('#sSt'))
    pg.click('#sTest'); pg.wait_for_timeout(300)
    check('test připojení', 'Funguje' in pg.inner_text('#sSt'))
    pg.select_option('#sProv', 'compatible'); pg.wait_for_timeout(100)
    check('kompatibilní: pole adresy API', pg.locator('#sBase').is_visible())
    pg.select_option('#sProv', 'anthropic')
    pg.select_option('#tProv', 'gemini'); pg.wait_for_timeout(100)
    check('převzetí klíče jen při stejném poskytovateli', pg.locator('#tCopyL').is_hidden())
    pg.select_option('#tProv', 'openai'); pg.fill('#tKey', 'sk-openai-transcribe-9999'); pg.click('#tSave'); pg.wait_for_timeout(300)
    check('klíč pro přepis uložen', calls(pg, 'saveKey')[-1]['purpose'] == 'transcribe' and calls(pg, 'saveKey')[-1]['model'] == 'gpt-4o-mini-transcribe')
    check('výchozí ceny: Sonnet 5.5 $2/$10, přepis $0,003/min', pg.input_value('#pChatIn') == '2' and pg.input_value('#pChatOut') == '10' and pg.input_value('#pTrMin') == '0.003')
    check('souhrn spotřeby s odhadem', '$3,03' in pg.inner_text('#uSum'), pg.inner_text('#uSum'))
    pg.screenshot(path=f'{OUT}/p2_settings.png', full_page=True)
    pg.click('#setSheet [data-close]')
    check('po uložení klíče funguje AI vstup', pg.inner_text('#send') == 'Pošli' and pg.locator('#prompt').is_enabled())

    # ---- přílohy ----
    nid = pg.evaluate("Object.values(__mm.M.nodes).find(n=>n.text==='1 · Základy').id")
    box = pg.locator(f'.n[data-id="{nid}"] rect.b').bounding_box(); pg.mouse.click(box['x'] + 20, box['y'] + 10); pg.wait_for_timeout(300)
    rb(pg, 'Karta', 'Domů')
    pg.set_input_files('#pUp', files=[{'name': 'Smlouva.docx', 'mimeType': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'buffer': b'PK' + b'0' * 2000}]); pg.wait_for_timeout(500)
    f = node(pg, '1 · Základy')['files'][0]
    check('Word soubor nahrán do úložiště', f['path'].startswith('u1/') and f['name'] == 'Smlouva.docx')
    href = pg.locator('#pFiles a').first.get_attribute('href') or ''
    check('odkaz na přílohu je podepsaná https adresa', href.startswith('https://storage.example.com/signed/'))
    # termín + ics
    pg.fill('#pDue', '2027-02-15'); pg.fill('#pTime', '09:00'); pg.click('#pTitle'); pg.wait_for_timeout(300)
    with pg.expect_download() as dl:
        pg.click('#calI')
    ics = open(dl.value.path(), encoding='utf-8', newline='').read()
    check('.ics: začátek a konec, bez připomínky', 'DTSTART:20270215T090000' in ics and 'DTEND:20270215T100000' in ics and 'VALARM' not in ics and pg.locator('#pRem').count() == 0 and 'SUMMARY:1 · Základy' in ics, ics[:300])
    check('.ics: CRLF a název souboru', '\r\n' in ics and dl.value.suggested_filename == '1-Zaklady.ics')
    pg.click('#pClose')
    # ---- duplikace tématu ----
    zid = pg.evaluate("Object.values(__mm.M.nodes).find(n=>n.text==='1 · Základy').id")
    sub = lambda i: pg.evaluate("i=>{const N=__mm.M.nodes;let c=0;const w=x=>{for(const k of N[x].children){c++;w(k)}};w(i);return c}", i)
    n0 = pg.evaluate("Object.keys(__mm.M.nodes).length"); k0 = sub(zid)
    pg.evaluate(f"__mm.sel='{zid}'"); pg.evaluate("toggleProps(false)"); pg.wait_for_timeout(150)
    rb(pg, 'Duplikovat', 'Domů')
    if k0:
        check('duplikace: u tématu s podtématy nabídne volbu', pg.is_visible('#dupMenu') and pg.locator('#dupMenu [data-d]').count() == 2)
        pg.click('#dupMenu [data-d="1"]'); pg.wait_for_timeout(300)
    d1 = pg.evaluate("(z=>{const N=__mm.M.nodes,P=N[N[z].parent],i=P.children.indexOf(z);return {next:P.children[i+1],sel:__mm.sel}})('%s')" % zid)
    dn = pg.evaluate(f"JSON.parse(JSON.stringify(__mm.M.nodes['{d1['next']}']))")
    check('duplikace s podvětví: kopie hned pod originálem, stejný obsah i podtémata', d1['next'] == d1['sel'] and dn['text'] == '1 · Základy' and dn['id'] != zid and sub(dn['id']) == k0 and pg.evaluate("Object.keys(__mm.M.nodes).length") == n0 + 1 + k0, (dn.get('text'), sub(dn['id']), k0))
    check('duplikace: kopíruje termín i přílohu', dn.get('due') == '2027-02-15' and dn.get('files', [{}])[0].get('name') == 'Smlouva.docx')
    pg.keyboard.press('Control+z'); pg.wait_for_timeout(200)
    check('duplikace jde vrátit (Ctrl+Z)', pg.evaluate("Object.keys(__mm.M.nodes).length") == n0)
    pg.evaluate(f"__mm.sel='{zid}'"); pg.wait_for_timeout(100); pg.keyboard.press('Control+Shift+D'); pg.wait_for_timeout(300)
    dn2 = pg.evaluate("JSON.parse(JSON.stringify(__mm.M.nodes[__mm.sel]))")
    check('Ctrl+Shift+D: jen téma bez podřízených', dn2['id'] != zid and dn2['text'] == '1 · Základy' and dn2['children'] == [] and pg.evaluate("Object.keys(__mm.M.nodes).length") == n0 + 1)
    pg.keyboard.press('Control+z'); pg.wait_for_timeout(200)
    # ---- export do Excelu a PDF ----
    rb(pg, 'Export', 'Domů')
    check('export: tlačítka Excel a PDF v okně exportu', pg.is_visible('#expSheet') and pg.is_visible('#bXlsx') and pg.is_visible('#bPdf'))
    with pg.expect_download() as dl:
        pg.click('#bXlsx')
    import openpyxl, datetime
    import shutil; shutil.copy(dl.value.path(), f'{OUT}/export.xlsx'); wb = openpyxl.load_workbook(f'{OUT}/export.xlsx'); ws = wb.active
    hdr = [c.value for c in ws[1]]; rows = list(ws.iter_rows(min_row=2, values_only=True))
    zr = next((r for r in rows if r[1] == '1 · Základy'), None)
    check('Excel: platný .xlsx, hlavička a řádek za každé téma', dl.value.suggested_filename.endswith('.xlsx') and hdr[:3] == ['Úroveň', 'Téma', 'Větev'] and len(rows) == n0 and rows[0][0] == 0, (hdr[:3], len(rows), n0))
    check('Excel: termín jako datum, čeština, filtr a ukotvená hlavička', zr and isinstance(zr[7], datetime.datetime) and zr[7].date() == datetime.date(2027, 2, 15) and ws.auto_filter.ref and ws.freeze_panes == 'A2', zr)
    sel_before = pg.evaluate("__mm.sel")
    with pg.expect_download(timeout=30000) as dl:
        pg.click('#bPdf')
    import pypdf
    shutil.copy(dl.value.path(), f'{OUT}/export.pdf'); pdf = pypdf.PdfReader(f'{OUT}/export.pdf')
    check('PDF: mapa na první stránce, osnova na dalších', dl.value.suggested_filename.endswith('.pdf') and len(pdf.pages) >= 2 and len(pdf.pages[0].images) >= 1, len(pdf.pages))
    st = pg.evaluate("[__mm.sel,document.documentElement.getAttribute('data-theme'),localStorage.getItem('mb.theme')]")
    check('PDF: po exportu zůstane vzhled i výběr jako předtím', st[0] == sel_before and st[1] == st[2], (st, sel_before))
    pg.click('#expSheet [data-close]')

    # ---- AI generování ----
    rb(pg, 'Nová mapa z AI', 'AI'); pg.wait_for_timeout(300)
    pg.fill('#prompt', 'výlet'); pg.press('#prompt', 'Enter'); pg.wait_for_timeout(700)
    check('AI vytvoří mapu přes vlastní klíč', node(pg, 'Vlak') is not None and calls(pg, 'ai')[-1]['head'].startswith('Create a mind map'))

    # ---- audio -> mapa s odhadem ----
    rb(pg, 'Z audia / videa', 'AI')
    pg.set_input_files('#medIn', f'{FIX}/porada.wav'); pg.wait_for_timeout(1500)
    body = pg.inner_text('#medBody')
    check('odhad: délka 1 min zjištěna', '1 min 0 s' in body, body[:200])
    check('odhad: přepis $0,003, AI ≈ $0,024, celkem ≈ $0,027', '$0,0030' in body and '$0,024' in body and '$0,027' in body, body)
    check('potvrzení je nutné (nic se nezavolalo)', not calls(pg, 'transcribe') and not [c for c in calls(pg, 'upload') if c['name'] == 'porada.wav'])
    pg.screenshot(path=f'{OUT}/p3_estimate.png')
    pg.check('input[name=mm][value=new]'); pg.click('#mGo'); pg.wait_for_timeout(1500)
    tr = calls(pg, 'transcribe')
    check('po potvrzení: nahrání, přepis s délkou', tr and abs(tr[-1]['duration'] - 60) < 0.5 and tr[-1]['path'].endswith('porada.wav'))
    check('vznikla mapa z přepisu', node(pg, 'Objednat ochranné brýle') is not None and pg.evaluate("__mm.M.nodes[__mm.M.root].text") == 'Porada týmu')
    src = pg.evaluate("Object.values(__mm.M.nodes).find(n=>n.text.startsWith('Zdroj:'))")
    check('přepis + nahrávka uloženy v tématu Zdroj', src and 'ochranné brýle' in src['desc'] and src['files'][0]['name'] == 'porada.wav')
    check('skutečná spotřeba zobrazena', 'Skutečná spotřeba' in pg.inner_text('#medBody') and '2100' in pg.inner_text('#medBody'))
    pg.screenshot(path=f'{OUT}/p4_media_done.png')
    pg.click('#medSheet [data-close]')
    # příliš velký soubor
    rb(pg, 'Z audia / videa', 'AI')
    pg.set_input_files('#medIn', files=[{'name': 'dlouha.mp4', 'mimeType': 'video/mp4', 'buffer': b'\0' * (26 * 1024 * 1024)}]); pg.wait_for_timeout(9500)
    check('velký soubor: varování a zakázané potvrzení', 'limit' in pg.inner_text('#medBody') and pg.locator('#mGo').is_disabled())
    check('video + OpenAI: upozornění na jen zvuk', 'jen zvuk' in pg.inner_text('#medBody'))
    pg.click('#medSheet [data-close]')
    # nahrávka bez uložení přílohy se smaže
    rb(pg, 'Z audia / videa', 'AI'); pg.set_input_files('#medIn', f'{FIX}/porada.wav'); pg.wait_for_timeout(1500)
    pg.uncheck('#mKeep'); pg.click('#mGo'); pg.wait_for_timeout(1500)
    check('bez „uložit přílohu“ se soubor smaže', len(calls(pg, 'removeFile')) == 1)
    pg.click('#medSheet [data-close]')

    # ---- importy ----
    def imp(fname):
        pg.set_input_files('#impFile', f'{FIX}/{fname}'); pg.wait_for_timeout(900)
    imp('ehs.mmap')
    bz = node(pg, 'Bezpečnost práce')
    check('MindManager: struktura a kořen', pg.evaluate("__mm.M.nodes[__mm.M.root].text") == 'EHS plán 2027' and node(pg, 'Školení BOZP') and node(pg, 'Životní prostředí'))
    check('MindManager: priorita, průběh, termín, zodpovědný, poznámka', bz and bz['priority'] == 1 and bz['progress'] == 50 and bz['due'] == '2027-03-10' and bz['who'] == 'Petr' and 'Audit' in bz['desc'], bz)
    check('MindManager: odkaz a hotový úkol', node(pg, 'Školení BOZP')['files'][0]['url'] == 'https://intranet.example.com/bozp' and node(pg, 'Ergonomie')['progress'] == 100)
    check('MindManager: plovoucí téma pod kořenem', (node(pg, 'Nápad na později') or {}).get('parent') == pg.evaluate("__mm.M.root"))
    pg.screenshot(path=f'{OUT}/p5_mmap.png')
    imp('plan.xmind'); check('XMind import', node(pg, 'Design') and node(pg, 'Obsah')['desc'] == 'Texty od klienta')
    imp('out.opml'); check('OPML import', node(pg, 'B1') and node(pg, 'A')['desc'] == 'pozn')
    imp('free.mm'); check('FreeMind import', node(pg, 'Uzel 1') and 'Poznámka FM' in node(pg, 'Uzel 1')['desc'])
    imp('ikony.mmap'); check('MindManager: ikony telefon, hodiny, obálka, otazník', node(pg, 'Zavolat dodavateli').get('icons') == ['phone', 'wait'] and node(pg, 'Napsat e-mail').get('icons') == ['mail', 'question'], node(pg, 'Zavolat dodavateli'))
    imp('ukazka.mmp')
    hv = node(pg, 'Havaj'); kids = pg.evaluate("(()=>{const N=__mm.M.nodes,h=Object.values(N).find(n=>n.text==='Havaj');return h.children.map(c=>N[c].text)})()")
    rt = pg.evaluate("__mm.M.root"); cz = node(pg, 'Cestovani') or {}
    check('MindManager 2002 (.mmp): název mapy, centrální téma a čeština (cp1250)', pg.evaluate("__mm.M.title") == 'Výlety a plány' and pg.evaluate("__mm.M.nodes[__mm.M.root].text") == 'Moje cesty' and node(pg, 'Rybníky Slověnice – Hůrky'), (pg.evaluate("__mm.M.title"), pg.evaluate("__mm.M.nodes[__mm.M.root].text")))
    check('.mmp: hlavní témata pod centrálním tématem, jejich podtémata pod nimi (ne o úroveň výš)', cz.get('parent') == rt and (node(pg, 'PLÁN') or {}).get('parent') == rt and (node(pg, 'Kemp u moře') or {}).get('parent') == cz.get('id') and kids == ['Letenky', 'https://www.example.org/havaj-tipy'] and (node(pg, 'Letenky') or {}).get('children'), kids)
    check('.mmp: plovoucí téma pod centrálním tématem', (node(pg, 'Nápady na později') or {}).get('parent') == rt and (node(pg, 'Září – Chorvatsko') or {}).get('parent') == (node(pg, 'PLÁN') or {}).get('id'))
    check('.mmp: poznámky (komprimovaná i prostá)', 'Ubytování na místě' in (hv or {}).get('desc', '') and 'Letenka v akci' in hv['desc'] and (node(pg, 'Kemp u moře') or {}).get('desc') == 'Z Arles asi 30 km k moři.', hv)
    check('.mmp: odkazy – https jako odkaz v kartě, http v textu', node(pg, 'https://www.example.org/havaj-tipy')['files'][0]['url'] == 'https://www.example.org/havaj-tipy' and 'Odkaz: http://example.cz/akce-letenky' in node(pg, 'http://example.cz/akce-letenky').get('desc', ''))
    imp('poskozeny.mmp'); check('.mmp: nečitelný soubor – srozumitelná chyba místo pádu', 'žádná témata' in pg.inner_text('#msg'), pg.inner_text('#msg'))
    imp('ikony.mm'); check('FreeMind: ikony (obálka, nápověda → otázka, varování → důležité, neznámá se ignoruje)', node(pg, 'Napsat Petrovi').get('icons') == ['mail', 'question'] and node(pg, 'Důležité').get('icons') == ['alert'] and not node(pg, 'Bez ikony').get('icons'), node(pg, 'Napsat Petrovi'))
    # ---- klikací odkazy (http, https, www i holá doména) ----
    lid = pg.evaluate("Object.values(__mm.M.nodes).find(n=>n.text==='Napsat Petrovi').id")
    pg.evaluate("window.__opened=[];window.open=(u)=>{window.__opened.push(u);return null}")
    pg.evaluate(f"__mm.sel='{lid}'"); pg.evaluate("toggleProps(true)"); pg.wait_for_timeout(200)
    pg.click('#pDescEd'); pg.fill('#pDesc', 'Viz https://webdesignlab.cz a www.seznam.cz/mapy, mail hana@firma.cz, konec věty.Další věta, verze 1.2, soubor.pdf, webdesignlab.cz'); pg.keyboard.press('Tab'); pg.wait_for_timeout(400)
    hrefs = pg.evaluate("[...document.querySelectorAll('#pDescView a')].map(a=>a.href)")
    check('odkazy: v kartě klikací přímo v textu (https, www); holou doménu, e-mail, čísla, soubory a chybějící mezeru za tečkou ignoruje', pg.is_visible('#pDescView') and pg.is_hidden('#pDesc') and hrefs == ['https://webdesignlab.cz/', 'https://www.seznam.cz/mapy'], hrefs)
    check('odkazy: v textu karty se otevírají do nové záložky bezpečně', pg.evaluate("[...document.querySelectorAll('#pDescView a')].every(a=>a.target==='_blank'&&a.rel.includes('noopener'))") and 'konec věty.Další' in pg.inner_text('#pDescView'))
    pg.click('#pDescView', position={'x': 5, 'y': 5}); pg.wait_for_timeout(200)
    check('odkazy: klik do textu mimo odkaz přepne na úpravu', pg.is_visible('#pDesc') and pg.evaluate("document.activeElement.id") == 'pDesc')
    pg.keyboard.press('Tab'); pg.wait_for_timeout(300)
    toggle_off = pg.evaluate("toggleProps(false)"); pg.wait_for_timeout(200)
    check('odkazy: v mapě ikonka ↗ s počtem odkazů', pg.locator(f'.lk[data-lk="{lid}"]').count() == 1 and '2' in pg.locator(f'.lk[data-lk="{lid}"]').text_content())
    pg.locator(f'.lk[data-lk="{lid}"] rect').click(); pg.wait_for_timeout(200)
    mh = pg.evaluate("[...document.querySelectorAll('#lkMenu a')].map(a=>a.href)")
    check('odkazy: víc odkazů → nabídka k výběru', pg.is_visible('#lkMenu') and mh == ['https://webdesignlab.cz/', 'https://www.seznam.cz/mapy'], mh)
    pg.keyboard.press('Escape')
    pg.evaluate(f"__mm.sel='{lid}'"); pg.evaluate("toggleProps(true)"); pg.wait_for_timeout(200)
    pg.click('#pDescEd'); pg.fill('#pDesc', 'Rezervace na http://kemp.example.cz/rezervace.'); pg.keyboard.press('Tab'); pg.wait_for_timeout(300)
    pg.evaluate("toggleProps(false)"); pg.wait_for_timeout(200); pg.evaluate("window.__opened=[]")
    pg.locator(f'.lk[data-lk="{lid}"] rect').click(); pg.wait_for_timeout(200)
    check('odkazy: jeden odkaz (i http) se otevře rovnou, bez tečky na konci', pg.evaluate("window.__opened") == ['http://kemp.example.cz/rezervace'], pg.evaluate("window.__opened"))
    check('odkazy: kliknutí na ikonku nespustí úpravu tématu', pg.evaluate("document.getElementById('ed').hidden"))
    pg.evaluate("__mm.M.nodes['%s'].open=true" % lid); pg.evaluate("refresh(true)"); pg.wait_for_timeout(400); pg.evaluate("window.__opened=[]")
    pg.locator(f'.n[data-id="{lid}"] .lkt').first.click(); pg.wait_for_timeout(200)
    check('odkazy: v rozbalené kartě v mapě je odkaz v textu klikací', pg.evaluate("window.__opened") == ['http://kemp.example.cz/rezervace'], pg.evaluate("window.__opened"))
    pg.evaluate("__mm.M.nodes['%s'].open=false" % lid); pg.evaluate("refresh(true)"); pg.wait_for_timeout(300)
    pg.evaluate("showView('outline')"); pg.wait_for_timeout(300)
    pg.locator(f'.lki[data-lki="{lid}"]').click(); pg.wait_for_timeout(200)
    check('odkazy: v osnově ikonka ↗ otevře odkaz', pg.evaluate("window.__opened.length") == 2)
    pg.evaluate("showView('map')"); pg.wait_for_timeout(200)
    # ---- AI: více odkazů na jedné kartě ----
    hid = pg.evaluate("Object.values(__mm.M.nodes).find(n=>n.text==='Napsat Petrovi').id")
    pg.evaluate("__mm.M.nodes['%s'].desc='Původní poznámka'" % hid)
    pg.evaluate("window.__aiNext=JSON.stringify({message:'ok',ops:[{op:'mark',id:'%s',links:['https://a.example.cz/1','www.b.example.cz','https://a.example.cz/1','nesmysl'],text_add:'Další tipy: https://c.example.cz a www.d.example.cz'}]})" % hid)
    pg.evaluate("__mm.aiOps('dej sem odkazy')"); pg.wait_for_timeout(400)
    an = node(pg, 'Napsat Petrovi')
    check('AI: přidá víc odkazů na jednu kartu (bez duplicit a nesmyslů) a text doplní, nepřepíše', [f['url'] for f in an.get('files', []) if f['kind'] == 'link'] == ['https://a.example.cz/1', 'https://www.b.example.cz/'] and an['desc'].startswith('Původní poznámka') and 'c.example.cz' in an['desc'] and pg.evaluate("nodeLinks(__mm.M.nodes['%s']).length" % hid) == 4, an)
    check('AI: vidí v osnově existující odkazy karty', 'odkazy: https://' in pg.evaluate("outline()"))
    # ---- e-mail do mapy ----
    imid = pg.evaluate("__mm.M.id"); ititle = pg.evaluate("__mm.M.title")
    rb(pg, 'E-mail do mapy', 'Domů')
    check('e-mail do mapy: okno s vysvětlením a tlačítkem pro zapnutí', pg.is_visible('#inboxSheet') and pg.is_visible('#ibMake') and pg.is_hidden('#ibOn'))
    pg.click('#ibMake'); pg.wait_for_timeout(300)
    pg.screenshot(path=f'{OUT}/p8_email_do_mapy.png')
    addr = pg.input_value('#ibAddr')
    check('e-mail do mapy: adresa nese název mapy a účtu a tajný token', pg.is_visible('#ibOn') and addr.endswith('.hana.a1b2c3d4e5f6a7b8c9d0e1f2@in.mindbranch.cz') and addr.split('@')[0].count('.') == 2, addr)
    pg.click('#ibNew'); pg.click('#ibNew'); pg.wait_for_timeout(300)
    check('e-mail do mapy: výměna adresy (s potvrzením) dá nový token', 'b1b2c3d4e5f6a7b8c9d0e1f2@' in pg.input_value('#ibAddr') and calls(pg, 'inboxToken')[-1]['rotate'] is True)
    pg.click('#ibDel'); pg.click('#ibDel'); pg.wait_for_timeout(300)
    check('e-mail do mapy: vypnutí adresy', pg.is_visible('#ibOff') and calls(pg, 'inboxDisable'))
    pg.click('#inboxSheet [data-close]')
    pg.evaluate("(m=>{const S=window.__S;S.inboxItems={[m]:[{id:'i1',subject:'Nabídka střechy',body:'Dobrý den, posílám nabídku https://example.cz/nabidka',from_email:'hana@example.cz',received_at:'2026-12-09T08:00:00Z'},{id:'i2',subject:'Faktura',body:'',from_email:'hana@example.cz',received_at:'2026-12-09T09:00:00Z'}]}})('%s')" % imid)
    pg.click('#bHome'); pg.wait_for_timeout(500)
    check('e-mail do mapy: na dlaždici počet nových e-mailů', '2 nové e-maily' in pg.inner_text(f'.tile[data-o="{imid}"]'))
    pg.click(f'.tile[data-o="{imid}"]'); pg.wait_for_timeout(1500)
    br = pg.evaluate("(()=>{const N=__mm.M.nodes,R=N[__mm.M.root];const b=R.children.map(c=>N[c]).find(n=>n.text==='Příchozí e-maily');return b?{n:b.children.map(c=>N[c].text),d:N[b.children[0]].desc,icons:b.icons}:null})()")
    check('e-mail do mapy: při otevření mapy se e-maily převezmou do větve Příchozí e-maily (založí se sama)', br and br['n'] == ['Nabídka střechy', 'Faktura'] and 'https://example.cz/nabidka' in br['d'] and 'E-mail od hana@example.cz' in br['d'] and br['icons'] == ['mail'], br)
    pg.evaluate("(m=>{const S=window.__S;S.inboxItems={[m]:[{id:'i3',subject:'Další',body:'x',from_email:'hana@example.cz',received_at:'2026-12-09T10:00:00Z'}]}})('%s')" % imid)
    pg.evaluate("__mm.pullInbox(true)"); pg.wait_for_timeout(500)
    cnt_br = pg.evaluate("(()=>{const N=__mm.M.nodes,R=N[__mm.M.root];return R.children.map(c=>N[c]).filter(n=>n.text==='Příchozí e-maily').map(b=>b.children.length)})()")
    check('e-mail do mapy: další e-mail jde do stejné větve (nezaloží druhou)', cnt_br == [3], cnt_br)
    check('importy se uložily jako nové mapy', len({c['id'] for c in calls(pg, 'saveMap')}) >= 6)
    # vložení textu z úvodní stránky (bez odrážek, jen odsazení + smíšené odrážky)
    pg.click('#bHome'); pg.wait_for_timeout(400); pg.click('#home [data-h="import"]'); pg.wait_for_timeout(200)
    check('Import z úvodní stránky otevře okno s textem', pg.is_visible('#impSheet') and pg.is_visible('#imp'))
    pg.click('.impEx summary'); pg.click('#impExUse')
    check('ukázka importu se vloží do pole', pg.input_value('#imp').startswith('# Projekt nový web'))
    pg.screenshot(path=f'{OUT}/p5_import_text.png')
    pg.fill('#imp', '# Testovací plán\nKavárna\n\tCíle\n\t\tVíce rezervací\n\tStruktura\n\t\t- Menu\n\t\t* Kontakt\n\t\t1. O nás\n\t[ ] Úkol ke kontrole')
    pg.click('#bImp'); pg.wait_for_timeout(500)
    r = pg.evaluate("(()=>{const M=__mm.M,k=t=>Object.values(M.nodes).find(n=>n.text===t);return {title:M.title,root:M.nodes[M.root].text,n:Object.keys(M.nodes).length,menu:M.nodes[k('Menu').parent].text,rez:M.nodes[k('Více rezervací').parent].text,ukol:M.nodes[k('Úkol ke kontrole').parent].text}})()")
    check('vložený text: název, kořen a vnoření podle odsazení', r['title'] == 'Testovací plán' and r['root'] == 'Kavárna' and r['n'] == 8 and r['menu'] == 'Struktura' and r['rez'] == 'Cíle' and r['ukol'] == 'Kavárna', r)
    check('po vložení textu se okno zavře a mapa je otevřená', pg.is_hidden('#impSheet') and pg.is_hidden('#home'))

    # ---- úvodní stránka: přehled, úpravy, smazání ----
    pg.click('#bHome'); pg.wait_for_timeout(500)
    check('průvodce: AI krok a vlastní mapa odškrtnuté', pg.locator('.steps li.done').count() == 2)
    pg.click('.onb [data-onb=hide]'); pg.wait_for_timeout(300)
    check('průvodce jde skrýt (uloží se do nastavení)', pg.locator('.onb').count() == 0 and calls(pg, 'savePrefs')[-1].get('onboardDone') is True)
    cnt = pg.locator('.tile[data-o]').count()
    check('logo otevře úvodní stránku se všemi mapami', pg.locator('#home').is_visible() and cnt >= 5 and pg.locator('.tile.cur').count() == 1)
    check('vyhledávání a řazení (víc než 3 mapy)', pg.locator('#hQ').is_visible())
    pg.fill('#hQ', 'plan webu'); pg.wait_for_timeout(200)
    check('hledání bez diakritiky', pg.locator('.tile[data-o]').count() == 1 and 'Plán webu' in pg.inner_text('.tile[data-o]'))
    pg.fill('#hQ', ''); pg.wait_for_timeout(200)
    # ---- duplikace mapy ----
    curid = pg.evaluate("__mm.M.id"); ntiles = pg.locator('.tile[data-o]').count()
    srcfiles = pg.evaluate("Object.values(__mm.M.nodes).reduce((a,n)=>a+(n.files||[]).filter(f=>f.path).length,0)")
    pg.locator(f'.tile[data-o="{curid}"] [data-menu]').click(); pg.click('#tileMenu [data-m=dup]'); pg.wait_for_timeout(1500)
    sv = calls(pg, 'saveMap')[-1]; ups = [u for u in calls(pg, 'upload') if u['mapId'] == sv['id']]
    check('duplikace mapy: nová dlaždice „(kopie)“ se stejným počtem témat', pg.locator('.tile[data-o]').count() == ntiles + 1 and sv['title'].endswith('(kopie)') and sv['id'] != curid and sv['n'] == pg.evaluate("Object.keys(__mm.M.nodes).length"), sv)
    check('duplikace mapy: přílohy zkopírované do nové mapy', len(ups) == srcfiles, (len(ups), srcfiles))
    cnt += 1
    # ---- složky ----
    pg.fill('#fName', 'Práce'); pg.click('#fAdd'); pg.wait_for_timeout(300)
    pf = calls(pg, 'savePrefs')[-1]
    check('složky: nová složka se uloží do nastavení a otevře (prázdná s nápovědou)', [f['n'] for f in pf.get('folders', [])] == ['Práce'] and 'Práce' in pg.locator('.fchip.on').inner_text() and pg.locator('.tile[data-o]').count() == 0 and 'Ve složce zatím nic není' in pg.inner_text('#home'))
    fid = pf['folders'][0]['id']
    pg.click('.fchip[data-folder=""]'); pg.wait_for_timeout(200)
    pw = pg.locator('.tile[data-o]', has_text='Plán webu'); pwid = pw.get_attribute('data-o')
    pw.locator('[data-menu]').click(); pg.click('#tileMenu [data-m=move]'); pg.wait_for_timeout(200)
    check('složky: ⋯ → Přesunout do složky nabídne složky i Bez složky', pg.is_visible('#folderMenu') and pg.locator('#folderMenu [data-fm]').count() == 2)
    pg.click(f'#folderMenu [data-fm="{fid}"]'); pg.wait_for_timeout(300)
    check('složky: přesun uložen, ve Všech mapách štítek složky', calls(pg, 'savePrefs')[-1]['mf'].get(pwid) == fid and 'Práce' in pg.locator(f'.tile[data-o="{pwid}"] .fb').inner_text())
    pg.screenshot(path=f'{OUT}/p6_slozky.png')
    pg.click(f'.fchip[data-folder="{fid}"]'); pg.wait_for_timeout(200)
    check('složky: ve složce jen její mapy', pg.locator('.tile[data-o]').count() == 1 and 'Plán webu' in pg.inner_text('.tile[data-o]'))
    pg.click('.fchip[data-folder="-"]'); pg.wait_for_timeout(200)
    check('složky: Bez složky ukáže ostatní', pg.locator('.tile[data-o]').count() == cnt - 1 and pg.locator(f'.tile[data-o="{pwid}"]').count() == 0)
    pg.click(f'.fchip[data-folder="{fid}"]'); pg.fill('#hQ', 'EHS'); pg.wait_for_timeout(250)
    check('složky: hledání prohledá všechny složky', pg.locator('.tile[data-o]', has_text='EHS plán 2027').count() == 1)
    pg.fill('#hQ', ''); pg.wait_for_timeout(200)
    pg.click('#fRen'); pg.fill('.fren', 'Klienti'); pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    check('složky: přejmenování', [f['n'] for f in calls(pg, 'savePrefs')[-1]['folders']] == ['Klienti'] and 'Klienti' in pg.locator('.fchip.on').inner_text())
    pg.click('#fDel'); pg.click('#fDel'); pg.wait_for_timeout(300)
    check('složky: smazání složky nesmaže mapy', calls(pg, 'savePrefs')[-1]['folders'] == [] and not calls(pg, 'savePrefs')[-1]['mf'] and pg.locator('.tile[data-o]').count() == cnt and not calls(pg, 'deleteMap'))
    t = pg.locator('.tile[data-o]', has_text='Plán webu')
    t.locator('[data-menu]').click(); pg.click('#tileMenu [data-m=edit]'); pg.wait_for_timeout(200)
    check('úprava: dialog s 18 ikonami', pg.locator('#metaSheet').is_visible() and pg.locator('#mtIcons [data-ic]').count() == 18)
    pg.fill('#mtTitle', 'Web pro kavárnu'); pg.fill('#mtDesc', 'Struktura a obsah nového webu'); pg.click('#mtIcons [data-ic=rocket]'); pg.click('#mtSave'); pg.wait_for_timeout(300)
    um = calls(pg, 'updateMapMeta')[-1]
    check('úprava: uloží název, popis a ikonu', um['title'] == 'Web pro kavárnu' and um['description'].startswith('Struktura') and um['icon'] == 'rocket', um)
    check('úprava: dlaždice se překreslí', 'Struktura a obsah' in pg.inner_text('.tile[data-o]:has-text("Web pro kavárnu")'))
    pg.screenshot(path=f'{OUT}/p0b_home_tiles.png')
    d = pg.locator('.tile[data-o]', has_text='EHS plán 2027')
    d.locator('[data-menu]').click(); pg.click('#tileMenu [data-m=del]'); pg.wait_for_timeout(100)
    check('smazání chce potvrzení', not calls(pg, 'deleteMap') and 'Opravdu' in pg.inner_text('#tileMenu [data-m=del]'))
    pg.click('#tileMenu [data-m=del]'); pg.wait_for_timeout(400)
    check('smazání mapy (s potvrzením)', len(calls(pg, 'deleteMap')) == 1 and pg.locator('.tile[data-o]').count() == cnt - 1)
    pg.locator('.tile[data-o]', has_text='Web pro kavárnu').click(); pg.wait_for_timeout(500)
    check('otevření jiné mapy', pg.evaluate("__mm.M.nodes[__mm.M.root].text") == 'Plán webu' and pg.input_value('#title') == 'Web pro kavárnu')
    check('ikona a popis přežijí uložení mapy', pg.evaluate("__mm.M.icon") == 'rocket')

    # ---- sdílení a živá spolupráce ----
    pg.locator('.tile[data-o]', has_text='Web pro kavárnu').click() if pg.locator('#home').is_visible() else None; pg.wait_for_timeout(400)
    pg.click('#bShare'); pg.wait_for_timeout(300)
    check('sdílení: dialog s vlastníkem', pg.locator('#shareSheet').is_visible() and 'vlastník' in pg.inner_text('#shList'))
    pg.fill('#shEmail', 'nikdo@example.cz'); pg.click('#shForm button'); pg.wait_for_timeout(300)
    check('sdílení: neexistující účet srozumitelně odmítnut', 'nemá účet' in pg.inner_text('#shSt'))
    pg.fill('#shEmail', 'petr@example.cz'); pg.select_option('#shRole', 'editor'); pg.click('#shForm button'); pg.wait_for_timeout(500)
    check('sdílení: nasdíleno a živý kanál spuštěn', 'petr@example.cz' in pg.inner_text('#shList') and pg.evaluate('!!window.__live') and pg.evaluate("document.getElementById('bShare').classList.contains('on')"))
    pg.click('#shLinkMake'); pg.wait_for_timeout(300)
    check('veřejný odkaz: vytvořen a zobrazen', pg.input_value('#shLinkUrl').endswith('#v=' + 'b' * 64) and pg.locator('#shLinkOn').is_visible())
    pg.click('#shLinkDel'); pg.wait_for_timeout(300)
    check('veřejný odkaz: zrušení', pg.locator('#shLinkOff').is_visible() and len(calls(pg, 'deleteLink')) == 1)
    pg.click('#shareSheet [data-close]')
    rid = pg.evaluate('__mm.M.root')
    pg.evaluate("t=>{const n=Object.values(__mm.M.nodes).find(n=>n.parent===__mm.M.root);window.__tid=n.id}", None)
    tid = pg.evaluate('window.__tid')
    bx = pg.locator(f'.n[data-id="{tid}"] rect.b, .n[data-id="{tid}"]').first.bounding_box(); pg.mouse.dblclick(bx['x'] + 15, bx['y'] + 8); pg.wait_for_timeout(150)
    pg.keyboard.press('Control+a'); pg.keyboard.type('Upraveno živě'); pg.keyboard.press('Enter'); pg.wait_for_timeout(1500)
    sent = pg.evaluate('window.__live.sent')
    check('živě: změna odejde ostatním jen jako změněné téma', any(tid in p['up'] and p['up'][tid]['text'] == 'Upraveno živě' for p in sent) and all(len(p['up']) <= 2 for p in sent), sent)
    check('živě: ukládání po tématech (patch), ne celá mapa', any(tid in c['up'] for c in calls(pg, 'patchMap')))
    pg.evaluate("rid=>window.__live.h.patch({map:__mm.M.id,up:{'peerNode':{id:'peerNode',text:'Od Petra',parent:rid,children:[]}},del:[],meta:{}})", rid)
    pg.wait_for_timeout(400)
    check('živě: změna od kolegy se objeví a strom se opraví', pg.evaluate("!!__mm.M.nodes.peerNode && __mm.M.nodes[__mm.M.root].children.includes('peerNode')") and 'Od Petra' in pg.evaluate("document.getElementById('nodes').textContent"))
    pg.evaluate("t=>window.__live.h.presence({'peer-petr':[{uid:'peer-petr',email:'petr@example.cz',sel:t}]})", tid); pg.wait_for_timeout(300)
    check('přítomnost: avatar kolegy a jeho vybrané téma', pg.locator('#pres .av').count() == 1 and pg.locator('.n rect.peer').count() == 1)
    pg.screenshot(path=f'{OUT}/p8_live.png')
    pg.click('#bHome'); pg.wait_for_timeout(500)
    check('úvodní stránka: štítek „Sdíleno s 1 člověkem“', 'Sdíleno s 1' in pg.inner_text('#tiles'))
    # mapa sdílená se mnou jen ke čtení
    pg.evaluate("""(()=>{const S=window.__S;S.maps['22222222-aaaa-bbbb-cccc-000000000001']={id:'22222222-aaaa-bbbb-cccc-000000000001',title:'Plán týmu (sdílený)',layout:'map',root:'gr',nodes:{gr:{id:'gr',text:'Plán týmu',parent:null,children:[]}},t:Date.now(),role:'viewer',owner_email:'petr@example.cz'}})()""")
    pg.click('#bHome'); pg.wait_for_timeout(600)
    check('sdílená mapa na úvodní stránce s vlastníkem a oprávněním', 'Sdílí petr@example.cz · jen čtení' in pg.inner_text('#tiles'))
    pg.locator('.tile[data-o]', has_text='Plán týmu').click(); pg.wait_for_timeout(500)
    n0 = len(calls(pg, 'patchMap'))
    rb2 = pg.locator('.n').first.bounding_box(); pg.mouse.dblclick(rb2['x'] + rb2['width'] / 2, rb2['y'] + rb2['height'] / 2); pg.wait_for_timeout(300)
    check('jen čtení: úpravy zablokované s vysvětlením', 'jen ke čtení' in pg.inner_text('#msg') and len(calls(pg, 'patchMap')) == n0 and pg.locator('#ed').is_hidden() if pg.locator('#ed').count() else 'jen ke čtení' in pg.inner_text('#msg'))
    pg.click('#bHome'); pg.wait_for_timeout(400)
    t2 = pg.locator('.tile[data-o]', has_text='Plán týmu'); t2.locator('[data-menu]').click(); pg.wait_for_timeout(100)
    check('sdílená mapa: v menu Opustit místo Smazat', pg.locator('#tileMenu [data-m=leave]').is_visible() and pg.locator('#tileMenu [data-m=del]').is_hidden())
    pg.keyboard.press('Escape'); pg.mouse.click(5, 5); pg.wait_for_timeout(100)

    # ---- záloha účtu ----
    import zipfile, json as _json
    nmaps = pg.evaluate("Object.values(JSON.parse(localStorage.getItem('__mock')).maps).filter(m=>!m.role||m.role==='owner').length")
    with pg.expect_download() as dl:
        pg.click('#bHome'); pg.wait_for_timeout(400); pg.click('#home [data-h=backup]')
    z = zipfile.ZipFile(dl.value.path()); names = z.namelist(); man = _json.loads(z.read('manifest.json'))
    check('záloha: ZIP s manifestem a všemi mapami', man['format'] == 'mindbranch-backup' and man['maps'] == nmaps and len([n for n in names if n.startswith('mapy/') and n.endswith('.json')]) == nmaps, (man, nmaps))
    check('záloha: čitelné osnovy .md', len([n for n in names if n.endswith('.md')]) == nmaps)
    att = [n for n in names if n.startswith('prilohy/')]
    check('záloha: přílohy (Word, nahrávka)', any(n.endswith('Smlouva.docx') for n in att) and any(n.endswith('porada.wav') for n in att) and len(z.read([n for n in att if n.endswith('Smlouva.docx')][0])) > 0)
    ai = z.read('nastaveni-ai.json').decode()
    check('záloha: bez API klíčů', 'sk-' not in ai and 'wxyz' not in ai and 'anthropic' in ai)
    check('záloha: spotřeba CSV a čti-mě', 'spotreba-ai.csv' in names and 'CTI-ME.txt' in names and dl.value.suggested_filename.startswith('mindbranch-zaloha-'))
    open('/tmp/zaloha.zip', 'wb').write(open(dl.value.path(), 'rb').read())
    up0 = len(calls(pg, 'upload'))
    pg.set_input_files('#restoreIn', '/tmp/zaloha.zip'); pg.wait_for_timeout(2500)
    nm2 = pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('__mock')).maps).length")
    check('obnova: mapy přidány jako kopie', nm2 == nmaps * 2 + 1, (nmaps, nm2))
    check('obnova: přílohy znovu nahrány', len(calls(pg, 'upload')) - up0 >= 2 and 'Obnoveno' in pg.inner_text('#msg'))
    check('obnova na úvodní stránce: hláška je vidět a dlaždice přibyly', pg.locator('#home').is_visible() and pg.locator('#msg').is_visible() and pg.locator('.tile[data-o]').count() == nm2)
    pg.set_input_files('#restoreIn', f'{FIX}/plan.xmind'); pg.wait_for_timeout(800)
    check('obnova: jiný soubor odmítnut srozumitelně (viditelně)', 'není záloha' in pg.inner_text('#msg') and pg.locator('#msg').is_visible())

    # ---- můj účet ----
    pg.click('#bAcct'); pg.click('#amAcc'); pg.wait_for_timeout(200)
    check('Můj účet: e-mail a Google', pg.locator('#accSheet').is_visible() and 'hana@example.cz' in pg.inner_text('#acEmail') and 'Google' in pg.inner_text('#acProv'))
    n0 = len(calls(pg, 'setPassword'))
    pg.fill('#acPw1', 'noveheslo123'); pg.fill('#acPw2', 'jineheslo123'); pg.click('#acPwForm button'); pg.wait_for_timeout(200)
    check('změna hesla: neshodná hesla odmítnuta', len(calls(pg, 'setPassword')) == n0 and 'neshodují' in pg.inner_text('#acPwSt'))
    pg.fill('#acPw2', 'noveheslo123'); pg.click('#acPwForm button'); pg.wait_for_timeout(300)
    check('změna hesla uložena', calls(pg, 'setPassword')[-1] == 12 and 'změněno' in pg.inner_text('#acPwSt'))
    pg.fill('#acEm', 'hana@example.cz'); pg.click('#acEmForm button'); pg.wait_for_timeout(200)
    check('změna e-mailu: stejná adresa odmítnuta', not calls(pg, 'changeEmail'))
    pg.fill('#acEm', 'nova@example.cz'); pg.click('#acEmForm button'); pg.wait_for_timeout(300)
    check('změna e-mailu: potvrzení odesláno na obě adresy', calls(pg, 'changeEmail') == ['nova@example.cz'] and 'nova@example.cz' in pg.inner_text('#acEmSt'))
    check('další e-maily: prázdný seznam', 'Zatím žádné' in pg.inner_text('#acAlt'))
    pg.fill('#acAltEm', 'hana@example.cz'); pg.click('#acAltForm button'); pg.wait_for_timeout(200)
    check('další e-maily: hlavní e-mail odmítnut bez volání serveru', not calls(pg, 'addEmail') and 'hlavní' in pg.inner_text('#acAltSt'))
    pg.fill('#acAltEm', 'Prace@Firma.cz'); pg.click('#acAltForm button'); pg.wait_for_timeout(300)
    check('další e-maily: ověření odesláno, adresa čeká na potvrzení', calls(pg, 'addEmail') == ['prace@firma.cz'] and 'odešel' in pg.inner_text('#acAltSt') and 'čeká na potvrzení' in pg.inner_text('#acAlt'))
    pg.fill('#acAltEm', 'cizi@firma.cz'); pg.click('#acAltForm button'); pg.wait_for_timeout(300)
    check('další e-maily: chyba serveru srozumitelně', 'jiný účet' in pg.inner_text('#acAltSt'))
    pg.evaluate("__S.alt[0].verified_at='2026-12-09T10:00:00Z';__S.alt.push({id:'e9',email:'druha@firma.cz',verified_at:null})")
    pg.click('#accSheet [data-close]'); pg.click('#bAcct'); pg.click('#amAcc'); pg.wait_for_timeout(300)
    check('další e-maily: ověřená adresa označená', '✓ ověřeno' in pg.inner_text('#acAlt') and pg.locator('#acAlt li').count() == 2)
    pg.screenshot(path=f'{OUT}/p6b_my_account.png')
    btn = pg.locator('#acAlt li', has_text='druha@firma.cz').locator('button'); btn.click(); pg.wait_for_timeout(100)
    check('další e-maily: odebrání chce potvrzení', not calls(pg, 'removeEmail') and 'Opravdu' in btn.inner_text())
    btn.click(); pg.wait_for_timeout(300)
    check('další e-maily: adresa odebrána', calls(pg, 'removeEmail') == ['e9'] and pg.locator('#acAlt li').count() == 1)
    pg.click('#accSheet [data-close]')

    # ---- správa uživatelů ----
    pg.click('#bAcct'); pg.click('#amAdm'); pg.wait_for_timeout(400)
    check('seznam uživatelů', pg.locator('#admList tr').count() == 2 and 'Pozván' in pg.inner_text('#admList'))
    check('správa: čekající žádost o pozvánku', pg.locator('#reqBox').is_visible() and 'petra@example.cz' in pg.inner_text('#reqList'))
    pg.locator('#reqList button', has_text='Schválit').click(); pg.wait_for_timeout(400)
    check('správa: schválení žádosti v aplikaci', any(c.get('action') == 'decide-request' and c.get('decision') == 'approve' for c in calls(pg, 'admin')) and pg.locator('#reqBox').is_hidden())
    pg.fill('#invEmail', 'novy@example.cz'); pg.click('#invForm button'); pg.wait_for_timeout(300)
    check('pozvánka odeslána', any(c.get('action') == 'invite' and c.get('email') == 'novy@example.cz' for c in calls(pg, 'admin')) and 'odeslána' in pg.inner_text('#admSt'))
    pg.locator('#admList button', has_text='Zablokovat').click(); pg.wait_for_timeout(300)
    check('blokace uživatele', any(c.get('action') == 'disable' for c in calls(pg, 'admin')))
    check('sebe nelze blokovat (žádné tlačítko)', '(ty)' in pg.inner_text('#admList'))
    pg.screenshot(path=f'{OUT}/p6_admin.png')
    pg.click('#admSheet [data-close]')

    # ---- odhlášení ----
    pg.click('#bAcct'); pg.click('#amOut'); pg.wait_for_timeout(1200)
    check('odhlášení -> přihlašovací obrazovka', pg.locator('#fLogin').is_visible())
    check('žádné JS chyby (desktop)', not errs, errs)
    ctx.close()

    # ---- Google: účet bez pozvánky ----
    ctx, pg, errs = page_with(b, logged=False, url=URL + '?error=server_error&error_description=Database+error+saving+new+user')
    check('Google bez pozvánky: srozumitelná hláška a čistá adresa', 'nemá pozvánku' in pg.inner_text('#aMsg') and 'error' not in pg.url)
    ctx.close()

    # ---- veřejný náhled bez přihlášení ----
    ctx, pg, errs = page_with(b, url=URL + '?overit-email=' + 'ok' + 'A' * 40)
    check('ověřovací odkaz (přihlášená): potvrzeno a adresa vyčištěna', calls(pg, 'verifyEmail') and 'ověřený' in pg.inner_text('#msg') and 'overit' not in pg.url)
    ctx.close()
    ctx, pg, errs = page_with(b, logged=False, url=URL + '?overit-email=' + 'ex' + 'A' * 40)
    check('ověřovací odkaz (nepřihlášená): vypršení vidět na přihlášení', 'vypršel' in pg.inner_text('#aMsg'))
    ctx.close()
    ctx, pg, errs = page_with(b, logged=False, url=URL + '#v=' + 'a' * 64)
    pg.wait_for_timeout(600)
    check('náhled: mapa bez přihlášení, lišta s názvem', pg.locator('#auth').is_hidden() and 'Projekt Vánoce' in pg.evaluate("document.getElementById('nodes').textContent") and 'Veřejná mapa' in pg.inner_text('#viewBar'))
    check('náhled: bez účtu, úprav a AI', pg.locator('#bAcct').is_hidden() and pg.locator('#bShare').is_hidden() and pg.locator('.tab[data-tab="Domů"]').is_hidden() and pg.locator('.dock .ai').is_hidden())
    kb = pg.locator('.n', has_text='Karta s textem').bounding_box(); pg.mouse.click(kb['x'] + 10, kb['y'] + kb['height'] / 2); pg.wait_for_timeout(300)
    check('náhled: klik otevře kartu jen ke čtení', pg.locator('#props').is_visible() and pg.input_value('#pDesc') == 'Tajný plán večírku' and pg.locator('#pTagIn').is_hidden())
    pg.mouse.dblclick(kb['x'] + 10, kb['y'] + kb['height'] / 2); pg.wait_for_timeout(300)
    check('náhled: úpravy zablokované', 'náhled jen ke čtení' in pg.inner_text('#msg') and not calls(pg, 'saveMap'))
    check('náhled: sbalená větev je zavřená', 'Skrytý úkol' not in pg.evaluate("document.getElementById('nodes').textContent"))
    pg.locator('.tog[data-t="g"]').click(); pg.wait_for_timeout(500)
    check('náhled: sbalenou větev jde rozbalit (jen místně, bez ukládání)', 'Skrytý úkol' in pg.evaluate("document.getElementById('nodes').textContent") and not calls(pg, 'saveMap') and not calls(pg, 'patchMap'))
    tab(pg, 'Zobrazení'); pg.locator('.rb', has_text='Úroveň 1').click(); pg.wait_for_timeout(400)
    hid = 'Skrytý úkol' not in pg.evaluate("document.getElementById('nodes').textContent")
    pg.locator('.rb', has_text='Vše').click(); pg.wait_for_timeout(400)
    check('náhled: úrovně Úroveň 1 / Vše fungují', hid and 'Skrytý úkol' in pg.evaluate("document.getElementById('nodes').textContent") and not calls(pg, 'saveMap'))
    pg.screenshot(path=f'{OUT}/p9_public_view.png')
    check('žádné JS chyby (náhled)', not errs, errs)
    ctx.close()
    ctx, pg, errs = page_with(b, logged=False, url=URL + '#v=' + 'c' * 64)
    pg.wait_for_timeout(600)
    check('náhled: neplatný odkaz srozumitelně', 'neplatí' in pg.inner_text('#viewBar') and pg.locator('#auth').is_hidden())
    ctx.close()

    # ---- člen: bez správy ----
    ctx, pg, errs = page_with(b, logged=True, role='member')
    check('člen nevidí správu uživatelů', pg.evaluate("document.getElementById('amAdm').hidden"))
    ctx.close()

    # ---- pozvánka: nastavení hesla ----
    ctx, pg, errs = page_with(b, logged=True, url=URL + '#access_token=x&type=invite')
    check('odkaz z pozvánky -> nastavení hesla', pg.locator('#fSetPw').is_visible())
    pg.fill('#aPw1', 'kratke'); pg.fill('#aPw2', 'kratke'); pg.click('#fSetPw button'); pg.wait_for_timeout(200)
    check('krátké heslo odmítnuto', not calls(pg, 'setPassword'))
    pg.fill('#aPw1', 'dlouhehesloA1'); pg.fill('#aPw2', 'dlouhehesloA2'); pg.click('#fSetPw button'); pg.wait_for_timeout(200)
    check('neshodná hesla odmítnuta', 'neshodují' in pg.inner_text('#aMsg'))
    pg.fill('#aPw2', 'dlouhehesloA1'); pg.click('#fSetPw button'); pg.wait_for_timeout(900)
    check('heslo nastaveno -> aplikace', pg.locator('#auth').is_hidden() and pg.locator('#home').is_visible() and calls(pg, 'setPassword') == [13])
    ctx.close()

    # ---- mobil ----
    # ---- prohlídka aplikace a vzhled ----
    ctx, pg, errs = page_with(b, logged=True)
    pg.evaluate("sessionStorage.removeItem('mb.tourAsked')"); pg.click('.onb li[data-onb=sample]'); pg.wait_for_timeout(1500)
    check('prohlídka: při prvním otevření ukázky nabídka (jde odmítnout)', pg.locator('#tourOffer').is_visible())
    pg.click('#toNo'); pg.wait_for_timeout(300)
    check('prohlídka: Teď ne skryje nabídku a zapamatuje si to', pg.locator('#tourOffer').is_hidden() and calls(pg, 'savePrefs')[-1].get('tourDone') is True)
    pg.click('#bHome'); pg.wait_for_timeout(500)
    check('Jak začít: 5 klikacích karet včetně prohlídky', pg.locator('.onb li.clk[data-onb]').count() == 5 and pg.locator('.onb li[data-onb=tour]').count() == 1)
    pg.click('.onb li[data-onb=tour]'); pg.wait_for_timeout(900)
    check('prohlídka: spustí se v ukázkové mapě', pg.locator('#tour').is_visible() and pg.inner_text('#tourN') == '1 / 14' and 'Vítej' in pg.inner_text('#tourT') and pg.evaluate("__mm.M.title") == 'Začínáme s MindBranch')
    seen = []
    for i in range(13):
        pg.click('#tourNext'); pg.wait_for_timeout(450); seen.append(pg.inner_text('#tourT'))
    check('prohlídka: projde všechny kroky (Gantt, Časová osa, Kalendář, AI, Sdílení…)', all(k in seen for k in ['Gantt', 'Časová osa', 'Kalendář', 'AI s vlastním klíčem', 'Sdílení', 'Všechny mapy']), seen)
    pg.screenshot(path=f'{OUT}/p11_tour_last.png')
    pg.click('#tourNext'); pg.wait_for_timeout(400)
    check('prohlídka: Hotovo ukončí a vrátí mapu', pg.locator('#tour').is_hidden() and pg.locator('#vw').is_hidden())
    pg.click('#bHelp'); pg.click('#bTour'); pg.wait_for_timeout(700); pg.click('#tourNext'); pg.wait_for_timeout(400)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    check('prohlídka: znovu z Nápovědy, Esc ji přeskočí', pg.locator('#tour').is_hidden())
    pg.click('#bAcct'); pg.click('#amTheme'); pg.wait_for_timeout(200)
    t1 = pg.evaluate("document.documentElement.dataset.theme||'system'")
    pg.click('#amTheme'); pg.wait_for_timeout(200)
    t2 = pg.evaluate("document.documentElement.dataset.theme||'system'")
    pg.reload(); pg.wait_for_timeout(900)
    check('vzhled: přepínání světlý → tmavý, pamatuje si ho i po obnovení', t1 == 'light' and t2 == 'dark' and pg.evaluate("document.documentElement.dataset.theme") == 'dark', (t1, t2))
    # ---- novinky po vydání ----
    latest = json.loads(open(f'{ROOT}/web/novinky.js', encoding='utf-8').read().split('=', 1)[1].strip().rstrip(';'))[0]
    pg.evaluate("(()=>{const S=JSON.parse(localStorage.getItem('__mock'));S.prefs={...S.prefs,seenVer:'1.0.0',tourDone:true};localStorage.setItem('__mock',JSON.stringify(S))})()")
    pg.reload(); pg.wait_for_timeout(2600)
    check('novinky: po vydání se ukáže banner s poslední verzí', pg.is_visible('#nwBanner') and f"Novinky ve verzi {latest['v']}" in pg.inner_text('#nwBanner') and pg.locator('#nwBanner li').count() >= 3, pg.inner_text('#nwBanner') if pg.is_visible('#nwBanner') else 'skrytý')
    pg.screenshot(path=f'{OUT}/p7_novinky.png')
    pg.click('#nwSkip'); pg.wait_for_timeout(300)
    check('novinky: Přeskočit banner zavře a zapamatuje verzi v účtu', pg.is_hidden('#nwBanner') and calls(pg, 'savePrefs')[-1].get('seenVer') == latest['v'])
    pg.reload(); pg.wait_for_timeout(2600)
    check('novinky: viděnou verzi už znovu neukáže', pg.is_hidden('#nwBanner'))
    pg.click('#bAcct'); pg.click('#amAbout'); pg.wait_for_timeout(300)
    check('novinky: menu účtu → O aplikaci a novinky ukáže všechny verze', pg.is_visible('#aboutSheet') and pg.locator('#abList details').count() >= 20 and pg.locator('#abList details[open]').count() == 1 and latest['v'] in pg.inner_text('#abVer'))
    check('novinky: technické řádky (DB, migrace) v popisu nejsou', 'migrace' not in pg.inner_text('#abList').lower() and 'DB:' not in pg.inner_text('#abList'))
    pg.click('#aboutSheet [data-close]'); pg.wait_for_timeout(200)
    pg.screenshot(path=f'{OUT}/p11_dark_home.png')
    pg.click('#bAcct'); pg.click('#amAcc'); pg.wait_for_timeout(200); pg.check('[name=acTheme][value=system]'); pg.wait_for_timeout(200)
    check('vzhled: Můj účet → podle systému', pg.evaluate("!document.documentElement.dataset.theme"))
    check('žádné JS chyby (prohlídka, vzhled)', not errs, errs)
    ctx.close()
    # ---- dvoufázové ověření ----
    ctx, pg, errs = page_with(b, logged=True)
    pg.click('#bAcct'); pg.click('#amAcc'); pg.wait_for_timeout(300)
    check('2FA: v Můj účet vypnuto s vysvětlením', 'Vypnuto' in pg.inner_text('#ac2State') and 'Authenticator' in pg.inner_text('#ac2Info'))
    pg.click('#ac2On'); pg.wait_for_timeout(300)
    check('2FA: QR kód a klíč pro aplikaci', pg.locator('#ac2Enroll').is_visible() and pg.inner_text('#ac2Secret') == 'JBSWY3DPEHPK3PXP' and pg.get_attribute('#ac2Qr', 'src').startswith('data:image/svg'))
    pg.fill('#ac2Code', '000000'); pg.click('#ac2Form button[type=submit]'); pg.wait_for_timeout(300)
    bad = pg.inner_text('#ac2St')
    pg.fill('#ac2Code', '123456'); pg.click('#ac2Form button[type=submit]'); pg.wait_for_timeout(400)
    check('2FA: špatný kód odmítnut, správný zapne', 'nesouhlasí' in bad and 'Zapnuto' in pg.inner_text('#ac2State') and pg.locator('#ac2Off').is_visible())
    pg.evaluate("(()=>{window.__S.mfa.aal='aal1';localStorage.setItem('__mock',JSON.stringify(window.__S))})()"); pg.wait_for_timeout(500)
    pg.reload(); pg.wait_for_load_state('load'); pg.wait_for_timeout(1000)
    try: pg.wait_for_selector('#fMfa', state='visible', timeout=5000)
    except Exception: pass
    check('2FA: po přihlášení chce kód, aplikace se nespustí', pg.locator('#fMfa').is_visible() and pg.locator('#home').is_hidden() and 'Dvoufázové' in pg.inner_text('#aSub'))
    pg.fill('#aCode', '111111'); pg.click('#fMfa button[type=submit]'); pg.wait_for_timeout(300)
    check('2FA: špatný kód při přihlášení', 'nesouhlasí' in pg.inner_text('#aMsg') and pg.locator('#fMfa').is_visible())
    pg.fill('#aCode', '123456'); pg.click('#fMfa button[type=submit]'); pg.wait_for_timeout(900)
    check('2FA: správný kód pustí do aplikace', pg.locator('#auth').is_hidden() and pg.locator('#home').is_visible())
    pg.click('#bAcct'); pg.click('#amAcc'); pg.wait_for_timeout(300); pg.click('#ac2Disable'); pg.click('#ac2Disable'); pg.wait_for_timeout(300)
    check('2FA: vypnutí (s potvrzením)', 'Vypnuto' in pg.inner_text('#ac2State'))
    check('žádné JS chyby (2FA)', not errs, errs)
    ctx.close()
    # ---- zamčené mapy ----
    ctx, pg, errs = page_with(b, logged=True)
    pg.click('.tile[data-o]'); pg.wait_for_timeout(700)
    mid = pg.evaluate("__mm.M.id")
    nid = pg.evaluate("Object.values(__mm.M.nodes).find(n=>n.text==='Připravit podklady').id")
    pg.evaluate(f"__mm.sel='{nid}'"); pg.evaluate("toggleProps(true)"); pg.wait_for_timeout(200)
    pg.set_input_files('#pUp', files=[{'name': 'tajne.txt', 'mimeType': 'text/plain', 'buffer': b'PRISNE TAJNY OBSAH'}]); pg.wait_for_timeout(600)
    tab(pg, 'Domů'); rb(pg, 'Zámek', 'Domů'); pg.wait_for_timeout(200)
    check('zámek: dialog s varováním o ztrátě dat, sdílení a AI', pg.locator('#lockSheet').is_visible() and 'nenávratně ztracená' in pg.inner_text('#lkOn') and 'nejde sdílet' in pg.inner_text('#lkOn') and 'kdykoli zrušit' in pg.inner_text('#lkOn'))
    pg.fill('#lkPw', 'kratke'); pg.fill('#lkPw2', 'kratke'); pg.click('#lkDo')
    e1 = pg.inner_text('#lkSt')
    pg.fill('#lkPw', 'dlouheheslo123'); pg.fill('#lkPw2', 'dlouheheslo123'); pg.click('#lkDo')
    e2 = pg.inner_text('#lkSt')
    check('zámek: kontrola délky hesla a potvrzení rizika', 'aspoň 10' in e1 and 'Potvrď' in e2)
    pg.check('#lkAck'); pg.click('#lkDo'); pg.wait_for_timeout(4000)
    stored = pg.evaluate(f"JSON.stringify(JSON.parse(localStorage.getItem('__mock')).maps['{mid}'])")
    check('zámek: uloženo jen jako šifra (žádný text témat)', '"enc"' in stored and 'Připravit podklady' not in stored and 'Stěhovací den' not in stored and '"nodes"' not in stored)
    f = pg.evaluate(f"__mm.M.nodes['{nid}'].files[0]")
    blob_txt = pg.evaluate(f"(async()=>{{const p=__mm.M.nodes['{nid}'].files[0].path;return atob(window.__S.blobs[p])}})()")
    check('zámek: příloha přešifrovaná (.enc, bez původního obsahu)', f.get('enc') and f['path'].endswith('.enc') and 'TAJNY' not in blob_txt)
    check('zámek: tlačítko Zámek zapnuté, mapa dál otevřená', pg.locator('#lockSheet').is_hidden() and 'Připravit podklady' in pg.evaluate("document.getElementById('nodes').textContent"))
    pg.evaluate(f"__mm.sel='{nid}'"); pg.evaluate("toggleProps(true)"); pg.wait_for_timeout(200)
    with ctx.expect_page() as np:
        pg.click('#pFiles a')
    newp = np.value; newp.wait_for_timeout(800)
    check('zámek: zašifrovaná příloha se otevře dešifrovaná', 'PRISNE TAJNY OBSAH' in (newp.evaluate("document.body?document.body.innerText:''") or ''))
    newp.close()
    pg.click('#bShare'); pg.wait_for_timeout(300)
    check('zámek: sdílení zablokované s vysvětlením', pg.locator('#shareSheet').is_hidden() and 'Zamčenou mapu nejde sdílet' in pg.inner_text('#msg'))
    r = pg.evaluate("(async()=>{const x=await __mm.ask('test');return [x, document.getElementById('msg').textContent]})()")
    check('zámek: AI zablokovaná s vysvětlením', r[0] is None and 'AI u zamčené mapy nejde' in r[1], r)
    pg.wait_for_timeout(600); pg.reload(); pg.wait_for_timeout(1200)
    if pg.locator('#unlockSheet').is_visible(): pg.click('#ulCancel'); pg.wait_for_timeout(400)
    if pg.locator('#home').is_hidden(): pg.click('#bHome'); pg.wait_for_timeout(400)
    check('zámek: dlaždice s označením zamčené mapy', '🔒 Zamčená heslem' in pg.inner_text('#home'))
    pg.click(f'.tile[data-o="{mid}"]'); pg.wait_for_timeout(500)
    check('zámek: otevření chce heslo', pg.locator('#unlockSheet').is_visible())
    pg.fill('#ulPw', 'spatneheslo1'); pg.click('#ulGo'); pg.wait_for_timeout(2500)
    check('zámek: špatné heslo odmítnuto', 'Nesprávné heslo' in pg.inner_text('#ulSt') and pg.locator('#unlockSheet').is_visible())
    pg.fill('#ulPw', 'dlouheheslo123'); pg.click('#ulGo'); pg.wait_for_timeout(2500)
    check('zámek: správné heslo mapu otevře', pg.locator('#unlockSheet').is_hidden() and 'Připravit podklady' in pg.evaluate("document.getElementById('nodes').textContent"))
    tab(pg, 'Domů'); rb(pg, 'Zámek', 'Domů'); pg.wait_for_timeout(200)
    pg.fill('#lkNew', 'noveheslo4567'); pg.fill('#lkNew2', 'noveheslo4567'); pg.click('#lkChange'); pg.wait_for_timeout(2500)
    check('zámek: změna hesla', 'změněné' in pg.inner_text('#lkSt'))
    pg.click('#lockSheet [data-close]'); pg.wait_for_timeout(600); pg.reload(); pg.wait_for_timeout(1200)
    if not pg.locator('#unlockSheet').is_visible():
        if pg.locator('#home').is_hidden(): pg.click('#bHome'); pg.wait_for_timeout(400)
        pg.click(f'.tile[data-o="{mid}"]'); pg.wait_for_timeout(400)
    pg.fill('#ulPw', 'dlouheheslo123'); pg.click('#ulGo'); pg.wait_for_timeout(2500)
    old_ok = pg.locator('#unlockSheet').is_hidden()
    pg.fill('#ulPw', 'noveheslo4567'); pg.click('#ulGo'); pg.wait_for_timeout(2500)
    check('zámek: staré heslo neplatí, nové ano', not old_ok and pg.locator('#unlockSheet').is_hidden())
    tab(pg, 'Domů'); rb(pg, 'Zámek', 'Domů'); pg.wait_for_timeout(200)
    pg.click('#lkRemove'); pg.click('#lkRemove'); pg.wait_for_timeout(4000)
    stored = pg.evaluate(f"JSON.stringify(JSON.parse(localStorage.getItem('__mock')).maps['{mid}'])")
    f = pg.evaluate(f"__mm.M.nodes['{nid}'].files[0]")
    blob_txt = pg.evaluate(f"(async()=>{{const p=__mm.M.nodes['{nid}'].files[0].path;return atob(window.__S.blobs[p])}})()")
    check('zámek zrušen: mapa i příloha zase otevřené', '"enc"' not in stored and 'Připravit podklady' in stored and not f.get('enc') and blob_txt == 'PRISNE TAJNY OBSAH')
    pg.click('#bShare'); pg.wait_for_timeout(300)
    check('zámek zrušen: sdílení zase funguje', pg.locator('#shareSheet').is_visible())
    pg.screenshot(path=f'{OUT}/p10_unlocked.png')
    check('žádné JS chyby (zamčené mapy)', not errs, errs)
    ctx.close()
    # ---- ikony a editace nové větve ----
    ctx, pg, errs = page_with(b, logged=True)
    pg.click('.tile[data-o]'); pg.wait_for_timeout(800)
    nid = pg.evaluate("Object.values(__mm.M.nodes).find(n=>n.text==='Připravit podklady').id")
    pg.evaluate(f"__mm.sel='{nid}'"); pg.evaluate("toggleProps(true)"); pg.wait_for_timeout(200)
    check('ikony: v kartě 5 nových (zavolat, čeká se, napsat, důležité, otázka)', pg.locator('#pMarks [data-k=icon]').count() == 5)
    w0 = pg.evaluate(f"__mm.M.nodes['{nid}'].w")
    pg.click('#pMarks [data-k=icon][data-v=question]'); pg.click('#pMarks [data-k=icon][data-v=phone]'); pg.wait_for_timeout(300)
    check('ikony: přidané v kartě, pevné pořadí, téma se rozšíří', node(pg, 'Připravit podklady').get('icons') == ['phone', 'question'] and pg.evaluate(f"__mm.M.nodes['{nid}'].w") > w0)
    check('ikony: vykreslené v mapě', pg.evaluate(f"document.querySelectorAll('[data-id=\"{nid}\"] title').length") >= 2 or pg.evaluate("[...document.querySelectorAll('#nodes title')].some(t=>t.textContent==='Zavolat')"))
    tab(pg, 'Značky'); pg.locator('.rb', has_text='Zavolat').click(); pg.wait_for_timeout(250)
    check('ikony: pás Značky přepíná (zavolat vypnuto)', node(pg, 'Připravit podklady').get('icons') == ['question'])
    pg.locator('.rb', has_text='Čeká se').click(); pg.wait_for_timeout(250)
    pg.evaluate("setTagF('§wait')"); pg.wait_for_timeout(250)
    check('ikony: filtr podle ikony', 'Čeká se' in pg.inner_text('#tagf') and '1 téma' in pg.inner_text('#tagf'))
    pg.evaluate("setTagF(null)")
    md = pg.evaluate("mdOf(__mm.M)")
    check('ikony: export do Markdownu', 'Čeká se' in md and 'Otázka' in md)
    pg.locator('.rb', has_text='Bez značek').click(); pg.wait_for_timeout(250)
    check('ikony: Bez značek je smaže', not node(pg, 'Připravit podklady').get('icons'))
    pg.click(f'#nodes [data-id="{nid}"]'); pg.wait_for_timeout(150); pg.keyboard.press('Tab'); pg.wait_for_timeout(60)
    pos = pg.evaluate("(()=>{const ed=document.getElementById('ed');if(ed.hidden||ed.value!=='Nové téma')return null;const r=ed.getBoundingClientRect(),id=__mm.sel,T=__mm.T,M=__mm.M,p=toScreen(T[id].x,T[id].y),q=toScreen(T[M.nodes[id].parent].x,T[M.nodes[id].parent].y);return [Math.abs(r.left+r.width/2-p.x),Math.abs(r.left+r.width/2-q.x),M.nodes[id].text]})()")
    check('nová větev: editace na místě nové větve, ne rodiče', pos and pos[0] < 3 and pos[1] > 40 and pos[2] == 'Nové téma', pos)
    check('žádné JS chyby (ikony)', not errs, errs)
    ctx.close()
    # ---- asistent nápovědy ----
    ctx, pg, errs = page_with(b, logged=True)
    check('asistent: ikona vpravo dole po přihlášení, okno zavřené', pg.locator('#bAsk').is_visible() and pg.locator('#askBox').is_hidden())
    fab = pg.evaluate("(()=>{const r=document.getElementById('bAsk').getBoundingClientRect();return [innerWidth-r.right, innerHeight-r.bottom]})()")
    pg.click('#bAsk'); pg.wait_for_timeout(250)
    check('asistent: ikona otevře okno s návrhy otázek a upozorněním na soukromí', fab[0] < 40 and fab[1] < 40 and pg.locator('#askBox').is_visible() and pg.locator('#askChips .chip').count() == 4 and 'nevidí tvoje mapy' in pg.inner_text('#askSt') and pg.get_attribute('#bAsk', 'aria-expanded') == 'true', fab)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    esc_ok = pg.locator('#askBox').is_hidden()
    pg.click('#bHelp'); pg.click('#bAskH'); pg.wait_for_timeout(250)
    check('asistent: Esc zavře, otevřít jde i z Nápovědy', esc_ok and pg.locator('#askBox').is_visible() and pg.locator('#helpSheet').is_hidden())
    pg.click('#askChips .chip >> nth=0'); pg.wait_for_timeout(400)
    hc = calls(pg, 'helpChat')
    html = pg.inner_html('#askLog')
    check('asistent: návrh odešle dotaz, odpověď s tučným textem a seznamem', hc and hc[0]['q'] == 'Jak zamknu mapu heslem?' and '<b>Domů → Zámek</b>' in html and '<li>zadej heslo</li>' in html and pg.locator('#askChips').is_hidden())
    check('asistent: HTML z odpovědi se nevykoná (escapováno)', '<img' not in html and '&lt;img' in html)
    check('asistent: upozornění na zbývající dotazy', 'zbývají 2' in pg.inner_text('#askLog') or 'zbývá 2' in pg.inner_text('#askLog'))
    pg.fill('#askQ', 'A jak ho odemknu?'); pg.keyboard.press('Enter'); pg.wait_for_timeout(400)
    hc = calls(pg, 'helpChat')
    check('asistent: Enter odešle, posílá historii konverzace', len(hc) == 2 and hc[1]['h'] == 2 and pg.input_value('#askQ') == '')
    pg.evaluate("window.__S.helpErr='Limit 20 dotazů na asistenta za 24 hodin je vyčerpaný.'")
    pg.fill('#askQ', 'Další?'); pg.click('#askGo'); pg.wait_for_timeout(400)
    check('asistent: chyba (limit) se zobrazí srozumitelně', 'Limit 20' in pg.inner_text('#askLog') and pg.locator('.askm.e').count() == 1 and not pg.locator('#askGo').is_disabled())
    pg.screenshot(path=f'{OUT}/p12_help_chat.png')
    check('žádné JS chyby (asistent)', not errs, errs)
    ctx.close()
    # ---- nová mapa z větve ----
    ctx, pg, errs = page_with(b, logged=True)
    pg.wait_for_timeout(1200)
    if pg.locator('#home').is_hidden(): pg.click('#bHome'); pg.wait_for_timeout(400)
    pg.click('.tile[data-o]'); pg.wait_for_timeout(700)
    src = pg.evaluate("__mm.M.id"); total = pg.evaluate("Object.keys(__mm.M.nodes).length")
    bid, sub = pg.evaluate("""(()=>{const M=__mm.M,n=Object.values(M.nodes).find(x=>x.text==='2 · Karta tématu'),k=M.nodes[n.children[0]];
      k.files=[...(k.files||[]),{kind:'file',path:'u1/'+M.id+'/xa-plan.pdf',name:'plan.pdf',type:'application/pdf',size:10}];
      let c=0;const w=id=>{c++;M.nodes[id].children.forEach(w)};w(n.id);__mm.sel=n.id;return [n.id,c]})()""")
    rb(pg, 'Do nové mapy', 'Domů')
    check('z větve: nabídka Přesunout / Zkopírovat', pg.locator('#b2mMenu').is_visible() and not pg.locator('#b2mMenu [data-mv="1"]').is_disabled())
    pg.click('#b2mMenu [data-mv="1"]'); pg.wait_for_timeout(1500)
    sv = calls(pg, 'saveMap'); nm = [c for c in sv if c['title'] == '2 · Karta tématu']
    nid = nm[-1]['id'] if nm else None
    check('z větve: nová mapa s celou větví (název = téma)', nm and nm[-1]['n'] == sub, (nm, sub))
    check('z větve: soubor přílohy zkopírovaný do složky nové mapy', len([u for u in calls(pg, 'upload') if u['mapId'] == nid]) == 1)
    r = pg.evaluate("(()=>{const M=__mm.M,R=M.nodes[M.root];return {id:M.id,root:R.text,from:R.fromMap,sides:R.children.map(c=>M.nodes[c].side)}})()")
    check('z větve: nová mapa je otevřená, hlavní téma má zpětný odkaz a větve strany', r['id'] == nid and r['root'] == '2 · Karta tématu' and r['from'] == src and all(s in ('l', 'r') for s in r['sides']), r)
    s = pg.evaluate(f"(()=>{{const m=window.__S.maps['{src}'],L=Object.values(m.nodes).filter(x=>x.mapLink);return {{n:Object.keys(m.nodes).length,links:L.map(x=>[x.mapLink,x.text,x.children.length,x.parent===m.root])}}}})()")
    check('z větve (přesun): v původní mapě zůstal odkaz místo větve', s['links'] == [[nid, '2 · Karta tématu', 0, True]] and s['n'] == total - sub + 1, s)
    pg.evaluate("openNodeLinks(__mm.M.root,20,20)"); pg.wait_for_timeout(700)
    check('z větve: zpětný odkaz otevře původní mapu', pg.evaluate("__mm.M.id") == src)
    lk = pg.evaluate("Object.values(__mm.M.nodes).find(x=>x.mapLink).id")
    pg.evaluate(f"openNodeLinks('{lk}',20,20)"); pg.wait_for_timeout(700)
    check('z větve: téma-odkaz otevře novou mapu', pg.evaluate("__mm.M.id") == nid)
    pg.evaluate(f"openNodeLinks(__mm.M.root,20,20)"); pg.wait_for_timeout(700)
    n_src = pg.evaluate("Object.keys(__mm.M.nodes).length"); pg.evaluate("__mm.sel=__mm.M.root")
    rb(pg, 'Do nové mapy', 'Domů')
    check('z větve: hlavní téma jde jen zkopírovat', pg.locator('#b2mMenu [data-mv="1"]').is_disabled())
    pg.click('#b2mMenu [data-mv="0"]'); pg.wait_for_timeout(300)
    check('z větve (kopie): okno s názvem a výběrem, co přenést (vše zaškrtnuté)', pg.locator('#b2mSheet').is_visible() and pg.input_value('#b2mTitle') == pg.evaluate("__mm.M.nodes[__mm.M.root].text") and pg.locator('#b2mSheet [data-k]:checked').count() == 5)
    pg.click('#b2mGo'); pg.wait_for_timeout(1200)
    cp = calls(pg, 'saveMap')[-1]
    check('z větve (kopie): nová mapa se všemi tématy, původní beze změny', cp['n'] == n_src and cp['id'] not in (src, nid) and len(pg.evaluate(f"Object.keys(window.__S.maps['{src}'].nodes)")) == n_src and pg.evaluate("__mm.M.id") == cp['id'], cp)
    pg.evaluate(f"openNodeLinks(__mm.M.root,20,20)"); pg.wait_for_timeout(700)
    pg.evaluate("__mm.sel=Object.values(__mm.M.nodes).find(x=>x.text==='5 · Ukázkový projekt: stěhování').id")
    up0 = len(calls(pg, 'upload'))
    rb(pg, 'Do nové mapy', 'Domů'); pg.click('#b2mMenu [data-mv="0"]'); pg.wait_for_timeout(300)
    pg.click('#b2mTpl'); pg.fill('#b2mTitle', 'Šablona stěhování'); pg.click('#b2mGo'); pg.wait_for_timeout(1200)
    t = pg.evaluate("(()=>{const M=__mm.M,v=Object.values(M.nodes),K=['desc','files','start','due','time','dur','priority','progress','who','icons','tags'];return {title:M.title,n:v.length,left:v.filter(n=>K.some(k=>n[k]!=null)).length}})()")
    check('z větve (šablona): jen struktura – bez textů, termínů, úkolů, štítků a příloh, vlastní název', t['title'] == 'Šablona stěhování' and t['n'] > 10 and t['left'] == 0 and len(calls(pg, 'upload')) == up0, t)
    check('žádné JS chyby (nová mapa z větve)', not errs, errs)
    ctx.close()
    ctx, pg, errs = page_with(b, logged=True, viewport={'width': 390, 'height': 844}, mobile=True)
    pg.wait_for_timeout(1200)
    if pg.locator('#home').is_hidden(): pg.click('#bHome'); pg.wait_for_timeout(400)
    pg.click('#home [data-h="import"]'); pg.wait_for_timeout(400)
    with pg.expect_file_chooser(timeout=5000) as fc:
        pg.tap('#impSheet label.btn')
    check('mobil: import souboru – výběr souboru se otevře a bez filtru přípon (iOS/Android by .mmap/.mm zašedily)', fc.value is not None and pg.get_attribute('#impFile', 'accept') is None)
    pg.click('#impSheet [data-close]'); pg.wait_for_timeout(200)
    check('mobil: úvodní stránka, dlaždice na šířku', pg.locator('#home').is_visible() and pg.evaluate("document.querySelector('.tile').getBoundingClientRect().right<=390"))
    pg.screenshot(path=f'{OUT}/p7a_mobile_home.png')
    check('mobil: bez vodorovného přetečení', pg.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    pg.click('.tile[data-o]'); pg.wait_for_timeout(700)
    r = pg.evaluate("(()=>{const a=document.getElementById('bAsk').getBoundingClientRect(),d=document.querySelector('.dock').getBoundingClientRect();return [a.bottom<=d.top, a.right<=390]})()")
    check('mobil: ikona asistenta nad spodní lištou, nepřekrývá ji', r[0] and r[1], r)
    pg.click('#bAcct'); pg.click('#amSet'); pg.wait_for_timeout(300)
    check('mobil: nastavení se vejde', pg.evaluate("document.querySelector('#setSheet .panel').getBoundingClientRect().right<=390"))
    pg.screenshot(path=f'{OUT}/p7_mobile_settings.png')
    check('žádné JS chyby (mobil)', not errs, errs)
    ctx.close(); b.close()

f = [r for r in results if not r[1]]
print(f'\nE2E produkce: {len(results)-len(f)}/{len(results)} passed'); sys.exit(1 if f else 0)
