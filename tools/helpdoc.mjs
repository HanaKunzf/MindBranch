// Vygeneruje supabase/functions/_shared/helpdoc.ts z uživatelské příručky (docs/01) pro asistenta nápovědy.
// Spusť po každé změně příručky: node tools/helpdoc.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const md = readFileSync(new URL('../docs/01-uzivatelska-prirucka.md', import.meta.url), 'utf8')
  .replace(/<!--[\s\S]*?-->/g, '').replace(/\n{3,}/g, '\n\n').trim();
writeFileSync(new URL('../supabase/functions/_shared/helpdoc.ts', import.meta.url),
  '// GENEROVÁNO: node tools/helpdoc.mjs z docs/01-uzivatelska-prirucka.md – needituj ručně.\nexport const HELP_DOC = ' + JSON.stringify(md) + ';\n');
console.log('helpdoc.ts:', md.length, 'znaků');
