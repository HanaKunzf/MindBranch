// Serverová funkce /inbound: webhook Resend `email.received` → čekající karta v mapě s danou adresou.
// Volá ji jen Resend (bez přihlášení uživatele), proto verify_jwt = false a místo JWT se ověřuje podpis webhooku.
// Tajné proměnné: RESEND_WEBHOOK_SECRET (whsec_…), RESEND_API_KEY (čtení přijatých e-mailů), volitelně INBOUND_DOMAIN.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { handleInbound } from '../_shared/inbound.ts';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });

Deno.serve((req) => handleInbound(req, {
  env: {
    RESEND_WEBHOOK_SECRET: Deno.env.get('RESEND_WEBHOOK_SECRET'),
    RESEND_API_KEY: Deno.env.get('RESEND_API_KEY'),
    INBOUND_DOMAIN: Deno.env.get('INBOUND_DOMAIN'),
  },
  fetch: (...a) => fetch(...a),
  async accept(token, from, subject, body, messageId) {
    const { data, error } = await admin.rpc('inbox_accept', { p_token: token, p_from: from, p_subject: subject, p_body: body, p_message_id: messageId });
    if (error) throw error;
    return String(data);
  },
  // Do logu jen výsledek – žádný obsah e-mailu ani adresy.
  async log(row) { console.log(JSON.stringify({ inbound: row.status })); },
}));
