-- efel-prod94: αποφάσεις Billy (30/11) μετά την προσομοίωση.
-- 4) Όρια τιμής στις μεταγραφές μεταξύ managers: 50%–200% της αξίας EFEL (χρήματα + αξία ανταλλαγής).
-- 5) Εκπρόθεσμοι αγώνες (report_days μετά την ημερομηνία) λύνονται αυτόματα: δηλωμένο σκορ → επικυρώνεται,
--    πρόταση ώρας χωρίς απάντηση → 3-0 υπέρ αυτού που πρότεινε, αλλιώς προσομοίωση από τα ρόστερ. Οι αμφισβητήσεις μένουν στη διοργάνωση.
-- 6) Νέος manager εκτός μεταγραφικής: ειδική περίοδος 72 ωρών για αγορές ελεύθερων, μόνο ως τους reserve_to (18) παίκτες.
-- 8) Κλείδωμα ενεργοποίησης μέσα σε ανοιχτή μεταγραφική: ξεκλειδώνει στο ΕΠΟΜΕΝΟ παράθυρο, όχι αμέσως.
insert into config(key, value) values ('transfer_min_pct', '50'), ('transfer_max_pct', '200'), ('late_join_hours', '72')
on conflict (key) do nothing;

create or replace function public.efel_offer_value_check(p_from integer, p_to integer, p_player bigint, p_gp integer, p_swap bigint)
 returns text language plpgsql stable security definer set search_path to 'public' as $function$
declare pr int; val bigint; lo int := coalesce(cfg_int('transfer_min_pct'), 0); hi int := coalesce(cfg_int('transfer_max_pct'), 0);
begin
  if coalesce((select is_auto from clubs where id = p_from), true) or coalesce((select is_auto from clubs where id = p_to), true) then return ''; end if;
  select price into pr from players where id = p_player;
  val := coalesce(p_gp, 0) + coalesce((select price from players where id = p_swap), 0);
  if lo > 0 and val < ceil(pr * lo / 100.0) then
    return format('Μεταξύ managers η πρόταση πρέπει να αξίζει τουλάχιστον %s GP (%s%% της αξίας του παίκτη, μετρά και η ανταλλαγή).', efel_fmt(ceil(pr * lo / 100.0)::bigint), lo);
  end if;
  if hi > 0 and val > floor(pr * hi / 100.0) then
    return format('Μεταξύ managers η πρόταση δεν μπορεί να ξεπερνά τα %s GP (%s%% της αξίας του παίκτη, μετρά και η ανταλλαγή).', efel_fmt(floor(pr * hi / 100.0)::bigint), hi);
  end if;
  return '';
end $function$;
revoke all on function public.efel_offer_value_check(integer, integer, bigint, integer, bigint) from public, anon;
grant execute on function public.efel_offer_value_check(integer, integer, bigint, integer, bigint) to authenticated;


