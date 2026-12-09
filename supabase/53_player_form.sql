-- EFEL · 53 · Φόρμα παικτών (απόφαση Billy 9/12/2026)
-- Η τιμή του παιχνιδιού δεν αλλάζει. Παίκτης ανθρώπινου συλλόγου που παίζει βασικός και σκοράρει
-- στους τελευταίους αγώνες πρωταθλήματος έχει «φόρμα» (ποσοστό). Οι αυτόματοι σύλλογοι ανεβάζουν
-- κατά αυτό το ποσοστό την πρώτη τους πρόταση και το ταβάνι που πληρώνουν.
--
-- Ρυθμίσεις (πίνακας config· αλλάζουν μόνο με έγκριση Billy):
--   form_enabled     true  διακόπτης
--   form_matches     5     πόσοι τελευταίοι τελικοί αγώνες πρωταθλήματος του συλλόγου μετρούν (όχι προσομοιωμένοι)
--   form_min_starts  3     ελάχιστες συμμετοχές ως βασικός μέσα σε αυτούς, αλλιώς φόρμα 0
--   form_start_pct   1     +% ανά συμμετοχή ως βασικός
--   form_goal_pct    4     +% ανά γκολ (δηλωμένοι σκόρερ)
--   form_max_pct     25    ανώτατο
-- Παράδειγμα: βασικός σε 5 από 5 με 3 γκολ → 5×1 + 3×4 = +17%.
-- Μετρούν μόνο αγώνες με τον σημερινό του σύλλογο, της τρέχουσας σεζόν.
-- Η φόρμα κλειδώνει τη στιγμή που ο αυτόματος κάνει την πρώτη του πρόταση (γράφεται στο offers.history[0].form):
-- οι σκόρερ δηλώνονται από τους managers και ξαναδηλώνονται, οπότε το ταβάνι δεν πρέπει να ανεβαίνει μετά την πρόταση.

insert into public.config(key, value) values
  ('form_enabled',    'true'),
  ('form_matches',    '5'),
  ('form_min_starts', '3'),
  ('form_start_pct',  '1'),
  ('form_goal_pct',   '4'),
  ('form_max_pct',    '25')
on conflict (key) do nothing;

-- Αναμονή αυτόματων για παίκτη που μόλις αγοράστηκε: 21 → 10 μέρες (απόφαση Billy 9/12), για να έρχονται προτάσεις και στο 1ο μισό.
update public.config set value = '10' where key = 'npc_cooldown_days' and value = '21';

-- Η φόρμα όλων των παικτών ανθρώπινων συλλόγων που έχουν φόρμα > 0. Το καλεί η σελίδα μία φορά.
create or replace function public.efel_form_all()
 returns table(player_id bigint, club_id integer, pct integer, starts integer, goals integer, played integer)
 language sql stable security definer set search_path to 'public'
