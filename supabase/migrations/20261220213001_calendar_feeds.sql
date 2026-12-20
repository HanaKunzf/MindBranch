-- Odběr kalendáře (iCal): každý uživatel má nejvýš 1 tajný odkaz na termíny ze svých map.
-- V DB je jen SHA-256 otisk tokenu. Tabulku čte a zapisuje jen serverová funkce „calendar“ (service role).

create table if not exists public.calendar_feeds (
  user_id uuid primary key references auth.users (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

alter table public.calendar_feeds enable row level security;
-- Žádné politiky: klient (anon, authenticated) k tabulce nemá přístup.
revoke all on public.calendar_feeds from anon, authenticated;

-- Témata s termínem z map, které uživatel vlastní nebo má sdílené.
-- Okno: 60 dní zpět až 400 dní dopředu, nejvýš 1000 položek. Hotová (100 %) se vynechávají.
-- Popis karty jde do textu události (nejvýš 8000 znaků).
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
         (n.value->>'due')::date,
         case when n.value->>'time' ~ '^\d{2}:\d{2}$' then n.value->>'time' end,
         case when n.value->>'dur' ~ '^\d{1,5}$' then (n.value->>'dur')::int end,
         coalesce(case when n.value->>'progress' ~ '^\d{1,3}$' then (n.value->>'progress')::int end, 0)
  from public.maps m
  cross join lateral jsonb_each(coalesce(m.data->'nodes', '{}'::jsonb)) n
  where (m.owner_id = p_user
         or exists (select 1 from public.map_shares s where s.map_id = m.id and s.user_id = p_user))
    and n.value->>'due' ~ '^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$'
    and (n.value->>'due')::date between current_date - 60 and current_date + 400
    and coalesce(case when n.value->>'progress' ~ '^\d{1,3}$' then (n.value->>'progress')::int end, 0) < 100
  order by 6, 7 nulls first
  limit 1000
$$;

revoke all on function public.calendar_items(uuid) from public, anon, authenticated;
grant execute on function public.calendar_items(uuid) to service_role;
