-- 73_guards.sql · 10/12/2026
-- Billy (10/12, 00:42): «κλείσε τα, να μην έχουμε εκκρεμότητες». Δύο κενά που βρέθηκαν μαζί με τις 71 και 72.
-- 1) Παίκτης κάτω από catalog_min_ovr μπαίνει στη λίγκα μόνο ως ανακάλυψη. Ως τώρα το τηρούσε μόνο η σελίδα (δεν τον έδειχνε)·
--    με απευθείας κλήση (efel_buy_free, efel_place_bid, efel_make_offer) περνούσε. Ο έλεγχος μπαίνει στο efel_check_add, από όπου περνούν
--    όλες οι αποκτήσεις, και το efel_academy_sign δηλώνει ρητά ότι είναι ανακάλυψη. Όποιος έχει ήδη ανακαλυφθεί κυκλοφορεί κανονικά.
-- 2) efel_npc_negotiate: ο αυτόματος έκανε χώρο στο ρόστερ (αποδέσμευε τον πιο αδύναμό του) πριν αποφασίσει. Τώρα μόνο όταν δέχεται,
--    και αν η συμφωνία δεν ολοκληρωθεί η αποδέσμευση ακυρώνεται. Για την αντιπρόταση ελέγχονται μόνο τα χρήματα.

create or replace function public.efel_check_add(c integer, pid bigint, cost bigint, minus bigint default null::bigint) returns text
language plpgsql stable security definer set search_path to 'public' as $function$
declare n int; ng int; g text; q int; bud bigint; pgp int; povr int; maxr int := cfg_int('max_roster'); minp int := cfg_int('min_price'); rt int := efel_reserve_to();
        bm int := coalesce(cfg_int('build_max_roster'), 0); auto boolean;
begin
  select grp(pos), gp, ovr into g, pgp, povr from players where id = pid;
  -- κάρτα χωρίς τιμή GP (πάνω από το όριο του καταλόγου) δεν διατίθεται μέχρι να οριστεί τιμή
  if coalesce(pgp, 0) = 0 and povr >= coalesce(cfg_int('catalog_min_ovr'), 0)
     and not exists (select 1 from players where id = pid and discovered_by is not null) then
    return 'Η κάρτα δεν έχει ακόμα τιμή GP και δεν διατίθεται στη λίγκα.';
  end if;
  -- 73 (10/12): παίκτης κάτω από το όριο του καταλόγου μπαίνει στη λίγκα μόνο ως ανακάλυψη (efel_academy_sign).
  -- Όποιος έχει ήδη ανακαλυφθεί (discovered_by) κυκλοφορεί κανονικά.
  if povr < coalesce(cfg_int('catalog_min_ovr'), 0)
     and not exists (select 1 from players where id = pid and discovered_by is not null)
     and coalesce(current_setting('efel.academy_ok', true), '') <> '1' then
    return 'Ο παίκτης είναι κάτω από το όριο του καταλόγου: μπαίνει στη λίγκα μόνο ως ανακάλυψη.';
  end if;
  select count(*) into n from roster where club_id = c and player_id is distinct from minus;
  select count(*) into ng from roster r join players p on p.id = r.player_id
    where r.club_id = c and grp(p.pos) = g and r.player_id is distinct from minus;
  q := (cfg('quota') ->> g)::int;
  select budget, is_auto into bud, auto from clubs where id = c;
  if n >= maxr then return 'Το ρόστερ είναι γεμάτο.'; end if;
  if bm > 0 and bm < maxr and not coalesce(auto, false) and n >= bm and efel_build_phase() then
    return format('Στο χτίσιμο της ομάδας το όριο είναι %s παίκτες. Οι υπόλοιπες θέσεις ως τους %s μένουν για τη σεζόν.', bm, maxr);
  end if;
  if ng >= q then return format('Έφτασες το όριο θέσης (%s: %s).', g, q); end if;
  if bud < cost then return format('Δεν σου φτάνουν τα χρήματα: χρειάζεσαι %s GP, έχεις %s GP.', efel_fmt(cost), efel_fmt(bud)); end if;
  if bud - cost < greatest(0, rt - n - 1) * minp then
    return format('Πρέπει να μείνουν %s GP για να φτάσεις τους %s παίκτες (%s GP για κάθε κενή θέση).',
                  efel_fmt(greatest(0, rt - n - 1) * minp), rt, efel_fmt(minp));
  end if;
  return '';