as $function$
  with k as (
    select coalesce((cfg('form_enabled') #>> '{}')::boolean, false) as enabled,
           greatest(coalesce(cfg_int('form_matches'), 5), 1)::int as n,
           coalesce(cfg_int('form_min_starts'), 3)::int as min_starts,
           coalesce(cfg_int('form_start_pct'), 2)::int as sp,
           coalesce(cfg_int('form_goal_pct'), 3)::int as gp,
           coalesce(cfg_int('form_max_pct'), 25)::int as mx,
           cfg_int('season_no')::int as sn),
  lastm as (
    select c.id as club_id, m.id as match_id
      from k, clubs c
      cross join lateral (
        select mm.id from matches mm join leagues l on l.id = mm.league_id
         where l.kind = 'human' and mm.season_no = k.sn and mm.status = 'final' and not coalesce(mm.simulated, false)
           and c.id in (mm.home, mm.away)
         order by mm.updated_at desc, mm.id desc limit k.n) m
     where k.enabled and not c.is_auto),
  pc as (select l.club_id, count(*)::int as played from lastm l group by l.club_id),
  st as (
    select a.club_id, a.player_id, count(*)::int as starts
      from appearances a join lastm l on l.match_id = a.match_id and l.club_id = a.club_id
     where a.kind = 'xi' and a.comp = 'league'
     group by a.club_id, a.player_id),
  gl as (
    select s.club_id, s.player_id, sum(s.goals)::int as goals
      from match_scorers s join lastm l on l.match_id = s.match_id and l.club_id = s.club_id
     group by s.club_id, s.player_id)
  select r.player_id, r.club_id,
         least(k.mx, st.starts * k.sp + coalesce(gl.goals, 0) * k.gp)::int,
         st.starts, coalesce(gl.goals, 0)::int, pc.played
    from k, roster r
    join st on st.club_id = r.club_id and st.player_id = r.player_id
    join pc on pc.club_id = r.club_id
    left join gl on gl.club_id = r.club_id and gl.player_id = r.player_id
   where st.starts >= k.min_starts
     and least(k.mx, st.starts * k.sp + coalesce(gl.goals, 0) * k.gp) > 0
$function$;
revoke all on function public.efel_form_all() from public, anon;
grant execute on function public.efel_form_all() to authenticated;

-- Η φόρμα ενός παίκτη (0 αν δεν έχει). Εσωτερική: τη χρησιμοποιούν οι αυτόματοι.
create or replace function public.efel_form_pct(p_player bigint)
 returns integer language sql stable security definer set search_path to 'public'
as $function$
  select coalesce((select f.pct from efel_form_all() f where f.player_id = p_player), 0)
$function$;
revoke all on function public.efel_form_pct(bigint) from public, anon, authenticated;

-- Οι δύο συναρτήσεις των αυτόματων, όπως ήταν στη ζωντανή βάση στις 9/12, με τη φόρμα:
--   efel_npc_negotiate: το ταβάνι npc_pay_pct ανεβαίνει κατά τη φόρμα της πρώτης πρότασης (το +npc_max_raise_pct από την πρώτη πρόταση μένει).
--   efel_auto_market:   η πρώτη πρόταση για παίκτη ανθρώπινου συλλόγου ανεβαίνει κατά τη φόρμα και το γράφει στο σημείωμα.
--                       Οι αυτόματοι προτιμούν παίκτες σε φόρμα (απόφαση Billy 9/12): η επιλογή στόχου μένει τυχαία,
--                       αλλά με βάρος 1 + φόρμα/5 (φόρμα +25% = 6 φορές η πιθανότητα παίκτη χωρίς φόρμα).

CREATE OR REPLACE FUNCTION public.efel_npc_negotiate()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o offers; r record; ask int; offered int; first_gp int; maxpay int; k int := 0; e text; nm text; mid int; pr int; fp int;
begin
  for o in select of.* from offers of join clubs c on c.id = coalesce(of.turn, of.to_club)
            where of.status = 'open' and c.is_auto loop
    nm := (select name from clubs where id = coalesce(o.turn, o.to_club));
    if coalesce(o.turn, o.to_club) = o.to_club then
      select ro.paid, p.price into r from roster ro join players p on p.id = ro.player_id where ro.player_id = o.player_id;
      ask := (ceil(greatest(r.paid, r.price) * coalesce(cfg_int('npc_sell_pct'), 115) / 100.0 / 1000) * 1000)::int;
      offered := o.gp + coalesce((select price from players where id = o.swap_player), 0);
      if offered >= ask then
        begin perform efel_close_deal(o); k := k + 1;
        exception when others then
          update offers set status='rejected', decided_at=now(), note = format('Η %s δεν μπορεί να ολοκληρώσει: %s', nm, sqlerrm) where id=o.id;
        end;
      elsif offered >= ask * 0.75 and o.round < cfg_int('counter_rounds') then
        perform efel_counter_internal(o, o.to_club, greatest(o.gp, ask - coalesce((select price from players where id = o.swap_player), 0)), o.swap_player,
          format('Η %s ζητά %s GP%s.', nm, efel_fmt(ask), case when o.swap_player is not null then ' συνολικά (μαζί με την ανταλλαγή)' else '' end));
        k := k + 1;
      else
        update offers set status='rejected', decided_at=now(),
          note = format('Η %s δεν πουλάει κάτω από %s GP.', nm, efel_fmt(ask)) where id=o.id;
      end if;
    else
      select price into pr from players where id = o.player_id;
      -- η φόρμα που είχε ο παίκτης όταν ο αυτόματος έκανε την πρώτη του πρόταση (δεν αλλάζει με νέες δηλώσεις σκόρερ)
      fp := case when (o.history->0->>'form') ~ '^[0-9]+$' then least((o.history->0->>'form')::int, coalesce(cfg_int('form_max_pct'), 25)) else 0 end;
      first_gp := coalesce((o.history->0->>'gp')::int, o.gp);
      maxpay := greatest(first_gp, least(
        (ceil(first_gp * (1 + cfg_int('npc_max_raise_pct') / 100.0) / 1000) * 1000)::int,
        (floor(pr * coalesce(cfg_int('npc_pay_pct'), 120) / 100.0 * (1 + fp / 100.0) / 1000) * 1000)::int));
      perform efel_auto_make_room(o.from_club, o.player_id, o.swap_player);
      e := efel_check_add(o.from_club, o.player_id, o.gp, o.swap_player);
      if o.gp <= maxpay and e = '' then
        begin perform efel_close_deal(o); k := k + 1;
        exception when others then
          update offers set status='rejected', decided_at=now(), note = format('Η %s δεν μπορεί να ολοκληρώσει: %s', nm, sqlerrm) where id=o.id;
        end;
      elsif o.round < cfg_int('counter_rounds') and e = '' and maxpay > coalesce((o.history->-2->>'gp')::int, first_gp) then
        mid := (ceil((coalesce((o.history->-2->>'gp')::int, first_gp) + least(o.gp, maxpay)) / 2000.0) * 1000)::int;
        mid := least(mid, maxpay);
        perform efel_counter_internal(o, o.from_club, mid, o.swap_player, format('Η %s ανεβαίνει ως %s GP.', nm, efel_fmt(mid)));
        k := k + 1;
      else
        update offers set status='rejected', decided_at=now(),
          note = format('Η %s δεν πάει πάνω από %s GP.', nm, efel_fmt(maxpay)) where id=o.id;
      end if;
    end if;
  end loop;
  return k;
end $function$;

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

revoke all on function public.efel_npc_negotiate(), public.efel_auto_market() from public, anon, authenticated;
