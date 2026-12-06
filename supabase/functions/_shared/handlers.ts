// Logika serverových funkcí bez závislosti na Deno/Supabase (kvůli testům).
import { importSecret, encryptKey, decryptKey } from './crypto.ts';
import { cleanHelpInput, helpRequest, HELP_MODEL, HELP_USER_DAY, HELP_GLOBAL_DAY } from './help.ts';
import { chat, transcribe, checkBaseUrl, PROVIDERS, TRANSCRIBE_PROVIDERS, ProviderError, type Provider, type Fetch } from './providers.ts';

export interface User { id: string; email?: string; mfa?: boolean; aal?: string }
export interface KeyRow { user_id: string; purpose: 'chat' | 'transcribe'; provider: Provider; model: string; base_url: string | null; cipher: string; iv: string; last4: string }
export interface Profile { id: string; role: 'admin' | 'member'; disabled: boolean }
export interface Deps {
  env: Record<string, string | undefined>;
  fetch: Fetch;
  getUser(jwt: string): Promise<User | null>;
  getProfile(uid: string): Promise<Profile | null>;
  getKey(uid: string, purpose: string): Promise<KeyRow | null>;
  upsertKey(row: KeyRow): Promise<void>;
  deleteKey(uid: string, purpose: string): Promise<void>;
  countUsageSince(uid: string, sinceIso: string): Promise<number>;
  logUsage(row: Record<string, unknown>): Promise<void>;
  download(path: string): Promise<{ bytes: Uint8Array; mime: string } | null>;
  listUsers(): Promise<Array<Record<string, unknown>>>;
  inviteUser(email: string, redirectTo?: string): Promise<void>;
  setDisabled(uid: string, disabled: boolean): Promise<void>;
  setRole(uid: string, role: 'admin' | 'member'): Promise<void>;
  resetMfa(uid: string): Promise<number>;
  countHelpSince(uid: string | null, sinceIso: string): Promise<number>;
  logHelp(row: Record<string, unknown>): Promise<void>;
  logHelpQuestion(q: string): Promise<void>;
}

const RATE_MAX = 30, RATE_WINDOW_MIN = 10, MAX_PROMPT = 30000;
export const DEFAULT_MODEL: Record<string, string> = { anthropic: 'claude-sonnet-5-5', openai: '', gemini: 'gemini-3.5-flash', mistral: 'mistral-medium-latest', compatible: '' };
export const DEFAULT_TRANSCRIBE: Record<string, string> = { openai: 'gpt-4o-mini-transcribe', gemini: 'gemini-3.5-flash' };

export function corsHeaders(env: Deps['env'], origin: string | null): Record<string, string> {
  const allowed = (env.APP_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
  const ok = origin && (allowed.includes(origin) || allowed.includes('*'));
  return {
    'Access-Control-Allow-Origin': ok ? origin! : allowed[0] || 'null',
    'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  };
}
const json = (status: number, body: unknown, h: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...h, 'content-type': 'application/json; charset=utf-8' } });

async function auth(req: Request, d: Deps): Promise<{ user: User; profile: Profile } | Response> {
  const h = corsHeaders(d.env, req.headers.get('origin'));
  const m = (req.headers.get('authorization') || '').match(/^Bearer\s+(.+)$/i);
  if (!m) return json(401, { error: 'Nejste přihlášeni.' }, h);
  const user = await d.getUser(m[1]);
  if (!user) return json(401, { error: 'Přihlášení vypršelo, přihlaste se znovu.' }, h);
  if (user.mfa && user.aal !== 'aal2') return json(401, { error: 'Dokonči dvoufázové ověření – zadej kód z ověřovací aplikace.' }, h);
  const profile = await d.getProfile(user.id);
  if (!profile || profile.disabled) return json(403, { error: 'Účet není aktivní.' }, h);
  return { user, profile };
}

async function body(req: Request, max = 100000): Promise<any> {
  const t = await req.text();
  if (t.length > max) throw new ProviderError('Požadavek je příliš velký.', 413);
  try { return t ? JSON.parse(t) : {}; } catch { throw new ProviderError('Neplatná data.', 400); }
}

