// Další ověřené e-maily účtu (Můj účet → Další e-maily). Slouží jako povolení odesílatelé pro E-mail do mapy,
// k přihlášení se nepoužívají. Ověření odkazem s jednorázovým tokenem (v DB jen SHA-256 otisk, platnost 24 h).
// Bez závislosti na Deno/Supabase (kvůli testům).
import { corsHeaders } from './cors.ts';

export interface EmailDeps {
  env: Record<string, string | undefined>;
  fetch: (input: string, init?: RequestInit) => Promise<Response>;
  userFromJwt(jwt: string): Promise<{ id: string; email: string } | null>; // aktivní uživatel (2FA dokončené), jinak null
  countEmails(uid: string): Promise<number>;
  emailTaken(email: string, uid: string): Promise<boolean>; // hlavní e-mail jiného účtu nebo ověřená adresa jiného účtu
  own(uid: string, email: string): Promise<{ verified: boolean; sent_at: string | null } | null>;
  savePending(row: { user_id: string; email: string; token_hash: string; token_expires: string }): Promise<void>;
  verifyByHash(hash: string): Promise<'ok' | 'expired' | 'invalid' | 'taken'>;
}

export const MAX_EMAILS = 5, TOKEN_HOURS = 24, RESEND_SECONDS = 60;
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
  const t = await req.text(); if (t.length > max) return null;
  try { return t ? JSON.parse(t) : {}; } catch { return null; }
}
function wrap(fn: (req: Request, d: EmailDeps, h: Record<string, string>) => Promise<Response>) {
  return async (req: Request, d: EmailDeps): Promise<Response> => {
    const h = corsHeaders(d.env, req.headers.get('origin'));
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    if (req.method !== 'POST') return json(405, { error: 'Metoda není povolena.' }, h);
    try { return await fn(req, d, h); } catch { return json(500, { error: 'Interní chyba serveru.' }, h); }
  };
}

export function verifyMail(appUrl: string, email: string, token: string): string {
  const link = `${appUrl.replace(/\/+$/, '')}/?overit-email=${encodeURIComponent(token)}`;
  return `<!DOCTYPE html><html lang="cs"><body style="margin:0;padding:24px 12px;background:#f6f7f9;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1b1f24">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border:1px solid #dfe3e8;border-radius:14px">
<tr><td style="padding:28px"><h1 style="margin:0 0 12px;font-size:21px">Potvrď e-mail pro MindBranch</h1>
<p style="margin:0 0 14px;font-size:15px">Adresu <b>${esc(email)}</b> si někdo přidal k účtu v MindBranch jako další e-mail. Po potvrzení z ní půjde posílat e-maily do map.</p>
<p style="margin:18px 0 8px"><a href="${link}" style="display:inline-block;background:#2f6fd0;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:9px">Potvrdit e-mail</a></p>
<p style="margin:12px 0 0;font-size:13px;color:#5f6874">Odkaz platí ${TOKEN_HOURS} hodin. Pokud jsi to nebyla/nebyl ty, e-mail ignoruj – bez potvrzení se adresa nepoužije.</p></td></tr>
</table></td></tr></table></body></html>`;
}

/** POST /public/add-email { email } – přihlášený uživatel přidá adresu, odejde ověřovací odkaz. */
export const handleAddEmail = wrap(async (req, d, h) => {
  const m = (req.headers.get('authorization') || '').match(/^Bearer\s+(.+)$/i);
  const u = m ? await d.userFromJwt(m[1]) : null;
  if (!u) return json(401, { error: 'Přihlášení vypršelo, přihlas se znovu.' }, h);
  const b = await readBody(req, 2000); if (!b) return json(400, { error: 'Neplatná data.' }, h);
  const email = String(b.email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 200) return json(400, { error: 'Neplatný e-mail.' }, h);
  if (email === (u.email || '').toLowerCase()) return json(400, { error: 'Tohle je hlavní e-mail tvého účtu.' }, h);
  if (await d.emailTaken(email, u.id)) return json(409, { error: 'Tuhle adresu už používá jiný účet.' }, h);
  const own = await d.own(u.id, email);
  if (own?.verified) return json(200, { ok: true, already: true }, h);
  if (!own && await d.countEmails(u.id) >= MAX_EMAILS) return json(400, { error: `K účtu jde přidat nejvýš ${MAX_EMAILS} dalších e-mailů.` }, h);
  const last = own?.sent_at;
  if (last && Date.now() - Date.parse(last) < RESEND_SECONDS * 1000) return json(429, { error: 'Ověřovací e-mail už odešel. Další jde poslat za minutu.' }, h);
  const token = newToken();
  await d.savePending({ user_id: u.id, email, token_hash: await sha256(token), token_expires: new Date(Date.now() + TOKEN_HOURS * 3600e3).toISOString() });
  const key = d.env.RESEND_API_KEY;
  if (!key) return json(503, { error: 'Odesílání e-mailů není nastavené.' }, h);
  const r = await d.fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: d.env.MAIL_FROM || 'MindBranch <noreply@mindbranch.cz>', to: [email], subject: 'Potvrď e-mail pro MindBranch', html: verifyMail(d.env.APP_URL || 'https://mindbranch.cz', email, token) }),
  });
  if (!r.ok) return json(502, { error: 'Ověřovací e-mail se nepodařilo odeslat. Zkus to později.' }, h);
  return json(200, { ok: true }, h);
});

/** POST /public/verify-email { token } – potvrzení odkazem (nemusí být přihlášený, třeba na jiném zařízení). */
export const handleVerifyEmail = wrap(async (req, d, h) => {
  const b = await readBody(req, 1000); if (!b) return json(400, { error: 'Neplatná data.' }, h);
  const token = String(b.token || '');
  if (!/^[A-Za-z0-9_-]{30,60}$/.test(token)) return json(200, { status: 'invalid' }, h);
  return json(200, { status: await d.verifyByHash(await sha256(token)) }, h);
});
