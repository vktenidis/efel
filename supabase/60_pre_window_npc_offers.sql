-- EFEL · 60 · Προτάσεις αυτόματων συλλόγων (9/12/2026, απόφαση Billy 10:19)
-- 1) npc_cooldown_days 10 → 5: οι αυτόματοι σύλλογοι κάνουν πρόταση για παίκτη 5 μέρες μετά την απόκτησή του.
-- 2) Στη 24ωρη μεταγραφική της προετοιμασίας (παραμονή της 1ης αγωνιστικής) κάθε σύλλογος με manager παίρνει
--    μία πρόταση από αυτόματο σύλλογο για έναν παίκτη του. Γίνεται στο πρώτο efel_tick μετά το άνοιγμα (κάθε 15').
--    Ίδιοι κανόνες με τις τυχαίες προτάσεις (efel_auto_market): ενεργός παίκτης, 5 μέρες στον σύλλογο, χωρίς άλλη
--    πρόταση, να μένουν τα ελάχιστα ανά θέση, τιμή = βασική × φόρμα × (1–1,1). Λήγει με το κλείσιμο της μεταγραφικής.
--    Μία φορά ανά σύλλογο και σεζόν (σημείωση στο config.pace: pre_npc).
-- Κανόνας: καμία DELETE/UPDATE χωρίς WHERE (safeupdate).
update config set value = '5' where key = 'npc_cooldown_days';

create or replace function public.efel_pre_window_npc_offers()
 returns integer language plpgsql security definer set search_path to 'public'
as $function$
declare w jsonb; c record; r record; a record; g int; sw bigint; fp int; k int := 0; reason text; need text;
        cool int := coalesce(cfg_int('npc_cooldown_days'), 5); sn int := cfg_int('season_no');
        p jsonb := coalesce(cfg('pace'), '{}'::jsonb); done jsonb; exp timestamptz; ok boolean;
begin
  if (cfg('phase') #>> '{}') <> 'season' or not coalesce((cfg('window_open') #>> '{}')::boolean, false) then return 0; end if;
  select x into w from jsonb_array_elements(efel_window_dates()) x where x->>'label' = 'Προετοιμασίας' limit 1;
  if w is null or now() < (w->>'from_ts')::timestamptz or now() >= (w->>'to_ts')::timestamptz then return 0; end if;
  if coalesce((p->>'season')::int <> sn, true) then p := jsonb_build_object('season', sn); end if;
  done := coalesce(p->'pre_npc', '[]'::jsonb);
  exp := least(now() + make_interval(hours => coalesce(cfg_int('offer_hours'), 72)), (w->>'to_ts')::timestamptz);
  for c in select cl.id from clubs cl where not cl.is_auto and efel_human_club(cl.id)
             and not done @> to_jsonb(cl.id) order by random() loop
    r := null; sw := null; ok := false;
    select rr.player_id, rr.club_id, p2.price, p2.ovr, p2.pos, grp(p2.pos) zone, coalesce(fm.pct, 0) fpct into r
      from roster rr join players p2 on p2.id = rr.player_id
      left join efel_form_all() fm on fm.player_id = rr.player_id and fm.club_id = rr.club_id
     where rr.club_id = c.id and rr.activation = 'active'
       and rr.acquired_at < now() - make_interval(days => cool)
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
revoke all on function public.efel_pre_window_npc_offers() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.efel_auto_market()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a record; r record; sw bigint; need text; have int; g int; k int := 0; reason text; fp int;
        cool int := coalesce(cfg_int('npc_cooldown_days'), 21); wk int := coalesce(cfg_int('npc_offers_week'), 2);
begin
  k := k + efel_npc_negotiate();
  if (cfg('phase') #>> '{}') <> 'season' then return k; end if;
  -- 9/12 (Billy): στη μεταγραφική της προετοιμασίας κάθε manager παίρνει μία πρόταση από αυτόματο σύλλογο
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
    select rr.*, p.price, p.ovr, c.is_auto owner_auto, coalesce(fm.pct, 0) fp into r
      from roster rr join players p on p.id = rr.player_id join clubs c on c.id = rr.club_id
      left join efel_form_all() fm on fm.player_id = rr.player_id and fm.club_id = rr.club_id
     where grp(p.pos) = need and rr.club_id <> a.id and rr.activation = 'active'
       and not exists (select 1 from offers x where x.player_id = rr.player_id and x.status in ('open','agreed'))
       and p.ovr > (select coalesce(min(p2.ovr),0) from roster r2 join players p2 on p2.id=r2.player_id where r2.club_id=a.id and grp(p2.pos)=need)
       and rr.acquired_at < now() - make_interval(days => cool)
       and (c.is_auto or (
             true
         and (select count(*) from offers x join clubs xa on xa.id = x.from_club
               where xa.is_auto and x.to_club = rr.club_id and x.created_at > now() - interval '7 days') < wk
         and efel_min_check(rr.club_id, array[rr.player_id]) = ''))
     -- ζυγισμένη τύχη: παίκτης με φόρμα +25% έχει 6 φορές την πιθανότητα ενός χωρίς φόρμα (βάρος 1 + φόρμα/5)
     order by power(random(), 1.0 / (1 + coalesce(fm.pct, 0) / 5.0)) desc limit 1;
    continue when r.player_id is null;
    fp := case when r.owner_auto then 0 else coalesce(r.fp, 0) end;
    g := (ceil(r.price * (1 + fp / 100.0) * (1.0 + random()*0.1) / 1000) * 1000)::int;
    if r.owner_auto then g := greatest(g, (ceil(r.paid * coalesce(cfg_int('npc_sell_pct'), 115) / 100.0 / 1000) * 1000)::int); end if;
    sw := null;
    if efel_check_add(a.id, r.player_id, g) <> '' then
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
    if fp > 0 then reason := reason || format(' Είναι σε φόρμα: η πρόταση είναι ανεβασμένη κατά %s%%.', fp); end if;
    insert into offers(from_club, to_club, player_id, gp, swap_player, expires_at, note, turn, history)
    values (a.id, r.club_id, r.player_id, g, sw, now() + make_interval(hours => cfg_int('offer_hours')::int), reason, r.club_id,
            jsonb_build_array(jsonb_build_object('by', a.id, 'gp', g, 'swap', sw, 'ts', now(), 'form', fp)));
    k := k + 1;
  end loop;
  return k;
end $function$;
