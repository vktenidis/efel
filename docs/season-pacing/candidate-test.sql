-- Execute after loading the candidate function into a disposable PostgreSQL database.
do $test$
declare
  schedule date[] := array(select date '2026-11-07' + 3 * n from generate_series(0, 13) n);
  dates date[];
  rounds integer[];
begin
  select array_agg(matchday order by matchday), array_agg(proposed_date order by matchday)
  into rounds, dates
  from public.efel_pacing_candidate(schedule, '2026-12-08', '2026-12-12', array[7, 12]);
  if rounds is distinct from array[13, 14]
     or dates is distinct from array[date '2026-12-12', date '2026-12-14'] then
    raise exception 'Expected only rounds 13 and 14 to move';
  end if;

  if exists (
    select 1 from public.efel_pacing_candidate(schedule, '2026-12-08', '2026-12-01')
    where proposed_date <= date '2026-12-08' or matchday <= 9
  ) or not exists (
    select 1 from public.efel_pacing_candidate(schedule, '2026-12-08', '2026-12-01')
    where matchday = 12 and original_date = date '2026-12-10' and proposed_date = date '2026-12-09'
  ) then
    raise exception 'Expected first changed round after the inclusive window close';
  end if;

  if exists (select 1 from public.efel_pacing_candidate(schedule, '2026-12-08', '2026-12-12', array[14]))
     or exists (select 1 from public.efel_pacing_candidate(schedule, '2026-12-08', '2026-12-16'))
     or exists (select 1 from public.efel_pacing_candidate(array[date '2026-12-10', date '2026-12-12'], '2026-12-08', '2026-12-12'))
     or exists (select 1 from public.efel_pacing_candidate(array[date '2026-12-10', date '2026-12-13', null::date], '2026-12-08', '2026-12-12'))
     or exists (select 1 from public.efel_pacing_candidate('{}', '2026-12-08', '2026-12-12')) then
    raise exception 'Protected, late, invalid, and empty schedules must produce no proposal';
  end if;
end
$test$;
