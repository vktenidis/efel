-- efel-prod153: μορφή δοκιμαστικής λίγκας (αποφάσεις Billy 3/12/2026).
-- 1) Σεζόν σε δύο μισά: 7 αγωνιστικές σε 14 μέρες (μία κάθε 2 μέρες), μεταγραφική μεσοπεριόδου, 7 ακόμα σε 14 μέρες.
-- 2) Μεταγραφική μεσοπεριόδου Παρασκευή 20:00 – Δευτέρα 08:00 (ώρα Ελλάδας). Ανοίγει την πρώτη Παρασκευή αφού κλείσει
--    το 1ο μισό: όταν παιχτούν όλοι οι αγώνες managers του 1ου μισού ή όταν φτάσει η 14η μέρα, ό,τι έρθει πρώτο.
--    Η 8η αγωνιστική είναι η μέρα που κλείνει η μεταγραφική. Η ψήφος «Προχώρα στη μεταγραφική μεσοπεριόδου» καταργείται
--    (γίνεται αυτόματα)· η ψήφος «Ολοκλήρωσα μεταγραφές» κλείνει ακόμα τη μεταγραφική νωρίτερα.
-- 3) Χωρίς προθεσμίες: οι ημερομηνίες αγωνιστικών είναι προτεινόμενες. Καμία αυτόματη απόφαση για αγώνα managers
--    (report_days 0). Αγώνας του 1ου μισού που δεν δηλώθηκε ως το άνοιγμα της μεταγραφικής: τον κρίνει η διοργάνωση.
--    Αγώνας του 2ου μισού δηλώνεται μετά το κλείσιμο της μεταγραφικής.
-- 4) Για αγώνα πρωταθλήματος: τουλάχιστον 23 παίκτες (11 + 12) και GK 2 · DEF 5 · MID 6 · FWD 4. Αλλιώς δεν δηλώνεται
--    ούτε επιβεβαιώνεται σκορ. Τερματοφύλακες έως 2. Στο χτίσιμο (draft και πριν την πρεμιέρα) έως 25 παίκτες.
-- 5) Λίστα έκτακτης ανάγκης: οι πιο χαμηλές κάρτες του καταλόγου (2 GK, 6 DEF, 6 MID, 6 FWD), αγοράζονται κανονικά,
--    και με κλειστή μεταγραφική όποιος είναι κάτω από 23 παίρνει έναν στην κατώτατη τιμή, στη θέση που του λείπει.
-- 6) Φιλικά: έως 7 πληρωμένα ανά μισό σεζόν και 1 ανά ζευγάρι ανά μισό (αντί για όρια 7 ημερών).
-- 7) Budget €600 εκ. (ισχύει από τον μηδενισμό και για νέους συλλόγους).

-- ---------------------------------------------------------------- ρυθμίσεις
insert into config(key, value) values
  ('budget', '600000'),
  ('min_zone', '{"GK":2,"DEF":5,"MID":6,"FWD":4}'),
  ('quota', '{"GK":2,"DEF":10,"MID":10,"FWD":8}'),
  ('reserve_to', '23'),
  ('match_squad_min', '23'),
  ('build_max_roster', '25'),
  ('md_every_days', '2'),
  ('window_mid_after_md', '7'),
  ('window_days', '1'),
  ('mid_window', '{"tz":"Europe/Athens","open_dow":5,"open_hour":20,"len_hours":60}'),
  ('report_days', '0'),
  ('friendly_half_max', '7'),
  ('friendly_pair_half_max', '1'),
  ('emergency_list', '{"GK":2,"DEF":6,"MID":6,"FWD":6}')
on conflict (key) do update set value = excluded.value;
delete from config where key in ('friendly_week_max', 'friendly_pair_week_max');

-- ---------------------------------------------------------------- σημερινή μέρα Ελλάδας
CREATE OR REPLACE FUNCTION public.efel_today()
 RETURNS date
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$ select (now() at time zone 'Europe/Athens')::date $function$;

