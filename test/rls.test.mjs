// Test pravidel přístupu (RLS) na skutečném Postgresu (PGlite) s napodobeným prostředím Supabase.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const STUB = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema storage;
grant usage on schema public, auth, storage to anon, authenticated, service_role;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
grant execute on function auth.jwt() to anon, authenticated, service_role;
create table auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid, status text);
grant execute on function auth.uid() to anon, authenticated, service_role;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
grant execute on function storage.foldername(text) to anon, authenticated, service_role;
grant all on storage.objects to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;
const A = '11111111-1111-1111-1111-111111111111', B = '22222222-2222-2222-2222-222222222222';
const db = new PGlite();
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); pass++; console.log('PASS', name); } catch (e) { fail++; console.log('FAIL', name, '->', e.message); } }
async function as(uid, fn) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid || ''}', false);`);
  await db.exec(uid ? 'set role authenticated' : 'set role anon');
  try { return await fn(); } finally { await db.exec('reset role'); }
}
const denied = async (p) => { let ok = false; try { await p; } catch (e) { ok = /permission denied|row-level security|violates/.test(e.message); if (!ok) throw e; } assert.ok(ok, 'mělo být zamítnuto'); };

await db.exec(STUB);
await db.exec(readFileSync(new URL('../supabase/migrations/20261202000000_init.sql', import.meta.url), 'utf8'));
await db.exec(`insert into auth.users values ('${A}','a@x.cz'),('${B}','b@x.cz');`);

await t('profily vznikly triggerem', async () => {
  const r = await db.query('select count(*)::int c from public.profiles'); assert.equal(r.rows[0].c, 2);
});
let mapA;
await t('A vytvoří mapu (owner doplněn automaticky)', async () => {
  const r = await as(A, () => db.query(`insert into public.maps (title, data) values ('Mapa A', '{"root":"r"}') returning id, owner_id`));
  mapA = r.rows[0].id; assert.equal(r.rows[0].owner_id, A);
});
await t('A vidí svou mapu', async () => { const r = await as(A, () => db.query('select * from public.maps')); assert.equal(r.rows.length, 1); });
await t('B nevidí mapu A', async () => { const r = await as(B, () => db.query('select * from public.maps')); assert.equal(r.rows.length, 0); });
await t('B nezmění mapu A', async () => {
  const r = await as(B, () => db.query(`update public.maps set title='hack' where id='${mapA}' returning id`)); assert.equal(r.rows.length, 0);
  const c = await db.query(`select title from public.maps where id='${mapA}'`); assert.equal(c.rows[0].title, 'Mapa A');
});
await t('B nesmaže mapu A', async () => {
  await as(B, () => db.query(`delete from public.maps where id='${mapA}'`));
  const c = await db.query(`select count(*)::int c from public.maps`); assert.equal(c.rows[0].c, 1);
});
await t('B nevloží mapu za A', async () => { await denied(as(B, () => db.query(`insert into public.maps (owner_id, title) values ('${A}', 'podvrh')`))); });
await t('B nepřevede svou mapu na A', async () => {
  const r = await as(B, () => db.query(`insert into public.maps (title) values ('Mapa B') returning id`));
  await denied(as(B, () => db.query(`update public.maps set owner_id='${A}' where id='${r.rows[0].id}'`)));
});
await t('anonym nevidí nic', async () => { await denied(as(null, () => db.query('select * from public.maps'))); });

// klíče: server (service_role) zapíše, klient nesmí číst
await db.exec(`insert into public.ai_keys (user_id, purpose, provider, model, cipher, iv, last4) values
  ('${A}','chat','anthropic','claude-sonnet-5-5','CIPHER-A','IV','abcd'), ('${B}','chat','openai','gpt-x','CIPHER-B','IV','wxyz');`);
await t('klient nečte tabulku klíčů ani vlastní', async () => { await denied(as(A, () => db.query('select cipher from public.ai_keys'))); });
await t('klient nezapíše do tabulky klíčů', async () => { await denied(as(A, () => db.query(`update public.ai_keys set provider='openai'`))); });
await t('get_my_ai_settings vrací jen vlastní metadata bez klíče', async () => {
  const r = await as(A, () => db.query('select * from public.get_my_ai_settings()'));
  assert.equal(r.rows.length, 1); assert.equal(r.rows[0].last4, 'abcd'); assert.ok(!('cipher' in r.rows[0]));
});
await t('anonym nevolá get_my_ai_settings', async () => { await denied(as(null, () => db.query('select * from public.get_my_ai_settings()'))); });
await t('nelze uložit http base_url', async () => {
  await assert.rejects(db.query(`insert into public.ai_keys (user_id,purpose,provider,model,base_url,cipher,iv) values ('${A}','transcribe','compatible','m','http://x','c','i')`));
});

// profily: žádné povýšení role
await t('uživatel nezmění svou roli na admin', async () => { await denied(as(B, () => db.query(`update public.profiles set role='admin' where id='${B}'`))); });
await t('uživatel nezruší svou blokaci', async () => { await denied(as(B, () => db.query(`update public.profiles set disabled=false where id='${B}'`))); });
await t('uživatel změní své jméno', async () => {
  await as(B, () => db.query(`update public.profiles set display_name='Bára' where id='${B}'`));
  const r = await db.query(`select display_name from public.profiles where id='${B}'`); assert.equal(r.rows[0].display_name, 'Bára');
});
await t('uživatel nevidí cizí profil', async () => { const r = await as(B, () => db.query('select * from public.profiles')); assert.equal(r.rows.length, 1); });

