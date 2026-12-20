-- MCP connector (AI agent čte a upravuje mapy přes OAuth 2.1) + přehled termínů ze všech map.
-- Funkce „mcp“ běží pod tokenem uživatele (anon klíč + JWT), nikdy pod service role: platí RLS a map_role().
-- 1) mcp_audit – každý zápis agenta: stav dotčených témat před a po (vrácení změny, dohledání kdo/co/kdy).
-- 2) mcp_apply_patch – zápis po tématech + záznam do auditu v jedné transakci.
-- 3) my_deadlines – termíny ze všech map, které uživatel vidí (úvodní stránka → Kalendář, nástroj list_deadlines).

-- ---------- 1) audit ----------
create table if not exists public.mcp_audit (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id  text,                                   -- OAuth klient (auth.jwt() ->> 'client_id'), null = přímé přihlášení
  map_id     uuid not null references public.maps (id) on delete cascade,
  tool       text not null check (tool ~ '^[a-z_]{1,40}$'),
  summary    text not null default '' check (char_length(summary) <= 500),
  before     jsonb not null default '{}'::jsonb,     -- {id: téma | null}, null = téma předtím neexistovalo
  after      jsonb not null default '{}'::jsonb,     -- {id: téma | null}, null = téma bylo smazáno
  undone_at  timestamptz,
  created_at timestamptz not null default now(),
  check (pg_column_size(before) + pg_column_size(after) < 4000000)
);
create index if not exists mcp_audit_user_created on public.mcp_audit (user_id, created_at desc);
create index if not exists mcp_audit_map on public.mcp_audit (map_id, created_at desc);
alter table public.mcp_audit enable row level security;
revoke all on public.mcp_audit from anon, authenticated;
grant select on public.mcp_audit to authenticated;
drop policy if exists mcp_audit_select_own on public.mcp_audit;
create policy mcp_audit_select_own on public.mcp_audit for select to authenticated
  using (user_id = auth.uid() and public.is_active());
-- Zápis jen přes mcp_apply_patch / mcp_mark_undone (security definer), žádná insert/update/delete politika.

-- ---------- 2) zápis po tématech s auditem ----------
create or replace function public.mcp_apply_patch(
  p_map uuid, p_upserts jsonb, p_deletes text[], p_tool text, p_summary text, p_before jsonb, p_after jsonb)
returns table (updated_at timestamptz, audit_id bigint)
language plpgsql security definer set search_path = '' as $$
declare t timestamptz; a bigint;
begin
  if not public.is_active() then raise exception 'Účet není aktivní nebo chybí dvoufázové ověření.' using errcode = '42501'; end if;
  if exists (select 1 from public.maps m where m.id = p_map and m.data ? 'enc') then
    raise exception 'Mapa je zamčená heslem, agent ji nemůže upravovat.' using errcode = '42501';
  end if;
  if jsonb_typeof(coalesce(p_before, '{}'::jsonb)) <> 'object' or jsonb_typeof(coalesce(p_after, '{}'::jsonb)) <> 'object' then
    raise exception 'Neplatná data.';
  end if;
  -- apply_map_patch ověří roli (owner / editor) a sloučí témata
  t := public.apply_map_patch(p_map, p_upserts, p_deletes, '{}'::jsonb);
  if t is null then raise exception 'Mapa neexistuje.' using errcode = 'P0002'; end if;
  insert into public.mcp_audit (user_id, client_id, map_id, tool, summary, before, after)
  values (auth.uid(), left(auth.jwt() ->> 'client_id', 100), p_map, p_tool, left(coalesce(p_summary, ''), 500),
          coalesce(p_before, '{}'::jsonb), coalesce(p_after, '{}'::jsonb))
  returning id into a;
  -- úklid: audit se drží 90 dní
  delete from public.mcp_audit x where x.user_id = auth.uid() and x.created_at < now() - interval '90 days';
  return query select t, a;
end $$;
revoke all on function public.mcp_apply_patch(uuid, jsonb, text[], text, text, jsonb, jsonb) from public, anon;
grant execute on function public.mcp_apply_patch(uuid, jsonb, text[], text, text, jsonb, jsonb) to authenticated;

create or replace function public.mcp_mark_undone(p_id bigint)
returns void language sql security definer set search_path = '' as $$
  update public.mcp_audit set undone_at = now()
  where id = p_id and user_id = auth.uid() and undone_at is null and public.is_active()
$$;
revoke all on function public.mcp_mark_undone(bigint) from public, anon;
grant execute on function public.mcp_mark_undone(bigint) to authenticated;

-- ---------- 3) termíny ze všech map ----------
-- Bezpečný převod data: neplatné datum (např. 2027-02-31 z importu) vrátí null místo chyby celého dotazu.
create schema if not exists private;
create or replace function private.mb_date(p text) returns date language plpgsql immutable set search_path = '' as $$
begin
  if p is null or p !~ '^\d{4}-\d{2}-\d{2}$' then return null; end if;
  return p::date;
exception when others then return null;
end $$;
revoke all on function private.mb_date(text) from public, anon, authenticated;

-- Vlastní a sdílené mapy (role přes map_role, tj. i kontrola 2FA a blokace). Zamčené mapy server nepřečte, vynechá je.
create or replace function public.my_deadlines(p_from date default null, p_to date default null, p_shared boolean default true)
returns table (
  map_id uuid, map_title text, map_icon text, role text,
  node_id text, "text" text, start date, due date, "time" text, dur integer,
  progress integer, priority integer, who text
)
language sql stable security definer set search_path = '' as $$
  with ms as (
    select m.id, m.title, m.icon, m.data, public.map_role(m.id) as r
    from public.maps m
    where public.is_active()
      and not (m.data ? 'enc')
      and (m.owner_id = auth.uid()
           or (p_shared and exists (select 1 from public.map_shares s where s.map_id = m.id and s.user_id = auth.uid())))
  )
  select ms.id, ms.title, ms.icon, ms.r, n.key,
         left(coalesce(n.value->>'text', ''), 300),
         private.mb_date(n.value->>'start'),
         private.mb_date(n.value->>'due'),
         case when n.value->>'time' ~ '^\d{2}:\d{2}$' then n.value->>'time' end,
         case when n.value->>'dur' ~ '^\d{1,5}$' then (n.value->>'dur')::int end,
         coalesce(case when n.value->>'progress' ~ '^\d{1,3}$' then (n.value->>'progress')::int end, 0),
         case when n.value->>'priority' ~ '^[1-3]$' then (n.value->>'priority')::int end,
         left(nullif(n.value->>'who', ''), 40)
  from ms
  cross join lateral jsonb_each(coalesce(ms.data->'nodes', '{}'::jsonb)) n
  where ms.r is not null
    and private.mb_date(n.value->>'due') between coalesce(p_from, current_date - 366) and coalesce(p_to, current_date + 731)
  order by 8, 9 nulls first, 2
  limit 3000
$$;
revoke all on function public.my_deadlines(date, date, boolean) from public, anon;
grant execute on function public.my_deadlines(date, date, boolean) to authenticated;
