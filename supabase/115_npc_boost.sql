-- EFEL · 115 · Πρόσθετες προτάσεις αυτόματων ως το κλείσιμο της μεσοπεριόδου (Billy 18/12, 00:56)
-- «Είναι μικρό το όριο»: κάθε manager παίρνει τουλάχιστον 3 προτάσεις, μία περίπου κάθε 8 ώρες από τώρα.
-- Nottingham (Ιπποκράτης) και Omonoia (Αντρέας), οι χαμηλοί της βαθμολογίας: 4 μέσα σε 17 ώρες, σε καλύτερες τιμές.
-- Ίδια λογική με τις κανονικές προτάσεις (παίκτης ενεργός, όχι πρόσφατη απόκτηση, όχι έκτακτος, ελάχιστα θέσης, ταμείο αυτόματου),
-- με ταβάνι διαπραγμάτευσης (history.cap). Λήγουν το αργότερο στο κλείσιμο της μεταγραφικής.
-- Δεν μετρούν στο εβδομαδιαίο όριο των 2 κανονικών προτάσεων (history.boost).

create table if not exists public.npc_boost (
  id bigserial primary key,
  club_id int not null references clubs(id),
  due_at timestamptz not null,
  generous boolean not null default false,
  until_at timestamptz not null,
  done_at timestamptz,
  offer_id bigint,
  note text
);
alter table public.npc_boost enable row level security;

create or replace function public.efel_npc_boost_make(p_club int, p_generous boolean, p_until timestamptz) returns bigint
language plpgsql security definer set search_path to 'public' as $function$
declare r record; a record; v int; g int; capv int; fp int; bp int; zn text; note text; oid bigint;
        cool int := coalesce(cfg_int('npc_cooldown_days'), 5);
begin
  for r in
    select rr.player_id, p.name, p.price, p.ovr, grp(p.pos) z, coalesce(fm.pct, 0) fpct
      from roster rr join players p on p.id = rr.player_id
      left join efel_form_all() fm on fm.player_id = rr.player_id and fm.club_id = rr.club_id
     where rr.club_id = p_club and rr.activation = 'active' and coalesce(rr.via, '') <> 'emergency'
       and p.price > 0
       and not efel_emergency_locked(rr.player_id, p_club)
       and efel_promised(rr.player_id) is null
       and not exists (select 1 from offers x where x.player_id = rr.player_id and x.status in ('open', 'agreed'))
       and not exists (select 1 from offers x join clubs xa on xa.id = x.from_club
                        where xa.is_auto and x.player_id = rr.player_id and x.to_club = p_club
                          and x.status in ('rejected', 'declined') and x.decided_at > now() - interval '3 days')
       and not exists (select 1 from transfer_sagas s where s.player_id = rr.player_id and s.status in ('open', 'deciding'))
       and (rr.acquired_at < now() - make_interval(days => cool)
            or coalesce(efel_club_nth_match_at(p_club, coalesce(cfg_int('npc_offer_matches'), 3)), '-infinity'::timestamptz) > rr.acquired_at)
       and efel_min_check(p_club, array[rr.player_id]) = ''
     order by power(random(), 1.0 / (1 + coalesce(fm.pct, 0) / 5.0)) desc
  loop
    fp := least(r.fpct, coalesce(cfg_int('form_max_pct'), 25));
    bp := efel_badge_premium(r.player_id, p_club);
    v := (r.price * (1 + (fp + bp) / 100.0))::int;
    g := (ceil(v * (case when p_generous then 1.10 + random() * 0.08 else 1.00 + random() * 0.08 end) / 500) * 500)::int;
    capv := (floor(v * (case when p_generous then 1.25 else 1.15 end) / 500) * 500)::int;
    zn := case r.z when 'GK' then 'τερματοφύλακες' when 'DEF' then 'αμυντικούς' when 'MID' then 'μέσους' else 'επιθετικούς' end;
    for a in
      select c.id, c.name,
             ((select count(*) from roster x join players pp on pp.id = x.player_id where x.club_id = c.id and grp(pp.pos) = r.z)
                < ('{"GK":2,"DEF":8,"MID":8,"FWD":7}'::jsonb ->> r.z)::int
              or r.ovr > coalesce((select min(pp.ovr) from roster x join players pp on pp.id = x.player_id where x.club_id = c.id and grp(pp.pos) = r.z), 0)) needy
        from clubs c where c.is_auto order by 3 desc, random()
    loop
      continue when efel_check_add(a.id, r.player_id, g) <> '';
      note := format('Η %s θέλει να κλείσει τον %s πριν τελειώσει η μεταγραφική%s.', a.name, r.name,
                case when a.needy then ' και τον χρειάζεται στους ' || zn else '' end)
              || case when fp > 0 then format(' Είναι σε φόρμα: η αξία του μετρά +%s%%.', fp) else '' end
              || case when bp > 0 then format(' Έχει διάκριση (%s): +%s%%.', efel_badge_premium_why(r.player_id, p_club), bp) else '' end;
      insert into offers(from_club, to_club, player_id, gp, swap_player, expires_at, note, turn, history)
      values (a.id, p_club, r.player_id, g, null,
              least(now() + make_interval(hours => coalesce(cfg_int('offer_hours'), 72)::int), p_until), note, p_club,
              jsonb_build_array(jsonb_build_object('by', a.id, 'gp', g, 'swap', null, 'ts', now(), 'form', fp, 'badge', bp,
                                                   'cap', capv, 'boost', true)))
      returning id into oid;
      return oid;
    end loop;
  end loop;
  return null;