// využití AI: jen čtení vlastního
await db.exec(`insert into public.ai_usage (user_id, kind) values ('${A}','chat'),('${B}','chat')`);
await t('využití: vidím jen svoje', async () => { const r = await as(A, () => db.query('select * from public.ai_usage')); assert.equal(r.rows.length, 1); });
await t('využití: klient nezapisuje', async () => { await denied(as(A, () => db.query(`insert into public.ai_usage (user_id, kind) values ('${A}','chat')`))); });

// úložiště
await t('A nahraje do své složky', async () => { await as(A, () => db.query(`insert into storage.objects (bucket_id, name) values ('attachments', '${A}/m1/foto.png')`)); });
await t('A nenahraje do složky B', async () => { await denied(as(A, () => db.query(`insert into storage.objects (bucket_id, name) values ('attachments', '${B}/m1/x.png')`))); });
await t('B nevidí soubory A', async () => { const r = await as(B, () => db.query(`select * from storage.objects`)); assert.equal(r.rows.length, 0); });
await t('bucket je soukromý', async () => { const r = await db.query(`select public from storage.buckets where id='attachments'`); assert.equal(r.rows[0].public, false); });

// zablokovaný uživatel
await db.exec(`update public.profiles set disabled=true where id='${A}'`);
await t('zablokovaný uživatel nevidí ani své mapy', async () => { const r = await as(A, () => db.query('select * from public.maps')); assert.equal(r.rows.length, 0); });
await t('zablokovaný uživatel nevidí své soubory', async () => { const r = await as(A, () => db.query('select * from storage.objects')); assert.equal(r.rows.length, 0); });

// žádosti o pozvánku: klient nemá přístup vůbec
await db.exec(readFileSync(new URL('../supabase/migrations/20261203030000_invite_requests.sql', import.meta.url), 'utf8'));
await db.exec(`insert into public.invite_requests (email, token_hash) values ('x@x.cz','h')`);
await t('žádosti: anonym nečte', async () => { await denied(as(null, () => db.query('select * from public.invite_requests'))); });
await t('žádosti: anonym nevloží', async () => { await denied(as(null, () => db.query(`insert into public.invite_requests (email, token_hash) values ('y@y.cz','h')`))); });
await t('žádosti: přihlášený nečte', async () => { await denied(as(B, () => db.query('select * from public.invite_requests'))); });
await t('žádosti: jedna čekající na e-mail', async () => { await assert.rejects(db.query(`insert into public.invite_requests (email, token_hash) values ('X@x.cz','h2')`)); });

// sdílení map
await db.exec(readFileSync(new URL('../supabase/migrations/20261203050000_map_shares.sql', import.meta.url), 'utf8'));
const C = '33333333-3333-3333-3333-333333333333';
await db.exec(`update public.profiles set disabled=false; insert into auth.users values ('${C}','c@x.cz');`);
await db.exec(`update public.maps set data='{"root":"r","nodes":{"r":{"id":"r","text":"Kořen","children":["a"]},"a":{"id":"a","text":"A","parent":"r","children":[]}}}' where id='${mapA}'`);
await t('sdílení: B mapu A zatím nevidí', async () => { const r = await as(B, () => db.query(`select id from public.maps where id='${mapA}'`)); assert.equal(r.rows.length, 0); });
await t('sdílení: B nesmí sdílet cizí mapu', async () => { await assert.rejects(as(B, () => db.query(`select public.share_map('${mapA}', 'b@x.cz', 'editor')`))); });
await t('sdílení: A nasdílí B ke čtení, neznámý e-mail → not_found', async () => {
  const r = await as(A, () => db.query(`select public.share_map('${mapA}', 'B@x.cz', 'viewer') ok, public.share_map('${mapA}', 'nikdo@x.cz', 'viewer') nf`));
  assert.equal(r.rows[0].ok, 'ok'); assert.equal(r.rows[0].nf, 'not_found');
});
await t('sdílení: B mapu vidí, C ne', async () => {
  assert.equal((await as(B, () => db.query(`select id from public.maps where id='${mapA}'`))).rows.length, 1);
  assert.equal((await as(C, () => db.query(`select id from public.maps where id='${mapA}'`))).rows.length, 0);
});
await t('sdílení: čtenář nesmí měnit', async () => {
  await assert.rejects(as(B, () => db.query(`select public.apply_map_patch('${mapA}', '{"x":{"id":"x"}}', '{}', '{}')`)));
  const r = await as(B, () => db.query(`update public.maps set title='hack' where id='${mapA}' returning id`)); assert.equal(r.rows.length, 0);
});
await t('sdílení: editor mění po tématech, ostatní témata zůstanou', async () => {
  await as(A, () => db.query(`select public.share_map('${mapA}', 'b@x.cz', 'editor')`));
  await as(B, () => db.query(`select public.apply_map_patch('${mapA}', '{"b":{"id":"b","text":"Od B","parent":"r","children":[]}}', '{}', '{"title":"Nový název"}')`));
  await as(A, () => db.query(`select public.apply_map_patch('${mapA}', '{"a":{"id":"a","text":"A2","parent":"r","children":[]}}', '{}', '{}')`));
  const r = await db.query(`select title, data from public.maps where id='${mapA}'`);
  assert.equal(r.rows[0].title, 'Nový název'); assert.equal(r.rows[0].data.nodes.b.text, 'Od B'); assert.equal(r.rows[0].data.nodes.a.text, 'A2');
  await as(B, () => db.query(`select public.apply_map_patch('${mapA}', '{}', '{b}', '{}')`));
  assert.ok(!(await db.query(`select data from public.maps where id='${mapA}'`)).rows[0].data.nodes.b);
});
await t('sdílení: editor nemůže přímo přepsat mapu ani ji smazat', async () => {
  assert.equal((await as(B, () => db.query(`update public.maps set data='{}' where id='${mapA}' returning id`))).rows.length, 0);
  await as(B, () => db.query(`delete from public.maps where id='${mapA}'`)); assert.equal((await db.query(`select count(*)::int c from public.maps where id='${mapA}'`)).rows[0].c, 1);
});
await t('sdílení: tabulku sdílení klient nečte', async () => { await denied(as(B, () => db.query('select * from public.map_shares'))); });
await t('sdílení: seznam lidí vidí členové, cizí ne', async () => {
  assert.equal((await as(B, () => db.query(`select * from public.list_map_shares('${mapA}')`))).rows.length, 2);
  assert.equal((await as(C, () => db.query(`select * from public.list_map_shares('${mapA}')`))).rows.length, 0);
});
await t('sdílení: přílohy sdílené mapy vidí příjemce, cizí ne', async () => {
  await db.exec(`insert into storage.objects (bucket_id, name) values ('attachments', '${A}/${mapA}/plan.pdf')`);
  assert.equal((await as(B, () => db.query(`select name from storage.objects where name like '%plan.pdf'`))).rows.length, 1);
  assert.equal((await as(C, () => db.query(`select name from storage.objects where name like '%plan.pdf'`))).rows.length, 0);
});
await t('sdílení: B opustí mapu, pak ji nevidí', async () => {
  await as(B, () => db.query(`select public.unshare_map('${mapA}', '${B}')`));
  assert.equal((await as(B, () => db.query(`select id from public.maps where id='${mapA}'`))).rows.length, 0);
});

