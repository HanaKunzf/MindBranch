-- Ukázková mapa „Začínáme s MindBranch“ pro každý účet (generováno: node tools/sample-sql.mjs – neupravovat ručně).
-- Nový profil ji dostane triggerem, existující účty bez ní jednorázově na konci této migrace.

create or replace function private.mb_sample_template() returns jsonb
language sql immutable set search_path = '' as $tpl$ select '{"t":"Začínáme s MindBranch","c":[{"t":"1 · Základy","c":[{"t":"Klikni na mě a stiskni Tab → nové podtéma"},{"t":"Enter → téma na stejné úrovni"},{"t":"Dvojklik nebo F2 → přejmenovat"},{"t":"Přetáhni mě myší pod jiné téma"},{"t":"Delete smaže, Ctrl+Z vrátí"}]},{"t":"2 · Karta tématu","c":[{"t":"Rozbal mě šipkou – mám celý text","open":true,"desc":"Ke každému tématu můžeš připsat delší text, poznámky z porady nebo postup.\n\nV mapě je text sbalený, šipkou ho rozbalíš. Kliknutím na téma se vpravo otevře celá karta (na telefonu Domů → Karta)."},{"t":"Mám přílohu (odkaz)","desc":"Přílohou může být soubor do 50 MB (Word, PDF, foto, nahrávka) nebo odkaz na OneDrive či Google Disk.","files":[{"kind":"link","name":"Nápověda MindBranch","url":"https://github.com/HanaKunzf/MindBranch/blob/main/docs/01-uzivatelska-prirucka.md"}]},{"t":"Mám štítky – klikni na #návod","tags":["návod"],"desc":"Štítek přidáš v kartě (napiš a stiskni Enter). Kliknutím na štítek zvýrazníš všechna témata se stejným štítkem, filtr zrušíš křížkem nahoře."},{"t":"Ctrl + klik vybere víc témat najednou","desc":"Vybraným tématům pak v kartě nastavíš značky nebo štítky hromadně. Na telefonu: Domů → Vybrat více."}]},{"t":"3 · Úkoly a termíny","c":[{"t":"Zavolat dodavateli","priority":1,"progress":0,"due":1,"time":"14:00","dur":30,"who":"Já","tags":["obchod"]},{"t":"Připravit podklady","priority":1,"progress":50,"due":3,"time":"09:00","who":"Já","desc":"Důležité a naléhavé – v Matici je vlevo nahoře."},{"t":"Vyřídit e-maily","priority":3,"progress":0,"due":2},{"t":"Poslat nabídku","priority":2,"progress":50,"start":2,"due":5,"tags":["obchod"]},{"t":"Objednat materiál","priority":1,"progress":0,"due":12,"desc":"Důležité, ale zatím ne naléhavé – v Matici vpravo nahoře."},{"t":"Hotový úkol","priority":2,"progress":100,"due":-2},{"t":"Úkol bez termínu","priority":3,"tags":["nápad"]}]},{"t":"4 · Zobrazení","c":[{"t":"Kalendář – úkoly podle dní","desc":"Zobrazení → Kalendář. Přetažením úkolu na jiný den změníš termín, dole jsou úkoly bez termínu."},{"t":"Gantt – projekt v čase","desc":"Zobrazení → Gantt. Větev „5 · Ukázkový projekt: stěhování“ má fáze a úkoly se začátkem a koncem. Přetažením pruhu posuneš termín, tažením za okraj změníš délku."},{"t":"Časová osa – fáze po větvích","desc":"Zobrazení → Časová osa. Každá hlavní větev má svůj řádek s fázemi a milníky seřazenými podle data, podúkoly ukazuje Gantt."},{"t":"Priority a Stav úkolů – nástěnky","desc":"Přetažením mezi sloupci změníš prioritu nebo průběh."},{"t":"Matice: důležité × naléhavé","desc":"Důležité = priorita 1–2, naléhavé = termín do 7 dnů."},{"t":"Osnova – mapa jako seznam"}]},{"t":"5 · Ukázkový projekt: stěhování","c":[{"t":"Výběr bytu","start":-20,"due":-6,"progress":100,"c":[{"t":"Prohlídky bytů","start":-20,"due":-12,"progress":100,"who":"Já, partner"},{"t":"Podpis nájemní smlouvy","due":-6,"progress":100,"priority":1,"tags":["smlouvy"],"desc":"Milník – téma jen s termínem se v Ganttu ukáže jako ◆."}]},{"t":"Příprava","start":-3,"due":9,"progress":50,"priority":1,"c":[{"t":"Vytřídit věci a vyklidit sklep","start":-3,"due":2,"progress":50,"priority":2,"who":"Celá rodina","tags":["úklid"]},{"t":"Objednat stěhovací firmu","due":1,"time":"10:00","dur":30,"progress":0,"priority":1,"tags":["objednávky"],"desc":"Důležité a naléhavé – v Matici je vlevo nahoře."},{"t":"Nahlásit změnu adresy","start":3,"due":8,"progress":0,"priority":2,"desc":"Úřady, banka, pojišťovna, zaměstnavatel, pošta."},{"t":"Zabalit krabice","start":4,"due":9,"progress":0,"priority":2,"who":"Celá rodina"}]},{"t":"Stěhování","start":10,"due":11,"progress":0,"priority":1,"c":[{"t":"Stěhovací den","due":10,"time":"08:00","dur":480,"progress":0,"priority":1,"tags":["milník"]},{"t":"Předání starého bytu","due":11,"time":"15:00","dur":60,"progress":0,"priority":1,"tags":["smlouvy"]}]},{"t":"Zabydlení","start":12,"due":30,"progress":0,"priority":3,"c":[{"t":"Vybalit a zařídit kuchyň","start":12,"due":15,"progress":0,"priority":2},{"t":"Přepsat energie na sebe","due":14,"progress":0,"priority":2,"tags":["smlouvy"]},{"t":"Kolaudační večírek","due":30,"time":"18:00","dur":240,"progress":0,"priority":3,"tags":["oslava"]}]}]},{"t":"6 · AI s vlastním klíčem","c":[{"t":"Ulož si klíč: účet → Nastavení AI","priority":1},{"t":"Napiš téma do spodního pole"},{"t":"Karta AI: nápady, kroky, rizika"},{"t":"Mapa z nahrávky porady","desc":"AI → Z audia / videa. Nejdřív uvidíš odhad ceny a nic se nezpracuje, dokud nepotvrdíš."}]},{"t":"7 · Sdílení a další kroky","c":[{"t":"Sdílej mapu tlačítkem Sdílet nahoře","desc":"S uživateli MindBranch – úpravy nebo jen čtení, změny se ukazují živě. Pro ostatní můžeš vytvořit veřejný odkaz jen pro náhled."},{"t":"Logo vlevo nahoře → všechny mapy"},{"t":"Nová mapa, vložený text nebo import z MindManageru"},{"t":"Tuhle ukázku můžeš smazat"}]}]}'::jsonb $tpl$;

