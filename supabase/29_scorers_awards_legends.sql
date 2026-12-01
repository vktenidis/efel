-- efel-prod115 (αποφάσεις Billy 1/12, ποσά εγκεκριμένα):
--  • Σκόρερ προαιρετικά: κάθε προπονητής δηλώνει τους δικούς του, μετράνε όταν ο αγώνας είναι τελικός.
--  • Χρυσή Μπάλα: πρώτος σκόρερ της ανθρώπινης λίγκας στη σεζόν → €25 εκ. στον σύλλογό του (ισοβαθμία: μοιράζεται).
--  • Περισσότερα ματς: αγώνες πρωταθλήματος (όχι αυτόματη κρίση) + φιλικά τελικά, πληρωμένα ή όχι → €15 εκ. + badge (ισοβαθμία: μοιράζεται).
--    Η επιστροφή συμμετοχής και η δωρεάν είσοδος στο επόμενο τουρνουά γίνονται εκτός εφαρμογής (φαίνονται στη Διαχείριση).
--  • Club legends: 3 σεζόν στον ίδιο σύλλογο, ή Χρυσή Μπάλα (από την πρώτη σεζόν).
-- Τα βραβεία μπαίνουν αυτόματα όταν κλείνει η σεζόν (trigger στο season_archive)· ο πυρήνας κλεισίματος δεν αλλάζει.
-- Ποσά σε χιλιάδες €. Ρυθμίσεις: golden_ball_bonus, most_played_bonus. Χωρίς DROP.

insert into config(key, value) values ('golden_ball_bonus', '25000'), ('most_played_bonus', '15000')
  on conflict (key) do nothing;

-- 1. Σκόρερ
create table if not exists public.match_scorers (
  id bigserial primary key,
  match_id int not null references public.matches(id) on delete cascade,
  club_id int not null,
  player_id bigint not null,
  goals int not null check (goals between 1 and 20),
  user_id uuid,
  created_at timestamptz not null default now(),
  unique (match_id, player_id)
);
create index if not exists match_scorers_player on public.match_scorers (player_id);
alter table public.match_scorers enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'match_scorers_read') then
  create policy match_scorers_read on public.match_scorers for select to anon, authenticated using (true);
end if; end $p$;
revoke insert, update, delete on public.match_scorers from anon, authenticated;
grant select on public.match_scorers to anon, authenticated;

