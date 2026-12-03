// Žádosti o pozvánku z veřejného webu: uložení, e-mail správcům, schválení / zamítnutí.
// Bez závislosti na Deno/Supabase (kvůli testům).
import { corsHeaders } from './cors.ts';

export interface InviteRequest { id: string; email: string; name: string; note: string; status: 'pending' | 'approved' | 'rejected'; created_at: string; decided_at?: string | null }
export interface ReqDeps {
  env: Record<string, string | undefined>;
  fetch: (input: string, init?: RequestInit) => Promise<Response>;
  insertRequest(row: { email: string; name: string; note: string; token_hash: string; ip_hash: string }): Promise<string>;
  countRecentByIp(ipHash: string, sinceIso: string): Promise<number>;
  countPending(): Promise<number>;
  hasPending(email: string): Promise<boolean>;
  userExists(email: string): Promise<boolean>;
  findByTokenHash(hash: string): Promise<(InviteRequest & { token_hash?: string }) | null>;
  getRequest(id: string): Promise<InviteRequest | null>;
  listRequests(): Promise<InviteRequest[]>;
  setStatus(id: string, status: 'approved' | 'rejected', by: string | null): Promise<void>;
  adminEmails(): Promise<string[]>;
  inviteUser(email: string, redirectTo?: string): Promise<void>;
  cleanup(beforeIso: string): Promise<void>;
  adminFromJwt(jwt: string): Promise<string | null>; // id přihlášeného aktivního správce, jinak null
  noticeSentSince(email: string, sinceIso: string): Promise<boolean>;
  logNotice(email: string, ipHash: string): Promise<void>;
}

const IP_MAX_PER_HOUR = 3, PENDING_MAX = 100, TOKEN_DAYS = 30, KEEP_DAYS = 90;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const json = (status: number, body: unknown, h: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...h, 'content-type': 'application/json; charset=utf-8' } });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export async function sha256(s: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return Array.from(d, (b) => b.toString(16).padStart(2, '0')).join('');
}
function newToken(): string {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function readBody(req: Request, max: number): Promise<any> {
  const t = await req.text();
  if (t.length > max) return null;
  try { return t ? JSON.parse(t) : {}; } catch { return null; }
}
function wrap(fn: (req: Request, d: ReqDeps, h: Record<string, string>) => Promise<Response>) {
  return async (req: Request, d: ReqDeps): Promise<Response> => {
    const h = corsHeaders(d.env, req.headers.get('origin'));
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    if (req.method !== 'POST') return json(405, { error: 'Metoda není povolena.' }, h);
    try { return await fn(req, d, h); } catch { return json(500, { error: 'Interní chyba serveru.' }, h); }
  };
}

export async function sendMail(d: ReqDeps, to: string[], subject: string, html: string): Promise<boolean> {
  const key = d.env.RESEND_API_KEY;
  if (!key || !to.length) return false;
  const r = await d.fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: d.env.MAIL_FROM || 'MindBranch <noreply@mindbranch.cz>', to, subject, html }),
  });
  return r.ok;
}

function adminMail(appUrl: string, r: { email: string; name: string; note: string }, token: string): string {
  const link = `${appUrl.replace(/\/+$/, '')}/schvalit.html#t=${token}`;
  return `<!DOCTYPE html><html lang="cs"><body style="margin:0;padding:24px 12px;background:#f6f7f9;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1b1f24">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border:1px solid #dfe3e8;border-radius:14px">
<tr><td style="padding:28px"><h1 style="margin:0 0 12px;font-size:21px">Nová žádost o pozvánku</h1>
<p style="margin:0 0 6px;font-size:16px"><b>${esc(r.name || '(bez jména)')}</b> &lt;${esc(r.email)}&gt;</p>
${r.note ? `<p style="margin:0 0 16px;font-size:15px;color:#3d4550;white-space:pre-wrap">${esc(r.note)}</p>` : ''}
<p style="margin:18px 0 8px"><a href="${link}" style="display:inline-block;background:#2f6fd0;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:9px">Otevřít a schválit</a></p>
<p style="margin:12px 0 0;font-size:13px;color:#5f6874">Na stránce zvolíš Schválit (odejde pozvánka) nebo Zamítnout. Odkaz platí ${TOKEN_DAYS} dní. Žádost najdeš i v aplikaci v Uživatelé a pozvánky.</p></td></tr>
</table></td></tr></table></body></html>`;
}

function existingMail(appUrl: string, email: string): string {
  const base = appUrl.replace(/\/+$/, '');
  return `<!DOCTYPE html><html lang="cs"><body style="margin:0;padding:24px 12px;background:#f6f7f9;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1b1f24">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border:1px solid #dfe3e8;border-radius:14px">
<tr><td style="padding:28px 28px 8px"><img src="${base}/icon-192.png" width="44" height="44" alt="MindBranch" style="display:block;border-radius:10px"></td></tr>
<tr><td style="padding:8px 28px 0"><h1 style="margin:0 0 12px;font-size:22px;line-height:1.3">Účet v MindBranch už máš</h1>
<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:#3d4550">Někdo (nejspíš ty) požádal o pozvánku pro adresu ${esc(email)}. K této adrese už účet existuje, takže novou pozvánku nepotřebuješ – stačí se přihlásit.</p>
<p style="margin:0 0 20px"><a href="${base}/?prihlaseni" style="display:inline-block;background:#2f6fd0;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:9px">Přihlásit se</a></p>
<p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#5f6874"><b>Zapomenuté heslo?</b> Na přihlašovací stránce klikni na <b>Zapomenuté heslo</b> a pošleme ti odkaz pro nastavení nového. Pokud se přihlašuješ přes Google, použij tlačítko <b>Pokračovat přes Google</b> se stejným e-mailem.</p></td></tr>
<tr><td style="padding:16px 28px 24px;border-top:1px solid #dfe3e8;font-size:13px;color:#5f6874;line-height:1.5">MindBranch · <a href="${base}/o-aplikaci.html" style="color:#2f6fd0">mindbranch.cz</a><br>Pokud jsi o nic nežádal(a), e-mail ignoruj – nic se nezměnilo.</td></tr>
</table></td></tr></table></body></html>`;
}

