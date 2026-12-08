// Veřejná serverová funkce: /public/request-invite (kdokoli), /public/decide-invite (tajný token z e-mailu),
// /public/admin-requests (přihlášený správce – ověřuje JWT a roli sama),
// /public/add-email (přihlášený uživatel – další e-mail účtu), /public/verify-email (token z ověřovacího e-mailu).
// Ochrana: honeypot, limit 3 žádosti/hod z jedné IP, nejvýš 100 čekajících.
import { handleRequestInvite, handleDecideInvite, handleAdminRequests } from '../_shared/requests.ts';
import { handleAddEmail, handleVerifyEmail } from '../_shared/emails.ts';
import { reqDeps, emailDeps, refreshConfig } from '../_shared/reqdeps.ts';

const routes: Record<string, (req: Request, d: typeof reqDeps) => Promise<Response>> = {
  'request-invite': handleRequestInvite, 'decide-invite': handleDecideInvite, 'admin-requests': handleAdminRequests,
};
Deno.serve(async (req) => {
  await refreshConfig();
  const name = new URL(req.url).pathname.split('/').filter(Boolean).pop() || '';
  const h = routes[name];
  if (name === 'add-email') return handleAddEmail(req, emailDeps);
  if (name === 'verify-email') return handleVerifyEmail(req, emailDeps);
  if (!h) return new Response(JSON.stringify({ error: 'Neznámá funkce.' }), { status: 404, headers: { 'content-type': 'application/json' } });
  return h(req, reqDeps);
});