// veřejný odkaz na náhled
await db.exec(readFileSync(new URL('../supabase/migrations/20261203060000_map_links.sql', import.meta.url), 'utf8'));
let tok;
await t('odkaz: vytvořit může jen vlastník', async () => {
  await assert.rejects(as(B, () => db.query(`select public.create_map_link('${mapA}')`)));
  tok = (await as(A, () => db.query(`select public.create_map_link('${mapA}') t`))).rows[0].t; assert.match(tok, /^[0-9a-f]{64}$/);
});
await t('odkaz: anonym s tokenem vidí náhled, bez tokenu nic', async () => {
  const r = await as(null, () => db.query(`select public.public_map('${tok}') j`)); assert.equal(r.rows[0].j.title, 'Nový název'); assert.ok(r.rows[0].j.data.nodes.a);
  assert.equal((await as(null, () => db.query(`select public.public_map('${'0'.repeat(64)}') j`))).rows[0].j, null);
  assert.equal((await as(null, () => db.query(`select public.public_map('x'' or 1=1 --') j`))).rows[0].j, null);
});
await t('odkaz: anonym nečte tabulku odkazů ani mapy', async () => { await denied(as(null, () => db.query('select * from public.map_links'))); await denied(as(null, () => db.query('select * from public.maps'))); });
await t('odkaz: jen vlastník zjistí aktuální odkaz', async () => {
  assert.equal((await as(A, () => db.query(`select * from public.get_map_link('${mapA}')`))).rows[0].token, tok);
  assert.equal((await as(C, () => db.query(`select * from public.get_map_link('${mapA}')`))).rows.length, 0);
});
await t('odkaz: výměna zneplatní starý, zrušení vypne náhled', async () => {
  const t2 = (await as(A, () => db.query(`select public.create_map_link('${mapA}') t`))).rows[0].t; assert.notEqual(t2, tok);
  assert.equal((await as(null, () => db.query(`select public.public_map('${tok}') j`))).rows[0].j, null);
  await as(A, () => db.query(`select public.delete_map_link('${mapA}')`));
  assert.equal((await as(null, () => db.query(`select public.public_map('${t2}') j`))).rows[0].j, null);
});

