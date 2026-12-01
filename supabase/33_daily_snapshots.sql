-- efel-prod124 (Billy 1/12: «υπάρχει backup αν γίνει λάθος;»). Το project είναι στο Free plan της Supabase,
-- που ΔΕΝ κρατά αυτόματα backups. Εδώ: ημερήσιο στιγμιότυπο της κατάστασης της λίγκας μέσα στη βάση
-- (σχήμα efel_backup, πίνακας snapshots, ένα jsonb ανά πίνακα), κρατιούνται 7 ημέρες.
-- Προστατεύει από λάθη στην εφαρμογή ή στη διαχείριση· όχι από διαγραφή ολόκληρου του project.
-- Χωρίς DROP (τα παλιά στιγμιότυπα σβήνονται με DELETE).

create schema if not exists efel_backup;
create table if not exists efel_backup.snapshots (
  id bigserial primary key,
  taken_at timestamptz not null default now(),
  tbl text not null,
  n int not null,
  data jsonb not null
);
create index if not exists snapshots_taken on efel_backup.snapshots (taken_at desc, tbl);
revoke all on efel_backup.snapshots from anon, authenticated;

CREATE OR REPLACE FUNCTION public.efel_snapshot(p_reason text DEFAULT 'daily')
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t text; k int := 0; ts timestamptz := now(); d jsonb; c int;
begin
  foreach t in array array['config','leagues','clubs','club_managers','club_requests','roster','matches','friendlies','offers',
    'bid_rounds','bids','appearances','season_archive','scout_requests','sanctions','complaints','match_scorers','match_statements',
    'season_awards','club_legends','player_club_seasons','live_streams','live_rewards','discovery_offers','feedback','manager_messages'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb), count(*) from public.%I x', t) into d, c;
    insert into efel_backup.snapshots(taken_at, tbl, n, data) values (ts, t, c, d);
    k := k + 1;
  end loop;
  -- κατάλογος παικτών: μόνο ό,τι αλλάζει στη λίγκα (τιμές, ανακαλύψεις)
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'price', price, 'gp', gp, 'discovered_by', discovered_by, 'discovered_at', discovered_at)), '[]'), count(*)
    into d, c from players where discovered_by is not null or gp is not null;
  insert into efel_backup.snapshots(taken_at, tbl, n, data) values (ts, 'players_light', c, d);
  -- προφίλ χωρίς στοιχεία επικοινωνίας
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'display_name', display_name, 'is_admin', is_admin, 'banned', banned)), '[]'), count(*)
    into d, c from profiles;
  insert into efel_backup.snapshots(taken_at, tbl, n, data) values (ts, 'profiles_light', c, d);
  delete from efel_backup.snapshots where taken_at < now() - interval '7 days' and tbl <> 'manual';
  perform efel_log('snapshot', jsonb_build_object('reason', p_reason, 'tables', k + 2));
  return k + 2;
end $function$;

revoke execute on function public.efel_snapshot(text) from public, anon, authenticated;

do $c$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.schedule('efel-snapshot', '20 3 * * *', 'select public.efel_snapshot(''daily'')');
  end if;
end $c$;
