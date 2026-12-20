// Napojení odběru kalendáře na Supabase (funkce „calendar“).
import { createClient } from 'npm:@supabase/supabase-js@2';
import type { CalDeps } from './calendar.ts';
import type { CalItem } from './ical.ts';
import { hasMfa, jwtAal } from './mfa.ts';

const env: Record<string, string | undefined> = {
  SUPABASE_URL: Deno.env.get('SUPABASE_URL'),
  SUPABASE_SERVICE_ROLE_KEY: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
  APP_ORIGIN: Deno.env.get('APP_ORIGIN'),
  APP_URL: Deno.env.get('APP_URL') || 'https://mindbranch.cz',
};
const admin = createClient(env.SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
// deno-lint-ignore no-explicit-any
const must = (r: { data: any; error: any }): any => { if (r.error) throw r.error; return r.data; };

let cfgAt = 0;
export async function refreshConfig() {
  if (Date.now() - cfgAt < 60000) return;
  const { data, error } = await admin.rpc('get_server_config');
  if (!error && data) {
    if (!Deno.env.get('APP_ORIGIN')) env.APP_ORIGIN = data.app_origin || undefined;
    if (!Deno.env.get('APP_URL') && data.app_url) env.APP_URL = data.app_url;
    cfgAt = Date.now();
  }
}

async function active(uid: string): Promise<boolean> {
  const { data } = await admin.from('profiles').select('disabled').eq('id', uid).maybeSingle();
  return !!data && !data.disabled;
}

export const calBase = `${(env.SUPABASE_URL || '').replace(/\/+$/, '')}/functions/v1/calendar`;

export const calDeps: CalDeps = {
  env,
  now: () => new Date(),
  async userFromJwt(jwt) {
    const { data, error } = await admin.auth.getUser(jwt);
    if (error || !data?.user) return null;
    if (hasMfa(data.user) && jwtAal(jwt) !== 'aal2') return null;
    return (await active(data.user.id)) ? data.user.id : null;
  },
  async userByTokenHash(hash) {
    const { data } = await admin.from('calendar_feeds').select('user_id').eq('token_hash', hash).maybeSingle();
    return data && (await active(data.user_id)) ? data.user_id : null;
  },
  async saveToken(uid, hash) { must(await admin.from('calendar_feeds').upsert({ user_id: uid, token_hash: hash, created_at: new Date().toISOString(), last_used_at: null })); },
  async deleteToken(uid) { must(await admin.from('calendar_feeds').delete().eq('user_id', uid)); },
  async hasToken(uid) { const { data } = await admin.from('calendar_feeds').select('created_at, last_used_at').eq('user_id', uid).maybeSingle(); return data ?? null; },
  async touch(uid) {
    const hourAgo = new Date(Date.now() - 3600000).toISOString();
    await admin.from('calendar_feeds').update({ last_used_at: new Date().toISOString() }).eq('user_id', uid).or(`last_used_at.is.null,last_used_at.lt.${hourAgo}`);
  },
  async items(uid) { return (must(await admin.rpc('calendar_items', { p_user: uid })) ?? []) as CalItem[]; },
};
