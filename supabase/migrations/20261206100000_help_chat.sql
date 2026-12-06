-- Asistent nápovědy: počítadlo dotazů (limity, náklady) a anonymní znění dotazů (zlepšování příručky).
-- Obě tabulky jsou jen pro serverovou funkci (service role); klienti k nim nemají přístup.

create table if not exists public.help_usage (
  id                 bigserial primary key,
  user_id            uuid not null references auth.users(id) on delete cascade,
  model              text,
  ok                 boolean not null default true,
  input_tokens       integer,
  output_tokens      integer,
  cache_read_tokens  integer,
  cache_write_tokens integer,
  created_at         timestamptz not null default now()
);
create index if not exists help_usage_user_time on public.help_usage (user_id, created_at desc);
create index if not exists help_usage_time on public.help_usage (created_at desc);
alter table public.help_usage enable row level security;
revoke all on public.help_usage from anon, authenticated;

-- Bez vazby na uživatele; mazání po 90 dnech
create table if not exists public.help_questions (
  id         bigserial primary key,
  q          text not null check (char_length(q) <= 800),
  created_at timestamptz not null default now()
);
alter table public.help_questions enable row level security;
revoke all on public.help_questions from anon, authenticated;

create or replace function private.mb_help_cleanup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.help_questions where created_at < now() - interval '90 days';
  delete from public.help_usage where created_at < now() - interval '400 days';
  return null;
end $$;
drop trigger if exists help_questions_cleanup on public.help_questions;
create trigger help_questions_cleanup after insert on public.help_questions for each statement execute function private.mb_help_cleanup();
