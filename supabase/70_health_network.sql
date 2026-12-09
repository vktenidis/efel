-- EFEL · 70 · Ο έλεγχος υγείας αγνοεί τις μεμονωμένες διακοπές σύνδεσης (Billy 9/12/2026)
-- Το πρώτο βράδυ ο έλεγχος έπιασε ως «τεχνικό σφάλμα» ένα «TypeError: Failed to fetch»: κάποιος έχασε για λίγο τη σύνδεσή του.
-- Τέτοια μηνύματα δεν μετρούν πια ως σφάλμα της EFEL. Αναφέρονται μόνο αν συμβούν σε 3 ή περισσότερους χρήστες μέσα σε 24 ώρες.

create or replace function public.efel_health_internal()
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare a jsonb := '[]'::jsonb; r record; t text; n int; sn int := cfg_int('season_no'); ph text := cfg('phase') #>> '{}'; hl int;
        hrs numeric := coalesce((cfg('scout_auto_hours') #>> '{}')::numeric, 0); nu int;
        net text := '(failed to fetch|networkerror|load failed|network request failed|network connection was lost|err_network|timed? ?out)';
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
              and coalesce(msg, '') !~* net
            group by 1 order by 2 desc limit 5 loop
    a := a || jsonb_build_object('k', 'client', 't', format('Τεχνικό σφάλμα στη σελίδα, ενέργεια %s (%s, %s): %s', r.fn, efel_times(r.n), case when r.u = 1 then '1 χρήστης' else r.u || ' χρήστες' end, left(coalesce(r.msg, '—'), 160)));
  end loop;
  -- διακοπές σύνδεσης (η συσκευή δεν έφτασε τον server): μία-δύο είναι το δίκτυο κάποιου· σε 3+ χρήστες μέσα σε μία μέρα αξίζει να το ξέρεις
  select count(*), count(distinct user_id) into n, nu from client_errors where ts > now() - interval '24 hours' and coalesce(msg, '') ~* net;
  if nu >= 3 then
    a := a || jsonb_build_object('k', 'network', 't', format('Διακοπές σύνδεσης σε %s χρήστες (%s) το τελευταίο 24ωρο: πιθανό πρόβλημα στον server ή στο δίκτυο.', nu, efel_times(n)));
  end if;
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
