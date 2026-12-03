-- Sdílení map s jinými uživateli MindBranch (čtení / úpravy) a živá spolupráce.

create table if not exists public.map_shares (
  map_id     uuid not null references public.maps(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  role       text not null check (role in ('viewer','editor')),
  created_at timestamptz not null default now(),
  primary key (map_id, user_id)
);
create index if not exists map_shares_user on public.map_shares (user_id);
alter table public.map_shares enable row level security;
revoke all on public.map_shares from anon, authenticated;   -- jen přes funkce níže

-- Role přihlášeného uživatele k mapě: 'owner' | 'editor' | 'viewer' | null
create or replace function public.map_role(p_map uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when not exists (select 1 from public.profiles p where p.id = auth.uid() and not p.disabled) then null
    when exists (select 1 from public.maps m where m.id = p_map and m.owner_id = auth.uid()) then 'owner'
    else (select s.role from public.map_shares s where s.map_id = p_map and s.user_id = auth.uid())
  end
$$;
revoke all on function public.map_role(uuid) from public, anon;
grant execute on function public.map_role(uuid) to authenticated;

-- Totéž pro textové ID (cesty v úložišti, názvy kanálů) – bez chyby při neplatném formátu
create or replace function public.map_role_txt(p text)
returns text language sql stable security definer set search_path = '' as $$
  select case when p ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then public.map_role(p::uuid) else null end
$$;
revoke all on function public.map_role_txt(text) from public, anon;
grant execute on function public.map_role_txt(text) to authenticated;

-- Sdílené mapy jsou vidět i příjemcům (úpravy jen přes apply_map_patch)
drop policy if exists maps_select_shared on public.maps;
create policy maps_select_shared on public.maps for select to authenticated
  using (public.map_role(id) in ('editor','viewer'));

-- Přílohy sdílené mapy: číst smí každý, kdo má k mapě přístup (cesta <uživatel>/<mapa>/soubor)
drop policy if exists att_select_shared on storage.objects;
create policy att_select_shared on storage.objects for select to authenticated
  using (bucket_id = 'attachments' and public.map_role_txt((storage.foldername(name))[2]) is not null);

-- Uložení změn po jednotlivých tématech (nikdo nepřepíše práci druhého)
create or replace function public.apply_map_patch(p_map uuid, p_upserts jsonb, p_deletes text[], p_meta jsonb)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare r text; t timestamptz;
begin
  r := public.map_role(p_map);
  if r is null or r = 'viewer' then raise exception 'Mapu nemůžeš upravovat.' using errcode = '42501'; end if;
  if jsonb_typeof(coalesce(p_upserts, '{}'::jsonb)) <> 'object' then raise exception 'Neplatná data.'; end if;
  if pg_column_size(p_upserts) > 2000000 then raise exception 'Změna je příliš velká.'; end if;
  update public.maps set
    data   = jsonb_set(coalesce(data, '{}'::jsonb), '{nodes}',
               (coalesce(data->'nodes', '{}'::jsonb) - coalesce(p_deletes, '{}'::text[])) || coalesce(p_upserts, '{}'::jsonb)),
    title  = coalesce(left(nullif(p_meta->>'title', ''), 200), title),
    layout = case when p_meta->>'layout' in ('map','right','org') then p_meta->>'layout' else layout end
  where id = p_map
  returning updated_at into t;
  return t;
end $$;
revoke all on function public.apply_map_patch(uuid, jsonb, text[], jsonb) from public, anon;
grant execute on function public.apply_map_patch(uuid, jsonb, text[], jsonb) to authenticated;

-- Seznam lidí s přístupem k mapě (vidí vlastník i ti, s nimiž je sdílená)
create or replace function public.list_map_shares(p_map uuid)
returns table (user_id uuid, email text, role text) language sql stable security definer set search_path = '' as $$
  select m.owner_id, p.email, 'owner'::text from public.maps m join public.profiles p on p.id = m.owner_id
   where m.id = p_map and public.map_role(p_map) is not null
  union all
  select s.user_id, p.email, s.role from public.map_shares s join public.profiles p on p.id = s.user_id
   where s.map_id = p_map and public.map_role(p_map) is not null
$$;
revoke all on function public.list_map_shares(uuid) from public, anon;
grant execute on function public.list_map_shares(uuid) to authenticated;

-- Nasdílení (jen vlastník, jen existujícím aktivním uživatelům)
create or replace function public.share_map(p_map uuid, p_email text, p_role text)
returns text language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  if public.map_role(p_map) is distinct from 'owner' then raise exception 'Sdílet může jen vlastník mapy.' using errcode = '42501'; end if;
  if p_role not in ('viewer','editor') then raise exception 'Neplatná role.'; end if;
  select p.id into u from public.profiles p where lower(p.email) = lower(trim(p_email)) and not p.disabled;
  if u is null then return 'not_found'; end if;
  if u = auth.uid() then return 'self'; end if;
  insert into public.map_shares (map_id, user_id, role) values (p_map, u, p_role)
    on conflict (map_id, user_id) do update set role = excluded.role;
  return 'ok';
end $$;
revoke all on function public.share_map(uuid, text, text) from public, anon;
grant execute on function public.share_map(uuid, text, text) to authenticated;

-- Zrušení sdílení (vlastník komukoli, příjemce sám sobě = „opustit mapu“)
create or replace function public.unshare_map(p_map uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (public.map_role(p_map) = 'owner' or (p_user = auth.uid() and public.map_role(p_map) is not null)) then
    raise exception 'Nemáš oprávnění.' using errcode = '42501';
  end if;
  delete from public.map_shares where map_id = p_map and user_id = p_user;
end $$;
revoke all on function public.unshare_map(uuid, uuid) from public, anon;
grant execute on function public.unshare_map(uuid, uuid) to authenticated;

-- Moje mapy s informací o sdílení (vlastník, role, počet spolupracovníků)
create or replace function public.my_map_access()
returns table (map_id uuid, role text, owner_email text, share_count int) language sql stable security definer set search_path = '' as $$
  select m.id, case when m.owner_id = auth.uid() then 'owner' else s.role end, p.email,
         (select count(*)::int from public.map_shares x where x.map_id = m.id)
    from public.maps m
    join public.profiles p on p.id = m.owner_id
    left join public.map_shares s on s.map_id = m.id and s.user_id = auth.uid()
   where public.is_active() and (m.owner_id = auth.uid() or s.user_id is not null)
$$;
revoke all on function public.my_map_access() from public, anon;
grant execute on function public.my_map_access() to authenticated;

-- Živé kanály (Supabase Realtime, soukromé kanály „map:<id>“): přístup jen s rolí k mapě,
-- posílat změny smí jen vlastník a editor; přítomnost (kdo je online) všichni s přístupem.
do $$ begin
  if to_regclass('realtime.messages') is not null then
    execute 'drop policy if exists mb_map_read on realtime.messages';
    execute $p$create policy mb_map_read on realtime.messages for select to authenticated
      using (realtime.topic() like 'map:%' and public.map_role_txt(substr(realtime.topic(), 5)) is not null)$p$;
    execute 'drop policy if exists mb_map_write on realtime.messages';
    execute $p$create policy mb_map_write on realtime.messages for insert to authenticated
      with check (realtime.topic() like 'map:%' and (
        (extension = 'presence' and public.map_role_txt(substr(realtime.topic(), 5)) is not null) or
        (extension = 'broadcast' and public.map_role_txt(substr(realtime.topic(), 5)) in ('owner','editor'))))$p$;
  end if;
end $$;