// ---------- veřejné: žádost o pozvánku ----------
export const handleRequestInvite = wrap(async (req, d, h) => {
  const b = await readBody(req, 4000);
  if (!b) return json(400, { error: 'Neplatná data.' }, h);
  if (b.website || b.mb_trap) return json(200, { ok: true }, h); // honeypot – roboti dostanou „ok“
  const email = String(b.email || '').trim().toLowerCase();
  const name = String(b.name || '').trim().slice(0, 100);
  const note = String(b.note || '').trim().slice(0, 1000);
  if (!EMAIL_RE.test(email) || email.length > 200) return json(400, { error: 'Zadej platný e-mail.' }, h);
  if (!name) return json(400, { error: 'Vyplň jméno.' }, h);
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  const ipHash = await sha256('mindbranch-ip:' + ip);
  if (await d.countRecentByIp(ipHash, new Date(Date.now() - 3600e3).toISOString()) >= IP_MAX_PER_HOUR)
    return json(429, { error: 'Příliš mnoho žádostí. Zkus to prosím později.' }, h);
  await d.cleanup(new Date(Date.now() - KEEP_DAYS * 864e5).toISOString());
  // Stejná odpověď, i když účet nebo žádost už existuje – nic se tím neprozradí.
  // Majiteli existujícího účtu přijde na jeho adresu připomínka (nejvýš jednou za 24 h).
  if (await d.userExists(email)) {
    if (!(await d.noticeSentSince(email, new Date(Date.now() - 864e5).toISOString()))) {
      await d.logNotice(email, ipHash);
      await sendMail(d, [email], 'Účet v MindBranch už máš', existingMail(d.env.APP_URL || '', email)).catch(() => false);
    }
    return json(200, { ok: true }, h);
  }
  if (await d.hasPending(email)) return json(200, { ok: true }, h);
  if (await d.countPending() >= PENDING_MAX) return json(503, { error: 'Momentálně nepřijímáme další žádosti. Zkus to prosím později.' }, h);
  const token = newToken();
  await d.insertRequest({ email, name, note, token_hash: await sha256(token), ip_hash: ipHash });
  const admins = await d.adminEmails();
  await sendMail(d, admins, `Žádost o pozvánku: ${name}`, adminMail(d.env.APP_URL || '', { email, name, note }, token)).catch(() => false);
  return json(200, { ok: true }, h);
});

// ---------- veřejné (s tokenem z e-mailu): náhled, schválení, zamítnutí ----------
export const handleDecideInvite = wrap(async (req, d, h) => {
  const b = await readBody(req, 2000);
  const token = String(b?.token || '');
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return json(400, { error: 'Neplatný odkaz.' }, h);
  const r = await d.findByTokenHash(await sha256(token));
  if (!r || Date.now() - Date.parse(r.created_at) > TOKEN_DAYS * 864e5) return json(404, { error: 'Odkaz neplatí nebo vypršel. Žádost najdeš v aplikaci v Uživatelé a pozvánky.' }, h);
  const pub = { email: r.email, name: r.name, note: r.note, status: r.status, created_at: r.created_at };
  if (b.action === 'peek') return json(200, pub, h);
  if (r.status !== 'pending') return json(409, { error: r.status === 'approved' ? 'Žádost už byla schválena.' : 'Žádost už byla zamítnuta.', ...pub }, h);
  return decide(d, h, r, b.action, null);
});

async function decide(d: ReqDeps, h: Record<string, string>, r: InviteRequest, action: unknown, by: string | null) {
  if (action === 'approve') {
    if (!(await d.userExists(r.email))) await d.inviteUser(r.email, d.env.APP_URL);
    await d.setStatus(r.id, 'approved', by);
    return json(200, { ok: true, status: 'approved', email: r.email }, h);
  }
  if (action === 'reject') {
    await d.setStatus(r.id, 'rejected', by);
    return json(200, { ok: true, status: 'rejected', email: r.email }, h);
  }
  return json(400, { error: 'Neznámá akce.' }, h);
}

// ---------- pro správce v aplikaci (přihlášený správce, ověřuje se JWT a role) ----------
export const handleAdminRequests = wrap(async (req, d, h) => {
  const m = (req.headers.get('authorization') || '').match(/^Bearer\s+(.+)$/i);
  const adminId = m ? await d.adminFromJwt(m[1]) : null;
  if (!adminId) return json(403, { error: 'Jen pro správce.' }, h);
  const b = await readBody(req, 2000);
  if (!b) return json(400, { error: 'Neplatná data.' }, h);
  return adminRequests(b, d, adminId, h);
});
async function adminRequests(b: any, d: ReqDeps, adminId: string, h: Record<string, string>): Promise<Response> {
  if (b.action === 'requests') return json(200, { requests: await d.listRequests() }, h);
  const id = String(b.id || '');
  if (!/^[0-9a-f-]{36}$/.test(id)) return json(400, { error: 'Neplatná žádost.' }, h);
  const r = await d.getRequest(id);
  if (!r) return json(404, { error: 'Žádost nenalezena.' }, h);
  if (r.status !== 'pending') return json(409, { error: 'Žádost už je vyřízená.' }, h);
  return decide(d, h, r, b.decision, adminId);
}
