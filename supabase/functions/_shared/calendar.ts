// Odběr kalendáře: GET /calendar/feed/<token>.ics (kalendářová aplikace, bez přihlášení),
// POST /calendar/token (přihlášený uživatel: vytvoří nebo vymění odkaz), DELETE /calendar/token (zruší odkaz),
// GET /calendar/token (přihlášený uživatel: má odkaz?). Token se ukáže jen jednou, v DB je jen jeho SHA-256 otisk.
// Bez závislosti na Deno/Supabase (kvůli testům).
import { corsHeaders } from './cors.ts';
import { buildIcs, type CalItem } from './ical.ts';

export interface CalDeps {
  env: Record<string, string | undefined>;
  now(): Date;
  userFromJwt(jwt: string): Promise<string | null>;           // id aktivního uživatele (2FA dokončené), jinak null
  userByTokenHash(hash: string): Promise<string | null>;       // id aktivního (nezablokovaného) uživatele, jinak null
  saveToken(uid: string, hash: string): Promise<void>;          // vloží nebo přepíše (starý odkaz tím přestane platit)
  deleteToken(uid: string): Promise<void>;
  hasToken(uid: string): Promise<{ created_at: string; last_used_at: string | null } | null>;
  touch(uid: string): Promise<void>;                            // last_used_at, nejvýš 1× za hodinu
  items(uid: string): Promise<CalItem[]>;
}

const json = (status: number, body: unknown, h: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...h, 'content-type': 'application/json; charset=utf-8' } });

export async function sha256(s: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return Array.from(d, (b) => b.toString(16).padStart(2, '0')).join('');
}
export function newToken(): string {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export function feedUrl(base: string, token: string): string {
  return `${base.replace(/\/+$/, '')}/feed/${token}.ics`;
}

// Kalendářová aplikace: na neplatný token vždy stejná odpověď 404, aby nešlo zkoušet, co existuje.
export async function handleFeed(req: Request, d: CalDeps, token: string): Promise<Response> {
  const h = { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' };
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Metoda není povolena.', { status: 405, headers: h });
  const notFound = () => new Response('Kalendář neexistuje.', { status: 404, headers: { ...h, 'content-type': 'text/plain; charset=utf-8' } });
  if (!TOKEN_RE.test(token)) return notFound();
  try {
    const uid = await d.userByTokenHash(await sha256(token));
    if (!uid) return notFound();
    const ics = buildIcs(await d.items(uid), { appUrl: d.env.APP_URL || 'https://mindbranch.cz', now: d.now() });
    d.touch(uid).catch(() => {});
    return new Response(req.method === 'HEAD' ? null : ics, { status: 200, headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': 'inline; filename="mindbranch.ics"',
      'Cache-Control': 'private, max-age=900',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    } });
  } catch {
    return new Response('Interní chyba serveru.', { status: 500, headers: h });
  }
}

// Aplikace: správa odkazu přihlášeným uživatelem.
export async function handleToken(req: Request, d: CalDeps, base: string): Promise<Response> {
  const h = { ...corsHeaders(d.env, req.headers.get('origin')), 'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS' };
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  try {
    const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const uid = jwt ? await d.userFromJwt(jwt) : null;
    if (!uid) return json(401, { error: 'Přihlas se prosím znovu.' }, h);
    if (req.method === 'GET') { const t = await d.hasToken(uid); return json(200, { active: !!t, created_at: t?.created_at ?? null, last_used_at: t?.last_used_at ?? null }, h); }
    if (req.method === 'DELETE') { await d.deleteToken(uid); return json(200, { active: false }, h); }
    if (req.method !== 'POST') return json(405, { error: 'Metoda není povolena.' }, h);
    const token = newToken();
    await d.saveToken(uid, await sha256(token));
    const url = feedUrl(base, token);
    return json(200, { active: true, url, webcal: url.replace(/^https:/, 'webcal:') }, h);
  } catch {
    return json(500, { error: 'Interní chyba serveru.' }, h);
  }
}
