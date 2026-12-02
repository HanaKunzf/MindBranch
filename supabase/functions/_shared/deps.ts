// Napojení logiky na Supabase (běží v Deno na Supabase Edge Functions).
import { createClient } from 'npm:@supabase/supabase-js@2';
import type { Deps } from './handlers.ts';

const env = {
  SUPABASE_URL: Deno.env.get('SUPABASE_URL'),
  SUPABASE_SERVICE_ROLE_KEY: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
  KEY_ENCRYPTION_SECRET: Deno.env.get('KEY_ENCRYPTION_SECRET'),
  APP_ORIGIN: Deno.env.get('APP_ORIGIN'),
  APP_URL: Deno.env.get('APP_URL'),
};
const admin = createClient(env.SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
// deno-lint-ignore no-explicit-any
const must = (r: { data: any; error: any }): any => { if (r.error) throw r.error; return r.data; };

export const deps: Deps = {
  env,
  fetch: (...a) => fetch(...a),
  async getUser(jwt) { const { data, error } = await admin.auth.getUser(jwt); return error || !data?.user ? null : { id: data.user.id, email: data.user.email ?? undefined }; },
  async getProfile(uid) { const { data } = await admin.from('profiles').select('id, role, disabled').eq('id', uid).maybeSingle(); return data as any; },
  async getKey(uid, purpose) { const { data } = await admin.from('ai_keys').select('*').eq('user_id', uid).eq('purpose', purpose).maybeSingle(); return data as any; },
  async upsertKey(row) { must(await admin.from('ai_keys').upsert({ ...row, updated_at: new Date().toISOString() })); },
  async deleteKey(uid, purpose) { must(await admin.from('ai_keys').delete().eq('user_id', uid).eq('purpose', purpose)); },
  async countUsageSince(uid, since) { const { count } = await admin.from('ai_usage').select('id', { count: 'exact', head: true }).eq('user_id', uid).gte('created_at', since); return count ?? 0; },
  async logUsage(row) { await admin.from('ai_usage').insert(row); },
  async download(path) { const { data, error } = await admin.storage.from('attachments').download(path); if (error || !data) return null; return { bytes: new Uint8Array(await data.arrayBuffer()), mime: data.type || 'application/octet-stream' }; },
  async listUsers() {
    const users = must(await admin.auth.admin.listUsers({ perPage: 200 })).users;
    const profs: any[] = must(await admin.from('profiles').select('id, role, disabled, display_name'));
    const by = new Map(profs.map((p) => [p.id, p]));
    return users.map((u: any) => ({ id: u.id, email: u.email, invited_at: u.invited_at, last_sign_in_at: u.last_sign_in_at, confirmed: !!u.email_confirmed_at, ...(by.get(u.id) || {}) }));
  },
  async inviteUser(email, redirectTo) { must(await admin.auth.admin.inviteUserByEmail(email, redirectTo ? { redirectTo } : undefined)); },
  async setDisabled(uid, disabled) {
    must(await admin.from('profiles').update({ disabled }).eq('id', uid));
    must(await admin.auth.admin.updateUserById(uid, { ban_duration: disabled ? '876000h' : 'none' }));
  },
  async setRole(uid, role) { must(await admin.from('profiles').update({ role }).eq('id', uid)); },
};
