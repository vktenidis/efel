-- EFEL · 63 · Φόρμα με clean sheets και μέσους, σήματα παικτών για τα φόντα (απόφαση Billy 9/12/2026 19:02–19:04)
--
-- Φόρμα (ίδιο παράθυρο: οι 5 τελευταίοι τελικοί αγώνες πρωταθλήματος του συλλόγου, θέλει 3 συμμετοχές ως βασικός, ταβάνι +25%):
--   όλοι            +1% ανά συμμετοχή ως βασικός, +4% ανά γκολ (όπως ήταν)
--   GK              +4% ανά clean sheet ως βασικός (form_cs_gk_pct)
--   CB, LB, RB      +2% ανά clean sheet ως βασικός (form_cs_def_pct)
--   μέσοι           +3% ανά νίκη ως βασικός (form_mid_win_pct· Billy 19:07: «περισσότερο για τους μέσους, να φτάνουν τους άλλους»)
--     DMF           +2% όταν η ομάδα δέχτηκε το πολύ 1 γκολ (form_mid_role_pct)
--     AMF           +2% όταν η ομάδα έβαλε 3 γκολ ή περισσότερα
--     CMF, LMF, RMF το μισό και από τα δύο
-- Ασίστ δεν μετρούν (απόφαση Billy). Το clean sheet βγαίνει από το τελικό σκορ, που το επιβεβαιώνουν και οι δύο managers.
-- Η θέση είναι η θέση του παίκτη στον κατάλογο (οι συμμετοχές δεν κρατούν θέση στο γήπεδο).
--
-- Σήματα (efel_player_badges): ποιος παίκτης δικαιούται ειδικό φόντο. Η σελίδα διαλέγει ένα ανά παίκτη με σειρά
-- προτεραιότητας και προσθέτει μόνη της Legend, Φόρμα και Ανακάλυψη (τα έχει ήδη).
-- Κανόνας: καμία DELETE/UPDATE χωρίς WHERE.

insert into public.config(key, value) values
  ('form_cs_gk_pct',    '4'),
  ('form_cs_def_pct',   '2'),
  ('form_mid_win_pct',  '3'),
  ('form_mid_role_pct', '2'),
  ('badge_form_pct',    '15')
on conflict (key) do nothing;

-- θέση καταλόγου → ρόλος για τη φόρμα
create or replace function public.efel_form_role(p_pos text)
 returns text language sql immutable set search_path to 'public'
as $function$
  select case when p_pos = 'GK' then 'gk'
              when p_pos in ('CB','LB','RB') then 'def'
              when p_pos = 'DMF' then 'dmf'
              when p_pos in ('CMF','LMF','RMF') then 'cmf'
              when p_pos = 'AMF' then 'amf'
              else 'fwd' end
$function$;

drop function if exists public.efel_form_all();
create function public.efel_form_all()
 returns table(player_id bigint, club_id integer, pct integer, starts integer, goals integer, played integer,
               cs integer, wins integer, extra integer)
 language sql stable security definer set search_path to 'public'
