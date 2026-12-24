-- EFEL · 122 · Χριστουγεννιάτικο δώρο (Billy 24/12/2026, efel-prod364)
-- Κάθε σύλλογος manager ανοίγει μία φορά ένα κουτί από την Αρχική (24/12 ως 6/1). Διαλέγει έναν παίκτη του,
-- που παίρνει γιορτινό φόντο για τη σεζόν, και κληρώνει ένα από πέντε δώρα ίδιας περίπου αξίας (~€10 εκ.).
-- Η τύχη διαλέγει το είδος, όχι το μέγεθος, και η λίστα είναι δημόσια:
--   cash       €10 εκ. στο ταμείο (μπαίνει αμέσως)
--   scout      +1 ανακάλυψη για τη σεζόν (6 αντί για 5)
--   nopremium  μία αγορά ελεύθερου χωρίς την προσαύξηση μεσοπεριόδου: στην πρώτη αγορά που ξεκινά ο σύλλογος
--              με ανοιχτή προσαύξηση, η προσαύξηση επιστρέφει στο ταμείο μόλις κλείσει η συμφωνία υπέρ του
--   release    μία αποδέσμευση με επιστροφή 100% αντί για 50% (ο manager διαλέγει πότε, από το παράθυρο αποδέσμευσης)
--   renew      μία ανανέωση συμβολαίου (1 σεζόν) δωρεάν (ο manager διαλέγει πότε)
-- Ρύθμιση: config.xmas_gift {from, until (αποκλειστικά), cash, kinds}.

create table if not exists public.xmas_gifts (
  id serial primary key,
  season_no int not null,
  club_id int not null references clubs(id),
  user_id uuid,
  player_id bigint not null references players(id),
  kind text not null check (kind in ('cash','scout','nopremium','release','renew')),
  amount int,                 -- cash: τι μπήκε· nopremium/release/renew: τι κέρδισε ο σύλλογος όταν το χρησιμοποίησε
  opened_at timestamptz not null default now(),
  used_at timestamptz,
  used_ref jsonb,             -- nopremium όσο εκκρεμεί: {saga, player, base, lead}· μετά τη χρήση: {player, saga?}
  unique (season_no, club_id)
);
alter table public.xmas_gifts enable row level security;  -- χωρίς policies: μόνο μέσα από τις συναρτήσεις

insert into config(key, value) values ('xmas_gift',
  '{"from":"2026-12-24","until":"2027-01-07","cash":10000,"kinds":["cash","scout","nopremium","release","renew"]}'::jsonb)
  on conflict (key) do nothing;

create or replace function public.efel_gift_cfg() returns jsonb
language sql stable set search_path to 'public' as $$ select coalesce(cfg('xmas_gift'), '{}'::jsonb) $$;

create or replace function public.efel_gift_active() returns boolean
language sql stable set search_path to 'public' as $$
  select (efel_gift_cfg()->>'from') is not null and (efel_gift_cfg()->>'until') is not null
     and (now() at time zone 'Europe/Athens')::date >= (efel_gift_cfg()->>'from')::date
     and (now() at time zone 'Europe/Athens')::date <  (efel_gift_cfg()->>'until')::date $$;

create or replace function public.efel_gift_label(k text) returns text
language sql stable set search_path to 'public' as $$
  select case k
    when 'cash' then format('Χριστουγεννιάτικος χορηγός: €%s εκ. στο ταμείο', coalesce((efel_gift_cfg()->>'cash')::int, 10000) / 1000)
    when 'scout' then 'Μία επιπλέον ανακάλυψη για τη σεζόν'
    when 'nopremium' then 'Μία αγορά ελεύθερου χωρίς την προσαύξηση της μεσοπεριόδου'
    when 'release' then 'Μία αποδέσμευση με επιστροφή 100%'
    when 'renew' then 'Μία ανανέωση συμβολαίου δωρεάν (1 σεζόν)'
    else k end $$;

-- το δώρο του συλλόγου για τη σεζόν (ή τίποτα)
create or replace function public.efel_gift_of(c integer) returns xmas_gifts
language sql stable security definer set search_path to 'public' as $$
  select g from xmas_gifts g where g.club_id = c and g.season_no = cfg_int('season_no') $$;
revoke execute on function public.efel_gift_of(integer) from public, anon, authenticated;

