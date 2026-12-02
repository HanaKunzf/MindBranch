// Zkopíruj jako config.js a doplň údaje ze Supabase (Project Settings → API).
// Anon klíč je veřejný (bezpečnost zajišťují pravidla RLS v databázi). NIKDY sem nedávej service_role klíč.
window.MINDMAPA_CONFIG = {
  appName: 'MindBranch',          // název aplikace (titulek, přihlášení)
  supabaseUrl: 'https://TVUJ-PROJEKT.supabase.co',
  supabaseAnonKey: 'eyJ...anon...'
};