as $function$
  with k as (
    select coalesce((cfg('form_enabled') #>> '{}')::boolean, false) as enabled,
           greatest(coalesce(cfg_int('form_matches'), 5), 1)::int as n,
           coalesce(cfg_int('form_min_starts'), 3)::int as min_starts,
           coalesce(cfg_int('form_start_pct'), 1)::int as sp,
           coalesce(cfg_int('form_goal_pct'), 4)::int as gp,
           coalesce(cfg_int('form_max_pct'), 25)::int as mx,
           coalesce(cfg_int('form_cs_gk_pct'), 4)::int as csg,
           coalesce(cfg_int('form_cs_def_pct'), 2)::int as csd,
           coalesce(cfg_int('form_mid_win_pct'), 3)::int as mw,
           coalesce(cfg_int('form_mid_role_pct'), 2)::int as mr,
           cfg_int('season_no')::int as sn),
  lastm as (
    select c.id as club_id, m.id as match_id,
           case when m.home = c.id then m.hg else m.ag end as gf,
           case when m.home = c.id then m.ag else m.hg end as ga
      from k, clubs c
      cross join lateral (
        select mm.id, mm.home, mm.hg, mm.ag from matches mm join leagues l on l.id = mm.league_id
         where l.kind = 'human' and mm.season_no = k.sn and mm.status = 'final' and not coalesce(mm.simulated, false)
           and c.id in (mm.home, mm.away)
         order by mm.updated_at desc, mm.id desc limit k.n) m
     where k.enabled and not c.is_auto),
  pc as (select l.club_id, count(*)::int as played from lastm l group by l.club_id),
  st as (
    select a.club_id, a.player_id, count(*)::int as starts,
           count(*) filter (where efel_form_role(p.pos) in ('gk','def') and l.ga = 0)::int as cs,
           count(*) filter (where efel_form_role(p.pos) in ('dmf','cmf','amf') and l.gf > l.ga)::int as wins,
           sum(case efel_form_role(p.pos)
                 when 'gk'  then case when l.ga = 0 then k.csg else 0 end
                 when 'def' then case when l.ga = 0 then k.csd else 0 end
                 when 'dmf' then case when l.gf > l.ga then k.mw else 0 end + case when l.ga <= 1 then k.mr else 0 end
                 when 'amf' then case when l.gf > l.ga then k.mw else 0 end + case when l.gf >= 3 then k.mr else 0 end
                 when 'cmf' then case when l.gf > l.ga then k.mw else 0 end
                               + case when l.ga <= 1 then k.mr / 2.0 else 0 end + case when l.gf >= 3 then k.mr / 2.0 else 0 end
                 else 0 end)::numeric as extra
      from k, appearances a join lastm l on l.match_id = a.match_id and l.club_id = a.club_id
      join players p on p.id = a.player_id
     where a.kind = 'xi' and a.comp = 'league'
     group by a.club_id, a.player_id),
  gl as (
    select s.club_id, s.player_id, sum(s.goals)::int as goals
      from match_scorers s join lastm l on l.match_id = s.match_id and l.club_id = s.club_id
     group by s.club_id, s.player_id)
  select r.player_id, r.club_id,
         least(k.mx, floor(st.starts * k.sp + coalesce(gl.goals, 0) * k.gp + st.extra))::int,
         st.starts, coalesce(gl.goals, 0)::int, pc.played, st.cs, st.wins, floor(st.extra)::int
    from k, roster r
    join st on st.club_id = r.club_id and st.player_id = r.player_id
    join pc on pc.club_id = r.club_id
    left join gl on gl.club_id = r.club_id and gl.player_id = r.player_id
   where st.starts >= k.min_starts
     and floor(st.starts * k.sp + coalesce(gl.goals, 0) * k.gp + st.extra) > 0
$function$;
revoke all on function public.efel_form_all() from public, anon;
grant execute on function public.efel_form_all() to authenticated;

-- Σήματα παικτών της τρέχουσας σεζόν (πρωτάθλημα managers, τελικοί αγώνες, όχι προσομοιωμένοι).
--   golden_ball  Χρυσή Μπάλα της προηγούμενης σεζόν (season_awards)
--   boot         πρώτος σκόρερ τώρα (ισοβαθμία: όλοι)
--   glove        τερματοφύλακας με τα περισσότερα clean sheets ως βασικός
--   wall         αμυντικοί (CB/LB/RB) της ομάδας με τα λιγότερα παθητικά ανά αγώνα (ανάμεσα σε όσες έχουν παίξει τουλάχιστον
--                τους μισούς αγώνες της πρώτης σε αγώνες), με τουλάχιστον τις μισές συμμετοχές ως βασικοί
--   maestro      μέσος με τους περισσότερους πόντους κέντρου (νίκες + ρόλος, όπως στη φόρμα)
--   transfer     η ακριβότερη ολοκληρωμένη συμφωνία σε εξέλιξη (Ρουφιάνο) της σεζόν
--   streak       γκολ σε καθέναν από τους 3 τελευταίους αγώνες του συλλόγου
-- Μόνο παίκτες που είναι ακόμα στο ρόστερ του ίδιου συλλόγου.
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
  best_def as (
    select d.club_id, d.played from def_club d
     where d.played * 2 >= (select max(played) from def_club)
       and d.gapm = (select min(gapm) from def_club where played * 2 >= (select max(played) from def_club))),
  wall as (
    select x.player_id, x.club_id, count(*)::int as n from xi x join best_def b on b.club_id = x.club_id
     where x.role = 'def' group by x.player_id, x.club_id, b.played having count(*) * 2 >= b.played),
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
  b as (
    select a.player_id, a.club_id, 'golden_ball'::text as badge, a.value
      from k, season_awards a where a.kind = 'golden_ball' and a.season_no = k.sn - 1 and a.player_id is not null
    union all
    select player_id, club_id, 'boot', g from goals where g > 0 and g = (select max(g) from goals)
    union all
    select player_id, club_id, 'glove', n from cs where n > 0 and n = (select max(n) from cs)
    union all
    select player_id, club_id, 'wall', n from wall
    union all
    select player_id, club_id, 'maestro', n from mid where n > 0 and n = (select max(n) from mid)
    union all
    select player_id, club_id, 'transfer', amount from saga where amount = (select max(amount) from saga)
    union all
    select player_id, club_id, 'streak', n from streak)
  select b.player_id, b.club_id, b.badge, b.value from b
    join roster r on r.player_id = b.player_id and r.club_id = b.club_id
$function$;
revoke all on function public.efel_player_badges() from public, anon;
grant execute on function public.efel_player_badges() to authenticated;
