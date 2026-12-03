-- Veřejný odkaz na náhled mapy (jen čtení, i pro lidi bez účtu).
-- Odkaz zná jen ten, komu ho vlastník pošle; vlastník ho může kdykoli zrušit nebo vyměnit.
create table if not exists public.map_links (
  map_id     uuid primary key references public.maps(id) on delete cascade,
  token      text not null unique check (token ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);
alter table public.map_links enable row level security;
revoke all on public.map_links from anon, authenticated;

-- Vytvoří nebo vymění odkaz (jen vlastník); vrací token
create or replace function public.create_map_link(p_map uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare t text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if public.map_role(p_map) is distinct from 'owner' then raise exception 'Odkaz může vytvořit jen vlastník mapy.' using errcode = '42501'; end if;
  insert into public.map_links (map_id, token) values (p_map, t)
    on conflict (map_id) do update set token = excluded.token, created_at = now();
  return t;
end $$;
revoke all on function public.create_map_link(uuid) from public, anon;
grant execute on function public.create_map_link(uuid) to authenticated;

create or replace function public.delete_map_link(p_map uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.map_role(p_map) is distinct from 'owner' then raise exception 'Odkaz může zrušit jen vlastník mapy.' using errcode = '42501'; end if;
  delete from public.map_links where map_id = p_map;
end $$;
revoke all on function public.delete_map_link(uuid) from public, anon;
grant execute on function public.delete_map_link(uuid) to authenticated;

-- Aktuální odkaz (jen vlastník)
create or replace function public.get_map_link(p_map uuid)
returns table (token text, created_at timestamptz) language sql stable security definer set search_path = '' as $$
  select l.token, l.created_at from public.map_links l where l.map_id = p_map and public.map_role(p_map) = 'owner'
$$;
revoke all on function public.get_map_link(uuid) from public, anon;
grant execute on function public.get_map_link(uuid) to authenticated;

-- Náhled podle tokenu – pro kohokoli (i nepřihlášeného). Vrací jen název, rozvržení a obsah mapy.
-- Přílohy-soubory se v náhledu nezpřístupňují (jen jejich názvy), odkazy ano.
create or replace function public.public_map(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('title', m.title, 'layout', m.layout, 'updated_at', m.updated_at,
           'data', jsonb_build_object('root', m.data->'root', 'nodes', coalesce(m.data->'nodes', '{}'::jsonb)))
    from public.map_links l
    join public.maps m on m.id = l.map_id
    join public.profiles p on p.id = m.owner_id and not p.disabled
   where p_token ~ '^[0-9a-f]{64}$' and l.token = p_token
$$;
revoke all on function public.public_map(text) from public;
grant execute on function public.public_map(text) to anon, authenticated;
