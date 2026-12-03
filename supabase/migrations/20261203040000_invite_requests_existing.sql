-- Záznam „e-mail už má účet“ (kvůli limitu: nejvýš jeden informační e-mail za 24 h na adresu).
alter table public.invite_requests drop constraint if exists invite_requests_status_check;
alter table public.invite_requests add constraint invite_requests_status_check check (status in ('pending','approved','rejected','existing'));