-- ---------------------------------------------------------------- σχέδιο μεταγραφικής μεσοπεριόδου
-- Μόνο από τις ρυθμίσεις (καμία ανάγνωση πινάκων), γιατί το καλεί η efel_md_date σε κάθε γραμμή.
-- config pace της τρέχουσας σεζόν: half1_done (μέρα που παίχτηκαν όλοι οι αγώνες managers του 1ου μισού),
-- mid_open_at (πότε άνοιξε), mid_close_at (πότε έκλεισε).
CREATE OR REPLACE FUNCTION public.efel_mid_plan()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare k int := coalesce(cfg_int('window_mid_after_md'), 0); ev int := coalesce(cfg_int('md_every_days'), 3);
        sn int := cfg_int('season_no'); st date := (cfg('season_start') #>> '{}')::date;
        mw jsonb := coalesce(cfg('mid_window'), '{}'::jsonb);
        tz text := coalesce(mw->>'tz', 'Europe/Athens');
        odow int := coalesce((mw->>'open_dow')::int, 5); oh int := coalesce((mw->>'open_hour')::int, 20);
        len int := coalesce((mw->>'len_hours')::int, 60);
        p jsonb := coalesce(cfg('pace'), '{}'::jsonb); mine boolean; due date; done date; ready date; fri date;
        o timestamptz; c timestamptz;
begin
  if k <= 0 or st is null then return null; end if;
  mine := coalesce((p->>'season')::int = sn, false);
  due := st + k * ev;
  done := case when mine then (p->>'half1_done')::date end;
  ready := least(due, coalesce(done, due));
  fri := ready + ((odow - extract(isodow from ready)::int + 7) % 7);
  -- το κλείσιμο μένει Δευτέρα πρωί ακόμα κι αν το άνοιγμα καταγράφηκε λίγα λεπτά αργότερα (tick κάθε 15')
  o := (fri + make_interval(hours => oh)) at time zone tz;
  c := case when mine and p ? 'mid_close_at' then (p->>'mid_close_at')::timestamptz
            else o + make_interval(hours => len) end;
  if mine and p ? 'mid_open_at' then o := (p->>'mid_open_at')::timestamptz; end if;
  return jsonb_build_object(
    'after_md', k, 'due', due, 'half1_done', done,
    'open_at', o, 'close_at', c,
    'open_day', (o at time zone tz)::date, 'close_day', (c at time zone tz)::date,
    'shift2', (c at time zone tz)::date - due,
    'state', case when mine and p ? 'mid_close_at' then 'closed'
                  when mine and p ? 'mid_open_at' then 'open' else 'planned' end);
end $function$;

-- Ημερομηνία αγωνιστικής (προτεινόμενη): 1ο μισό από την πρεμιέρα, 2ο μισό από τη μέρα που κλείνει η μεταγραφική.
CREATE OR REPLACE FUNCTION public.efel_md_date(md integer)
 RETURNS date
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select (cfg('season_start') #>> '{}')::date + ((md-1) * cfg_int('md_every_days'))::int
         + case when coalesce(cfg_int('window_mid_after_md'), 0) > 0 and md > cfg_int('window_mid_after_md')
                then coalesce((efel_mid_plan() ->> 'shift2')::int, 0) else 0 end $function$;

CREATE OR REPLACE FUNCTION public.efel_window_dates()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d1 date := efel_md_date(1); wd int := coalesce(cfg_int('window_days'), 1); mp jsonb := efel_mid_plan(); r jsonb;
begin
  r := jsonb_build_array(jsonb_build_object('label', 'Προετοιμασίας', 'from', d1 - wd, 'to', d1 - 1,
         'from_ts', (d1 - wd)::timestamp at time zone 'Europe/Athens', 'to_ts', d1::timestamp at time zone 'Europe/Athens'));
  if mp is not null then
    r := r || jsonb_build_array(jsonb_build_object('label', 'Μεσοπερίοδος', 'from', mp->'open_day', 'to', mp->'close_day',
           'from_ts', mp->'open_at', 'to_ts', mp->'close_at', 'state', mp->'state'));
  end if;
  return r;
end $function$;

-- Νέος manager: ειδική περίοδος αγορών, εκτός αν ανέλαβε μέσα σε μεταγραφική (σύγκριση με ώρες, όχι μέρες).
CREATE OR REPLACE FUNCTION public.efel_late_until(c integer)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare st timestamptz; w jsonb; h int := coalesce(cfg_int('late_join_hours'), 0);
begin
  if h <= 0 or c is null or (cfg('phase') #>> '{}') <> 'season' then return null; end if;
  select started_at into st from club_managers where club_id = c and ended_at is null;
  if st is null or st + make_interval(hours => h) <= now() then return null; end if;
  for w in select * from jsonb_array_elements(efel_window_dates()) loop
    if st >= (w->>'from_ts')::timestamptz and st < (w->>'to_ts')::timestamptz then return null; end if;
  end loop;
  if (select count(*) from roster where club_id = c) >= efel_reserve_to() then return null; end if;
  return st + make_interval(hours => h);
end $function$;

-- ---------------------------------------------------------------- μισά σεζόν (για τα φιλικά)
-- Αρχή της σεζόν: το κλείσιμο της προηγούμενης (ή πάντα, για την 1η σεζόν μετά τον μηδενισμό).
CREATE OR REPLACE FUNCTION public.efel_season_since()
 RETURNS timestamp with time zone
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((select max(created_at) from season_archive where season_no = cfg_int('season_no') - 1), '-infinity'::timestamptz) $function$;

CREATE OR REPLACE FUNCTION public.efel_half_since()
 RETURNS timestamp with time zone
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when efel_mid_plan() ->> 'state' in ('open', 'closed') then (efel_mid_plan() ->> 'open_at')::timestamptz
              else efel_season_since() end $function$;

-- ---------------------------------------------------------------- ο χρόνος: μεταγραφικές
CREATE OR REPLACE FUNCTION public.efel_window_sync()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare now_open boolean := coalesce((cfg('window_open') #>> '{}')::boolean, false); want boolean := false;
        sn int := cfg_int('season_no'); k int := coalesce(cfg_int('window_mid_after_md'), 0);
        p jsonb := coalesce(cfg('pace'), '{}'::jsonb); mp jsonb; w jsonb; hl int; mid_now boolean := false; n int := 0;
        tz text := coalesce(cfg('mid_window') ->> 'tz', 'Europe/Athens'); txt text;
begin
  if not coalesce((cfg('window_auto') #>> '{}')::boolean, false) then return 0; end if;
  if (cfg('phase') #>> '{}') <> 'season' then return 0; end if;
  if coalesce((p->>'season')::int <> sn, true) then p := jsonb_build_object('season', sn); end if;
  mp := efel_mid_plan();

  -- 1ο μισό: παίχτηκαν όλοι οι αγώνες ανάμεσα σε managers; Τότε η μεταγραφική ανοίγει την πρώτη Παρασκευή.
  if mp is not null and mp->>'state' = 'planned' and not p ? 'half1_done' then
    select id into hl from leagues where kind = 'human' order by id limit 1;
    if exists (select 1 from matches m where m.league_id = hl and m.season_no = sn and m.md <= k
                and efel_human_club(m.home) and efel_human_club(m.away))
       and not exists (select 1 from matches m where m.league_id = hl and m.season_no = sn and m.md <= k
                and m.status <> 'final' and efel_human_club(m.home) and efel_human_club(m.away)) then
      p := p || jsonb_build_object('half1_done', efel_today());
      update config set value = p where key = 'pace';
      mp := efel_mid_plan();
      if efel_today() < (mp->>'due')::date then
        perform efel_news('note', jsonb_build_object('text', format(
          'Παίχτηκαν όλοι οι αγώνες των %s πρώτων αγωνιστικών: η μεταγραφική μεσοπεριόδου ανοίγει %s και κλείνει %s.', k,
          to_char((mp->>'open_at')::timestamptz at time zone tz, 'DD/MM HH24:MI'),
          to_char((mp->>'close_at')::timestamptz at time zone tz, 'DD/MM HH24:MI'))));
      end if;
    end if;
  end if;

  for w in select * from jsonb_array_elements(efel_window_dates()) loop
    if w->>'label' = 'Μεσοπερίοδος' then
      mid_now := w->>'state' <> 'closed' and now() >= (w->>'from_ts')::timestamptz and now() < (w->>'to_ts')::timestamptz;
      if mid_now then want := true; end if;
    elsif efel_today() between (w->>'from')::date and (w->>'to')::date then
      want := true;
    end if;
  end loop;

  if want = now_open then
    -- η μεταγραφική άνοιξε χειροκίνητα μέσα στο παράθυρο: σημειώνεται ως μεσοπερίοδος
    if mid_now and not p ? 'mid_open_at' then
      p := p || jsonb_build_object('mid_open_at', now());
      update config set value = p where key = 'pace';
    end if;
    return 0;
  end if;

  if want then
    if mid_now and not p ? 'mid_open_at' then
      p := p || jsonb_build_object('mid_open_at', now());
      update config set value = p where key = 'pace';
      n := efel_pace_resolve(k);
      txt := format('Η μεταγραφική μεσοπεριόδου άνοιξε και κλείνει %s. Αγώνες του 1ου μισού ανάμεσα σε managers που δεν δηλώθηκαν τους κρίνει η διοργάνωση.',
                    to_char((mp->>'close_at')::timestamptz at time zone tz, 'DD/MM HH24:MI'));
      if n > 0 then txt := txt || format(' Προσομοιώθηκαν %s αγώνες αυτόματων λιγκών και συλλόγων χωρίς manager.', n); end if;
      perform efel_news('note', jsonb_build_object('text', txt));
    end if;
    update config set value = 'true' where key = 'window_open';
    perform efel_news('window', jsonb_build_object('open', true));
  else
    if p ? 'mid_open_at' and not p ? 'mid_close_at' then
      p := p || jsonb_build_object('mid_close_at', now());
      update config set value = p where key = 'pace';
      perform efel_news('note', jsonb_build_object('text', format('Η μεταγραφική μεσοπεριόδου έκλεισε: η %sη αγωνιστική παίζεται από σήμερα.', k + 1)));
    end if;
    update config set value = 'false' where key = 'window_open';
    perform efel_news('window', jsonb_build_object('open', false));
  end if;
  perform efel_log('window_sync', jsonb_build_object('open', want, 'resolved', n));
  return 1;
end $function$;

-- ---------------------------------------------------------------- ρυθμός λίγκας (ψήφοι)
-- Δεν υπάρχει πια ψήφος για το άνοιγμα της μεσοπεριόδου: ανοίγει μόνη της.
CREATE OR REPLACE FUNCTION public.efel_pace_stage()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ph text := cfg('phase') #>> '{}'; wo boolean := coalesce((cfg('window_open') #>> '{}')::boolean, false);
        wa boolean := coalesce((cfg('window_auto') #>> '{}')::boolean, false); sn int := cfg_int('season_no');
        k int := coalesce(cfg_int('window_mid_after_md'), 0); n int; hl int; st text; emd int; mp jsonb; midok boolean;
begin
  if not coalesce((cfg('pace_enabled') #>> '{}')::boolean, false) then return null; end if;
  select id into hl from leagues where kind = 'human' order by id limit 1;
  if ph = 'offseason' then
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
                     else 'Ολοκλήρωσα μεταγραφές: νέα σεζόν' end);
end $function$;

CREATE OR REPLACE FUNCTION public.efel_pace_advance(st jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s text := st->>'stage'; k int := cfg_int('window_mid_after_md'); sn int := cfg_int('season_no');
        n int := 0; lg int; c record; txt text; p jsonb := coalesce(cfg('pace'), '{}'::jsonb);
begin
  if s = 'mid' then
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

-- ---------------------------------------------------------------- χωρίς προθεσμίες
-- report_days 0: καμία αυτόματη απόφαση για αγώνα managers (ούτε επικύρωση, ούτε κατακύρωση, ούτε προσομοίωση).
CREATE OR REPLACE FUNCTION public.efel_overdue()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m record; k int := 0; rd int := coalesce(cfg_int('report_days'), 0); hs numeric; as_ numeric; hg int; ag int; how text; txt text;
begin
  if rd <= 0 then return 0; end if;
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

-- ---------------------------------------------------------------- αποστολή αγώνα
-- '' όταν ο σύλλογος μπορεί να παίξει αγώνα πρωταθλήματος, αλλιώς ο λόγος.
CREATE OR REPLACE FUNCTION public.efel_squad_short(c integer)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare need int := coalesce(cfg_int('match_squad_min'), 0); mz jsonb := cfg('min_zone'); n int; z text; zn int; have int;
begin
  if c is null or coalesce((select is_auto from clubs where id = c), true) then return ''; end if;
  select count(*) into n from roster where club_id = c;
  if need > 0 and n < need then
    return format('Για αγώνα πρωταθλήματος χρειάζεσαι τουλάχιστον %s παίκτες στο ρόστερ (έχεις %s). Πάρε παίκτη από την Αγορά ή, με κλειστή μεταγραφική, από τη Λίστα έκτακτης ανάγκης.', need, n);
  end if;
  if mz is not null then
    for z, zn in select key, value::int from jsonb_each_text(mz) order by case key when 'GK' then 1 when 'DEF' then 2 when 'MID' then 3 else 4 end loop
      select count(*) into have from roster r join players p on p.id = r.player_id where r.club_id = c and grp(p.pos) = z;
      if have < zn then
        return format('Για αγώνα πρωταθλήματος χρειάζεσαι τουλάχιστον %s %s (έχεις %s).', zn,
          case z when 'GK' then 'τερματοφύλακες' when 'DEF' then 'αμυντικούς' when 'MID' then 'μέσους' else 'επιθετικούς' end, have);
      end if;
    end loop;
  end if;
  return '';
end $function$;

-- '' όταν ο αγώνας δηλώνεται τώρα, αλλιώς ο λόγος (1ο μισό μετά το άνοιγμα της μεσοπεριόδου, 2ο μισό πριν το κλείσιμο).
CREATE OR REPLACE FUNCTION public.efel_match_half_block(p_md integer)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare k int := coalesce(cfg_int('window_mid_after_md'), 0); mp jsonb := efel_mid_plan();
        tz text := coalesce(cfg('mid_window') ->> 'tz', 'Europe/Athens');
begin
  if mp is null or k <= 0 or not coalesce((cfg('window_auto') #>> '{}')::boolean, false) then return ''; end if;
  if p_md <= k and mp->>'state' in ('open', 'closed') then
    return 'Η μεταγραφική μεσοπεριόδου έχει ανοίξει: τους αγώνες του 1ου μισού που δεν δηλώθηκαν τους κρίνει η διοργάνωση. Γράψε στον διαχειριστή της λίγκας.';
  end if;
  if p_md > k and mp->>'state' <> 'closed' then
    return format('Ο αγώνας είναι στο 2ο μισό της σεζόν: δηλώνεται όταν κλείσει η μεταγραφική μεσοπεριόδου (%s).',
                  to_char((mp->>'close_at')::timestamptz at time zone tz, 'DD/MM HH24:MI'));
  end if;
  return '';
end $function$;

CREATE OR REPLACE FUNCTION public.efel_report_score(p_match integer, p_hg integer, p_ag integer, p_proof text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); m matches; opp int; bad text; proof text;
begin
  select * into m from matches where id = p_match for update;
  if c not in (m.home, m.away) then raise exception 'Δεν είναι δικός σου αγώνας.'; end if;
  if m.status not in ('open','disputed') then raise exception 'Το σκορ έχει ήδη δηλωθεί.'; end if;
  opp := case when m.home = c then m.away else m.home end;
  if not efel_human_club(opp) and not exists (
       select 1 from club_managers cm where cm.club_id = opp
          and cm.started_at::date <= efel_md_date(m.md) and coalesce(cm.ended_at::date, 'infinity'::date) >= efel_md_date(m.md)) then
    raise exception 'Ο αντίπαλος σύλλογος δεν είχε manager: ο αγώνας θα κριθεί από τη διοργάνωση (προσομοίωση από τα ρόστερ).';
  end if;
  if p_hg < 0 or p_ag < 0 or p_hg > 30 or p_ag > 30 then raise exception 'Μη έγκυρο σκορ.'; end if;
  if m.season_no = cfg_int('season_no') then
    bad := efel_match_half_block(m.md);
    if bad <> '' then raise exception '%', bad; end if;
  end if;
  bad := efel_squad_short(c);
  if bad <> '' then raise exception '%', bad; end if;
  proof := coalesce(p_proof, m.proof_url);
  if proof is null or proof !~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/proofs/' then
    raise exception 'Χωρίς screenshot του τελικού σκορ η δήλωση δεν γίνεται δεκτή. Ανέβασε την εικόνα και ξαναδοκίμασε.';
  end if;
  bad := efel_lineup_inactive(c);
  if bad is not null then
    raise exception 'Στην αποστολή σου υπάρχουν κάρτες χωρίς ενεργοποίηση (%). Ενεργοποίησέ τες ή βγάλε τες από την ομάδα και ξαναδοκίμασε.', bad;
  end if;
  update matches set hg = p_hg, ag = p_ag, status = 'reported', reported_by = c, proof_url = proof, updated_at = now() where id = p_match;
  perform efel_log('report_score', jsonb_build_object('match', p_match, 'hg', p_hg, 'ag', p_ag));
end $function$;

-- Το σκορ που δηλώθηκε επιβεβαιώνεται και μετά το άνοιγμα της μεσοπεριόδου (ο αγώνας παίχτηκε πριν).
CREATE OR REPLACE FUNCTION public.efel_confirm_score(p_match integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_my_club(); m matches; bad text;
begin
  select * into m from matches where id = p_match for update;
  if m.status <> 'reported' then raise exception 'Δεν υπάρχει σκορ προς επιβεβαίωση.'; end if;
  if not efel_is_admin() and (c is null or c not in (m.home, m.away) or c = m.reported_by) then
    raise exception 'Το σκορ το επιβεβαιώνει ο αντίπαλος.'; end if;
  if c in (m.home, m.away) and c <> m.reported_by then
    bad := efel_squad_short(c);
    if bad <> '' then raise exception '%', bad; end if;
    bad := efel_lineup_inactive(c);
    if bad is not null then
      raise exception 'Στην αποστολή σου υπάρχουν κάρτες χωρίς ενεργοποίηση (%). Ενεργοποίησέ τες ή βγάλε τες από την ομάδα και ξαναδοκίμασε.', bad;
    end if;
  end if;
  perform efel_finalize(p_match, m.hg, m.ag);
  perform efel_log('confirm_score', jsonb_build_object('match', p_match));
end $function$;

-- ---------------------------------------------------------------- χτίσιμο: έως 25
CREATE OR REPLACE FUNCTION public.efel_build_phase()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select (cfg('phase') #>> '{}') = 'draft'
      or ((cfg('phase') #>> '{}') = 'season' and efel_today() < efel_md_date(1)) $function$;

CREATE OR REPLACE FUNCTION public.efel_check_add(c integer, pid bigint, cost bigint, minus bigint DEFAULT NULL::bigint)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n int; ng int; g text; q int; bud bigint; pgp int; povr int; maxr int := cfg_int('max_roster'); minp int := cfg_int('min_price'); rt int := efel_reserve_to();
        bm int := coalesce(cfg_int('build_max_roster'), 0); auto boolean;
begin
  select grp(pos), gp, ovr into g, pgp, povr from players where id = pid;
  -- κάρτα χωρίς τιμή GP (πάνω από το όριο του καταλόγου) δεν διατίθεται μέχρι να οριστεί τιμή
  if coalesce(pgp, 0) = 0 and povr >= coalesce(cfg_int('catalog_min_ovr'), 0)
     and not exists (select 1 from players where id = pid and discovered_by is not null) then
    return 'Η κάρτα δεν έχει ακόμα τιμή GP και δεν διατίθεται στη λίγκα.';
  end if;
  select count(*) into n from roster where club_id = c and player_id is distinct from minus;
  select count(*) into ng from roster r join players p on p.id = r.player_id
    where r.club_id = c and grp(p.pos) = g and r.player_id is distinct from minus;
  q := (cfg('quota') ->> g)::int;
  select budget, is_auto into bud, auto from clubs where id = c;
  if n >= maxr then return 'Το ρόστερ είναι γεμάτο.'; end if;
  if bm > 0 and bm < maxr and not coalesce(auto, false) and n >= bm and efel_build_phase() then
    return format('Στο χτίσιμο της ομάδας το όριο είναι %s παίκτες. Οι υπόλοιπες θέσεις ως τους %s μένουν για τη σεζόν.', bm, maxr);
  end if;
  if ng >= q then return format('Έφτασες το όριο θέσης (%s: %s).', g, q); end if;
  if bud < cost then return format('Δεν σου φτάνουν τα χρήματα: χρειάζεσαι %s GP, έχεις %s GP.', efel_fmt(cost), efel_fmt(bud)); end if;
  if bud - cost < greatest(0, rt - n - 1) * minp then
    return format('Πρέπει να μείνουν %s GP για να φτάσεις τους %s παίκτες (%s GP για κάθε κενή θέση).',
                  efel_fmt(greatest(0, rt - n - 1) * minp), rt, efel_fmt(minp));
  end if;
  return '';
end $function$;

-- ---------------------------------------------------------------- λίστα έκτακτης ανάγκης
CREATE OR REPLACE FUNCTION public.efel_emergency_list()
 RETURNS TABLE(player_id bigint, zone text, pos text, ovr integer, name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with quota as (select key as z, value::int as n from jsonb_each_text(coalesce(cfg('emergency_list'), '{}'::jsonb))),
  cand as (
    select p.id, grp(p.pos) as z, p.pos, p.ovr, p.name,
           row_number() over (partition by grp(p.pos) order by p.ovr, coalesce(p.gp, p.price), p.id) as rn
      from players p
     where p.ovr >= coalesce(cfg_int('catalog_min_ovr'), 0) and coalesce(p.gp, 0) > 0
       and not exists (select 1 from roster r where r.player_id = p.id)
       and not exists (select 1 from transfer_sagas s where s.player_id = p.id and s.status in ('open', 'deciding')))
  select c.id, c.z, c.pos, c.ovr, c.name from cand c join quota q on q.z = c.z where c.rn <= q.n
   order by case c.z when 'GK' then 1 when 'DEF' then 2 when 'MID' then 3 else 4 end, c.ovr, c.id $function$;

-- Με κλειστή μεταγραφική, όποιος είναι κάτω από την 23άδα παίρνει παίκτη της λίστας στην κατώτατη τιμή.
CREATE OR REPLACE FUNCTION public.efel_emergency_sign(p_player bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); need int := coalesce(cfg_int('match_squad_min'), 0); minp int := cfg_int('min_price');
        n int; z text; short text[] := '{}'; names text[] := '{}'; zz text; zn int; have int; e text;
begin
  perform efel_lock_clubs(array[c]);
  if coalesce((select is_auto from clubs where id = c), true) then raise exception 'Μόνο για συλλόγους με manager.'; end if;
  if (cfg('phase') #>> '{}') <> 'season' then raise exception 'Η λίστα έκτακτης ανάγκης ισχύει μόνο μέσα στη σεζόν.'; end if;
  select count(*) into n from roster where club_id = c;
  if n >= need then
    raise exception 'Έχεις ήδη % παίκτες: η λίστα έκτακτης ανάγκης είναι μόνο για να φτάσεις τους %.', n, need;
  end if;
  if coalesce((cfg('window_open') #>> '{}')::boolean, false) or efel_late_until(c) is not null then
    raise exception 'Μπορείς να πάρεις παίκτη κανονικά από την Αγορά: η λίστα έκτακτης ανάγκης είναι για όταν η μεταγραφική είναι κλειστή.';
  end if;
  perform 1 from players where id = p_player for update;
  if not exists (select 1 from efel_emergency_list() x where x.player_id = p_player) then
    raise exception 'Ο παίκτης δεν είναι πια στη λίστα έκτακτης ανάγκης. Ανανέωσε τη σελίδα.';
  end if;
  select grp(pos) into z from players where id = p_player;
  for zz, zn in select key, value::int from jsonb_each_text(coalesce(cfg('min_zone'), '{}'::jsonb)) loop
    select count(*) into have from roster r join players p on p.id = r.player_id where r.club_id = c and grp(p.pos) = zz;
    if have < zn then
      short := short || zz;
      names := names || case zz when 'GK' then 'τερματοφύλακες' when 'DEF' then 'αμυντικούς' when 'MID' then 'μέσους' else 'επιθετικούς' end;
    end if;
  end loop;
  if cardinality(short) > 0 and not z = any(short) then
    raise exception 'Πρώτα συμπλήρωσε τη θέση που σου λείπει: %.', array_to_string(names, ', ');
  end if;
  e := efel_check_add(c, p_player, minp);
  if e <> '' then raise exception '% Αν δεν μπορείς να φτάσεις τους %, γράψε στον διαχειριστή της λίγκας.', e, need; end if;
  perform efel_acquire(c, p_player, minp, 'emergency');
  update clubs set budget = budget - minp where id = c;
  perform efel_news('buy', jsonb_build_object('club', c, 'player', p_player, 'price', minp, 'emergency', true));
  perform efel_log('emergency_sign', jsonb_build_object('player', p_player, 'price', minp));
end $function$;

-- ---------------------------------------------------------------- φιλικά ανά μισό σεζόν
CREATE OR REPLACE FUNCTION public.efel_friendly_pay(f friendlies)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare fee int := cfg_int('friendly_fee'); win int := cfg_int('friendly_win'); wk int := coalesce(cfg_int('friendly_half_max'), 0);
        pair int := coalesce(cfg_int('friendly_pair_half_max'), 0); since timestamptz := efel_half_since();
        ph int := 0; pa int := 0; npair int; nh int; na int; fh int; fa int; lh int; la int; wh int; wa int;
begin
  perform efel_lock_clubs(array[f.home, f.away]);
  lh := efel_user_level(efel_club_user(f.home)); la := efel_user_level(efel_club_user(f.away));
  wh := wk + (lh >= 4)::int; wa := wk + (la >= 4)::int;
  select count(*) into npair from friendlies where id <> f.id and status = 'final' and paid is not null and updated_at >= since
    and ((home = f.home and away = f.away) or (home = f.away and away = f.home)) and ((paid->>'h')::int > 0 or (paid->>'a')::int > 0);
  select count(*) into nh from friendlies where id <> f.id and status = 'final' and updated_at >= since
    and ((home = f.home and (paid->>'h')::int > 0) or (away = f.home and (paid->>'a')::int > 0));
  select count(*) into na from friendlies where id <> f.id and status = 'final' and updated_at >= since
    and ((home = f.away and (paid->>'h')::int > 0) or (away = f.away and (paid->>'a')::int > 0));
  if npair < pair then
    if nh < wh then ph := fee + case when f.hg > f.ag then win when f.hg = f.ag then win/2 else 0 end; end if;
    if na < wa then pa := fee + case when f.ag > f.hg then win when f.hg = f.ag then win/2 else 0 end; end if;
  end if;
  fh := coalesce(efel_fan_gate(f.home, f.id), 0);
  fa := coalesce(efel_fan_gate(f.away, f.id), 0);
  if lh >= 8 then fh := round(fh * 1.05); end if;
  if la >= 8 then fa := round(fa * 1.05); end if;
  if ph + fh > 0 then update clubs set budget = budget + ph + fh where id = f.home; end if;
  if pa + fa > 0 then update clubs set budget = budget + pa + fa where id = f.away; end if;
  return jsonb_build_object('h', ph, 'a', pa, 'fh', fh, 'fa', fa);
end $function$;

drop view if exists public.efel_friendly_relationships;
create view public.efel_friendly_relationships with (security_invoker = true) as
  select least(home, away) as club_a, greatest(home, away) as club_b,
         count(*)::int as played,
         count(*) filter (where updated_at >= efel_half_since()
           and (paid ->> case when home < away then 'h' else 'a' end)::int > 0)::int as paid_a_half,
         count(*) filter (where updated_at >= efel_half_since()
           and (paid ->> case when home < away then 'a' else 'h' end)::int > 0)::int as paid_b_half,
         count(*) filter (where updated_at >= efel_season_since()
           and (paid ->> case when home < away then 'h' else 'a' end)::int > 0)::int as paid_a_season,
         count(*) filter (where updated_at >= efel_season_since()
           and (paid ->> case when home < away then 'a' else 'h' end)::int > 0)::int as paid_b_season
    from friendlies
   where status = 'final'
   group by least(home, away), greatest(home, away);
revoke all on public.efel_friendly_relationships from public, anon;
grant select on public.efel_friendly_relationships to authenticated;

-- ---------------------------------------------------------------- για τη σελίδα
CREATE OR REPLACE FUNCTION public.efel_schedule()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare sn int := cfg_int('season_no'); hl int; n int; mp jsonb := efel_mid_plan(); d jsonb;
begin
  select id into hl from leagues where kind = 'human' order by id limit 1;
  select max(md) into n from matches where league_id = hl and season_no = sn;
  select coalesce(jsonb_object_agg(g, efel_md_date(g)), '{}'::jsonb) into d from generate_series(1, coalesce(n, 0)) g;
  return jsonb_build_object('season', sn, 'md_total', coalesce(n, 0), 'md_dates', d, 'mid', mp,
    'half', case when mp ->> 'state' in ('open', 'closed') then 2 else 1 end,
    'half_since', efel_half_since(), 'season_since', efel_season_since(), 'build', efel_build_phase(), 'today', efel_today());
end $function$;

-- ---------------------------------------------------------------- δικαιώματα
revoke execute on function public.efel_today(), public.efel_mid_plan(), public.efel_squad_short(integer),
  public.efel_match_half_block(integer), public.efel_build_phase() from public, anon, authenticated;
revoke execute on function public.efel_season_since(), public.efel_half_since(), public.efel_schedule(),
  public.efel_emergency_list(), public.efel_emergency_sign(bigint) from public, anon;
grant execute on function public.efel_season_since(), public.efel_half_since(), public.efel_schedule(),
  public.efel_emergency_list(), public.efel_emergency_sign(bigint) to authenticated;

-- ---------------------------------------------------------------- σεζόν σε εξέλιξη τη στιγμή της αλλαγής
-- Αν η μεσοπερίοδος της τρέχουσας σεζόν (με το νέο ημερολόγιο) έχει ήδη περάσει, καταγράφεται ως ολοκληρωμένη,
-- ώστε να μη μείνουν μπλοκαρισμένοι οι αγώνες του 2ου μισού.
do $$ declare mp jsonb := efel_mid_plan(); begin
  if (cfg('phase') #>> '{}') = 'season' and mp is not null and mp->>'state' = 'planned' and (mp->>'close_at')::timestamptz <= now() then
    update config set value = jsonb_build_object('season', cfg_int('season_no'), 'mid_open_at', mp->'open_at', 'mid_close_at', mp->'close_at')
     where key = 'pace';
  end if;
end $$;
