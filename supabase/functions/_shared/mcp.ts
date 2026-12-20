// MCP server MindBranch (Streamable HTTP, bezstavový, JSON-RPC 2.0) – logika bez závislosti na Deno/Supabase (kvůli testům).
// Autorizace: OAuth 2.1 přes Supabase Auth. Server pracuje výhradně pod tokenem uživatele (platí RLS a map_role),
// service role nepoužívá. Každý zápis jde přes RPC mcp_apply_patch (role owner/editor, audit, ne zamčené mapy).

export const MCP_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
export const SERVER_VERSION = '1.0.0';
const MAX_NODES_WRITE = 200, MAX_DEPTH_WRITE = 6, MAX_OUT = 60000;

export interface McpUser { id: string; email?: string; clientId?: string | null }
export interface MapRow { id: string; title: string; description?: string | null; icon?: string | null; owner_id: string; updated_at: string; locked?: unknown; data?: any }
export interface AuditRow { id: number; map_id: string; tool: string; summary: string; client_id: string | null; before: Record<string, any>; after: Record<string, any>; undone_at: string | null; created_at: string }
export interface McpDb {
  mfaOk(): Promise<boolean>;
  listMaps(withData: boolean): Promise<MapRow[]>;
  getMap(id: string): Promise<MapRow | null>;
  role(id: string): Promise<string | null>;
  patch(map: string, up: Record<string, any>, del: string[], tool: string, summary: string, before: Record<string, any>, after: Record<string, any>): Promise<{ updated_at: string; audit_id: number }>;
  createMap(row: { id: string; title: string; description: string; data: any }): Promise<void>;
  deadlines(from: string | null, to: string | null, shared: boolean): Promise<any[]>;
  listAudit(map: string | null, limit: number): Promise<AuditRow[]>;
  getAudit(id: number): Promise<AuditRow | null>;
  markUndone(id: number): Promise<void>;
  broadcast(map: string, payload: unknown): Promise<void>;
}
export interface McpDeps {
  env: Record<string, string | undefined>;
  verify(jwt: string): Promise<McpUser | null>;
  db(jwt: string): McpDb;
  newId?: () => string;
}

export class ToolError extends Error {}
const fail = (m: string): never => { throw new ToolError(m); };

// ---------- HTTP ----------
export function baseUrl(env: McpDeps['env']): string { return (env.SUPABASE_URL || '').replace(/\/+$/, ''); }
export function resourceUrl(env: McpDeps['env']): string { return env.MCP_RESOURCE_URL || `${baseUrl(env)}/functions/v1/mcp`; }
export function metadataUrl(env: McpDeps['env']): string { return `${resourceUrl(env)}/.well-known/oauth-protected-resource`; }
export function protectedResource(env: McpDeps['env']) {
  return {
    resource: resourceUrl(env),
    authorization_servers: [env.MCP_AUTH_ISSUER || `${baseUrl(env)}/auth/v1`],
    bearer_methods_supported: ['header'],
    resource_name: 'MindBranch',
    resource_documentation: (env.APP_URL || 'https://mindbranch.cz').replace(/\/+$/, '') + '/o-aplikaci.html',
  };
}
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, accept, mcp-protocol-version, mcp-session-id, last-event-id',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};
const jres = (status: number, body: unknown, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, ...extra, 'content-type': 'application/json; charset=utf-8' } });

// Hlavička smí obsahovat jen ASCII – česká zpráva jde v těle odpovědi, do hlavičky anglický popis.
function unauthorized(env: McpDeps['env'], why: string, ascii: string, code = 'invalid_token') {
  return jres(401, { error: code, error_description: why }, {
    'WWW-Authenticate': `Bearer realm="MindBranch", error="${code}", error_description="${ascii}", resource_metadata="${metadataUrl(env)}"`,
  });
}

export async function handleMcp(req: Request, d: McpDeps): Promise<Response> {
  const path = new URL(req.url).pathname.replace(/\/+$/, '');
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (/\/(\.well-known\/)?oauth-protected-resource$/.test(path)) {
    if (req.method !== 'GET') return jres(405, { error: 'Metoda není povolena.' }, { Allow: 'GET' });
    return jres(200, protectedResource(d.env), { 'Cache-Control': 'public, max-age=3600' });
  }
  if (req.method === 'GET' || req.method === 'DELETE') return jres(405, { error: 'Server nepodporuje streamování ani relace, posílej požadavky metodou POST.' }, { Allow: 'POST' });
  if (req.method !== 'POST') return jres(405, { error: 'Metoda není povolena.' }, { Allow: 'POST' });

  const m = (req.headers.get('authorization') || '').match(/^Bearer\s+(\S+)$/i);
  if (!m) return unauthorized(d.env, 'Přihlas se přes OAuth.', 'Sign in with OAuth', 'invalid_request');
  let user: McpUser | null = null;
  try { user = await d.verify(m[1]); } catch { user = null; }
  if (!user) return unauthorized(d.env, 'Token je neplatný nebo vypršel.', 'The access token is invalid or expired');
  if (!user.clientId && d.env.MCP_ALLOW_SESSION !== '1') return unauthorized(d.env, 'Použij token z OAuth přihlášení (připojení aplikace).', 'Use an OAuth access token');

  const text = await req.text();
  if (text.length > 1_000_000) return jres(413, rpcErr(null, -32600, 'Požadavek je příliš velký.'));
  let msg: any;
  try { msg = JSON.parse(text); } catch { return jres(400, rpcErr(null, -32700, 'Neplatný JSON.')); }
  const db = d.db(m[1]);
  const ctx: Ctx = { d, db, user, newId: d.newId || rid };
  if (Array.isArray(msg)) {
    if (!msg.length) return jres(400, rpcErr(null, -32600, 'Prázdná dávka.'));
    const out = (await Promise.all(msg.slice(0, 20).map((x) => rpc(x, ctx)))).filter(Boolean);
    return out.length ? jres(200, out) : new Response(null, { status: 202, headers: CORS });
  }
  const r = await rpc(msg, ctx);
  return r ? jres(200, r) : new Response(null, { status: 202, headers: CORS });
}

