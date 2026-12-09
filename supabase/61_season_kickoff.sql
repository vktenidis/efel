-- EFEL · 61 · Αυτόματη έναρξη της σεζόν μετά το χτίσιμο (9/12/2026, απόφαση Billy 10:27)
-- Όταν κλείσει ο τελευταίος γύρος κρυφών προσφορών (build_rounds, 4ος), με όποιον τρόπο (ώρα, 8/8 ή Διαχείριση):
--   1) πρεμιέρα σήμερα: season_start = σήμερα, άρα όλες οι ημερομηνίες των αγωνιστικών βγαίνουν από σήμερα,
--   2) Φάση = Πρωτάθλημα. Οι αυτόματοι σύλλογοι γεμίζουν τα ρόστερ τους στο efel_tick (efel_auto_fill_pending): το γέμισμα
--      16 συλλόγων θέλει ~12'' και δεν χωρά στο όριο των 8'' που έχει το πάτημα ενός manager,
--   3) η μεταγραφική ανοίγει για pre_window_hours (24) ώρες, μαζί με την 1η αγωνιστική (config.pace: pre_open_at/pre_close_at),
--   4) η σύνοψη του χτισίματος παγώνει στο config.kickoff (τη δείχνει η σελίδα ως παρουσίαση) και φεύγει ειδοποίηση σε όλους.
-- Διακόπτης: config.auto_kickoff (true). Το efel_tick το ξαναδοκιμάζει κάθε 15', άρα πιάνει και κλείσιμο από τη Διαχείριση.
-- Η «έκπληξη» (μία πρόταση αυτόματου συλλόγου σε κάθε manager) δεν κοιτά πια τις 5 μέρες: εξαιρεί μόνο όσους
-- αποκτήθηκαν στον τελευταίο γύρο. Με πρεμιέρα αμέσως μετά το χτίσιμο κανένας παίκτης δεν θα είχε 5 μέρες στον σύλλογο.
-- Κανόνας: καμία DELETE/UPDATE χωρίς WHERE (safeupdate).
insert into config(key, value) values ('auto_kickoff', 'true'), ('pre_window_hours', '24') on conflict (key) do nothing;

