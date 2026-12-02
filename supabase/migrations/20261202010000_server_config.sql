-- Konfigurace serveru bez ručního zadávání tajemství:
-- šifrovací klíč API klíčů se vygeneruje přímo v databázi do Supabase Vault (nikdo ho nevidí),
-- povolená adresa webu je v privátní tabulce. Číst obojí smí jen serverová funkce (service_role).
-- Proměnné prostředí KEY_ENCRYPTION_SECRET / APP_ORIGIN / APP_URL mají přednost, pokud jsou nastavené.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.app_config (key text primary key, value text not null);

do $$ begin
  if not exists (select 1 from vault.secrets where name = 'mindbranch_kek') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'base64'), 'mindbranch_kek', 'Šifrovací klíč API klíčů uživatelů (AES-256-GCM)');
  end if;
end $$;

create or replace function public.get_server_config()
returns json language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'kek', (select decrypted_secret from vault.decrypted_secrets where name = 'mindbranch_kek' limit 1),
    'app_origin', (select value from private.app_config where key = 'app_origin'),
    'app_url', (select value from private.app_config where key = 'app_url'))
$$;
revoke all on function public.get_server_config() from public, anon, authenticated;
grant execute on function public.get_server_config() to service_role;

-- Registrace jen na pozvánku (pojistka nezávislá na nastavení Supabase Auth)
create or replace function public.enforce_invite_only()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.invited_at is null then
    raise exception 'Registrace je jen na pozvánku.';
  end if;
  return new;
end $$;
revoke all on function public.enforce_invite_only() from public, anon, authenticated;
drop trigger if exists invite_only on auth.users;
create trigger invite_only before insert on auth.users for each row execute function public.enforce_invite_only();

-- Adresu webu nastav po nasazení:
-- insert into private.app_config values ('app_origin','https://tvoje-adresa'),('app_url','https://tvoje-adresa')
--   on conflict (key) do update set value = excluded.value;