function wrap(fn: (req: Request, d: Deps, h: Record<string, string>) => Promise<Response>) {
  return async (req: Request, d: Deps): Promise<Response> => {
    const h = corsHeaders(d.env, req.headers.get('origin'));
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    if (req.method !== 'POST') return json(405, { error: 'Metoda není povolena.' }, h);
    try { return await fn(req, d, h); }
    catch (e) {
      if (e instanceof ProviderError) return json(e.status, { error: e.message }, h);
      return json(500, { error: 'Interní chyba serveru.' }, h); // detaily se nevracejí ani nelogují
    }
  };
}

// ---------- save-ai-key ----------
export const handleSaveKey = wrap(async (req, d, h) => {
  const a = await auth(req, d); if (a instanceof Response) return a;
  const b = await body(req, 5000);
  const purpose = b.purpose === 'transcribe' ? 'transcribe' : 'chat';
  if (b.action === 'delete') { await d.deleteKey(a.user.id, purpose); return json(200, { ok: true }, h); }
  const provider = String(b.provider || '') as Provider;
  const allowed = purpose === 'transcribe' ? TRANSCRIBE_PROVIDERS : PROVIDERS;
  if (!allowed.includes(provider)) return json(400, { error: purpose === 'transcribe' ? 'Pro přepis zvol OpenAI nebo Gemini.' : 'Neznámý poskytovatel.' }, h);
  const model = String(b.model || (purpose === 'transcribe' ? DEFAULT_TRANSCRIBE[provider] : DEFAULT_MODEL[provider]) || '').trim();
  if (!model) return json(400, { error: 'Zadej název modelu (najdeš ho v dokumentaci poskytovatele).' }, h);
  if (!/^[\w.\-:/@]{1,100}$/.test(model)) return json(400, { error: 'Neplatný název modelu.' }, h);
  const baseUrl = provider === 'compatible' ? checkBaseUrl(b.base_url) : null;
  const existing = await d.getKey(a.user.id, purpose);
  if (purpose === 'transcribe' && b.copy_from_chat === true) {
    const chatRow = await d.getKey(a.user.id, 'chat');
    if (!chatRow || chatRow.provider !== provider) return json(400, { error: 'Klíč pro mapy je u jiného poskytovatele. Vlož klíč pro přepis.' }, h);
    await d.upsertKey({ user_id: a.user.id, purpose, provider, model, base_url: null, cipher: chatRow.cipher, iv: chatRow.iv, last4: chatRow.last4 });
    return json(200, { ok: true, provider, model, base_url: null, last4: chatRow.last4 }, h);
  }
  const key = typeof b.api_key === 'string' ? b.api_key.trim() : '';
  if (!key && !existing) return json(400, { error: 'Vlož API klíč.' }, h);
  if (key && (key.length < 10 || key.length > 500 || /\s/.test(key))) return json(400, { error: 'Klíč nevypadá platně.' }, h);
  const secret = await importSecret(d.env.KEY_ENCRYPTION_SECRET || '');
  let cipher = existing?.cipher || '', iv = existing?.iv || '', last4 = existing?.last4 || '';
  if (key) { ({ cipher, iv } = await encryptKey(secret, key, a.user.id)); last4 = key.slice(-4); }
  else if (existing && existing.provider !== provider) return json(400, { error: 'Při změně poskytovatele vlož nový klíč.' }, h);
  await d.upsertKey({ user_id: a.user.id, purpose, provider, model, base_url: baseUrl, cipher, iv, last4 });
  return json(200, { ok: true, provider, model, base_url: baseUrl, last4 }, h);
});

async function loadCfg(d: Deps, uid: string, purpose: string) {
  const row = await d.getKey(uid, purpose);
  if (!row) throw new ProviderError(purpose === 'transcribe' ? 'Nejdřív v Nastavení AI ulož klíč pro přepis (OpenAI nebo Gemini).' : 'Nejdřív v Nastavení AI ulož svůj API klíč.', 400);
  const secret = await importSecret(d.env.KEY_ENCRYPTION_SECRET || '');
  let key: string;
  try { key = await decryptKey(secret, row.cipher, row.iv, uid); }
  catch { throw new ProviderError('Uložený klíč nejde dešifrovat. Ulož ho prosím znovu.', 400); }
  return { provider: row.provider, model: row.model, baseUrl: row.base_url, key };
}