const rpcErr = (id: unknown, code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
interface Ctx { d: McpDeps; db: McpDb; user: McpUser; newId: () => string }

async function rpc(msg: any, ctx: Ctx): Promise<any | null> {
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return rpcErr(msg?.id, -32600, 'Neplatný požadavek JSON-RPC.');
  const isNote = !('id' in msg);
  if (isNote) return null; // notifications/initialized, notifications/cancelled… – nic nevracíme
  const { id, method } = msg; const params = msg.params || {};
  try {
    if (method === 'initialize') {
      const want = String(params.protocolVersion || '');
      return { jsonrpc: '2.0', id, result: {
        protocolVersion: MCP_VERSIONS.includes(want) ? want : MCP_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'mindbranch', title: 'MindBranch', version: SERVER_VERSION },
        instructions: INSTRUCTIONS,
      } };
    }
    if (method === 'ping') return { jsonrpc: '2.0', id, result: {} };
    if (method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
    if (method === 'tools/call') {
      const name = String(params.name || ''); const args = params.arguments && typeof params.arguments === 'object' ? params.arguments : {};
      const fn = HANDLERS[name];
      if (!fn) return rpcErr(id, -32602, `Neznámý nástroj: ${name}`);
      try {
        const out = await fn(args, ctx);
        return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: cut(out.text) }], ...(out.data ? { structuredContent: out.data } : {}) } };
      } catch (e) {
        const msgText = e instanceof ToolError ? e.message : dbMessage(e);
        return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: msgText }], isError: true } };
      }
    }
    if (method === 'resources/list') return { jsonrpc: '2.0', id, result: { resources: [] } };
    if (method === 'prompts/list') return { jsonrpc: '2.0', id, result: { prompts: [] } };
    return rpcErr(id, -32601, `Metoda není podporovaná: ${method}`);
  } catch {
    return rpcErr(id, -32603, 'Interní chyba serveru.');
  }
}

// Chyby z databáze převedené na srozumitelný text (detaily se nevracejí).
function dbMessage(e: any): string {
  const m = String(e?.message || '');
  if (/upravovat|zamčen|aktivní|neexistuje|dvoufázov|Neplatná data|příliš velk/i.test(m)) return m;
  if (e?.code === '42501') return 'K tomu nemáš oprávnění (mapa je jen ke čtení, nebo není tvoje).';
  return 'Operace se nepodařila. Zkus to prosím znovu.';
}
const cut = (s: string) => s.length > MAX_OUT ? s.slice(0, MAX_OUT) + '\n\n… (výstup zkrácen – použij branch_id nebo max_depth)' : s;

const INSTRUCTIONS = `MindBranch is the user's mind-map app. Maps are trees of topics (nodes) with optional card text (desc), dates (start, due, time, dur), owner (who), priority 1-3, progress 0-100, tags and icons.
Workflow: list_maps -> get_map (outline with node ids) -> read or change nodes by id. Always use ids returned by the tools.
Write in the language of the map (usually Czech). Changes are visible in the app immediately. Every change gets a change_id and can be reverted with undo_change; tell the user what you changed.
Prefer small, targeted edits. Never delete unless the user asked. Locked maps (password protected) cannot be read or changed.`;

// ---------- pomocné ----------
const rid = () => Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 4);
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, TIME = /^([01]\d|2[0-3]):[0-5]\d$/, UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ICONS = ['phone', 'wait', 'mail', 'alert', 'question'];
const KEYS = ['side', 'color', 'collapsed', 'priority', 'progress', 'desc', 'files', 'open', 'start', 'due', 'time', 'dur', 'remind', 'who', 'gcal', 'tags', 'icons', 'mapLink', 'fromMap', 'startView', 'fmt'];
const realDate = (s: string) => { const t = new Date(s + 'T00:00:00Z'); return !isNaN(+t) && t.toISOString().slice(0, 10) === s; };
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
// Porovnání nezávislé na pořadí klíčů – Postgres (jsonb) klíče objektů přeuspořádá.
const canon = (x: unknown): string => JSON.stringify(x, (_k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v);
const str = (v: unknown, max: number, what: string): string => { if (typeof v !== 'string') fail(`${what} musí být text.`); return (v as string).replace(/\u0000/g, '').slice(0, max); };
const csDate = (s?: string) => { if (!s) return ''; const [y, m, d] = s.split('-'); return `${+d}. ${+m}. ${y}`; };

function strip(n: any): any { // stejně jako strip() v aplikaci: jen známé klíče, bez prázdných hodnot
  const o: any = { id: n.id, text: n.text ?? '', parent: n.parent ?? null, children: [...(n.children || [])] };
  for (const k of KEYS) { const v = n[k]; if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) continue; o[k] = v; }
  return o;
}

