// E-mail do mapy (Resend Inbound): ověření webhooku, nalezení adresy mapy a převod e-mailu na kartu.
// Logika bez závislosti na Deno/Supabase (kvůli testům).

export interface InboundDeps {
  env: Record<string, string | undefined>;
  fetch: typeof fetch;
  now?: () => number;
  accept(token: string, from: string, subject: string, body: string, messageId: string | null): Promise<string>;
  log?(row: Record<string, unknown>): Promise<void>;
}

const enc = new TextEncoder();
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));

/** Ověření podpisu Svix (Resend webhooky): HMAC-SHA256 přes `id.timestamp.body`, tajemství `whsec_…`, okno 5 minut. */
export async function verifySvix(secret: string, id: string | null, ts: string | null, sig: string | null, body: string, nowMs = Date.now()): Promise<boolean> {
  if (!secret || !id || !ts || !sig) return false;
  const t = Number(ts);
  if (!Number.isFinite(t) || Math.abs(nowMs / 1000 - t) > 300) return false;
  let key: Uint8Array;
  try { key = Uint8Array.from(atob(secret.replace(/^whsec_/, '')), (c) => c.charCodeAt(0)); } catch { return false; }
  const k = await crypto.subtle.importKey('raw', key as BufferSource, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = b64(new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(`${id}.${ts}.${body}`))));
  // Hlavička může obsahovat víc podpisů oddělených mezerou („v1,xxx v1,yyy“) – stačí shoda jednoho.
  return sig.split(' ').some((p) => { const [v, s] = p.split(','); return v === 'v1' && s && timingSafeEq(s, mac); });
}
function timingSafeEq(a: string, b: string) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }

/** E-mailová adresa z „Jméno <adresa>“ nebo holé adresy, malými písmeny. */
export function emailOf(s: unknown): string {
  const t = String(s ?? '').trim(); const m = t.match(/<([^<>\s]+@[^<>\s]+)>/) || t.match(/([^\s<>"]+@[^\s<>"]+)/);
  return m ? m[1].toLowerCase() : '';
}

/** Část adresy z textu: bez diakritiky, malá písmena, a–z, 0–9 a pomlčky, zkrácená. */
export const slugPart = (t: unknown, max: number) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, max).replace(/-+$/, '');

/**
 * Adresa mapy: <mapa>.<účet>.<token>@doména, např. doma.hana.7k3x9q2m4p8w1z5t6r2y8u4i@in.mindbranch.cz.
 * Název mapy a účtu jsou jen pro čitelnost – o doručení rozhoduje tajný token na konci, takže adresa funguje i po přejmenování.
 */
export function inboxAddress(mapTitle: unknown, userName: unknown, token: string, domain: string): string {
  const parts = [slugPart(mapTitle, 18), slugPart(userName, 18)].filter(Boolean);
  return [...parts, token].join('.') + '@' + domain;
}

/** Token mapy z adresátů (to, cc, received_for) na doméně pro příjem; až dvě čitelné části před tokenem se ignorují. */
export function findToken(addrs: unknown[], domain: string): string | null {
  const d = domain.toLowerCase().replace(/\./g, '\\.');
  const re = new RegExp(`^(?:[a-z0-9-]{1,30}\\.){0,2}([a-z0-9]{16,32})@${d}$`);
  for (const a of addrs) { const m = emailOf(a).match(re); if (m) return m[1]; }
  return null;
}

/** HTML → čitelný text (odstavce, odkazy jako „text (url)“ zachované jako adresa, bez skriptů a stylů). */
export function htmlToText(html: string): string {
  let s = String(html || '');
  s = s.replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, '');
  s = s.replace(/<a\s[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href, txt) => {
    const t = txt.replace(/<[^>]+>/g, '').trim(); return /^https?:/i.test(href) && !t.includes(href) ? `${t} ${href}`.trim() : t;
  });
  s = s.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|tr|h[1-6]|blockquote)>/gi, '\n').replace(/<li[^>]*>/gi, '• ');
  s = s.replace(/<[^>]+>/g, '');
  s = s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
  return s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Předmět bez předpon přeposlání/odpovědi (Fwd:, Fw:, PŘ:, Re:, Odp:). */
export function cleanSubject(s: unknown): string {
  let t = String(s ?? '').trim();
  for (let i = 0; i < 5; i++) { const n = t.replace(/^\s*(fwd?|fw|př|re|odp|aw|wg)\s*:\s*/i, ''); if (n === t) break; t = n; }
  return t.slice(0, 200) || '(bez předmětu)';
}

/** Tělo karty: text, nebo převedené HTML; zkrácené na 20 000 znaků. */
export function bodyOf(mail: { text?: string | null; html?: string | null }): string {
  const t = (mail.text && mail.text.trim()) ? mail.text : htmlToText(mail.html || '');
  const clean = t.replace(/\r\n/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim();
  return clean.length > 20000 ? clean.slice(0, 19980) + '\n[…zkráceno]' : clean;
}

const res = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/**
 * Webhook `email.received`. Odpovědi: 401 špatný podpis (Resend nezopakuje), 200 vyřízeno nebo zahozeno
 * (neznámá adresa, cizí odesílatel – opakování by nepomohlo), 503 dočasná chyba (Resend doručení zopakuje).
 */
export async function handleInbound(req: Request, d: InboundDeps): Promise<Response> {
  if (req.method !== 'POST') return res(405, { error: 'method' });
  const raw = await req.text();
  if (raw.length > 200000) return res(413, { error: 'too large' });
  const ok = await verifySvix(d.env.RESEND_WEBHOOK_SECRET || '', req.headers.get('svix-id'), req.headers.get('svix-timestamp'), req.headers.get('svix-signature'), raw, d.now ? d.now() : Date.now());
  if (!ok) return res(401, { error: 'signature' });
  let ev: any; try { ev = JSON.parse(raw); } catch { return res(400, { error: 'json' }); }
  if (ev?.type !== 'email.received') return res(200, { status: 'ignored' });
  const data = ev.data || {};
  const domain = d.env.INBOUND_DOMAIN || 'in.mindbranch.cz';
  const token = findToken([...(data.to || []), ...(data.cc || []), ...(data.received_for || [])], domain);
  if (!token) { await d.log?.({ status: 'no-token' }); return res(200, { status: 'no-token' }); }
  const from = emailOf(data.from);
  if (!d.env.RESEND_API_KEY) return res(503, { error: 'config' });
  // Webhook obsahuje jen metadata – tělo e-mailu se stáhne přes Receiving API.
  let mail: any;
  try {
    const r = await d.fetch(`https://api.resend.com/emails/receiving/${encodeURIComponent(String(data.email_id || ''))}`, { headers: { authorization: `Bearer ${d.env.RESEND_API_KEY}` } });
    if (!r.ok) return res(r.status === 404 ? 200 : 503, { status: 'fetch-' + r.status });
    mail = await r.json();
  } catch { return res(503, { error: 'fetch' }); }
  let status: string;
  try { status = await d.accept(token, from, cleanSubject(mail.subject ?? data.subject), bodyOf(mail), (mail.message_id || data.message_id || null)); }
  catch { return res(503, { error: 'db' }); }
  await d.log?.({ status });
  return res(200, { status });
}
