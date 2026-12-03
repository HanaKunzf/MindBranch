-- Popis a ikona mapy pro úvodní stránku s dlaždicemi (pravidla RLS se nemění)
alter table public.maps
  add column if not exists description text not null default '' check (char_length(description) <= 500),
  add column if not exists icon text not null default 'map' check (icon ~ '^[a-z]{1,20}$');
