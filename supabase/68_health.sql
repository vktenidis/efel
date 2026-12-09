-- EFEL · 68 · Καθημερινός έλεγχος υγείας και το efel_tick με τους νέους αυτοματισμούς (Billy 9/12/2026)
-- 1) client_errors: η σελίδα καταγράφει κάθε ενέργεια που απέτυχε (ποια, με ποιο μήνυμα). Τη βλέπει μόνο η διοργάνωση.
-- 2) efel_warn: τα σφάλματα που το efel_tick κατάπινε με raise warning γράφονται και στο audit (action 'warn').
-- 3) efel_health_internal(): λίστα με ό,τι θέλει προσοχή. efel_health_daily(): τρέχει κάθε πρωί (cron efel-health, 06:10 UTC)
--    και ειδοποιεί τη διοργάνωση μόνο αν βρει κάτι. efel_admin_health(): το ίδιο, όποτε το ζητήσει η διοργάνωση.
-- 4) efel_tick: καλεί efel_scout_auto() (66) και efel_paper_tick() (67)· κατά τα άλλα ίδιο.

create table if not exists public.client_errors (
  id bigserial primary key,
  ts timestamptz not null default now(),
  user_id uuid,
  fn text not null,
  msg text,
  page text
);
create index if not exists client_errors_ts on public.client_errors (ts desc);
alter table public.client_errors enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'client_errors_admin') then
  create policy client_errors_admin on public.client_errors for select to authenticated using ((select efel_is_admin()));
end if; end $p$;
revoke all on public.client_errors from anon, authenticated;
grant select on public.client_errors to authenticated;

create or replace function public.efel_client_error(p_fn text, p_msg text, p_page text default null)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if auth.uid() is null or coalesce(btrim(p_fn), '') = '' then return; end if;
  if (select count(*) from client_errors where user_id = auth.uid() and ts > now() - interval '1 hour') >= 30 then return; end if;
  insert into client_errors(user_id, fn, msg, page) values (auth.uid(), left(p_fn, 80), left(p_msg, 400), left(p_page, 60));
end $function$;
revoke all on function public.efel_client_error(text, text, text) from public, anon;
grant execute on function public.efel_client_error(text, text, text) to authenticated;

create or replace function public.efel_warn(p_what text, p_err text)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  raise warning '%: %', p_what, p_err;
  insert into audit(action, payload) values ('warn', jsonb_build_object('what', p_what, 'err', left(p_err, 400)));
exception when others then null;
end $function$;
revoke all on function public.efel_warn(text, text) from public, anon, authenticated;

create or replace function public.efel_times(n bigint) returns text language sql immutable as $function$
  select case when n = 1 then '1 φορά' else n || ' φορές' end $function$;

