-- EFEL · 97 · Ασημένια και χάλκινα φόντα (Billy 15/12)
-- Χρυσό Παπούτσι, Γάντι, Τείχος, Μαέστρος: η 1η θέση κρατά το φόντο της (boot, glove, wall, maestro), η 2η παίρνει
-- την ασημένια εκδοχή (…2) και η 3η τη χάλκινη (…3). Θέσεις με dense_rank: όσοι ισοβαθμούν, μοιράζονται τη θέση.
create or replace function public.efel_player_badges()
 returns table(player_id bigint, club_id integer, badge text, value integer)
 language sql stable security definer set search_path to 'public'
as $function$
  with k as (select cfg_int('season_no')::int as sn,
                    coalesce(cfg_int('form_mid_win_pct'), 3)::int as mw, coalesce(cfg_int('form_mid_role_pct'), 2)::int as mr),
  fm as (
    select m.id, m.home, m.away, m.hg, m.ag, m.updated_at from k, matches m join leagues l on l.id = m.league_id
     where l.kind = 'human' and m.season_no = k.sn and m.status = 'final' and not coalesce(m.simulated, false)),
  side as (
    select fm.id as match_id, c.club as club_id, fm.updated_at,
           case when c.club = fm.home then fm.hg else fm.ag end as gf,
           case when c.club = fm.home then fm.ag else fm.hg end as ga
      from fm cross join lateral (values (fm.home), (fm.away)) c(club)),
  xi as (
    select a.player_id, a.club_id, efel_form_role(p.pos) as role, s.gf, s.ga
      from appearances a join side s on s.match_id = a.match_id and s.club_id = a.club_id
      join players p on p.id = a.player_id
     where a.kind = 'xi' and a.comp = 'league'),
  goals as (
    select s.player_id, s.club_id, sum(s.goals)::int as g
      from match_scorers s join side d on d.match_id = s.match_id and d.club_id = s.club_id
     group by s.player_id, s.club_id),
  cs as (
    select player_id, club_id, count(*)::int as n from xi where role = 'gk' and ga = 0 group by player_id, club_id),
  mid as (
    select player_id, club_id, floor(sum(
             case when gf > ga then k.mw else 0 end
           + case role when 'dmf' then case when ga <= 1 then k.mr else 0 end
                       when 'amf' then case when gf >= 3 then k.mr else 0 end
                       else case when ga <= 1 then k.mr / 2.0 else 0 end + case when gf >= 3 then k.mr / 2.0 else 0 end end))::int as n
      from k, xi where role in ('dmf','cmf','amf') group by player_id, club_id),
  def_club as (
    select club_id, count(*) as played, sum(ga)::numeric / count(*) as gapm from side group by club_id),
  rank_def as (
    select d.club_id, d.played, dense_rank() over (order by d.gapm) as dr from def_club d
     where d.played * 2 >= (select max(played) from def_club)),
  wall as (
    select x.player_id, x.club_id, count(*)::int as n, b.dr from xi x join rank_def b on b.club_id = x.club_id
     where x.role = 'def' and b.dr <= 3 group by x.player_id, x.club_id, b.played, b.dr having count(*) * 2 >= b.played),
  last3 as (
    select s.club_id, s.match_id from (
      select s.*, row_number() over (partition by s.club_id order by s.updated_at desc, s.match_id desc) as rn from side s) s
     where s.rn <= 3),
  streak as (
    select g.player_id, g.club_id, count(*)::int as n
      from match_scorers g join last3 l on l.match_id = g.match_id and l.club_id = g.club_id
     group by g.player_id, g.club_id
    having count(*) = 3),
  saga as (
    select t.player_id, t.winner_club as club_id, max(b.amount)::int as amount
      from transfer_sagas t join saga_bids b on b.saga_id = t.id and b.club_id = t.winner_club
     where t.status = 'done' and t.winner_club is not null
       and t.started_at >= coalesce((cfg('season_start') #>> '{}')::date, '2000-01-01'::date)
     group by t.player_id, t.winner_club),
  medal as (
    select 'boot' as kind, player_id, club_id, g as v, dense_rank() over (order by g desc) as dr from goals where g > 0
    union all
    select 'glove', player_id, club_id, n, dense_rank() over (order by n desc) from cs where n > 0
    union all
    select 'maestro', player_id, club_id, n, dense_rank() over (order by n desc) from mid where n > 0
    union all
    select 'wall', player_id, club_id, n, dr from wall),
  b as (
    select a.player_id, a.club_id, 'golden_ball'::text as badge, a.value
      from k, season_awards a where a.kind = 'golden_ball' and a.season_no = k.sn - 1 and a.player_id is not null
    union all
    select player_id, club_id, kind || case dr when 1 then '' else dr::text end, v from medal where dr <= 3
    union all
    select player_id, club_id, 'transfer', amount from saga where amount = (select max(amount) from saga)
    union all
    select player_id, club_id, 'streak', n from streak)
  select b.player_id, b.club_id, b.badge, b.value from b
    join roster r on r.player_id = b.player_id and r.club_id = b.club_id
  union all
  select x.player_id, r.club_id, case x.kind when 'season' then 'xi_season' else 'xi_half' end, x.score::int
    from k, best_xi x join roster r on r.player_id = x.player_id
   where (x.kind = 'season' and x.season_no = k.sn - 1) or (x.kind = 'half' and x.season_no = k.sn)
$function$;
