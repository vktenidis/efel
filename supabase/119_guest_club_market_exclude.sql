-- EFEL · 119 · Ο σύλλογος της διοργάνωσης έξω από την αγορά των αυτόματων (Billy 20/12, ~00:50)
-- Εφαρμόστηκε στη βάση απευθείας με SQL στις 20/12 ~00:50 από τον Billy. Αυτό το αρχείο την καταγράφει όπως είναι:
-- οι ορισμοί είναι αυτούσιοι από pg_get_functiondef (md5 ίδιο με τη βάση στις 20/12).
-- Αλλαγή: σε κάθε «not c.is_auto» / «not cl.is_auto» μπήκε «and c.id is distinct from cfg_int('guest_club')»
-- (αντίστοιχα cl.id), ώστε η EFEL All-Stars (config.guest_club = 25) να μην παίρνει προτάσεις αυτόματων,
-- προτάσεις ανακάλυψης ή προτάσεις λίστας πώλησης. Οι προηγούμενοι ορισμοί: efel_backup.fn_defs_20261220.
-- Αθόρυβη αλλαγή (απόφαση Billy): χωρίς είδηση, ειδοποίηση ή άρθρο.
-- ΚΑΝΟΝΑΣ: όποια μελλοντική αλλαγή σε αυτές τις 4 συναρτήσεις κρατά την εξαίρεση του guest_club.
-- Το ίδιο βράδυ μπήκε ρόστερ στην All-Stars (27 παίκτες, paid 0) και η Celtic πήρε τον Raoul Bellanova:
-- είναι αλλαγές δεδομένων, δεν επαναλαμβάνονται εδώ (βλ. claude/EFEL-kanones-1712.md).
-- Τελευταίο αρχείο που ορίζει αυτές τις συναρτήσεις: υπερισχύει των 03, 06, 07, 11, 17, 19, 21, 28, 41, 51, 53,
-- 60, 61, 68, 85, 96, 98, 104, 105, 106, 107 και του 115 (efel_auto_market).

