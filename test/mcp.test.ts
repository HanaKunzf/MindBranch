// Testy MCP serveru (supabase/functions/_shared/mcp.ts) s falešnou databází – bez sítě.
import assert from 'node:assert/strict';
import { handleMcp, TOOLS, type McpDeps, type McpDb, type MapRow, type AuditRow } from '../supabase/functions/_shared/mcp.ts';

let pass = 0, fail = 0;
async function t(name: string, fn: () => Promise<void>) { try { await fn(); pass++; console.log('PASS', name); } catch (e) { fail++; console.log('FAIL', name, '->', (e as Error).message); } }

const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222';
const MA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', MS = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', ML = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', MV = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

// jako jsonb v Postgresu: klíče objektů seřazené podle délky a pak abecedy
const jsonb = (x: any): any => Array.isArray(x) ? x.map(jsonb) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).map((k) => [k, jsonb(x[k])])) : x;
function world() {
  const maps: Record<string, MapRow> = {
    [MA]: { id: MA, title: 'Stěhování', owner_id: A, updated_at: '2026-12-20T10:00:00Z', data: { root: 'r', nodes: {
      r: { id: 'r', text: 'Stěhování', parent: null, children: ['a', 'b'] },
      a: { id: 'a', text: 'Balení', parent: 'r', children: ['a1'], side: 'r', due: '2027-01-10', priority: 1 },
      a1: { id: 'a1', text: 'Krabice', parent: 'a', children: [], desc: 'Koupit 20 krabic', tags: ['nákup'] },
      b: { id: 'b', text: 'Úřady', parent: 'r', children: [], side: 'l', who: 'Hana' } } } },
    [MS]: { id: MS, title: 'Sdílená od B', owner_id: B, updated_at: '2026-12-19T10:00:00Z', data: { root: 's', nodes: { s: { id: 's', text: 'Projekt B', parent: null, children: [] } } } },
    [ML]: { id: ML, title: 'Tajná', owner_id: A, updated_at: '2026-12-18T10:00:00Z', data: { enc: { v: 1, ct: 'xx' } } },
    [MV]: { id: MV, title: 'Jen čtení', owner_id: B, updated_at: '2026-12-17T10:00:00Z', data: { root: 'v', nodes: { v: { id: 'v', text: 'Čtení', parent: null, children: [] } } } },
  };
  const roles: Record<string, Record<string, string>> = { [A]: { [MA]: 'owner', [ML]: 'owner', [MS]: 'editor', [MV]: 'viewer' }, [B]: { [MS]: 'owner', [MV]: 'owner' } };
  const audit: AuditRow[] = []; const casts: any[] = []; let mfa = true; let seq = 0;
  const visible = (uid: string) => Object.values(maps).filter((m) => roles[uid]?.[m.id]);
  const mkDb = (uid: string): McpDb => ({
    async mfaOk() { return mfa; },
    async listMaps(withData) { if (!mfa) return []; return visible(uid).map((m) => withData ? structuredClone(m) : { ...m, data: undefined, locked: m.data?.enc ? 1 : null }); },
    async getMap(id) { if (!mfa || !roles[uid]?.[id]) return null; return structuredClone(maps[id]); },
    async role(id) { return roles[uid]?.[id] || null; },
    async patch(map, up, del, tool, summary, before, after) {
      const r = roles[uid]?.[map]; if (!r || r === 'viewer') throw Object.assign(new Error('Mapu nemůžeš upravovat.'), { code: '42501' });
      if (maps[map].data.enc) throw new Error('Mapa je zamčená heslem, agent ji nemůže upravovat.');
      const n = maps[map].data.nodes; for (const k of del) delete n[k]; Object.assign(n, jsonb(structuredClone(up)));
      const id = ++seq; audit.push({ id, map_id: map, tool, summary, client_id: 'cli', before: jsonb(before), after: jsonb(after), undone_at: null, created_at: new Date().toISOString(), user: uid } as any);
      return { updated_at: new Date().toISOString(), audit_id: id };
    },
    async createMap(row) { maps[row.id] = { id: row.id, title: row.title, owner_id: uid, updated_at: 'x', data: row.data }; roles[uid][row.id] = 'owner'; },
    async deadlines() { if (!mfa) return []; return [{ map_id: MA, map_title: 'Stěhování', node_id: 'a', text: 'Balení', due: '2027-01-10', progress: 0, priority: 1 }, { map_id: MA, map_title: 'Stěhování', node_id: 'x', text: 'Hotové', due: '2027-01-11', progress: 100 }]; },
    async listAudit(map, limit) { return audit.filter((x: any) => x.user === uid && (!map || x.map_id === map)).slice(-limit).reverse(); },
    async getAudit(id) { return (audit.find((x: any) => x.id === id && x.user === uid) as AuditRow) || null; },
    async markUndone(id) { const x = audit.find((y) => y.id === id); if (x) x.undone_at = 'now'; },
    async broadcast(map, payload) { casts.push({ map, payload }); },
  });
  let n = 0;
  const d: McpDeps = {
    env: { SUPABASE_URL: 'https://ref.supabase.co', APP_URL: 'https://mindbranch.cz' },
    verify: async (jwt) => jwt === 'okA' ? { id: A, clientId: 'cli' } : jwt === 'okB' ? { id: B, clientId: 'cli' } : jwt === 'sessionA' ? { id: A, clientId: null } : null,
    db: (jwt) => mkDb(jwt === 'okB' ? B : A),
    newId: () => 'n' + (++n),
  };
  return { d, maps, audit, casts, setMfa: (v: boolean) => { mfa = v; } };
}

