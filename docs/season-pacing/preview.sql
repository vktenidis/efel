-- Internal preview. Its clock is explicit so the caller can recheck the same rules.
create function public.efel_pacing_preview(p_league integer, p_now timestamptz)
returns table (matchday integer, original_date date, proposed_date date)
language sql
stable
strict
set search_path = ''
as $function$
  with settings as (
    select public.cfg_int('season_no')::integer as season_no,
           (public.efel_window_dates() -> 1 ->> 'to')::date as window_end,
           (public.cfg('window_open') #>> '{}')::boolean as window_open,
           public.cfg('phase') #>> '{}' as phase,
           (p_now + interval '72 hours') at time zone 'Europe/Athens' as notice_cutoff
  ), rounds as (
    select m.md,
           bool_and(m.status is not distinct from 'final') as complete,
           bool_or(m.status = 'final' or m.time_agreed is not null) as protected
    from public.matches m
    join public.leagues l on l.id = m.league_id and l.kind = 'human'
    cross join settings s
    where m.league_id = p_league and m.season_no = s.season_no
    group by m.md
  ), snapshot as (
    select count(*) as total, min(md) as first_round, max(md) as last_round,
           array_agg(public.efel_md_date(md) order by md) as nominal,
           coalesce(array_agg(md) filter (where protected), '{}'::integer[]) as protected
    from rounds
  )
  select c.*
  from settings s
  cross join snapshot f
  cross join lateral public.efel_pacing_candidate(
    f.nominal, s.window_end,
    s.notice_cutoff::date + case when s.notice_cutoff::time = time '00:00' then 0 else 1 end,
    f.protected
  ) c
  where s.phase = 'season'
    and s.window_open is false
    and (p_now at time zone 'UTC')::date > s.window_end
    and f.total >= 2 and f.total % 2 = 0
    and f.first_round = 1 and f.last_round = f.total
    and not exists (select 1 from rounds r where r.md <= f.total / 2 and not r.complete)
  order by c.matchday;
$function$;

revoke all on function public.efel_pacing_preview(integer, timestamptz)
from public, anon, authenticated;
