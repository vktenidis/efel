-- EFEL · 55 · Τροπαιοθήκη και ρεκόρ manager (απόφαση Billy 9/12/2026)
-- Μία συνάρτηση ανάγνωσης, χωρίς νέους πίνακες και χωρίς triggers: τα τρόπαια και τα ρεκόρ κάθε manager
-- βγαίνουν από όσα ήδη κρατά η βάση από σεζόν σε σεζόν (season_archive, season_awards, matches, cup_ties,
-- club_managers, news). Η σελίδα κρατά μόνο τους αγώνες της τρέχουσας σεζόν, γι' αυτό τα ρεκόρ καριέρας
-- υπολογίζονται εδώ. Θέλει το 54_cup.sql (πίνακας cup_ties).
--
-- Τρόπαια:  champion (πρωτάθλημα) · runner_up (2η θέση) · cup (Κύπελλο) · cup_finalist · golden_ball ·
--           most_played · board (στόχος διοίκησης)
-- Καριέρα:  αγώνες, Ν-Ι-Η, γκολ (πρωτάθλημα ανθρώπινης λίγκας και Κύπελλο· όχι προσομοιωμένοι, όχι όσοι έκρινε η διοργάνωση στο Κύπελλο)
-- Ρεκόρ:    biggest_win · most_goals · win_streak · unbeaten · best_season · record_signing · record_sale
-- Κάθε αγώνας χρεώνεται στον manager που είχε τον σύλλογο εκείνη τη στιγμή (club_managers).

create or replace function public.efel_trophy_cabinet()
 returns table(user_id uuid, trophies jsonb, career jsonb, records jsonb)
 language sql stable security definer set search_path to 'public'
