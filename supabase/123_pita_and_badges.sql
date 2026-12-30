-- EFEL · 123 · Βασιλόπιτα 2027 και badges manager (Billy 30/12/2026, efel-prod366)
-- 1) manager_badges: badges που μένουν στο προφίλ του manager. Πρώτο: 'coop' για τους 5 του co-op της 29/12.
-- 2) Βασιλόπιτα: 1/1 ως και 6/1, κάθε σύλλογος manager κόβει ένα κομμάτι σε παράθυρο. Όλοι παίρνουν το ίδιο (€3 εκ., 10 XP).
--    Ένα κομμάτι έχει το φλουρί: μόνο εμφάνιση, χρυσό φόντο «Φλουρί 2027» σε έναν παίκτη του για τη σεζόν.
--    Το φλουρί κληρώνεται εδώ, πριν κόψει κανείς (pita_coin, κλειδωμένος πίνακας), ώστε να μη μετράει ποιος μπαίνει πρώτος.
-- Ρύθμιση: config.pita {year, from, until (αποκλειστικά), cash, xp}. Ο σύλλογος της διοργάνωσης εξαιρείται.

create table if not exists public.manager_badges (
  user_id uuid not null, badge text not null, season_no int not null, created_at timestamptz not null default now(),
  primary key (user_id, badge));
alter table public.manager_badges enable row level security;

insert into manager_badges(user_id, badge, season_no)
  select cm.user_id, 'coop', cfg_int('season_no') from club_managers cm where cm.ended_at is null and cm.club_id in (3, 4, 6, 7, 25)
  on conflict do nothing;

create or replace function public.efel_manager_badges() returns table(user_id uuid, badge text, season_no int, created_at timestamptz)
language sql stable security definer set search_path to 'public' as $$
  select b.user_id, b.badge, b.season_no, b.created_at from manager_badges b order by b.created_at $$;
revoke all on function public.efel_manager_badges() from public, anon;
grant execute on function public.efel_manager_badges() to authenticated;

create table if not exists public.pita_coin (year int primary key, club_id int not null references clubs(id), drawn_at timestamptz not null default now());
alter table public.pita_coin enable row level security;   -- χωρίς policies: δεν διαβάζεται από την εφαρμογή
create table if not exists public.pita_slices (
  year int not null, season_no int not null, club_id int not null references clubs(id), user_id uuid,
  coin boolean not null, player_id bigint references players(id), cash int not null, xp int not null,
  cut_at timestamptz not null default now(), primary key (year, club_id));
alter table public.pita_slices enable row level security;

insert into config(key, value) values ('pita', '{"year":2027,"from":"2027-01-01","until":"2027-01-07","cash":3000,"xp":10}'::jsonb) on conflict (key) do nothing;
insert into pita_coin(year, club_id)
  select 2027, c.id from clubs c where not c.is_auto and not efel_guest_club(c.id) and efel_human_club(c.id) order by random() limit 1
  on conflict (year) do nothing;

create or replace function public.efel_pita_active() returns boolean
language sql stable security definer set search_path to 'public' as $$
  select coalesce((now() at time zone 'Europe/Athens')::date >= (cfg('pita')->>'from')::date
              and (now() at time zone 'Europe/Athens')::date <  (cfg('pita')->>'until')::date, false) $$;

create or replace function public.efel_pita_status() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare c int := efel_my_club(); p jsonb := cfg('pita'); s pita_slices;
begin
  if c is not null then select * into s from pita_slices where year = (p->>'year')::int and club_id = c; end if;
  return jsonb_build_object('active', efel_pita_active(), 'year', (p->>'year')::int, 'cash', (p->>'cash')::int, 'xp', (p->>'xp')::int,
    'eligible', c is not null and not coalesce((select is_auto from clubs where id = c), true) and not efel_guest_club(c),
    'mine', case when s.club_id is null then null else jsonb_build_object('coin', s.coin, 'player_id', s.player_id, 'cash', s.cash, 'xp', s.xp) end);
end $$;
revoke all on function public.efel_pita_status() from public, anon;
grant execute on function public.efel_pita_status() to authenticated;

