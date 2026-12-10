-- 77_paper_md_extra.sql · 10/12/2026
-- Billy (12:33): «ας πάρει μία προέκταση: screenshots με τα στατιστικά, ιστορικό μεταξύ τους, μεταγραφικές μάχες…»
-- efel_paper_extra για φύλλο αγωνιστικής (md): ανά αγώνα το screenshot των στατιστικών (το διαβάζει ο paper-writer),
-- δηλώσεις των managers, ιστορικό μεταξύ τους (πρωτάθλημα και φιλικά), μάχες του χτισίματος ανάμεσά τους,
-- παίκτες απέναντι στην ομάδα που τους πούλησε, ανακαλύψεις στην ενδεκάδα· επίσης παίκτες σε φόρμα
-- και φιλικά από την προηγούμενη αγωνιστική.

create or replace function public.efel_paper_extra(p_key text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $function$
declare base text := split_part(p_key, '#', 1); v_kind text := split_part(base, ':', 1);
        sn int := nullif(split_part(base, ':', 2), '')::int; v_no int := case when split_part(base, ':', 3) ~ '^[0-9]+$' then split_part(base, ':', 3)::int end;
        rd bid_rounds; out jsonb := '{}'::jsonb; x jsonb; hl int; since timestamptz;
        days text[] := array['Κυριακή','Δευτέρα','Τρίτη','Τετάρτη','Πέμπτη','Παρασκευή','Σάββατο'];
begin
  if v_kind = 'md' and sn is not null then
    -- 77 (10/12): υλικό για το φύλλο αγωνιστικής πέρα από σκορ και βαθμολογία
    select l.id into hl from leagues l where l.kind = 'human' order by l.id limit 1;
    select max(m.updated_at) into since from matches m where m.league_id = hl and m.season_no = sn and m.md = v_no - 1;
    since := coalesce(since, (cfg('kickoff')->>'at')::timestamptz, now() - interval '7 days');
    select coalesce(jsonb_agg(jsonb_build_object(
        'match', format('%s %s-%s %s', h.name, m.hg, m.ag, a.name),
        'stats_screenshot', m.proof_url,
        'manager_statements', (select jsonb_agg(format('%s (%s): «%s»', c.name,
              coalesce((select p.display_name from profiles p where p.id = st.user_id), 'manager'), left(st.body, 400)) order by st.created_at)
            from match_statements st join clubs c on c.id = st.club_id where st.match_id = m.id),
        'head_to_head_before', (select jsonb_agg(t.x order by t.ts) from (
              select m2.updated_at ts, format('Πρωτάθλημα, σεζόν %s, αγωνιστική %s: %s %s-%s %s', m2.season_no, m2.md, h2.name, m2.hg, m2.ag, a2.name) x
                from matches m2 join clubs h2 on h2.id = m2.home join clubs a2 on a2.id = m2.away
               where m2.status = 'final' and m2.id <> m.id and m2.updated_at < m.updated_at
                 and ((m2.home = m.home and m2.away = m.away) or (m2.home = m.away and m2.away = m.home))
              union all
              select f.updated_at, format('Φιλικό %s: %s %s-%s %s', to_char(f.updated_at at time zone 'Europe/Athens', 'DD/MM'), h2.name, f.hg, f.ag, a2.name)
                from friendlies f join clubs h2 on h2.id = f.home join clubs a2 on a2.id = f.away
               where f.status = 'final' and f.hg is not null
                 and ((f.home = m.home and f.away = m.away) or (f.home = m.away and f.away = m.home))) t),
        'build_battles_between_them', (select jsonb_agg(format('%s (%s OVR), γύρος %s: %s', p.name, p.ovr, br.no,
              (select string_agg(format('%s %s%s', c.name, efel_eur(b.amount), case b.result when 'won' then ' (τον πήρε)' else '' end), ' · ' order by b.amount desc)
                 from bids b join clubs c on c.id = b.club_id where b.round_id = x.round_id and b.player_id = x.player_id and b.club_id in (m.home, m.away))))
            from (select b1.round_id, b1.player_id from bids b1 join bids b2 on b2.round_id = b1.round_id and b2.player_id = b1.player_id
                   join players pp on pp.id = b1.player_id
                   where b1.club_id = m.home and b2.club_id = m.away order by pp.ovr desc, greatest(b1.amount, b2.amount) desc limit 5) x
            join players p on p.id = x.player_id join bid_rounds br on br.id = x.round_id),
        'players_facing_former_club', (select jsonb_agg(format('%s: πήγε από %s στη %s (%s)', p.name, fc.name, tc.name, to_char(n.ts at time zone 'Europe/Athens', 'DD/MM')))
            from news n join players p on p.id = (n.payload->>'player')::bigint
            join clubs fc on fc.id = (n.payload->>'from')::int join clubs tc on tc.id = (n.payload->>'to')::int
           where n.type = 'transfer' and (n.payload->>'from')::int in (m.home, m.away) and (n.payload->>'to')::int in (m.home, m.away)),
        'discoveries_in_starting_xi', (select jsonb_agg(format('%s (%s, %s OVR) της %s', p.name, p.pos, p.ovr, c.name))
            from appearances ap join players p on p.id = ap.player_id join clubs c on c.id = ap.club_id
           where ap.match_id = m.id and ap.kind = 'xi' and p.discovered_by = ap.club_id)
      ) order by m.id), '[]'::jsonb) into x
      from matches m join clubs h on h.id = m.home join clubs a on a.id = m.away
     where m.league_id = hl and m.season_no = sn and m.md = v_no and m.status = 'final';
    out := out || jsonb_build_object('matches_in_depth', x);
    select coalesce(jsonb_agg(format('%s (%s, %s): %s%% φόρμα, %s γκολ σε %s αγώνες', p.name, p.pos, c.name, fm.pct, fm.goals, fm.played) order by fm.pct desc), '[]'::jsonb) into x
      from efel_form_all() fm join players p on p.id = fm.player_id join clubs c on c.id = fm.club_id
     where c.league_id = hl and not c.is_auto and fm.pct >= coalesce(cfg_int('badge_form_pct'), 15);
    out := out || jsonb_build_object('players_in_form', x);
    select coalesce(jsonb_agg(format('%s %s-%s %s', h.name, f.hg, f.ag, a.name) order by f.updated_at), '[]'::jsonb) into x
      from friendlies f join clubs h on h.id = f.home join clubs a on a.id = f.away
     where f.status = 'final' and f.hg is not null and f.updated_at > since;
    out := out || jsonb_build_object('friendlies_since_last_matchday', x);
    return out;
  end if;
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
