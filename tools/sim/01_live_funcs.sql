-- Οι 8 συναρτήσεις που διαφέρουν στη ζωντανή βάση από τα αρχεία του repo (30/11/2026, pg_get_functiondef).
CREATE OR REPLACE FUNCTION public.efel_admin_reset_league(p_confirm text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  stamp text := to_char(clock_timestamp() at time zone 'Europe/Athens', 'YYYYMMDD_HH24MISS');
  t text; lg int; mgrs int; summary jsonb;
  tabs text[] := array['clubs','club_managers','roster','matches','offers','bids','bid_rounds','news',
                       'friendlies','complaints','sanctions','appearances','season_archive',
                       'manager_availability','config','scout_requests'];
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  if p_confirm is distinct from 'ΜΗΔΕΝΙΣΜΟΣ' then
    raise exception 'Για επιβεβαίωση γράψε ακριβώς: ΜΗΔΕΝΙΣΜΟΣ';
  end if;
  perform 1 from clubs for update;
  summary := efel_admin_reset_preview();
  foreach t in array tabs loop
    execute format('create table efel_backup.%I as table public.%I', t || '_' || stamp, t);
  end loop;
  delete from sanctions;
  delete from complaints;
  delete from appearances;
  delete from friendlies;
  delete from offers;
  delete from bids;
  delete from bid_rounds;
  delete from roster;
  delete from matches;
  delete from season_archive;
  delete from manager_availability;
  delete from news;
  delete from scout_requests;
  update players set discovered_by = null, discovered_at = null where discovered_by is not null;
  update club_managers set ended_at = now(), end_reason = 'league_reset' where ended_at is null;
  get diagnostics mgrs = row_count;
  update clubs set budget = cfg_int('budget'), earned = 0, lineup = null,
         status = case when is_auto then 'active' else 'seeking_manager' end;
  update config set value = to_jsonb(1) where key = 'season_no';
  update config set value = '"draft"' where key = 'phase';
  update config set value = 'false' where key = 'window_open';
  for lg in select id from leagues loop perform efel_generate_fixtures(lg); end loop;
  perform efel_news('note', jsonb_build_object('text', 'Η λίγκα μηδενίστηκε. Νέα αρχή: σεζόν 1, χτίσιμο ομάδων.'));
  perform efel_log('admin_reset_league', summary || jsonb_build_object('backup', stamp, 'managers_ended', mgrs));
  return summary || jsonb_build_object('backup', stamp);
end $function$
;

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
       and (c.is_auto or (
             rr.acquired_at < now() - make_interval(days => cool)
         and (select count(*) from offers x join clubs xa on xa.id = x.from_club
               where xa.is_auto and x.to_club = rr.club_id and x.created_at > now() - interval '7 days') < wk
         and efel_min_check(rr.club_id, array[rr.player_id]) = ''))
     order by random() limit 1;
    continue when r.player_id is null;
    g := (ceil(r.price * (1.0 + random()*0.1) / 1000) * 1000)::int;
    if r.owner_auto then g := greatest(g, (ceil(r.paid * 1.15 / 1000) * 1000)::int); end if;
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

CREATE OR REPLACE FUNCTION public.efel_close_round_internal()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare rd bid_rounds; p record; b record; items jsonb := '[]'; rej jsonb := '[]'; e text; k int := 0;
        top int; nv int; ids int[]; spent bigint; minsp bigint; nmin int; win int; txt text; second int; parts text; pa text[];
begin
  select * into rd from bid_rounds where status = 'open' for update limit 1;
  if not found then return 0; end if;
  for p in select player_id, max(amount) mx, count(*) nb, min(created_at) t0 from bids where round_id = rd.id
            group by player_id order by max(amount) desc, min(created_at) loop
    if exists (select 1 from roster where player_id = p.player_id) then
      update bids set result = 'invalid', reason = 'Ο παίκτης είχε ήδη σύλλογο στο κλείσιμο.' where round_id = rd.id and player_id = p.player_id;
      continue;
    end if;
    for b in select * from bids where round_id = rd.id and player_id = p.player_id loop
      e := efel_check_add(b.club_id, b.player_id, b.amount);
      if e <> '' then update bids set result = 'invalid', reason = 'Η προσφορά δεν μέτρησε: ' || e where id = b.id; end if;
    end loop;
    select max(amount) into top from bids where round_id = rd.id and player_id = p.player_id and result is null;
    if top is null then continue; end if;
    select array_agg(club_id order by club_id), count(*) into ids, nv from bids where round_id = rd.id and player_id = p.player_id and result is null and amount = top;
    select max(amount) into second from bids where round_id = rd.id and player_id = p.player_id and result is null and amount < top;
    win := null;
    if nv = 1 then
      win := ids[1];
      txt := format('Η %s έδωσε την υψηλότερη προσφορά: %s GP%s. Ο παίκτης πηγαίνει στην %s.',
        (select name from clubs where id = win), efel_fmt(top),
        case when second is not null then format(' (επόμενη %s GP)', efel_fmt(second)) else ' (μοναδική προσφορά)' end,
        (select name from clubs where id = win));
    else
      pa := '{}'; minsp := null;
      for b in select c.id, c.name, coalesce((select sum(paid) from roster r where r.club_id = c.id),0) sp
                 from clubs c where c.id = any(ids) order by 3, c.name loop
        pa := pa || format('η %s %s GP', b.name, efel_fmt(b.sp));
        if minsp is null then minsp := b.sp; end if;
      end loop;
      parts := array_to_string(pa[1:array_length(pa,1)-1], ', ') || ' και ' || pa[array_length(pa,1)];
      select count(*) into nmin from clubs c where c.id = any(ids) and coalesce((select sum(paid) from roster r where r.club_id = c.id),0) = minsp;
      txt := format('Προσφέρατε %s %s GP. Ως εκείνη την κατακύρωση είχε ξοδέψει %s.',
        case when nv = 2 then 'και οι δύο' else format('και οι %s', nv) end, efel_fmt(top), parts);
      if nmin = 1 then
        select c.id into win from clubs c where c.id = any(ids) and coalesce((select sum(paid) from roster r where r.club_id = c.id),0) = minsp;
        txt := txt || format(' Ο παίκτης πηγαίνει στην %s.', (select name from clubs where id = win));
      else
        txt := txt || ' Είχατε ξοδέψει τα ίδια, οπότε ο παίκτης απέρριψε τις προτάσεις και μένει ελεύθερος.';
      end if;
    end if;
    update bids set result = case when club_id = win then 'won' else 'lost' end, reason = txt
     where round_id = rd.id and player_id = p.player_id and result is null;
    update bids set result = 'rejected' where round_id = rd.id and player_id = p.player_id and result = 'lost' and win is null;
    if win is null then
      rej := rej || jsonb_build_array(jsonb_build_array(p.player_id, top, nv));
      continue;
    end if;
    perform efel_acquire(win, p.player_id, top, 'bid');
    update clubs set budget = budget - top where id = win;
    k := k + 1;
    items := items || jsonb_build_array(jsonb_build_array(win, p.player_id, top, p.nb));
  end loop;
  update bid_rounds set status = 'closed', closed_at = now() where id = rd.id;
  perform efel_news('round', jsonb_build_object('round', rd.no, 'items', items, 'rejected', rej));
  return k;
end $function$
;

CREATE OR REPLACE FUNCTION public.efel_confirm_activation(p_player bigint, p_terms boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); r roster;
begin
  if p_terms is not true then raise exception 'Πρέπει να επιβεβαιώσεις ότι έχεις την κάρτα στο eFootball.'; end if;
  select * into r from roster where player_id = p_player and club_id = c for update;
  if not found then raise exception 'Ο παίκτης δεν είναι στο ρόστερ σου.'; end if;
  if r.activation = 'active' then return; end if;
  if r.activation = 'locked' and not (cfg('window_open') #>> '{}')::boolean then
    raise exception 'Η ενεργοποίηση είναι κλειδωμένη μέχρι το επόμενο μεταγραφικό παράθυρο.'; end if;
  update roster set activation = 'active', activation_deadline = null where player_id = p_player;
  perform efel_log('activation_confirmed', jsonb_build_object('player', p_player, 'rule', cfg('rule_version')));
end $function$
;

CREATE OR REPLACE FUNCTION public.efel_forfeits()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m record; hh boolean; ah boolean; k int := 0; hg int; ag int; fd int := coalesce(cfg_int('forfeit_days'), 3);
begin
  if (cfg('phase') #>> '{}') <> 'season' then return 0; end if;
  for m in select mt.* from matches mt join leagues l on l.id = mt.league_id
            where l.kind = 'human' and mt.season_no = cfg_int('season_no') and mt.status in ('open','reported','disputed')
              and efel_md_date(mt.md) + fd < current_date loop
    hh := efel_human_club(m.home); ah := efel_human_club(m.away);
    continue when hh and ah;
    if m.status = 'reported' and efel_human_club(m.reported_by) then
      hg := m.hg; ag := m.ag;
    elsif coalesce(cfg('forfeit_mode') #>> '{}', 'sim') = 'sim' then
      hg := efel_poisson(greatest(0.3, 1.45 + (efel_strength(m.home)-efel_strength(m.away))/8));
      ag := efel_poisson(greatest(0.3, 1.15 - (efel_strength(m.home)-efel_strength(m.away))/8));
    elsif hh then hg := 3; ag := 0;
    elsif ah then hg := 0; ag := 3;
    else hg := 0; ag := 0; end if;
    perform efel_finalize(m.id, hg, ag);
    update matches set decided = case when coalesce(cfg('forfeit_mode') #>> '{}', 'sim') = 'sim' and not (m.status = 'reported' and efel_human_club(m.reported_by)) then 'sim' else 'forfeit' end where id = m.id;
    perform efel_news('note', jsonb_build_object('text', format('%sη αγωνιστική: %s - %s %s-%s. ' || case when coalesce(cfg('forfeit_mode') #>> '{}', 'sim') = 'sim' and not (m.status = 'reported' and efel_human_club(m.reported_by)) then 'Προσομοίωση από τα ρόστερ' else 'Κατακύρωση' end || ', γιατί %s δεν είχε manager %s μέρες μετά την ημερομηνία του αγώνα.',
      m.md, (select name from clubs where id = m.home), (select name from clubs where id = m.away), hg, ag,
      case when not hh and not ah then 'κανένας σύλλογος' when not hh then 'η ' || (select name from clubs where id = m.home) else 'η ' || (select name from clubs where id = m.away) end, fd)), m.league_id);
    k := k + 1;
  end loop;
  return k;
end $function$
;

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
      ask := (ceil(greatest(r.paid, r.price) * 1.15 / 1000) * 1000)::int;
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

CREATE OR REPLACE FUNCTION public.efel_respond_offer(p_offer integer, p_accept boolean, p_terms boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); o offers;
begin
  select * into o from offers where id = p_offer for update;
  if not found or o.status <> 'open' then raise exception 'Η πρόταση δεν είναι πια ανοιχτή.'; end if;
  if c not in (o.to_club, o.from_club) then raise exception 'Η πρόταση δεν σε αφορά.'; end if;
  if p_accept is null then raise exception 'Διάλεξε αποδοχή ή απόρριψη της πρότασης.'; end if;
  if not p_accept then
    update offers set status = case when c = o.from_club then 'cancelled' else 'rejected' end, decided_at = now() where id = p_offer;
    perform efel_log('offer_rejected', jsonb_build_object('offer', p_offer));
    return;
  end if;
  if coalesce(o.turn, o.to_club) <> c then raise exception 'Περιμένεις απάντηση από τον άλλο σύλλογο.'; end if;
  if p_terms is not true then raise exception 'Αποδέξου τους όρους: η μεταγραφή είναι οριστική.'; end if;
  perform efel_close_deal(o);
  perform efel_log('offer_accepted', jsonb_build_object('offer', p_offer, 'rule', cfg('rule_version')));
end $function$
;

CREATE OR REPLACE FUNCTION public.efel_set_config(p_key text, p_value jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  if p_key in ('efb_gp','efel_ratio') then raise exception 'Η τιμολόγηση βάσει OVR έχει τεθεί σε αναμονή. Ανανέωσε την εφαρμογή.'; end if;
  insert into config(key, value) values (p_key, p_value) on conflict (key) do update set value = excluded.value;
  perform efel_log('set_config', jsonb_build_object('key', p_key, 'value', p_value));
  if p_key = 'window_open' and p_value = 'true'::jsonb then
    perform efel_news('window', jsonb_build_object('open', true));
  end if;
end $function$
;