end $function$;

create or replace function public.efel_npc_boost_tick() returns int
language plpgsql security definer set search_path to 'public' as $function$
declare b npc_boost; oid bigint; k int := 0;
begin
  if not coalesce((cfg('window_open') #>> '{}')::boolean, false) then return 0; end if;
  for b in select * from npc_boost where done_at is null and due_at <= now() and until_at > now() order by due_at for update skip locked loop
    begin
      oid := efel_npc_boost_make(b.club_id, b.generous, b.until_at);
    exception when others then
      perform efel_warn('npc_boost', sqlerrm); oid := null;
    end;
    if oid is not null then
      update npc_boost set done_at = now(), offer_id = oid where id = b.id;
      k := k + 1;
    else
      update npc_boost set note = 'Δεν βρέθηκε παίκτης ή αγοραστής · νέα προσπάθεια σε 15′' where id = b.id;
    end if;
  end loop;
  return k;
end $function$;
revoke all on function public.efel_npc_boost_make(int, boolean, timestamptz) from public, anon, authenticated;
revoke all on function public.efel_npc_boost_tick() from public, anon, authenticated;

-- Οι πρόσθετες δεν μετρούν στο εβδομαδιαίο όριο των κανονικών προτάσεων
do $do$ declare src text;
  a text := $a$coalesce(x.history->0->>'list', '') <> 'true'$a$;
  b text := $b$coalesce(x.history->0->>'list', '') <> 'true' and coalesce(x.history->0->>'boost', '') <> 'true'$b$;
begin
  select pg_get_functiondef('public.efel_auto_market'::regproc) into src;
  if position($k$'boost'$k$ in src) > 0 then return; end if;
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor auto_market 115'; end if;
  execute replace(src, a, b);
end $do$;

-- Πρόγραμμα 18/12 (ώρα Ελλάδας), όλα ως το κλείσιμο 19/12 12:49
do $do$ declare close_at timestamptz := '2026-12-19 10:49:00+00'; t0 timestamptz := date_trunc('minute', now()) + interval '5 minutes';
  c int; s interval;
begin
  if exists (select 1 from npc_boost) then return; end if;
  foreach c in array array[1,2,3,4,5,7] loop
    foreach s in array array[interval '0 hours', interval '8 hours', interval '16 hours'] loop
      insert into npc_boost(club_id, due_at, generous, until_at)
      values (c, t0 + s + make_interval(mins => (random() * 40)::int), false, close_at);
    end loop;
  end loop;
  foreach c in array array[6,8] loop
    foreach s in array array[interval '0 hours', interval '5 hours', interval '10 hours 30 minutes', interval '15 hours 30 minutes'] loop
      insert into npc_boost(club_id, due_at, generous, until_at)
      values (c, t0 + s + make_interval(mins => (random() * 30)::int), true, close_at);
    end loop;
  end loop;
end $do$;

select cron.schedule('efel-npc-boost', '*/15 * * * *', 'select public.efel_npc_boost_tick()');
