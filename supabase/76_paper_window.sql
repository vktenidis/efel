-- 76_paper_window.sql · 10/12/2026
-- Billy (10/12, 12:07): «στην κανονική έκδοση, μόλις κλείσει η μεταγραφική σήμερα, αυτόματα, ενσωματωμένο στο υπόλοιπο άρθρο»
-- (η ακύρωση της ανταλλαγής Malcom–Huijsen, με τον Ρουφιάνο).
-- 1) efel_paper_key: νέο φύλλο όταν κλείνει μεταγραφική (window:<σεζόν>:<ημερομηνία κλεισίματος>), για 24 ώρες·
--    αν στο μεταξύ κλείσει αγωνιστική, γράφεται η πιο πρόσφατη.
-- 2) efel_paper_facts: στοιχεία της μεταγραφικής (κινήσεις, μάχες, ποιοι δεν κινήθηκαν, πρώτη αγωνιστική)
--    και editor_notes από config.paper_notes_next = {"for": "window"|…|null, "items": [κείμενα]}.
-- 3) efel_paper_publish_internal: σβήνει το paper_notes_next όταν δημοσιευτεί το φύλλο για το οποίο γράφτηκε.
-- 4) efel_paper_extra: δέχεται και το κλειδί window.

create or replace function public.efel_paper_key() returns text
language plpgsql stable security definer set search_path to 'public' as $function$
declare sn int := cfg_int('season_no'); ph text := cfg('phase') #>> '{}'; hl int; r record; k jsonb; w jsonb; wt timestamptz; mt timestamptz;
begin
  select id into hl from leagues where kind = 'human' order by id limit 1;
  if ph = 'draft' then
    select no, closed_at into r from bid_rounds where season_no = sn and status = 'closed' order by no desc limit 1;
    if found and r.closed_at > now() - interval '24 hours' then return format('round:%s:%s', sn, r.no); end if;
    return null;
  end if;
  if ph = 'season' then
    -- 76 (10/12): μεταγραφική που έκλεισε τις τελευταίες 24 ώρες· αν μετά έκλεισε και αγωνιστική, κερδίζει η πιο πρόσφατη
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

