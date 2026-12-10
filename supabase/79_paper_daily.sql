-- EFEL · 79 · Ημερήσιο φύλλο στις 10:00 με δύο υπογραφές (απόφαση Billy 10/12/2026 14:20)
-- «Θέλω να γράφει κάθε μέρα το τι έγινε την προηγούμενη, ακόμα και αν δεν παίχτηκε αγώνας· στις 10 το πρωί να ανοίγουν και να
--  διαβάζουν. Ο Φαμπρίτσιο Ρουφιάνο γράφει ό,τι αφορά μεταγραφικά, τις αναλύσεις αγώνων τις υπογράφει ο Γιώργος Αλφαδιάς.»
-- 1) efel_paper_key: μέσα στη σεζόν, από την ώρα paper_daily_write_hour (08:00 Ελλάδας) ζητά το φύλλο day:<σεζόν>:<χθεσινή ημερομηνία>.
--    Τα ξεχωριστά φύλλα αγωνιστικής και μεταγραφικής σταματούν όσο paper_daily = true· το υλικό τους μπαίνει στο φύλλο της επόμενης μέρας.
-- 2) efel_paper_day_facts: τα στοιχεία της προηγούμενης μέρας (00:00–24:00 Ελλάδας) σε δύο ενότητες, transfers και matches.
--    Το efel_paper_facts το καλεί για κλειδιά day.
-- 3) efel_paper_save: το ημερήσιο πρόχειρο δημοσιεύεται στις paper_daily_publish_hour (10:00), όχι 2 ώρες μετά τη συγγραφή.
-- 4) efel_paper_publish_internal: οι σημειώσεις του διοργανωτή καθαρίζουν και με ημερήσιο φύλλο.
-- Ο συντάκτης (Edge Function paper-writer v7) γράφει δύο κομμάτια με υπογραφή· η σελίδα τα δείχνει από το efel-prod273.

insert into public.config(key, value) values
  ('paper_daily', 'true'), ('paper_daily_write_hour', '8'), ('paper_daily_publish_hour', '10'), ('paper_daily_from', '"2026-12-11"')
on conflict (key) do nothing;

create or replace function public.efel_paper_key() returns text
language plpgsql stable security definer set search_path to 'public' as $function$
declare sn int := cfg_int('season_no'); ph text := cfg('phase') #>> '{}'; hl int; r record; k jsonb; w jsonb; wt timestamptz; mt timestamptz;
        nowa timestamp := now() at time zone 'Europe/Athens'; df date;
