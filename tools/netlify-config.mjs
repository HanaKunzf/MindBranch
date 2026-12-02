// Při nasazení na Netlify vytvoří web/config.js z proměnných prostředí
// (Site configuration → Environment variables): SUPABASE_URL, SUPABASE_ANON_KEY, volitelně APP_NAME.
import { writeFileSync } from 'node:fs';
const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
const key = (process.env.SUPABASE_ANON_KEY || '').trim();
const name = (process.env.APP_NAME || 'MindBranch').trim();
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) { console.error('Chybí nebo je neplatná proměnná SUPABASE_URL (https://xxx.supabase.co).'); process.exit(1); }
if (!/^[\w.-]{20,}$/.test(key)) { console.error('Chybí proměnná SUPABASE_ANON_KEY (anon nebo publishable klíč, začíná eyJ… nebo sb_publishable_…).'); process.exit(1); }
if (/^sb_secret_/.test(key) || /service_role/.test(Buffer.from(key.split('.')[1] || '', 'base64').toString())) { console.error('Do SUPABASE_ANON_KEY patří veřejný anon/publishable klíč, NIKDY service_role ani sb_secret!'); process.exit(1); }
writeFileSync(new URL('../web/config.js', import.meta.url), `window.MINDMAPA_CONFIG = ${JSON.stringify({ appName: name, supabaseUrl: url, supabaseAnonKey: key }, null, 2)};\n`);
console.log('web/config.js vytvořen pro', url);
