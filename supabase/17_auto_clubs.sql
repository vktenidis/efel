-- efel-prod93 (προσομοίωση 30/11): αυτόματοι σύλλογοι σύμφωνα με τις αποφάσεις Billy (29/11):
-- 20 παίκτες, χωρίς κάρτες πάνω από €150 εκ., γέμισμα μετά τους γύρους του draft, πουλάνε από 100%.
-- Πριν: μετά τον μηδενισμό οι 16 αυτόματοι μένουν χωρίς παίκτες (το efel_auto_fill καλείται μόνο στο efel_setup_world),
-- το γέμισμα στοχεύει 25 παίκτες χωρίς ανώτατη τιμή, και πουλάνε από 115%.
insert into config(key, value) values ('auto_squad', '20'), ('auto_max_price', '150000'), ('npc_sell_pct', '100')
on conflict (key) do nothing;

create or replace function public.efel_auto_fill(c integer)
 returns integer language plpgsql security definer set search_path to 'public' as $function$
declare need jsonb := '{"GK":2,"DEF":7,"MID":7,"FWD":4}'; cap int := coalesce(cfg_int('auto_max_price'), 150000);
        target int := coalesce(cfg_int('auto_squad'), 20);
        tiers int[][] := array[[90000,999999],[40000,89999],[15000,39999]];
        plan int[] := array[1,2,2,2,3,3,3,3,3,3]; t int; g text; pid bigint; pr int; k int := 0; i int;
begin
  foreach t in array plan loop
    exit when (select count(*) from roster where club_id = c) >= target;
    select x.key into g from jsonb_each_text(need) x
      order by (x.value::int - (select count(*) from roster r join players p on p.id=r.player_id where r.club_id=c and grp(p.pos)=x.key)) desc, random() limit 1;
    select p.id, p.price into pid, pr from players p
     where grp(p.pos) = g and p.price between tiers[t][1] and least(tiers[t][2], cap) and coalesce(p.gp, 0) > 0
       and not exists (select 1 from roster r where r.player_id = p.id)
     order by random() limit 1;
    if pid is not null and efel_check_add(c, pid, pr) = '' then
      perform efel_acquire(c, pid, pr, 'auto'); update clubs set budget = budget - pr where id = c; k := k + 1;
    end if;
  end loop;
  for i in 1..40 loop
    exit when (select count(*) from roster where club_id = c) >= target;
    select x.key into g from jsonb_each_text(need) x
      where (select count(*) from roster r join players p on p.id=r.player_id where r.club_id=c and grp(p.pos)=x.key) < x.value::int
      order by random() limit 1;
    exit when g is null;
    select p.id, p.price into pid, pr from players p
     where grp(p.pos) = g and p.price < 15000 and coalesce(p.gp, 0) > 0 and not exists (select 1 from roster r where r.player_id = p.id)
     order by p.price, random() limit 1;
    exit when pid is null;
    if efel_check_add(c, pid, pr) = '' then
      perform efel_acquire(c, pid, pr, 'auto'); update clubs set budget = budget - pr where id = c; k := k + 1;
    end if;
    g := null;
  end loop;
  return k;
end $function$;

-- Γέμισμα όταν η διοργάνωση περνά τη φάση από draft σε σεζόν (μόνο για αυτόματους χωρίς παίκτες).
create or replace function public.efel_set_config(p_key text, p_value jsonb)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare prev jsonb := cfg(p_key); c record; n int := 0;
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  if p_key in ('efb_gp','efel_ratio') then raise exception 'Η τιμολόγηση βάσει OVR έχει τεθεί σε αναμονή. Ανανέωσε την εφαρμογή.'; end if;
  insert into config(key, value) values (p_key, p_value) on conflict (key) do update set value = excluded.value;
  perform efel_log('set_config', jsonb_build_object('key', p_key, 'value', p_value));
  if p_key = 'window_open' and p_value = 'true'::jsonb then
    perform efel_news('window', jsonb_build_object('open', true));
  end if;
  if p_key = 'phase' and p_value = '"season"'::jsonb and prev is distinct from '"season"'::jsonb then
    for c in select id from clubs where is_auto and not exists (select 1 from roster r where r.club_id = clubs.id) order by random() loop
      perform efel_auto_fill(c.id); n := n + 1;
    end loop;
    if n > 0 then
      perform efel_news('note', jsonb_build_object('text', format('Οι αυτόματοι σύλλογοι συμπλήρωσαν τα ρόστερ τους (%s σύλλογοι).', n)));
    end if;
  end if;
end $function$;

-- Οι αυτόματοι πουλάνε από npc_sell_pct (απόφαση: 100%) της αξίας ή του κόστους τους.
CREATE OR REPLACE FUNCTION public.efel_npc_negotiate()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o offers; r record; ask int; offered int; first_gp int; maxpay int; k int := 0; e text; nm text; mid int; pr int;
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
      first_gp := coalesce((o.history->0->>'gp')::int, o.gp);
      maxpay := greatest(first_gp, least(
        (ceil(first_gp * (1 + cfg_int('npc_max_raise_pct') / 100.0) / 1000) * 1000)::int,
        (floor(pr * coalesce(cfg_int('npc_pay_pct'), 120) / 100.0 / 1000) * 1000)::int));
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
end $function$
;

-- Οι αυτόματοι δεν «γυρνούν» παίκτες μεταξύ τους κάθε μέρα: η ίδια περίοδος αναμονής (npc_cooldown_days)
-- ισχύει και για παίκτες αυτόματων (πριν ~300 μεταγραφές αυτόματος↔αυτόματος τη σεζόν, +15% στην τιμή κάθε φορά).
CREATE OR REPLACE FUNCTION public.efel_auto_market()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a record; r record; sw bigint; need text; have int; g int; k int := 0; reason text;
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
    select rr.*, p.price, p.ovr, c.is_auto owner_auto into r
      from roster rr join players p on p.id = rr.player_id join clubs c on c.id = rr.club_id
     where grp(p.pos) = need and rr.club_id <> a.id and rr.activation = 'active'
       and not exists (select 1 from offers x where x.player_id = rr.player_id and x.status in ('open','agreed'))
       and p.ovr > (select coalesce(min(p2.ovr),0) from roster r2 join players p2 on p2.id=r2.player_id where r2.club_id=a.id and grp(p2.pos)=need)
       and rr.acquired_at < now() - make_interval(days => cool)
       and (c.is_auto or (
             true
         and (select count(*) from offers x join clubs xa on xa.id = x.from_club
               where xa.is_auto and x.to_club = rr.club_id and x.created_at > now() - interval '7 days') < wk
         and efel_min_check(rr.club_id, array[rr.player_id]) = ''))
     order by random() limit 1;
    continue when r.player_id is null;
    g := (ceil(r.price * (1.0 + random()*0.1) / 1000) * 1000)::int;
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
    insert into offers(from_club, to_club, player_id, gp, swap_player, expires_at, note, turn, history)
    values (a.id, r.club_id, r.player_id, g, sw, now() + make_interval(hours => cfg_int('offer_hours')::int), reason, r.club_id,
            jsonb_build_array(jsonb_build_object('by', a.id, 'gp', g, 'swap', sw, 'ts', now())));
    k := k + 1;
  end loop;
  return k;
end $function$
;
