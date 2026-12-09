-- EFEL · 64 · Φόρμα αμυντικών ίση με των άλλων (απόφαση Billy 9/12/2026 19:36: «θέλω ίσα πράγματα»)
-- Πριν: CB/LB/RB μόνο +2% ανά clean sheet → μέγιστο +15%, καλή φόρμα +11%, ενώ οι άλλοι ρόλοι φτάνουν +25%.
-- Τώρα: CB/LB/RB +3% ανά clean sheet και +1% ανά νίκη ως βασικός → μέγιστο +25%, καλή φόρμα (4 νίκες, 3 clean sheets) +18%.
-- Η στήλη wins μετρά πλέον και τους αμυντικούς. Κανόνας: καμία DELETE/UPDATE χωρίς WHERE.

update public.config set value = '3' where key = 'form_cs_def_pct' and value = '2';
insert into public.config(key, value) values ('form_def_win_pct', '1') on conflict (key) do nothing;

create or replace function public.efel_form_all()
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
           coalesce(cfg_int('form_cs_def_pct'), 3)::int as csd,
           coalesce(cfg_int('form_def_win_pct'), 1)::int as dw,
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
           count(*) filter (where efel_form_role(p.pos) in ('def','dmf','cmf','amf') and l.gf > l.ga)::int as wins,
           sum(case efel_form_role(p.pos)
                 when 'gk'  then case when l.ga = 0 then k.csg else 0 end
                 when 'def' then case when l.ga = 0 then k.csd else 0 end + case when l.gf > l.ga then k.dw else 0 end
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
