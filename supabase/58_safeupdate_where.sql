-- EFEL · 58 · «DELETE requires a WHERE clause» (9/12/2026)
-- Η Supabase φορτώνει το safeupdate στις συνδέσεις της σελίδας (ρόλος authenticator): κάθε DELETE ή UPDATE χωρίς WHERE
-- απορρίπτεται, ακόμα και μέσα σε συνάρτηση security definer. Από το cron (ρόλος postgres) οι ίδιες εντολές περνούν.
-- Σύμπτωμα 9/12 09:27: ο 8ος manager πάτησε «Ολοκλήρωσα τις προσφορές μου» στον 3ο γύρο και πήρε το σφάλμα, γιατί το
-- efel_pace_advance τελειώνει με `delete from pace_votes;`. Το ίδιο θα γινόταν σε κάθε στάδιο του Ρυθμού λίγκας.
-- Διόρθωση: `where true` σε κάθε τέτοια εντολή, στις τρεις συναρτήσεις που είχαν. Καμία αλλαγή συμπεριφοράς.
--   efel_pace_advance        delete from pace_votes (δύο φορές)
--   efel_season_awards       delete from _efel_played (βραβεία τέλους σεζόν, όταν η σεζόν κλείνει από τη σελίδα)
--   efel_admin_reset_league  οι μηδενισμοί πινάκων και το update clubs (μηδενισμός λίγκας από τη Διαχείριση)
-- Κανόνας: σε συναρτήσεις που καλεί η σελίδα, ποτέ DELETE/UPDATE χωρίς WHERE.

