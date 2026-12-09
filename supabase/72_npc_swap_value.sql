-- 72_npc_swap_value.sql · 10/12/2026
-- Antonis (Manchester United) προς Billy, 00:33: η Napoli πρότεινε 35.000 για τον Malcom (αξία 34.000)· αντιπρότεινε «0 GP + Dean Huijsen»
-- (παίκτης της Napoli, αξία 100.000) και ο αυτόματος το δέχτηκε. Αιτία: όταν αγοραστής είναι αυτόματος, το efel_npc_negotiate σύγκρινε
-- μόνο τα GP με το όριό του και αγνοούσε την αξία του δικού του παίκτη που έδινε σε ανταλλαγή.
-- Τώρα όλα μετριούνται σε σύνολο (GP + αξία παίκτη ανταλλαγής): όριο, αποδοχή, αντιπρόταση. Χωρίς ανταλλαγή η συμπεριφορά μένει ίδια.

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
      perform efel_auto_make_room(o.from_club, o.player_id, o.swap_player);
      e := efel_check_add(o.from_club, o.player_id, o.gp, o.swap_player);
      if tot <= maxpay and e = '' then
        begin perform efel_close_deal(o); k := k + 1;
        exception when others then
          update offers set status='rejected', decided_at=now(), note = format('Η %s δεν μπορεί να ολοκληρώσει: %s', nm, sqlerrm) where id=o.id;
        end;
      elsif tot > maxpay and o.round < cfg_int('counter_rounds') and maxpay > prev_tot
            and (prev_swid is null or exists (select 1 from roster where player_id = prev_swid and club_id = o.from_club))
            and efel_check_add(o.from_club, o.player_id, greatest(0, least((ceil((prev_tot + maxpay) / 2000.0) * 1000)::int, maxpay) - prev_sw), prev_swid) = '' then
        -- πάνω από το όριο: μένει στη δική του ανταλλαγή (ή σε καμία) και ανεβάζει μόνο τα GP
        mid := least((ceil((prev_tot + maxpay) / 2000.0) * 1000)::int, maxpay);
        cgp := greatest(0, mid - prev_sw);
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
