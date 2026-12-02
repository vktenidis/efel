-- efel-prod146 (Billy 2/12, εγκρίθηκε το έγγραφο «Προτάσεις σχεδιασμού»): μεταγραφή σε 48 ώρες με τον Φαμπρίτσιο Ρουφιάνο.
-- Αγορά ελεύθερου μέσα στη σεζόν (όχι ειδική περίοδος νέου manager, όχι γύροι draft) και πρόταση που δέχτηκε άλλος manager
-- γίνονται «συμφωνία σε εξέλιξη» (transfer_sagas). 0–24 ώρες: διεκδίκηση από άλλον manager με +10%. 24–48 ώρες: όποιος δεν
-- είναι πρώτος ανεβάζει μία φορά (+10%). Στις 48 ώρες: ελεύθερος → η υψηλότερη έγκυρη· παίκτης manager → ο πωλητής διαλέγει
-- μέσα σε 12 ώρες, αλλιώς η υψηλότερη. Τα χρήματα δεσμεύονται (efel_finance → in_sagas). Έως 3 ενεργές διεκδικήσεις ανά σύλλογο.
-- Ρύθμιση saga_enabled (true). Χωρίς DROP πίνακα· αλλάζει μόνο ο έλεγχος τιμών του offers.status (+ 'saga').

alter table public.offers drop constraint if exists offers_status_check;
alter table public.offers add constraint offers_status_check
  check (status = any (array['open','agreed','accepted','rejected','cancelled','expired','invalid','saga']));

create table if not exists public.transfer_sagas (
  id bigserial primary key,
  player_id bigint not null references players(id),
  seller_club int references clubs(id),
  offer_id int references offers(id),
  status text not null default 'open' check (status in ('open','deciding','done','cancelled')),
  in_window boolean not null default true,
  started_at timestamptz not null default now(),
  rival_until timestamptz not null,
  closes_at timestamptz not null,
  decide_until timestamptz,
  articles int not null default 1,
  winner_club int,
  note text
);
create unique index if not exists transfer_sagas_one_open on public.transfer_sagas (player_id) where status in ('open','deciding');