-- efel_list_market
CREATE OR REPLACE FUNCTION public.efel_list_market()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; k int := 0; wo boolean := coalesce((cfg('window_open') #>> '{}')::boolean, false); ws timestamptz;
        tick numeric; gap interval;
begin
  delete from sale_list s where not exists (select 1 from roster ro where ro.player_id = s.player_id and ro.club_id = s.club_id);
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
     where not c.is_auto and c.id is distinct from cfg_int('guest_club') and ro.activation = 'active'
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

-- efel_pre_window_npc_offers
CREATE OR REPLACE FUNCTION public.efel_pre_window_npc_offers()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare w jsonb; c record; r record; a record; g int; sw bigint; fp int; k int := 0; reason text; need text;
        cool int := coalesce(cfg_int('npc_cooldown_days'), 5); sn int := cfg_int('season_no');
        p jsonb := coalesce(cfg('pace'), '{}'::jsonb); done jsonb; exp timestamptz; ok boolean;
begin
  if (cfg('phase') #>> '{}') <> 'season' or not coalesce((cfg('window_open') #>> '{}')::boolean, false) then return 0; end if;
  select x into w from jsonb_array_elements(efel_window_dates()) x where x->>'label' = 'Προετοιμασίας' limit 1;
  if w is null or now() < (w->>'from_ts')::timestamptz or now() >= (w->>'to_ts')::timestamptz then return 0; end if;
  if coalesce((p->>'season')::int <> sn, true) then p := jsonb_build_object('season', sn); end if;
  done := coalesce(p->'pre_npc', '[]'::jsonb);
  exp := least(now() + make_interval(hours => coalesce(cfg_int('offer_hours'), 72)::int), (w->>'to_ts')::timestamptz);
  for c in select cl.id from clubs cl where not cl.is_auto and cl.id is distinct from cfg_int('guest_club') and efel_human_club(cl.id)
             and not done @> to_jsonb(cl.id) order by random() loop
    r := null; sw := null; ok := false;
    select rr.player_id, rr.club_id, p2.price, p2.ovr, p2.pos, grp(p2.pos) zone, coalesce(fm.pct, 0) fpct into r
      from roster rr join players p2 on p2.id = rr.player_id
      left join efel_form_all() fm on fm.player_id = rr.player_id and fm.club_id = rr.club_id
     where rr.club_id = c.id and rr.activation = 'active'
       and rr.acquired_at < coalesce((select max(br.closed_at) from bid_rounds br where br.season_no = sn and br.status = 'closed'), now())
       and not exists (select 1 from offers x where x.player_id = rr.player_id and x.status in ('open','agreed'))
       and efel_min_check(rr.club_id, array[rr.player_id]) = ''
     order by power(random(), 1.0 / (1 + coalesce(fm.pct, 0) / 5.0)) desc limit 1;
    continue when r.player_id is null;
    need := r.zone; fp := coalesce(r.fpct, 0);
    g := (ceil(r.price * (1 + fp / 100.0) * (1.0 + random()*0.1) / 1000) * 1000)::int;
    -- αυτόματος σύλλογος που αναβαθμίζεται με τον παίκτη (ο πιο αδύναμος του στη θέση έχει χαμηλότερο OVR), αλλιώς όποιος χωράει
    for a in select au.id, au.name,
                    (select min(p3.ovr) from roster r3 join players p3 on p3.id = r3.player_id where r3.club_id = au.id and grp(p3.pos) = need) weakest
               from clubs au where au.is_auto
              order by ((select coalesce(min(p3.ovr), 0) from roster r3 join players p3 on p3.id = r3.player_id where r3.club_id = au.id and grp(p3.pos) = need) < r.ovr) desc, random() loop
      sw := null;
      if efel_check_add(a.id, r.player_id, g) = '' then ok := true; exit; end if;
      select r2.player_id into sw from roster r2 join players p4 on p4.id = r2.player_id
       where r2.club_id = a.id and grp(p4.pos) = need order by p4.ovr asc limit 1;
      continue when sw is null;
      if efel_check_add(a.id, r.player_id, greatest(0, g - (select price from players where id = sw)), sw) = ''
         and efel_min_check(c.id, array[r.player_id], array[sw]) = '' then ok := true; exit; end if;
      sw := null;
    end loop;
    continue when not ok;
    if sw is not null then g := greatest(0, g - (select price from players where id = sw)); end if;
    reason := format('Μεταγραφική προετοιμασίας: η %s θέλει να ενισχύσει τους %s της και σου κάνει πρόταση για τον παίκτη σου (OVR %s).', a.name,
              case need when 'GK' then 'τερματοφύλακες' when 'DEF' then 'αμυντικούς' when 'MID' then 'μέσους' else 'επιθετικούς' end, r.ovr);
    if fp > 0 then reason := reason || format(' Είναι σε φόρμα: η πρόταση είναι ανεβασμένη κατά %s%%.', fp); end if;
    insert into offers(from_club, to_club, player_id, gp, swap_player, expires_at, note, turn, history)
    values (a.id, c.id, r.player_id, g, sw, exp, reason, c.id,
            jsonb_build_array(jsonb_build_object('by', a.id, 'gp', g, 'swap', sw, 'ts', now(), 'form', fp, 'pre_window', true)));
    done := done || to_jsonb(c.id);
    k := k + 1;
  end loop;
  if k > 0 then
    update config set value = p || jsonb_build_object('pre_npc', done) where key = 'pace';
    perform efel_log('pre_window_npc', jsonb_build_object('offers', k, 'clubs', done));
  end if;
  return k;
end $function$;

-- efel_discovery_offers
CREATE OR REPLACE FUNCTION public.efel_discovery_offers()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare wkey text; r record; since timestamptz; st int; pl int; amt int; a clubs; oid int; k int := 0;
begin
  if not coalesce((cfg('window_open') #>> '{}')::boolean, false) then return 0; end if;
  select 's' || cfg_int('season_no') || ':' || (w->>'from') into wkey from jsonb_array_elements(efel_window_dates()) w
   where current_date between (w->>'from')::date and (w->>'to')::date limit 1;
  wkey := coalesce(wkey, 's' || cfg_int('season_no') || ':' || to_char(current_date, 'IYYY-IW'));
  for r in select p.id pid, p.name pname, rr.club_id, rr.acquired_at, p.discovered_at, c.name cname
             from players p join roster rr on rr.player_id = p.id and rr.club_id = p.discovered_by
             join clubs c on c.id = rr.club_id
            where not c.is_auto and c.id is distinct from cfg_int('guest_club')
              and not exists (select 1 from discovery_offers d where d.player_id = p.id and d.window_key = wkey)
              and not exists (select 1 from offers o where o.player_id = p.id and o.status in ('open', 'agreed')) loop
    since := greatest(r.acquired_at, coalesce(r.discovered_at, r.acquired_at));
    select count(*) into pl from matches m where m.status = 'final' and m.season_no = cfg_int('season_no')
       and r.club_id in (m.home, m.away) and m.updated_at > since;
    select count(*) into st from appearances x where x.club_id = r.club_id and x.player_id = r.pid
       and x.comp = 'league' and x.kind = 'xi' and x.created_at > since;
    amt := efel_discovery_amount(st, pl);
    -- 106: το πολύ discovery_offer_cap_pct% της αξίας (στρογγυλό στα 500)
    amt := least(amt, (round((select price from players where id = r.pid) * coalesce(cfg_int('discovery_offer_cap_pct'), 250) / 100.0 / 500.0) * 500)::int);
    continue when amt <= 0;
    select c2.* into a from clubs c2 where c2.is_auto and c2.status = 'active' and efel_check_add(c2.id, r.pid, amt) = '' order by random() limit 1;
    continue when a.id is null;
    insert into offers(from_club, to_club, player_id, gp, expires_at, note, turn, history)
    values (a.id, r.club_id, r.pid, amt, now() + make_interval(hours => coalesce(cfg_int('offer_hours'), 48)::int),
            format('Η %s παρακολουθεί τον %s από την ανακάλυψή του: βασικός σε %s από %s αγώνες. Κάνει πρόταση.', a.name, r.pname, st, pl),
            r.club_id, jsonb_build_array(jsonb_build_object('by', a.id, 'gp', amt, 'swap', null, 'ts', now())))
    returning id into oid;
    insert into discovery_offers(player_id, club_id, window_key, offer_id, from_club, amount, starts, played)
      values (r.pid, r.club_id, wkey, oid, a.id, amt, st, pl);
    perform efel_news('note', jsonb_build_object('text', format('Η %s παρακολουθεί τις κινήσεις του %s, της ανακάλυψης της %s, και τις διαθέσεις του συλλόγου.', a.name, r.pname, r.cname)), null);
    k := k + 1;
  end loop;
  return k;
end $function$;

-- efel_auto_market
CREATE OR REPLACE FUNCTION public.efel_auto_market()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare bp int; a record; r record; sw bigint; need text; have int; g int; k int := 0; reason text; fp int; lowm boolean;
        cool int := coalesce(cfg_int('npc_cooldown_days'), 21); wk int := coalesce(cfg_int('npc_offers_week'), 2);
begin
  k := k + efel_npc_negotiate();
  begin
    k := k + efel_list_war() + efel_list_market();
  exception when others then raise warning 'list market: %', sqlerrm;
  end;
  if (cfg('phase') #>> '{}') <> 'season' then return k; end if;
  begin
    k := k + efel_pre_window_npc_offers();
  exception when others then raise warning 'pre_window_npc: %', sqlerrm;
  end;
  for a in select * from clubs where is_auto loop
    continue when exists (select 1 from offers where from_club = a.id and created_at > now() - interval '1 day');
    select x.key, (select count(*) from roster rr join players p on p.id=rr.player_id where rr.club_id=a.id and grp(p.pos)=x.key)
      into need, have
      from jsonb_each_text('{"GK":2,"DEF":8,"MID":8,"FWD":7}'::jsonb) x
     order by x.value::int - (select count(*) from roster rr join players p on p.id=rr.player_id where rr.club_id=a.id and grp(p.pos)=x.key) desc, random()
     limit 1;
    continue when random() > 0.35;
    lowm := random() < coalesce(cfg_int('npc_low_pct'), 35) / 100.0;
    select rr.*, p.price, p.ovr, c.is_auto owner_auto, coalesce(fm.pct, 0) fp into r
      from roster rr join players p on p.id = rr.player_id join clubs c on c.id = rr.club_id
      left join efel_form_all() fm on fm.player_id = rr.player_id and fm.club_id = rr.club_id
     where grp(p.pos) = need and rr.club_id <> a.id and rr.activation = 'active'
       and not exists (select 1 from offers x where x.player_id = rr.player_id and x.status in ('open','agreed'))
       and (case when lowm then not c.is_auto and c.id is distinct from cfg_int('guest_club') and p.ovr <= coalesce(cfg_int('npc_low_max_ovr'), 74)
                 else p.ovr > (select coalesce(min(p2.ovr),0) from roster r2 join players p2 on p2.id=r2.player_id where r2.club_id=a.id and grp(p2.pos)=need) end)
       and (rr.acquired_at < now() - make_interval(days => cool)
            or coalesce(efel_club_nth_match_at(rr.club_id, coalesce(cfg_int('npc_offer_matches'), 3)), '-infinity'::timestamptz) > rr.acquired_at)
       and (c.is_auto or (
             true
         and (select count(*) from offers x join clubs xa on xa.id = x.from_club
               where xa.is_auto and x.to_club = rr.club_id and coalesce(x.history->0->>'list', '') <> 'true' and coalesce(x.history->0->>'boost', '') <> 'true'
                 and x.created_at > greatest(now() - interval '7 days',
                       coalesce(efel_club_nth_match_at(rr.club_id, coalesce(cfg_int('npc_offer_matches'), 3)), '-infinity'::timestamptz))) < wk
         and efel_min_check(rr.club_id, array[rr.player_id]) = ''))
     order by power(random(), 1.0 / (1 + coalesce(fm.pct, 0) / 5.0)) desc limit 1;
    continue when r.player_id is null;
    fp := case when r.owner_auto then 0 else coalesce(r.fp, 0) end;
    bp := case when r.owner_auto then 0 else efel_badge_premium(r.player_id, r.club_id) end;
    g := (ceil(r.price * (1 + (fp + bp) / 100.0) * (1.0 + random()*0.1) / 1000) * 1000)::int;
    if r.owner_auto then g := greatest(g, (ceil(r.paid * coalesce(cfg_int('npc_sell_pct'), 115) / 100.0 / 1000) * 1000)::int); end if;
    sw := null;
    if efel_check_add(a.id, r.player_id, g) <> '' then
      continue when lowm;
      select r2.player_id into sw from roster r2 join players p2 on p2.id = r2.player_id
       where r2.club_id = a.id and grp(p2.pos) = need order by p2.ovr asc limit 1;
      continue when sw is null;
      g := greatest(0, g - (select price from players where id = sw));
      continue when efel_check_add(a.id, r.player_id, g, sw) <> '';
      continue when not r.owner_auto and efel_min_check(r.club_id, array[r.player_id], array[sw]) <> '';
    end if;
    reason := format('Η %s θέλει να αναβαθμίσει τους %s: ο πιο αδύναμος της έχει OVR %s, ο παίκτης σου %s.', a.name,
              case need when 'GK' then 'τερματοφύλακες' when 'DEF' then 'αμυντικούς' when 'MID' then 'μέσους' else 'επιθετικούς' end,
              (select min(p2.ovr) from roster r2 join players p2 on p2.id=r2.player_id where r2.club_id=a.id and grp(p2.pos)=need), r.ovr);
    if lowm then reason := format('Η %s ψάχνει παίκτη για το βάθος του ρόστερ στους %s.', a.name,
              case need when 'GK' then 'τερματοφύλακες' when 'DEF' then 'αμυντικούς' when 'MID' then 'μέσους' else 'επιθετικούς' end); end if;
    if fp > 0 then reason := reason || format(' Είναι σε φόρμα: η πρόταση είναι ανεβασμένη κατά %s%%.', fp); end if;
    if bp > 0 then reason := reason || format(' Έχει διάκριση (%s): +%s%%.', efel_badge_premium_why(r.player_id, r.club_id), bp); end if;
    insert into offers(from_club, to_club, player_id, gp, swap_player, expires_at, note, turn, history)
    values (a.id, r.club_id, r.player_id, g, sw, now() + make_interval(hours => cfg_int('offer_hours')::int), reason, r.club_id,
            jsonb_build_array(jsonb_build_object('by', a.id, 'gp', g, 'swap', sw, 'ts', now(), 'form', fp, 'badge', bp)));
    k := k + 1;
  end loop;
  return k;
end $function$;
