// Napojení MCP serveru na Supabase. Vše běží pod tokenem uživatele (anon klíč + JWT) – platí RLS,
// map_role() a kontrola 2FA. Service role tady záměrně není.
import { createClient } from 'npm:@supabase/supabase-js@2';
import type { McpDeps, McpDb } from './mcp.ts';

const env: Record<string, string | undefined> = {
  SUPABASE_URL: Deno.env.get('SUPABASE_URL'),
  SUPABASE_ANON_KEY: Deno.env.get('SUPABASE_ANON_KEY'),
  APP_URL: Deno.env.get('APP_URL'),
  MCP_RESOURCE_URL: Deno.env.get('MCP_RESOURCE_URL'),
  MCP_AUTH_ISSUER: Deno.env.get('MCP_AUTH_ISSUER'),
  MCP_ALLOW_SESSION: Deno.env.get('MCP_ALLOW_SESSION'),
};
const opts = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const anon = createClient(env.SUPABASE_URL!, env.SUPABASE_ANON_KEY!, opts);
// deno-lint-ignore no-explicit-any
const must = (r: { data: any; error: any }): any => { if (r.error) throw r.error; return r.data; };
const claims = (jwt: string): Record<string, unknown> => {
  try { const p = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(atob(p + '==='.slice((p.length + 3) % 4))); } catch { return {}; }
};

function db(jwt: string): McpDb {
  const sb = createClient(env.SUPABASE_URL!, env.SUPABASE_ANON_KEY!, { ...opts, global: { headers: { Authorization: `Bearer ${jwt}` } } });
  return {
    async mfaOk() { const r = await sb.rpc('mfa_ok'); return r.error ? true : r.data !== false; },
    async listMaps(withData) {
      return must(await sb.from('maps').select(withData ? 'id,title,description,icon,owner_id,updated_at,data' : 'id,title,description,icon,owner_id,updated_at,locked:data->enc->>v')
        .order('updated_at', { ascending: false }).limit(200)) || [];
    },
    async getMap(id) { return must(await sb.from('maps').select('id,title,description,icon,owner_id,updated_at,data').eq('id', id).maybeSingle()); },
    async role(id) { const r = await sb.rpc('map_role', { p_map: id }); return r.error ? null : r.data; },
    async patch(map, up, del, tool, summary, before, after) {
      const rows = must(await sb.rpc('mcp_apply_patch', { p_map: map, p_upserts: up, p_deletes: del, p_tool: tool, p_summary: summary, p_before: before, p_after: after }));
      const r = Array.isArray(rows) ? rows[0] : rows; return { updated_at: r?.updated_at, audit_id: Number(r?.audit_id) };
    },
    async createMap(row) { must(await sb.from('maps').insert({ id: row.id, title: row.title, description: row.description, data: row.data })); },
    async deadlines(from, to, shared) { return must(await sb.rpc('my_deadlines', { p_from: from, p_to: to, p_shared: shared })) || []; },
    async listAudit(map, limit) {
      let q = sb.from('mcp_audit').select('id,map_id,tool,summary,client_id,undone_at,created_at').order('created_at', { ascending: false }).limit(limit);
      if (map) q = q.eq('map_id', map);
      return (must(await q) || []).map((r: any) => ({ ...r, before: {}, after: {} }));
    },
    async getAudit(id) { return must(await sb.from('mcp_audit').select('*').eq('id', id).maybeSingle()); },
    async markUndone(id) { must(await sb.rpc('mcp_mark_undone', { p_id: id })); },
    async broadcast(map, payload) {
      // Soukromý Realtime kanál map:<id> – stejný, jaký poslouchá otevřená mapa v aplikaci (RLS pustí owner/editor).
      await fetch(`${env.SUPABASE_URL!.replace(/\/+$/, '')}/realtime/v1/api/broadcast`, {
        method: 'POST',
        headers: { apikey: env.SUPABASE_ANON_KEY!, Authorization: `Bearer ${jwt}`, 'content-type': 'application/json' },
        body: JSON.stringify({ messages: [{ topic: `map:${map}`, event: 'patch', payload, private: true }] }),
      });
    },
  };
}

export const mcpDeps: McpDeps = {
  env,
  async verify(jwt) {
    const { data, error } = await anon.auth.getUser(jwt); // ověří podpis, platnost i to, že relace (grant) nebyla odvolaná
    if (error || !data?.user) return null;
    const c = claims(jwt);
    return { id: data.user.id, email: data.user.email ?? undefined, clientId: typeof c.client_id === 'string' ? c.client_id : null };
  },
  db,
};
