-- 06/12 (Billy): «Είμαι έτοιμος για χτίσιμο ομάδας». Νέο στάδιο «build» στην ψηφοφορία ρυθμού (pace_votes).
-- Πότε: φάση draft, κανένας γύρος κρυφών προσφορών ακόμα στη σεζόν, και η ομοφωνία φέρνει την πρεμιέρα νωρίτερα
--       (σήμερα + build_days < season_start). Αλλιώς δεν υπάρχει κουμπί και ισχύουν οι ημερομηνίες.
-- Ποιοι: όλες οι θέσεις της ανθρώπινης λίγκας. Θέση χωρίς manager μετρά ως «όχι έτοιμη», άρα 8/8 θέλει 8 managers.
--        Αν αλλάξει manager, το πάτημα του συλλόγου σβήνει (όπως ήδη στο efel_pace_check) και ο νέος ξαναπατά.
-- Τι κάνει το 8/8: ανοίγει ο 1ος γύρος για build_round_hours (24) ώρες, και season_start = σήμερα + build_days,
--        όπου build_days = build_rounds (4) γύροι των 24 ωρών + window_days (1) μέρα προετοιμασίας.
--        Όλες οι ημερομηνίες (αγωνιστικές, μεσοπερίοδος) βγαίνουν από το season_start, άρα μετακινούνται μαζί.
--        Τους γύρους 2..4 και τη Φάση = Πρωτάθλημα τα κάνει ο διαχειριστής όπως πάντα.
insert into config(key, value) values ('build_rounds', '4'), ('build_round_hours', '24') on conflict (key) do nothing;

create or replace function public.efel_build_days() returns integer
language sql stable security definer set search_path = public as $$
  select ceil(greatest(coalesce(cfg_int('build_rounds'), 4), 1) * greatest(coalesce(cfg_int('build_round_hours'), 24), 1) / 24.0)::int
       + greatest(coalesce(cfg_int('window_days'), 1), 0) $$;
revoke all on function public.efel_build_days() from public, anon, authenticated;

