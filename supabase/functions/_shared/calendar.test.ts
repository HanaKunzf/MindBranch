// Testy odběru kalendáře: deno test supabase/functions/_shared/calendar.test.ts
import * as A from 'node:assert/strict';
import { buildIcs, escText, fold, type CalItem } from './ical.ts';
import { handleFeed, handleToken, sha256, type CalDeps } from './calendar.ts';

const now = new Date(Date.UTC(2026, 11, 20, 21, 0, 0));
const base: CalItem = { map_id: '51b19871-1245-4fe1-8d26-9f1df96aba84', map_title: 'Připomínky, nápady', node_id: 'abc', text: 'Úkol', due: '2026-12-25', time: null, dur: null, progress: 0 };
const ics = (items: CalItem[]) => buildIcs(items, { appUrl: 'https://mindbranch.cz', now });
const unfold = (s: string) => s.replace(/\r\n /g, '');

Deno.test('celodenní termín: DATE a konec další den', () => {
  const s = unfold(ics([base]));
  A.match(s, /DTSTART;VALUE=DATE:20261225\r\n/);
  A.match(s, /DTEND;VALUE=DATE:20261226\r\n/);
  A.match(s, /UID:51b19871-1245-4fe1-8d26-9f1df96aba84-abc@mindbranch\.cz/);
  A.match(s, /URL:https:\/\/mindbranch\.cz\/\?mapa=51b19871-1245-4fe1-8d26-9f1df96aba84/);
  A.match(s, /CATEGORIES:Připomínky\\, nápady/);
});

Deno.test('termín s časem a délkou, i přes půlnoc a konec měsíce', () => {
  const s = unfold(ics([{ ...base, due: '2026-12-31', time: '23:30', dur: 90 }]));
  A.match(s, /DTSTART;TZID=Europe\/Prague:20261231T233000/);
  A.match(s, /DTEND;TZID=Europe\/Prague:20270101T010000/);
  A.match(s, /BEGIN:VTIMEZONE/);
});

Deno.test('bez délky je událost hodinová', () => {
  A.match(unfold(ics([{ ...base, time: '10:00' }])), /DTEND;TZID=Europe\/Prague:20261225T110000/);
});

Deno.test('escapování a skládání dlouhých řádků po bajtech', () => {
  A.equal(escText('a,b;c\\d\ne'), 'a\\,b\\;c\\\\d\\ne');
  const long = 'SUMMARY:' + 'ěščřžýáíé'.repeat(20);
  const lines = fold(long).split('\r\n');
  A.ok(lines.length > 1);
  for (const l of lines) A.ok(new TextEncoder().encode(l).length <= 75);
  A.equal(lines.map((l, i) => (i ? l.slice(1) : l)).join(''), long);
});

Deno.test('název události: úkol a za ním název mapy', () => {
  A.match(unfold(ics([base])), /SUMMARY:Úkol · Připomínky\\, nápady\r\n/);
  A.match(unfold(ics([{ ...base, text: '  ', map_title: '' }])), /SUMMARY:Bez názvu · Bez názvu\r\n/);
});

Deno.test('text události: celý popis karty, pak mapa, postup a odkaz', () => {
  const s = unfold(ics([{ ...base, desc: 'Kroky:\n1. Ověřit; pak opravit, hotovo.', progress: 50 }]));
  A.match(s, /DESCRIPTION:Kroky:\\n1\. Ověřit\\; pak opravit\\, hotovo\.\\n\\n—\\nMapa: Připomínky\\, nápady\\nHotovo: 50 %\\nhttps:\/\/mindbranch\.cz\/\?mapa=/);
  A.match(unfold(ics([base])), /DESCRIPTION:Mapa: Připomínky\\, nápady\\nhttps/);
});

Deno.test('každý řádek končí CRLF a kalendář je uzavřený', () => {
  const s = ics([base]);
  A.ok(s.startsWith('BEGIN:VCALENDAR\r\n') && s.endsWith('END:VCALENDAR\r\n'));
  A.ok(!/[^\r]\n/.test(s));
});

function deps(over: Partial<CalDeps> = {}): CalDeps & { saved: string[] } {
  const saved: string[] = [];
  return {
    saved, env: { APP_ORIGIN: 'https://mindbranch.cz', APP_URL: 'https://mindbranch.cz' }, now: () => now,
    userFromJwt: async (j) => (j === 'ok' ? 'u1' : null),
    userByTokenHash: async (h) => (saved.includes(h) ? 'u1' : null),
    saveToken: async (_u, h) => { saved.length = 0; saved.push(h); },
    deleteToken: async () => { saved.length = 0; },
    hasToken: async () => (saved.length ? { created_at: now.toISOString(), last_used_at: null } : null),
    touch: async () => {},
    items: async () => [base],
    ...over,
  };
}

Deno.test('odkaz: vytvoření, stažení kalendáře, výměna zneplatní starý', async () => {
  const d = deps();
  A.equal((await handleToken(new Request('https://x/calendar/token', { method: 'POST' }), d, 'https://x/calendar')).status, 401);
  const r1 = await (await handleToken(new Request('https://x/calendar/token', { method: 'POST', headers: { authorization: 'Bearer ok' } }), d, 'https://x/calendar')).json();
  A.match(r1.url, /^https:\/\/x\/calendar\/feed\/[A-Za-z0-9_-]{43}\.ics$/);
  A.match(r1.webcal, /^webcal:\/\//);
  const t1 = r1.url.split('/').pop().replace('.ics', '');
  const f1 = await handleFeed(new Request(r1.url), d, t1);
  A.equal(f1.status, 200);
  A.match(f1.headers.get('content-type')!, /^text\/calendar/);
  A.match((await f1.text()).replace(/\r\n /g, ''), /SUMMARY:Úkol · Připomínky\\, nápady/);
  await handleToken(new Request('https://x/calendar/token', { method: 'POST', headers: { authorization: 'Bearer ok' } }), d, 'https://x/calendar');
  A.equal((await handleFeed(new Request(r1.url), d, t1)).status, 404);
  A.equal(d.saved[0] === (await sha256(t1)), false);
});

Deno.test('neplatný nebo zrušený token: vždy 404', async () => {
  const d = deps();
  A.equal((await handleFeed(new Request('https://x'), d, 'kratky')).status, 404);
  A.equal((await handleFeed(new Request('https://x'), d, 'A'.repeat(43))).status, 404);
  A.equal((await handleFeed(new Request('https://x', { method: 'POST' }), d, 'A'.repeat(43))).status, 405);
});