-- Rekurzivně převede šablonu na uzly mapy; due/start jsou posuny ve dnech od dneška.
create or replace function private.mb_sample_node(p_item jsonb, p_parent text, p_side text, inout p_nodes jsonb, out o_id text)
language plpgsql set search_path = '' as $$
declare v jsonb; k text; kids text[] := '{}'; cid text; it jsonb; i bigint; n int;
begin
  o_id := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  v := jsonb_build_object('id', o_id, 'text', p_item->>'t', 'parent', p_parent);
  if p_side is not null then v := v || jsonb_build_object('side', p_side); end if;
  for k in select jsonb_object_keys(p_item) loop
    if k in ('t', 'c') then continue; end if;
    if k in ('due', 'start') then v := v || jsonb_build_object(k, to_char(current_date + (p_item->>k)::int, 'YYYY-MM-DD'));
    else v := v || jsonb_build_object(k, p_item->k); end if;
  end loop;
  n := coalesce(jsonb_array_length(p_item->'c'), 0);
  for it, i in select e, o from jsonb_array_elements(coalesce(p_item->'c', '[]'::jsonb)) with ordinality as t(e, o) loop
    select r.p_nodes, r.o_id into p_nodes, cid
      from private.mb_sample_node(it, o_id, case when p_parent is null then (case when i <= ceil(n / 2.0) then 'r' else 'l' end) end, p_nodes) r;
    kids := kids || cid;
  end loop;
  p_nodes := p_nodes || jsonb_build_object(o_id, v || jsonb_build_object('children', to_jsonb(kids)));
end $$;

create or replace function public.create_sample_map(p_user uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r record; mid uuid := gen_random_uuid();
begin
  select * into r from private.mb_sample_node(private.mb_sample_template(), null, null, '{}'::jsonb);
  insert into public.maps (id, owner_id, title, description, icon, layout, data)
    values (mid, p_user, 'Začínáme s MindBranch', 'Ukázková mapa na zkoušení všech funkcí a zobrazení. Klidně ji měň, rozbij nebo smaž – nic se nestane.', 'bulb', 'map', jsonb_build_object('root', r.o_id, 'nodes', r.p_nodes));
  update public.profiles set prefs = coalesce(prefs, '{}'::jsonb) || '{"sampleSeeded": true}'::jsonb where id = p_user;
  return mid;
end $$;
revoke all on function public.create_sample_map(uuid) from public, anon, authenticated;

-- Nový profil → ukázková mapa. Chyba ukázky nesmí zablokovat vznik účtu (pozvánku).
create or replace function private.mb_profile_sample() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin perform public.create_sample_map(new.id); exception when others then null; end;
  return new;
end $$;
drop trigger if exists profiles_sample_map on public.profiles;
create trigger profiles_sample_map after insert on public.profiles for each row execute function private.mb_profile_sample();

-- Jednorázově: existující účty, které ukázku nemají.
select public.create_sample_map(p.id) from public.profiles p
 where not exists (select 1 from public.maps m where m.owner_id = p.id and m.title = 'Začínáme s MindBranch');