function mapId(a: any): string { const id = String(a.map_id || ''); if (!UUID.test(id)) fail('map_id chybí nebo není platné ID mapy (z list_maps).'); return id; }

async function loadMap(ctx: Ctx, id: string): Promise<{ row: MapRow; root: string; nodes: Record<string, any> }> {
  const row = await ctx.db.getMap(id);
  if (!row) { if (!(await ctx.db.mfaOk())) fail(MFA_MSG); fail('Mapa neexistuje nebo k ní nemáš přístup.'); }
  if (row!.data && row!.data.enc) fail('Mapa je zamčená heslem – obsah je zašifrovaný v prohlížeči a agent ho nemůže číst ani měnit.');
  const nodes = row!.data?.nodes || {}, root = row!.data?.root;
  if (!root || !nodes[root]) fail('Mapa je prázdná nebo poškozená.');
  return { row: row!, root, nodes };
}
const MFA_MSG = 'Účet má zapnuté dvoufázové ověření, a tak databáze vydá mapy jen aplikaci, kterou výslovně povolíš. V MindBranch otevři Můj účet → Připojené aplikace a u této aplikace zapni „Povolit i s dvoufázovým ověřením“ (jde jen po přihlášení s kódem). Pak to zkus znovu.';

function nodeOf(nodes: Record<string, any>, id: unknown, what = 'node_id'): any {
  const k = String(id ?? ''); const n = nodes[k]; if (!n) fail(`${what} „${k}“ v mapě neexistuje. ID zjistíš přes get_map nebo search.`); return n;
}
function pathOf(nodes: Record<string, any>, id: string): string {
  const out: string[] = []; let c = nodes[id], g = 0;
  while (c && g++ < 50) { out.unshift(c.text || '(bez názvu)'); c = c.parent ? nodes[c.parent] : null; }
  return out.join(' › ');
}
function subtree(nodes: Record<string, any>, id: string): string[] {
  const out: string[] = [], st = [id], seen = new Set<string>();
  while (st.length) { const x = st.pop()!; if (seen.has(x) || !nodes[x]) continue; seen.add(x); out.push(x); for (const c of nodes[x].children || []) st.push(c); }
  return out;
}
function marks(n: any): string {
  const p: string[] = [];
  if (n.priority) p.push('P' + n.priority);
  if (n.progress) p.push(n.progress >= 100 ? 'hotovo' : n.progress + ' %');
  if (n.start && n.due) p.push(`${csDate(n.start)}–${csDate(n.due)}`); else if (n.due) p.push('termín ' + csDate(n.due)); else if (n.start) p.push('od ' + csDate(n.start));
  if (n.time) p.push(n.time + (n.dur ? ` (${n.dur} min)` : ''));
  if (n.who) p.push('@' + n.who);
  for (const t of n.tags || []) p.push('#' + t);
  if (Array.isArray(n.icons) && n.icons.length) p.push('ikony: ' + n.icons.join(','));
  if (Array.isArray(n.files) && n.files.length) p.push(`přílohy: ${n.files.length}`);
  if (n.desc) p.push('karta');
  return p.length ? ' · ' + p.join(' · ') : '';
}
function outline(nodes: Record<string, any>, start: string, maxDepth: number, details: boolean): string {
  const lines: string[] = [];
  const walk = (id: string, depth: number) => {
    const n = nodes[id]; if (!n || lines.length > 4000) return;
    lines.push(`${'  '.repeat(depth)}- ${n.text || '(bez názvu)'} [${id}]${marks(n)}`);
    if (details && n.desc) for (const l of String(n.desc).slice(0, 1500).split('\n')) lines.push(`${'  '.repeat(depth + 1)}> ${l}`);
    if (depth < maxDepth) for (const c of n.children || []) walk(c, depth + 1);
    else if ((n.children || []).length) lines.push(`${'  '.repeat(depth + 1)}… ${n.children.length} podtémat (zobraz přes branch_id: ${id})`);
  };
  walk(start, 0);
  return lines.join('\n');
}
function roleName(r: string | null) { return r === 'owner' ? 'vlastník' : r === 'editor' ? 'může upravovat' : r === 'viewer' ? 'jen čtení' : '–'; }