create or replace function public.efel_build_recap()
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare sn int := cfg_int('season_no'); hl int; cl jsonb; tot jsonb; top jsonb; battle jsonb; disc jsonb;
begin
  select id into hl from leagues where kind = 'human' order by id limit 1;
  select coalesce(jsonb_agg(x order by (x->>'spent')::bigint desc, (x->>'club')::int), '[]'::jsonb) into cl from (
    select jsonb_build_object('club', c.id, 'n', count(r.player_id), 'spent', coalesce(sum(r.paid), 0), 'budget', c.budget,
        'disc', count(r.player_id) filter (where r.via = 'academy'),
        'avg', (select round(avg(t.o), 1) from (select p.ovr o from roster r2 join players p on p.id = r2.player_id
                                               where r2.club_id = c.id order by p.ovr desc limit 11) t),
        'star', (select r2.player_id from roster r2 join players p on p.id = r2.player_id
                  where r2.club_id = c.id order by p.ovr desc, r2.paid desc, r2.player_id limit 1),
        'top', (select jsonb_build_array(r2.player_id, r2.paid) from roster r2
                 where r2.club_id = c.id order by r2.paid desc, r2.player_id limit 1)) x
      from clubs c left join roster r on r.club_id = c.id
     where c.league_id = hl and not c.is_auto group by c.id) q;
  select jsonb_build_object(
      'transfers', (select count(*) from roster r join clubs c on c.id = r.club_id where c.league_id = hl and not c.is_auto),
      'spent', (select coalesce(sum(r.paid), 0) from roster r join clubs c on c.id = r.club_id where c.league_id = hl and not c.is_auto),
      'disc', (select count(*) from roster r join clubs c on c.id = r.club_id where c.league_id = hl and not c.is_auto and r.via = 'academy'),
      'rounds', (select count(*) from bid_rounds where season_no = sn and status = 'closed'),
      'bids', (select count(*) from bids b join bid_rounds br on br.id = b.round_id where br.season_no = sn)) into tot;
  select coalesce(jsonb_agg(jsonb_build_array(t.player_id, t.club_id, t.paid) order by t.paid desc, t.player_id), '[]'::jsonb) into top from (
    select r.player_id, r.club_id, r.paid from roster r join clubs c on c.id = r.club_id
     where c.league_id = hl and not c.is_auto order by r.paid desc, r.player_id limit 3) t;
  select jsonb_build_object('player', q.player_id, 'round', q.no, 'n', q.n, 'amount', q.mx,
           'club', (select b.club_id from bids b where b.round_id = q.round_id and b.player_id = q.player_id and b.result = 'won' limit 1),
           'second', (select max(b.amount) from bids b where b.round_id = q.round_id and b.player_id = q.player_id and b.result is distinct from 'won'))
    into battle
    from (select b.round_id, br.no, b.player_id, count(*) n, max(b.amount) mx
            from bids b join bid_rounds br on br.id = b.round_id
           where br.season_no = sn and b.result in ('won', 'lost', 'rejected')
           group by 1, 2, 3 having count(*) > 1 order by count(*) desc, max(b.amount) desc limit 1) q;
  select jsonb_build_array(r.player_id, r.club_id, r.paid) into disc
    from roster r join clubs c on c.id = r.club_id join players p on p.id = r.player_id
   where c.league_id = hl and not c.is_auto and r.via = 'academy' order by p.ovr desc, r.paid desc, r.player_id limit 1;
  return jsonb_build_object('season', sn, 'clubs', cl, 'totals', tot, 'top', top, 'battle', battle, 'discovery', disc);
end $function$;
revoke all on function public.efel_build_recap() from public, anon, authenticated;

-- Το όριο των 25 παικτών του χτισίματος ισχύει και όσο είναι ανοιχτή η 24ωρη μεταγραφική της έναρξης
-- (οι θέσεις 26–30 ανοίγουν στη μεσοπερίοδο, όπως ανακοινώθηκε).
create or replace function public.efel_build_phase()
 returns boolean language sql stable security definer set search_path to 'public'
