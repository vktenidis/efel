-- EFEL · 85 · Ομάδα του Α΄ γύρου και Ομάδα της Σεζόν (ιδέα Πέτρου, απόφαση Billy 11/12/2026 15:29)
-- Δύο ενδεκάδες τη σεζόν, 4-3-3 (1 GK, 4 DEF, 3 MID, 3 FWD), αυτόματα από τα νούμερα του πρωταθλήματος, χωρίς χρηματικό έπαθλο,
-- το πολύ config.best_xi_club_max (4) παίκτες ανά σύλλογο. «Α΄ γύρου» μόλις γίνουν τελικοί όλοι οι αγώνες ως την αγωνιστική
-- config.window_mid_after_md (7)· «Σεζόν» μαζί με τα βραβεία τέλους σεζόν.
-- Βαθμοί (μόνο ανθρώπινη λίγκα, τελικοί, όχι προσομοιωμένοι): GK 3/αγώνα χωρίς γκολ + 1/νίκη· DEF 3 χωρίς γκολ, 1 με ένα γκολ, +1/νίκη,
-- +2/γκολ· MID οι πόντοι του Μαέστρου +2/γκολ· FWD 4/γκολ +1/νίκη (νίκες και clean sheets μόνο ως βασικός, γκολ πάντα).
-- Προϋπόθεση: στην αποστολή (βασικός ή πάγκος) στους μισούς αγώνες της ομάδας του· ο τερματοφύλακας διαλέγεται πρώτος για να μη
-- τον κόψει το όριο ανά σύλλογο· αν δεν γεμίζει μια γραμμή, συμπληρώνεται από όποιον έχει συμμετοχή.
-- Διάκριση στην κάρτα: xi_half ως το τέλος της σεζόν, xi_season όλη την επόμενη σεζόν (ακολουθεί τον παίκτη αν αλλάξει σύλλογο).

insert into public.config(key, value) values ('best_xi_club_max', '4'::jsonb) on conflict (key) do nothing;

create table if not exists public.best_xi (
  season_no int not null,
  kind text not null check (kind in ('half', 'season')),
  slot int not null,
  zone text not null,
  player_id bigint not null,
  club_id int not null,
  score numeric not null default 0,
  stats jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (season_no, kind, slot)
);
alter table public.best_xi enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'best_xi_read') then
  create policy best_xi_read on public.best_xi for select to authenticated using (true);
end if; end $p$;
revoke all on public.best_xi from anon;
revoke insert, update, delete on public.best_xi from authenticated;
grant select on public.best_xi to authenticated;

create or replace function public.efel_best_xi_calc(p_kind text, p_season int default null)
returns table(slot int, zone text, player_id bigint, club_id int, score numeric, stats jsonb)
language plpgsql stable security definer set search_path to 'public' as $function$
#variable_conflict use_column
declare sn int := coalesce(p_season, cfg_int('season_no')); mdmax int := case when p_kind = 'half' then coalesce(cfg_int('window_mid_after_md'), 7) else 100000 end;
        mw int := coalesce(cfg_int('form_mid_win_pct'), 3); mr int := coalesce(cfg_int('form_mid_role_pct'), 2); cap int := coalesce(cfg_int('best_xi_club_max'), 4);
        need jsonb := '{"GK":1,"DEF":4,"MID":3,"FWD":3}'; got jsonb := '{"GK":0,"DEF":0,"MID":0,"FWD":0}'; per jsonb := '{}'; r record; pass int; n int := 0;
        base jsonb := '{"GK":0,"DEF":1,"MID":5,"FWD":8}'; taken bigint[] := '{}';
