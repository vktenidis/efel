-- Disposable database only. Load this fixture before candidate.sql and preview.sql.
create table public.leagues (id integer, kind text);
create table public.matches (league_id integer, season_no integer, md integer, status text, time_agreed timestamptz);
create table public.config (key text primary key, value jsonb);
insert into public.config values ('season_no','1'), ('window_open','false'), ('phase','"season"');
insert into public.leagues values (1,'human'), (2,'npc');
insert into public.matches
select l.id, 1, n, case when n <= 7 then 'final' else 'open' end, null
from public.leagues l cross join generate_series(1, 14) n;
insert into public.matches values (1, 2, 13, 'final', null);
create function public.cfg(text) returns jsonb language sql stable as
$$ select value from public.config where key = $1 $$;
create function public.cfg_int(text) returns integer language sql stable as
$$ select (public.cfg($1) #>> '{}')::integer $$;
create function public.efel_md_date(integer) returns date language sql immutable as
$$ select date '2026-11-07' + 3 * ($1 - 1) $$;
create function public.efel_window_dates() returns jsonb language sql immutable as
$window$ select jsonb_build_array(
  jsonb_build_object('from', public.efel_md_date(1) - 7, 'to', public.efel_md_date(1) - 1),
  jsonb_build_object('from', public.efel_md_date(9) + 1, 'to', public.efel_md_date(9) + 7)
) $window$;