create or replace function public.efel_pace_stage()
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare ph text := cfg('phase') #>> '{}'; wo boolean := coalesce((cfg('window_open') #>> '{}')::boolean, false);
        wa boolean := coalesce((cfg('window_auto') #>> '{}')::boolean, false); sn int := cfg_int('season_no');
        k int := coalesce(cfg_int('window_mid_after_md'), 0); n int; hl int; st text; emd int; mp jsonb; midok boolean;
begin
  if not coalesce((cfg('pace_enabled') #>> '{}')::boolean, false) then return null; end if;
  select id into hl from leagues where kind = 'human' order by id limit 1;
  if ph = 'draft' then
    if not exists (select 1 from bid_rounds where season_no = sn)
       and efel_today() + efel_build_days() < (cfg('season_start') #>> '{}')::date then
      st := 'build';
    end if;
  elsif ph = 'offseason' then
    if wo then st := 'off'; end if;
  elsif ph = 'season' then
    select max(md) into n from matches where league_id = hl and season_no = sn;
    if n is null then return null; end if;
    mp := efel_mid_plan();
    midok := wa and mp is not null and k between 1 and n - 1;
    if wo then
      if efel_today() < efel_md_date(1) then st := 'pre';
      elsif midok and mp->>'state' = 'open' then st := 'mid';
      end if;
    elsif midok and mp->>'state' <> 'closed' then
      return null;
    else
      st := 'play2'; emd := n;
    end if;
  end if;
  if st is null then return null; end if;
  return jsonb_build_object('stage', st, 'key', sn || ':' || st, 'season', sn, 'end_md', emd,
    'label', case st when 'play2' then 'Προχώρα στη μεταγραφική (τέλος σεζόν)'
                     when 'pre' then 'Ολοκλήρωσα μεταγραφές: πρεμιέρα σήμερα'
                     when 'mid' then 'Ολοκλήρωσα μεταγραφές: συνέχεια πρωταθλήματος'
                     when 'build' then 'Είμαι έτοιμος για χτίσιμο ομάδας'
                     else 'Ολοκλήρωσα μεταγραφές: νέα σεζόν' end)
    || case when st = 'build' then jsonb_build_object(
         'season_start', cfg('season_start') #>> '{}',
         'new_start', (efel_today() + efel_build_days())::text,
         'round_hours', coalesce(cfg_int('build_round_hours'), 24),
         'rounds', coalesce(cfg_int('build_rounds'), 4)) else '{}'::jsonb end;
end $function$;

create or replace function public.efel_pace_ready(c integer, st jsonb)
 returns text language plpgsql stable security definer set search_path to 'public'
as $function$
declare n int;
begin
  if st is null then return 'Δεν υπάρχει στάδιο για ψήφο αυτή τη στιγμή.'; end if;
  if st->>'stage' = 'build' then
    if not efel_human_club(c) then return 'Η θέση δεν έχει ακόμα manager.'; end if;
  elsif st->>'stage' in ('play1','play2') then
    select count(*) into n from matches m join leagues l on l.id = m.league_id
     where l.kind = 'human' and m.season_no = (st->>'season')::int and m.md <= (st->>'end_md')::int
       and m.status <> 'final' and c in (m.home, m.away)
       and efel_human_club(case when m.home = c then m.away else m.home end);
    if n > 0 then return format('Σου %s %s %s.', case when n = 1 then 'μένει' else 'μένουν' end, n, case when n = 1 then 'αγώνας' else 'αγώνες' end); end if;
  else
    select count(*) into n from offers where status in ('open','agreed') and c in (from_club, to_club);
    if n > 0 then return format('Έχεις %s %s σε εξέλιξη.', n, case when n = 1 then 'πρόταση' else 'προτάσεις' end); end if;
  end if;
  return '';
end $function$;

-- Στο «build» μετρούν όλες οι θέσεις της λίγκας (και όσες δεν έχουν manager), αλλιώς ίδιο με πριν.
create or replace function public.efel_pace_check()
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare st jsonb; rows jsonb; need int; ok int; me int := efel_my_club(); hl int; tries int := 0;
begin
  perform pg_advisory_xact_lock(hashtext('efel_pace'));
  select id into hl from leagues where kind = 'human' order by id limit 1;
  loop
    st := efel_pace_stage();
    if st is null then
      return jsonb_build_object('stage', null, 'enabled', coalesce((cfg('pace_enabled') #>> '{}')::boolean, false));
    end if;
    -- ψήφοι που δεν ισχύουν πια (άλλο στάδιο ή άλλος manager)
    delete from pace_votes v where v.stage_key <> st->>'key'
       or not exists (select 1 from club_managers cm where cm.club_id = v.club_id and cm.user_id = v.user_id and cm.ended_at is null);
    select coalesce(jsonb_agg(jsonb_build_object('club', x.id, 'voted', x.voted, 'ready', x.why = '', 'why', x.why) order by x.id), '[]'),
           count(*), count(*) filter (where x.voted and x.why = '')
      into rows, need, ok
      from (select c.id, exists (select 1 from pace_votes v where v.stage_key = st->>'key' and v.club_id = c.id) voted,
                   efel_pace_ready(c.id, st) why
              from clubs c where c.league_id = hl and (efel_human_club(c.id) or st->>'stage' = 'build')) x;
    if need >= 2 and ok = need and tries = 0 then
      perform efel_pace_advance(st);
      tries := 1;
      continue;
    end if;
    return st || jsonb_build_object('enabled', true, 'need', need, 'votes', ok, 'clubs', rows,
      'me', me, 'my_voted', exists (select 1 from pace_votes where stage_key = st->>'key' and club_id = me),
      'my_why', case when me is null then null else efel_pace_ready(me, st) end);
  end loop;
end $function$;

create or replace function public.efel_pace_advance(st jsonb)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare s text := st->>'stage'; k int := cfg_int('window_mid_after_md'); sn int := cfg_int('season_no');
        n int := 0; lg int; c record; txt text; p jsonb := coalesce(cfg('pace'), '{}'::jsonb);
        hrs int := greatest(coalesce(cfg_int('build_round_hours'), 24), 1); closes timestamptz; d0 date;
        tz text := coalesce(cfg('mid_window') ->> 'tz', 'Europe/Athens');
begin
  if s = 'build' then
    if exists (select 1 from bid_rounds where season_no = sn) then return; end if;
    closes := date_trunc('hour', now() + make_interval(hours => hrs) + interval '59 minutes');
    insert into bid_rounds(season_no, no, closes_at) values (sn, 1, closes);
    perform efel_news('round_open', jsonb_build_object('round', 1, 'closes_at', closes));
    d0 := (cfg('season_start') #>> '{}')::date;
    if (efel_today() + efel_build_days()) < d0 then
      update config set value = to_jsonb((efel_today() + efel_build_days())::text) where key = 'season_start';
    end if;
    txt := format('Όλοι οι managers είναι έτοιμοι: ο 1ος γύρος κρυφών προσφορών άνοιξε και κλείνει %s. Η πρεμιέρα μεταφέρεται στις %s (ήταν %s) και όλο το πρόγραμμα μαζί.',
                  to_char(closes at time zone tz, 'DD/MM HH24:MI'),
                  to_char(least(d0, efel_today() + efel_build_days()), 'DD/MM'), to_char(d0, 'DD/MM'));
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
  delete from pace_votes;
end $function$;
