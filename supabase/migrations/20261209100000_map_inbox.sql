-- E-mail do mapy: každá mapa může mít tajnou adresu <token>@in.mindbranch.cz.
-- Přijatý e-mail (Resend Inbound → serverová funkce `inbound`) se uloží jako čekající položka
-- a prohlížeč ji při otevření mapy převezme jako novou kartu (předmět = název, tělo = doplňující text).
-- Do obsahu mapy server nezapisuje přímo: mapu ukládá prohlížeč celou, takže by se karta při dalším
-- uložení přepsala. Převzetí přes take_inbox_items je atomické (vrátí a smaže).

-- ---------- adresa mapy ----------
create table if not exists public.map_inbox (
  map_id     uuid primary key references public.maps(id) on delete cascade,
  token      text not null unique check (token ~ '^[a-z0-9]{16,32}$'),
  created_at timestamptz not null default now()
);
alter table public.map_inbox enable row level security;
revoke all on public.map_inbox from anon, authenticated;

-- ---------- čekající e-maily ----------
create table if not exists public.map_inbox_items (
  id          uuid primary key default gen_random_uuid(),
  map_id      uuid not null references public.maps(id) on delete cascade,
  subject     text not null check (char_length(subject) <= 200),
  body        text not null default '' check (char_length(body) <= 20000),
  from_email  text not null check (char_length(from_email) <= 320),
  message_id  text unique check (char_length(message_id) <= 300),
  received_at timestamptz not null default now()
);
create index if not exists map_inbox_items_map on public.map_inbox_items (map_id, received_at);
alter table public.map_inbox_items enable row level security;
revoke all on public.map_inbox_items from anon, authenticated;

-- Adresa mapy: vrátí token (vytvoří ho, nebo s p_rotate vymění). Jen vlastník, ne u zamčené mapy.
create or replace function public.map_inbox_token(p_map uuid, p_rotate boolean default false)
returns text language plpgsql security definer set search_path = '' as $$
declare tk text;
begin
  if public.map_role(p_map) is distinct from 'owner' then raise exception 'Adresu mapy může nastavit jen vlastník.' using errcode = '42501'; end if;
  if exists (select 1 from public.maps m where m.id = p_map and m.data ? 'enc') then raise exception 'Zamčená mapa e-maily přijímat nemůže.'; end if;
  select token into tk from public.map_inbox where map_id = p_map;
  if tk is null or p_rotate then
    tk := left(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 24);
    insert into public.map_inbox (map_id, token) values (p_map, tk)
      on conflict (map_id) do update set token = excluded.token, created_at = now();
  end if;
  return tk;
end $$;
revoke all on function public.map_inbox_token(uuid, boolean) from public, anon;
grant execute on function public.map_inbox_token(uuid, boolean) to authenticated;

-- Zjištění adresy bez jejího vytvoření (null = adresa vypnutá). Jen vlastník.
create or replace function public.map_inbox_get(p_map uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  if public.map_role(p_map) is distinct from 'owner' then return null; end if;
  return (select token from public.map_inbox where map_id = p_map);
end $$;
revoke all on function public.map_inbox_get(uuid) from public, anon;
grant execute on function public.map_inbox_get(uuid) to authenticated;

-- Vypnutí adresy (jen vlastník).
create or replace function public.map_inbox_disable(p_map uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.map_role(p_map) is distinct from 'owner' then raise exception 'Adresu mapy může vypnout jen vlastník.' using errcode = '42501'; end if;
  delete from public.map_inbox where map_id = p_map;
end $$;
revoke all on function public.map_inbox_disable(uuid) from public, anon;
grant execute on function public.map_inbox_disable(uuid) to authenticated;

-- Převzetí čekajících e-mailů do mapy (vlastník nebo editor): vrátí je a smaže.
create or replace function public.take_inbox_items(p_map uuid)
returns table (id uuid, subject text, body text, from_email text, received_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare r text;
begin
  r := public.map_role(p_map);
  if r is null or r = 'viewer' then raise exception 'Mapu nemůžeš upravovat.' using errcode = '42501'; end if;
  return query delete from public.map_inbox_items i where i.map_id = p_map
    returning i.id, i.subject, i.body, i.from_email, i.received_at;
end $$;
revoke all on function public.take_inbox_items(uuid) from public, anon;
grant execute on function public.take_inbox_items(uuid) to authenticated;

-- Počty čekajících e-mailů pro dlaždice na úvodní stránce (jen mapy, ke kterým má uživatel přístup).
create or replace function public.inbox_counts()
returns table (map_id uuid, pending int) language sql stable security definer set search_path = '' as $$
  select i.map_id, count(*)::int from public.map_inbox_items i
   where public.map_role(i.map_id) is not null group by i.map_id
$$;
revoke all on function public.inbox_counts() from public, anon;
grant execute on function public.inbox_counts() to authenticated;

-- Příjem e-mailu (volá jen serverová funkce se service role). Výsledek:
-- ok | unknown (neznámá adresa) | sender (odesílatel nemá k mapě právo úprav) | locked | full | dup
create or replace function public.inbox_accept(p_token text, p_from text, p_subject text, p_body text, p_message_id text)
returns text language plpgsql security definer set search_path = '' as $$
declare mid uuid; mdata jsonb; owner uuid; sender text := lower(trim(coalesce(p_from, '')));
begin
  select ib.map_id, m.data, m.owner_id into mid, mdata, owner
    from public.map_inbox ib join public.maps m on m.id = ib.map_id where ib.token = lower(trim(p_token));
  if mid is null then return 'unknown'; end if;
  if mdata ? 'enc' then return 'locked'; end if;
  -- Odesílatel musí být vlastník mapy nebo aktivní editor sdílené mapy (podle e-mailu účtu).
  if not exists (
    select 1 from public.profiles p where p.id = owner and lower(p.email) = sender and not p.disabled
    union all
    select 1 from public.map_shares s join public.profiles p on p.id = s.user_id
     where s.map_id = mid and s.role = 'editor' and lower(p.email) = sender and not p.disabled
  ) then return 'sender'; end if;
  if (select count(*) from public.map_inbox_items where map_id = mid) >= 200 then return 'full'; end if;
  if p_message_id is not null and exists (select 1 from public.map_inbox_items where message_id = left(p_message_id, 300)) then return 'dup'; end if;
  insert into public.map_inbox_items (map_id, subject, body, from_email, message_id)
    values (mid, left(coalesce(nullif(trim(p_subject), ''), '(bez předmětu)'), 200), left(coalesce(p_body, ''), 20000), left(sender, 320), left(p_message_id, 300));
  return 'ok';
end $$;
revoke all on function public.inbox_accept(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.inbox_accept(text, text, text, text, text) to service_role;

-- Nepřevzaté e-maily se po 30 dnech mažou (stejně jako je drží Resend).
create or replace function public.inbox_cleanup() returns trigger language plpgsql security definer set search_path = '' as $$
begin delete from public.map_inbox_items where received_at < now() - interval '30 days'; return null; end $$;
drop trigger if exists map_inbox_items_cleanup on public.map_inbox_items;
create trigger map_inbox_items_cleanup after insert on public.map_inbox_items for each statement execute function public.inbox_cleanup();
