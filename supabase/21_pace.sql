-- efel-prod96: ρυθμός λίγκας με ομοφωνία (απόφαση Billy 30/11).
-- Οι ημερομηνίες του ημερολογίου είναι το όριο, όχι η αφετηρία. Όταν ΟΛΟΙ οι managers πατήσουν:
--   play1 «Προχώρα στη μεταγραφική»  (όλοι οι αγώνες ως την αγωνιστική window_mid_after_md) → ανοίγει η μεταγραφική μεσοπεριόδου σήμερα
--   mid   «Ολοκλήρωσα μεταγραφές»    (καμία ανοιχτή πρόταση)                                   → κλείνει, η επόμενη αγωνιστική είναι σήμερα
--   play2 «Προχώρα στη μεταγραφική»  (όλοι οι αγώνες της σεζόν)                                → κλείσιμο σεζόν + μεταγραφική εκτός σεζόν
--   off   «Ολοκλήρωσα μεταγραφές»    (καμία ανοιχτή πρόταση)                                   → νέα σεζόν με πρεμιέρα σήμερα
--   pre   «Ολοκλήρωσα μεταγραφές»    (μεταγραφική προετοιμασίας)                               → πρεμιέρα σήμερα
-- Ανοιχτή ή προσυμφωνημένη πρόταση = δεν ολοκλήρωσες. Αγώνες αυτόματων λιγκών και αγώνες απέναντι σε σύλλογο
-- χωρίς manager προσομοιώνονται τη στιγμή της αλλαγής. Χωρίς ομοφωνία ισχύει απλώς το ημερολόγιο.
-- Επίσης: κάρτα χωρίς ενεργοποίηση δεν παίζει (ούτε στον πάγκο) — ελέγχεται στη δήλωση/επιβεβαίωση σκορ.

insert into config(key, value) values ('pace_enabled', 'true'), ('pace', '{}') on conflict (key) do nothing;

create table if not exists public.pace_votes (
  stage_key text not null,
  club_id int not null references public.clubs(id) on delete cascade,
  user_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (stage_key, club_id)
);
alter table public.pace_votes enable row level security;
drop policy if exists pace_votes_read on public.pace_votes;
create policy pace_votes_read on public.pace_votes for select to authenticated using (true);
revoke insert, update, delete on public.pace_votes from anon, authenticated;

