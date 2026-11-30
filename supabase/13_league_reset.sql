-- efel-prod79: Μηδενισμός λίγκας (admin) με αυτόματο αντίγραφο ασφαλείας.
-- Αποφάσεις Billy (30/11): όλοι οι managers αποδεσμεύονται, μένουν προφίλ/λογαριασμοί,
-- audit, ρυθμίσεις, κατάλογος παικτών και μηνύματα managers. Αντίγραφο πριν από κάθε μηδενισμό.

create schema if not exists efel_backup;
revoke all on schema efel_backup from public, anon, authenticated;

-- Τι θα σβηστεί (για την περίληψη στο UI).
create or replace function public.efel_admin_reset_preview()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  return jsonb_build_object(
    'roster', (select count(*) from roster),
    'matches', (select count(*) from matches),
    'offers', (select count(*) from offers),
    'bids', (select count(*) from bids),
    'rounds', (select count(*) from bid_rounds),
    'news', (select count(*) from news),
    'friendlies', (select count(*) from friendlies),
    'complaints', (select count(*) from complaints),
    'sanctions', (select count(*) from sanctions),
    'appearances', (select count(*) from appearances),
    'archive', (select count(*) from season_archive),
    'managers', (select count(*) from club_managers where ended_at is null),
    'availability', (select count(*) from manager_availability),
    'budget', cfg_int('budget'));
end $function$;

create or replace function public.efel_admin_reset_league(p_confirm text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  stamp text := to_char(clock_timestamp() at time zone 'Europe/Athens', 'YYYYMMDD_HH24MISS');
  t text; lg int; mgrs int; summary jsonb;
  tabs text[] := array['clubs','club_managers','roster','matches','offers','bids','bid_rounds','news',
                       'friendlies','complaints','sanctions','appearances','season_archive',
                       'manager_availability','config'];
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  if p_confirm is distinct from 'ΜΗΔΕΝΙΣΜΟΣ' then
    raise exception 'Για επιβεβαίωση γράψε ακριβώς: ΜΗΔΕΝΙΣΜΟΣ';
  end if;

  -- Κλείδωμα όλων των συλλόγων ώστε να μη γίνει καμία κίνηση παράλληλα.
  perform 1 from clubs for update;
  summary := efel_admin_reset_preview();

  -- 1. Αντίγραφο ασφαλείας.
  foreach t in array tabs loop
    execute format('create table efel_backup.%I as table public.%I', t || '_' || stamp, t);
  end loop;

  -- 2. Σβήσιμο κατάστασης λίγκας (σειρά λόγω foreign keys).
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

  -- 3. Αποδέσμευση managers (μένει το ιστορικό).
  update club_managers set ended_at = now(), end_reason = 'league_reset' where ended_at is null;
  get diagnostics mgrs = row_count;

  -- 4. Σύλλογοι από την αρχή.
  update clubs set budget = cfg_int('budget'), earned = 0, lineup = null,
         status = case when is_auto then 'active' else 'seeking_manager' end;

  -- 5. Ρυθμίσεις: σεζόν 1, χτίσιμο ομάδων, κλειστή μεταγραφική.
  update config set value = to_jsonb(1) where key = 'season_no';
  update config set value = '"draft"' where key = 'phase';
  update config set value = 'false' where key = 'window_open';

  -- 6. Νέο πρόγραμμα αγώνων. Οι αυτόματοι σύλλογοι γεμίζουν μετά τους γύρους του draft.
  for lg in select id from leagues loop perform efel_generate_fixtures(lg); end loop;

  perform efel_news('note', jsonb_build_object('text', 'Η λίγκα μηδενίστηκε. Νέα αρχή: σεζόν 1, χτίσιμο ομάδων.'));
  perform efel_log('admin_reset_league', summary || jsonb_build_object('backup', stamp, 'managers_ended', mgrs));
  return summary || jsonb_build_object('backup', stamp);
end $function$;

revoke all on function public.efel_admin_reset_preview() from public, anon;
revoke all on function public.efel_admin_reset_league(text) from public, anon;
grant execute on function public.efel_admin_reset_preview() to authenticated;
grant execute on function public.efel_admin_reset_league(text) to authenticated;