-- δώρο συγκεκριμένου είδους που δεν έχει χρησιμοποιηθεί (για το nopremium: ούτε εκκρεμεί σε συμφωνία)
create or replace function public.efel_gift_unused(c integer, k text) returns xmas_gifts
language sql stable security definer set search_path to 'public' as $$
  select g from xmas_gifts g where g.club_id = c and g.season_no = cfg_int('season_no') and g.kind = k
     and g.used_at is null and (k <> 'nopremium' or g.used_ref is null) $$;
revoke execute on function public.efel_gift_unused(integer, text) from public, anon, authenticated;

create or replace function public.efel_gift_scout_bonus(c integer) returns integer
language sql stable security definer set search_path to 'public' as $$
  select count(*)::int from xmas_gifts g where g.club_id = c and g.season_no = cfg_int('season_no') and g.kind = 'scout' $$;
revoke execute on function public.efel_gift_scout_bonus(integer) from public, anon, authenticated;

create or replace function public.efel_gift_notify(c integer, p_title text, p_body text) returns void
language plpgsql security definer set search_path to 'public' as $$
declare u uuid;
begin
  for u in select cm.user_id from club_managers cm where cm.club_id = c and cm.ended_at is null loop
    perform efel_notify(u, 'league', p_title, p_body, '#home', 'xmas:' || c || ':' || p_title);
  end loop;
end $$;
revoke execute on function public.efel_gift_notify(integer, text, text) from public, anon, authenticated;

-- κατάσταση για τη σελίδα: το δικό μου δώρο και ποιος άνοιξε τι (δημόσια λίστα)
create or replace function public.efel_gift_status() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare c int := efel_my_club(); g xmas_gifts; sn int := cfg_int('season_no'); el boolean := false;
begin
  if c is not null then
    el := not coalesce((select is_auto from clubs where id = c), true) and not efel_guest_club(c);
    g := efel_gift_of(c);
  end if;
  return jsonb_build_object(
    'active', efel_gift_active(), 'from', efel_gift_cfg()->>'from', 'until', efel_gift_cfg()->>'until',
    'cash', coalesce((efel_gift_cfg()->>'cash')::int, 10000), 'kinds', coalesce(efel_gift_cfg()->'kinds', '[]'::jsonb),
    'eligible', el,
    'mine', case when g.id is null then null else jsonb_build_object('kind', g.kind, 'label', efel_gift_label(g.kind),
              'player_id', g.player_id, 'amount', g.amount, 'opened_at', g.opened_at, 'used_at', g.used_at,
              'pending', case when g.kind = 'nopremium' and g.used_at is null and g.used_ref is not null then g.used_ref end) end,
    'all', coalesce((select jsonb_agg(jsonb_build_object('club_id', x.club_id, 'player_id', x.player_id, 'kind', x.kind,
              'label', efel_gift_label(x.kind), 'opened_at', x.opened_at) order by x.opened_at)
             from xmas_gifts x where x.season_no = sn), '[]'::jsonb));
end $$;
revoke all on function public.efel_gift_status() from public, anon;
grant execute on function public.efel_gift_status() to authenticated;

create or replace function public.efel_gift_open(p_player bigint) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare c int := efel_require_club(); sn int := cfg_int('season_no'); kinds jsonb; k text; cash int; pn text; cname text;
begin
  if not efel_gift_active() then raise exception 'Το κουτί δεν ανοίγει τώρα.'; end if;
  if coalesce((select is_auto from clubs where id = c), true) or efel_guest_club(c) then
    raise exception 'Το δώρο είναι για τους συλλόγους των managers.';
  end if;
  perform efel_lock_clubs(array[c]);
  if exists (select 1 from xmas_gifts where club_id = c and season_no = sn) then raise exception 'Το κουτί σου έχει ήδη ανοιχτεί.'; end if;
  if not exists (select 1 from roster where club_id = c and player_id = p_player) then raise exception 'Διάλεξε παίκτη από το ρόστερ σου.'; end if;
  kinds := coalesce(efel_gift_cfg()->'kinds', '["cash","scout","nopremium","release","renew"]'::jsonb);
  if jsonb_typeof(kinds) <> 'array' or jsonb_array_length(kinds) = 0 then raise exception 'Το κουτί είναι άδειο (ρύθμιση).'; end if;
  k := kinds->>(floor(random() * jsonb_array_length(kinds))::int);
  cash := coalesce((efel_gift_cfg()->>'cash')::int, 10000);
  insert into xmas_gifts(season_no, club_id, user_id, player_id, kind, amount, used_at)
    values (sn, c, auth.uid(), p_player, k, case when k = 'cash' then cash end, case when k = 'cash' then now() end);
  if k = 'cash' then update clubs set budget = budget + cash where id = c; end if;
  select name into pn from players where id = p_player;
  select name into cname from clubs where id = c;
  perform efel_news('xmas', jsonb_build_object('club', c, 'player', p_player, 'kind', k,
    'text', format('🎄 Η %s άνοιξε το χριστουγεννιάτικο δώρο της: %s. Το γιορτινό φόντο πήγε στον %s.', cname, lower(left(efel_gift_label(k), 1)) || substr(efel_gift_label(k), 2), pn)));
  perform efel_log('xmas_open', jsonb_build_object('club', c, 'player', p_player, 'kind', k));
  return efel_gift_status();