CREATE OR REPLACE FUNCTION public.efel_pace_advance(st jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s text := st->>'stage'; k int := cfg_int('window_mid_after_md'); sn int := cfg_int('season_no');
        n int := 0; lg int; c record; txt text; p jsonb := coalesce(cfg('pace'), '{}'::jsonb);
begin
  if s = 'round' then
    if not exists (select 1 from bid_rounds where status = 'open' and season_no = sn and no = (st->>'round')::int) then return; end if;
    perform set_config('efel.round_all_done', '1', true);
    n := efel_close_round_internal();
    perform efel_round_next();
    perform efel_log('pace_advance', jsonb_build_object('stage', s, 'key', st->>'key', 'won', n));
    delete from pace_votes where true;
    return;
  elsif s = 'mid' then
    if coalesce((p->>'season')::int <> sn, true) then p := jsonb_build_object('season', sn, 'mid_open_at', now()); end if;
    update config set value = p || jsonb_build_object('mid_close_at', now()) where key = 'pace';
    update config set value = 'false' where key = 'window_open';
    perform efel_news('window', jsonb_build_object('open', false));
    txt := format('Όλοι οι managers ολοκλήρωσαν τις μεταγραφές: η %sη αγωνιστική παίζεται από σήμερα.', k + 1);
  elsif s = 'pre' then
    update config set value = to_jsonb(efel_today()::text) where key = 'season_start';
    update config set value = 'false' where key = 'window_open';
    perform efel_news('window', jsonb_build_object('open', false));
    txt := 'Όλοι οι managers ολοκλήρωσαν τις μεταγραφές: η πρεμιέρα είναι σήμερα.';
  elsif s = 'play2' then
    n := efel_pace_resolve(1000);
    perform efel_end_season_core();
    update config set value = 'true' where key = 'window_open';
    perform efel_news('window', jsonb_build_object('open', true));
    txt := 'Όλοι οι managers έπαιξαν όλους τους αγώνες τους: η σεζόν έκλεισε (αρχείο και έπαθλα) και άνοιξε η μεταγραφική.';
  elsif s = 'off' then
    update config set value = 'false' where key = 'window_open';
    update config set value = to_jsonb(efel_today()::text) where key = 'season_start';
    update config set value = '{}' where key = 'pace';
    for lg in select id from leagues loop perform efel_generate_fixtures(lg); end loop;
    update config set value = '"season"' where key = 'phase';
    for c in select id from clubs where is_auto and not exists (select 1 from roster r where r.club_id = clubs.id) order by random() loop
      perform efel_auto_fill(c.id);
    end loop;
    perform efel_news('window', jsonb_build_object('open', false));
    txt := format('Όλοι οι managers ολοκλήρωσαν τις μεταγραφές: η σεζόν %s ξεκινά σήμερα.', cfg_int('season_no'));
  else
    return;
  end if;
  if n > 0 then txt := txt || format(' Προσομοιώθηκαν %s αγώνες αυτόματων λιγκών και συλλόγων χωρίς manager.', n); end if;
  perform efel_news('note', jsonb_build_object('text', txt));
  perform efel_log('pace_advance', jsonb_build_object('stage', s, 'key', st->>'key', 'resolved', n));
  delete from pace_votes where true;
end $function$;

CREATE OR REPLACE FUNCTION public.efel_season_awards(p_season integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare gb int := coalesce(cfg_int('golden_ball_bonus'), 0); mp int := coalesce(cfg_int('most_played_bonus'), 0);
  top bigint; n int; share int; r record; since timestamptz; mgr uuid;
begin
  if exists (select 1 from season_awards where season_no = p_season) then return; end if;
  -- Χρυσή Μπάλα
  select max(goals) into top from efel_top_scorers(p_season);
  if coalesce(top, 0) > 0 then
    select count(distinct club_id) into n from efel_top_scorers(p_season) where goals = top;
    share := (gb / greatest(n, 1) / 500) * 500;
    for r in select t.player_id, t.club_id, t.goals, (array_agg(t.player_id) over (partition by t.club_id))[1] = t.player_id as first_of_club
               from efel_top_scorers(p_season) t where t.goals = top loop
      mgr := (select user_id from club_managers where club_id = r.club_id and ended_at is null);
      insert into season_awards(season_no, kind, club_id, player_id, manager_id, value, amount)
        values (p_season, 'golden_ball', r.club_id, r.player_id, mgr, r.goals, case when r.first_of_club then share else 0 end)
        on conflict (season_no, kind, club_id) do nothing;
      if r.first_of_club and share > 0 then
        update clubs set budget = budget + share, earned = earned + share where id = r.club_id;
        perform efel_notify(mgr, 'league', 'Χρυσή Μπάλα!', format('Ο %s είναι πρώτος σκόρερ της σεζόν με %s γκολ. Πριμ €%s εκ. στο ταμείο.',
          (select name from players where id = r.player_id), r.goals, replace(rtrim(rtrim(to_char(share / 1000.0, 'FM99990.0'), '0'), '.'), '.', ',')), '#club');
      end if;
      insert into club_legends(player_id, club_id, reason, season_no) values (r.player_id, r.club_id, 'golden_ball', p_season)
        on conflict (player_id, club_id) do nothing;
    end loop;
  end if;
  -- Περισσότερα ματς (μόνο σύλλογοι με manager)
  since := coalesce((select max(created_at) from season_archive where season_no < p_season), '-infinity'::timestamptz);
  create temp table if not exists _efel_played (club_id int, cnt int) on commit drop;
  delete from _efel_played where true;
  insert into _efel_played
    select c.id, (select count(*) from matches m where m.season_no = p_season and m.status = 'final' and not m.simulated and c.id in (m.home, m.away))
               + (select count(*) from friendlies f where f.status = 'final' and f.updated_at > since and c.id in (f.home, f.away))
      from clubs c where not c.is_auto and exists (select 1 from club_managers cm where cm.club_id = c.id and cm.ended_at is null);
  select max(cnt) into top from _efel_played;
  if coalesce(top, 0) > 0 then
    select count(*) into n from _efel_played where cnt = top;
    share := (mp / greatest(n, 1) / 500) * 500;
    for r in select club_id from _efel_played where cnt = top loop
      mgr := (select user_id from club_managers where club_id = r.club_id and ended_at is null);
      insert into season_awards(season_no, kind, club_id, manager_id, value, amount) values (p_season, 'most_played', r.club_id, mgr, top, share)
        on conflict (season_no, kind, club_id) do nothing;
      if share > 0 then update clubs set budget = budget + share, earned = earned + share where id = r.club_id; end if;
      perform efel_notify(mgr, 'league', 'Οι πιο δραστήριοι της σεζόν!', format('%s ματς (αγώνες και φιλικά). Πριμ €%s εκ. και badge.', top, replace(rtrim(rtrim(to_char(share / 1000.0, 'FM99990.0'), '0'), '.'), '.', ',')), '#club');
    end loop;
  end if;
  -- Σεζόν ανά παίκτη και σύλλογο· legend στις 3
  insert into player_club_seasons(player_id, club_id, season_no)
    select r2.player_id, r2.club_id, p_season from roster r2 join clubs c on c.id = r2.club_id where not c.is_auto
    on conflict do nothing;
  insert into club_legends(player_id, club_id, reason, season_no)
    select player_id, club_id, 'seasons', p_season from player_club_seasons group by player_id, club_id having count(*) >= 3
    on conflict (player_id, club_id) do nothing;
  perform efel_log('season_awards', jsonb_build_object('season', p_season));
end $function$;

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
                       'manager_availability','config','scout_requests','cup_ties'];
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
  delete from sanctions where true;
  delete from complaints where true;
  delete from appearances where true;
  delete from friendlies where true;
  delete from offers where true;
  delete from bids where true;
  delete from bid_rounds where true;
  delete from roster where true;
  delete from matches where true;
  delete from cup_ties where true;
  delete from season_archive where true;
  delete from manager_availability where true;
  delete from news where true;
  delete from scout_requests where true;
  delete from pace_votes where true;
  update players set discovered_by = null, discovered_at = null where discovered_by is not null;
  update club_managers set ended_at = now(), end_reason = 'league_reset' where ended_at is null;
  get diagnostics mgrs = row_count;
  update clubs set budget = cfg_int('budget'), earned = 0, lineup = null,
         status = case when is_auto then 'active' else 'seeking_manager' end where true;
  update config set value = to_jsonb(1) where key = 'season_no';
  update config set value = '"draft"' where key = 'phase';
  update config set value = 'false' where key = 'window_open';
  update config set value = '{}' where key = 'pace';
  for lg in select id from leagues loop perform efel_generate_fixtures(lg); end loop;
  perform efel_news('note', jsonb_build_object('text', 'Η λίγκα μηδενίστηκε. Νέα αρχή: σεζόν 1, χτίσιμο ομάδων.'));
  perform efel_log('admin_reset_league', summary || jsonb_build_object('backup', stamp, 'managers_ended', mgrs));
  return summary || jsonb_build_object('backup', stamp);
end $function$;