as $function$
  select (cfg('phase') #>> '{}') = 'draft'
      or ((cfg('phase') #>> '{}') = 'season' and efel_today() < efel_md_date(1))
      or ((cfg('phase') #>> '{}') = 'season'
          and coalesce((cfg('pace') ->> 'season')::int = cfg_int('season_no'), false)
          and coalesce((cfg('pace') ->> 'pre_close_at')::timestamptz > now(), false)) $function$;
revoke all on function public.efel_build_phase() from public, anon, authenticated;

-- Αυτόματοι σύλλογοι με άδειο ρόστερ μέσα στη σεζόν: γεμίζουν από το efel_tick (cron, χωρίς το όριο χρόνου της σελίδας).
create or replace function public.efel_auto_fill_pending()
 returns integer language plpgsql security definer set search_path to 'public'
as $function$
declare c record; n int := 0;
begin
  if (cfg('phase') #>> '{}') <> 'season' then return 0; end if;
  for c in select id from clubs where is_auto and not exists (select 1 from roster r where r.club_id = clubs.id) order by random() loop
    perform efel_auto_fill(c.id); n := n + 1;
  end loop;
  if n > 0 then
    perform efel_news('note', jsonb_build_object('text', format('Οι αυτόματοι σύλλογοι συμπλήρωσαν τα ρόστερ τους (%s σύλλογοι).', n)));
    perform efel_log('auto_fill_pending', jsonb_build_object('clubs', n));
  end if;
  return n;
end $function$;
revoke all on function public.efel_auto_fill_pending() from public, anon, authenticated;

create or replace function public.efel_season_kickoff()
 returns boolean language plpgsql security definer set search_path to 'public'
as $function$
declare sn int := cfg_int('season_no'); nr int := greatest(coalesce(cfg_int('build_rounds'), 4), 1);
        hrs int := greatest(coalesce(cfg_int('pre_window_hours'), 24), 1); lg int;
        recap jsonb; till timestamptz;
begin
  if (cfg('phase') #>> '{}') <> 'draft' or not coalesce((cfg('auto_kickoff') #>> '{}')::boolean, false) then return false; end if;
  if exists (select 1 from bid_rounds where status = 'open') then return false; end if;
  if not exists (select 1 from bid_rounds where season_no = sn and status = 'closed' and no >= nr) then return false; end if;
  -- ίδιο κλείδωμα με τον Ρυθμό λίγκας: το 8ο πάτημα και το efel_tick δεν τρέχουν την έναρξη μαζί
  perform pg_advisory_xact_lock(hashtext('efel_pace'));
  if (cfg('phase') #>> '{}') <> 'draft' then return false; end if;

  recap := efel_build_recap();
  till := date_trunc('minute', now()) + make_interval(hours => hrs);
  update config set value = to_jsonb(efel_today()::text) where key = 'season_start';
  for lg in select l.id from leagues l where not exists (select 1 from matches m where m.league_id = l.id and m.season_no = sn) loop
    perform efel_generate_fixtures(lg);
  end loop;
  update config set value = '"season"' where key = 'phase';
  insert into config(key, value) values ('pace', jsonb_build_object('season', sn, 'pre_open_at', now(), 'pre_close_at', till))
    on conflict (key) do update set value = excluded.value;
  update config set value = 'true' where key = 'window_open';
  insert into config(key, value) values ('kickoff', recap || jsonb_build_object('at', now(), 'window_until', till, 'md1', efel_today()))
    on conflict (key) do update set value = excluded.value;
  perform efel_news('kickoff', jsonb_build_object('season', sn, 'window_until', till,
    'transfers', recap->'totals'->'transfers', 'spent', recap->'totals'->'spent'));
  delete from pace_votes where true;
  perform efel_log('season_kickoff', jsonb_build_object('season', sn, 'window_until', till));
  return true;
end $function$;
revoke all on function public.efel_season_kickoff() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.efel_window_dates()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d1 date := efel_md_date(1); wd int := coalesce(cfg_int('window_days'), 1); mp jsonb := efel_mid_plan(); r jsonb;
        p jsonb := coalesce(cfg('pace'), '{}'::jsonb);
begin
  -- 24ωρη μεταγραφική μετά το χτίσιμο: ανοίγει με ώρα (όχι με ημερολογιακή μέρα), μαζί με την 1η αγωνιστική
  if coalesce((p->>'season')::int = cfg_int('season_no'), false) and p ? 'pre_open_at' and p ? 'pre_close_at' then
    r := jsonb_build_array(jsonb_build_object('label', 'Προετοιμασίας', 'ts', true,
           'from', ((p->>'pre_open_at')::timestamptz at time zone 'Europe/Athens')::date,
           'to', ((p->>'pre_close_at')::timestamptz at time zone 'Europe/Athens')::date,
           'from_ts', (p->>'pre_open_at')::timestamptz, 'to_ts', (p->>'pre_close_at')::timestamptz));
  else
    r := jsonb_build_array(jsonb_build_object('label', 'Προετοιμασίας', 'from', d1 - wd, 'to', d1 - 1,
         'from_ts', (d1 - wd)::timestamp at time zone 'Europe/Athens', 'to_ts', d1::timestamp at time zone 'Europe/Athens'));
  end if;
  if mp is not null then
    r := r || jsonb_build_array(jsonb_build_object('label', 'Μεσοπερίοδος', 'from', mp->'open_day', 'to', mp->'close_day',
           'from_ts', mp->'open_at', 'to_ts', mp->'close_at', 'state', mp->'state'));
  end if;
  return r;
end $function$;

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
    elsif coalesce((w->>'ts')::boolean, false) then
      if now() >= (w->>'from_ts')::timestamptz and now() < (w->>'to_ts')::timestamptz then want := true; end if;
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

CREATE OR REPLACE FUNCTION public.efel_trg_news_notify()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare p jsonb := new.payload; txt text := new.payload->>'text'; tz text := coalesce(cfg('mid_window') ->> 'tz', 'Europe/Athens');
        alldone boolean := coalesce(current_setting('efel.round_all_done', true), '') = '1'; won int;
begin
  if new.type = 'window' then
    perform efel_notify_all('league', case when (p->>'open')::boolean then 'Άνοιξε η μεταγραφική' else 'Έκλεισε η μεταγραφική' end,
      case when (p->>'open')::boolean then 'Ελεύθεροι στη βασική τιμή και προτάσεις μεταξύ managers.' else 'Οι προτάσεις που κλείνουν τώρα γίνονται προσυμφωνίες.' end, '#market');
  elsif new.type = 'round_open' then
    perform efel_notify_all('league', format('Άνοιξε ο %sος γύρος προσφορών', p->>'round'),
      case when alldone then format('Όλοι ολοκλήρωσαν τον %sο γύρο, οπότε έκλεισε νωρίτερα (αποτελέσματα στην εφημερίδα). ', (p->>'round')::int - 1) else '' end
      || coalesce(format('Κλείνει %s, ', to_char((p->>'closes_at')::timestamptz at time zone tz, 'DD/MM HH24:MI')), '')
      || 'εκτός αν πατήσετε όλοι «Ολοκλήρωσα τις προσφορές μου» νωρίτερα.', '#market', 'round_open:' || cfg_int('season_no') || ':' || (p->>'round'));
  elsif new.type = 'round' and not (alldone and (p->>'round')::int < greatest(coalesce(cfg_int('build_rounds'), 4), 1)) then
    -- όταν έκλεισε επειδή πάτησαν όλοι και ανοίγει αμέσως ο επόμενος, φεύγει μία ειδοποίηση (του ανοίγματος)
    won := jsonb_array_length(coalesce(p->'items', '[]'::jsonb));
    perform efel_notify_all('league', format('Έκλεισε ο %sος γύρος προσφορών', p->>'round'),
      case when alldone then 'Όλοι πάτησαν «Ολοκλήρωσα τις προσφορές μου». ' else '' end
      || format('%s %s. Δες τα αποτελέσματα στην εφημερίδα.', won, case when won = 1 then 'μεταγραφή' else 'μεταγραφές' end), '#paper', 'round_closed:' || cfg_int('season_no') || ':' || (p->>'round'));
  elsif new.type = 'kickoff' then
    perform efel_notify_all('league', format('Η σεζόν %s ξεκίνησε!', p->>'season'),
      format('Το χτίσιμο των ομάδων ολοκληρώθηκε. Η 1η αγωνιστική παίζεται από σήμερα και η μεταγραφική είναι ανοιχτή ως %s. Δες τη σύνοψη του χτισίματος στην αρχική.',
             to_char((p->>'window_until')::timestamptz at time zone tz, 'DD/MM HH24:MI')), '#home', 'kickoff:' || (p->>'season'));
  elsif new.type = 'season_end' and exists (select 1 from leagues where id = (p->>'league')::int and kind = 'human') then
    perform efel_notify_all('league', format('Τέλος σεζόν %s', p->>'season'),
      format('Πρωταθλήτρια η %s. Τα έπαθλα μπήκαν στα ταμεία.', (select name from clubs where id = (p->>'champion')::int)), '#paper');
  elsif new.type = 'note' and (coalesce((p->>'broadcast')::boolean, false) or txt like 'Όλοι οι managers%') then
    perform efel_notify_all('league', 'EFEL', txt, '#paper');
  end if;
  return new;
exception when others then raise warning 'notify news: %', sqlerrm; return new;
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
  if s = 'round' then
    if not exists (select 1 from bid_rounds where status = 'open' and season_no = sn and no = (st->>'round')::int) then return; end if;
    perform set_config('efel.round_all_done', '1', true);
    n := efel_close_round_internal();
    perform efel_round_next();
    begin
      perform efel_season_kickoff();
    exception when others then raise warning 'kickoff: %', sqlerrm;
    end;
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

CREATE OR REPLACE FUNCTION public.efel_tick()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m record; hs numeric; as_ numeric; n_sim int := 0; n_exp int; n_lock int; n_round int := 0; n_mkt int; n_win int; n_ff int; pace jsonb; n_em int := 0;
begin
  n_win := efel_window_sync();
  -- αυτόματοι σύλλογοι που έμειναν άδειοι από έναρξη με το 8ο πάτημα: γεμίζουν πριν προσομοιωθούν αγώνες
  begin
    perform efel_auto_fill_pending();
  exception when others then raise warning 'auto_fill_pending: %', sqlerrm;
  end;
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
  begin
    n_em := efel_emergency_auto();
  exception when others then raise warning 'emergency: %', sqlerrm;
  end;
  update offers set status = 'expired', decided_at = now() where status = 'open' and expires_at < now();
  get diagnostics n_exp = row_count;
  update roster set activation = 'locked'
   where activation in ('pending','unable') and activation_deadline < now();
  get diagnostics n_lock = row_count;
  if exists (select 1 from bid_rounds where status='open' and closes_at < now()) then
    n_round := efel_close_round_internal();
    begin
      perform efel_round_next();
    exception when others then raise warning 'round_next: %', sqlerrm;
    end;
  end if;
  -- μετά τον τελευταίο γύρο του χτισίματος η σεζόν ξεκινά μόνη της
  begin
    perform efel_season_kickoff();
    perform efel_auto_fill_pending();
  exception when others then raise warning 'kickoff: %', sqlerrm;
  end;
  n_mkt := efel_auto_market();
  begin
    pace := efel_pace_check();
  exception when others then raise warning 'pace: %', sqlerrm;
  end;
  return jsonb_build_object('simulated', n_sim, 'expired', n_exp, 'locked', n_lock, 'round_won', n_round,
                            'market', n_mkt, 'window', n_win, 'forfeits', n_ff, 'emergency', n_em, 'pace', pace->>'stage');
end $function$;

CREATE OR REPLACE FUNCTION public.efel_pre_window_npc_offers()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare w jsonb; c record; r record; a record; g int; sw bigint; fp int; k int := 0; reason text; need text;
        cool int := coalesce(cfg_int('npc_cooldown_days'), 5); sn int := cfg_int('season_no');
        p jsonb := coalesce(cfg('pace'), '{}'::jsonb); done jsonb; exp timestamptz; ok boolean;
begin
  if (cfg('phase') #>> '{}') <> 'season' or not coalesce((cfg('window_open') #>> '{}')::boolean, false) then return 0; end if;
  select x into w from jsonb_array_elements(efel_window_dates()) x where x->>'label' = 'Προετοιμασίας' limit 1;
  if w is null or now() < (w->>'from_ts')::timestamptz or now() >= (w->>'to_ts')::timestamptz then return 0; end if;
  if coalesce((p->>'season')::int <> sn, true) then p := jsonb_build_object('season', sn); end if;
  done := coalesce(p->'pre_npc', '[]'::jsonb);
  exp := least(now() + make_interval(hours => coalesce(cfg_int('offer_hours'), 72)::int), (w->>'to_ts')::timestamptz);
  for c in select cl.id from clubs cl where not cl.is_auto and efel_human_club(cl.id)
             and not done @> to_jsonb(cl.id) order by random() loop
    r := null; sw := null; ok := false;
    select rr.player_id, rr.club_id, p2.price, p2.ovr, p2.pos, grp(p2.pos) zone, coalesce(fm.pct, 0) fpct into r
      from roster rr join players p2 on p2.id = rr.player_id
      left join efel_form_all() fm on fm.player_id = rr.player_id and fm.club_id = rr.club_id
     where rr.club_id = c.id and rr.activation = 'active'
       and rr.acquired_at < coalesce((select max(br.closed_at) from bid_rounds br where br.season_no = sn and br.status = 'closed'), now())
       and not exists (select 1 from offers x where x.player_id = rr.player_id and x.status in ('open','agreed'))
       and efel_min_check(rr.club_id, array[rr.player_id]) = ''
     order by power(random(), 1.0 / (1 + coalesce(fm.pct, 0) / 5.0)) desc limit 1;
    continue when r.player_id is null;
    need := r.zone; fp := coalesce(r.fpct, 0);
    g := (ceil(r.price * (1 + fp / 100.0) * (1.0 + random()*0.1) / 1000) * 1000)::int;
    -- αυτόματος σύλλογος που αναβαθμίζεται με τον παίκτη (ο πιο αδύναμος του στη θέση έχει χαμηλότερο OVR), αλλιώς όποιος χωράει
    for a in select au.id, au.name,
                    (select min(p3.ovr) from roster r3 join players p3 on p3.id = r3.player_id where r3.club_id = au.id and grp(p3.pos) = need) weakest
               from clubs au where au.is_auto
              order by ((select coalesce(min(p3.ovr), 0) from roster r3 join players p3 on p3.id = r3.player_id where r3.club_id = au.id and grp(p3.pos) = need) < r.ovr) desc, random() loop
      sw := null;
      if efel_check_add(a.id, r.player_id, g) = '' then ok := true; exit; end if;
      select r2.player_id into sw from roster r2 join players p4 on p4.id = r2.player_id
       where r2.club_id = a.id and grp(p4.pos) = need order by p4.ovr asc limit 1;
      continue when sw is null;
      if efel_check_add(a.id, r.player_id, greatest(0, g - (select price from players where id = sw)), sw) = ''
         and efel_min_check(c.id, array[r.player_id], array[sw]) = '' then ok := true; exit; end if;
      sw := null;
    end loop;
    continue when not ok;
    if sw is not null then g := greatest(0, g - (select price from players where id = sw)); end if;
    reason := format('Μεταγραφική προετοιμασίας: η %s θέλει να ενισχύσει τους %s της και σου κάνει πρόταση για τον παίκτη σου (OVR %s).', a.name,
              case need when 'GK' then 'τερματοφύλακες' when 'DEF' then 'αμυντικούς' when 'MID' then 'μέσους' else 'επιθετικούς' end, r.ovr);
    if fp > 0 then reason := reason || format(' Είναι σε φόρμα: η πρόταση είναι ανεβασμένη κατά %s%%.', fp); end if;
    insert into offers(from_club, to_club, player_id, gp, swap_player, expires_at, note, turn, history)
    values (a.id, c.id, r.player_id, g, sw, exp, reason, c.id,
            jsonb_build_array(jsonb_build_object('by', a.id, 'gp', g, 'swap', sw, 'ts', now(), 'form', fp, 'pre_window', true)));
    done := done || to_jsonb(c.id);
    k := k + 1;
  end loop;
  if k > 0 then
    update config set value = p || jsonb_build_object('pre_npc', done) where key = 'pace';
    perform efel_log('pre_window_npc', jsonb_build_object('offers', k, 'clubs', done));
  end if;
  return k;
end $function$;

revoke all on function public.efel_pre_window_npc_offers() from public, anon, authenticated;
