do $test$
declare
  utc_midnight_in_athens timestamptz := '2026-12-11 22:00:00+00';
  dates date[];
begin
  select array_agg(proposed_date order by matchday) into dates
    from public.efel_pacing_preview(1, utc_midnight_in_athens);
  if dates is distinct from array[date '2026-12-15'] then
    raise exception 'Expected only round 14 at the Athens midnight cutoff: %', dates;
  end if;
  if exists (select 1 from public.efel_pacing_preview(1, utc_midnight_in_athens + interval '1 second'))
     or exists (select 1 from public.efel_pacing_preview(1, '2026-12-08 23:59:59+00'))
     or exists (select 1 from public.efel_pacing_preview(2, '2026-12-09 00:00:00+00')) then
    raise exception 'Expected cutoff, inclusive UTC window and human-league gates';
  end if;
  select array_agg(proposed_date order by matchday) into dates
    from public.efel_pacing_preview(1, '2026-12-09 00:00:00+00');
  if dates is distinct from array[date '2026-12-15'] then
    raise exception 'Expected round 14 to move with unchanged window dates: %', dates;
  end if;

  update public.config set value='true' where key='window_open';
  if exists (select 1 from public.efel_pacing_preview(1, '2026-12-09 00:00:00+00')) then
    raise exception 'Expected open market gate';
  end if;
  update public.config set value='false' where key='window_open';
  update public.matches set status='open' where league_id=1 and season_no=1 and md=7;
  if exists (select 1 from public.efel_pacing_preview(1, '2026-12-09 00:00:00+00')) then
    raise exception 'Expected incomplete first half gate';
  end if;
  update public.matches set status='final' where league_id=1 and season_no=1 and md=7;
  update public.matches set time_agreed='2026-12-16 20:00:00+00' where league_id=1 and season_no=1 and md=14;
  if exists (select 1 from public.efel_pacing_preview(1, '2026-12-09 00:00:00+00')) then
    raise exception 'Expected agreed kickoff protection';
  end if;
  update public.matches set time_agreed=null, status='final' where league_id=1 and season_no=1 and md=14;
  if exists (select 1 from public.efel_pacing_preview(1, '2026-12-09 00:00:00+00')) then
    raise exception 'Expected finalized future round protection';
  end if;
  if public.efel_window_dates() -> 1 ->> 'to' is distinct from '2026-12-08' then
    raise exception 'Expected the existing window close';
  end if;
end
$test$;