// ---------- validace témat pro zápis ----------
function cleanFields(a: any, n: any, partial: boolean) {
  const has = (k: string) => Object.prototype.hasOwnProperty.call(a, k);
  const clear = (k: string) => { delete n[k]; };
  if (has('text')) { const t = str(a.text, 500, 'text').trim(); if (!t) fail('text nesmí být prázdný.'); n.text = t; }
  else if (!partial) fail('Každé téma potřebuje text.');
  if (has('desc')) { if (a.desc === null || a.desc === '') clear('desc'); else n.desc = str(a.desc, 20000, 'desc'); }
  if (has('append_desc') && a.append_desc) { const add = str(a.append_desc, 20000, 'append_desc'); n.desc = ((n.desc ? n.desc + '\n\n' : '') + add).slice(0, 20000); }
  for (const k of ['start', 'due']) if (has(k)) {
    if (a[k] === null || a[k] === '') { clear(k); if (k === 'due') { clear('time'); clear('dur'); clear('gcal'); } }
    else { const v = String(a[k]); if (!DATE.test(v) || !realDate(v)) fail(`${k} musí být datum ve tvaru RRRR-MM-DD.`); if (n[k] !== v && k === 'due') clear('gcal'); n[k] = v; }
  }
  if (has('time')) { if (a.time === null || a.time === '') { clear('time'); clear('dur'); } else { const v = String(a.time); if (!TIME.test(v)) fail('time musí být HH:MM.'); n.time = v; } }
  if (has('dur')) { if (a.dur === null) clear('dur'); else { const v = Math.round(Number(a.dur)); if (!(v >= 1 && v <= 10080)) fail('dur jsou minuty 1–10080.'); n.dur = v; } }
  if (n.time && !n.due) fail('Čas (time) jde nastavit jen spolu s termínem (due).');
  if (n.start && n.due && n.start > n.due) fail('start nesmí být po due.');
  if (has('who')) { if (a.who === null || a.who === '') clear('who'); else n.who = str(a.who, 40, 'who').trim(); }
  if (has('priority')) { if (a.priority === null || a.priority === 0) clear('priority'); else { const v = Number(a.priority); if (![1, 2, 3].includes(v)) fail('priority je 1, 2 nebo 3 (null = bez priority).'); n.priority = v; } }
  if (has('progress')) { if (a.progress === null) clear('progress'); else { const v = Math.round(Number(a.progress) / 25) * 25; if (!(v >= 0 && v <= 100)) fail('progress je 0–100.'); if (v) n.progress = v; else clear('progress'); } }
  const tagList = (v: unknown) => { if (!Array.isArray(v)) fail('tags musí být pole textů.'); return (v as unknown[]).map((t) => str(t, 30, 'štítek').trim().replace(/^#/, '')).filter(Boolean); };
  if (has('tags')) { if (a.tags === null) clear('tags'); else n.tags = [...new Set(tagList(a.tags))].slice(0, 10); }
  if (has('add_tags')) n.tags = [...new Set([...(n.tags || []), ...tagList(a.add_tags)])].slice(0, 10);
  if (has('remove_tags')) { const r = new Set(tagList(a.remove_tags).map(fold)); n.tags = (n.tags || []).filter((t: string) => !r.has(fold(t))); }
  if (Array.isArray(n.tags) && !n.tags.length) clear('tags');
  if (has('icons')) { if (a.icons === null) clear('icons'); else { if (!Array.isArray(a.icons)) fail('icons musí být pole.'); const v = ICONS.filter((k) => a.icons.includes(k)); if (v.length) n.icons = v; else clear('icons'); } }
  if (has('add_links')) {
    if (!Array.isArray(a.add_links)) fail('add_links musí být pole {url, name}.');
    const files = [...(n.files || [])];
    for (const l of a.add_links.slice(0, 20)) {
      let u: URL; try { u = new URL(String(l?.url || '')); } catch { fail(`Neplatná adresa odkazu: ${l?.url}`); }
      if (u!.protocol !== 'https:' && u!.protocol !== 'http:') fail('Odkaz musí začínat http:// nebo https://.');
      if (files.some((f: any) => f.kind === 'link' && f.url === u!.href)) continue;
      files.push({ kind: 'link', url: u!.href, name: str(l?.name || u!.hostname, 120, 'name') });
    }
    if (files.length) n.files = files;
  }
}

// ---------- nástroje: čtení ----------
type Out = { text: string; data?: Record<string, unknown> };
type Handler = (a: any, ctx: Ctx) => Promise<Out>;

const listMaps: Handler = async (a, ctx) => {
  const scope = ['own', 'shared'].includes(a.scope) ? a.scope : 'all';
  let rows = await ctx.db.listMaps(false);
  if (!rows.length && !(await ctx.db.mfaOk())) fail(MFA_MSG);
  if (scope === 'own') rows = rows.filter((r) => r.owner_id === ctx.user.id);
  if (scope === 'shared') rows = rows.filter((r) => r.owner_id !== ctx.user.id);
  if (a.query) { const q = fold(String(a.query)); rows = rows.filter((r) => fold(`${r.title} ${r.description || ''}`).includes(q)); }
  rows.sort((x, y) => (y.updated_at || '').localeCompare(x.updated_at || ''));
  const maps = rows.slice(0, 200).map((r) => ({ id: r.id, title: r.title, description: r.description || '', owned: r.owner_id === ctx.user.id, locked: !!r.locked, updated_at: r.updated_at }));
  const text = maps.length ? maps.map((m) => `- ${m.title} [${m.id}]${m.owned ? '' : ' · sdílená'}${m.locked ? ' · 🔒 zamčená' : ''} · upraveno ${m.updated_at.slice(0, 10)}${m.description ? `\n  ${m.description}` : ''}`).join('\n') : 'Žádná mapa neodpovídá.';
  return { text, data: { maps } };
};

const getMap: Handler = async (a, ctx) => {
  const id = mapId(a); const { row, root, nodes } = await loadMap(ctx, id);
  const start = a.branch_id ? (nodeOf(nodes, a.branch_id, 'branch_id'), String(a.branch_id)) : root;
  const depth = Math.max(0, Math.min(20, Number.isFinite(+a.max_depth) && a.max_depth !== undefined ? +a.max_depth : 20));
  const role = row.owner_id === ctx.user.id ? 'owner' : await ctx.db.role(id);
  const head = `# ${row.title} [${id}]\nRole: ${roleName(role)} · témat: ${Object.keys(nodes).length} · upraveno ${String(row.updated_at).slice(0, 16).replace('T', ' ')}` +
    (start !== root ? `\nVětev: ${pathOf(nodes, start)}` : '');
  return { text: head + '\n\n' + outline(nodes, start, depth, !!a.include_details), data: { map_id: id, title: row.title, role, root } };
};

const getNode: Handler = async (a, ctx) => {
  const id = mapId(a); const { nodes } = await loadMap(ctx, id); const n = nodeOf(nodes, a.node_id);
  const s = strip(n);
  const files = (s.files || []).map((f: any) => f.kind === 'link' ? { kind: 'link', name: f.name, url: f.url } : { kind: 'file', name: f.name, type: f.type, size: f.size });
  const node = { ...s, files, path: pathOf(nodes, n.id), children: (n.children || []).map((c: string) => ({ id: c, text: nodes[c]?.text || '' })) };
  delete (node as any).startView; delete (node as any).gcal; delete (node as any).remind;
  return { text: JSON.stringify(node, null, 2), data: { node } };
};

const search: Handler = async (a, ctx) => {
  const q = fold(str(a.query ?? '', 200, 'query').trim()); if (q.length < 2) fail('query musí mít aspoň 2 znaky.');
  const limit = Math.max(1, Math.min(100, Number(a.limit) || 30));
  let rows: MapRow[];
  if (a.map_id) { const r = await ctx.db.getMap(mapId(a)); rows = r ? [r] : []; } else rows = await ctx.db.listMaps(true);
  if (!rows.length && !(await ctx.db.mfaOk())) fail(MFA_MSG);
  const hits: any[] = []; let locked = 0;
  for (const r of rows) {
    if (r.data?.enc) { locked++; continue; }
    for (const [nid, n] of Object.entries<any>(r.data?.nodes || {})) {
      const inText = fold(n.text || '').includes(q), inDesc = !inText && fold(n.desc || '').includes(q), inMeta = !inText && !inDesc && fold(`${n.who || ''} ${(n.tags || []).join(' ')}`).includes(q);
      if (inText || inDesc || inMeta) hits.push({ map_id: r.id, map_title: r.title, node_id: nid, text: n.text || '', where: inText ? 'název' : inDesc ? 'karta' : 'štítek/zodpovědný', path: pathOf(r.data.nodes, nid), marks: marks(n) });
      if (hits.length >= limit) break;
    }
    if (hits.length >= limit) break;
  }
  const text = hits.length ? hits.map((h) => `- ${h.path} [${h.node_id}] v mapě „${h.map_title}“ [${h.map_id}] (shoda: ${h.where})${h.marks}`).join('\n') : 'Nic nenalezeno.';
  return { text: text + (locked ? `\n\n(${locked} zamčených map se prohledat nedá.)` : ''), data: { results: hits } };
};

const listDeadlines: Handler = async (a, ctx) => {
  for (const k of ['from', 'to']) if (a[k] && (!DATE.test(String(a[k])) || !realDate(String(a[k])))) fail(`${k} musí být RRRR-MM-DD.`);
  const rows = await ctx.db.deadlines(a.from || null, a.to || null, a.include_shared !== false);
  if (!rows.length && !(await ctx.db.mfaOk())) fail(MFA_MSG);
  const items = rows.filter((r) => a.include_done || (r.progress ?? 0) < 100).slice(0, 500);
  const text = items.length ? items.map((r) => `- ${csDate(r.due)}${r.time ? ' ' + r.time : ''}: ${r.text} [${r.node_id}] · mapa „${r.map_title}“ [${r.map_id}]${r.who ? ' · @' + r.who : ''}${r.priority ? ' · P' + r.priority : ''}${r.progress ? ' · ' + (r.progress >= 100 ? 'hotovo' : r.progress + ' %') : ''}`).join('\n') : 'V tomhle období nejsou žádné termíny.';
  return { text, data: { items } };
};

const listChanges: Handler = async (a, ctx) => {
  const rows = await ctx.db.listAudit(a.map_id ? mapId(a) : null, Math.max(1, Math.min(100, Number(a.limit) || 20)));
  const text = rows.length ? rows.map((r) => `- change_id ${r.id} · ${r.created_at.slice(0, 16).replace('T', ' ')} · ${r.tool} · ${r.summary}${r.undone_at ? ' · VRÁCENO' : ''} · mapa [${r.map_id}]`).join('\n') : 'Agent zatím nic nezměnil.';
  return { text, data: { changes: rows.map((r) => ({ id: r.id, map_id: r.map_id, tool: r.tool, summary: r.summary, created_at: r.created_at, undone: !!r.undone_at })) } };
};

// ---------- nástroje: zápis ----------
async function commit(ctx: Ctx, map: string, tool: string, summary: string, before: Record<string, any>, after: Record<string, any>): Promise<number> {
  const up: Record<string, any> = {}, del: string[] = [];
  for (const [id, n] of Object.entries(after)) if (n) up[id] = strip(n); else del.push(id);
  const b: Record<string, any> = {}; for (const [id, n] of Object.entries(before)) b[id] = n ? strip(n) : null;
  const af: Record<string, any> = {}; for (const id of Object.keys(after)) af[id] = up[id] ?? null;
  const r = await ctx.db.patch(map, up, del, tool, summary, b, af);
  try { await ctx.db.broadcast(map, { map, up, del, meta: {} }); } catch { /* aplikace si změnu načte při návratu na kartu */ }
  return r.audit_id;
}
function sideFor(nodes: Record<string, any>, root: string): 'l' | 'r' {
  let l = 0, r = 0; for (const c of nodes[root].children || []) nodes[c]?.side === 'l' ? l++ : r++; return l < r ? 'l' : 'r';
}
function insertAt(arr: string[], id: string, pos: unknown) {
  const i = Number.isInteger(pos) ? Math.max(0, Math.min(arr.length, pos as number)) : arr.length; arr.splice(i, 0, id);
}

const addNodes: Handler = async (a, ctx) => {
  const id = mapId(a); const { root, nodes } = await loadMap(ctx, id);
  const parent = nodeOf(nodes, a.parent_id, 'parent_id');
  const items = Array.isArray(a.nodes) ? a.nodes : (a.text ? [a] : fail('Zadej nodes: [{text, …}] nebo text.'));
  const before: Record<string, any> = { [parent.id]: clone(parent) }, after: Record<string, any> = {};
  const P = clone(parent); after[P.id] = P; let count = 0; const created: { id: string; text: string }[] = [];
  const work: Record<string, any> = { ...nodes, [P.id]: P };
  const make = (it: any, par: any, depth: number, pos?: unknown) => {
    if (depth > MAX_DEPTH_WRITE) fail(`Nejvýš ${MAX_DEPTH_WRITE} úrovní najednou.`);
    if (++count > MAX_NODES_WRITE) fail(`Najednou jde přidat nejvýš ${MAX_NODES_WRITE} témat.`);
    if (!it || typeof it !== 'object') fail('Každé téma musí být objekt {text, …}.');
    let nid = ctx.newId(); while (work[nid]) nid = ctx.newId();
    const n: any = { id: nid, text: '', parent: par.id, children: [] };
    cleanFields(it, n, false);
    if (par.id === root) n.side = sideFor(work, root);
    work[nid] = n; after[nid] = n; before[nid] = null; created.push({ id: nid, text: n.text });
    insertAt(par.children = par.children || [], nid, pos);
    for (const c of Array.isArray(it.children) ? it.children : []) make(c, n, depth + 1);
  };
  items.forEach((it: any, i: number) => make(it, P, 1, Number.isInteger(a.position) ? a.position + i : undefined));
  const change = await commit(ctx, id, 'add_nodes', `Přidáno ${count} témat pod „${P.text}“`, before, after);
  return { text: `Přidáno ${count} témat pod „${P.text}“ (change_id ${change}):\n` + created.map((c) => `- ${c.text} [${c.id}]`).join('\n'), data: { change_id: change, created } };
};

const updateNode: Handler = async (a, ctx) => {
  const id = mapId(a); const { nodes } = await loadMap(ctx, id); const n0 = nodeOf(nodes, a.node_id);
  const n = clone(n0); cleanFields(a, n, true);
  if (canon(strip(n)) === canon(strip(n0))) return { text: 'Beze změny – téma už takhle vypadá.' };
  const change = await commit(ctx, id, 'update_node', `Upraveno „${n.text}“`, { [n.id]: clone(n0) }, { [n.id]: n });
  return { text: `Upraveno „${n.text}“ [${n.id}] (change_id ${change})${marks(n)}`, data: { change_id: change, node: strip(n) } };
};

const moveNode: Handler = async (a, ctx) => {
  const id = mapId(a); const { root, nodes } = await loadMap(ctx, id); const n0 = nodeOf(nodes, a.node_id); const t0 = nodeOf(nodes, a.parent_id, 'parent_id');
  if (n0.id === root) fail('Hlavní téma mapy přesunout nejde.');
  if (subtree(nodes, n0.id).includes(t0.id)) fail('Téma nejde přesunout pod sebe ani pod své podtéma.');
  const n = clone(n0), T = clone(t0), before: Record<string, any> = { [n.id]: clone(n0), [T.id]: clone(t0) }, after: Record<string, any> = { [n.id]: n, [T.id]: T };
  if (n0.parent !== t0.id) { const O = clone(nodes[n0.parent]); before[O.id] = clone(nodes[n0.parent]); O.children = (O.children || []).filter((c: string) => c !== n.id); after[O.id] = O; }
  T.children = (T.children || []).filter((c: string) => c !== n.id); insertAt(T.children, n.id, a.position);
  n.parent = T.id; if (T.id === root) { if (n0.parent !== root || !n.side) n.side = sideFor({ ...nodes, [T.id]: { ...T, children: T.children.filter((c: string) => c !== n.id) } }, root); } else delete n.side;
  const change = await commit(ctx, id, 'move_node', `„${n.text}“ přesunuto pod „${T.text}“`, before, after);
  return { text: `„${n.text}“ je teď pod „${T.text}“ (change_id ${change}).`, data: { change_id: change } };
};

const deleteNode: Handler = async (a, ctx) => {
  const id = mapId(a); const { root, nodes } = await loadMap(ctx, id); const n0 = nodeOf(nodes, a.node_id);
  if (n0.id === root) fail('Hlavní téma mapy smazat nejde.');
  const ids = subtree(nodes, n0.id); if (ids.length > 500) fail(`Větev má ${ids.length} témat, agent smí najednou smazat nejvýš 500.`);
  const P = clone(nodes[n0.parent]); const before: Record<string, any> = { [P.id]: clone(nodes[n0.parent]) }, after: Record<string, any> = {};
  P.children = (P.children || []).filter((c: string) => c !== n0.id); after[P.id] = P;
  for (const x of ids) { before[x] = clone(nodes[x]); after[x] = null; }
  const change = await commit(ctx, id, 'delete_node', `Smazáno „${n0.text}“ (${ids.length} témat)`, before, after);
  return { text: `Smazáno „${n0.text}“ včetně ${ids.length - 1} podtémat (change_id ${change}). Vrátit jde přes undo_change. Soubory příloh zůstávají v úložišti.`, data: { change_id: change, deleted: ids.length } };
};

const undoChange: Handler = async (a, ctx) => {
  const cid = Number(a.change_id); if (!Number.isInteger(cid) || cid <= 0) fail('change_id musí být číslo z výsledku zápisu nebo list_changes.');
  const ch = await ctx.db.getAudit(cid); if (!ch) fail('Změna neexistuje nebo není tvoje.');
  if (ch!.undone_at) fail('Tahle změna už byla vrácená.');
  const { root, nodes } = await loadMap(ctx, ch!.map_id);
  const conflicts = Object.keys(ch!.after).filter((k) => canon(nodes[k] ? strip(nodes[k]) : null) !== canon(ch!.after[k] ? strip(ch!.after[k]) : null));
  if (conflicts.length && !a.force) fail(`Od té doby se v mapě změnila témata ${conflicts.slice(0, 10).map((k) => `„${nodes[k]?.text || k}“`).join(', ')}. Vrácení by tyto novější úpravy přepsalo – pokud to opravdu chceš, zavolej znovu s force: true.`);
  const before: Record<string, any> = {}, after: Record<string, any> = {};
  for (const [k, v] of Object.entries(ch!.before)) { before[k] = nodes[k] ? clone(nodes[k]) : null; after[k] = v ? clone(v) : null; }
  for (const k of Object.keys(ch!.after)) if (!(k in ch!.before)) { before[k] = nodes[k] ? clone(nodes[k]) : null; after[k] = null; }
  // obnovené téma, jehož rodič mezitím zmizel → pod hlavní téma
  for (const v of Object.values(after)) if (v && v.parent && !after[v.parent] && !nodes[v.parent]) { v.parent = root; if (!after[root]) { after[root] = clone(nodes[root]); before[root] = clone(nodes[root]); } if (!after[root].children.includes(v.id)) after[root].children.push(v.id); }
  const change = await commit(ctx, ch!.map_id, 'undo_change', `Vráceno: ${ch!.summary}`.slice(0, 500), before, after);
  await ctx.db.markUndone(cid);
  return { text: `Vráceno: ${ch!.summary} (nová change_id ${change}).`, data: { change_id: change } };
};

const createMap: Handler = async (a, ctx) => {
  const title = str(a.title ?? '', 200, 'title').trim(); if (!title) fail('title je povinný.');
  const id = crypto.randomUUID(); const rootId = ctx.newId();
  const nodes: Record<string, any> = { [rootId]: { id: rootId, text: str(a.root_text || title, 500, 'root_text'), parent: null, children: [] } };
  let count = 0;
  const make = (it: any, par: any, depth: number) => {
    if (depth > MAX_DEPTH_WRITE) fail(`Nejvýš ${MAX_DEPTH_WRITE} úrovní.`); if (++count > MAX_NODES_WRITE) fail(`Nejvýš ${MAX_NODES_WRITE} témat.`);
    let nid = ctx.newId(); while (nodes[nid]) nid = ctx.newId();
    const n: any = { id: nid, text: '', parent: par.id, children: [] }; cleanFields(it || {}, n, false);
    if (par.id === rootId) n.side = sideFor(nodes, rootId);
    nodes[nid] = n; par.children.push(nid); for (const c of Array.isArray(it?.children) ? it.children : []) make(c, n, depth + 1);
  };
  for (const it of Array.isArray(a.nodes) ? a.nodes : []) make(it, nodes[rootId], 1);
  const clean: Record<string, any> = {}; for (const [k, v] of Object.entries(nodes)) clean[k] = strip(v);
  await ctx.db.createMap({ id, title, description: a.description ? str(a.description, 500, 'description') : '', data: { root: rootId, nodes: clean } });
  return { text: `Vytvořena mapa „${title}“ [${id}] s ${count} tématy. Otevřeš ji v aplikaci na úvodní stránce.`, data: { map_id: id, root: rootId } };
};

// ---------- definice nástrojů ----------
const FIELDS = {
  text: { type: 'string', description: 'Topic title (max 500 chars).' },
  desc: { type: ['string', 'null'], description: 'Card text (replaces it). null clears.' },
  start: { type: ['string', 'null'], description: 'Start date YYYY-MM-DD. null clears.' },
  due: { type: ['string', 'null'], description: 'Due date / deadline YYYY-MM-DD. null clears (also time).' },
  time: { type: ['string', 'null'], description: 'Time HH:MM (needs due).' },
  dur: { type: ['integer', 'null'], description: 'Duration in minutes.' },
  who: { type: ['string', 'null'], description: 'Responsible person (free text, max 40).' },
  priority: { type: ['integer', 'null'], enum: [1, 2, 3, null], description: 'Priority 1 (highest) to 3. null clears.' },
  progress: { type: ['integer', 'null'], description: 'Progress 0-100 (rounded to 25; 100 = done).' },
  tags: { type: ['array', 'null'], items: { type: 'string' }, description: 'Tags (replaces; max 10).' },
  icons: { type: ['array', 'null'], items: { type: 'string', enum: ICONS }, description: 'Icons: phone, wait, mail, alert, question.' },
};
const NODE_ITEM = { type: 'object', properties: { ...FIELDS, children: { type: 'array', items: { type: 'object' }, description: 'Nested subtopics (same shape).' } }, required: ['text'] };
const MAP_ID = { type: 'string', description: 'Map id from list_maps.' };
const ro = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const wr = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };

export const TOOLS = [
  { name: 'list_maps', title: 'Seznam map', description: 'List the user\'s mind maps (own and shared with them) with ids. Start here.', annotations: ro,
    inputSchema: { type: 'object', properties: { scope: { type: 'string', enum: ['all', 'own', 'shared'] }, query: { type: 'string', description: 'Filter by title/description.' } } } },
  { name: 'get_map', title: 'Osnova mapy', description: 'Get a map as an indented outline. Every line has the node id in [brackets] and its marks (priority, progress, dates, @who, #tags). Use branch_id/max_depth for big maps.', annotations: ro,
    inputSchema: { type: 'object', properties: { map_id: MAP_ID, branch_id: { type: 'string', description: 'Only this branch.' }, max_depth: { type: 'integer', minimum: 0, maximum: 20 }, include_details: { type: 'boolean', description: 'Include card text (desc).' } }, required: ['map_id'] } },
  { name: 'get_node', title: 'Detail tématu', description: 'Full detail of one topic: card text, dates, attachments (names and links), path and children.', annotations: ro,
    inputSchema: { type: 'object', properties: { map_id: MAP_ID, node_id: { type: 'string' } }, required: ['map_id', 'node_id'] } },
  { name: 'search', title: 'Hledat', description: 'Full-text search (accent-insensitive) in topic titles, card text, tags and owners across all maps or one map.', annotations: ro,
    inputSchema: { type: 'object', properties: { query: { type: 'string' }, map_id: MAP_ID, limit: { type: 'integer', minimum: 1, maximum: 100 } }, required: ['query'] } },
  { name: 'list_deadlines', title: 'Termíny', description: 'Topics with a due date across all maps, sorted by date (default: unfinished, last year to 2 years ahead).', annotations: ro,
    inputSchema: { type: 'object', properties: { from: { type: 'string', description: 'YYYY-MM-DD' }, to: { type: 'string', description: 'YYYY-MM-DD' }, include_done: { type: 'boolean' }, include_shared: { type: 'boolean', description: 'Default true.' } } } },
  { name: 'list_changes', title: 'Historie změn agenta', description: 'Recent changes made through this connector (change_id for undo_change).', annotations: ro,
    inputSchema: { type: 'object', properties: { map_id: MAP_ID, limit: { type: 'integer', minimum: 1, maximum: 100 } } } },
  { name: 'add_nodes', title: 'Přidat témata', description: 'Add one or more subtopics (optionally nested via children) under parent_id. Max 200 per call.', annotations: wr,
    inputSchema: { type: 'object', properties: { map_id: MAP_ID, parent_id: { type: 'string' }, position: { type: 'integer', description: 'Index among siblings (default: at the end).' }, nodes: { type: 'array', items: NODE_ITEM } }, required: ['map_id', 'parent_id', 'nodes'] } },
  { name: 'update_node', title: 'Upravit téma', description: 'Change fields of one topic. Only given fields change; null clears a field. append_desc adds to the card text, add_tags/remove_tags adjust tags, add_links attaches web links.', annotations: { ...wr, idempotentHint: true },
    inputSchema: { type: 'object', properties: { map_id: MAP_ID, node_id: { type: 'string' }, ...FIELDS, append_desc: { type: 'string' }, add_tags: { type: 'array', items: { type: 'string' } }, remove_tags: { type: 'array', items: { type: 'string' } },
      add_links: { type: 'array', items: { type: 'object', properties: { url: { type: 'string' }, name: { type: 'string' } }, required: ['url'] } } }, required: ['map_id', 'node_id'] } },
  { name: 'move_node', title: 'Přesunout téma', description: 'Move a topic (with its subtree) under another parent, optionally at a position.', annotations: wr,
    inputSchema: { type: 'object', properties: { map_id: MAP_ID, node_id: { type: 'string' }, parent_id: { type: 'string' }, position: { type: 'integer' } }, required: ['map_id', 'node_id', 'parent_id'] } },
  { name: 'delete_node', title: 'Smazat téma', description: 'Delete a topic with its whole subtree. Only when the user explicitly asked. Reversible with undo_change.', annotations: { ...wr, destructiveHint: true },
    inputSchema: { type: 'object', properties: { map_id: MAP_ID, node_id: { type: 'string' } }, required: ['map_id', 'node_id'] } },
  { name: 'undo_change', title: 'Vrátit změnu', description: 'Revert a change made through this connector by change_id. Refuses if the topics changed since, unless force is true.', annotations: wr,
    inputSchema: { type: 'object', properties: { change_id: { type: 'integer' }, force: { type: 'boolean' } }, required: ['change_id'] } },
  { name: 'create_map', title: 'Nová mapa', description: 'Create a new map owned by the user, optionally with a tree of topics (max 200).', annotations: wr,
    inputSchema: { type: 'object', properties: { title: { type: 'string' }, description: { type: 'string' }, root_text: { type: 'string', description: 'Central topic (default: title).' }, nodes: { type: 'array', items: NODE_ITEM } }, required: ['title'] } },
];
const HANDLERS: Record<string, Handler> = {
  list_maps: listMaps, get_map: getMap, get_node: getNode, search, list_deadlines: listDeadlines, list_changes: listChanges,
  add_nodes: addNodes, update_node: updateNode, move_node: moveNode, delete_node: deleteNode, undo_change: undoChange, create_map: createMap,
};
