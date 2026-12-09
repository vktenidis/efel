-- EFEL · 62 · «Γρήγορος Ρουφιάνο» στη 24ωρη μεταγραφική της έναρξης (9/12/2026, απόφαση Billy 14:26)
-- Οι 48 ώρες της συμφωνίας σε εξέλιξη δεν χωράνε σε μεταγραφική 24 ωρών: οι παίκτες θα έφταναν 1–2 μέρες μετά το κλείσιμο,
-- όσοι έχουν κάτω από 23 δεν θα δήλωναν σκορ, θα έμπαιναν παίκτες έκτακτης ανάγκης και το όριο των 25 θα παρακαμπτόταν.
-- Μόνο όσο είναι ανοιχτή η μεταγραφική της έναρξης (config.pace.pre_close_at):
--   * κάθε συμφωνία κλείνει pre_close_lead_min (30) λεπτά πριν κλείσει η μεταγραφική, όλες μαζί (transfer_sagas.fast),
--   * διεκδίκηση: στο πρώτο μισό του χρόνου ως το κλείσιμο, με βήμα +35% (saga_step_claim)· ο πρώτος αγοραστής αμύνεται με +15% (saga_step_defend), και τα ίδια ποσοστά ισχύουν σε όλη τη σεζόν· το δεύτερο μισό μένει για απάντηση,
--   * με περισσότερες από μία προσφορές κερδίζει η υψηλότερη (χωρίς τις 12 ώρες επιλογής του πωλητή),
--   * στα τελευταία 30 λεπτά η αγορά ελεύθερου και η αποδοχή πρότασης γίνονται αμέσως, χωρίς διεκδίκηση,
--   * παίκτες στο ρόστερ + συμφωνίες σε εξέλιξη δεν ξεπερνούν το όριο του χτισίματος (25).
-- Στην υπόλοιπη σεζόν μένουν οι 48 ώρες· αλλάζουν μόνο τα ποσοστά (+35% / +15%). Κανόνας: καμία DELETE/UPDATE χωρίς WHERE.
insert into config(key, value) values ('saga_step_claim', '35'), ('saga_step_defend', '15'), ('pre_close_lead_min', '30') on conflict (key) do nothing;
alter table public.transfer_sagas add column if not exists fast boolean not null default false;

create or replace function public.efel_pre_close_at()
 returns timestamptz language sql stable security definer set search_path to 'public'
