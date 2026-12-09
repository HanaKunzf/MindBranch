-- Další ověřené e-maily účtu. Slouží jen jako povolení odesílatelé pro E-mail do mapy (ne k přihlášení).
-- Přidání a ověření obstarává serverová funkce public (add-email, verify-email); prohlížeč tabulku nečte.

create table if not exists public.account_emails (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  email         text not null check (email = lower(email) and char_length(email) <= 200 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$'),
  verified_at   timestamptz,
  token_hash    text,
  token_expires timestamptz,
  sent_at       timestamptz,
  created_at    timestamptz not null default now(),
  unique (user_id, email)
);
-- Ověřenou adresu může mít jen jeden účet.
create unique index if not exists account_emails_verified on public.account_emails (email) where verified_at is not null;
create index if not exists account_emails_token on public.account_emails (token_hash) where token_hash is not null;
alter table public.account_emails enable row level security;
revoke all on public.account_emails from anon, authenticated;

-- Seznam mých dalších e-mailů (bez tokenů).
create or replace function public.my_account_emails()
returns table (id uuid, email text, verified_at timestamptz, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select e.id, e.email, e.verified_at, e.created_at from public.account_emails e where e.user_id = auth.uid() order by e.created_at
$$;
revoke all on function public.my_account_emails() from public, anon;
grant execute on function public.my_account_emails() to authenticated;

-- Odebrání adresy (jen vlastní).
create or replace function public.remove_account_email(p_id uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.account_emails where id = p_id and user_id = auth.uid()
$$;
revoke all on function public.remove_account_email(uuid) from public, anon;
grant execute on function public.remove_account_email(uuid) to authenticated;

-- Ověření tokenem (volá jen serverová funkce): ok | expired | invalid | taken (mezitím ověřil jiný účet).
create or replace function public.verify_account_email(p_hash text)
returns text language plpgsql security definer set search_path = '' as $$
declare r public.account_emails;
begin
  select * into r from public.account_emails where token_hash = p_hash;
  if r.id is null then return 'invalid'; end if;
  if r.token_expires < now() then return 'expired'; end if;
  if exists (select 1 from public.account_emails x where x.email = r.email and x.verified_at is not null and x.user_id <> r.user_id)
     or exists (select 1 from public.profiles p where lower(p.email) = r.email and p.id <> r.user_id) then return 'taken'; end if;
  update public.account_emails set verified_at = now(), token_hash = null, token_expires = null where id = r.id;
  return 'ok';
end $$;
revoke all on function public.verify_account_email(text) from public, anon, authenticated;
grant execute on function public.verify_account_email(text) to service_role;

-- E-mail do mapy: odesílatel může být hlavní e-mail nebo ověřený další e-mail vlastníka či aktivního editora mapy.
create or replace function public.inbox_accept(p_token text, p_from text, p_subject text, p_body text, p_message_id text)
returns text language plpgsql security definer set search_path = '' as $$
declare mid uuid; mdata jsonb; owner uuid; sender text := lower(trim(coalesce(p_from, '')));
begin
  select ib.map_id, m.data, m.owner_id into mid, mdata, owner
    from public.map_inbox ib join public.maps m on m.id = ib.map_id where ib.token = lower(trim(p_token));
  if mid is null then return 'unknown'; end if;
  if mdata ? 'enc' then return 'locked'; end if;
  if sender = '' or not exists (
    select 1 from public.profiles p
     where not p.disabled
       and (p.id = owner or exists (select 1 from public.map_shares s where s.map_id = mid and s.user_id = p.id and s.role = 'editor'))
       and (lower(p.email) = sender or exists (select 1 from public.account_emails e where e.user_id = p.id and e.email = sender and e.verified_at is not null))
  ) then return 'sender'; end if;
  if (select count(*) from public.map_inbox_items where map_id = mid) >= 200 then return 'full'; end if;
  if p_message_id is not null and exists (select 1 from public.map_inbox_items where message_id = left(p_message_id, 300)) then return 'dup'; end if;
  insert into public.map_inbox_items (map_id, subject, body, from_email, message_id)
    values (mid, left(coalesce(nullif(trim(p_subject), ''), '(bez předmětu)'), 200), left(coalesce(p_body, ''), 20000), left(sender, 320), left(p_message_id, 300));
  return 'ok';
end $$;
revoke all on function public.inbox_accept(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.inbox_accept(text, text, text, text, text) to service_role;
