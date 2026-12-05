-- 1) Dvoufázové ověření (TOTP): účet s ověřeným faktorem musí mít relaci na úrovni aal2,
--    jinak mu databáze nevydá mapy, soubory ani sdílené mapy (nestačí jen heslo).
-- 2) Zamčené mapy (obsah zašifrovaný v prohlížeči, data = {"enc": …}): pojistka, že je nejde sdílet ani zveřejnit.

create or replace function public.mfa_ok()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
$$;
revoke all on function public.mfa_ok() from public, anon;
grant execute on function public.mfa_ok() to authenticated;

create or replace function public.is_active()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and not p.disabled) and public.mfa_ok()
$$;

create or replace function public.map_role(p_map uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when not exists (select 1 from public.profiles p where p.id = auth.uid() and not p.disabled) then null
    when not public.mfa_ok() then null
    when exists (select 1 from public.maps m where m.id = p_map and m.owner_id = auth.uid()) then 'owner'
    else (select s.role from public.map_shares s where s.map_id = p_map and s.user_id = auth.uid())
  end
$$;

-- Zamčená mapa: žádné sdílení ani veřejný odkaz
create or replace function private.mb_no_locked_share() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.maps m where m.id = new.map_id and m.data ? 'enc') then
    raise exception 'Zamčenou mapu nejde sdílet ani k ní vytvořit veřejný odkaz.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists map_shares_no_locked on public.map_shares;
create trigger map_shares_no_locked before insert or update on public.map_shares for each row execute function private.mb_no_locked_share();
drop trigger if exists map_links_no_locked on public.map_links;
create trigger map_links_no_locked before insert or update on public.map_links for each row execute function private.mb_no_locked_share();

create or replace function private.mb_lock_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.data ? 'enc' and (exists (select 1 from public.map_shares s where s.map_id = new.id) or exists (select 1 from public.map_links l where l.map_id = new.id)) then
    raise exception 'Mapa je sdílená nebo má veřejný odkaz. Nejdřív sdílení zruš, pak ji zamkni.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists maps_lock_guard on public.maps;
create trigger maps_lock_guard before insert or update of data on public.maps for each row execute function private.mb_lock_guard();

-- veřejný náhled zamčenou mapu nikdy nevydá
create or replace function public.public_map(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('title', m.title, 'layout', m.layout, 'updated_at', m.updated_at,
           'data', jsonb_build_object('root', m.data->'root', 'nodes', coalesce(m.data->'nodes', '{}'::jsonb)))
    from public.map_links l
    join public.maps m on m.id = l.map_id and not (m.data ? 'enc')
    join public.profiles p on p.id = m.owner_id and not p.disabled
   where p_token ~ '^[0-9a-f]{64}$' and l.token = p_token
$$;
revoke all on function public.public_map(text) from public;
grant execute on function public.public_map(text) to anon, authenticated;
