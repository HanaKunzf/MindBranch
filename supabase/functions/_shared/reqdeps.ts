// Napojení žádostí o pozvánku na Supabase (funkce „public“).
import { createClient } from 'npm:@supabase/supabase-js@2';
import type { ReqDeps } from './requests.ts';
import type { EmailDeps } from './emails.ts';
import { hasMfa, jwtAal } from './mfa.ts';

const env: Record<string, string | undefined> = {
  SUPABASE_URL: Deno.env.get('SUPABASE_URL'),
  SUPABASE_SERVICE_ROLE_KEY: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
  APP_ORIGIN: Deno.env.get('APP_ORIGIN'),
  APP_URL: Deno.env.get('APP_URL'),
  RESEND_API_KEY: Deno.env.get('RESEND_API_KEY'),
  MAIL_FROM: Deno.env.get('MAIL_FROM'),
};
const admin = createClient(env.SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });

let cfgAt = 0;
export async function refreshConfig() {
  if (Date.now() - cfgAt < 60000) return;
  const { data, error } = await admin.rpc('get_server_config');
  if (!error && data) {
    if (!Deno.env.get('APP_ORIGIN')) env.APP_ORIGIN = data.app_origin || undefined;
    if (!Deno.env.get('APP_URL')) env.APP_URL = data.app_url || undefined;
    cfgAt = Date.now();
  }
}
// deno-lint-ignore no-explicit-any
const must = (r: { data: any; error: any }): any => { if (r.error) throw r.error; return r.data; };
const RQ = 'id, email, name, note, status, created_at, decided_at';
// ilike bez zástupných znaků: % a _ v e-mailu se berou doslova
const lit = (s: string) => s.replace(/[\\%_]/g, (c) => '\\' + c);

export const reqDeps: ReqDeps = {
  env,
  fetch: (i, init) => fetch(i, init),
  async insertRequest(row) { return must(await admin.from('invite_requests').insert(row).select('id').single()).id; },
  async countRecentByIp(ip, since) { const { count } = await admin.from('invite_requests').select('id', { count: 'exact', head: true }).eq('ip_hash', ip).gte('created_at', since); return count ?? 0; },
  async countPending() { const { count } = await admin.from('invite_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'); return count ?? 0; },
  async hasPending(email) { const { count } = await admin.from('invite_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending').ilike('email', lit(email)); return (count ?? 0) > 0; },
  async userExists(email) { const { count } = await admin.from('profiles').select('id', { count: 'exact', head: true }).ilike('email', lit(email)); return (count ?? 0) > 0; },
  // deno-lint-ignore no-explicit-any
  async findByTokenHash(hash) { const { data } = await admin.from('invite_requests').select(RQ).eq('token_hash', hash).maybeSingle(); return data as any; },
  // deno-lint-ignore no-explicit-any
  async getRequest(id) { const { data } = await admin.from('invite_requests').select(RQ).eq('id', id).maybeSingle(); return data as any; },
  async listRequests() { return must(await admin.from('invite_requests').select(RQ).order('created_at', { ascending: false }).limit(100)); },
  async setStatus(id, status, by) { must(await admin.from('invite_requests').update({ status, decided_at: new Date().toISOString(), decided_by: by }).eq('id', id)); },
  // deno-lint-ignore no-explicit-any
  async adminEmails() { const r: any[] = must(await admin.from('profiles').select('email').eq('role', 'admin').eq('disabled', false)); return r.map((x) => x.email).filter(Boolean); },
  async inviteUser(email, redirectTo) { must(await admin.auth.admin.inviteUserByEmail(email, redirectTo ? { redirectTo } : undefined)); },
  async cleanup(before) { await admin.from('invite_requests').delete().neq('status', 'pending').lt('decided_at', before); },
  async noticeSentSince(email, since) { const { count } = await admin.from('invite_requests').select('id', { count: 'exact', head: true }).eq('status', 'existing').ilike('email', lit(email)).gte('created_at', since); return (count ?? 0) > 0; },
  async logNotice(email, ip) { must(await admin.from('invite_requests').insert({ email, token_hash: 'notice', ip_hash: ip, status: 'existing', decided_at: new Date().toISOString() })); },
  async adminFromJwt(jwt) {
    const { data, error } = await admin.auth.getUser(jwt);
    if (error || !data?.user) return null;
    if (hasMfa(data.user) && jwtAal(jwt) !== 'aal2') return null;
    const { data: p } = await admin.from('profiles').select('role, disabled').eq('id', data.user.id).maybeSingle();
    return p && p.role === 'admin' && !p.disabled ? data.user.id : null;
  },
};

// Další ověřené e-maily účtu (add-email, verify-email).
export const emailDeps: EmailDeps = {
  env,
  fetch: (i, init) => fetch(i, init),
  async userFromJwt(jwt) {
    const { data, error } = await admin.auth.getUser(jwt);
    if (error || !data?.user) return null;
    if (hasMfa(data.user) && jwtAal(jwt) !== 'aal2') return null;
    const { data: p } = await admin.from('profiles').select('email, disabled').eq('id', data.user.id).maybeSingle();
    return p && !p.disabled ? { id: data.user.id, email: String(p.email || data.user.email || '') } : null;
  },
  async countEmails(uid) { const { count } = await admin.from('account_emails').select('id', { count: 'exact', head: true }).eq('user_id', uid); return count ?? 0; },
  async emailTaken(email, uid) {
    const { count: a } = await admin.from('profiles').select('id', { count: 'exact', head: true }).ilike('email', lit(email)).neq('id', uid);
    const { count: b } = await admin.from('account_emails').select('id', { count: 'exact', head: true }).eq('email', email).not('verified_at', 'is', null).neq('user_id', uid);
    return (a ?? 0) + (b ?? 0) > 0;
  },
  async own(uid, email) { const { data } = await admin.from('account_emails').select('verified_at, sent_at').eq('user_id', uid).eq('email', email).maybeSingle(); return data ? { verified: !!data.verified_at, sent_at: data.sent_at ?? null } : null; },
  async savePending(row) {
    must(await admin.from('account_emails').upsert({ ...row, sent_at: new Date().toISOString(), verified_at: null }, { onConflict: 'user_id,email' }));
  },
  async verifyByHash(hash) { return must(await admin.rpc('verify_account_email', { p_hash: hash })); },
};