create or replace function public.efel_health_internal()
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare a jsonb := '[]'::jsonb; r record; t text; n int; sn int := cfg_int('season_no'); ph text := cfg('phase') #>> '{}'; hl int;
        hrs numeric := coalesce((cfg('scout_auto_hours') #>> '{}')::numeric, 0);
begin
  select l.id into hl from leagues l where l.kind = 'human' order by l.id limit 1;

  -- γύρος που έπρεπε να έχει κλείσει
  for r in select no, closes_at from bid_rounds where status = 'open' and closes_at < now() - interval '30 minutes' loop
    a := a || jsonb_build_object('k', 'round', 't', format('Ο %sος γύρος έπρεπε να έχει κλείσει στις %s και είναι ακόμα ανοιχτός.', r.no,
           to_char(r.closes_at at time zone 'Europe/Athens', 'DD/MM HH24:MI')));
  end loop;
  -- τέλος χτισίματος χωρίς έναρξη σεζόν
  if ph = 'draft' and coalesce((cfg('auto_kickoff') #>> '{}')::boolean, false) and not exists (select 1 from bid_rounds where status = 'open')
     and exists (select 1 from bid_rounds where season_no = sn and status = 'closed' and no >= greatest(coalesce(cfg_int('build_rounds'), 4), 1)
                   and closed_at < now() - interval '30 minutes') then
    a := a || jsonb_build_object('k', 'kickoff', 't', 'Έκλεισε ο τελευταίος γύρος αλλά η σεζόν δεν ξεκίνησε μόνη της.');
  end if;

  -- προγραμματισμένες εργασίες της βάσης (pg_cron)
  begin
    for r in execute $q$select j.jobname, count(*) n, max(d.return_message) msg from cron.job_run_details d join cron.job j on j.jobid = d.jobid
                         where d.status = 'failed' and d.start_time > now() - interval '24 hours' group by 1 order by 2 desc limit 5$q$ loop
      a := a || jsonb_build_object('k', 'cron', 't', format('Η εργασία %s απέτυχε %s το τελευταίο 24ωρο: %s', r.jobname, efel_times(r.n), left(r.msg, 160)));
    end loop;
    execute $q$select count(*) from cron.job_run_details d join cron.job j on j.jobid = d.jobid
                where j.jobname = 'efel-tick' and d.status = 'succeeded' and d.start_time > now() - interval '50 minutes'$q$ into n;
    if n = 0 then a := a || jsonb_build_object('k', 'tick', 't', 'Το ρολόι της λίγκας (efel-tick) δεν έχει τρέξει με επιτυχία τα τελευταία 50 λεπτά.'); end if;
  exception when others then null;  -- χωρίς pg_cron (τοπικές δοκιμές) ο έλεγχος παραλείπεται
  end;

  -- σφάλματα που κατάπιε το efel_tick
  for r in select payload->>'what' w, count(*) n, (array_agg(payload->>'err' order by id desc))[1] err
             from audit where action = 'warn' and ts > now() - interval '24 hours' group by 1 order by 2 desc limit 5 loop
    a := a || jsonb_build_object('k', 'warn', 't', format('Σφάλμα στο «%s» (%s): %s', r.w, efel_times(r.n), left(r.err, 160)));
  end loop;

  -- ενέργειες στη σελίδα που απέτυχαν με τεχνικό μήνυμα (όχι ελληνικό μήνυμα κανόνα)
  for r in select fn, count(*) n, count(distinct user_id) u, (array_agg(msg order by id desc))[1] msg
             from client_errors where ts > now() - interval '24 hours' and coalesce(msg, '') !~ '[α-ωά-ώ]'
            group by 1 order by 2 desc limit 5 loop
    a := a || jsonb_build_object('k', 'client', 't', format('Τεχνικό σφάλμα στη σελίδα, ενέργεια %s (%s, %s): %s', r.fn, efel_times(r.n), case when r.u = 1 then '1 χρήστης' else r.u || ' χρήστες' end, left(coalesce(r.msg, '—'), 160)));
  end loop;
  -- κάποιος κόλλησε: η ίδια ενέργεια του απέτυχε 3+ φορές
  for r in select coalesce(p.display_name, '—') who, e.fn, count(*) n, (array_agg(e.msg order by e.id desc))[1] msg
             from client_errors e left join profiles p on p.id = e.user_id
            where e.ts > now() - interval '24 hours' and coalesce(e.msg, '') ~ '[α-ωά-ώ]'
            group by 1, 2 having count(*) >= 3 order by 3 desc limit 5 loop
    a := a || jsonb_build_object('k', 'stuck', 't', format('Ο %s προσπάθησε %s χωρίς επιτυχία (%s): %s', r.who, efel_times(r.n), r.fn, left(r.msg, 160)));
  end loop;

  -- ενδεκάδες με κενά πριν από αγώνα
  if ph = 'season' then
    select string_agg(format('%s (%s/11)', q.name, q.n), ', ' order by q.name) into t from (
      select c.name, (select count(*) from jsonb_array_elements(case when jsonb_typeof(c.lineup->'xi') = 'array' then c.lineup->'xi' else '[]'::jsonb end) e
                       where jsonb_typeof(e) = 'number' and exists (select 1 from roster ro where ro.club_id = c.id and ro.player_id = (e #>> '{}')::bigint)) n
        from clubs c
       where c.league_id = hl and not c.is_auto and jsonb_typeof(c.lineup->'xi') = 'array'  -- χωρίς αποθηκευμένη ενδεκάδα η σελίδα βάζει μόνη της την καλύτερη
         and exists (select 1 from club_managers cm where cm.club_id = c.id and cm.ended_at is null)
         and exists (select 1 from matches m where m.league_id = hl and m.season_no = sn and m.status = 'open'
                       and (m.home = c.id or m.away = c.id) and efel_md_date(m.md) <= current_date + 1)) q
     where q.n < 11;
    if t is not null then a := a || jsonb_build_object('k', 'lineup', 't', 'Ενδεκάδα με κενά ενώ έχουν αγώνα: ' || t || '.'); end if;
  end if;

  -- αιτήματα ανακάλυψης που δεν προχωρούν μόνα τους
  for r in select s.id, c.name club, coalesce(p.name, 'άγνωστη κάρτα') player, s.auto_note, s.hold
             from scout_requests s join clubs c on c.id = s.club_id left join players p on p.id = s.player_id
            where s.status = 'pending' and s.created_at < now() - make_interval(secs => (greatest(hrs, 0) + 1) * 3600)
            order by s.created_at limit 6 loop
    a := a || jsonb_build_object('k', 'scout', 't', format('Ανακάλυψη σε αναμονή: %s, %s. %s', r.club, r.player,
           case when r.hold then 'Την κρατάς εσύ σε αναμονή.' else coalesce(r.auto_note, 'Περιμένει απόφαση.') end));
  end loop;

  -- εφημερίδα που δεν γράφτηκε
  for r in select key, status, error from paper_editions
            where requested_at > now() - interval '48 hours'
              and (status = 'failed' or (status = 'writing' and requested_at < now() - interval '1 hour')) loop
    a := a || jsonb_build_object('k', 'paper', 't', format('Το φύλλο της εφημερίδας (%s) δεν γράφτηκε: %s', r.key, coalesce(r.error, 'ο συντάκτης δεν απάντησε')));
  end loop;

  -- όσα περιμένουν απόφαση της διοργάνωσης πάνω από μία μέρα
  select count(*) into n from matches where status = 'disputed';
  if n > 0 then a := a || jsonb_build_object('k', 'dispute', 't', format('%s αγώνες με αμφισβητούμενο σκορ περιμένουν απόφαση.', n)); end if;
  select count(*) into n from complaints where status = 'open' and created_at < now() - interval '24 hours';
  if n > 0 then a := a || jsonb_build_object('k', 'complaint', 't', format('%s καταγγελίες ανοιχτές πάνω από 24 ώρες.', n)); end if;
  select count(*) into n from club_requests where status = 'pending' and created_at < now() - interval '24 hours';
  if n > 0 then a := a || jsonb_build_object('k', 'clubreq', 't', format('%s αιτήματα για σύλλογο περιμένουν πάνω από 24 ώρες.', n)); end if;
  select count(*) into n from feedback where status = 'open' and created_at < now() - interval '48 hours';
  if n > 0 then a := a || jsonb_build_object('k', 'feedback', 't', format('%s αναφορές προβλήματος αδιάβαστες πάνω από 2 μέρες.', n)); end if;

  -- εσωτερικό αντίγραφο της βάσης
  begin
    execute 'select count(*) from efel_backup.snapshots where taken_at > now() - interval ''30 hours''' into n;
    if n = 0 then a := a || jsonb_build_object('k', 'snapshot', 't', 'Το καθημερινό αντίγραφο της βάσης δεν έχει γίνει τις τελευταίες 30 ώρες.'); end if;
  exception when others then null;
  end;

  return a;
end $function$;
revoke all on function public.efel_health_internal() from public, anon, authenticated;

create or replace function public.efel_admin_health()
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  return efel_health_internal();
end $function$;
revoke all on function public.efel_admin_health() from public, anon;
grant execute on function public.efel_admin_health() to authenticated;

create or replace function public.efel_health_daily()
 returns integer
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare a jsonb := efel_health_internal(); n int := jsonb_array_length(a); u uuid; body text;
begin
  delete from client_errors where ts < now() - interval '30 days';
  if n = 0 then return 0; end if;
  select string_agg(x->>'t', ' · ') into body from (select x from jsonb_array_elements(a) x limit 3) q;
  for u in select id from profiles where is_admin loop
    perform efel_notify(u, 'league', case when n = 1 then 'Έλεγχος υγείας: 1 θέμα' else format('Έλεγχος υγείας: %s θέματα', n) end,
      body, '#admin', 'health:' || to_char(now() at time zone 'Europe/Athens', 'YYYYMMDD'));
  end loop;
  perform efel_log('health', jsonb_build_object('n', n, 'issues', a));
  return n;
end $function$;
revoke all on function public.efel_health_daily() from public, anon, authenticated;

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
  exception when others then perform efel_warn('auto_fill_pending', sqlerrm);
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
  exception when others then perform efel_warn('emergency', sqlerrm);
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
    exception when others then perform efel_warn('round_next', sqlerrm);
    end;
  end if;
  -- ανακαλύψεις που πέρασαν την αναμονή τους εγκρίνονται μόνες τους (66), μετά το κλείσιμο του γύρου που ελευθερώνει χρήματα
  begin
    perform efel_scout_auto();
  exception when others then perform efel_warn('scout_auto', sqlerrm);
  end;
  -- μετά τον τελευταίο γύρο του χτισίματος η σεζόν ξεκινά μόνη της
  begin
    perform efel_season_kickoff();
    perform efel_auto_fill_pending();
  exception when others then perform efel_warn('kickoff', sqlerrm);
  end;
  -- η εφημερίδα: δημοσίευση πρόχειρων που έφτασαν την ώρα τους και νέο φύλλο για νέο γεγονός (67)
  begin
    perform efel_paper_tick();
  exception when others then perform efel_warn('paper', sqlerrm);
  end;
  n_mkt := efel_auto_market();
  begin
    pace := efel_pace_check();
  exception when others then perform efel_warn('pace', sqlerrm);
  end;
  return jsonb_build_object('simulated', n_sim, 'expired', n_exp, 'locked', n_lock, 'round_won', n_round,
                            'market', n_mkt, 'window', n_win, 'forfeits', n_ff, 'emergency', n_em, 'pace', pace->>'stage');
end $function$;
revoke all on function public.efel_tick() from public, anon, authenticated;


-- κάθε πρωί στις 06:10 UTC (08:10 ώρα Ελλάδας τον χειμώνα)
do $c$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'efel-health';
    perform cron.schedule('efel-health', '10 6 * * *', 'select public.efel_health_daily()');
  end if;
end $c$;
