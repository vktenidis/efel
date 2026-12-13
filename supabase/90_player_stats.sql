-- EFEL · 90 · Στατιστικά παίκτη και κατάταξη παικτών (Αντώνης/Billy 13/12/2026)
--  · efel_player_stats(p_player): στατιστικά σεζόν (πρωτάθλημα, ανθρώπινη λίγκα), καριέρα EFEL και ημερολόγιο αγώνων.
--  · efel_player_leaders(p_season): ανά παίκτη συμμετοχές/νίκες/clean sheets/γκολ και βαθμοί ζώνης (ίδιοι τύποι με την Ομάδα της Σεζόν, 85)
--    για τις λίστες «Πρώτος σκόρερ / Μέσος / Αμυντικός / Τερματοφύλακας» στη Βαθμολογία.

create or replace function public.efel_player_leaders(p_season int default null)
returns table(player_id bigint, club_id int, zone text, apps int, starts int, wins int, draws int, cs int, goals int, score numeric)
language sql stable security definer set search_path to 'public' as $function$
  with par as (select coalesce(p_season, cfg_int('season_no')) sn, coalesce(cfg_int('form_mid_win_pct'), 3) mw, coalesce(cfg_int('form_mid_role_pct'), 2) mr),
  fm as (
    select m.id, m.home, m.away, m.hg, m.ag from matches m join leagues l on l.id = m.league_id, par
     where l.kind = 'human' and m.season_no = par.sn and m.status = 'final' and not coalesce(m.simulated, false)),
  side as (
    select fm.id as match_id, c.club as club_id,
           case when c.club = fm.home then fm.hg else fm.ag end as gf, case when c.club = fm.home then fm.ag else fm.hg end as ga
      from fm cross join lateral (values (fm.home), (fm.away)) c(club)),
  xi as (
    select a.player_id, a.club_id, grp(p.pos) as z, efel_form_role(p.pos) as role, s.gf, s.ga, (a.kind = 'xi') as st
      from appearances a join side s on s.match_id = a.match_id and s.club_id = a.club_id join players p on p.id = a.player_id
     where a.kind in ('xi', 'bench') and a.comp = 'league'),
  gl as (
    select g.player_id, g.club_id, sum(g.goals)::int as g from match_scorers g join side d on d.match_id = g.match_id and d.club_id = g.club_id
     group by g.player_id, g.club_id),
  agg as (
    select x.player_id, x.club_id, x.z, count(*)::int as apps, count(*) filter (where x.st)::int as starts,
           count(*) filter (where x.st and x.gf > x.ga)::int as wins, count(*) filter (where x.st and x.gf = x.ga)::int as draws,
           count(*) filter (where x.st and x.ga = 0)::int as cs, count(*) filter (where x.st and x.ga = 1)::int as c1,
           sum(case when not x.st then 0 else case when x.gf > x.ga then par.mw else 0 end
             + case x.role when 'dmf' then case when x.ga <= 1 then par.mr else 0 end
                           when 'amf' then case when x.gf >= 3 then par.mr else 0 end
                           else case when x.ga <= 1 then par.mr / 2.0 else 0 end + case when x.gf >= 3 then par.mr / 2.0 else 0 end end end) as midp
      from xi x, par group by x.player_id, x.club_id, x.z)
  select a.player_id, a.club_id, a.z, a.apps, a.starts, a.wins, a.draws, a.cs, coalesce(g.g, 0),
         (case a.z when 'GK' then 3 * a.cs + a.wins
                   when 'DEF' then 3 * a.cs + a.c1 + a.wins + 2 * coalesce(g.g, 0)
                   when 'MID' then a.midp + 2 * coalesce(g.g, 0)
                   else 4 * coalesce(g.g, 0) + a.wins end)::numeric
    from agg a left join gl g on g.player_id = a.player_id and g.club_id = a.club_id
  union all
  -- σκόρερ χωρίς καταγεγραμμένη συμμετοχή (παλιοί αγώνες πριν τις αποστολές)
  select g.player_id, g.club_id, grp(p.pos), 0, 0, 0, 0, 0, g.g, 0
    from gl g join players p on p.id = g.player_id
   where not exists (select 1 from agg a where a.player_id = g.player_id and a.club_id = g.club_id)