begin
  select id into hl from leagues where kind = 'human' order by id limit 1;
  if ph = 'draft' then
    select no, closed_at into r from bid_rounds where season_no = sn and status = 'closed' order by no desc limit 1;
    if found and r.closed_at > now() - interval '24 hours' then return format('round:%s:%s', sn, r.no); end if;
    return null;
  end if;
  if ph = 'season' and coalesce((cfg('paper_daily') #>> '{}')::boolean, false) then
    -- 79: ένα φύλλο τη μέρα για την προηγούμενη μέρα· γράφεται από τις 08:00, δημοσιεύεται στις 10:00
    df := nullif(cfg('paper_daily_from') #>> '{}', '')::date;
    if df is not null and nowa::date < df then return null; end if;
    if extract(hour from nowa) >= coalesce(cfg_int('paper_daily_write_hour'), 8) then
      return format('day:%s:%s', sn, to_char(nowa::date - 1, 'YYYY-MM-DD'));
    end if;
    return null;
  end if;
  if ph = 'season' then
    select x, (x->>'to_ts')::timestamptz into w, wt from jsonb_array_elements(coalesce(efel_window_dates(), '[]'::jsonb)) x
     where x ? 'to_ts' and (x->>'to_ts')::timestamptz <= now() and (x->>'to_ts')::timestamptz > now() - interval '24 hours'
     order by (x->>'to_ts')::timestamptz desc limit 1;
    select max(q.t) into mt from (select max(updated_at) t from matches where league_id = hl and season_no = sn
       group by md having bool_and(status = 'final')) q;
    if w is not null and (mt is null or mt < wt) then
      return format('window:%s:%s', sn, to_char(wt at time zone 'Europe/Athens', 'YYYY-MM-DD'));
    end if;
    select q.md, q.t into r from (
      select md, max(updated_at) t from matches where league_id = hl and season_no = sn
       group by md having bool_and(status = 'final')) q
     where q.t > now() - interval '48 hours' order by q.t desc, q.md desc limit 1;
    if found then return format('md:%s:%s', sn, r.md); end if;
    k := cfg('kickoff');
    if k is not null and (k->>'at')::timestamptz > now() - interval '24 hours' then return format('kickoff:%s', sn); end if;
  end if;
  return null;
end $function$;
revoke all on function public.efel_paper_key() from public, anon, authenticated;

create or replace function public.efel_paper_day_facts(p_key text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $function$
declare base text := split_part(p_key, '#', 1); sn int := nullif(split_part(base, ':', 2), '')::int; d date := split_part(base, ':', 3)::date;
        t0 timestamptz := (d::timestamp at time zone 'Europe/Athens'); t1 timestamptz := ((d + 1)::timestamp at time zone 'Europe/Athens');
        hl int; out jsonb; x jsonb; notes jsonb := cfg('paper_notes_next'); need int := coalesce(cfg_int('match_squad_min'), 0);
        days text[] := array['Κυριακή','Δευτέρα','Τρίτη','Τετάρτη','Πέμπτη','Παρασκευή','Σάββατο'];
begin
  select l.id into hl from leagues l where l.kind = 'human' order by l.id limit 1;
  out := jsonb_build_object('key', base, 'kind', 'day', 'season', sn,
    'covers_day', days[extract(dow from d)::int + 1] || ' ' || to_char(d, 'DD/MM/YYYY'),
    'published_on', days[extract(dow from d + 1)::int + 1] || ' ' || to_char(d + 1, 'DD/MM/YYYY') || ' 10:00',
    'phase', cfg('phase') #>> '{}');

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'name', c.name,
      'manager', (select p.display_name from club_managers cm join profiles p on p.id = cm.user_id
                   where cm.club_id = c.id and cm.ended_at is null order by cm.started_at limit 1),
      'roster', (select count(*) from roster r where r.club_id = c.id),
      'players_missing_for_league_match', greatest(need - (select count(*) from roster r where r.club_id = c.id), 0),
      'budget_left', efel_eur(c.budget),
      'avg_top11_ovr', (select round(avg(t.o), 1) from (select p.ovr o from roster r join players p on p.id = r.player_id
                                                        where r.club_id = c.id order by p.ovr desc limit 11) t),
      'by_zone', (select jsonb_object_agg(z.g, z.n) from (select grp(p.pos) g, count(*) n from roster r join players p on p.id = r.player_id
                                                       where r.club_id = c.id group by 1) z),
      'signed_that_day', (select jsonb_agg(n.t) from (select format('%s (%s, %s OVR) %s%s', p.name, p.pos, p.ovr, efel_eur(r.paid),
                   case r.via when 'academy' then ' · ανακάλυψη' when 'emergency' then ' · έκτακτη ανάγκη' else '' end) t
                 from roster r join players p on p.id = r.player_id where r.club_id = c.id and r.acquired_at >= t0 and r.acquired_at < t1
                order by r.paid desc, p.id limit 12) n)
    ) order by c.id), '[]'::jsonb) into x
    from clubs c where c.league_id = hl and not c.is_auto;
  out := out || jsonb_build_object('clubs', x);

  -- Μεταγραφικά (Ρουφιάνο)
  select jsonb_build_object(
    'deals', (select coalesce(jsonb_agg(q.t order by q.ts), '[]'::jsonb) from (
        select n.ts, case n.type
          when 'buy' then format('%s: η %s πήρε τον %s (%s, %s OVR)%s', to_char(n.ts at time zone 'Europe/Athens', 'HH24:MI'), c.name, p.name, p.pos, p.ovr,
                 case when coalesce((n.payload->>'academy')::boolean, false) then ' ως ανακάλυψη για ' || efel_eur((n.payload->>'price')::bigint)
                      else ' ελεύθερο για ' || efel_eur((n.payload->>'price')::bigint) end)
          when 'transfer' then format('%s: %s από %s στη %s για %s%s', to_char(n.ts at time zone 'Europe/Athens', 'HH24:MI'),
                 p.name || ' (' || p.pos || ', ' || p.ovr || ' OVR)', fc.name, tc.name, efel_eur(coalesce((n.payload->>'gp')::bigint, 0)),
                 case when n.payload->>'swap' is not null then ' + ' || (select sp.name || ' (' || sp.ovr || ' OVR)' from players sp where sp.id = (n.payload->>'swap')::bigint) || ' σε ανταλλαγή' else '' end)
          when 'release' then format('%s: η %s αποδέσμευσε τον %s (%s OVR)', to_char(n.ts at time zone 'Europe/Athens', 'HH24:MI'), c.name, p.name, p.ovr)
        end t
        from news n join players p on p.id = (n.payload->>'player')::bigint
        left join clubs c on c.id = (n.payload->>'club')::int
        left join clubs fc on fc.id = (n.payload->>'from')::int
        left join clubs tc on tc.id = (n.payload->>'to')::int
       where n.type in ('buy', 'transfer', 'release') and n.ts >= t0 and n.ts < t1
         and (c.league_id = hl and not c.is_auto or fc.league_id = hl and not fc.is_auto or tc.league_id = hl and not tc.is_auto)) q
       where q.t is not null),
    -- φήμες που έχουν ήδη δημοσιευτεί στα νέα (χωρίς ποσά: οι προσφορές σε συμφωνία που τρέχει είναι κρυφές)
    'rumours_published', (select coalesce(jsonb_agg(format('%s: η %s κινείται για τον %s (%s, %s OVR)%s', to_char(n.ts at time zone 'Europe/Athens', 'HH24:MI'),
          c.name, p.name, p.pos, p.ovr, coalesce(' της ' || fc.name, ' (ελεύθερος)')) order by n.ts), '[]'::jsonb)
        from news n join players p on p.id = (n.payload->>'player')::bigint join clubs c on c.id = (n.payload->>'club')::int
        left join clubs fc on fc.id = (n.payload->>'from')::int
       where n.type = 'rumor' and n.ts >= t0 and n.ts < t1),
    'deals_still_open_now', (select count(*) from transfer_sagas ts where ts.status in ('open', 'deciding')),
    'clubs_without_a_move_that_day', (select coalesce(jsonb_agg(c.name order by c.name), '[]'::jsonb) from clubs c where c.league_id = hl and not c.is_auto
        and not exists (select 1 from roster r where r.club_id = c.id and r.acquired_at >= t0 and r.acquired_at < t1)
        and not exists (select 1 from news n where n.type in ('transfer', 'release') and n.ts >= t0 and n.ts < t1
                         and c.id in ((n.payload->>'club')::int, (n.payload->>'from')::int, (n.payload->>'to')::int))),
    'transfer_window_open_now', coalesce((cfg('window_open') #>> '{}')::boolean, false),
    'window_closed_that_day', (select wj->>'label' || ', έκλεισε ' || to_char((wj->>'to_ts')::timestamptz at time zone 'Europe/Athens', 'DD/MM HH24:MI')
        from jsonb_array_elements(coalesce(efel_window_dates(), '[]'::jsonb)) wj
       where wj ? 'to_ts' and (wj->>'to_ts')::timestamptz >= t0 and (wj->>'to_ts')::timestamptz < t1 + interval '30 minutes' limit 1),
    'next_window', (select wj->>'label' || ' ' || to_char((wj->>'from_ts')::timestamptz at time zone 'Europe/Athens', 'DD/MM HH24:MI')
        from jsonb_array_elements(coalesce(efel_window_dates(), '[]'::jsonb)) wj where (wj->>'from_ts')::timestamptz > now() order by (wj->>'from_ts')::timestamptz limit 1)
  ) into x;
  out := out || jsonb_build_object('transfers', x);

  -- Αγώνες (Αλφαδιάς)
  select jsonb_build_object(
    'league_results_that_day', (select coalesce(jsonb_agg(jsonb_build_object(
          'match', format('%s %s-%s %s (%sη αγωνιστική)', h.name, m.hg, m.ag, a.name, m.md),
          'scorers', (select jsonb_agg(format('%s (%s)%s', p.name, c.name, case when s.goals > 1 then ' x' || s.goals else '' end) order by s.goals desc)
                        from match_scorers s join players p on p.id = s.player_id join clubs c on c.id = s.club_id where s.match_id = m.id),
          'manager_statements', (select jsonb_agg(format('%s: «%s»', c.name, st.body)) from match_statements st join clubs c on c.id = st.club_id where st.match_id = m.id),
          'decided_without_play', nullif(m.decided, '')) order by m.updated_at), '[]'::jsonb)
        from matches m join clubs h on h.id = m.home join clubs a on a.id = m.away
       where m.league_id = hl and m.season_no = sn and m.status = 'final' and m.updated_at >= t0 and m.updated_at < t1),
    'friendlies_that_day', (select coalesce(jsonb_agg(format('%s %s-%s %s', h.name, f.hg, f.ag, a.name) order by f.updated_at), '[]'::jsonb)
        from friendlies f join clubs h on h.id = f.home join clubs a on a.id = f.away
       where f.status = 'final' and f.updated_at >= t0 and f.updated_at < t1),
    'scores_waiting_for_confirmation_now', (select coalesce(jsonb_agg(format('%s %s-%s %s (%sη αγωνιστική)', h.name, m.hg, m.ag, a.name, m.md) order by m.updated_at), '[]'::jsonb)
        from matches m join clubs h on h.id = m.home join clubs a on a.id = m.away
       where m.league_id = hl and m.season_no = sn and m.status in ('reported', 'disputed')),
    'table', (select coalesce(jsonb_agg(format('%s. %s · %s αγ. · %s-%s-%s · γκολ %s-%s · %s β.', t.pos, t.name, t.p, t.w, t.d, t.l, t.gf, t.ga, t.pts) order by t.pos), '[]'::jsonb)
        from (select row_number() over (order by s.pts desc, s.gf - s.ga desc, s.gf desc, c.name) pos, c.name, s.*
                from (select q.club, count(*) p, count(*) filter (where q.gf > q.ga) w, count(*) filter (where q.gf = q.ga) d,
                             count(*) filter (where q.gf < q.ga) l, sum(q.gf) gf, sum(q.ga) ga,
                             sum(case when q.gf > q.ga then 3 when q.gf = q.ga then 1 else 0 end) pts
                        from (select m.home club, m.hg gf, m.ag ga from matches m where m.league_id = hl and m.season_no = sn and m.status = 'final'
                              union all
                              select m.away, m.ag, m.hg from matches m where m.league_id = hl and m.season_no = sn and m.status = 'final') q
                       group by q.club) s join clubs c on c.id = s.club) t),
    'league_matches_played_so_far', (select count(*) from matches m where m.league_id = hl and m.season_no = sn and m.status = 'final'),
    'league_matches_total', (select count(*) from matches m where m.league_id = hl and m.season_no = sn),
    'top_scorers', (select coalesce(jsonb_agg(g.t), '[]'::jsonb) from (
        select format('%s (%s) %s γκολ', p.name, c.name, sum(s.goals)) t
          from match_scorers s join matches m on m.id = s.match_id join players p on p.id = s.player_id join clubs c on c.id = s.club_id
         where m.league_id = hl and m.season_no = sn and m.status = 'final'
         group by p.id, p.name, c.name order by sum(s.goals) desc, p.name limit 5) g),
    'matches_with_agreed_time_ahead', (select coalesce(jsonb_agg(format('%s - %s, %s', h.name, a.name, to_char(m.time_agreed at time zone 'Europe/Athens', 'DD/MM HH24:MI')) order by m.time_agreed), '[]'::jsonb)
        from matches m join clubs h on h.id = m.home join clubs a on a.id = m.away
       where m.league_id = hl and m.season_no = sn and m.status = 'open' and m.time_agreed >= t1),
    'first_half_deadline', (select to_char((wj->>'from_ts')::timestamptz at time zone 'Europe/Athens', 'DD/MM HH24:MI')
        from jsonb_array_elements(coalesce(efel_window_dates(), '[]'::jsonb)) wj where (wj->>'from_ts')::timestamptz > now() order by (wj->>'from_ts')::timestamptz limit 1)
  ) into x;
  out := out || jsonb_build_object('matches', x);

  -- screenshots στατιστικών των αγώνων της μέρας (ως 4), όπως στο φύλλο αγωνιστικής
  select jsonb_build_object('matches_in_depth', coalesce(jsonb_agg(jsonb_build_object('match', q.t, 'stats_screenshot', q.u) order by q.o, q.ts), '[]'::jsonb)) into x
    from (select * from (
            select 1 o, m.updated_at ts, format('%s %s-%s %s', h.name, m.hg, m.ag, a.name) t, m.proof_url u
              from matches m join clubs h on h.id = m.home join clubs a on a.id = m.away
             where m.league_id = hl and m.season_no = sn and m.status = 'final' and m.proof_url is not null and m.updated_at >= t0 and m.updated_at < t1
            union all
            select 2, f.updated_at, format('%s %s-%s %s (φιλικό)', h.name, f.hg, f.ag, a.name), f.proof_url
              from friendlies f join clubs h on h.id = f.home join clubs a on a.id = f.away
             where f.status = 'final' and f.proof_url is not null and f.updated_at >= t0 and f.updated_at < t1) z
          order by z.o, z.ts limit 4) q;
  if jsonb_array_length(x->'matches_in_depth') > 0 then out := out || jsonb_build_object('extra', x); end if;

  if jsonb_typeof(notes) = 'object' and jsonb_typeof(notes->'items') = 'array' then
    out := out || jsonb_build_object('editor_notes', notes->'items');
  end if;
  out := out || jsonb_build_object(
    'previous_edition', case when jsonb_typeof(cfg('paper_front')) = 'object'
        then jsonb_build_object('head', cfg('paper_front')->'head', 'body', cfg('paper_front')->'body',
                                'second_head', cfg('paper_front')->'second'->'head', 'second_body', cfg('paper_front')->'second'->'body') end,
    'older_heads', (select jsonb_agg(h) from (select a->'front'->'head' h from jsonb_array_elements(coalesce(cfg('paper_archive'), '[]'::jsonb)) with ordinality t(a, i)
                                             order by i desc limit 12) o));
  return out;
end $function$;
revoke all on function public.efel_paper_day_facts(text) from public, anon, authenticated;

-- Μικρές αλλαγές σε υπάρχουσες συναρτήσεις: αντικατάσταση ενός σημείου, μόνο αν υπάρχει ακριβώς μία φορά
do $do$
declare r record; d text; n int;
begin
  for r in select * from (values
    ('efel_paper_facts(text)',
     $a$  if v_kind not in ('round', 'kickoff', 'md', 'window') or sn is null then$a$,
     $b$  if v_kind = 'day' then return efel_paper_day_facts(p_key); end if;
  if v_kind not in ('round', 'kickoff', 'md', 'window') or sn is null then$b$),
    ('efel_paper_save(bigint,jsonb,jsonb,text)',
     $a$  v_at := case when e.auto and hrs is not null then now() + make_interval(secs => greatest(hrs, 0) * 3600) end;$a$,
     $b$  v_at := case when e.auto and hrs is not null then now() + make_interval(secs => greatest(hrs, 0) * 3600) end;
  -- 79: το ημερήσιο φύλλο βγαίνει στις 10:00 (ώρα Ελλάδας) της μέρας που γράφτηκε· αν η ώρα πέρασε, σε 15 λεπτά
  if e.auto and e.kind = 'day' then
    v_at := greatest(((now() at time zone 'Europe/Athens')::date + make_interval(hours => coalesce(cfg_int('paper_daily_publish_hour'), 10)::int)) at time zone 'Europe/Athens',
                     now() + interval '15 minutes');
    hrs := 1;
  end if;$b$),
    ('efel_paper_save(bigint,jsonb,jsonb,text)',
     $a$'Ο Ρουφιάνο έγραψε νέο φύλλο'$a$,
     $b$case when e.kind = 'day' then 'Έτοιμο το σημερινό φύλλο' else 'Ο Ρουφιάνο έγραψε νέο φύλλο' end$b$),
    ('efel_paper_publish_internal(bigint)',
     $a$coalesce(cfg('paper_notes_next')->>'for', '') in ('', e.kind) then$a$,
     $b$(coalesce(cfg('paper_notes_next')->>'for', '') in ('', e.kind) or e.kind = 'day') then$b$)
  ) v(fn, a, b) loop
    d := pg_get_functiondef(('public.' || r.fn)::regprocedure);
    n := (length(d) - length(replace(d, r.a, ''))) / length(r.a);
    if position(r.b in d) > 0 then continue; end if;
    if n <> 1 then raise exception '79: το σημείο δεν βρέθηκε ακριβώς μία φορά στο % (%)', r.fn, n; end if;
    execute replace(d, r.a, r.b);
  end loop;
end $do$;
