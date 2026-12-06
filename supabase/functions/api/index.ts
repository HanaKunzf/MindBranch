// Jedna serverová funkce s cestami /api/save-ai-key, /api/ai-complete, /api/transcribe, /api/admin-users, /api/help-chat.
import { handleSaveKey, handleAiComplete, handleTranscribe, handleAdmin, handleHelpChat } from '../_shared/handlers.ts';
import { deps, refreshConfig } from '../_shared/deps.ts';

const routes: Record<string, (req: Request, d: typeof deps) => Promise<Response>> = {
  'save-ai-key': handleSaveKey, 'ai-complete': handleAiComplete, 'transcribe': handleTranscribe, 'admin-users': handleAdmin, 'help-chat': handleHelpChat,
};
Deno.serve(async (req) => {
  await refreshConfig();
  const name = new URL(req.url).pathname.split('/').filter(Boolean).pop() || '';
  const h = routes[name];
  if (!h) return new Response(JSON.stringify({ error: 'Neznámá funkce.' }), { status: 404, headers: { 'content-type': 'application/json' } });
  return h(req, deps);
});