end $$;
revoke all on function public.efel_gift_open(bigint) from public, anon;
grant execute on function public.efel_gift_open(bigint) to authenticated;

-- scout: +1 στο όριο ανακαλύψεων (αίτημα και έγκριση)
do $do$ declare src text; a text; b text; n int;
begin
  src := pg_get_functiondef('efel_scout_request(text,text,text)'::regprocedure);
  a := $a$mx int := coalesce(cfg_int('academy_season_max'), 5);$a$;
  b := $b$mx int := coalesce(cfg_int('academy_season_max'), 5) + efel_gift_scout_bonus(c);$b$;
  if position('efel_gift_scout_bonus' in src) = 0 then
    n := (length(src) - length(replace(src, a, ''))) / length(a);
    if n <> 1 then raise exception '122: efel_scout_request: βρέθηκαν % φορές το όριο', n; end if;
    execute replace(src, a, b);
  end if;
  src := pg_get_functiondef('efel_academy_sign(integer,bigint,uuid,text)'::regprocedure);
  a := $a$  select count(*) into used from scout_requests$a$;
  b := $b$  mx := mx + efel_gift_scout_bonus(c);
  select count(*) into used from scout_requests$b$;
  if position('efel_gift_scout_bonus' in src) = 0 then
    n := (length(src) - length(replace(src, a, ''))) / length(a);
    if n <> 1 then raise exception '122: efel_academy_sign: βρέθηκαν % φορές η καταμέτρηση', n; end if;
    execute replace(src, a, b);
  end if;
end $do$;

