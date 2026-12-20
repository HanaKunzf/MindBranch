// Odběr kalendáře (iCal) s termíny z map.
// /calendar/feed/<token>.ics – kalendářová aplikace (bez přihlášení, tajný token v adrese)
// /calendar/token – přihlášený uživatel: GET stav, POST nový odkaz (starý přestane platit), DELETE zrušení
// Nasazení s verify_jwt = false: kalendářové aplikace neposílají JWT, /token si ho ověřuje sám.
import { handleFeed, handleToken } from '../_shared/calendar.ts';
import { calDeps, calBase, refreshConfig } from '../_shared/caldeps.ts';

Deno.serve(async (req) => {
  await refreshConfig();
  const parts = new URL(req.url).pathname.split('/').filter(Boolean);
  const i = parts.indexOf('calendar'), route = parts.slice(i + 1);
  if (route[0] === 'feed' && route.length === 2) return handleFeed(req, calDeps, route[1].replace(/\.ics$/, ''));
  if (route[0] === 'token' && route.length === 1) return handleToken(req, calDeps, calBase);
  return new Response(JSON.stringify({ error: 'Neznámá funkce.' }), { status: 404, headers: { 'content-type': 'application/json' } });
});