end $function$;

create or replace function public.efel_academy_sign(p_req integer, p_player bigint, p_by uuid, p_note text) returns integer
language plpgsql security definer set search_path to 'public' as $function$
declare r scout_requests; pl players; c int; price int; e text; mx int := coalesce(cfg_int('academy_season_max'), 5);
        used int; fin jsonb; bids_sum bigint; n int; room bigint; b record; cname text;
begin
  perform 1 from bid_rounds where status = 'open' for update;  -- όχι μαζί με το κλείσιμο γύρου
  select * into r from scout_requests where id = p_req for update;
  if not found then raise exception 'Το αίτημα δεν υπάρχει.'; end if;
  c := r.club_id;
  perform efel_lock_clubs(array[c]);
  select * into pl from players where id = p_player for update;
  price := efel_academy_cost(pl.price);
  select name into cname from clubs where id = c;

  select count(*) into used from scout_requests
   where club_id = c and status = 'approved' and season_no = cfg_int('season_no') and id <> p_req;
  if used >= mx then raise exception 'Η % έχει ήδη % ανακαλύψεις αυτή τη σεζόν.', cname, used; end if;

  -- οι κρυφές προσφορές του ίδιου συλλόγου για τον παίκτη δεν χρειάζονται πια· των άλλων ακυρώνονται και ελευθερώνονται
  for b in delete from bids x using bid_rounds rd where rd.id = x.round_id and rd.status = 'open' and x.player_id = p_player
           returning x.club_id loop
    if b.club_id <> c then
      perform efel_notify_clubs(array[b.club_id], 'offer', 'Η προσφορά σου ακυρώθηκε',
        format('Ο %s έγινε ανακάλυψη άλλου συλλόγου. Η κρυφή προσφορά σου γι'' αυτόν ελευθερώθηκε.', pl.name), '#market');
    end if;
  end loop;

  -- 73: μόνο εδώ επιτρέπεται παίκτης κάτω από το όριο του καταλόγου (βλ. efel_check_add)
  perform set_config('efel.academy_ok', '1', true);
  e := efel_check_add(c, p_player, price);
  perform set_config('efel.academy_ok', '', true);
  if e <> '' then raise exception '%', e; end if;
  -- ελεύθερα χρήματα: budget μείον κρυφές προσφορές, προτάσεις, συμφωνίες και απόθεμα ρόστερ
  fin := efel_finance(c);
  select coalesce(sum(x.amount), 0) into bids_sum from bids x join bid_rounds rd on rd.id = x.round_id where x.club_id = c and rd.status = 'open';
  select count(*) into n from roster where club_id = c;
  room := (fin->>'budget')::bigint - bids_sum - (fin->>'in_offers')::bigint - (fin->>'in_sagas')::bigint
          - greatest(0, efel_reserve_to() - n - 1) * cfg_int('min_price');
  if room < price then
    raise exception 'Τα ελεύθερα χρήματα της % δεν φτάνουν τώρα (μετράνε και οι δεσμεύσεις της).', cname;
  end if;

  perform efel_acquire(c, p_player, price, 'academy');
  update clubs set budget = budget - price where id = c;
  update players set discovered_by = c, discovered_at = coalesce(discovered_at, now()) where id = p_player;
  update scout_requests set status = 'approved', player_id = p_player, cost = price, season_no = cfg_int('season_no'),
         decision_note = coalesce(nullif(btrim(p_note), ''), decision_note),
         decided_by = coalesce(decided_by, p_by), decided_at = coalesce(decided_at, now())
   where id = p_req;
  perform efel_news('buy', jsonb_build_object('club', c, 'player', p_player, 'price', price, 'academy', true));
  perform efel_notify(r.user_id, 'league', 'Νέα ανακάλυψη',
    format('Ο %s ήρθε από το εξωτερικό και μπήκε στο ρόστερ σου ως ανακάλυψη. Ενεργοποίησέ τον μέσα σε %s ώρες.', pl.name, cfg_int('activation_hours')), '#club', 'academy:' || p_req);
  perform efel_log('academy_sign', jsonb_build_object('id', p_req, 'club', c, 'player', p_player, 'price', price));
  return price;