// ---- ukázková mapa ----
const SAMPLE_SQL = readFileSync(new URL('../supabase/migrations/20261205090000_sample_map.sql', import.meta.url), 'utf8');
await db.exec('create schema if not exists private;');
await db.exec(readFileSync(new URL('../supabase/migrations/20261203000000_map_description_icon.sql', import.meta.url), 'utf8'));
await db.exec(SAMPLE_SQL);
const SAMPLE = 'Začínáme s MindBranch';
await t('ukázka: existující účty ji dostaly jednou', async () => {
  const r = await db.query(`select owner_id, count(*)::int c from public.maps where title=$1 group by 1`, [SAMPLE]);
  const users = (await db.query('select count(*)::int c from public.profiles')).rows[0].c;
  assert.equal(r.rows.length, users); assert.ok(r.rows.every(x => x.c === 1));
  await db.exec(SAMPLE_SQL);
  assert.equal((await db.query(`select count(*)::int c from public.maps where title=$1`, [SAMPLE])).rows[0].c, users, 'opakované spuštění nesmí duplikovat');
});
await t('ukázka: platná struktura, strany a data pro všechna zobrazení', async () => {
  const m = (await db.query(`select data, icon, description from public.maps where owner_id=$1 and title=$2`, [A, SAMPLE])).rows[0];
  const N = m.data.nodes, root = N[m.data.root];
  assert.equal(Object.keys(N).length, 53); assert.equal(root.parent, null); assert.equal(root.children.length, 7);
  assert.deepEqual(root.children.map(id => N[id].side), ['r', 'r', 'r', 'r', 'l', 'l', 'l']);
  for (const n of Object.values(N)) { for (const c of n.children) assert.equal(N[c].parent, n.id); }
  const all = Object.values(N), iso = /^\d{4}-\d{2}-\d{2}$/;
  assert.ok(all.filter(n => n.start && n.due).length >= 10 && all.every(n => (!n.due || iso.test(n.due)) && (!n.start || iso.test(n.start))), 'pruhy Ganttu');
  assert.ok(all.some(n => n.due && !n.start && n.time), 'milník / událost v kalendáři');
  assert.ok([1, 2, 3].every(p => all.some(n => n.priority === p)) && [0, 50, 100].every(p => all.some(n => n.progress === p)), 'priority a průběh');
  assert.ok(all.some(n => n.tags?.length) && all.some(n => n.files?.length) && all.some(n => n.open), 'štítky, příloha, rozbalená karta');
  assert.equal(m.icon, 'bulb'); assert.ok(m.description.length > 10);
  const p = (await db.query('select prefs from public.profiles where id=$1', [A])).rows[0].prefs; assert.equal(p.sampleSeeded, true);
});
await t('ukázka: nový účet ji dostane automaticky', async () => {
  const D = '44444444-4444-4444-4444-444444444444';
  await db.exec(`insert into auth.users values ('${D}','d@x.cz')`);
  const r = await as(D, () => db.query('select title from public.maps')); assert.deepEqual(r.rows.map(x => x.title), [SAMPLE]);
});
await t('ukázka: uživatel nemůže volat create_sample_map', async () => { await denied(as(A, () => db.query(`select public.create_sample_map('${B}')`))); });

// ---- 2FA a zamčené mapy ----
await db.exec(readFileSync(new URL('../supabase/migrations/20261205100000_mfa_locked_maps.sql', import.meta.url), 'utf8'));
const aal = (v) => db.exec(`select set_config('request.jwt.claims', '${v ? JSON.stringify({ aal: v }) : ''}', false)`);
await t('2FA: bez faktoru stačí běžné přihlášení', async () => { await aal('aal1'); assert.ok((await as(A, () => db.query('select id from public.maps'))).rows.length > 0); });
await t('2FA: s ověřeným faktorem a bez kódu (aal1) databáze mapy nevydá', async () => {
  await db.exec(`insert into auth.mfa_factors (user_id, status) values ('${A}', 'verified')`); await aal('aal1');
  assert.equal((await as(A, () => db.query('select id from public.maps'))).rows.length, 0);
  assert.equal((await as(A, () => db.query(`select public.map_role('${mapA}') r`))).rows[0].r, null);
});
await t('2FA: po zadání kódu (aal2) vše funguje', async () => {
  await aal('aal2'); assert.ok((await as(A, () => db.query('select id from public.maps'))).rows.length > 0);
  assert.equal((await as(A, () => db.query(`select public.map_role('${mapA}') r`))).rows[0].r, 'owner');
  await db.exec(`delete from auth.mfa_factors where user_id='${A}'`); await aal(null);
});
let lockedId;
await t('zámek: zamčenou mapu nejde sdílet ani zveřejnit', async () => {
  lockedId = (await as(A, () => db.query(`insert into public.maps (title, data) values ('Tajná', '{"enc":{"v":1,"ct":"x"}}') returning id`))).rows[0].id;
  await assert.rejects(as(A, () => db.query(`select public.share_map('${lockedId}', 'b@x.cz', 'viewer')`)), /Zamčenou mapu/);
  await assert.rejects(as(A, () => db.query(`select public.create_map_link('${lockedId}')`)), /Zamčenou mapu/);
});
await t('zámek: sdílenou mapu nejde zamknout', async () => {
  const id = (await as(A, () => db.query(`insert into public.maps (title, data) values ('Sdílená', '{"root":"r","nodes":{}}') returning id`))).rows[0].id;
  await as(A, () => db.query(`select public.share_map('${id}', 'b@x.cz', 'viewer')`));
  await assert.rejects(as(A, () => db.query(`update public.maps set data='{"enc":{"v":1}}' where id='${id}'`)), /Nejdřív sdílení zruš/);
});
await db.exec(readFileSync(new URL('../supabase/migrations/20261206100000_help_chat.sql', import.meta.url), 'utf8'));
await t('asistent nápovědy: klient nečte ani nezapisuje počítadlo a dotazy', async () => {
  await db.exec(`insert into public.help_usage (user_id) values ('${A}'); insert into public.help_questions (q) values ('Jak zamknout mapu?')`);
  await denied(as(A, () => db.query('select * from public.help_usage')));
  await denied(as(A, () => db.query('select * from public.help_questions')));
  await denied(as(A, () => db.query(`insert into public.help_usage (user_id) values ('${A}')`)));
  await denied(as(A, () => db.query(`insert into public.help_questions (q) values ('x')`)));
});
await t('asistent nápovědy: staré dotazy se mažou po 90 dnech', async () => {
  await db.exec(`insert into public.help_questions (q, created_at) values ('starý', now() - interval '91 days')`);
  await db.exec(`insert into public.help_questions (q) values ('nový')`);
  const r = (await db.query(`select q from public.help_questions order by id`)).rows.map((x) => x.q);
  assert.ok(!r.includes('starý') && r.includes('nový'));
});