-- p_items: [{"player": 123, "goals": 2}, …]· αντικαθιστά τους σκόρερ του συλλόγου μου σε αυτόν τον αγώνα
CREATE OR REPLACE FUNCTION public.efel_match_scorers(p_match integer, p_items jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m matches; c int := efel_my_club(); mine int; tot int := 0; it jsonb; pid bigint; g int;
begin
  if auth.uid() is null then raise exception 'Συνδέσου πρώτα.'; end if;
  select * into m from matches where id = p_match;
  if not found then raise exception 'Δεν βρέθηκε ο αγώνας.'; end if;
  if c is null or c not in (m.home, m.away) then raise exception 'Σκόρερ δηλώνει μόνο ο προπονητής των δύο ομάδων.'; end if;
  if m.status not in ('reported', 'final') or m.hg is null then raise exception 'Οι σκόρερ δηλώνονται αφού δηλωθεί το σκορ.'; end if;
  if m.season_no <> cfg_int('season_no') then raise exception 'Η σεζόν αυτού του αγώνα έχει κλείσει.'; end if;
  mine := case when c = m.home then m.hg else m.ag end;
  if jsonb_typeof(coalesce(p_items, '[]')) <> 'array' then raise exception 'Λάθος μορφή.'; end if;
  for it in select * from jsonb_array_elements(coalesce(p_items, '[]')) loop
    pid := (it->>'player')::bigint; g := coalesce((it->>'goals')::int, 0);
    if g < 1 or g > 20 then raise exception 'Λάθος αριθμός γκολ.'; end if;
    if not exists (select 1 from roster where club_id = c and player_id = pid) then raise exception 'Ο σκόρερ πρέπει να είναι στο ρόστερ σου.'; end if;
    tot := tot + g;
  end loop;
  if tot > mine then raise exception 'Δήλωσες % γκολ, αλλά η ομάδα σου έβαλε %.', tot, mine; end if;
  delete from match_scorers where match_id = p_match and club_id = c;
  insert into match_scorers(match_id, club_id, player_id, goals, user_id)
    select p_match, c, (x->>'player')::bigint, sum((x->>'goals')::int), auth.uid()
      from jsonb_array_elements(coalesce(p_items, '[]')) x group by (x->>'player')::bigint;
end $function$;

-- Πίνακας σκόρερ της σεζόν (ανθρώπινη λίγκα, μόνο τελικοί αγώνες)
CREATE OR REPLACE FUNCTION public.efel_top_scorers(p_season integer DEFAULT NULL)
 RETURNS TABLE(player_id bigint, club_id integer, goals bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select s.player_id, (array_agg(s.club_id order by m.updated_at desc))[1], sum(s.goals)
    from match_scorers s join matches m on m.id = s.match_id join leagues l on l.id = m.league_id
   where m.status = 'final' and l.kind = 'human' and m.season_no = coalesce(p_season, cfg_int('season_no'))
   group by s.player_id order by 3 desc
$function$;

-- 2. Βραβεία και legends
create table if not exists public.season_awards (
  id bigserial primary key,
  season_no int not null,
  kind text not null check (kind in ('golden_ball', 'most_played')),
  club_id int not null,
  player_id bigint,
  manager_id uuid,
  value int not null,
  amount int not null default 0,
  created_at timestamptz not null default now(),
  unique (season_no, kind, club_id)
);
alter table public.season_awards enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'season_awards_read') then
  create policy season_awards_read on public.season_awards for select to anon, authenticated using (true);
end if; end $p$;
revoke insert, update, delete on public.season_awards from anon, authenticated;
grant select on public.season_awards to anon, authenticated;

create table if not exists public.player_club_seasons (
  player_id bigint not null,
  club_id int not null,
  season_no int not null,
  primary key (player_id, club_id, season_no)
);
alter table public.player_club_seasons enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'player_club_seasons_read') then
  create policy player_club_seasons_read on public.player_club_seasons for select to anon, authenticated using (true);
end if; end $p$;
revoke insert, update, delete on public.player_club_seasons from anon, authenticated;
grant select on public.player_club_seasons to anon, authenticated;

create table if not exists public.club_legends (
  player_id bigint not null,
  club_id int not null,
  reason text not null check (reason in ('seasons', 'golden_ball')),
  season_no int not null,
  created_at timestamptz not null default now(),
  primary key (player_id, club_id)
);
alter table public.club_legends enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'club_legends_read') then
  create policy club_legends_read on public.club_legends for select to anon, authenticated using (true);
end if; end $p$;
revoke insert, update, delete on public.club_legends from anon, authenticated;
grant select on public.club_legends to anon, authenticated;

