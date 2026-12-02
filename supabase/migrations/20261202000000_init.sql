-- Mindmapa: schéma, pravidla přístupu (RLS) a úložiště příloh.
-- Princip: každý uživatel vidí a mění jen svá data. API klíče jsou šifrované
-- a prohlížeč k nim nemá žádný přístup (čte je jen serverová funkce se service role).

-- gen_random_uuid() je součástí Postgresu 13+

-- ---------- profily ----------
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  email        text,
  display_name text check (char_length(display_name) <= 80),
  role         text not null default 'member' check (role in ('admin','member')),
  disabled     boolean not null default false,
  prefs        jsonb not null default '{}'::jsonb check (pg_column_size(prefs) < 20000),
  created_at   timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- aktivní (nezablokovaný) přihlášený uživatel
create or replace function public.is_active()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and not p.disabled)
$$;
revoke all on function public.is_active() from public, anon;
grant execute on function public.is_active() to authenticated;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated
  using (id = auth.uid());
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid() and public.is_active()) with check (id = auth.uid());

-- uživatel smí měnit jen jméno a předvolby (ne roli ani blokaci)
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (display_name, prefs) on public.profiles to authenticated;

-- profil vznikne automaticky po přijetí pozvánky
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email) on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- ---------- mapy ----------
create table if not exists public.maps (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title      text not null default 'Nová mapa' check (char_length(title) <= 200),
  layout     text not null default 'map' check (layout in ('map','right','org')),
  data       jsonb not null default '{}'::jsonb check (pg_column_size(data) < 3000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists maps_owner_updated on public.maps (owner_id, updated_at desc);
alter table public.maps enable row level security;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = public as $$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists maps_touch on public.maps;
create trigger maps_touch before update on public.maps for each row execute function public.touch_updated_at();

drop policy if exists maps_select_own on public.maps;
create policy maps_select_own on public.maps for select to authenticated
  using (owner_id = auth.uid() and public.is_active());
drop policy if exists maps_insert_own on public.maps;
create policy maps_insert_own on public.maps for insert to authenticated
  with check (owner_id = auth.uid() and public.is_active());
drop policy if exists maps_update_own on public.maps;
create policy maps_update_own on public.maps for update to authenticated
  using (owner_id = auth.uid() and public.is_active()) with check (owner_id = auth.uid());
drop policy if exists maps_delete_own on public.maps;
create policy maps_delete_own on public.maps for delete to authenticated
  using (owner_id = auth.uid() and public.is_active());
revoke all on public.maps from anon;

-- ---------- šifrované API klíče (bez klientského přístupu) ----------
create table if not exists public.ai_keys (
  user_id    uuid not null references auth.users(id) on delete cascade,
  purpose    text not null check (purpose in ('chat','transcribe')),
  provider   text not null check (provider in ('anthropic','openai','gemini','mistral','compatible')),
  model      text not null check (char_length(model) <= 100),
  base_url   text check (base_url is null or base_url ~ '^https://'),
  cipher     text not null,
  iv         text not null,
  last4      text check (char_length(last4) <= 4),
  updated_at timestamptz not null default now(),
  primary key (user_id, purpose)
);
alter table public.ai_keys enable row level security;   -- žádné policy = žádný přístup
revoke all on public.ai_keys from anon, authenticated;

-- uživatel vidí jen metadata svých nastavení (nikdy klíč)
create or replace function public.get_my_ai_settings()
returns table (purpose text, provider text, model text, base_url text, last4 text, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select k.purpose, k.provider, k.model, k.base_url, k.last4, k.updated_at
  from public.ai_keys k where k.user_id = auth.uid() and public.is_active()
$$;
revoke all on function public.get_my_ai_settings() from public, anon;
grant execute on function public.get_my_ai_settings() to authenticated;

-- ---------- využití AI (zápis jen server) ----------
create table if not exists public.ai_usage (
  id            bigserial primary key,
  user_id       uuid not null references auth.users(id) on delete cascade,
  kind          text not null check (kind in ('chat','transcribe','test')),
  provider      text,
  model         text,
  input_tokens  integer,
  output_tokens integer,
  seconds       numeric,
  ok            boolean not null default true,
  created_at    timestamptz not null default now()
);
create index if not exists ai_usage_user_time on public.ai_usage (user_id, created_at desc);
alter table public.ai_usage enable row level security;
drop policy if exists ai_usage_select_own on public.ai_usage;
create policy ai_usage_select_own on public.ai_usage for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.ai_usage from anon, authenticated;
revoke all on public.ai_usage from anon;

-- ---------- úložiště příloh ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('attachments', 'attachments', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

drop policy if exists att_select_own on storage.objects;
create policy att_select_own on storage.objects for select to authenticated
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active());
drop policy if exists att_insert_own on storage.objects;
create policy att_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active());
drop policy if exists att_update_own on storage.objects;
create policy att_update_own on storage.objects for update to authenticated
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active())
  with check (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists att_delete_own on storage.objects;
create policy att_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active());