create table if not exists public.saga_bids (
  id bigserial primary key,
  saga_id bigint not null references transfer_sagas(id),
  club_id int not null references clubs(id),
  amount int not null,
  swap_player bigint references players(id),
  kind text not null check (kind in ('lead','rival')),
  raised boolean not null default false,
  status text not null default 'active' check (status in ('active','won','lost','withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (saga_id, club_id)
);

alter table public.transfer_sagas enable row level security;
alter table public.saga_bids enable row level security;
drop policy if exists sagas_read on public.transfer_sagas;
create policy sagas_read on public.transfer_sagas for select using (true);
drop policy if exists saga_bids_read on public.saga_bids;
-- ποσά: τα βλέπουν μόνο οι σύλλογοι της συμφωνίας· οι υπόλοιποι βλέπουν ότι υπάρχει διεκδίκηση από τη σελίδα (efel_saga_view)
create policy saga_bids_read on public.saga_bids for select to authenticated using (
  club_id = efel_my_club() or exists (select 1 from transfer_sagas s where s.id = saga_id and s.seller_club = efel_my_club()) or efel_is_admin());
revoke insert, update, delete on public.transfer_sagas, public.saga_bids from anon, authenticated;

insert into config(key, value) values ('saga_enabled', 'true'::jsonb), ('saga_hours', '48'::jsonb), ('saga_rival_hours', '24'::jsonb),
  ('saga_decide_hours', '12'::jsonb), ('saga_step_pct', '10'::jsonb), ('saga_max_rival', '3'::jsonb)
on conflict (key) do nothing;

-- δεσμευμένα σε συμφωνίες σε εξέλιξη
CREATE OR REPLACE FUNCTION public.efel_finance(c integer)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare bud bigint; n int; bids_sum bigint := 0; offers_sum bigint := 0; saga_sum bigint := 0; reserve bigint;
begin
  select budget into bud from clubs where id = c;
  select count(*) into n from roster where club_id = c;
  if c = efel_my_club() or efel_is_admin() then
    select coalesce(sum(b.amount),0) into bids_sum from bids b join bid_rounds r on r.id=b.round_id
      where b.club_id = c and r.status = 'open';
  end if;
  select coalesce(sum(gp),0) into offers_sum from offers where from_club = c and status in ('open','agreed');
  select coalesce(sum(b.amount),0) into saga_sum from saga_bids b join transfer_sagas s on s.id = b.saga_id
    where b.club_id = c and b.status = 'active' and s.status in ('open','deciding');
  reserve := greatest(0, (efel_reserve_to() - n) * cfg_int('min_price'));
  return jsonb_build_object('budget', bud, 'in_bids', bids_sum, 'in_offers', offers_sum, 'in_sagas', saga_sum,
    'reserve', reserve, 'reserve_to', efel_reserve_to(), 'free', bud - bids_sum - offers_sum - saga_sum - reserve, 'roster', n, 'late_until', efel_late_until(c));
end $function$;

create or replace function public.efel_saga_on() returns boolean language sql stable security definer set search_path to 'public' as $$
  select coalesce((cfg('saga_enabled') #>> '{}')::boolean, false) and (cfg('phase') #>> '{}') in ('season','offseason') $$;

create or replace function public.efel_saga_rumor(s transfer_sagas, p_stage text, p_club int, p_rival int) returns void
 language plpgsql security definer set search_path to 'public' as $function$
begin
  perform efel_news('rumor', jsonb_build_object('player', s.player_id, 'club', p_club, 'rival', p_rival, 'from', s.seller_club, 'stage', p_stage, 'saga', s.id),
                    (select league_id from clubs where id = p_club));
end $function$;

create or replace function public.efel_saga_start(p_player bigint, p_seller int, p_offer int, p_club int, p_amount int, p_swap bigint)
 returns bigint language plpgsql security definer set search_path to 'public' as $function$
declare s transfer_sagas; h int := coalesce(cfg_int('saga_hours'), 48); rh int := coalesce(cfg_int('saga_rival_hours'), 24);
begin
  if exists (select 1 from transfer_sagas where player_id = p_player and status in ('open','deciding')) then
    raise exception 'Για τον παίκτη τρέχει ήδη συμφωνία σε εξέλιξη: μπες με διεκδίκηση.';
  end if;
  insert into transfer_sagas(player_id, seller_club, offer_id, in_window, rival_until, closes_at)
  values (p_player, p_seller, p_offer, coalesce((cfg('window_open') #>> '{}')::boolean, false),
          now() + make_interval(hours => rh), now() + make_interval(hours => h))
  returning * into s;
  insert into saga_bids(saga_id, club_id, amount, swap_player, kind) values (s.id, p_club, p_amount, p_swap, 'lead');
  perform efel_saga_rumor(s, 'approach', p_club, null);
  if p_seller is not null then
    perform efel_notify_clubs(array[p_seller], 'offer', 'Συμφωνία σε εξέλιξη',
      format('Ο %s φεύγει σε 48 ώρες, εκτός αν μπει κι άλλος σύλλογος στη μάχη. Στο τέλος διαλέγεις εσύ.', (select name from players where id = p_player)), '#transfers');
  end if;
  return s.id;
end $function$;

-- αγορά ελεύθερου: στη σεζόν γίνεται συμφωνία 48 ωρών (η ειδική περίοδος νέου manager μένει άμεση)
CREATE OR REPLACE FUNCTION public.efel_buy_free(p_player bigint)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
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
  if efel_saga_on() and not late then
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

-- αποδοχή πρότασης ανάμεσα σε managers: συμφωνία 48 ωρών
CREATE OR REPLACE FUNCTION public.efel_respond_offer(p_offer integer, p_accept boolean, p_terms boolean DEFAULT false)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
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
  if efel_saga_on() and efel_human_club(o.to_club) and efel_human_club(o.from_club) then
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

-- όσο τρέχει συμφωνία, νέες προτάσεις για τον ίδιο παίκτη δεν γίνονται
create or replace function public.efel_trg_offer_saga_block() returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if new.status = 'open' and (new.history->0->>'saga') is null
     and exists (select 1 from transfer_sagas where player_id = new.player_id and status in ('open','deciding')) then
    raise exception 'Για τον παίκτη τρέχει συμφωνία σε εξέλιξη: μπες με διεκδίκηση.';
  end if;
  return new;
end $function$;
drop trigger if exists offer_saga_block on public.offers;
create trigger offer_saga_block before insert on public.offers for each row execute function public.efel_trg_offer_saga_block();

-- διεκδίκηση (νέος σύλλογος, ως 24 ώρες) ή ανέβασμα (μία φορά, ως 48 ώρες, όταν δεν είσαι πρώτος)
create or replace function public.efel_saga_bid(p_saga bigint, p_amount int) returns void language plpgsql security definer set search_path to 'public' as $function$
declare c int := efel_require_club(); s transfer_sagas; b saga_bids; top int; need int; step int := coalesce(cfg_int('saga_step_pct'), 10);
        fr bigint; e text; leader int;
begin
  perform efel_lock_clubs(array[c]);
  select * into s from transfer_sagas where id = p_saga for update;
  if not found or s.status <> 'open' or now() >= s.closes_at then raise exception 'Η συμφωνία δεν δέχεται πια προσφορές.'; end if;
  if c = s.seller_club then raise exception 'Είσαι ο πωλητής: διαλέγεις στο τέλος.'; end if;
  select max(amount) into top from saga_bids where saga_id = s.id and status = 'active';
  select club_id into leader from saga_bids where saga_id = s.id and status = 'active' order by amount desc, created_at limit 1;
  need := ceil(top * (100 + step) / 100.0);
  if p_amount < need then raise exception '%', format('Η προσφορά πρέπει να είναι τουλάχιστον %s GP (+%s%%).', efel_fmt(need), step); end if;
  select * into b from saga_bids where saga_id = s.id and club_id = c;
  if found then
    if b.status <> 'active' then raise exception 'Έχεις αποσυρθεί από αυτή τη συμφωνία.'; end if;
    if leader = c then raise exception 'Είσαι ήδη πρώτος.'; end if;
    if b.raised then raise exception 'Ανέβασες ήδη μία φορά.'; end if;
  else
    if now() >= s.rival_until then raise exception 'Οι διεκδικήσεις κλείνουν 24 ώρες μετά την έναρξη.'; end if;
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

-- ολοκλήρωση: ελεύθερος → η υψηλότερη έγκυρη· παίκτης manager → ο πωλητής διαλέγει (efel_saga_choose)
create or replace function public.efel_saga_finish(p_saga bigint, p_bid bigint) returns boolean language plpgsql security definer set search_path to 'public' as $function$
declare s transfer_sagas; b saga_bids; o offers; e text; oid int;
begin
  select * into s from transfer_sagas where id = p_saga for update;
  if s.status not in ('open','deciding') then return false; end if;
  for b in select * from saga_bids where saga_id = s.id and status = 'active'
           order by (id = p_bid) desc, amount desc, created_at loop
    begin
      if s.seller_club is null then
        perform efel_lock_clubs(array[b.club_id]);
        if exists (select 1 from roster where player_id = s.player_id) then raise exception 'πήγε αλλού'; end if;
        e := efel_check_add(b.club_id, s.player_id, b.amount); if e <> '' then raise exception '%', e; end if;
        perform efel_acquire(b.club_id, s.player_id, b.amount, 'buy');
        update clubs set budget = budget - b.amount where id = b.club_id;
        perform efel_news('buy', jsonb_build_object('club', b.club_id, 'player', s.player_id, 'price', b.amount, 'saga', s.id));
      else
        if b.kind = 'lead' and s.offer_id is not null then
          update offers set gp = b.amount, status = 'open' where id = s.offer_id returning * into o;
        else
          insert into offers(from_club, to_club, player_id, gp, status, expires_at, turn, history)
          values (b.club_id, s.seller_club, s.player_id, b.amount, 'open', now() + interval '1 day', s.seller_club,
                  jsonb_build_array(jsonb_build_object('by', b.club_id, 'gp', b.amount, 'ts', now(), 'saga', s.id)))
          returning * into o;
        end if;
        if s.in_window or (cfg('window_open') #>> '{}')::boolean then
          e := efel_offer_min_check(o); if e <> '' then raise exception '%', e; end if;
          perform efel_execute_offer(o);
        else
          perform efel_close_deal(o);
        end if;
      end if;
      update saga_bids set status = case when id = b.id then 'won' else 'lost' end, updated_at = now() where saga_id = s.id and status = 'active';
      update transfer_sagas set status = 'done', winner_club = b.club_id where id = s.id;
      update offers set status = 'invalid', decided_at = now(), note = 'Ο παίκτης πήγε σε άλλο σύλλογο μετά από διεκδίκηση.' where id = s.offer_id and status = 'saga';
      perform efel_saga_rumor(s, 'done', b.club_id, null);
      perform efel_notify_clubs(array(select club_id from saga_bids where saga_id = s.id and club_id <> b.club_id), 'offer', 'Η συμφωνία έκλεισε αλλού',
        format('Ο %s πήγε στην %s. Τα δεσμευμένα χρήματα ελευθερώθηκαν.', (select name from players where id = s.player_id), (select name from clubs where id = b.club_id)), '#transfers');
      perform efel_notify_clubs(array[b.club_id], 'offer', 'Here we go!', format('Ο %s είναι δικός σου.', (select name from players where id = s.player_id)), '#club');
      return true;
    exception when others then
      update saga_bids set status = 'lost', updated_at = now() where id = b.id;
      if s.offer_id is not null and b.kind = 'lead' then update offers set status = 'invalid', decided_at = now(), note = 'Η συμφωνία δεν ολοκληρώθηκε: ' || sqlerrm where id = s.offer_id and status <> 'accepted'; end if;
      perform efel_notify_clubs(array[b.club_id], 'offer', 'Η συμφωνία δεν ολοκληρώθηκε', sqlerrm, '#transfers');
    end;
  end loop;
  update transfer_sagas set status = 'cancelled', note = 'Καμία έγκυρη προσφορά στο κλείσιμο.' where id = s.id;
  return false;
end $function$;

create or replace function public.efel_saga_choose(p_saga bigint, p_club int) returns void language plpgsql security definer set search_path to 'public' as $function$
declare c int := efel_require_club(); s transfer_sagas; bid bigint;
begin
  select * into s from transfer_sagas where id = p_saga;
  if not found or s.seller_club is distinct from c then raise exception 'Δεν είσαι ο πωλητής.'; end if;
  if s.status <> 'deciding' then raise exception 'Διαλέγεις όταν κλείσουν οι 48 ώρες.'; end if;
  select id into bid from saga_bids where saga_id = s.id and club_id = p_club and status = 'active';
  if bid is null then raise exception 'Δεν υπάρχει ενεργή προσφορά από αυτόν τον σύλλογο.'; end if;
  if not efel_saga_finish(s.id, bid) then raise exception 'Η συμφωνία δεν μπόρεσε να ολοκληρωθεί.'; end if;
end $function$;

-- αποχώρηση από διεκδίκηση (ο πρώτος της αρχικής συμφωνίας δεν αποσύρεται)
create or replace function public.efel_saga_withdraw(p_saga bigint) returns void language plpgsql security definer set search_path to 'public' as $function$
declare c int := efel_require_club();
begin
  update saga_bids set status = 'withdrawn', updated_at = now()
   where saga_id = p_saga and club_id = c and status = 'active' and kind = 'rival'
     and exists (select 1 from transfer_sagas where id = p_saga and status = 'open');
  if not found then raise exception 'Δεν υπάρχει διεκδίκηση για απόσυρση.'; end if;
end $function$;

-- κάθε 15': κλείσιμο στις 48 ώρες, αυτόματη επιλογή μετά από 12 ώρες
create or replace function public.efel_saga_tick() returns int language plpgsql security definer set search_path to 'public' as $function$
declare s transfer_sagas; k int := 0; n int;
begin
  for s in select * from transfer_sagas where status = 'open' and closes_at <= now() order by closes_at loop
    select count(*) into n from saga_bids where saga_id = s.id and status = 'active';
    if s.seller_club is not null and n > 1 and efel_human_club(s.seller_club) then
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

-- για την εφαρμογή: οι ανοιχτές συμφωνίες με το τρέχον «πάνω» ποσό και πόσοι συμμετέχουν
drop function if exists public.efel_saga_view();
create or replace function public.efel_saga_view() returns table(id bigint, player_id bigint, seller_club int, status text, started_at timestamptz,
  rival_until timestamptz, closes_at timestamptz, decide_until timestamptz, top_amount int, leader_club int, bidders int, my_amount int, my_raised boolean, my_status text, my_kind text)
 language sql stable security definer set search_path to 'public' as $$
  select s.id, s.player_id, s.seller_club, s.status, s.started_at, s.rival_until, s.closes_at, s.decide_until,
    (select max(amount) from saga_bids b where b.saga_id = s.id and b.status = 'active'),
    (select club_id from saga_bids b where b.saga_id = s.id and b.status = 'active' order by amount desc, created_at limit 1),
    (select count(*)::int from saga_bids b where b.saga_id = s.id and b.status = 'active'),
    (select amount from saga_bids b where b.saga_id = s.id and b.club_id = efel_my_club()),
    (select raised from saga_bids b where b.saga_id = s.id and b.club_id = efel_my_club()),
    (select status from saga_bids b where b.saga_id = s.id and b.club_id = efel_my_club()),
    (select kind from saga_bids b where b.saga_id = s.id and b.club_id = efel_my_club())
  from transfer_sagas s where s.status in ('open','deciding') or s.closes_at > now() - interval '3 days' $$;

revoke execute on function public.efel_saga_start(bigint,int,int,int,int,bigint), public.efel_saga_finish(bigint,bigint), public.efel_saga_tick(),
  public.efel_saga_rumor(transfer_sagas,text,int,int), public.efel_trg_offer_saga_block() from public, anon, authenticated;
revoke execute on function public.efel_saga_bid(bigint,int), public.efel_saga_choose(bigint,int), public.efel_saga_withdraw(bigint), public.efel_saga_view() from public, anon;
grant execute on function public.efel_saga_bid(bigint,int), public.efel_saga_choose(bigint,int), public.efel_saga_withdraw(bigint), public.efel_saga_view() to authenticated;

do $c$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.schedule('efel-sagas', '*/15 * * * *', 'select public.efel_saga_tick()');
  end if;
end $c$;