begin
  for pass in 1..2 loop
    for r in
      with fm as (
        select m.id, m.home, m.away, m.hg, m.ag from matches m join leagues l on l.id = m.league_id
         where l.kind = 'human' and m.season_no = sn and m.status = 'final' and not coalesce(m.simulated, false) and m.md <= mdmax),
      side as (
        select fm.id as match_id, c.club as club_id,
               case when c.club = fm.home then fm.hg else fm.ag end as gf, case when c.club = fm.home then fm.ag else fm.hg end as ga
          from fm cross join lateral (values (fm.home), (fm.away)) c(club)),
      played as (select s.club_id, count(*)::int as n from side s group by s.club_id),
      xi as (
        select a.player_id, a.club_id, grp(p.pos) as z, efel_form_role(p.pos) as role, s.gf, s.ga, p.ovr, (a.kind = 'xi') as st
          from appearances a join side s on s.match_id = a.match_id and s.club_id = a.club_id join players p on p.id = a.player_id
         where a.kind in ('xi', 'bench') and a.comp = 'league'),
      goals as (
        select g.player_id, g.club_id, sum(g.goals)::int as g from match_scorers g join side d on d.match_id = g.match_id and d.club_id = g.club_id
         group by g.player_id, g.club_id),
      agg as (
        select x.player_id, x.club_id, x.z, max(x.ovr) as ovr, count(*)::int as apps, count(*) filter (where x.st)::int as starts,
               count(*) filter (where x.st and x.gf > x.ga)::int as wins, count(*) filter (where x.st and x.ga = 0)::int as cs,
               count(*) filter (where x.st and x.ga = 1)::int as c1,
               sum(case when not x.st then 0 else case when x.gf > x.ga then mw else 0 end
                 + case x.role when 'dmf' then case when x.ga <= 1 then mr else 0 end
                               when 'amf' then case when x.gf >= 3 then mr else 0 end
                               else case when x.ga <= 1 then mr / 2.0 else 0 end + case when x.gf >= 3 then mr / 2.0 else 0 end end end) as midp
          from xi x group by x.player_id, x.club_id, x.z),
      sc as (
        select a.*, coalesce(g.g, 0) as goals, pl.n as team_played,
               case a.z when 'GK' then 3 * a.cs + a.wins
                        when 'DEF' then 3 * a.cs + a.c1 + a.wins + 2 * coalesce(g.g, 0)
                        when 'MID' then a.midp + 2 * coalesce(g.g, 0)
                        else 4 * coalesce(g.g, 0) + a.wins end::numeric as score
          from agg a join played pl on pl.club_id = a.club_id left join goals g on g.player_id = a.player_id and g.club_id = a.club_id
          join roster ro on ro.player_id = a.player_id
         where pl.n * 2 >= (select max(n) from played)),
      nz as (select s.*, s.score / nullif(max(s.score) over (partition by s.z), 0) as rel from sc s)
      select * from nz where pass = 2 or (apps * 2 >= team_played and score > 0)
       order by (z = 'GK') desc, rel desc nulls last, score desc, starts desc, ovr desc, player_id
    loop
      continue when r.player_id = any(taken);
      continue when (got ->> r.z)::int >= (need ->> r.z)::int;
      continue when coalesce((per ->> r.club_id::text)::int, 0) >= cap;
      slot := (base ->> r.z)::int + (got ->> r.z)::int; zone := r.z; player_id := r.player_id; club_id := r.club_id; score := r.score;
      stats := jsonb_build_object('apps', r.apps, 'starts', r.starts, 'wins', r.wins, 'cs', r.cs, 'goals', r.goals, 'team_played', r.team_played);
      got := jsonb_set(got, array[r.z], to_jsonb((got ->> r.z)::int + 1));
      per := jsonb_set(per, array[r.club_id::text], to_jsonb(coalesce((per ->> r.club_id::text)::int, 0) + 1));
      taken := taken || r.player_id; n := n + 1;
      return next;
    end loop;
    exit when n >= 11;
  end loop;
end $function$;
revoke all on function public.efel_best_xi_calc(text, int) from public, anon, authenticated;

create or replace function public.efel_best_xi_award(p_kind text, p_season int default null) returns int
language plpgsql security definer set search_path to 'public' as $function$
declare sn int := coalesce(p_season, cfg_int('season_no')); n int; u uuid; ttl text := case when p_kind = 'half' then 'Ομάδα του Α΄ γύρου' else 'Ομάδα της Σεζόν' end;
begin
  if p_kind not in ('half', 'season') then raise exception 'Άγνωστο είδος ενδεκάδας.'; end if;
  if exists (select 1 from best_xi where season_no = sn and kind = p_kind) then return 0; end if;
  insert into best_xi(season_no, kind, slot, zone, player_id, club_id, score, stats)
    select sn, p_kind, c.slot, c.zone, c.player_id, c.club_id, c.score, c.stats from efel_best_xi_calc(p_kind, sn) c;
  get diagnostics n = row_count;
  if n < 11 then delete from best_xi where season_no = sn and kind = p_kind; return 0; end if;
  perform efel_news('best_xi', jsonb_build_object('kind', p_kind, 'season', sn,
    'players', (select jsonb_agg(b.player_id order by b.slot) from best_xi b where b.season_no = sn and b.kind = p_kind)));
  for u in select distinct cm.user_id from club_managers cm join clubs c on c.id = cm.club_id where cm.ended_at is null and not c.is_auto
           union select id from profiles where is_admin loop
    perform efel_notify(u, 'league', '⭐ ' || ttl, format('Βγήκε η %s της σεζόν %s. Δες ποιοι έντεκα μπήκαν.', ttl, sn), '#home', 'bestxi:' || sn || ':' || p_kind);
  end loop;
  perform efel_log('best_xi', jsonb_build_object('kind', p_kind, 'season', sn));
  return n;
end $function$;
revoke all on function public.efel_best_xi_award(text, int) from public, anon, authenticated;

