-- Oprava: Supabase při pozvánce nejdřív vloží uživatele a invited_at doplní až v téže transakci.
-- Kontrola proto běží až při potvrzení transakce (deferred constraint trigger).
create or replace function public.enforce_invite_only()
returns trigger language plpgsql security definer set search_path = '' as $$
declare inv timestamptz;
begin
  select u.invited_at into inv from auth.users u where u.id = new.id;
  if found and inv is null then
    raise exception 'Registrace je jen na pozvánku.';
  end if;
  return null;
end $$;
revoke all on function public.enforce_invite_only() from public, anon, authenticated;
drop trigger if exists invite_only on auth.users;
create constraint trigger invite_only after insert on auth.users
  deferrable initially deferred for each row execute function public.enforce_invite_only();
