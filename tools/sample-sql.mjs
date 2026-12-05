// Vygeneruje migraci se serverovou ukázkovou mapou ze šablony SAMPLE_TREE ve web/index.html.
// Použití: node tools/sample-sql.mjs > supabase/migrations/<YYYYMMDDHHMMSS>_sample_map.sql
// Obsah ukázky se tak upravuje jen na jednom místě (index.html); po změně vygeneruj novou migraci.
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const m = html.match(/const SAMPLE_TREE=\/\*SAMPLE\*\/(.*?)\/\*\/SAMPLE\*\/;/s);
if (!m) throw new Error('SAMPLE_TREE nenalezen ve web/index.html');
const tree = JSON.parse(m[1]);
const title = html.match(/const SAMPLE_TITLE='([^']+)'/)[1];
const desc = html.match(/SAMPLE_DESC='([^']+)'/)[1];
const lit = (s) => "'" + s.replace(/'/g, "''") + "'";

process.stdout.write(`-- Ukázková mapa „${title}“ pro každý účet (generováno: node tools/sample-sql.mjs – neupravovat ručně).
-- Nový profil ji dostane triggerem, existující účty bez ní jednorázově na konci této migrace.

create or replace function private.mb_sample_template() returns jsonb
language sql immutable set search_path = '' as $tpl$ select ${lit(JSON.stringify(tree))}::jsonb $tpl$;

-- Rekurzivně převede šablonu na uzly mapy; due/start jsou posuny ve dnech od dneška.
create or replace function private.mb_sample_node(p_item jsonb, p_parent text, p_side text, inout p_nodes jsonb, out o_id text)
language plpgsql set search_path = '' as $$
declare v jsonb; k text; kids text[] := '{}'; cid text; it jsonb; i bigint; n int;
begin
  o_id := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  v := jsonb_build_object('id', o_id, 'text', p_item->>'t', 'parent', p_parent);
  if p_side is not null then v := v || jsonb_build_object('side', p_side); end if;
  for k in select jsonb_object_keys(p_item) loop
    if k in ('t', 'c') then continue; end if;
    if k in ('due', 'start') then v := v || jsonb_build_object(k, to_char(current_date + (p_item->>k)::int, 'YYYY-MM-DD'));
    else v := v || jsonb_build_object(k, p_item->k); end if;
  end loop;
  n := coalesce(jsonb_array_length(p_item->'c'), 0);
  for it, i in select e, o from jsonb_array_elements(coalesce(p_item->'c', '[]'::jsonb)) with ordinality as t(e, o) loop
    select r.p_nodes, r.o_id into p_nodes, cid
      from private.mb_sample_node(it, o_id, case when p_parent is null then (case when i <= ceil(n / 2.0) then 'r' else 'l' end) end, p_nodes) r;
    kids := kids || cid;
  end loop;
  p_nodes := p_nodes || jsonb_build_object(o_id, v || jsonb_build_object('children', to_jsonb(kids)));
end $$;

create or replace function public.create_sample_map(p_user uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r record; mid uuid := gen_random_uuid();
begin
  select * into r from private.mb_sample_node(private.mb_sample_template(), null, null, '{}'::jsonb);
  insert into public.maps (id, owner_id, title, description, icon, layout, data)
    values (mid, p_user, ${lit(title)}, ${lit(desc)}, 'bulb', 'map', jsonb_build_object('root', r.o_id, 'nodes', r.p_nodes));
  update public.profiles set prefs = coalesce(prefs, '{}'::jsonb) || '{"sampleSeeded": true}'::jsonb where id = p_user;
  return mid;
end $$;
revoke all on function public.create_sample_map(uuid) from public, anon, authenticated;

-- Nový profil → ukázková mapa. Chyba ukázky nesmí zablokovat vznik účtu (pozvánku).
create or replace function private.mb_profile_sample() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin perform public.create_sample_map(new.id); exception when others then null; end;
  return new;
end $$;
drop trigger if exists profiles_sample_map on public.profiles;
create trigger profiles_sample_map after insert on public.profiles for each row execute function private.mb_profile_sample();

-- Jednorázově: existující účty, které ukázku nemají.
select public.create_sample_map(p.id) from public.profiles p
 where not exists (select 1 from public.maps m where m.owner_id = p.id and m.title = ${lit(title)});
`);