// ---------- e-mail do mapy ----------
await db.exec(readFileSync(new URL('../supabase/migrations/20261209100000_map_inbox.sql', import.meta.url), 'utf8'));
await db.exec(`select set_config('request.jwt.claims', '', false)`);
let inMap, inTok;
const svc = async (sql) => { await db.exec('reset role; set role service_role'); try { return await db.query(sql); } finally { await db.exec('reset role'); } };
await t('e-mail do mapy: vlastník získá adresu mapy, jiný uživatel ne', async () => {
  inMap = (await as(A, () => db.query(`insert into public.maps (title, data) values ('Doma', '{"root":"r","nodes":{}}') returning id`))).rows[0].id;
  inTok = (await as(A, () => db.query(`select public.map_inbox_token('${inMap}') t`))).rows[0].t;
  assert.match(inTok, /^[a-z0-9]{24}$/);
  assert.equal((await as(A, () => db.query(`select public.map_inbox_token('${inMap}') t`))).rows[0].t, inTok, 'opakovaně stejná adresa');
  await assert.rejects(as(B, () => db.query(`select public.map_inbox_token('${inMap}')`)), /jen vlastník/);
  assert.equal((await as(A, () => db.query(`select public.map_inbox_get('${inMap}') t`))).rows[0].t, inTok);
  assert.equal((await as(B, () => db.query(`select public.map_inbox_get('${inMap}') t`))).rows[0].t, null, 'cizí uživatel adresu nezjistí');
});
await t('e-mail do mapy: klient nečte tabulky adres ani čekajících e-mailů a nevolá příjem', async () => {
  await denied(as(A, () => db.query('select * from public.map_inbox')));
  await denied(as(A, () => db.query('select * from public.map_inbox_items')));
  await denied(as(A, () => db.query(`insert into public.map_inbox_items (map_id, subject, from_email) values ('${inMap}', 'x', 'a@x.cz')`)));
  await denied(as(A, () => db.query(`select public.inbox_accept('${inTok}', 'a@x.cz', 'x', 'y', null)`)));
});
await t('e-mail do mapy: příjem od vlastníka projde, cizí odesílatel a neznámá adresa ne', async () => {
  assert.equal((await svc(`select public.inbox_accept('${inTok}', 'A@X.cz', 'Nákup', 'mléko', '<m1>') s`)).rows[0].s, 'ok');
  assert.equal((await svc(`select public.inbox_accept('${inTok}', 'b@x.cz', 'Spam', 'x', '<m2>') s`)).rows[0].s, 'sender');
  assert.equal((await svc(`select public.inbox_accept('zzzzzzzzzzzzzzzzzzzzzzzz', 'a@x.cz', 'x', 'y', '<m3>') s`)).rows[0].s, 'unknown');
  assert.equal((await svc(`select public.inbox_accept('${inTok}', 'a@x.cz', 'Nákup', 'mléko', '<m1>') s`)).rows[0].s, 'dup');
});
await t('e-mail do mapy: editor sdílené mapy smí posílat, čtenář ne', async () => {
  await as(A, () => db.query(`select public.share_map('${inMap}', 'b@x.cz', 'viewer')`));
  assert.equal((await svc(`select public.inbox_accept('${inTok}', 'b@x.cz', 'Od čtenáře', '', '<m4>') s`)).rows[0].s, 'sender');
  await as(A, () => db.query(`select public.share_map('${inMap}', 'b@x.cz', 'editor')`));
  assert.equal((await svc(`select public.inbox_accept('${inTok}', 'b@x.cz', 'Od editora', '', '<m5>') s`)).rows[0].s, 'ok');
});
await t('e-mail do mapy: počty pro dlaždice a převzetí do mapy (vrátí a smaže)', async () => {
  const c = (await as(A, () => db.query(`select pending from public.inbox_counts() where map_id='${inMap}'`))).rows[0].pending; assert.equal(c, 2);
  const r = (await as(B, () => db.query(`select subject, from_email from public.take_inbox_items('${inMap}') order by received_at`))).rows;
  assert.deepEqual(r.map((x) => x.subject).sort(), ['Nákup', 'Od editora']); assert.equal(r.find((x) => x.subject === 'Nákup').from_email, 'a@x.cz');
  assert.equal((await as(A, () => db.query(`select count(*)::int c from public.take_inbox_items('${inMap}')`))).rows[0].c, 0, 'podruhé už nic');
});
await t('e-mail do mapy: čtenář nepřevezme, výměna adresy zneplatní starou, vypnutí ji smaže', async () => {
  await as(A, () => db.query(`select public.share_map('${inMap}', 'b@x.cz', 'viewer')`));
  await assert.rejects(as(B, () => db.query(`select * from public.take_inbox_items('${inMap}')`)), /nemůžeš upravovat/);
  const nt = (await as(A, () => db.query(`select public.map_inbox_token('${inMap}', true) t`))).rows[0].t; assert.notEqual(nt, inTok);
  assert.equal((await svc(`select public.inbox_accept('${inTok}', 'a@x.cz', 'x', '', '<m6>') s`)).rows[0].s, 'unknown');
  await as(A, () => db.query(`select public.map_inbox_disable('${inMap}')`));
  assert.equal((await svc(`select public.inbox_accept('${nt}', 'a@x.cz', 'x', '', '<m7>') s`)).rows[0].s, 'unknown');
});
await t('e-mail do mapy: zamčená mapa adresu nedostane a nic nepřijme', async () => {
  await as(A, () => db.query(`select public.unshare_map('${inMap}', '${B}')`));
  const tk = (await as(A, () => db.query(`select public.map_inbox_token('${inMap}') t`))).rows[0].t;
  await as(A, () => db.query(`update public.maps set data='{"enc":{"v":1,"ct":"x"}}' where id='${inMap}'`));
  assert.equal((await svc(`select public.inbox_accept('${tk}', 'a@x.cz', 'x', '', '<m8>') s`)).rows[0].s, 'locked');
  await assert.rejects(as(A, () => db.query(`select public.map_inbox_token('${inMap}', true)`)), /Zamčená mapa/);
});