-- release: αποδέσμευση με το δώρο (100%)
create or replace function public.efel_release(p_player bigint, p_gift boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
declare c int := efel_require_club(); r roster; refund int; half int; e text; g xmas_gifts;
begin
  -- 86: προσυμφωνία · δεσμευμένοι παίκτες
  if efel_promised(p_player) is not null then raise exception '%', efel_promised_msg(p_player); end if;
  perform efel_lock_clubs(array[c]);
  select * into r from roster where player_id = p_player and club_id = c for update;
  if not found then raise exception 'Ο παίκτης δεν είναι στο ρόστερ σου.'; end if;
  if not efel_release_allowed() then raise exception 'Η αποδέσμευση γίνεται όταν είναι ανοιχτή η μεταγραφική ή στον τελευταίο γύρο προσφορών.'; end if;
  if coalesce(cfg('phase') #>> '{}', '') <> 'draft' then
    e := efel_min_check(c, array[p_player]); if e <> '' then raise exception '%', e; end if;
  end if;
  half := (r.paid / 2000) * 1000;
  if p_gift then
    g := efel_gift_unused(c, 'release');
    if g.id is null then raise exception 'Δεν έχεις διαθέσιμο δώρο αποδέσμευσης.'; end if;
    refund := r.paid;
  else
    refund := half;
  end if;
  delete from roster where player_id = p_player;
  update offers set status='invalid', decided_at=now() where status in ('open','agreed') and (player_id=p_player or swap_player=p_player);
  update clubs set budget = budget + refund where id = c;
  if p_gift then
    update xmas_gifts set used_at = now(), amount = refund - half, used_ref = jsonb_build_object('player', p_player) where id = g.id;
  end if;
  perform efel_news('release', jsonb_build_object('club', c, 'player', p_player, 'refund', refund, 'gift', p_gift));
  perform efel_log('release', jsonb_build_object('player', p_player, 'refund', refund, 'gift', p_gift));
end $$;
revoke all on function public.efel_release(bigint, boolean) from public, anon;
grant execute on function public.efel_release(bigint, boolean) to authenticated;

create or replace function public.efel_release(p_player bigint) returns void
language sql security definer set search_path to 'public' as $$ select efel_release(p_player, false) $$;

-- renew: ανανέωση με το δώρο (1 σεζόν δωρεάν)
create or replace function public.efel_renew(p_player bigint, p_seasons integer, p_gift boolean) returns integer
language plpgsql security definer set search_path to 'public' as $$
declare c int := efel_require_club(); r roster; pr int; cost int; one int; sn int := cfg_int('season_no'); g xmas_gifts;
begin
  perform efel_lock_clubs(array[c]);
  if p_seasons not in (1,2) then raise exception 'Ανανέωση για 1 ή 2 σεζόν.'; end if;
  select * into r from roster where player_id = p_player and club_id = c for update;
  if not found then raise exception 'Ο παίκτης δεν είναι στο ρόστερ σου.'; end if;
  if r.contract_until > sn then raise exception 'Η ανανέωση γίνεται στην τελευταία σεζόν του συμβολαίου.'; end if;
  select price into pr from players where id = p_player;
  one := (ceil(pr * cfg_int('renew_pct') / 100.0 / 1000) * 1000)::int;
  cost := (ceil(pr * cfg_int('renew_pct') / 100.0 * p_seasons / 1000) * 1000)::int;
  if p_gift then
    g := efel_gift_unused(c, 'renew');
    if g.id is null then raise exception 'Δεν έχεις διαθέσιμο δώρο ανανέωσης.'; end if;
    cost := greatest(0, cost - one);
  end if;
  if (efel_finance(c)->>'free')::bigint < cost then raise exception 'Δεν σου φτάνουν τα ελεύθερα GP για την ανανέωση (%).', efel_fmt(cost); end if;
  update roster set contract_until = r.contract_until + p_seasons where player_id = p_player;
  update clubs set budget = budget - cost where id = c;
  if p_gift then
    update xmas_gifts set used_at = now(), amount = one, used_ref = jsonb_build_object('player', p_player) where id = g.id;
  end if;
  perform efel_news('renew', jsonb_build_object('club', c, 'player', p_player, 'cost', cost, 'until', r.contract_until + p_seasons, 'gift', p_gift));
  perform efel_log('renew', jsonb_build_object('player', p_player, 'cost', cost, 'seasons', p_seasons, 'gift', p_gift));
  return cost;
end $$;
revoke all on function public.efel_renew(bigint, integer, boolean) from public, anon;
grant execute on function public.efel_renew(bigint, integer, boolean) to authenticated;

create or replace function public.efel_renew(p_player bigint, p_seasons integer) returns integer
language sql security definer set search_path to 'public' as $$ select efel_renew(p_player, p_seasons, false) $$;

-- nopremium: σημάδι στη συμφωνία που ξεκινά ο σύλλογος, επιστροφή όταν κλείσει υπέρ του
create or replace function public.efel_gift_saga_mark(c integer, s bigint, p bigint, lead integer) returns void
language plpgsql security definer set search_path to 'public' as $$
declare g xmas_gifts; base int;
begin
  g := efel_gift_unused(c, 'nopremium');
  if g.id is null then return; end if;
  select price into base from players where id = p;
  if base is null or lead <= base then return; end if;  -- χωρίς προσαύξηση δεν υπάρχει τι να επιστραφεί
  update xmas_gifts set used_ref = jsonb_build_object('saga', s, 'player', p, 'base', base, 'lead', lead) where id = g.id;
end $$;
revoke execute on function public.efel_gift_saga_mark(integer, bigint, bigint, integer) from public, anon, authenticated;

-- αγορά χωρίς συμφωνία 48 ωρών (π.χ. χωρίς διεκδικήσεις): η έκπτωση γίνεται επί τόπου
create or replace function public.efel_gift_nopremium_now(c integer, p bigint, pr integer) returns integer
language plpgsql security definer set search_path to 'public' as $$
declare g xmas_gifts; base int;
begin
  g := efel_gift_unused(c, 'nopremium');
  if g.id is null then return 0; end if;
  select price into base from players where id = p;
  if base is null or pr <= base then return 0; end if;
  update xmas_gifts set used_at = now(), amount = pr - base, used_ref = jsonb_build_object('player', p) where id = g.id;
  return pr - base;
end $$;
revoke execute on function public.efel_gift_nopremium_now(integer, bigint, integer) from public, anon, authenticated;

do $do$ declare src text; a text; b text; n int;
begin
  src := pg_get_functiondef('efel_buy_free(bigint)'::regprocedure);
  if position('efel_gift_' in src) = 0 then
    a := $a$    perform efel_saga_start(p_player, null, null, c, pr, null);$a$;
    b := $b$    perform efel_gift_saga_mark(c, efel_saga_start(p_player, null, null, c, pr, null), p_player, pr);$b$;
    n := (length(src) - length(replace(src, a, ''))) / length(a);
    if n <> 1 then raise exception '122: efel_buy_free: βρέθηκαν % φορές η έναρξη συμφωνίας', n; end if;
    src := replace(src, a, b);
    a := $a$  perform efel_acquire(c, p_player, pr, 'buy');$a$;
    b := $b$  pr := pr - efel_gift_nopremium_now(c, p_player, pr);
  perform efel_acquire(c, p_player, pr, 'buy');$b$;
    n := (length(src) - length(replace(src, a, ''))) / length(a);
    if n <> 1 then raise exception '122: efel_buy_free: βρέθηκαν % φορές η απόκτηση', n; end if;
    execute replace(src, a, b);
  end if;
end $do$;

create or replace function public.efel_trg_gift_saga() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare g xmas_gifts; refund int; pn text;
begin
  if new.status is not distinct from old.status then return new; end if;
  select * into g from xmas_gifts where kind = 'nopremium' and used_at is null and (used_ref->>'saga')::bigint = new.id;
  if not found then return new; end if;
  if new.status = 'done' and new.winner_club = g.club_id then
    refund := greatest(0, (g.used_ref->>'lead')::int - (g.used_ref->>'base')::int);
    update clubs set budget = budget + refund where id = g.club_id;
    update xmas_gifts set used_at = now(), amount = refund, used_ref = jsonb_build_object('player', g.player_id, 'saga', new.id, 'bought', new.player_id) where id = g.id;
    select name into pn from players where id = new.player_id;
    perform efel_gift_notify(g.club_id, 'Το χριστουγεννιάτικο δώρο έπιασε τόπο',
      format('Η προσαύξηση της μεσοπεριόδου για τον %s (%s) επέστρεψε στο ταμείο σου.', pn, efel_fmt(refund)));
    perform efel_log('xmas_used', jsonb_build_object('club', g.club_id, 'kind', 'nopremium', 'saga', new.id, 'refund', refund));
  else
    update xmas_gifts set used_ref = null where id = g.id;  -- χάθηκε ή ακυρώθηκε: το δώρο μένει για την επόμενη αγορά
  end if;
  return new;
end $$;
create or replace trigger xmas_gift_saga after update of status on transfer_sagas for each row execute function efel_trg_gift_saga();

-- φόντο «Χριστούγεννα» στον παίκτη που διάλεξε ο σύλλογος, όσο είναι στο ρόστερ του, για τη σεζόν
do $do$ declare src text; a text; b text; n int;
begin
  src := pg_get_functiondef('efel_player_badges()'::regprocedure);
  if position('xmas_gifts' in src) = 0 then
    a := $a$   where (x.kind = 'season' and x.season_no = k.sn - 1) or (x.kind = 'half' and x.season_no = k.sn)$a$;
    b := $b$   where (x.kind = 'season' and x.season_no = k.sn - 1) or (x.kind = 'half' and x.season_no = k.sn)
  union all
  select g.player_id, g.club_id, 'xmas', 1
    from k, xmas_gifts g join roster r on r.player_id = g.player_id and r.club_id = g.club_id
   where g.season_no = k.sn$b$;
    n := (length(src) - length(replace(src, a, ''))) / length(a);
    if n <> 1 then raise exception '122: efel_player_badges: βρέθηκαν % φορές η ενδεκάδα', n; end if;
    execute replace(src, a, b);
  end if;
end $do$;
