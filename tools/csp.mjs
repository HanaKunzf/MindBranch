// Vygeneruje bezpečnostní hlavičky (CSP s hashem vloženého skriptu) pro hosting.
// Spusť po každé změně web/index.html:  node tools/csp.mjs https://TVUJ-PROJEKT.supabase.co
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const supa = (process.argv[2] || 'https://*.supabase.co').replace(/\/+$/, '');
const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
const csp = [
  "default-src 'self'",
  `script-src 'self' ${hashes.join(' ')} https://cdn.jsdelivr.net https://cdnjs.cloudflare.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com",
  `img-src 'self' data: blob: ${supa}`,
  `media-src 'self' blob: ${supa}`,
  `connect-src 'self' ${supa} ${supa.replace('https://', 'wss://')}`,
  "frame-ancestors 'none'", "base-uri 'none'", "form-action 'self'", "object-src 'none'",
].join('; ');
const H = {
  'Content-Security-Policy': csp,
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Cross-Origin-Opener-Policy': 'same-origin',
};
writeFileSync(new URL('../web/_headers', import.meta.url), '/*\n' + Object.entries(H).map(([k, v]) => `  ${k}: ${v}`).join('\n') + '\n');
writeFileSync(new URL('../web/.htaccess', import.meta.url), '# Bezpečnostní hlavičky pro Apache (např. webhosting s WordPressem)\n<IfModule mod_headers.c>\n' + Object.entries(H).map(([k, v]) => `  Header always set ${k} "${v}"`).join('\n') + '\n</IfModule>\nOptions -Indexes\n');
console.log('Hotovo: web/_headers (Netlify, Cloudflare Pages) a web/.htaccess (Apache).\nCSP:', csp);