// ---------- další e-maily účtu ----------
await db.exec(readFileSync(new URL('../supabase/migrations/20261209110000_account_emails.sql', import.meta.url), 'utf8'));
await t('další e-maily: tabulka je pro prohlížeč zavřená, seznam a odebrání jen vlastní', async () => {
  await denied(as(A, () => db.query('select * from public.account_emails')));
  await denied(as(A, () => db.query(`insert into public.account_emails (user_id, email) values ('${A}', 'x@y.cz')`)));
  await denied(as(A, () => db.query(`select public.verify_account_email('x')`)));
  await db.query(`insert into public.account_emails (user_id, email, token_hash, token_expires, sent_at) values ('${A}', 'prace@firma.cz', 'h1', now() + interval '1 day', now()), ('${B}', 'b2@firma.cz', 'h2', now() - interval '1 hour', now())`);
  const mine = (await as(A, () => db.query('select * from public.my_account_emails()'))).rows;
  assert.equal(mine.length, 1); assert.equal(mine[0].email, 'prace@firma.cz'); assert.ok(!('token_hash' in mine[0]), 'token se nevrací');
  const bid = (await db.query(`select id from public.account_emails where user_id = '${B}'`)).rows[0].id;
  await as(A, () => db.query(`select public.remove_account_email('${bid}')`));
  assert.equal((await db.query(`select count(*)::int n from public.account_emails where user_id = '${B}'`)).rows[0].n, 1, 'cizí adresu neodebere');
});
await t('další e-maily: ověření tokenem, vypršení, adresa jiného účtu', async () => {
  assert.equal((await svc(`select public.verify_account_email('nic') s`)).rows[0].s, 'invalid');
  assert.equal((await svc(`select public.verify_account_email('h2') s`)).rows[0].s, 'expired');
  assert.equal((await svc(`select public.verify_account_email('h1') s`)).rows[0].s, 'ok');
  assert.equal((await svc(`select public.verify_account_email('h1') s`)).rows[0].s, 'invalid', 'token jde použít jen jednou');
  await db.query(`insert into public.account_emails (user_id, email, token_hash, token_expires) values ('${B}', 'prace@firma.cz', 'h3', now() + interval '1 day'), ('${B}', 'a@x.cz', 'h4', now() + interval '1 day')`);
  assert.equal((await svc(`select public.verify_account_email('h3') s`)).rows[0].s, 'taken', 'ověřenou adresu jiného účtu nepřevezme');
  assert.equal((await svc(`select public.verify_account_email('h4') s`)).rows[0].s, 'taken', 'hlavní e-mail jiného účtu nepřevezme');
});
await t('další e-maily: ověřená adresa smí posílat do mapy, neověřená ne', async () => {
  const m = (await as(A, () => db.query(`insert into public.maps (title, data) values ('Práce', '{"root":"r","nodes":{}}') returning id`))).rows[0].id;
  const tk = (await as(A, () => db.query(`select public.map_inbox_token('${m}') t`))).rows[0].t;
  assert.equal((await svc(`select public.inbox_accept('${tk}', 'Prace@Firma.cz', 'Z práce', '', '<e1>') s`)).rows[0].s, 'ok');
  await db.query(`insert into public.account_emails (user_id, email, token_hash, token_expires) values ('${A}', 'neover@firma.cz', 'h5', now() + interval '1 day')`);
  assert.equal((await svc(`select public.inbox_accept('${tk}', 'neover@firma.cz', 'x', '', '<e2>') s`)).rows[0].s, 'sender');
  await db.query(`update public.account_emails set verified_at = now() where user_id = '${B}' and email = 'b2@firma.cz'`);
  assert.equal((await svc(`select public.inbox_accept('${tk}', 'b2@firma.cz', 'x', '', '<e3>') s`)).rows[0].s, 'sender', 'B není editor');
  await db.query(`insert into public.map_shares (map_id, user_id, role) values ('${m}', '${B}', 'editor')`);
  assert.equal((await svc(`select public.inbox_accept('${tk}', 'b2@firma.cz', 'Od editora', '', '<e4>') s`)).rows[0].s, 'ok');
});

