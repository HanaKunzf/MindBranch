// Sestavení kalendáře ve formátu iCalendar (RFC 5545) z témat s termínem.
// Bez závislosti na Deno/Supabase (kvůli testům).

export interface CalItem {
  map_id: string;
  map_title: string;
  node_id: string;
  text: string;
  desc?: string | null; // popis karty
  due: string;          // "2026-12-25"
  time: string | null;  // "10:00" nebo null = celodenní
  dur: number | null;   // délka v minutách, null = 60
  progress: number;     // 0–99
}

const TZ = 'Europe/Prague';
// Pravidla pro střední Evropu (stejná od roku 1996).
const VTIMEZONE = [
  'BEGIN:VTIMEZONE', `TZID:${TZ}`,
  'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
  'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
  'END:VTIMEZONE',
];

// Text: zpětné lomítko, středník a čárka se escapují, konce řádků jako \n, řídicí znaky pryč.
export function escText(s: string): string {
  return String(s ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')
    .replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

// Řádek nejvýš 75 bajtů (UTF-8), pokračování začíná mezerou. Vícebajtové znaky se nedělí.
export function fold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = '', size = 0, limit = 75;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > limit) { out.push(cur); cur = ''; size = 0; limit = 74; }
    cur += ch; size += n;
  }
  out.push(cur);
  return out.join('\r\n ');
}

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
const stamp = (d: Date) => `${ymd(d)}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
// Místní (pražský) čas jako „naivní“ UTC datum: jen pro sčítání minut, bez posunu zón.
function local(due: string, time: string): Date {
  const [y, m, d] = due.split('-').map(Number), [hh, mm] = time.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh, mm));
}
const localStamp = (d: Date) => `${ymd(d)}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00`;

export function mapUrl(appUrl: string, mapId: string): string {
  return `${appUrl.replace(/\/+$/, '')}/?mapa=${encodeURIComponent(mapId)}`;
}

export function buildIcs(items: CalItem[], opts: { appUrl: string; now: Date; name?: string }): string {
  const L: string[] = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MindBranch//Terminy//CS', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${escText(opts.name ?? 'MindBranch – termíny')}`, `X-WR-TIMEZONE:${TZ}`,
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H',
    ...VTIMEZONE,
  ];
  const dtstamp = stamp(opts.now);
  for (const it of items) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(it.due)) continue;
    // Název události: „Téma · Mapa“ (při zkráceném zobrazení zůstane vidět úkol). Text: celý popis karty, pod ním mapa, postup a odkaz.
    const map = (it.map_title || '').trim() || 'Bez názvu';
    const title = `${(it.text || '').trim() || 'Bez názvu'} · ${map}`;
    const url = mapUrl(opts.appUrl, it.map_id);
    const card = (it.desc || '').trim();
    const meta = [`Mapa: ${map}`, it.progress > 0 ? `Hotovo: ${it.progress} %` : '', url].filter(Boolean).join('\n');
    const desc = card ? `${card}\n\n—\n${meta}` : meta;
    L.push('BEGIN:VEVENT', `UID:${it.map_id}-${it.node_id}@mindbranch.cz`, `DTSTAMP:${dtstamp}`);
    if (it.time && /^\d{2}:\d{2}$/.test(it.time)) {
      const start = local(it.due, it.time), mins = it.dur && it.dur > 0 && it.dur <= 7 * 24 * 60 ? it.dur : 60;
      L.push(`DTSTART;TZID=${TZ}:${localStamp(start)}`, `DTEND;TZID=${TZ}:${localStamp(new Date(start.getTime() + mins * 60000))}`);
    } else {
      const [y, m, d] = it.due.split('-').map(Number), day = new Date(Date.UTC(y, m - 1, d));
      L.push(`DTSTART;VALUE=DATE:${ymd(day)}`, `DTEND;VALUE=DATE:${ymd(new Date(day.getTime() + 86400000))}`, 'TRANSP:TRANSPARENT');
    }
    L.push(`SUMMARY:${escText(title)}`, `DESCRIPTION:${escText(desc)}`, `URL:${url}`, `CATEGORIES:${escText(it.map_title || 'MindBranch')}`, 'END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}