-- Ημερομηνία αγωνιστικής: μετά τη μεταγραφική μεσοπεριόδου που έκλεισε με ομοφωνία, οι αγωνιστικές μετατοπίζονται.
CREATE OR REPLACE FUNCTION public.efel_md_date(md integer)
 RETURNS date
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select ((cfg('season_start') #>> '{}')::date + ((md-1) * cfg_int('md_every_days'))::int
          + case when md > coalesce(cfg_int('window_mid_after_md'), 0)
                  and (cfg('pace') ->> 'season')::int = cfg_int('season_no')
                 then coalesce((cfg('pace') ->> 'shift2')::int, 0) else 0 end) $function$;

CREATE OR REPLACE FUNCTION public.efel_window_dates()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_array(
    jsonb_build_object('label','Προετοιμασίας','from', efel_md_date(1) - cfg_int('window_days')::int, 'to', efel_md_date(1) - 1),
    jsonb_build_object('label','Μεσοπερίοδος','from', efel_md_date(cfg_int('window_mid_after_md')::int) + 1,
                       'to', least(efel_md_date(cfg_int('window_mid_after_md')::int) + cfg_int('window_days')::int,
                                   case when (cfg('pace') ->> 'season')::int = cfg_int('season_no')
                                        then (cfg('pace') ->> 'mid_close')::date - 1 end)))
$function$;

-- Σε ποιο στάδιο είμαστε και τι ψηφίζεται.
CREATE OR REPLACE FUNCTION public.efel_pace_stage()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ph text := cfg('phase') #>> '{}'; wo boolean := coalesce((cfg('window_open') #>> '{}')::boolean, false);
        wa boolean := coalesce((cfg('window_auto') #>> '{}')::boolean, false); sn int := cfg_int('season_no');
        k int := cfg_int('window_mid_after_md'); n int; hl int; mid_from date; mid_to date; st text; emd int;
begin
  if not coalesce((cfg('pace_enabled') #>> '{}')::boolean, false) then return null; end if;
  select id into hl from leagues where kind = 'human' order by id limit 1;
  if ph = 'offseason' then
    if wo then st := 'off'; end if;
  elsif ph = 'season' then
    select max(md) into n from matches where league_id = hl and season_no = sn;
    if n is null then return null; end if;
    if not (wa and k between 1 and n - 1) then k := null; end if;
    if k is not null then
      mid_from := efel_md_date(k) + 1;
      select (w->>'to')::date into mid_to from jsonb_array_elements(efel_window_dates()) w where w->>'label' = 'Μεσοπερίοδος';
    end if;
    if wo then
      if current_date < efel_md_date(1) then st := 'pre';
      elsif k is not null and current_date between mid_from and mid_to then st := 'mid';
      end if;
    elsif k is not null and current_date < mid_from then st := 'play1'; emd := k;
    else st := 'play2'; emd := n;
    end if;
  end if;
  if st is null then return null; end if;
  return jsonb_build_object('stage', st, 'key', sn || ':' || st, 'season', sn, 'end_md', emd,
    'label', case st when 'play1' then 'Προχώρα στη μεταγραφική μεσοπεριόδου'
                     when 'play2' then 'Προχώρα στη μεταγραφική (τέλος σεζόν)'
                     when 'pre' then 'Ολοκλήρωσα μεταγραφές: πρεμιέρα σήμερα'
                     when 'mid' then 'Ολοκλήρωσα μεταγραφές: συνέχεια πρωταθλήματος'
                     else 'Ολοκλήρωσα μεταγραφές: νέα σεζόν' end);
end $function$;

-- Είναι ο σύλλογος έτοιμος για το στάδιο; '' = ναι, αλλιώς ο λόγος.
CREATE OR REPLACE FUNCTION public.efel_pace_ready(c integer, st jsonb)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n int;
begin
  if st is null then return 'Δεν υπάρχει στάδιο για ψήφο αυτή τη στιγμή.'; end if;
  if st->>'stage' in ('play1','play2') then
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

-- Αγώνες που μένουν ως την αγωνιστική p_max: αυτόματες λίγκες και αγώνες με σύλλογο χωρίς manager.
CREATE OR REPLACE FUNCTION public.efel_pace_resolve(p_max integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m record; hs numeric; as_ numeric; k int := 0; sn int := cfg_int('season_no');
begin
  for m in select mt.*, l.kind from matches mt join leagues l on l.id = mt.league_id
            where mt.season_no = sn and mt.status <> 'final' and mt.md <= p_max order by mt.md, mt.id loop
    if m.kind = 'human' and efel_human_club(m.home) and efel_human_club(m.away) then continue; end if;
    if m.kind = 'human' and m.status = 'reported' and efel_human_club(m.reported_by) then
      perform efel_finalize(m.id, m.hg, m.ag);
    else
      hs := efel_strength(m.home); as_ := efel_strength(m.away);
      perform efel_finalize(m.id, efel_poisson(greatest(0.3, 1.45 + (hs-as_)/8)), efel_poisson(greatest(0.3, 1.15 - (hs-as_)/8)), true);
    end if;
    if m.kind = 'human' then update matches set decided = 'sim' where id = m.id; end if;
    k := k + 1;
  end loop;
  return k;
end $function$;

-- Κλείσιμο σεζόν χωρίς έλεγχο διαχειριστή (το καλούν το efel_end_season και ο ρυθμός λίγκας).
CREATE OR REPLACE FUNCTION public.efel_end_season_core()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare lg record; s record; i int; pz jsonb := cfg('prizes'); sn int := cfg_int('season_no'); amt int;
begin
  if exists (select 1 from season_archive where season_no = sn) then raise exception 'Η σεζόν έχει ήδη κλείσει.'; end if;
  for lg in select * from leagues loop
    i := 0;
    for s in select * from efel_standings(lg.id, sn) loop
      i := i + 1; amt := coalesce((pz ->> (i-1))::int, 0);
      insert into season_archive(season_no, club_id, league_id, position, points, w, d, l, gf, ga, prize, manager_id)
      values (sn, s.club_id, lg.id, i, s.pts, s.w, s.d, s.l, s.gf, s.ga, amt,
              (select user_id from club_managers where club_id = s.club_id and ended_at is null));
      update clubs set budget = budget + amt, earned = earned + amt where id = s.club_id;
    end loop;
    perform efel_news('season_end', jsonb_build_object('season', sn, 'league', lg.id,
      'champion', (select club_id from season_archive where season_no=sn and league_id=lg.id and position=1)), lg.id);
  end loop;
  perform efel_expire_contracts(sn);
  update config set value = to_jsonb(sn + 1) where key = 'season_no';
  update config set value = '"offseason"' where key = 'phase';
  perform efel_log('end_season', jsonb_build_object('season', sn));
end $function$;

CREATE OR REPLACE FUNCTION public.efel_end_season()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  perform efel_end_season_core();
end $function$;

-- Η αλλαγή σταδίου, όταν ψήφισαν όλοι.
CREATE OR REPLACE FUNCTION public.efel_pace_advance(st jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s text := st->>'stage'; k int := cfg_int('window_mid_after_md'); ev int := cfg_int('md_every_days');
        sn int; n int := 0; lg int; c record; txt text;
begin
  if s = 'play1' then
    n := efel_pace_resolve(k);
    -- η μεταγραφική μεσοπεριόδου ξεκινά σήμερα: efel_md_date(k) + 1 = σήμερα
    update config set value = to_jsonb((current_date - 1 - (k-1)*ev)::text) where key = 'season_start';
    update config set value = 'true' where key = 'window_open';
    perform efel_news('window', jsonb_build_object('open', true));
    txt := format('Όλοι οι managers ολοκλήρωσαν τις %s πρώτες αγωνιστικές: η μεταγραφική μεσοπεριόδου άνοιξε σήμερα.', k);
  elsif s = 'mid' then
    sn := cfg_int('season_no');
    update config set value = jsonb_build_object('season', sn, 'mid_close', current_date,
        'shift2', current_date - ((cfg('season_start') #>> '{}')::date + k*ev)) where key = 'pace';
    update config set value = 'false' where key = 'window_open';
    perform efel_news('window', jsonb_build_object('open', false));
    txt := format('Όλοι οι managers ολοκλήρωσαν τις μεταγραφές: η %sη αγωνιστική παίζεται από σήμερα.', k + 1);
  elsif s = 'pre' then
    update config set value = to_jsonb(current_date::text) where key = 'season_start';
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
    update config set value = to_jsonb(current_date::text) where key = 'season_start';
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

-- Κατάσταση ψηφοφορίας. Αν ψήφισαν όλοι και είναι όλοι έτοιμοι, γίνεται η αλλαγή.
CREATE OR REPLACE FUNCTION public.efel_pace_check()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
              from clubs c where c.league_id = hl and efel_human_club(c.id)) x;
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

CREATE OR REPLACE FUNCTION public.efel_pace_status()
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select efel_pace_check() $function$;

CREATE OR REPLACE FUNCTION public.efel_pace_vote(p_on boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); st jsonb; why text;
begin
  perform pg_advisory_xact_lock(hashtext('efel_pace'));
  st := efel_pace_stage();
  if st is null then raise exception 'Δεν υπάρχει ψηφοφορία ρυθμού αυτή τη στιγμή.'; end if;
  if not exists (select 1 from clubs where id = c and league_id = (select id from leagues where kind = 'human' order by id limit 1)) then
    raise exception 'Ψηφίζουν μόνο οι σύλλογοι της ανθρώπινης λίγκας.'; end if;
  if p_on then
    why := efel_pace_ready(c, st);
    if why <> '' then raise exception '%', why; end if;
    insert into pace_votes(stage_key, club_id, user_id) values (st->>'key', c, auth.uid())
      on conflict (stage_key, club_id) do update set user_id = excluded.user_id, created_at = now();
  else
    delete from pace_votes where stage_key = st->>'key' and club_id = c;
  end if;
  perform efel_log('pace_vote', jsonb_build_object('key', st->>'key', 'on', p_on));
  return efel_pace_check();
end $function$;

-- Ο χρόνος ελέγχει και την ψηφοφορία (π.χ. όταν μια πρόταση έκλεισε μετά την τελευταία ψήφο).
CREATE OR REPLACE FUNCTION public.efel_tick()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m record; hs numeric; as_ numeric; n_sim int := 0; n_exp int; n_lock int; n_round int := 0; n_mkt int; n_win int; n_ff int; pace jsonb;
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
  update offers set status = 'expired', decided_at = now() where status = 'open' and expires_at < now();
  get diagnostics n_exp = row_count;
  update roster set activation = 'locked'
   where activation in ('pending','unable') and activation_deadline < now();
  get diagnostics n_lock = row_count;
  if exists (select 1 from bid_rounds where status='open' and closes_at < now()) then
    n_round := efel_close_round_internal();
  end if;
  n_mkt := efel_auto_market();
  begin
    pace := efel_pace_check();
  exception when others then raise warning 'pace: %', sqlerrm;
  end;
  return jsonb_build_object('simulated', n_sim, 'expired', n_exp, 'locked', n_lock, 'round_won', n_round,
                            'market', n_mkt, 'window', n_win, 'forfeits', n_ff, 'pace', pace->>'stage');
end $function$;

-- Κάρτα χωρίς ενεργοποίηση δεν παίζει: ποιοι της αποστολής (ενδεκάδα + πάγκος) δεν είναι ενεργοί.
CREATE OR REPLACE FUNCTION public.efel_lineup_inactive(c integer)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select string_agg(p.name, ', ' order by p.name)
    from clubs cl
    cross join lateral (select v from jsonb_array_elements_text(case when jsonb_typeof(cl.lineup->'xi') = 'array' then cl.lineup->'xi' else '[]' end) v
                        union select v from jsonb_array_elements_text(case when jsonb_typeof(cl.lineup->'bench') = 'array' then cl.lineup->'bench' else '[]' end) v) x
    join roster r on r.club_id = cl.id and r.player_id::text = x.v and r.activation <> 'active'
    join players p on p.id = r.player_id
   where cl.id = c and x.v ~ '^[0-9]+$' $function$;

CREATE OR REPLACE FUNCTION public.efel_report_score(p_match integer, p_hg integer, p_ag integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); m matches; opp int; bad text;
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
  bad := efel_lineup_inactive(c);
  if bad is not null then
    raise exception 'Στην αποστολή σου υπάρχουν κάρτες χωρίς ενεργοποίηση (%). Ενεργοποίησέ τες ή βγάλε τες από την ομάδα και ξαναδοκίμασε.', bad;
  end if;
  update matches set hg = p_hg, ag = p_ag, status = 'reported', reported_by = c, updated_at = now() where id = p_match;
  perform efel_log('report_score', jsonb_build_object('match', p_match, 'hg', p_hg, 'ag', p_ag));
end $function$;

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
    bad := efel_lineup_inactive(c);
    if bad is not null then
      raise exception 'Στην αποστολή σου υπάρχουν κάρτες χωρίς ενεργοποίηση (%). Ενεργοποίησέ τες ή βγάλε τες από την ομάδα και ξαναδοκίμασε.', bad;
    end if;
  end if;
  perform efel_finalize(p_match, m.hg, m.ag);
  perform efel_log('confirm_score', jsonb_build_object('match', p_match));
end $function$;

-- Στις συμμετοχές μετρούν μόνο ενεργοποιημένες κάρτες.
CREATE OR REPLACE FUNCTION public.efel_snapshot_apps(p_match integer, p_friendly integer, p_season integer, p_clubs integer[], p_comp text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  insert into appearances(match_id, friendly_id, season_no, club_id, player_id, kind, comp)
  select p_match, p_friendly, p_season, c.id, x.pid::bigint, x.kind, p_comp
    from clubs c
    cross join lateral (
      select v as pid, 'xi' as kind from jsonb_array_elements_text(case when jsonb_typeof(c.lineup->'xi') = 'array' then c.lineup->'xi' else '[]' end) v
      union all
      select v, 'bench' from jsonb_array_elements_text(case when jsonb_typeof(c.lineup->'bench') = 'array' then c.lineup->'bench' else '[]' end) v
       where not (case when jsonb_typeof(c.lineup->'xi') = 'array' then c.lineup->'xi' else '[]' end) @> jsonb_build_array(v)
         and not (case when jsonb_typeof(c.lineup->'xi') = 'array' then c.lineup->'xi' else '[]' end) @> jsonb_build_array(case when v ~ '^[0-9]+$' then v::bigint end)
    ) x
   where c.id = any(p_clubs) and x.pid ~ '^[0-9]+$'
     and exists (select 1 from roster r where r.player_id = x.pid::bigint and r.club_id = c.id and r.activation = 'active')
  on conflict do nothing $function$;

revoke execute on function public.efel_pace_advance(jsonb), public.efel_pace_resolve(integer), public.efel_end_season_core(),
  public.efel_pace_check(), public.efel_pace_ready(integer, jsonb), public.efel_lineup_inactive(integer) from public, anon, authenticated;
revoke execute on function public.efel_pace_status(), public.efel_pace_vote(boolean), public.efel_pace_stage() from public, anon;
grant execute on function public.efel_pace_status(), public.efel_pace_vote(boolean), public.efel_pace_stage() to authenticated;

-- Ο μηδενισμός καθαρίζει και τον ρυθμό λίγκας.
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
                       'manager_availability','config','scout_requests'];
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
  delete from scout_requests;
  delete from pace_votes;
  update players set discovered_by = null, discovered_at = null where discovered_by is not null;
  update club_managers set ended_at = now(), end_reason = 'league_reset' where ended_at is null;
  get diagnostics mgrs = row_count;
  update clubs set budget = cfg_int('budget'), earned = 0, lineup = null,
         status = case when is_auto then 'active' else 'seeking_manager' end;
  update config set value = to_jsonb(1) where key = 'season_no';
  update config set value = '"draft"' where key = 'phase';
  update config set value = 'false' where key = 'window_open';
  update config set value = '{}' where key = 'pace';
  for lg in select id from leagues loop perform efel_generate_fixtures(lg); end loop;
  perform efel_news('note', jsonb_build_object('text', 'Η λίγκα μηδενίστηκε. Νέα αρχή: σεζόν 1, χτίσιμο ομάδων.'));
  perform efel_log('admin_reset_league', summary || jsonb_build_object('backup', stamp, 'managers_ended', mgrs));
  return summary || jsonb_build_object('backup', stamp);
end $function$;

-- Ο μετρητής X/8 ενημερώνεται ζωντανά.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'pace_votes') then
    alter publication supabase_realtime add table public.pace_votes;
  end if;
end $$;