create or replace function public.efel_paper_facts(p_key text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $function$
declare wf timestamptz; wto timestamptz; wl text; notes jsonb := cfg('paper_notes_next');
        base text := split_part(p_key, '#', 1); v_kind text := split_part(base, ':', 1);
        sn int := nullif(split_part(base, ':', 2), '')::int; v_no int := case when split_part(base, ':', 3) ~ '^[0-9]+$' then split_part(base, ':', 3)::int end;
        hl int; since timestamptz; rd bid_rounds; out jsonb; v_clubs jsonb; x jsonb; k jsonb; nrounds int := greatest(coalesce(cfg_int('build_rounds'), 4), 1);
        days text[] := array['Κυριακή','Δευτέρα','Τρίτη','Τετάρτη','Πέμπτη','Παρασκευή','Σάββατο']; nowa timestamp := now() at time zone 'Europe/Athens';
begin
  if v_kind not in ('round', 'kickoff', 'md', 'window') or sn is null then raise exception 'Άγνωστο κλειδί φύλλου: %', p_key; end if;
  select l.id into hl from leagues l where l.kind = 'human' order by l.id limit 1;
  if v_kind = 'kickoff' then select max(b.no) into v_no from bid_rounds b where b.season_no = sn and b.status = 'closed'; end if;
  if v_kind in ('round', 'kickoff') then
    select * into rd from bid_rounds b where b.season_no = sn and b.no = v_no;
    select max(b.closed_at) into since from bid_rounds b where b.season_no = sn and b.no < v_no and b.status = 'closed';
  elsif v_kind = 'window' then
    -- 76: το κλειδί έχει την ημερομηνία κλεισίματος (window:<σεζόν>:YYYY-MM-DD)
    select (wj->>'from_ts')::timestamptz, (wj->>'to_ts')::timestamptz, wj->>'label' into wf, wto, wl
      from jsonb_array_elements(coalesce(efel_window_dates(), '[]'::jsonb)) wj
     where wj ? 'to_ts' and to_char((wj->>'to_ts')::timestamptz at time zone 'Europe/Athens', 'YYYY-MM-DD') = split_part(base, ':', 3)
     limit 1;
    since := wf;
  else
    select max(m.updated_at) into since from matches m where m.league_id = hl and m.season_no = sn and m.md = v_no - 1;
    since := coalesce(since, (cfg('kickoff')->>'at')::timestamptz);
  end if;
  since := coalesce(since, now() - interval '30 days');

  out := jsonb_build_object('key', base, 'kind', v_kind, 'season', sn,
    'today', days[extract(dow from nowa)::int + 1] || ' ' || to_char(nowa, 'DD/MM/YYYY HH24:MI'),
    'phase', cfg('phase') #>> '{}');

  -- οι σύλλογοι των managers όπως είναι τώρα
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'name', c.name,
      'manager', (select p.display_name from club_managers cm join profiles p on p.id = cm.user_id
                   where cm.club_id = c.id and cm.ended_at is null order by cm.started_at limit 1),
      'roster', (select count(*) from roster r where r.club_id = c.id),
      'budget_left', efel_eur(c.budget),
      'spent', efel_eur((select coalesce(sum(r.paid), 0) from roster r where r.club_id = c.id)),
      'avg_top11_ovr', (select round(avg(t.o), 1) from (select p.ovr o from roster r join players p on p.id = r.player_id
                                                        where r.club_id = c.id order by p.ovr desc limit 11) t),
      'by_zone', (select jsonb_object_agg(z.g, z.n) from (select grp(p.pos) g, count(*) n from roster r join players p on p.id = r.player_id
                                                       where r.club_id = c.id group by 1) z),
      'discoveries', (select count(*) from roster r where r.club_id = c.id and r.via = 'academy'),
      'best', (select jsonb_agg(b.t) from (select format('%s (%s, %s OVR, %s)', p.name, p.pos, p.ovr, efel_eur(r.paid)) t
                 from roster r join players p on p.id = r.player_id where r.club_id = c.id order by p.ovr desc, r.paid desc, p.id limit 3) b),
      'new_since_last_edition', (select jsonb_agg(n.t) from (select format('%s (%s, %s OVR) %s%s', p.name, p.pos, p.ovr, efel_eur(r.paid),
                   case r.via when 'academy' then ' · ανακάλυψη' when 'bid' then '' when 'emergency' then ' · έκτακτη ανάγκη' else '' end) t
                 from roster r join players p on p.id = r.player_id where r.club_id = c.id and r.acquired_at > since
                order by r.paid desc, p.id limit 12) n)
    ) order by c.id), '[]'::jsonb) into v_clubs
    from clubs c where c.league_id = hl and not c.is_auto;
  out := out || jsonb_build_object('clubs', v_clubs);

  if v_kind in ('round', 'kickoff') and rd.id is not null then
    select jsonb_build_object(
      'round', rd.no, 'of', nrounds, 'closed_at', to_char(rd.closed_at at time zone 'Europe/Athens', 'DD/MM HH24:MI'),
      'closed_early_all_ready', rd.closed_at < rd.closes_at - interval '5 minutes',
      'signings', (select count(*) from bids b where b.round_id = rd.id and b.result = 'won'),
      'total_spent', efel_eur((select coalesce(sum(b.amount), 0) from bids b where b.round_id = rd.id and b.result = 'won')),
      'won', (select coalesce(jsonb_agg(w.t), '[]'::jsonb) from (
                select format('%s → %s (%s, %s OVR) %s%s', c.name, p.name, p.pos, p.ovr, efel_eur(b.amount),
                         case when (select count(*) from bids b2 where b2.round_id = rd.id and b2.player_id = b.player_id) > 1 then ' · με αντίπαλο' else '' end) t
                  from bids b join clubs c on c.id = b.club_id join players p on p.id = b.player_id
                 where b.round_id = rd.id and b.result = 'won' order by b.amount desc, b.id limit 60) w),
      'battles', (select coalesce(jsonb_agg(q.j), '[]'::jsonb) from (
                select jsonb_build_object('player', format('%s (%s, %s OVR)', p.name, p.pos, p.ovr),
                         'bids', (select jsonb_agg(format('%s %s%s', c.name, efel_eur(b.amount),
                                    case b.result when 'won' then ' (κέρδισε)' when 'invalid' then ' (δεν μέτρησε)' when 'rejected' then ' (ισοπαλία, ο παίκτης έμεινε ελεύθερος)' else '' end)
                                    order by b.amount desc) from bids b join clubs c on c.id = b.club_id
                                   where b.round_id = rd.id and b.player_id = g.player_id)) j
                  from (select b.player_id, max(b.amount) mx from bids b where b.round_id = rd.id group by 1 having count(*) > 1) g
                  join players p on p.id = g.player_id order by g.mx desc limit 8) q),
      'by_club', (select coalesce(jsonb_agg(jsonb_build_object('club', c.name, 'bids', s.n, 'won', s.w, 'lost', s.l, 'did_not_count', s.i,
                           'spent', efel_eur(s.sp)) order by s.sp desc), '[]'::jsonb)
                    from (select b.club_id, count(*) n, count(*) filter (where b.result = 'won') w,
                                 count(*) filter (where b.result in ('lost', 'rejected')) l, count(*) filter (where b.result = 'invalid') i,
                                 coalesce(sum(b.amount) filter (where b.result = 'won'), 0) sp
                            from bids b where b.round_id = rd.id group by 1) s join clubs c on c.id = s.club_id)
    ) into x;
    out := out || jsonb_build_object('round', x);
  end if;

  if v_kind = 'kickoff' then
    k := coalesce(cfg('kickoff'), efel_build_recap());
    select jsonb_build_object(
      'build_totals', jsonb_build_object('signings', k->'totals'->'transfers', 'spent', efel_eur((k->'totals'->>'spent')::numeric),
                         'discoveries', k->'totals'->'disc', 'rounds', k->'totals'->'rounds', 'hidden_bids_sent', k->'totals'->'bids'),
      'most_expensive', (select jsonb_agg(format('%s (%s, %s OVR) στην %s για %s', p.name, p.pos, p.ovr, c.name, efel_eur((t->>2)::numeric)))
                           from jsonb_array_elements(coalesce(k->'top', '[]'::jsonb)) t
                           join players p on p.id = (t->>0)::bigint join clubs c on c.id = (t->>1)::int),
      'biggest_battle', (select format('%s: %s προσφορές στον γύρο %s, τον πήρε η %s με %s%s', p.name, k->'battle'->>'n', k->'battle'->>'round', c.name,
                           efel_eur((k->'battle'->>'amount')::numeric), coalesce(' (επόμενη ' || efel_eur((k->'battle'->>'second')::numeric) || ')', ''))
                           from players p left join clubs c on c.id = (k->'battle'->>'club')::int where p.id = (k->'battle'->>'player')::bigint),
      'best_discovery', (select format('%s (%s, %s OVR) της %s για %s', p.name, p.pos, p.ovr, c.name, efel_eur((k->'discovery'->>2)::numeric))
                           from players p join clubs c on c.id = (k->'discovery'->>1)::int where p.id = (k->'discovery'->>0)::bigint),
      'matchday_1', (select coalesce(jsonb_agg(format('%s - %s', h.name, a.name) order by m.id), '[]'::jsonb)
                       from matches m join clubs h on h.id = m.home join clubs a on a.id = m.away
                      where m.league_id = hl and m.season_no = sn and m.md = 1),
      'matchday_every_days', cfg_int('md_every_days'),
      'transfer_window_open_until', to_char((k->>'window_until')::timestamptz at time zone 'Europe/Athens', 'DD/MM HH24:MI')
    ) into x;
    out := out || jsonb_build_object('kickoff', x);
  end if;

  if v_kind = 'md' then
    select jsonb_build_object(
      'matchday', v_no,
      'results', (select coalesce(jsonb_agg(jsonb_build_object('match', format('%s %s-%s %s', h.name, m.hg, m.ag, a.name),
                     'scorers', (select jsonb_agg(format('%s (%s)%s', p.name, c.name, case when s.goals > 1 then ' x' || s.goals else '' end) order by s.goals desc)
                                   from match_scorers s join players p on p.id = s.player_id join clubs c on c.id = s.club_id where s.match_id = m.id),
                     'decided_without_play', nullif(m.decided, '')) order by m.id), '[]'::jsonb)
                    from matches m join clubs h on h.id = m.home join clubs a on a.id = m.away
                   where m.league_id = hl and m.season_no = sn and m.md = v_no and m.status = 'final'),
      'table', (select coalesce(jsonb_agg(format('%s. %s · %s αγ. · %s-%s-%s · γκολ %s-%s · %s β.', t.pos, t.name, t.p, t.w, t.d, t.l, t.gf, t.ga, t.pts) order by t.pos), '[]'::jsonb)
                  from (select row_number() over (order by s.pts desc, s.gf - s.ga desc, s.gf desc, c.name) pos, c.name, s.*
                          from (select q.club, count(*) p, count(*) filter (where q.gf > q.ga) w, count(*) filter (where q.gf = q.ga) d,
                                       count(*) filter (where q.gf < q.ga) l, sum(q.gf) gf, sum(q.ga) ga,
                                       sum(case when q.gf > q.ga then 3 when q.gf = q.ga then 1 else 0 end) pts
                                  from (select m.home club, m.hg gf, m.ag ga from matches m where m.league_id = hl and m.season_no = sn and m.status = 'final'
                                        union all
                                        select m.away, m.ag, m.hg from matches m where m.league_id = hl and m.season_no = sn and m.status = 'final') q
                                 group by q.club) s join clubs c on c.id = s.club) t),
      'top_scorers', (select coalesce(jsonb_agg(g.t), '[]'::jsonb) from (
                        select format('%s (%s) %s γκολ', p.name, c.name, sum(s.goals)) t
                          from match_scorers s join matches m on m.id = s.match_id join players p on p.id = s.player_id join clubs c on c.id = s.club_id
                         where m.league_id = hl and m.season_no = sn and m.status = 'final'
                         group by p.id, p.name, c.name order by sum(s.goals) desc, p.name limit 5) g),
      'next_matchday', (select coalesce(jsonb_agg(format('%s - %s', h.name, a.name) order by m.id), '[]'::jsonb)
                          from matches m join clubs h on h.id = m.home join clubs a on a.id = m.away
                         where m.league_id = hl and m.season_no = sn and m.md = v_no + 1),
      'transfer_window_open', coalesce((cfg('window_open') #>> '{}')::boolean, false)
    ) into x;
    out := out || jsonb_build_object('matchday', x);
  end if;

  if v_kind = 'window' then
    select jsonb_build_object(
      'name', coalesce(wl, 'Μεταγραφική'),
      'opened', to_char(wf at time zone 'Europe/Athens', 'DD/MM HH24:MI'),
      'closed', to_char(wto at time zone 'Europe/Athens', 'DD/MM HH24:MI'),
      -- όλες οι κινήσεις όπου συμμετέχει σύλλογος manager, με τη σειρά που έγιναν
      'deals', (select coalesce(jsonb_agg(d.t order by d.ts), '[]'::jsonb) from (
          select n.ts, case n.type
            when 'buy' then format('%s: η %s πήρε τον %s (%s, %s OVR)%s', to_char(n.ts at time zone 'Europe/Athens', 'DD/MM HH24:MI'), c.name, p.name, p.pos, p.ovr,
                   case when coalesce((n.payload->>'academy')::boolean, false) then ' ως ανακάλυψη για ' || efel_eur((n.payload->>'price')::bigint)
                        when n.payload ? 'saga' then ' ελεύθερο για ' || efel_eur((n.payload->>'price')::bigint) || ', μετά από 48ωρη συμφωνία'
                        else ' ελεύθερο για ' || efel_eur((n.payload->>'price')::bigint) end)
            when 'transfer' then format('%s: %s από %s στη %s για %s%s', to_char(n.ts at time zone 'Europe/Athens', 'DD/MM HH24:MI'),
                   p.name || ' (' || p.pos || ', ' || p.ovr || ' OVR)', fc.name, tc.name, efel_eur(coalesce((n.payload->>'gp')::bigint, 0)),
                   case when n.payload->>'swap' is not null then ' + ' || (select sp.name || ' (' || sp.ovr || ' OVR)' from players sp where sp.id = (n.payload->>'swap')::bigint) || ' σε ανταλλαγή' else '' end)
            when 'release' then format('%s: η %s αποδέσμευσε τον %s (%s OVR)', to_char(n.ts at time zone 'Europe/Athens', 'DD/MM HH24:MI'), c.name, p.name, p.ovr)
          end t
          from news n join players p on p.id = (n.payload->>'player')::bigint
          left join clubs c on c.id = (n.payload->>'club')::int
          left join clubs fc on fc.id = (n.payload->>'from')::int
          left join clubs tc on tc.id = (n.payload->>'to')::int
         where n.type in ('buy', 'transfer', 'release') and n.ts >= wf and n.ts <= wto + interval '5 minutes'
           and (c.league_id = hl and not c.is_auto or fc.league_id = hl and not fc.is_auto or tc.league_id = hl and not tc.is_auto)) d
         where d.t is not null),
      'battles_for_free_players', (select coalesce(jsonb_agg(format('%s: %s σύλλογοι, τον πήρε η %s', p.name, s.n, c.name)), '[]'::jsonb)
          from (select ts.id, ts.player_id, count(*) n, (array_agg(b.club_id order by b.amount desc))[1] w from transfer_sagas ts join saga_bids b on b.saga_id = ts.id
                 where ts.started_at >= wf and ts.started_at <= wto group by ts.id, ts.player_id having count(*) > 1) s
          join players p on p.id = s.player_id join clubs c on c.id = s.w),
      'clubs_that_did_nothing', (select coalesce(jsonb_agg(c.name order by c.name), '[]'::jsonb) from clubs c where c.league_id = hl and not c.is_auto
          and not exists (select 1 from roster r where r.club_id = c.id and r.acquired_at >= wf and r.acquired_at <= wto + interval '5 minutes')),
      'next_window', (select wj->>'label' || ' ' || to_char((wj->>'from_ts')::timestamptz at time zone 'Europe/Athens', 'DD/MM')
          from jsonb_array_elements(coalesce(efel_window_dates(), '[]'::jsonb)) wj where (wj->>'from_ts')::timestamptz > now() order by (wj->>'from_ts')::timestamptz limit 1),
      'first_matchday', (select coalesce(jsonb_agg(format('%s - %s', h.name, a.name) order by m.id), '[]'::jsonb)
          from matches m join clubs h on h.id = m.home join clubs a on a.id = m.away
         where m.league_id = hl and m.season_no = sn and m.md = (select min(m2.md) from matches m2 where m2.league_id = hl and m2.season_no = sn and m2.status <> 'final'))
    ) into x;
    out := out || jsonb_build_object('window', x);
  end if;

  -- 76: σημειώσεις του διοργανωτή για το επόμενο φύλλο (αληθινά γεγονότα που πρέπει να γραφτούν)
  if jsonb_typeof(notes) = 'object' and (coalesce(notes->>'for', '') in ('', v_kind)) and jsonb_typeof(notes->'items') = 'array' then
    out := out || jsonb_build_object('editor_notes', notes->'items');
  end if;

  -- προηγούμενα φύλλα: για το ύφος και για να μην επαναλαμβάνονται τίτλοι και αστεία
  out := out || jsonb_build_object(
    'previous_edition', case when jsonb_typeof(cfg('paper_front')) = 'object'
        then jsonb_build_object('kicker', cfg('paper_front')->'kicker', 'head', cfg('paper_front')->'head', 'body', cfg('paper_front')->'body',
                                'briefs', cfg('paper_briefs')->'items') end,
    'older_heads', (select jsonb_agg(a->'front'->'head') from jsonb_array_elements(coalesce(cfg('paper_archive'), '[]'::jsonb)) a));
  return out;
end $function$;
revoke all on function public.efel_paper_facts(text) from public, anon, authenticated;

create or replace function public.efel_paper_publish_internal(p_id bigint) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare e paper_editions; cur jsonb := cfg('paper_front'); br jsonb := cfg('paper_briefs'); arch jsonb := coalesce(cfg('paper_archive'), '[]'::jsonb);
        nno int; fl jsonb := cfg('paper_flash_next'); f jsonb; u uuid;
begin
  select * into e from paper_editions where id = p_id for update;
  if not found or e.status <> 'draft' or e.front is null then raise exception 'Το φύλλο δεν είναι πια πρόχειρο.'; end if;
  if jsonb_typeof(arch) <> 'array' then arch := '[]'::jsonb; end if;
  if jsonb_typeof(cur) = 'object' and coalesce(cur->>'head', '') <> '' then
    select coalesce(max((a->>'no')::int), -1) + 1 into nno from jsonb_array_elements(arch) a;
    arch := arch || jsonb_build_array(jsonb_build_object('no', nno, 'date', coalesce(cur->>'from', to_jsonb(now())#>>'{}'),
              'front', cur - 'from' - 'until', 'briefs', case when jsonb_typeof(br) = 'object' then br end));
    insert into config(key, value) values ('paper_archive', arch) on conflict (key) do update set value = excluded.value;
  end if;
  f := e.front || jsonb_build_object('from', now());
  if jsonb_typeof(fl) = 'object' and coalesce(fl->>'head', '') <> '' then
    f := f || jsonb_build_object('flash', fl);
    delete from config where key = 'paper_flash_next';
  end if;
  insert into config(key, value) values ('paper_front', f) on conflict (key) do update set value = excluded.value;
  if jsonb_typeof(e.briefs) = 'object' then
    insert into config(key, value) values ('paper_briefs', e.briefs) on conflict (key) do update set value = excluded.value;
  else
    delete from config where key = 'paper_briefs';
  end if;
  update paper_editions set status = 'published', published_at = now() where id = p_id;
  -- 76: οι σημειώσεις του διοργανωτή χρησιμοποιήθηκαν σε αυτό το φύλλο
  if jsonb_typeof(cfg('paper_notes_next')) = 'object' and coalesce(cfg('paper_notes_next')->>'for', '') in ('', e.kind) then
    delete from config where key = 'paper_notes_next';
  end if;
  for u in select distinct cm.user_id from club_managers cm join clubs c on c.id = cm.club_id where cm.ended_at is null and not c.is_auto
           union select id from profiles where is_admin loop
    perform efel_notify(u, 'league', 'Νέο φύλλο στην εφημερίδα', left(e.front->>'head', 280), '#paper', 'paperpub:' || p_id);
  end loop;
  perform efel_log('paper_publish', jsonb_build_object('id', p_id, 'key', e.key));
end $function$;
revoke all on function public.efel_paper_publish_internal(bigint) from public, anon, authenticated;

-- 4) efel_paper_extra: το κλειδί window έχει ημερομηνία στο τρίτο κομμάτι, όχι αριθμό
create or replace function public.efel_paper_extra(p_key text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $function$
declare base text := split_part(p_key, '#', 1); v_kind text := split_part(base, ':', 1);
        sn int := nullif(split_part(base, ':', 2), '')::int; v_no int := case when split_part(base, ':', 3) ~ '^[0-9]+$' then split_part(base, ':', 3)::int end;
        rd bid_rounds; out jsonb := '{}'::jsonb; x jsonb;
        days text[] := array['Κυριακή','Δευτέρα','Τρίτη','Τετάρτη','Πέμπτη','Παρασκευή','Σάββατο'];
begin
  if v_kind not in ('round', 'kickoff') or sn is null then return out; end if;
  if v_kind = 'kickoff' then select max(b.no) into v_no from bid_rounds b where b.season_no = sn and b.status = 'closed'; end if;
  select * into rd from bid_rounds b where b.season_no = sn and b.no = v_no;
  if rd.id is null then return out; end if;
  select coalesce(jsonb_agg(jsonb_build_object('club', c.name, 'bids', t.n,
           'first_bid', days[extract(dow from t.a)::int + 1] || ' ' || to_char(t.a, 'HH24:MI'),
           'last_bid', days[extract(dow from t.z)::int + 1] || ' ' || to_char(t.z, 'HH24:MI')) order by t.a), '[]'::jsonb) into x
    from (select b.club_id, count(*) n, min(b.created_at) at time zone 'Europe/Athens' a, max(b.created_at) at time zone 'Europe/Athens' z
            from bids b where b.round_id = rd.id group by 1) t join clubs c on c.id = t.club_id;
  out := out || jsonb_build_object('when_each_club_sent_its_bids_this_round', x);
  if v_kind = 'kickoff' then
    select coalesce(jsonb_agg(jsonb_build_object('club', c.name, 'bids_sent', t.n, 'won', t.w, 'lost_to_higher_bid', t.l, 'did_not_count', t.i,
             'most_paid_in_a_battle', efel_eur(t.mxb)) order by t.n desc), '[]'::jsonb) into x
      from (select b.club_id, count(*) n, count(*) filter (where b.result = 'won') w, count(*) filter (where b.result in ('lost', 'rejected')) l,
                   count(*) filter (where b.result = 'invalid') i,
                   max(b.amount) filter (where b.result = 'won' and exists (select 1 from bids b2 where b2.round_id = b.round_id
                                             and b2.player_id = b.player_id and b2.club_id <> b.club_id)) mxb
              from bids b join bid_rounds br on br.id = b.round_id where br.season_no = sn group by 1) t join clubs c on c.id = t.club_id;
    out := out || jsonb_build_object('whole_build_bids_by_club', x);
  end if;
  return out;
end $function$;
revoke all on function public.efel_paper_extra(text) from public, anon, authenticated;