const post = (body: unknown, tok = 'okA') => new Request('https://ref.supabase.co/functions/v1/mcp', { method: 'POST', headers: { authorization: `Bearer ${tok}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
let rid = 0;
async function call(d: McpDeps, name: string, args: any, tok = 'okA') {
  const r = await handleMcp(post({ jsonrpc: '2.0', id: ++rid, method: 'tools/call', params: { name, arguments: args } }, tok), d);
  assert.equal(r.status, 200); const j = await r.json(); return j.result as { content: { text: string }[]; isError?: boolean; structuredContent?: any };
}

await t('discovery: protected resource metadata bez tokenu', async () => {
  const { d } = world();
  const r = await handleMcp(new Request('https://x/functions/v1/mcp/.well-known/oauth-protected-resource'), d);
  assert.equal(r.status, 200); const j = await r.json();
  assert.equal(j.resource, 'https://ref.supabase.co/functions/v1/mcp');
  assert.deepEqual(j.authorization_servers, ['https://ref.supabase.co/auth/v1']);
});
await t('bez tokenu 401 s WWW-Authenticate a resource_metadata', async () => {
  const { d } = world();
  const r = await handleMcp(new Request('https://x/functions/v1/mcp', { method: 'POST', body: '{}' }), d);
  assert.equal(r.status, 401); assert.match(r.headers.get('www-authenticate') || '', /resource_metadata="https:\/\/ref\.supabase\.co\/functions\/v1\/mcp\/\.well-known\/oauth-protected-resource"/);
});
await t('neplatný token 401, token bez client_id (přihlášení v aplikaci) 401', async () => {
  const { d } = world();
  assert.equal((await handleMcp(post({ jsonrpc: '2.0', id: 1, method: 'ping' }, 'bad'), d)).status, 401);
  assert.equal((await handleMcp(post({ jsonrpc: '2.0', id: 1, method: 'ping' }, 'sessionA'), d)).status, 401);
});
await t('initialize vyjedná verzi, tools/list, notifikace 202, GET 405', async () => {
  const { d } = world();
  const r = await (await handleMcp(post({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } }), d)).json();
  assert.equal(r.result.protocolVersion, '2025-06-18'); assert.ok(r.result.capabilities.tools);
  const old = await (await handleMcp(post({ jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '1999-01-01' } }), d)).json();
  assert.equal(old.result.protocolVersion, '2025-11-25');
  const l = await (await handleMcp(post({ jsonrpc: '2.0', id: 3, method: 'tools/list' }), d)).json();
  assert.equal(l.result.tools.length, TOOLS.length); assert.ok(l.result.tools.every((x: any) => x.inputSchema?.type === 'object'));
  assert.equal((await handleMcp(post({ jsonrpc: '2.0', method: 'notifications/initialized' }), d)).status, 202);
  assert.equal((await handleMcp(new Request('https://x/functions/v1/mcp', { headers: { authorization: 'Bearer okA' } }), d)).status, 405);
  const bad = await (await handleMcp(post({ jsonrpc: '2.0', id: 4, method: 'nope' }), d)).json(); assert.equal(bad.error.code, -32601);
});
await t('list_maps: vlastní i sdílené, zamčená označená', async () => {
  const { d } = world(); const r = await call(d, 'list_maps', {});
  assert.equal(r.structuredContent.maps.length, 4); assert.ok(r.content[0].text.includes('🔒'));
  const own = await call(d, 'list_maps', { scope: 'shared' }); assert.equal(own.structuredContent.maps.length, 2);
});
await t('get_map: osnova s ID a značkami, zamčená mapa odmítnuta, cizí mapa nedostupná', async () => {
  const { d } = world(); const r = await call(d, 'get_map', { map_id: MA, include_details: true });
  assert.match(r.content[0].text, /- Balení \[a\] · P1 · termín 10\. 1\. 2027/); assert.match(r.content[0].text, /> Koupit 20 krabic/);
  assert.ok((await call(d, 'get_map', { map_id: ML })).isError);
  const x = await call(d, 'get_map', { map_id: MA }, 'okB'); assert.ok(x.isError); assert.match(x.content[0].text, /nemáš přístup/);
  const br = await call(d, 'get_map', { map_id: MA, branch_id: 'a', max_depth: 0 }); assert.match(br.content[0].text, /1 podtémat/);
});
await t('search bez diakritiky napříč mapami', async () => {
  const { d } = world(); const r = await call(d, 'search', { query: 'krabic' }); assert.equal(r.structuredContent.results[0].node_id, 'a1');
  const r2 = await call(d, 'search', { query: 'URADY' }); assert.equal(r2.structuredContent.results[0].node_id, 'b');
  assert.match(r2.content[0].text, /zamčených map/);
});
await t('list_deadlines skryje hotové, include_done je ukáže', async () => {
  const { d } = world(); assert.equal((await call(d, 'list_deadlines', {})).structuredContent.items.length, 1);
  assert.equal((await call(d, 'list_deadlines', { include_done: true })).structuredContent.items.length, 2);
  assert.ok((await call(d, 'list_deadlines', { from: '2027-02-31' })).isError);
});
await t('add_nodes: vnořená témata, strana pod kořenem, audit, broadcast', async () => {
  const { d, maps, audit, casts } = world();
  const r = await call(d, 'add_nodes', { map_id: MA, parent_id: 'r', nodes: [{ text: 'Nová větev', due: '2027-02-01', priority: 2, tags: ['#x', 'x'], children: [{ text: 'Pod' }] }] });
  assert.ok(!r.isError, r.content[0].text);
  const N = maps[MA].data.nodes; const nid = r.structuredContent.created[0].id;
  assert.equal(N[nid].parent, 'r'); assert.ok(N.r.children.includes(nid)); assert.ok(['l', 'r'].includes(N[nid].side)); assert.deepEqual(N[nid].tags, ['x']);
  assert.equal(N[N[nid].children[0]].text, 'Pod');
  assert.equal(audit.length, 1); assert.equal(audit[0].before[nid], null); assert.equal(casts[0].payload.map, MA); assert.ok(casts[0].payload.up[nid]);
});
await t('add_nodes: validace (datum, priorita, čas bez termínu, limit)', async () => {
  const { d } = world();
  assert.ok((await call(d, 'add_nodes', { map_id: MA, parent_id: 'r', nodes: [{ text: 'x', due: '2027-02-30' }] })).isError);
  assert.ok((await call(d, 'add_nodes', { map_id: MA, parent_id: 'r', nodes: [{ text: 'x', priority: 5 }] })).isError);
  assert.ok((await call(d, 'add_nodes', { map_id: MA, parent_id: 'r', nodes: [{ text: 'x', time: '10:00' }] })).isError);
  assert.ok((await call(d, 'add_nodes', { map_id: MA, parent_id: 'r', nodes: [{ text: '  ' }] })).isError);
  assert.ok((await call(d, 'add_nodes', { map_id: MA, parent_id: 'r', nodes: Array.from({ length: 201 }, (_, i) => ({ text: 't' + i })) })).isError);
  assert.ok((await call(d, 'add_nodes', { map_id: MA, parent_id: 'neni', nodes: [{ text: 'x' }] })).isError);
});
await t('update_node: jen zadaná pole, null maže, append_desc, štítky, odkazy', async () => {
  const { d, maps } = world();
  const r = await call(d, 'update_node', { map_id: MA, node_id: 'a', progress: 50, due: null, append_desc: 'Poznámka', add_tags: ['EHS'], add_links: [{ url: 'https://example.com/x', name: 'Web' }] });
  assert.ok(!r.isError, r.content[0].text); const n = maps[MA].data.nodes.a;
  assert.equal(n.progress, 50); assert.equal(n.due, undefined); assert.equal(n.priority, 1); assert.equal(n.desc, 'Poznámka'); assert.deepEqual(n.tags, ['EHS']); assert.equal(n.files[0].url, 'https://example.com/x');
  assert.ok((await call(d, 'update_node', { map_id: MA, node_id: 'a', add_links: [{ url: 'javascript:alert(1)' }] })).isError);
  assert.match((await call(d, 'update_node', { map_id: MA, node_id: 'a', progress: 50 })).content[0].text, /Beze změny/);
});
await t('move_node: přesun, ochrana před cyklem a kořenem', async () => {
  const { d, maps } = world();
  assert.ok(!(await call(d, 'move_node', { map_id: MA, node_id: 'a1', parent_id: 'b' })).isError);
  const N = maps[MA].data.nodes; assert.equal(N.a1.parent, 'b'); assert.ok(N.b.children.includes('a1')); assert.ok(!N.a.children.includes('a1'));
  assert.ok((await call(d, 'move_node', { map_id: MA, node_id: 'b', parent_id: 'a1' })).isError);
  assert.ok((await call(d, 'move_node', { map_id: MA, node_id: 'r', parent_id: 'a' })).isError);
});
await t('delete_node + undo_change vrátí celou větev', async () => {
  const { d, maps } = world();
  const r = await call(d, 'delete_node', { map_id: MA, node_id: 'a' }); assert.ok(!r.isError);
  const N = maps[MA].data.nodes; assert.ok(!N.a && !N.a1); assert.ok(!N.r.children.includes('a'));
  const u = await call(d, 'undo_change', { change_id: r.structuredContent.change_id }); assert.ok(!u.isError, u.content[0].text);
  assert.equal(N.a.text, 'Balení'); assert.equal(N.a1.desc, 'Koupit 20 krabic'); assert.ok(N.r.children.includes('a'));
  assert.ok((await call(d, 'undo_change', { change_id: r.structuredContent.change_id })).isError);
  assert.ok((await call(d, 'delete_node', { map_id: MA, node_id: 'r' })).isError);
});
await t('undo_change odmítne, když se téma mezitím změnilo (bez force)', async () => {
  const { d, maps } = world();
  const r = await call(d, 'update_node', { map_id: MA, node_id: 'b', text: 'Úřady 2' });
  maps[MA].data.nodes.b.text = 'Úřady – ručně v aplikaci';
  const u = await call(d, 'undo_change', { change_id: r.structuredContent.change_id }); assert.ok(u.isError); assert.match(u.content[0].text, /force/);
  assert.ok(!(await call(d, 'undo_change', { change_id: r.structuredContent.change_id, force: true })).isError); assert.equal(maps[MA].data.nodes.b.text, 'Úřady');
});
await t('add_nodes do přidaného tématu a jeho undo smaže jen nová témata', async () => {
  const { d, maps } = world();
  const r = await call(d, 'add_nodes', { map_id: MA, parent_id: 'b', nodes: [{ text: 'X' }, { text: 'Y' }] });
  await call(d, 'undo_change', { change_id: r.structuredContent.change_id });
  const N = maps[MA].data.nodes; assert.deepEqual(N.b.children, []); assert.equal(Object.keys(N).length, 4);
});
await t('práva: editor sdílené mapy smí, čtenář ne, zamčená ne, cizí change_id ne', async () => {
  const { d } = world();
  assert.ok(!(await call(d, 'add_nodes', { map_id: MS, parent_id: 's', nodes: [{ text: 'od A' }] })).isError);
  const v = await call(d, 'add_nodes', { map_id: MV, parent_id: 'v', nodes: [{ text: 'x' }] }); assert.ok(v.isError); assert.match(v.content[0].text, /upravovat/);
  assert.ok((await call(d, 'update_node', { map_id: ML, node_id: 'r', text: 'x' })).isError);
  const r = await call(d, 'add_nodes', { map_id: MA, parent_id: 'r', nodes: [{ text: 'z' }] });
  assert.ok((await call(d, 'undo_change', { change_id: r.structuredContent.change_id }, 'okB')).isError);
});
await t('2FA bez aal2: srozumitelná chyba místo prázdného seznamu', async () => {
  const { d, setMfa } = world(); setMfa(false);
  const r = await call(d, 'list_maps', {}); assert.ok(r.isError); assert.match(r.content[0].text, /dvoufázové/);
  assert.match(r.content[0].text, /Připojené aplikace/);
  const dl = await call(d, 'list_deadlines', {}); assert.ok(dl.isError, 'termíny nesmí tiše vrátit prázdný seznam'); assert.match(dl.content[0].text, /dvoufázové/);
  assert.ok((await call(d, 'search', { query: 'krabic' })).isError);
});
await t('create_map vytvoří mapu se stromem', async () => {
  const { d, maps } = world();
  const r = await call(d, 'create_map', { title: 'Nová', nodes: [{ text: 'A', children: [{ text: 'A1' }] }, { text: 'B' }] });
  assert.ok(!r.isError, r.content[0].text); const m = maps[r.structuredContent.map_id];
  const N = m.data.nodes; const root = N[m.data.root]; assert.equal(root.children.length, 2);
  assert.notEqual(N[root.children[0]].side, N[root.children[1]].side);
});
await t('neplatné map_id a neznámý nástroj', async () => {
  const { d } = world();
  assert.ok((await call(d, 'get_map', { map_id: "x' or 1=1" })).isError);
  const r = await (await handleMcp(post({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'drop_all' } }), d)).json(); assert.equal(r.error.code, -32602);
});

console.log(`\nMCP: ${pass}/${pass + fail} passed`);
if (fail) process.exit(1);