// ---------- odběr kalendáře + MCP (audit, zápis po tématech, termíny ze všech map) ----------
await db.exec(readFileSync(new URL('../supabase/migrations/20261220213001_calendar_feeds.sql', import.meta.url), 'utf8'));
await db.exec(readFileSync(new URL('../supabase/migrations/20261220230000_calendar_include_shared.sql', import.meta.url), 'utf8'));
await db.exec(readFileSync(new URL('../supabase/migrations/20261221000000_mcp.sql', import.meta.url), 'utf8'));
async function asC(uid, claims, fn) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid}', false); select set_config('request.jwt.claims', '${JSON.stringify({ sub: uid, ...claims })}', false);`);
  await db.exec('set role authenticated');
  try { return await fn(); } finally { await db.exec(`reset role; select set_config('request.jwt.claims', '', false);`); }
}
let mcpA, mcpB, mcpL;
await t('MCP: příprava map (vlastní, sdílená, zamčená)', async () => {
  mcpA = (await as(A, () => db.query(`insert into public.maps (title, data) values ('Termíny A', '{"root":"r","nodes":{"r":{"id":"r","text":"A","parent":null,"children":["t1","t2","t3"]},"t1":{"id":"t1","text":"Úkol 1","parent":"r","children":[],"due":"2027-01-10"},"t2":{"id":"t2","text":"Špatné datum","parent":"r","children":[],"due":"2027-02-31"},"t3":{"id":"t3","text":"Hotovo","parent":"r","children":[],"due":"2027-01-12","progress":100}}}') returning id`))).rows[0].id;
  mcpB = (await as(B, () => db.query(`insert into public.maps (title, data) values ('Termíny B', '{"root":"s","nodes":{"s":{"id":"s","text":"B","parent":null,"children":["u"]},"u":{"id":"u","text":"Úkol B","parent":"s","children":[],"due":"2027-01-11"}}}') returning id`))).rows[0].id;
  mcpL = (await as(A, () => db.query(`insert into public.maps (title, data) values ('Zamčená', '{"enc":{"v":1,"ct":"x"}}') returning id`))).rows[0].id;
  await db.query(`insert into public.map_shares (map_id, user_id, role) values ('${mcpB}', '${A}', 'viewer')`);
});
await t('my_deadlines: vlastní + sdílené, neplatné datum a zamčená mapa nevadí', async () => {
  const r = await as(A, () => db.query(`select node_id, map_id, role, progress from public.my_deadlines('2027-01-01', '2027-12-31') where map_id in ('${mcpA}', '${mcpB}') order by due`));
  assert.deepEqual(r.rows.map((x) => x.node_id), ['t1', 'u', 't3']);
  assert.equal(r.rows.find((x) => x.node_id === 'u').role, 'viewer');
  const own = await as(A, () => db.query(`select node_id from public.my_deadlines('2027-01-01', '2027-12-31', false) where map_id = '${mcpA}'`));
  assert.deepEqual(own.rows.map((x) => x.node_id).sort(), ['t1', 't3']);
  const b = await as(B, () => db.query(`select node_id, m.owner_id from public.my_deadlines('2027-01-01', '2027-12-31') d join public.maps m on m.id = d.map_id`));
  assert.ok(b.rows.some((x) => x.node_id === 'u') && b.rows.every((x) => x.owner_id === B), 'B nevidí termíny A');
  await denied(as(null, () => db.query(`select * from public.my_deadlines()`)));
});
await t('odběr kalendáře: include_shared – výchozí i sdílené, vypnuto jen vlastní; mění jen vlastník odkazu', async () => {
  await db.query(`insert into public.calendar_feeds (user_id, token_hash) values ('${A}', '${'c'.repeat(64)}')`);
  const ids = async () => (await db.query(`select node_id from public.calendar_items('${A}') where map_id in ('${mcpA}', '${mcpB}')`)).rows.map((x) => x.node_id).sort();
  assert.deepEqual(await ids(), ['t1', 'u']);
  assert.equal((await as(A, () => db.query(`select public.set_calendar_include_shared(false) v`))).rows[0].v, false);
  assert.deepEqual(await ids(), ['t1']);
  assert.equal((await as(B, () => db.query(`select public.set_calendar_include_shared(true) v`))).rows[0].v, null, 'B nemá odkaz, A nezmění');
  assert.equal((await as(A, () => db.query(`select public.my_calendar_include_shared() v`))).rows[0].v, false);
  await denied(as(A, () => db.query(`select * from public.calendar_items('${A}')`)));
});
await t('mcp_apply_patch: zapíše téma i audit s client_id z tokenu', async () => {
  const r = await asC(A, { client_id: 'claude-cli' }, () => db.query(`select * from public.mcp_apply_patch('${mcpA}', '{"n1":{"id":"n1","text":"Od agenta","parent":"r","children":[]},"r":{"id":"r","text":"A","parent":null,"children":["t1","t2","t3","n1"]}}', '{}', 'add_nodes', 'Přidáno 1', '{"n1":null}', '{"n1":{"id":"n1"}}')`));
  assert.ok(r.rows[0].audit_id);
  const m = await db.query(`select data->'nodes'->'n1'->>'text' t from public.maps where id='${mcpA}'`); assert.equal(m.rows[0].t, 'Od agenta');
  const a = await as(A, () => db.query(`select client_id, tool from public.mcp_audit`)); assert.equal(a.rows[0].client_id, 'claude-cli');
  assert.equal((await as(B, () => db.query(`select * from public.mcp_audit`))).rows.length, 0, 'B nevidí audit A');
});
await t('mcp_apply_patch: čtenář, cizí a zamčená mapa zamítnuta, audit nejde zapsat přímo', async () => {
  let e1 = ''; try { await asC(A, { client_id: 'c' }, () => db.query(`select * from public.mcp_apply_patch('${mcpB}', '{}', '{}', 'x', '', '{}', '{}')`)); } catch (e) { e1 = e.message; } assert.match(e1, /upravovat/);
  let e2 = ''; try { await asC(B, { client_id: 'c' }, () => db.query(`select * from public.mcp_apply_patch('${mcpA}', '{}', '{"t1"}', 'x', '', '{}', '{}')`)); } catch (e) { e2 = e.message; } assert.match(e2, /upravovat/);
  assert.ok((await db.query(`select data->'nodes' ? 't1' x from public.maps where id='${mcpA}'`)).rows[0].x, 't1 zůstalo');
  let e3 = ''; try { await asC(A, { client_id: 'c' }, () => db.query(`select * from public.mcp_apply_patch('${mcpL}', '{"x":{"id":"x"}}', '{}', 'x', '', '{}', '{}')`)); } catch (e) { e3 = e.message; } assert.match(e3, /zamčená/);
  await denied(as(A, () => db.query(`insert into public.mcp_audit (map_id, tool) values ('${mcpA}', 'x')`)));
  await denied(as(A, () => db.query(`update public.mcp_audit set summary = 'x'`)));
});
await t('mcp_mark_undone jen u vlastní změny', async () => {
  const id = (await db.query(`select id from public.mcp_audit limit 1`)).rows[0].id;
  await as(B, () => db.query(`select public.mcp_mark_undone(${id})`));
  assert.equal((await db.query(`select undone_at from public.mcp_audit where id=${id}`)).rows[0].undone_at, null);
  await as(A, () => db.query(`select public.mcp_mark_undone(${id})`));
  assert.ok((await db.query(`select undone_at from public.mcp_audit where id=${id}`)).rows[0].undone_at);
});
await t('2FA: účet s faktorem a tokenem aal1 nezapíše ani nevidí termíny', async () => {
  await db.query(`insert into auth.mfa_factors (user_id, status) values ('${A}', 'verified')`);
  assert.equal((await asC(A, { aal: 'aal1' }, () => db.query(`select * from public.my_deadlines('2027-01-01', '2027-12-31')`))).rows.length, 0);
  let e = ''; try { await asC(A, { aal: 'aal1', client_id: 'c' }, () => db.query(`select * from public.mcp_apply_patch('${mcpA}', '{}', '{}', 'x', '', '{}', '{}')`)); } catch (x) { e = x.message; } assert.match(e, /dvoufázov/);
  assert.equal((await asC(A, { aal: 'aal2' }, () => db.query(`select * from public.my_deadlines('2027-01-01', '2027-12-31') where map_id in ('${mcpA}', '${mcpB}')`))).rows.length, 3);
  await db.query(`delete from auth.mfa_factors where user_id = '${A}'`);
});