as $function$
  with hl as (select id from leagues where kind = 'human'),
  games as (
    select m.id as ref, 'league'::text as comp, m.season_no, m.updated_at as ts, x.club, x.f, x.a, x.opp
      from matches m join hl on hl.id = m.league_id
      cross join lateral (values (m.home, m.hg, m.ag, m.away), (m.away, m.ag, m.hg, m.home)) x(club, f, a, opp)
     where m.status = 'final' and not coalesce(m.simulated, false)
    union all
    select t.id, 'cup', t.season_no, t.updated_at, x.club, x.f, x.a, x.opp
      from cup_ties t
      cross join lateral (values (t.home, t.hg, t.ag, t.away), (t.away, t.ag, t.hg, t.home)) x(club, f, a, opp)
     where t.status = 'final' and not t.by_admin),
  ug as (
    select cm.user_id, g.*
      from games g join club_managers cm on cm.club_id = g.club and g.ts >= cm.started_at and g.ts <= coalesce(cm.ended_at, 'infinity'::timestamptz)),
  car as (
    select u.user_id, jsonb_build_object('n', count(*), 'w', count(*) filter (where f > a), 'd', count(*) filter (where f = a),
             'l', count(*) filter (where f < a), 'gf', coalesce(sum(f), 0), 'ga', coalesce(sum(a), 0)) as career
      from ug u group by u.user_id),
  big as (
    select distinct on (u.user_id) u.user_id, jsonb_build_object('kind', 'biggest_win', 'value', u.f - u.a, 'f', u.f, 'a', u.a, 'opp', u.opp,
             'club', u.club, 'comp', u.comp, 'season', u.season_no) as rec
      from ug u where u.f > u.a order by u.user_id, (u.f - u.a) desc, u.f desc, u.ts),
  mg as (
    select distinct on (u.user_id) u.user_id, jsonb_build_object('kind', 'most_goals', 'value', u.f, 'f', u.f, 'a', u.a, 'opp', u.opp,
             'club', u.club, 'comp', u.comp, 'season', u.season_no) as rec
      from ug u where u.f > 0 order by u.user_id, u.f desc, (u.f - u.a) desc, u.ts),
  seq as (
    select u.user_id, u.ts, u.ref, (u.f > u.a) as won, (u.f >= u.a) as unb,
           row_number() over (partition by u.user_id order by u.ts, u.ref) as rn,
           row_number() over (partition by u.user_id, (u.f > u.a) order by u.ts, u.ref) as rw,
           row_number() over (partition by u.user_id, (u.f >= u.a) order by u.ts, u.ref) as ru
      from ug u),
  ws as (
    select distinct on (s.user_id) s.user_id, jsonb_build_object('kind', 'win_streak', 'value', s.n) as rec
      from (select q.user_id, count(*) as n from seq q where q.won group by q.user_id, q.rn - q.rw) s
     where s.n >= 2 order by s.user_id, s.n desc),
  us as (
    select distinct on (s.user_id) s.user_id, jsonb_build_object('kind', 'unbeaten', 'value', s.n) as rec
      from (select q.user_id, count(*) as n from seq q where q.unb group by q.user_id, q.rn - q.ru) s
     where s.n >= 3 order by s.user_id, s.n desc),
  bs as (
    select distinct on (a.manager_id) a.manager_id as user_id, jsonb_build_object('kind', 'best_season', 'value', a.points, 'position', a.position,
             'club', a.club_id, 'season', a.season_no) as rec
      from season_archive a join hl on hl.id = a.league_id
     where a.manager_id is not null order by a.manager_id, a.position, a.points desc, a.season_no),
  deals as (
    select n.ts, (n.payload->>'club')::int as buyer, null::int as seller, (n.payload->>'player')::bigint as player, (n.payload->>'price')::int as amount
      from news n where n.type = 'buy' and n.payload ? 'price'
    union all
    select n.ts, (n.payload->>'to')::int, (n.payload->>'from')::int, (n.payload->>'player')::bigint, (n.payload->>'gp')::int
      from news n where n.type = 'transfer' and n.payload ? 'gp'
    union all
    select n.ts, (i->>0)::int, null::int, (i->>1)::bigint, (i->>2)::int
      from news n cross join lateral jsonb_array_elements(case when jsonb_typeof(n.payload->'items') = 'array' then n.payload->'items' else '[]'::jsonb end) i
     where n.type = 'round' and jsonb_typeof(i) = 'array'),
  sig as (
    select distinct on (cm.user_id) cm.user_id, jsonb_build_object('kind', 'record_signing', 'value', d.amount, 'player', d.player, 'club', d.buyer) as rec
      from deals d join club_managers cm on cm.club_id = d.buyer and d.ts >= cm.started_at and d.ts <= coalesce(cm.ended_at, 'infinity'::timestamptz)
     where coalesce(d.amount, 0) > 0 order by cm.user_id, d.amount desc, d.ts),
  sale as (
    select distinct on (cm.user_id) cm.user_id, jsonb_build_object('kind', 'record_sale', 'value', d.amount, 'player', d.player, 'club', d.seller) as rec
      from deals d join club_managers cm on cm.club_id = d.seller and d.ts >= cm.started_at and d.ts <= coalesce(cm.ended_at, 'infinity'::timestamptz)
     where coalesce(d.amount, 0) > 0 order by cm.user_id, d.amount desc, d.ts),
  recs as (
    select r.user_id, jsonb_agg(r.rec order by r.ord) as records
      from (select big.user_id, big.rec, 1 as ord from big union all select mg.user_id, mg.rec, 2 from mg
            union all select ws.user_id, ws.rec, 3 from ws union all select us.user_id, us.rec, 4 from us
            union all select bs.user_id, bs.rec, 5 from bs union all select sig.user_id, sig.rec, 6 from sig
            union all select sale.user_id, sale.rec, 7 from sale) r
     group by r.user_id),
  tro as (
    select a.manager_id as user_id, a.season_no, case a.position when 1 then 'champion' else 'runner_up' end as kind, a.club_id, a.points as value,
           case a.position when 1 then 1 else 4 end as ord
      from season_archive a join hl on hl.id = a.league_id where a.manager_id is not null and a.position in (1, 2)
    union all
    select a.manager_id, a.season_no, 'board', a.club_id, a.position, 7
      from season_archive a join hl on hl.id = a.league_id where a.manager_id is not null and coalesce(a.board_bonus, 0) > 0
    union all
    select cm.user_id, t.season_no, case when x.club = t.winner then 'cup' else 'cup_finalist' end, x.club, null::int,
           case when x.club = t.winner then 2 else 5 end
      from cup_ties t cross join lateral (values (t.home), (t.away)) x(club)
      join club_managers cm on cm.club_id = x.club and t.updated_at >= cm.started_at and t.updated_at <= coalesce(cm.ended_at, 'infinity'::timestamptz)
     where t.round = 3 and t.status = 'final'
    union all
    select w.manager_id, w.season_no, w.kind, w.club_id, w.value, case w.kind when 'golden_ball' then 3 else 6 end
      from season_awards w where w.manager_id is not null and w.kind in ('golden_ball', 'most_played')),
  tr as (
    select t.user_id, jsonb_agg(jsonb_build_object('kind', t.kind, 'season', t.season_no, 'club', t.club_id, 'value', t.value) order by t.ord, t.season_no) as trophies
      from tro t group by t.user_id),
  users as (select car.user_id from car union select recs.user_id from recs union select tr.user_id from tr)
  select u.user_id, coalesce(tr.trophies, '[]'::jsonb), coalesce(car.career, '{}'::jsonb), coalesce(recs.records, '[]'::jsonb)
    from users u left join tr on tr.user_id = u.user_id left join car on car.user_id = u.user_id left join recs on recs.user_id = u.user_id
$function$;
revoke all on function public.efel_trophy_cabinet() from public, anon;
grant execute on function public.efel_trophy_cabinet() to authenticated;