-- αυτόματα από το tick: «Α΄ γύρου» όταν είναι τελικοί όλοι οι αγώνες της ανθρώπινης λίγκας ως την αγωνιστική της μεσοπεριόδου
create or replace function public.efel_best_xi_auto() returns int
language plpgsql security definer set search_path to 'public' as $function$
declare sn int := cfg_int('season_no'); mdmax int := coalesce(cfg_int('window_mid_after_md'), 7);
begin
  if (cfg('phase') #>> '{}') <> 'season' then return 0; end if;
  if exists (select 1 from best_xi where season_no = sn and kind = 'half') then return 0; end if;
  if not exists (select 1 from matches m join leagues l on l.id = m.league_id where l.kind = 'human' and m.season_no = sn and m.md <= mdmax) then return 0; end if;
  if exists (select 1 from matches m join leagues l on l.id = m.league_id where l.kind = 'human' and m.season_no = sn and m.md <= mdmax and m.status <> 'final') then return 0; end if;
  return efel_best_xi_award('half', sn);
end $function$;
revoke all on function public.efel_best_xi_auto() from public, anon, authenticated;

-- η διοργάνωση: προεπισκόπηση (χωρίς αποθήκευση) και χειροκίνητη ανακήρυξη ή επανυπολογισμός
create or replace function public.efel_admin_best_xi(p_kind text, p_action text default 'preview') returns jsonb
language plpgsql security definer set search_path to 'public' as $function$
declare sn int := cfg_int('season_no'); n int;
begin
  if not efel_is_admin() then raise exception 'Μόνο η διοργάνωση.'; end if;
  if p_action = 'preview' then
    return (select coalesce(jsonb_agg(to_jsonb(c) order by c.slot), '[]'::jsonb) from efel_best_xi_calc(p_kind, sn) c);
  elsif p_action = 'award' then
    n := efel_best_xi_award(p_kind, sn); return jsonb_build_object('awarded', n);
  elsif p_action = 'redo' then
    delete from best_xi where season_no = sn and kind = p_kind;
    insert into best_xi(season_no, kind, slot, zone, player_id, club_id, score, stats)
      select sn, p_kind, c.slot, c.zone, c.player_id, c.club_id, c.score, c.stats from efel_best_xi_calc(p_kind, sn) c;
    get diagnostics n = row_count; perform efel_log('best_xi_redo', jsonb_build_object('kind', p_kind, 'season', sn, 'n', n));
    return jsonb_build_object('redone', n);
  end if;
  raise exception 'Άγνωστη ενέργεια.';
end $function$;
revoke all on function public.efel_admin_best_xi(text, text) from public, anon;
grant execute on function public.efel_admin_best_xi(text, text) to authenticated;

do $do$
declare d text; a text; b text; n int;
begin
  -- tick: έλεγχος για την Ομάδα του Α΄ γύρου
  d := pg_get_functiondef('public.efel_tick'::regproc);
  if position('efel_best_xi_auto' in d) = 0 then
    a := 'n_mkt := efel_auto_market();';
    n := (length(d) - length(replace(d, a, ''))) / length(a);
    if n <> 1 then raise exception '85: efel_tick · βρέθηκε % φορές', n; end if;
    execute replace(d, a, E'begin\n    perform efel_best_xi_auto();\n  exception when others then perform efel_warn(''best_xi'', sqlerrm);\n  end;\n  ' || a);
  end if;
  -- τέλος σεζόν: Ομάδα της Σεζόν μαζί με τα βραβεία
  d := pg_get_functiondef('public.efel_season_awards'::regproc);
  if position('efel_best_xi_award' in d) = 0 then
    a := 'perform efel_log(''season_awards'', jsonb_build_object(''season'', p_season));';
    n := (length(d) - length(replace(d, a, ''))) / length(a);
    if n <> 1 then raise exception '85: efel_season_awards · βρέθηκε % φορές', n; end if;
    execute replace(d, a, E'begin\n    perform efel_best_xi_award(''season'', p_season);\n  exception when others then perform efel_warn(''best_xi'', sqlerrm);\n  end;\n  ' || a);
  end if;
  -- διακρίσεις στην κάρτα
  d := pg_get_functiondef('public.efel_player_badges'::regproc);
  if position('xi_season' in d) = 0 then
    a := E'select player_id, club_id, ''streak'', n from streak)';
    n := (length(d) - length(replace(d, a, ''))) / length(a);
    if n <> 1 then raise exception '85: efel_player_badges · βρέθηκε % φορές', n; end if;
    b := a || E'\n  select b.player_id, b.club_id, b.badge, b.value from b\n    join roster r on r.player_id = b.player_id and r.club_id = b.club_id';
    if position(b in d) = 0 then raise exception '85: efel_player_badges · άλλο τέλος'; end if;
    execute replace(d, b, a || E'\n  select b.player_id, b.club_id, b.badge, b.value from b\n    join roster r on r.player_id = b.player_id and r.club_id = b.club_id\n'
      || E'  union all\n  select x.player_id, r.club_id, case x.kind when ''season'' then ''xi_season'' else ''xi_half'' end, x.score::int\n'
      || E'    from k, best_xi x join roster r on r.player_id = x.player_id\n'
      || E'   where (x.kind = ''season'' and x.season_no = k.sn - 1) or (x.kind = ''half'' and x.season_no = k.sn)');
  end if;
end $do$;