CREATE OR REPLACE FUNCTION public.efel_make_offer(p_player bigint, p_gp integer, p_swap bigint DEFAULT NULL::bigint)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); owner int; e text; oid int;
begin
  perform efel_lock_clubs(array[c]);
  if (cfg('phase') #>> '{}') <> 'season' then raise exception 'Οι προτάσεις ανοίγουν όταν ξεκινήσει η σεζόν.'; end if;
  if exists (select 1 from offers where status='agreed' and player_id=p_player) then
    raise exception 'Ο παίκτης έχει ήδη προσυμφωνήσει με άλλο σύλλογο.'; end if;
  select club_id into owner from roster where player_id = p_player;
  if owner is null then raise exception 'Ο παίκτης είναι ελεύθερος: αγόρασέ τον από την αγορά.'; end if;
  if owner = c then raise exception 'Ο παίκτης είναι ήδη δικός σου.'; end if;
  if p_gp < 0 or (p_gp = 0 and p_swap is null) then raise exception 'Βάλε GP ή παίκτη σε ανταλλαγή.'; end if;
  if p_swap is not null and not exists (select 1 from roster where player_id = p_swap and club_id = c) then
    raise exception 'Ο παίκτης της ανταλλαγής δεν είναι δικός σου.'; end if;
  if exists (select 1 from offers where status='open' and from_club=c and player_id=p_player) then
    raise exception 'Έχεις ήδη ανοιχτή πρόταση για αυτόν τον παίκτη.'; end if;
  if (efel_finance(c)->>'budget')::bigint - (efel_finance(c)->>'in_offers')::bigint < p_gp then
    raise exception 'Δεν σου φτάνουν τα GP (μετράνε και οι άλλες ανοιχτές προτάσεις σου).'; end if;
  e := efel_offer_value_check(c, owner, p_player, p_gp, p_swap); if e <> '' then raise exception '%', e; end if;
  e := efel_check_add(c, p_player, p_gp, p_swap); if e <> '' then raise exception '%', e; end if;
  insert into offers(from_club, to_club, player_id, gp, swap_player, expires_at, turn, history)
  values (c, owner, p_player, p_gp, p_swap, now() + make_interval(hours => cfg_int('offer_hours')::int), owner,
          jsonb_build_array(jsonb_build_object('by', c, 'gp', p_gp, 'swap', p_swap, 'ts', now())))
  returning id into oid;
  perform efel_log('offer', jsonb_build_object('offer', oid, 'player', p_player, 'gp', p_gp, 'swap', p_swap));
  return oid;
end $function$;

CREATE OR REPLACE FUNCTION public.efel_counter_offer(p_offer integer, p_gp integer, p_swap bigint, p_note text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); o offers; e text;
begin
  select * into o from offers where id = p_offer for update;
  if found then perform efel_lock_clubs(array[o.from_club, o.to_club]); end if;
  if not found or o.status <> 'open' then raise exception 'Η πρόταση δεν είναι πια ανοιχτή.'; end if;
  if coalesce(o.turn, o.to_club) <> c then raise exception 'Περιμένεις απάντηση από τον άλλο σύλλογο.'; end if;
  if o.round >= cfg_int('counter_rounds') then raise exception 'Έφτασε το όριο γύρων: αποδέξου ή απόρριψε.'; end if;
  if p_gp < 0 or (p_gp = 0 and p_swap is null) then raise exception 'Βάλε GP ή παίκτη σε ανταλλαγή.'; end if;
  if p_swap is not null and not exists (select 1 from roster where player_id = p_swap and club_id = o.from_club) then
    raise exception 'Ο παίκτης της ανταλλαγής πρέπει να ανήκει στον αγοραστή.'; end if;
  if c = o.from_club and (efel_finance(c)->>'budget')::bigint - (efel_finance(c)->>'in_offers')::bigint + o.gp < p_gp then
    raise exception 'Δεν σου φτάνουν τα GP.'; end if;
  e := efel_offer_value_check(o.from_club, o.to_club, o.player_id, p_gp, p_swap); if e <> '' then raise exception '%', e; end if;
  perform efel_counter_internal(o, c, p_gp, p_swap, nullif(left(trim(coalesce(p_note,'')),200),''));
  perform efel_log('counter', jsonb_build_object('offer', p_offer, 'gp', p_gp, 'swap', p_swap));
end $function$;

CREATE OR REPLACE FUNCTION public.efel_close_deal(o offers)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare e text;
begin
  e := efel_offer_min_check(o); if e <> '' then raise exception '%', e; end if;
  e := efel_offer_value_check(o.from_club, o.to_club, o.player_id, o.gp, o.swap_player); if e <> '' then raise exception '%', e; end if;
  if (cfg('window_open') #>> '{}')::boolean then perform efel_execute_offer(o); return; end if;
  if not exists (select 1 from roster where player_id = o.player_id and club_id = o.to_club) then
    raise exception 'Ο παίκτης δεν ανήκει πια στον σύλλογο.'; end if;
  update offers set status = 'agreed', decided_at = now() where id = o.id;
  update offers set status = 'invalid', decided_at = now(), note = 'Ο παίκτης έχει ήδη προσυμφωνήσει με άλλο σύλλογο.'
   where player_id = o.player_id and status = 'open' and id <> o.id;
  perform efel_news('agreed', jsonb_build_object('player', o.player_id, 'from', o.to_club, 'to', o.from_club, 'gp', o.gp, 'swap', o.swap_player));
end $function$;

create or replace function public.efel_late_until(c integer)
 returns timestamptz language plpgsql stable security definer set search_path to 'public' as $function$
declare st timestamptz; w jsonb; h int := coalesce(cfg_int('late_join_hours'), 0);
begin
  if h <= 0 or c is null or (cfg('phase') #>> '{}') <> 'season' then return null; end if;
  select started_at into st from club_managers where club_id = c and ended_at is null;
  if st is null or st + make_interval(hours => h) <= now() then return null; end if;
  -- μόνο αν ανέλαβε εκτός μεταγραφικής (αν ανέλαβε μέσα σε παράθυρο, είχε ήδη την ευκαιρία)
  for w in select * from jsonb_array_elements(efel_window_dates()) loop
    if st::date between (w->>'from')::date and (w->>'to')::date then return null; end if;
  end loop;
  if (select count(*) from roster where club_id = c) >= efel_reserve_to() then return null; end if;
  return st + make_interval(hours => h);
end $function$;
revoke all on function public.efel_late_until(integer) from public, anon;
grant execute on function public.efel_late_until(integer) to authenticated;

CREATE OR REPLACE FUNCTION public.efel_buy_free(p_player bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); pr int; e text; late boolean := false;
begin
  perform efel_lock_clubs(array[c]);
  if not (cfg('window_open') #>> '{}')::boolean then
    late := efel_late_until(c) is not null;
    if not late then raise exception 'Η μεταγραφική περίοδος είναι κλειστή.'; end if;
  end if;
  if exists (select 1 from bid_rounds where status = 'open') then raise exception 'Τρέχει γύρος κρυφών προσφορών: κάνε προσφορά στον γύρο.'; end if;
  perform 1 from players where id = p_player for update;
  if exists (select 1 from roster where player_id = p_player) then raise exception 'Ο παίκτης ανήκει ήδη σε σύλλογο.'; end if;
  select price into pr from players where id = p_player;
  if pr is null then raise exception 'Ο παίκτης δεν υπάρχει στον κατάλογο.'; end if;
  e := efel_check_add(c, p_player, pr); if e <> '' then raise exception '%', e; end if;
  perform efel_acquire(c, p_player, pr, 'buy');
  update clubs set budget = budget - pr where id = c;
  perform efel_news('buy', jsonb_build_object('club', c, 'player', p_player, 'price', pr, 'late', late));
  perform efel_log('buy', jsonb_build_object('player', p_player, 'price', pr));
end $function$;

CREATE OR REPLACE FUNCTION public.efel_finance(c integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare bud bigint; n int; bids_sum bigint := 0; offers_sum bigint := 0; reserve bigint;
begin
  select budget into bud from clubs where id = c;
  select count(*) into n from roster where club_id = c;
  if c = efel_my_club() or efel_is_admin() then
    select coalesce(sum(b.amount),0) into bids_sum from bids b join bid_rounds r on r.id=b.round_id
      where b.club_id = c and r.status = 'open';
  end if;
  select coalesce(sum(gp),0) into offers_sum from offers where from_club = c and status in ('open','agreed');
  reserve := greatest(0, (efel_reserve_to() - n) * cfg_int('min_price'));
  return jsonb_build_object('budget', bud, 'in_bids', bids_sum, 'in_offers', offers_sum,
    'reserve', reserve, 'reserve_to', efel_reserve_to(), 'free', bud - bids_sum - offers_sum - reserve, 'roster', n, 'late_until', efel_late_until(c));
end $function$;

create or replace function public.efel_overdue()
 returns integer language plpgsql security definer set search_path to 'public' as $function$
declare m record; k int := 0; rd int := coalesce(cfg_int('report_days'), 4); hs numeric; as_ numeric; hg int; ag int; how text; txt text;
begin
  if (cfg('phase') #>> '{}') <> 'season' then return 0; end if;
  for m in select mt.* from matches mt join leagues l on l.id = mt.league_id
            where l.kind = 'human' and mt.season_no = cfg_int('season_no') and mt.status in ('open','reported')
              and efel_md_date(mt.md) + rd < current_date
              and efel_human_club(mt.home) and efel_human_club(mt.away) loop
    if m.status = 'reported' then
      hg := m.hg; ag := m.ag; how := 'auto_confirm';
      txt := 'Το σκορ που δηλώθηκε επικυρώθηκε, γιατί ο αντίπαλος δεν απάντησε ως την προθεσμία.';
    elsif m.time_proposed_by is not null and m.time_agreed is null then
      if m.time_proposed_by = m.home then hg := 3; ag := 0; else hg := 0; ag := 3; end if; how := 'overdue_walkover';
      txt := format('Κατακύρωση 3-0 υπέρ της %s: πρότεινε ώρα και ο αντίπαλος δεν απάντησε ως την προθεσμία.', (select name from clubs where id = m.time_proposed_by));
    else
      hs := efel_strength(m.home); as_ := efel_strength(m.away);
      hg := efel_poisson(greatest(0.3, 1.45 + (hs-as_)/8)); ag := efel_poisson(greatest(0.3, 1.15 - (hs-as_)/8)); how := 'overdue_sim';
      txt := 'Προσομοίωση από τα ρόστερ: δεν δηλώθηκε σκορ ως την προθεσμία.';
    end if;
    perform efel_finalize(m.id, hg, ag, how = 'overdue_sim');
    update matches set decided = how where id = m.id;
    perform efel_news('note', jsonb_build_object('text', format('%sη αγωνιστική: %s - %s %s-%s. %s', m.md,
      (select name from clubs where id = m.home), (select name from clubs where id = m.away), hg, ag, txt)), m.league_id);
    k := k + 1;
  end loop;
  return k;
end $function$;
revoke all on function public.efel_overdue() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.efel_tick()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m record; hs numeric; as_ numeric; n_sim int := 0; n_exp int; n_lock int; n_round int := 0; n_mkt int; n_win int; n_ff int;
begin
  n_win := efel_window_sync();
  if (cfg('window_open') #>> '{}')::boolean then perform efel_execute_agreed(); end if;
  for m in select mt.* from matches mt join leagues l on l.id = mt.league_id
            where l.kind = 'auto' and mt.status = 'open' and mt.season_no = cfg_int('season_no')
              and efel_md_date(mt.md) <= current_date and (cfg('phase') #>> '{}') = 'season'
            order by mt.md loop
    hs := efel_strength(m.home); as_ := efel_strength(m.away);
    perform efel_finalize(m.id, efel_poisson(greatest(0.3, 1.45 + (hs-as_)/8)), efel_poisson(greatest(0.3, 1.15 - (hs-as_)/8)), true);
    n_sim := n_sim + 1;
  end loop;
  n_ff := efel_forfeits() + efel_overdue();
  update offers set status = 'expired', decided_at = now() where status = 'open' and expires_at < now();
  get diagnostics n_exp = row_count;
  update roster set activation = 'locked'
   where activation in ('pending','unable') and activation_deadline < now();
  get diagnostics n_lock = row_count;
  if exists (select 1 from bid_rounds where status='open' and closes_at < now()) then
    n_round := efel_close_round_internal();
  end if;
  n_mkt := efel_auto_market();
  return jsonb_build_object('simulated', n_sim, 'expired', n_exp, 'locked', n_lock, 'round_won', n_round,
                            'market', n_mkt, 'window', n_win, 'forfeits', n_ff);
end $function$;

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
  if r.activation = 'locked' and r.activation_deadline is not null and exists (
       select 1 from jsonb_array_elements(efel_window_dates()) w
        where current_date between (w->>'from')::date and (w->>'to')::date and r.activation_deadline::date >= (w->>'from')::date) then
    raise exception 'Η ενεργοποίηση κλείδωσε μέσα σε αυτή τη μεταγραφική: ξεκλειδώνει στο επόμενο μεταγραφικό παράθυρο.'; end if;
  update roster set activation = 'active', activation_deadline = null where player_id = p_player;
  perform efel_log('activation_confirmed', jsonb_build_object('player', p_player, 'rule', cfg('rule_version')));
end $function$;
