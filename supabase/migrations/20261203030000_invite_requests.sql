-- Žádosti o pozvánku z veřejného webu. Klient k tabulce nemá přístup (RLS bez politik),
-- čte a zapisuje jen serverová funkce se service_role.
create table if not exists public.invite_requests (
  id          uuid primary key default gen_random_uuid(),
  email       text not null check (char_length(email) between 3 and 200),
  name        text not null default '' check (char_length(name) <= 100),
  note        text not null default '' check (char_length(note) <= 1000),
  status      text not null default 'pending' check (status in ('pending','approved','rejected')),
  token_hash  text not null,
  ip_hash     text,
  created_at  timestamptz not null default now(),
  decided_at  timestamptz,
  decided_by  uuid
);
create unique index if not exists invite_requests_pending_email on public.invite_requests (lower(email)) where status = 'pending';
create index if not exists invite_requests_ip on public.invite_requests (ip_hash, created_at);
alter table public.invite_requests enable row level security;
revoke all on public.invite_requests from anon, authenticated;