async function rateLimit(d: Deps, uid: string) {
  const since = new Date(Date.now() - RATE_WINDOW_MIN * 60000).toISOString();
  if ((await d.countUsageSince(uid, since)) >= RATE_MAX) throw new ProviderError(`Limit ${RATE_MAX} AI požadavků za ${RATE_WINDOW_MIN} minut. Zkus to za chvíli.`, 429);
}

// ---------- ai-complete ----------
export const handleAiComplete = wrap(async (req, d, h) => {
  const a = await auth(req, d); if (a instanceof Response) return a;
  const b = await body(req, MAX_PROMPT + 2000);
  const test = b.test === true;
  const prompt = test ? 'Odpověz jedním slovem: funguje' : String(b.prompt || '');
  if (!prompt.trim()) return json(400, { error: 'Prázdný dotaz.' }, h);
  if (prompt.length > MAX_PROMPT) return json(413, { error: `Dotaz je delší než ${MAX_PROMPT} znaků.` }, h);
  const purpose = b.purpose === 'transcribe' ? 'transcribe' : 'chat';
  await rateLimit(d, a.user.id);
  const cfg = await loadCfg(d, a.user.id, purpose);
  const maxTokens = Math.max(16, Math.min(8000, Number(b.max_tokens) || (test ? 16 : 3000)));
  try {
    const r = await chat(cfg, prompt, maxTokens, d.fetch);
    await d.logUsage({ user_id: a.user.id, kind: test ? 'test' : 'chat', provider: cfg.provider, model: cfg.model, input_tokens: r.inputTokens, output_tokens: r.outputTokens, ok: true });
    return json(200, { text: r.text, usage: { input_tokens: r.inputTokens, output_tokens: r.outputTokens }, provider: cfg.provider, model: cfg.model }, h);
  } catch (e) {
    await d.logUsage({ user_id: a.user.id, kind: test ? 'test' : 'chat', provider: cfg.provider, model: cfg.model, ok: false });
    throw e;
  }
});

