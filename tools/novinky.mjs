// Z CHANGELOG.md vytvoří web/novinky.js – popis verzí pro banner „Novinky“ a okno O aplikaci.
// Bere jen sekce „## vX.Y.Z – datum“ (ne „rozpracováno“, ne „Provoz“) a vynechá technické řádky pro vývojáře.
// Spouštět před každým vydáním do produkce: node tools/novinky.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const md = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
const TECH = /^(DB|Databáze|Server|Funkce|Serverové funkce|Testy|CI|Bez změn|Dokumentace|\*\*Dokumentace)/i;
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = s => esc(s)
  .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
  .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
  .replace(/\*([^*]+)\*/g, '<i>$1</i>')
  .replace(/`([^`]+)`/g, '<code>$1</code>');
const out = [];
let cur = null;
for (const line of md.split(/\r?\n/)) {
  const h = line.match(/^##\s+v(\d+\.\d+\.\d+)\s+[–-]\s+(.+)$/);
  if (h) { cur = /rozpracov/i.test(h[2]) ? null : { v: h[1], date: h[2].trim(), items: [] }; if (cur) out.push(cur); continue; }
  if (/^##\s/.test(line)) { cur = null; continue; }
  const it = line.match(/^-\s+(.*)$/);
  if (cur && it) {
    const plain = it[1].replace(/\*\*/g, '').trim();
    if (TECH.test(plain) || /`20\d{12}_/.test(it[1])) continue;
    const title = (it[1].match(/^\*\*([^*]+?):?\*\*/) || [])[1] || '';
    cur.items.push({ t: title.replace(/:$/, ''), h: inline(it[1]) });
  }
}
const rel = out.filter(r => r.items.length);
writeFileSync(new URL('../web/novinky.js', import.meta.url),
  `// Vygenerováno z CHANGELOG.md (node tools/novinky.mjs) – needitovat ručně.\nwindow.MB_RELEASES = ${JSON.stringify(rel, null, 1)};\n`);
console.log(`novinky.js: ${rel.length} verzí, poslední v${rel[0]?.v} (${rel[0]?.items.length} bodů)`);
