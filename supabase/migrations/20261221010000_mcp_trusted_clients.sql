-- MCP a dvoufázové ověření: OAuth tokeny od Supabase mají aal1, takže je mfa_ok() u účtu s 2FA odmítne.
-- Uživatel proto může konkrétní připojenou aplikaci (OAuth klienta) výslovně povolit – jen v relaci aplikace
-- ověřené kódem (aal2), nikdy tokenem samotné aplikace. mfa_ok() pak uzná token s client_id z tohoto seznamu.
-- Kdo zná jen heslo (aal1), seznam nezmění; jeho vlastní schválená aplikace má jiné client_id a neprojde.

create table if not exists public.mcp_trusted_clients (
  user_id    uuid not null references auth.users (id) on delete cascade,
  client_id  text not null check (client_id ~ '^[A-Za-z0-9._:-]{1,100}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, client_id)
);
alter table public.mcp_trusted_clients enable row level security;
revoke all on public.mcp_trusted_clients from anon, authenticated;
-- Žádné politiky: čte a mění se jen přes funkce níže.

-- Relace aplikace (bez client_id) ověřená podle pravidel účtu: aktivní účet a při 2FA úroveň aal2.
create or replace function private.mb_app_session_ok() returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
     and coalesce(auth.jwt() ->> 'client_id', '') = ''
     and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
     and exists (select 1 from public.profiles p where p.id = auth.uid() and not p.disabled)
$$;
revoke all on function private.mb_app_session_ok() from public, anon, authenticated;

create or replace function public.mfa_ok()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
      or (coalesce(auth.jwt() ->> 'client_id', '') <> ''
          and exists (select 1 from public.mcp_trusted_clients t
                      where t.user_id = auth.uid() and t.client_id = auth.jwt() ->> 'client_id'))
$$;
revoke all on function public.mfa_ok() from public, anon;
grant execute on function public.mfa_ok() to authenticated;

-- Seznam povolených klientů (jen pro relaci aplikace; token aplikace ho neuvidí ani nezmění)
create or replace function public.my_mcp_trusted_clients()
returns setof text language sql stable security definer set search_path = '' as $$
  select t.client_id from public.mcp_trusted_clients t
  where t.user_id = auth.uid() and private.mb_app_session_ok()
  order by t.created_at
$$;
revoke all on function public.my_mcp_trusted_clients() from public, anon;
grant execute on function public.my_mcp_trusted_clients() to authenticated;

create or replace function public.set_mcp_trusted_client(p_client text, p_on boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not private.mb_app_session_ok() then
    raise exception 'Povolit aplikaci jde jen v MindBranch po přihlášení s kódem z ověřovací aplikace.' using errcode = '42501';
  end if;
  if p_client is null or p_client !~ '^[A-Za-z0-9._:-]{1,100}$' then raise exception 'Neplatné ID aplikace.'; end if;
  if p_on then
    if (select count(*) from public.mcp_trusted_clients t where t.user_id = auth.uid()) >= 10 then
      raise exception 'Povolit jde nejvýš 10 aplikací.';
    end if;
    insert into public.mcp_trusted_clients (user_id, client_id) values (auth.uid(), p_client) on conflict do nothing;
  else
    delete from public.mcp_trusted_clients t where t.user_id = auth.uid() and t.client_id = p_client;
  end if;
  return p_on;
end $$;
revoke all on function public.set_mcp_trusted_client(text, boolean) from public, anon;
grant execute on function public.set_mcp_trusted_client(text, boolean) to authenticated;