end $function$;

create or replace function public.efel_npc_negotiate() returns integer
language plpgsql security definer set search_path to 'public' as $function$
declare o offers; r record; ask int; offered int; first_gp int; maxpay int; k int := 0; e text; nm text; mid int; pr int; fp int;
        sw int; first_tot int; tot int; prev_swid bigint; prev_sw int; prev_tot int; cgp int;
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
      -- 72 (10/12): ο παίκτης που δίνει ο αυτόματος σε ανταλλαγή μετρά στο σύνολο που πληρώνει, με την αξία του.
      -- Πριν μετρούσαν μόνο τα GP: αντιπρόταση «0 GP + ο παίκτης σου των 100.000» περνούσε ως φθηνή.
      first_tot := first_gp + coalesce((select price from players where id = nullif(o.history->0->>'swap', '')::bigint), 0);
      sw := coalesce((select price from players where id = o.swap_player), 0);
      tot := o.gp + sw;
      -- η τελευταία δική του πρόταση (η προτελευταία εγγραφή: η τελευταία είναι η αντιπρόταση του manager)
      prev_swid := nullif(o.history->-2->>'swap', '')::bigint;
      prev_sw := coalesce((select price from players where id = prev_swid), 0);
      prev_tot := coalesce((o.history->-2->>'gp')::int, first_gp) + prev_sw;
      maxpay := greatest(first_tot, least(
        (ceil(first_tot * (1 + cfg_int('npc_max_raise_pct') / 100.0) / 1000) * 1000)::int,
        (floor(pr * coalesce(cfg_int('npc_pay_pct'), 120) / 100.0 * (1 + fp / 100.0) / 1000) * 1000)::int));
      mid := least((ceil((prev_tot + maxpay) / 2000.0) * 1000)::int, maxpay);
      cgp := greatest(0, mid - prev_sw);
      if tot <= maxpay then
        -- 73 (10/12): χώρος στο ρόστερ γίνεται μόνο όταν η πρόταση γίνεται δεκτή. Αν δεν ολοκληρωθεί, η αποδέσμευση ακυρώνεται μαζί της.
        begin
          perform efel_auto_make_room(o.from_club, o.player_id, o.swap_player);
          e := efel_check_add(o.from_club, o.player_id, o.gp, o.swap_player);
          if e <> '' then raise exception '%', e; end if;
          perform efel_close_deal(o); k := k + 1;
        exception when others then
          update offers set status='rejected', decided_at=now(), note = format('Η %s δεν μπορεί να ολοκληρώσει: %s', nm, sqlerrm) where id=o.id;
        end;
      elsif o.round < cfg_int('counter_rounds') and maxpay > prev_tot
            and (prev_swid is null or exists (select 1 from roster where player_id = prev_swid and club_id = o.from_club))
            and (select c2.budget >= cgp and c2.budget - cgp >= greatest(0, efel_reserve_to() - (select count(*) from roster where club_id = c2.id) - 1) * cfg_int('min_price')
                   from clubs c2 where c2.id = o.from_club) then
        -- πάνω από το όριο: μένει στη δική του ανταλλαγή (ή σε καμία) και ανεβάζει μόνο τα GP
        perform efel_counter_internal(o, o.from_club, cgp, prev_swid,
          case when o.swap_player is not null and o.swap_player is distinct from prev_swid
               then format('Η %s δεν δίνει τον %s σε αυτή την αξία. Ανεβαίνει ως %s GP.', nm, (select name from players where id = o.swap_player), efel_fmt(cgp))
               else format('Η %s ανεβαίνει ως %s GP.', nm, efel_fmt(cgp)) end);
        k := k + 1;
      else
        update offers set status='rejected', decided_at=now(),
          note = format('Η %s δεν πάει πάνω από %s GP%s.', nm, efel_fmt(maxpay), case when sw > 0 or prev_sw > 0 then ' συνολικά (μετρά και η αξία του παίκτη της ανταλλαγής)' else '' end) where id=o.id;
      end if;
    end if;
  end loop;
  return k;
end $function$;