create or replace function public.efel_pita_cut() returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare c int := efel_require_club(); p jsonb := cfg('pita'); y int := (p->>'year')::int; cash int := (p->>'cash')::int; x int; won boolean;
begin
  if not efel_pita_active() then raise exception 'Η βασιλόπιτα δεν κόβεται τώρα.'; end if;
  if coalesce((select is_auto from clubs where id = c), true) or efel_guest_club(c) then raise exception 'Η βασιλόπιτα είναι για τους συλλόγους των managers.'; end if;
  perform efel_lock_clubs(array[c]);
  if exists (select 1 from pita_slices where year = y and club_id = c) then raise exception 'Έκοψες ήδη το κομμάτι σου.'; end if;
  won := exists (select 1 from pita_coin where year = y and club_id = c);
  x := efel_xp_award(efel_club_user(c), 'pita', y::text, (p->>'xp')::int);
  insert into pita_slices(year, season_no, club_id, user_id, coin, cash, xp) values (y, cfg_int('season_no'), c, efel_club_user(c), won, cash, x);
  update clubs set budget = budget + cash where id = c;
  if won then
    perform efel_news('note', jsonb_build_object('text', format('🥧 Η %s βρήκε το φλουρί στη βασιλόπιτα της EFEL! Καλή χρονιά σε όλους.', (select name from clubs where id = c))));
  end if;
  perform efel_log('pita_cut', jsonb_build_object('club', c, 'coin', won, 'cash', cash, 'xp', x));
  return efel_pita_status();
end $$;
revoke all on function public.efel_pita_cut() from public, anon;
grant execute on function public.efel_pita_cut() to authenticated;

create or replace function public.efel_pita_player(p_player bigint) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare c int := efel_require_club(); y int := (cfg('pita')->>'year')::int;
begin
  if not exists (select 1 from roster where club_id = c and player_id = p_player) then raise exception 'Διάλεξε παίκτη από το ρόστερ σου.'; end if;
  update pita_slices set player_id = p_player where year = y and club_id = c and coin and player_id is null;
  if not found then raise exception 'Το φλουρί έχει ήδη δοθεί ή δεν είναι δικό σου.'; end if;
  perform efel_log('pita_player', jsonb_build_object('club', c, 'player', p_player));
  return efel_pita_status();
end $$;
revoke all on function public.efel_pita_player(bigint) from public, anon;
grant execute on function public.efel_pita_player(bigint) to authenticated;

-- φόντο «Φλουρί» (badge coin) στο efel_player_badges, δίπλα στο xmas
do $do$ declare src text := pg_get_functiondef('efel_player_badges()'::regprocedure); a text := '  select g.player_id, g.club_id, ''xmas'', 1';
begin
  if position('pita_slices' in src) > 0 then return; end if;
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception '123: δεν βρέθηκε η άγκυρα στο efel_player_badges'; end if;
  execute replace(src, a, '  select s.player_id, s.club_id, ''coin'', 1
    from k, pita_slices s join roster r on r.player_id = s.player_id and r.club_id = s.club_id
   where s.season_no = k.sn and s.coin
  union all
' || a);
end $do$;

-- ειδοποίηση στους 8, Πρωτοχρονιά 10:00 (08:00 UTC). Μία φορά, λόγω ref.
create or replace function public.efel_pita_notify() returns void
language plpgsql security definer set search_path to 'public' as $$
declare r record;
begin
  if not efel_pita_active() then return; end if;
  for r in select cm.user_id u from club_managers cm join clubs c on c.id = cm.club_id where cm.ended_at is null and not c.is_auto and not efel_guest_club(c.id)
             and not exists (select 1 from pita_slices s where s.year = (cfg('pita')->>'year')::int and s.club_id = c.id) loop
    perform efel_notify(r.u, 'league', '🥧 Καλή χρονιά! Κόψε τη βασιλόπιτα', 'Το κομμάτι σου σε περιμένει ως τις 6 Ιανουαρίου. Σε ένα από τα 8 κρύβεται το φλουρί.', '#home', 'pita:' || (cfg('pita')->>'year'));
  end loop;
end $$;
revoke all on function public.efel_pita_notify() from public, anon, authenticated;
select cron.schedule('efel-pita-notify', '0 8 1 1 *', 'select public.efel_pita_notify()');