// ---------- MCP + 2FA: povolený OAuth klient ----------
await db.exec(readFileSync(new URL('../supabase/migrations/20261221010000_mcp_trusted_clients.sql', import.meta.url), 'utf8'));
await t('2FA + MCP: bez povolení token aplikace mapy nedostane, s povolením ano, cizí klient ne', async () => {
  await db.query(`insert into auth.mfa_factors (user_id, status) values ('${A}', 'verified')`);
  const maps = (c) => asC(A, c, () => db.query(`select count(*)::int n from public.maps where id = '${mcpA}'`)).then((r) => r.rows[0].n);
  assert.equal(await maps({ aal: 'aal1', client_id: 'claude-1' }), 0, 'nepovolený klient');
  let e1 = ''; try { await asC(A, { aal: 'aal1' }, () => db.query(`select public.set_mcp_trusted_client('claude-1', true)`)); } catch (e) { e1 = e.message; }
  assert.match(e1, /s kódem/, 'relace bez kódu (aal1) nesmí povolit');
  let e2 = ''; try { await asC(A, { aal: 'aal2', client_id: 'claude-1' }, () => db.query(`select public.set_mcp_trusted_client('claude-1', true)`)); } catch (e) { e2 = e.message; }
  assert.match(e2, /s kódem/, 'token aplikace nesmí povolit sám sebe');
  await asC(A, { aal: 'aal2' }, () => db.query(`select public.set_mcp_trusted_client('claude-1', true)`));
  assert.deepEqual((await asC(A, { aal: 'aal2' }, () => db.query(`select * from public.my_mcp_trusted_clients() c`))).rows.map((x) => x.c), ['claude-1']);
  assert.equal(await maps({ aal: 'aal1', client_id: 'claude-1' }), 1, 'povolený klient projde');
  assert.equal(await maps({ aal: 'aal1', client_id: 'utocnik-2' }), 0, 'jiný klient ne');
  assert.equal(await maps({ aal: 'aal1' }), 0, 'relace aplikace bez kódu pořád ne');
  assert.equal((await asC(A, { aal: 'aal1', client_id: 'claude-1' }, () => db.query(`select * from public.my_deadlines('2027-01-01','2027-12-31') where map_id = '${mcpA}'`))).rows.length > 0, true, 'termíny přes povoleného klienta');
  assert.equal((await asC(A, { aal: 'aal1', client_id: 'claude-1' }, () => db.query(`select * from public.my_mcp_trusted_clients() c`))).rows.length, 0, 'token aplikace seznam nevidí');
  assert.equal((await asC(B, { aal: 'aal1', client_id: 'claude-1' }, () => db.query(`select count(*)::int n from public.maps where id = '${mcpA}'`))).rows[0].n, 0, 'povolení platí jen pro účet A');
  await denied(as(A, () => db.query(`select * from public.mcp_trusted_clients`)));
  await asC(A, { aal: 'aal2' }, () => db.query(`select public.set_mcp_trusted_client('claude-1', false)`));
  assert.equal(await maps({ aal: 'aal1', client_id: 'claude-1' }), 0, 'po zrušení povolení zase ne');
  await db.query(`delete from auth.mfa_factors where user_id = '${A}'`);
  assert.equal(await maps({ aal: 'aal1', client_id: 'claude-1' }), 1, 'účet bez 2FA povolení nepotřebuje');
});

console.log(`\nRLS: ${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
