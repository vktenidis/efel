-- Return only changed matchdays for a post-window acceleration proposal.
-- The caller supplies a snapshot of nominal dates and the first eligible Athens date.
create function public.efel_pacing_candidate(
  p_nominal date[],
  p_window_end date,
  p_first_allowed date,
  p_protected_rounds integer[] default '{}'
)
returns table (matchday integer, original_date date, proposed_date date)
language sql
immutable
strict
set search_path = ''
as $function$
  with schedule as (
    select n.ordinality::integer as round, n.nominal
    from unnest(p_nominal) with ordinality as n(nominal, ordinality)
  ), anchor as (
    select min(current_round.round) as round
    from schedule current_round
    join schedule following on following.round = current_round.round + 1
    where current_round.nominal + 2 >= p_first_allowed
      and current_round.nominal + 2 > p_window_end
      and following.nominal = current_round.nominal + 3
  ), changes as (
    select s.round, s.nominal, a.nominal + (s.round - a.round) * 2 as candidate
    from schedule s
    join schedule a on s.round > a.round
    join anchor on anchor.round = a.round
  )
  select c.round, c.nominal, c.candidate
  from changes c
  where not exists (
    select 1
    from schedule s
    left join schedule prior on prior.round = s.round - 1
    where s.nominal is null
       or (s.round > 1 and s.nominal is distinct from prior.nominal + 3)
  )
  and not exists (
    select 1 from changes blocked where blocked.round = any(p_protected_rounds)
  )
  order by c.round;
$function$;

revoke all on function public.efel_pacing_candidate(date[], date, date, integer[])
from public, anon, authenticated;
