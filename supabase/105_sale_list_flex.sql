-- EFEL · 105 · Λίστα πώλησης: ευέλικτος ρυθμός (Billy 16/12, 23:52: «να μην πατήσουν τελείωσα πριν πάρουν προτάσεις»)
-- · Με ανοιχτή αγορά οι προτάσεις έρχονται πολύ πιο γρήγορα: 8% ανά tick (περίπου μία κάθε 3 ώρες), 3 ώρες κενό για τον
--   ίδιο παίκτη αντί για 24, και το εβδομαδιαίο όριο μετρά μόνο από το άνοιγμα της αγοράς.
-- · Κουμπί «Ζήτα πρόταση τώρα»: ο manager ζητά αμέσως πρόταση αυτόματου για παίκτη της λίστας του, μία φορά ανά παίκτη
--   σε κάθε ανοιχτή αγορά (ή μία φορά τη μέρα με κλειστή). Έτσι δεν περιμένει την τύχη πριν πατήσει «Ολοκλήρωσα».
insert into config(key, value) values ('list_offer_tick_open_pct', '8'::jsonb) on conflict (key) do nothing;

-- Μία πρόταση (ή δύο, αν ενδιαφερθεί και δεύτερος) για έναν παίκτη της λίστας
create or replace function public.efel_list_make(p_player bigint, p_reason text default null) returns int
language plpgsql security definer set search_path to 'public' as $function$
declare r record; a record; k2 int := 0; v int; fp int; capv int; g int; rival boolean; p2 numeric; bd text; zn text; note text;
begin
  select s.player_id, s.club_id, p.price, p.ovr, grp(p.pos) as z, p.name, coalesce(fm.pct, 0) as fp into r
    from sale_list s join roster ro on ro.player_id = s.player_id and ro.club_id = s.club_id
    join players p on p.id = s.player_id
    left join efel_form_all() fm on fm.player_id = s.player_id and fm.club_id = s.club_id
   where s.player_id = p_player;
  if r.player_id is null then return 0; end if;
  if exists (select 1 from offers x where x.player_id = p_player and x.status in ('open', 'agreed')) then return 0; end if;
  fp := least(r.fp, coalesce(cfg_int('form_max_pct'), 25));
  v := (r.price * (1 + fp / 100.0))::int;
  select string_agg(x.badge, ',') into bd from efel_player_badges() x where x.player_id = r.player_id and x.club_id = r.club_id;
  bd := coalesce(bd, '');
  p2 := 0.08 + 0.12 * fp / 25.0
        + case when bd ~ '(^|,)(boot|glove|wall|maestro|golden_ball|cupboot)(,|$)' then 0.15
               when bd ~ '(boot|glove|wall|maestro)2' then 0.10
               when bd ~ '(boot|glove|wall|maestro)3' then 0.05 else 0 end;
  rival := random() < p2;
  zn := case r.z when 'GK' then 'τερματοφύλακες' when 'DEF' then 'αμυντικούς' when 'MID' then 'μέσους' else 'επιθετικούς' end;
  for a in
    select c.id, c.name,
           ((select count(*) from roster rr join players pp on pp.id = rr.player_id where rr.club_id = c.id and grp(pp.pos) = r.z)
              < ('{"GK":2,"DEF":8,"MID":8,"FWD":7}'::jsonb ->> r.z)::int
            or r.ovr > coalesce((select min(pp.ovr) from roster rr join players pp on pp.id = rr.player_id where rr.club_id = c.id and grp(pp.pos) = r.z), 0)) as needy
      from clubs c where c.is_auto order by 3 desc, random()
  loop
    g := (ceil(v * ((case when k2 = 0 then 0.85 else 0.90 end) + random() * 0.03) / 1000) * 1000)::int;
    continue when efel_check_add(a.id, r.player_id, g) <> '';
    capv := (floor(v * (case when rival then 1.30 when a.needy then 1.10 else 0.97 end) / 1000) * 1000)::int;
    note := format('Η %s είδε τον %s στη λίστα πώλησης%s.', a.name, r.name,
              case when a.needy then ' και τον χρειάζεται στους ' || zn else '' end)
            || case when rival then ' Για τον ίδιο παίκτη ενδιαφέρεται και άλλος σύλλογος.' else '' end
            || case when fp > 0 then format(' Είναι σε φόρμα: η αξία του μετρά +%s%%.', fp) else '' end;
    insert into offers(from_club, to_club, player_id, gp, swap_player, expires_at, note, turn, history)
    values (a.id, r.club_id, r.player_id, g, null, now() + make_interval(hours => cfg_int('offer_hours')::int), note, r.club_id,
            jsonb_build_array(jsonb_build_object('by', a.id, 'gp', g, 'swap', null, 'ts', now(), 'form', fp, 'list', true, 'cap', capv,
                                                 'req', p_reason is not null)));
    k2 := k2 + 1;
    exit when k2 >= case when rival then 2 else 1 end;
  end loop;
  return k2;