as $function$
  select case when (cfg('phase') #>> '{}') = 'season'
               and coalesce((cfg('pace') ->> 'season')::int = cfg_int('season_no'), false)
               and (cfg('pace') ->> 'pre_open_at')::timestamptz <= now()
               and (cfg('pace') ->> 'pre_close_at')::timestamptz > now()
              then (cfg('pace') ->> 'pre_close_at')::timestamptz end $function$;

-- true στα τελευταία λεπτά της μεταγραφικής της έναρξης: οι αποκτήσεις γίνονται αμέσως
create or replace function public.efel_pre_last()
 returns boolean language sql stable security definer set search_path to 'public'
as $function$
  select coalesce(now() >= efel_pre_close_at() - make_interval(mins => coalesce(cfg_int('pre_close_lead_min'), 30)::int), false) $function$;

create or replace function public.efel_pre_cap_check(c integer)
 returns text language sql stable security definer set search_path to 'public'
as $function$
  select case when efel_pre_close_at() is null or coalesce(cfg_int('build_max_roster'), 0) <= 0 then ''
              when (select count(*) from roster where club_id = c)
                 + (select count(*) from saga_bids b join transfer_sagas s on s.id = b.saga_id
                     where b.club_id = c and b.status = 'active' and s.status in ('open', 'deciding')) >= cfg_int('build_max_roster')
              then format('Με τους παίκτες και τις συμφωνίες που έχεις σε εξέλιξη φτάνεις το όριο των %s παικτών.', cfg_int('build_max_roster'))
              else '' end $function$;
revoke all on function public.efel_pre_close_at(), public.efel_pre_last(), public.efel_pre_cap_check(integer) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.efel_saga_start(p_player bigint, p_seller integer, p_offer integer, p_club integer, p_amount integer, p_swap bigint)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s transfer_sagas; h int := coalesce(cfg_int('saga_hours'), 48); rh int := coalesce(cfg_int('saga_rival_hours'), 24);
        pc timestamptz := efel_pre_close_at(); cl timestamptz; ru timestamptz;
begin
  if exists (select 1 from transfer_sagas where player_id = p_player and status in ('open','deciding')) then
    raise exception 'Για τον παίκτη τρέχει ήδη συμφωνία σε εξέλιξη: μπες με διεκδίκηση.';
  end if;
  if pc is not null then
    -- μεταγραφική της έναρξης: κλείνει λίγο πριν το τέλος της· μισός χρόνος για διεκδικήσεις, μισός για απάντηση
    cl := greatest(now(), pc - make_interval(mins => coalesce(cfg_int('pre_close_lead_min'), 30)::int));
    ru := now() + (cl - now()) / 2;
  else
    cl := now() + make_interval(hours => h); ru := now() + make_interval(hours => rh);
  end if;
  insert into transfer_sagas(player_id, seller_club, offer_id, in_window, rival_until, closes_at, fast)
  values (p_player, p_seller, p_offer, coalesce((cfg('window_open') #>> '{}')::boolean, false), ru, cl, pc is not null)
  returning * into s;
  insert into saga_bids(saga_id, club_id, amount, swap_player, kind) values (s.id, p_club, p_amount, p_swap, 'lead');
  perform efel_saga_rumor(s, 'approach', p_club, null);
  if p_seller is not null then
    perform efel_notify_clubs(array[p_seller], 'offer', 'Συμφωνία σε εξέλιξη',
      case when pc is not null
        then format('Ο %s φεύγει %s. Αν μπει κι άλλος σύλλογος στη μάχη, τον παίρνει η υψηλότερη προσφορά.', (select name from players where id = p_player),
                    to_char(cl at time zone 'Europe/Athens', 'DD/MM HH24:MI'))
        else format('Ο %s φεύγει σε 48 ώρες, εκτός αν μπει κι άλλος σύλλογος στη μάχη. Στο τέλος διαλέγεις εσύ.', (select name from players where id = p_player)) end, '#transfers');
  end if;
  return s.id;
end $function$;

CREATE OR REPLACE FUNCTION public.efel_saga_bid(p_saga bigint, p_amount integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); s transfer_sagas; b saga_bids; top int; need int; step int;
        fr bigint; e text; leader int;
begin
  perform efel_lock_clubs(array[c]);
  select * into s from transfer_sagas where id = p_saga for update;
  if not found or s.status <> 'open' or now() >= s.closes_at then raise exception 'Η συμφωνία δεν δέχεται πια προσφορές.'; end if;
  if c = s.seller_club then raise exception 'Είσαι ο πωλητής: διαλέγεις στο τέλος.'; end if;
  select max(amount) into top from saga_bids where saga_id = s.id and status = 'active';
  select club_id into leader from saga_bids where saga_id = s.id and status = 'active' order by amount desc, created_at limit 1;
  select * into b from saga_bids where saga_id = s.id and club_id = c;
  -- βήμα: ο πρώτος αγοραστής αμύνεται με saga_step_defend (+15%), κάθε άλλος διεκδικεί ή επιμένει με saga_step_claim (+35%)
  step := case when b.kind = 'lead' then coalesce(cfg_int('saga_step_defend'), 15) else coalesce(cfg_int('saga_step_claim'), 35) end;
  need := ceil(top * (100 + step) / 100.0);
  if p_amount < need then raise exception '%', format('Η προσφορά πρέπει να είναι τουλάχιστον %s GP (+%s%%).', efel_fmt(need), step); end if;
  if b.id is not null then
    if b.status <> 'active' then raise exception 'Έχεις αποσυρθεί από αυτή τη συμφωνία.'; end if;
    if leader = c then raise exception 'Είσαι ήδη πρώτος.'; end if;
    if b.raised then raise exception 'Ανέβασες ήδη μία φορά.'; end if;
  else
    if now() >= s.rival_until then raise exception '%', case when s.fast then 'Οι διεκδικήσεις για αυτή τη συμφωνία έχουν κλείσει.' else 'Οι διεκδικήσεις κλείνουν 24 ώρες μετά την έναρξη.' end; end if;
    e := efel_pre_cap_check(c); if e <> '' then raise exception '%', e; end if;
    if (select count(*) from saga_bids x join transfer_sagas y on y.id = x.saga_id
        where x.club_id = c and x.kind = 'rival' and x.status = 'active' and y.status in ('open','deciding')) >= coalesce(cfg_int('saga_max_rival'), 3) then
      raise exception 'Έχεις ήδη % ενεργές διεκδικήσεις.', coalesce(cfg_int('saga_max_rival'), 3);
    end if;
  end if;
  fr := (efel_finance(c)->>'free')::bigint + coalesce(b.amount, 0);
  if fr < p_amount then raise exception 'Δεν σου φτάνουν τα ελεύθερα χρήματα (%).', efel_fmt(greatest(fr, 0)); end if;
  e := efel_check_add(c, s.player_id, p_amount); if e <> '' then raise exception '%', e; end if;
  if s.seller_club is not null then
    e := efel_offer_value_check(c, s.seller_club, s.player_id, p_amount, null); if e <> '' then raise exception '%', e; end if;
  end if;
  if b.id is null then
    insert into saga_bids(saga_id, club_id, amount, kind) values (s.id, c, p_amount, 'rival');
    if s.articles < 2 then perform efel_saga_rumor(s, 'rival', leader, c); update transfer_sagas set articles = articles + 1 where id = s.id; end if;
  else
    update saga_bids set amount = p_amount, raised = true, updated_at = now() where id = b.id;
    if s.articles < 2 then perform efel_saga_rumor(s, 'raise', c, null); update transfer_sagas set articles = articles + 1 where id = s.id; end if;
  end if;
  perform efel_notify_clubs(array(select club_id from saga_bids where saga_id = s.id and status = 'active' and club_id <> c) || coalesce(s.seller_club, 0),
    'offer', 'Νέα προσφορά σε συμφωνία', format('Μάχη για τον %s: κάποιος ανέβασε. Δες τη συμφωνία.', (select name from players where id = s.player_id)), '#transfers');
  perform efel_log('saga_bid', jsonb_build_object('saga', s.id, 'amount', p_amount));
end $function$;

CREATE OR REPLACE FUNCTION public.efel_saga_tick()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s transfer_sagas; k int := 0; n int;
begin
  for s in select * from transfer_sagas where status = 'open' and closes_at <= now() order by closes_at loop
    select count(*) into n from saga_bids where saga_id = s.id and status = 'active';
    if s.seller_club is not null and n > 1 and efel_human_club(s.seller_club) and not s.fast then
      update transfer_sagas set status = 'deciding', decide_until = now() + make_interval(hours => coalesce(cfg_int('saga_decide_hours'), 12)::int) where id = s.id;
      perform efel_notify_clubs(array[s.seller_club], 'offer', 'Διάλεξε αγοραστή',
        format('Έκλεισαν οι 48 ώρες για τον %s. Έχεις 12 ώρες να διαλέξεις· αλλιώς πάει στην υψηλότερη.', (select name from players where id = s.player_id)), '#transfers');
    else
      perform efel_saga_finish(s.id, null);
    end if;
    k := k + 1;
  end loop;
  for s in select * from transfer_sagas where status = 'deciding' and decide_until <= now() loop
    perform efel_saga_finish(s.id, null); k := k + 1;
  end loop;
  return k;
end $function$;

CREATE OR REPLACE FUNCTION public.efel_buy_free(p_player bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); pr int; e text; late boolean := false; fr bigint;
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
  if efel_saga_on() and not late and not efel_pre_last() then
    e := efel_pre_cap_check(c); if e <> '' then raise exception '%', e; end if;
    fr := (efel_finance(c)->>'free')::bigint + greatest(0, (efel_reserve_to() - (select count(*) from roster where club_id = c)) * cfg_int('min_price'))
          - greatest(0, (efel_reserve_to() - (select count(*) from roster where club_id = c) - 1) * cfg_int('min_price'));
    if fr < pr then raise exception 'Δεν σου φτάνουν τα ελεύθερα χρήματα (μετράνε και οι προτάσεις και οι συμφωνίες σε εξέλιξη).'; end if;
    perform efel_saga_start(p_player, null, null, c, pr, null);
    perform efel_log('saga_buy', jsonb_build_object('player', p_player, 'price', pr));
    return;
  end if;
  perform efel_acquire(c, p_player, pr, 'buy');
  update clubs set budget = budget - pr where id = c;
  perform efel_news('buy', jsonb_build_object('club', c, 'player', p_player, 'price', pr, 'late', late));
  perform efel_log('buy', jsonb_build_object('player', p_player, 'price', pr));
end $function$;

CREATE OR REPLACE FUNCTION public.efel_respond_offer(p_offer integer, p_accept boolean, p_terms boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); o offers; e text;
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
  if efel_saga_on() and efel_human_club(o.to_club) and efel_human_club(o.from_club) and not efel_pre_last() then
    e := efel_offer_min_check(o); if e <> '' then raise exception '%', e; end if;
    e := efel_offer_value_check(o.from_club, o.to_club, o.player_id, o.gp, o.swap_player); if e <> '' then raise exception '%', e; end if;
    update offers set status = 'saga', decided_at = now() where id = o.id;
    update offers set status = 'invalid', decided_at = now(), note = 'Συμφωνία σε εξέλιξη με άλλο σύλλογο: μπες με διεκδίκηση.'
      where player_id = o.player_id and status = 'open' and id <> o.id;
    perform efel_saga_start(o.player_id, o.to_club, o.id, o.from_club, o.gp, o.swap_player);
    perform efel_log('offer_saga', jsonb_build_object('offer', p_offer));
    return;
  end if;
  perform efel_close_deal(o);
  perform efel_log('offer_accepted', jsonb_build_object('offer', p_offer, 'rule', cfg('rule_version')));
end $function$;