$function$;
revoke all on function public.efel_player_leaders(int) from public;
grant execute on function public.efel_player_leaders(int) to anon, authenticated;

create or replace function public.efel_player_stats(p_player bigint)
returns jsonb language sql stable security definer set search_path to 'public' as $function$
  with sn as (select cfg_int('season_no') n),
  fm as (
    select m.id, m.md, m.season_no, m.home, m.away, m.hg, m.ag from matches m join leagues l on l.id = m.league_id
     where l.kind = 'human' and m.status = 'final' and not coalesce(m.simulated, false)),
  ap as (
    select a.match_id, a.club_id, a.kind, fm.md, fm.season_no,
           case when a.club_id = fm.home then fm.away else fm.home end as opp, (a.club_id = fm.home) as at_home,
           case when a.club_id = fm.home then fm.hg else fm.ag end as gf, case when a.club_id = fm.home then fm.ag else fm.hg end as ga,
           coalesce((select sum(s.goals) from match_scorers s where s.match_id = a.match_id and s.player_id = p_player), 0)::int as g
      from appearances a join fm on fm.id = a.match_id
     where a.player_id = p_player and a.comp = 'league' and a.kind in ('xi', 'bench')),
  sg as (  -- γκολ σε αγώνες χωρίς καταγεγραμμένη συμμετοχή
    select s.match_id, s.club_id, fm.season_no, s.goals from match_scorers s join fm on fm.id = s.match_id
     where s.player_id = p_player and not exists (select 1 from ap where ap.match_id = s.match_id)),
  tot as (
    select season_no,
           count(*) filter (where kind = 'xi')::int starts, count(*) filter (where kind = 'bench')::int bench,
           count(*) filter (where kind = 'xi' and gf > ga)::int w, count(*) filter (where kind = 'xi' and gf = ga)::int d,
           count(*) filter (where kind = 'xi' and gf < ga)::int l, count(*) filter (where kind = 'xi' and ga = 0)::int cs,
           sum(g)::int g from ap group by season_no)
  select jsonb_build_object(
    'season', (select n from sn),
    'cur', coalesce((select to_jsonb(t) - 'season_no' from tot t where t.season_no = (select n from sn)), '{}'::jsonb)
           || jsonb_build_object('g', coalesce((select t.g from tot t where t.season_no = (select n from sn)), 0)
                                      + coalesce((select sum(goals) from sg where sg.season_no = (select n from sn)), 0)),
    'career', jsonb_build_object(
       'starts', coalesce((select sum(starts) from tot), 0), 'bench', coalesce((select sum(bench) from tot), 0),
       'w', coalesce((select sum(w) from tot), 0), 'd', coalesce((select sum(d) from tot), 0), 'l', coalesce((select sum(l) from tot), 0),
       'cs', coalesce((select sum(cs) from tot), 0),
       'g', coalesce((select sum(g) from tot), 0) + coalesce((select sum(goals) from sg), 0),
       'seasons', (select count(distinct season_no) from ap)),
    'log', coalesce((select jsonb_agg(jsonb_build_object('m', ap.match_id, 'md', ap.md, 's', ap.season_no, 'c', ap.club_id, 'opp', ap.opp,
                                  'h', ap.at_home, 'gf', ap.gf, 'ga', ap.ga, 'k', ap.kind, 'g', ap.g) order by ap.season_no desc, ap.md desc)
                     from ap), '[]'::jsonb))
$function$;
revoke all on function public.efel_player_stats(bigint) from public;
grant execute on function public.efel_player_stats(bigint) to anon, authenticated;