end $function$;

-- Ο κύκλος κάθε 15 λεπτών: πιο γρήγορος με ανοιχτή αγορά
create or replace function public.efel_list_market() returns int
language plpgsql security definer set search_path to 'public' as $function$
declare r record; k int := 0; wo boolean := coalesce((cfg('window_open') #>> '{}')::boolean, false); ws timestamptz;
        tick numeric; gap interval;
begin
  delete from sale_list s where not exists (select 1 from roster ro where ro.player_id = s.player_id and ro.club_id = s.club_id);
  -- πότε άνοιξε η τρέχουσα αγορά (σημειώνεται εδώ, με ακρίβεια ενός tick)
  if wo and cfg('list_window_at') is null then
    insert into config(key, value) values ('list_window_at', to_jsonb(now())) on conflict (key) do update set value = excluded.value;
  elsif not wo and cfg('list_window_at') is not null then
    delete from config where key = 'list_window_at';
  end if;
  if (cfg('phase') #>> '{}') <> 'season' then return 0; end if;
  ws := case when wo then greatest(now() - interval '7 days', coalesce((cfg('list_window_at') #>> '{}')::timestamptz, now())) else now() - interval '7 days' end;
  tick := case when wo then coalesce((cfg('list_offer_tick_open_pct') #>> '{}')::numeric, 8) else coalesce((cfg('list_offer_tick_pct') #>> '{}')::numeric, 1.25) end / 100.0;
  gap := case when wo then interval '3 hours' else interval '24 hours' end;
  for r in
    select s.player_id, s.club_id from sale_list s join roster ro on ro.player_id = s.player_id and ro.club_id = s.club_id
      join clubs c on c.id = s.club_id
     where not c.is_auto and ro.activation = 'active'
       and not exists (select 1 from offers x where x.player_id = s.player_id and x.status in ('open', 'agreed'))
       and not exists (select 1 from offers x where x.player_id = s.player_id and x.history->0->>'list' = 'true' and x.created_at > now() - gap)
     order by random()
  loop
    continue when random() > tick;
    continue when (select count(*) from offers x where x.to_club = r.club_id and x.history->0->>'list' = 'true'
                     and coalesce(x.history->0->>'req', 'false') <> 'true' and x.created_at > ws)
                  >= least(5, 1 + (select count(*) from sale_list where club_id = r.club_id));
    k := k + efel_list_make(r.player_id);
  end loop;
  return k;
end $function$;

-- «Ζήτα πρόταση τώρα»
create or replace function public.efel_list_request(p_player bigint) returns int
language plpgsql security definer set search_path to 'public' as $function$
declare c int := efel_require_club(); wo boolean := coalesce((cfg('window_open') #>> '{}')::boolean, false); since timestamptz; n int;
begin
  perform efel_lock_clubs(array[c]);
  if not exists (select 1 from sale_list s join roster r on r.player_id = s.player_id and r.club_id = s.club_id where s.player_id = p_player and s.club_id = c) then
    raise exception 'Ο παίκτης δεν είναι στη λίστα πώλησής σου.'; end if;
  if (cfg('phase') #>> '{}') <> 'season' then raise exception 'Οι προτάσεις της λίστας γίνονται μέσα στη σεζόν.'; end if;
  if exists (select 1 from offers x where x.player_id = p_player and x.status in ('open', 'agreed')) then
    raise exception 'Για τον παίκτη υπάρχει ήδη πρόταση ή προσυμφωνία.'; end if;
  since := case when wo then coalesce((cfg('list_window_at') #>> '{}')::timestamptz, now() - interval '3 days') else now() - interval '24 hours' end;
  if exists (select 1 from offers x where x.player_id = p_player and x.history->0->>'req' = 'true' and x.created_at >= since) then
    raise exception '%', case when wo then 'Έχεις ήδη ζητήσει πρόταση για αυτόν σε αυτή τη μεταγραφική.' else 'Έχεις ήδη ζητήσει πρόταση για αυτόν τις τελευταίες 24 ώρες.' end; end if;
  n := efel_list_make(p_player, 'request');
  if n = 0 then raise exception 'Κανένας αυτόματος σύλλογος δεν μπορεί να τον πάρει αυτή τη στιγμή (ταμείο ή θέσεις). Δοκίμασε αργότερα.'; end if;
  perform efel_log('list_request', jsonb_build_object('player', p_player, 'offers', n));
  return n;
end $function$;
revoke all on function public.efel_list_request(bigint) from public, anon;
grant execute on function public.efel_list_request(bigint) to authenticated;