CREATE OR REPLACE FUNCTION public.efel_season_awards(p_season integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare gb int := coalesce(cfg_int('golden_ball_bonus'), 0); mp int := coalesce(cfg_int('most_played_bonus'), 0);
  top bigint; n int; share int; r record; since timestamptz; mgr uuid;
begin
  if exists (select 1 from season_awards where season_no = p_season) then return; end if;
  -- Χρυσή Μπάλα
  select max(goals) into top from efel_top_scorers(p_season);
  if coalesce(top, 0) > 0 then
    select count(distinct club_id) into n from efel_top_scorers(p_season) where goals = top;
    share := (gb / greatest(n, 1) / 500) * 500;
    for r in select t.player_id, t.club_id, t.goals, (array_agg(t.player_id) over (partition by t.club_id))[1] = t.player_id as first_of_club
               from efel_top_scorers(p_season) t where t.goals = top loop
      mgr := (select user_id from club_managers where club_id = r.club_id and ended_at is null);
      insert into season_awards(season_no, kind, club_id, player_id, manager_id, value, amount)
        values (p_season, 'golden_ball', r.club_id, r.player_id, mgr, r.goals, case when r.first_of_club then share else 0 end)
        on conflict (season_no, kind, club_id) do nothing;
      if r.first_of_club and share > 0 then
        update clubs set budget = budget + share, earned = earned + share where id = r.club_id;
        perform efel_notify(mgr, 'league', 'Χρυσή Μπάλα!', format('Ο %s είναι πρώτος σκόρερ της σεζόν με %s γκολ. Πριμ €%s εκ. στο ταμείο.',
          (select name from players where id = r.player_id), r.goals, replace(rtrim(rtrim(to_char(share / 1000.0, 'FM99990.0'), '0'), '.'), '.', ',')), '#club');
      end if;
      insert into club_legends(player_id, club_id, reason, season_no) values (r.player_id, r.club_id, 'golden_ball', p_season)
        on conflict (player_id, club_id) do nothing;
    end loop;
  end if;
  -- Περισσότερα ματς (μόνο σύλλογοι με manager)
  since := coalesce((select max(created_at) from season_archive where season_no < p_season), '-infinity'::timestamptz);
  create temp table if not exists _efel_played (club_id int, cnt int) on commit drop;
  delete from _efel_played;
  insert into _efel_played
    select c.id, (select count(*) from matches m where m.season_no = p_season and m.status = 'final' and not m.simulated and c.id in (m.home, m.away))
               + (select count(*) from friendlies f where f.status = 'final' and f.updated_at > since and c.id in (f.home, f.away))
      from clubs c where not c.is_auto and exists (select 1 from club_managers cm where cm.club_id = c.id and cm.ended_at is null);
  select max(cnt) into top from _efel_played;
  if coalesce(top, 0) > 0 then
    select count(*) into n from _efel_played where cnt = top;
    share := (mp / greatest(n, 1) / 500) * 500;
    for r in select club_id from _efel_played where cnt = top loop
      mgr := (select user_id from club_managers where club_id = r.club_id and ended_at is null);
      insert into season_awards(season_no, kind, club_id, manager_id, value, amount) values (p_season, 'most_played', r.club_id, mgr, top, share)
        on conflict (season_no, kind, club_id) do nothing;
      if share > 0 then update clubs set budget = budget + share, earned = earned + share where id = r.club_id; end if;
      perform efel_notify(mgr, 'league', 'Οι πιο δραστήριοι της σεζόν!', format('%s ματς (αγώνες και φιλικά). Πριμ €%s εκ. και badge.', top, replace(rtrim(rtrim(to_char(share / 1000.0, 'FM99990.0'), '0'), '.'), '.', ',')), '#club');
    end loop;
  end if;
  -- Σεζόν ανά παίκτη και σύλλογο· legend στις 3
  insert into player_club_seasons(player_id, club_id, season_no)
    select r2.player_id, r2.club_id, p_season from roster r2 join clubs c on c.id = r2.club_id where not c.is_auto
    on conflict do nothing;
  insert into club_legends(player_id, club_id, reason, season_no)
    select player_id, club_id, 'seasons', p_season from player_club_seasons group by player_id, club_id having count(*) >= 3
    on conflict (player_id, club_id) do nothing;
  perform efel_log('season_awards', jsonb_build_object('season', p_season));
end $function$;

CREATE OR REPLACE FUNCTION public.efel_trg_season_awards()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare sn int;
begin
  for sn in select distinct season_no from new_rows loop perform efel_season_awards(sn); end loop;
  return null;
end $function$;

do $t$ begin
  if not exists (select 1 from pg_trigger where tgname = 'efel_season_awards_trg') then
    create trigger efel_season_awards_trg after insert on public.season_archive
      referencing new table as new_rows for each statement execute function public.efel_trg_season_awards();
  end if;
end $t$;

revoke execute on function public.efel_season_awards(integer), public.efel_trg_season_awards() from public, anon, authenticated;
revoke execute on function public.efel_match_scorers(integer, jsonb), public.efel_top_scorers(integer) from public, anon;
grant execute on function public.efel_match_scorers(integer, jsonb) to authenticated;
grant execute on function public.efel_top_scorers(integer) to anon, authenticated;
