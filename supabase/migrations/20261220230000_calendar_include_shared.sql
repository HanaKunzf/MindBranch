-- Odběr kalendáře: volba, jestli zahrnout i mapy, které uživateli někdo sdílí.
-- Výchozí hodnota true = beze změny pro stávající odkazy. Volbu čte přímo calendar_items,
-- takže funkce „calendar“ se nemění a nemusí se znovu nasazovat.
-- Nový odkaz (upsert v caldeps.ts) volbu zachová, zrušení odkazu ji smaže spolu s ním.

alter table public.calendar_feeds
  add column if not exists include_shared boolean not null default true;

-- Bezpečný převod data: neplatné datum (např. 2027-02-31 z importu) vrátí null místo chyby.
-- Oprava: původní calendar_items na takovém datu spadla a celý feed uživatele vracel chybu 500.
create schema if not exists private;
create or replace function private.mb_date(p text) returns date language plpgsql immutable set search_path = '' as $$
begin
  if p is null or p !~ '^\d{4}-\d{2}-\d{2}$' then return null; end if;
  return p::date;
exception when others then return null;
end $$;
revoke all on function private.mb_date(text) from public, anon, authenticated;

create or replace function public.calendar_items(p_user uuid)
returns table (
  map_id uuid,
  map_title text,
  node_id text,
  "text" text,
  "desc" text,
  due date,
  "time" text,
  dur integer,
  progress integer
)
language sql
stable
security definer
set search_path = public
as $$
  select m.id, m.title, n.key,
         left(coalesce(n.value->>'text', ''), 300),
         left(coalesce(n.value->>'desc', ''), 8000),
         private.mb_date(n.value->>'due'),
         case when n.value->>'time' ~ '^\d{2}:\d{2}$' then n.value->>'time' end,
         case when n.value->>'dur' ~ '^\d{1,5}$' then (n.value->>'dur')::int end,
         coalesce(case when n.value->>'progress' ~ '^\d{1,3}$' then (n.value->>'progress')::int end, 0)
  from public.maps m
  cross join lateral jsonb_each(coalesce(m.data->'nodes', '{}'::jsonb)) n
  where (m.owner_id = p_user
         or (coalesce((select f.include_shared from public.calendar_feeds f where f.user_id = p_user), true)
             and exists (select 1 from public.map_shares s where s.map_id = m.id and s.user_id = p_user)))
    and private.mb_date(n.value->>'due') between current_date - 60 and current_date + 400
    and coalesce(case when n.value->>'progress' ~ '^\d{1,3}$' then (n.value->>'progress')::int end, 0) < 100
  order by 6, 7 nulls first
  limit 1000
$$;

revoke all on function public.calendar_items(uuid) from public, anon, authenticated;
grant execute on function public.calendar_items(uuid) to service_role;

-- Aplikace: přečíst a změnit volbu u vlastního odkazu (null = odkaz neexistuje).
create or replace function public.my_calendar_include_shared()
returns boolean language sql stable security definer set search_path = '' as $$
  select f.include_shared from public.calendar_feeds f
  where f.user_id = auth.uid() and public.is_active()
$$;
revoke all on function public.my_calendar_include_shared() from public, anon;
grant execute on function public.my_calendar_include_shared() to authenticated;

create or replace function public.set_calendar_include_shared(p_value boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v boolean;
begin
  if p_value is null then raise exception 'Chybí hodnota.'; end if;
  if not public.is_active() then raise exception 'Přihlas se prosím znovu.'; end if;
  update public.calendar_feeds f set include_shared = p_value
  where f.user_id = auth.uid()
  returning f.include_shared into v;
  return v;
end
$$;
revoke all on function public.set_calendar_include_shared(boolean) from public, anon;
grant execute on function public.set_calendar_include_shared(boolean) to authenticated;