// ---------- transcribe ----------
export const handleTranscribe = wrap(async (req, d, h) => {
  const a = await auth(req, d); if (a instanceof Response) return a;
  const b = await body(req, 5000);
  const path = String(b.path || '');
  if (!path.startsWith(a.user.id + '/') || path.includes('..')) return json(403, { error: 'K souboru nemáte přístup.' }, h);
  await rateLimit(d, a.user.id);
  const cfg = await loadCfg(d, a.user.id, 'transcribe');
  const file = await d.download(path);
  if (!file) return json(404, { error: 'Soubor nebyl nalezen.' }, h);
  const mime = /^(audio|video)\/[\w.+-]+$/.test(String(b.mime || '')) ? String(b.mime) : file.mime;
  if (!/^(audio|video)\//.test(mime)) return json(400, { error: 'Soubor není audio ani video.' }, h);
  const seconds = Number(b.duration) > 0 ? Number(b.duration) : null;
  try {
    const r = await transcribe(cfg, file.bytes, mime, path.split('/').pop() || 'nahravka', d.fetch);
    await d.logUsage({ user_id: a.user.id, kind: 'transcribe', provider: cfg.provider, model: cfg.model, input_tokens: r.inputTokens, output_tokens: r.outputTokens, seconds, ok: true });
    return json(200, { text: r.text, usage: { input_tokens: r.inputTokens, output_tokens: r.outputTokens, seconds }, provider: cfg.provider, model: cfg.model }, h);
  } catch (e) {
    await d.logUsage({ user_id: a.user.id, kind: 'transcribe', provider: cfg.provider, model: cfg.model, seconds, ok: false });
    throw e;
  }
});

// ---------- admin-users ----------
export const handleAdmin = wrap(async (req, d, h) => {
  const a = await auth(req, d); if (a instanceof Response) return a;
  if (a.profile.role !== 'admin') return json(403, { error: 'Jen pro správce.' }, h);
  const b = await body(req, 5000);
  if (b.action === 'list') return json(200, { users: await d.listUsers() }, h);
  if (b.action === 'invite') {
    const email = String(b.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 200) return json(400, { error: 'Neplatný e-mail.' }, h);
    await d.inviteUser(email, d.env.APP_URL);
    return json(200, { ok: true }, h);
  }
  if (b.action === 'disable' || b.action === 'enable') {
    const id = String(b.id || '');
    if (!/^[0-9a-f-]{36}$/.test(id)) return json(400, { error: 'Neplatný uživatel.' }, h);
    if (id === a.user.id) return json(400, { error: 'Sama sebe zablokovat nemůžeš.' }, h);
    await d.setDisabled(id, b.action === 'disable');
    return json(200, { ok: true }, h);
  }
  if (b.action === 'role') {
    const id = String(b.id || ''), role = b.role === 'admin' ? 'admin' : 'member';
    if (!/^[0-9a-f-]{36}$/.test(id) || id === a.user.id) return json(400, { error: 'Neplatná změna.' }, h);
    await d.setRole(id, role);
    return json(200, { ok: true }, h);
  }
  if (b.action === 'mfa-reset') {
    const id = String(b.id || '');
    if (!/^[0-9a-f-]{36}$/.test(id) || id === a.user.id) return json(400, { error: 'Neplatná změna.' }, h);
    return json(200, { ok: true, removed: await d.resetMfa(id) }, h);
  }
  return json(400, { error: 'Neznámá akce.' }, h);
});

// ---------- help-chat (asistent nápovědy, platí provozovatel) ----------
export const handleHelpChat = wrap(async (req, d, h) => {
  const a = await auth(req, d); if (a instanceof Response) return a;
  const key = d.env.HELP_AI_KEY;
  if (!key) return json(503, { error: 'Asistent nápovědy zatím není zapnutý. Odpověď najdeš v Nápovědě níže.' }, h);
  const c = cleanHelpInput(await body(req, 20000));
  if (typeof c === 'string') return json(400, { error: c }, h);
  const since = new Date(Date.now() - 864e5).toISOString();
  const used = await d.countHelpSince(a.user.id, since);
  if (used >= HELP_USER_DAY) return json(429, { error: `Limit ${HELP_USER_DAY} dotazů na asistenta za 24 hodin je vyčerpaný. Zkus to později, nebo se podívej do Nápovědy níže.` }, h);
  if (await d.countHelpSince(null, since) >= HELP_GLOBAL_DAY) return json(429, { error: 'Asistent má dnes moc dotazů. Zkus to prosím zítra, nebo se podívej do Nápovědy níže.' }, h);
  const model = d.env.HELP_MODEL || HELP_MODEL;
  const fail = async () => { await d.logHelp({ user_id: a.user.id, model, ok: false }); return json(502, { error: 'Asistent teď neodpovídá. Zkus to prosím za chvíli.' }, h); };
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 60000);
  let res: Response;
  try {
    res = await d.fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: ctl.signal,
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify(helpRequest(model, c.q, c.history)),
    });
  } catch { clearTimeout(timer); return fail(); }
  clearTimeout(timer);
  let j: any = null; try { j = await res.json(); } catch { j = null; }
  const text = String((j?.content || []).map((x: any) => x?.text || '').join('')).trim();
  if (!res.ok || !text) return fail();
  const u = j?.usage || {};
  await d.logHelp({ user_id: a.user.id, model, ok: true, input_tokens: u.input_tokens ?? null, output_tokens: u.output_tokens ?? null, cache_read_tokens: u.cache_read_input_tokens ?? null, cache_write_tokens: u.cache_creation_input_tokens ?? null });
  await d.logHelpQuestion(c.q).catch(() => {});
  return json(200, { text, left: Math.max(0, HELP_USER_DAY - used - 1) }, h);
});
