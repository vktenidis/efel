-- 08/12 (Billy): «Ολοκλήρωσα τις προσφορές μου», έντονο πάνω πάνω στην αρχική, με τον μηχανισμό
-- του «Ρυθμού λίγκας» (pace_votes). Όταν το πατήσουν όλοι οι managers, ο γύρος κλείνει αμέσως
-- και ανοίγει αυτόματα ο επόμενος.
--
-- Στάδιο «round»: φάση draft και ανοιχτός γύρος κρυφών προσφορών. Κλειδί ψήφου ανά γύρο
--   (<σεζόν>:round:<γύρος>), άρα τα πατήματα σβήνουν μόνα τους όταν αλλάζει ο γύρος.
-- Ποιοι: οι σύλλογοι της ανθρώπινης λίγκας με manager (όπως στα άλλα στάδια).
-- Τι κάνει το 8/8: efel_close_round_internal() και, αν ο γύρος δεν είναι ο τελευταίος
--   (build_rounds, 4), ανοίγει ο επόμενος για build_round_hours (24) ώρες.
-- Ο επόμενος γύρος ανοίγει αυτόματα και όταν ο γύρος κλείνει στην ώρα του (efel_tick).
-- Ειδοποιήσεις: σε όλους τους managers όταν ανοίγει και όταν κλείνει γύρος (και από τη Διαχείριση).
insert into config(key, value) values ('build_rounds', '4'), ('build_round_hours', '24') on conflict (key) do nothing;

create or replace function public.efel_pace_stage()
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare ph text := cfg('phase') #>> '{}'; wo boolean := coalesce((cfg('window_open') #>> '{}')::boolean, false);
        wa boolean := coalesce((cfg('window_auto') #>> '{}')::boolean, false); sn int := cfg_int('season_no');
        k int := coalesce(cfg_int('window_mid_after_md'), 0); n int; hl int; st text; emd int; mp jsonb; midok boolean;
        rd bid_rounds; nr int := greatest(coalesce(cfg_int('build_rounds'), 4), 1);
begin
  if not coalesce((cfg('pace_enabled') #>> '{}')::boolean, false) then return null; end if;
  select id into hl from leagues where kind = 'human' order by id limit 1;
  if ph = 'draft' then
    select * into rd from bid_rounds where status = 'open' and season_no = sn order by id desc limit 1;
    if found then
      return jsonb_build_object('stage', 'round', 'key', sn || ':round:' || rd.no, 'season', sn,
        'round', rd.no, 'closes_at', rd.closes_at, 'last', rd.no >= nr, 'rounds', nr,
        'round_hours', greatest(coalesce(cfg_int('build_round_hours'), 24), 1),
        'label', 'Ολοκλήρωσα τις προσφορές μου');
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
                     else 'Ολοκλήρωσα μεταγραφές: νέα σεζόν' end);
end $function$;

create or replace function public.efel_pace_ready(c integer, st jsonb)
 returns text language plpgsql stable security definer set search_path to 'public'
as $function$
declare n int;
begin
  if st is null then return 'Δεν υπάρχει στάδιο για ψήφο αυτή τη στιγμή.'; end if;
  if st->>'stage' = 'round' then
    return '';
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

-- Ανοίγει τον επόμενο γύρο, αν είμαστε σε draft, δεν υπάρχει ανοιχτός και ο προηγούμενος δεν ήταν ο τελευταίος.
create or replace function public.efel_round_next()
 returns integer language plpgsql security definer set search_path to 'public'
as $function$
declare sn int := cfg_int('season_no'); last int; nr int := greatest(coalesce(cfg_int('build_rounds'), 4), 1);
        hrs int := greatest(coalesce(cfg_int('build_round_hours'), 24), 1); closes timestamptz; rid int;
begin
  if (cfg('phase') #>> '{}') <> 'draft' then return null; end if;
  if exists (select 1 from bid_rounds where status = 'open') then return null; end if;
  select max(no) into last from bid_rounds where season_no = sn;
  if last is null or last >= nr then return null; end if;
  closes := date_trunc('hour', now() + make_interval(hours => hrs) + interval '59 minutes');
  insert into bid_rounds(season_no, no, closes_at) values (sn, last + 1, closes) returning id into rid;
  perform efel_news('round_open', jsonb_build_object('round', last + 1, 'closes_at', closes, 'auto', true));
  perform efel_log('round_auto_open', jsonb_build_object('round', last + 1, 'closes_at', closes));
  return rid;
end $function$;
revoke all on function public.efel_round_next() from public, anon, authenticated;

create or replace function public.efel_pace_advance(st jsonb)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare s text := st->>'stage'; k int := cfg_int('window_mid_after_md'); sn int := cfg_int('season_no');
        n int := 0; lg int; c record; txt text; p jsonb := coalesce(cfg('pace'), '{}'::jsonb);
begin
  if s = 'round' then
    if not exists (select 1 from bid_rounds where status = 'open' and season_no = sn and no = (st->>'round')::int) then return; end if;
    perform set_config('efel.round_all_done', '1', true);
    n := efel_close_round_internal();
    perform efel_round_next();
    perform efel_log('pace_advance', jsonb_build_object('stage', s, 'key', st->>'key', 'won', n));
    delete from pace_votes;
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
  delete from pace_votes;
end $function$;

-- Ειδοποιήσεις γύρων (άνοιγμα και κλείσιμο, από οπουδήποτε κι αν γίνουν).
create or replace function public.efel_trg_news_notify()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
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
  elsif new.type = 'season_end' and exists (select 1 from leagues where id = (p->>'league')::int and kind = 'human') then
    perform efel_notify_all('league', format('Τέλος σεζόν %s', p->>'season'),
      format('Πρωταθλήτρια η %s. Τα έπαθλα μπήκαν στα ταμεία.', (select name from clubs where id = (p->>'champion')::int)), '#paper');
  elsif new.type = 'note' and (coalesce((p->>'broadcast')::boolean, false) or txt like 'Όλοι οι managers%') then
    perform efel_notify_all('league', 'EFEL', txt, '#paper');
  end if;
  return new;
exception when others then raise warning 'notify news: %', sqlerrm; return new;
end $function$;

-- Ο επόμενος γύρος ανοίγει αυτόματα και όταν ο γύρος κλείνει στην ώρα του.
create or replace function public.efel_tick()
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare m record; hs numeric; as_ numeric; n_sim int := 0; n_exp int; n_lock int; n_round int := 0; n_mkt int; n_win int; n_ff int; pace jsonb; n_em int := 0;
begin
  n_win := efel_window_sync();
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
  n_mkt := efel_auto_market();
  begin
    pace := efel_pace_check();
  exception when others then raise warning 'pace: %', sqlerrm;
  end;
  return jsonb_build_object('simulated', n_sim, 'expired', n_exp, 'locked', n_lock, 'round_won', n_round,
                            'market', n_mkt, 'window', n_win, 'forfeits', n_ff, 'emergency', n_em, 'pace', pace->>'stage');
end $function$;
