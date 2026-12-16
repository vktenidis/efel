-- EFEL · 100 · Κύπελλο EFEL: σκόρερ, κατάταξη, φόντο, κλήρωση με δοσμένη σειρά (αποφάσεις Billy 16/12)
-- · Χωρίς προθεσμίες: κάθε ζευγάρι παίζεται όποτε το κανονίσουν οι δύο (δεν αλλάζει κάτι στη βάση).
-- · Σκόρερ: κάθε προπονητής δηλώνει τους δικούς του, όπως στο πρωτάθλημα. Μετράνε γκολ κανονικού χρόνου και παράτασης,
--   όχι τα πέναλτι της διαδικασίας. Δική τους κατάταξη (efel_cup_top_scorers), δεν μετράνε στο πρωτάθλημα ούτε στη φόρμα.
-- · Φόντο «Σκόρερ Κυπέλλου» (cupboot) στον πρώτο σκόρερ (ισοβαθμία: όλοι), όσο είναι στον σύλλογο που σκόραρε.
-- · efel_admin_cup_draw(p_order): προαιρετική σειρά 8 συλλόγων (1-2, 3-4, 5-6, 7-8), για να ταιριάζει η κλήρωση με το βίντεο.
create table if not exists public.cup_scorers (
  tie_id int not null references public.cup_ties(id) on delete cascade,
  club_id int not null,
  player_id bigint not null,
  goals int not null check (goals between 1 and 30),
  user_id uuid,
  created_at timestamptz not null default now(),
  primary key (tie_id, club_id, player_id));
alter table public.cup_scorers enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'cup_scorers' and policyname = 'cup_scorers_read') then
  create policy cup_scorers_read on public.cup_scorers for select to anon, authenticated using (true); end if; end $p$;
grant select on public.cup_scorers to anon, authenticated;

create or replace function public.efel_cup_scorers(p_tie int, p_items jsonb) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare t cup_ties; c int := efel_my_club(); mine int; tot int := 0; it jsonb; pid bigint; g int;
begin
  if auth.uid() is null then raise exception 'Συνδέσου πρώτα.'; end if;
  select * into t from cup_ties where id = p_tie;
  if not found then raise exception 'Δεν βρέθηκε ο αγώνας Κυπέλλου.'; end if;
  if c is null or c not in (t.home, t.away) then raise exception 'Σκόρερ δηλώνει μόνο ο προπονητής των δύο ομάδων.'; end if;
  if t.status not in ('reported', 'final') or t.hg is null then raise exception 'Οι σκόρερ δηλώνονται αφού δηλωθεί το σκορ.'; end if;
  if t.season_no <> cfg_int('season_no') then raise exception 'Η σεζόν αυτού του αγώνα έχει κλείσει.'; end if;
  mine := case when c = t.home then t.hg else t.ag end;
  if jsonb_typeof(coalesce(p_items, '[]')) <> 'array' then raise exception 'Λάθος μορφή.'; end if;
  for it in select * from jsonb_array_elements(coalesce(p_items, '[]')) loop
    pid := (it->>'player')::bigint; g := coalesce((it->>'goals')::int, 0);
    if g < 1 or g > 30 then raise exception 'Λάθος αριθμός γκολ.'; end if;
    if not exists (select 1 from roster where club_id = c and player_id = pid) then raise exception 'Ο σκόρερ πρέπει να είναι στο ρόστερ σου.'; end if;
    tot := tot + g;
  end loop;
  if tot > mine then raise exception 'Δήλωσες % γκολ, αλλά η ομάδα σου έβαλε % (τα πέναλτι της διαδικασίας δεν μετράνε).', tot, mine; end if;
  delete from cup_scorers where tie_id = p_tie and club_id = c;
  insert into cup_scorers(tie_id, club_id, player_id, goals, user_id)
    select p_tie, c, (x->>'player')::bigint, sum((x->>'goals')::int), auth.uid()
      from jsonb_array_elements(coalesce(p_items, '[]')) x group by (x->>'player')::bigint;
  perform efel_log('cup_scorers', jsonb_build_object('tie', p_tie, 'items', p_items));
end $function$;
revoke all on function public.efel_cup_scorers(int, jsonb) from public, anon;
grant execute on function public.efel_cup_scorers(int, jsonb) to authenticated;

create or replace function public.efel_cup_top_scorers(p_season int default null)
returns table(player_id bigint, club_id int, goals int)
language sql stable security definer set search_path to 'public' as $function$
  select s.player_id, (array_agg(s.club_id order by t.updated_at desc))[1], sum(s.goals)::int
    from cup_scorers s join cup_ties t on t.id = s.tie_id
   where t.status = 'final' and t.season_no = coalesce(p_season, cfg_int('season_no'))
   group by s.player_id order by 3 desc $function$;
grant execute on function public.efel_cup_top_scorers(int) to anon, authenticated;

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
  cupg as (
    select s.player_id, s.club_id, sum(s.goals)::int as g
      from k, cup_scorers s join cup_ties t on t.id = s.tie_id
     where t.season_no = k.sn and t.status = 'final' group by s.player_id, s.club_id),
  b as (
    select a.player_id, a.club_id, 'golden_ball'::text as badge, a.value
      from k, season_awards a where a.kind = 'golden_ball' and a.season_no = k.sn - 1 and a.player_id is not null
    union all
    select player_id, club_id, kind || case dr when 1 then '' else dr::text end, v from medal where dr <= 3
    union all
    select player_id, club_id, 'transfer', amount from saga where amount = (select max(amount) from saga)
    union all
    select player_id, club_id, 'streak', n from streak
    union all
    select player_id, club_id, 'cupboot', g from cupg where g > 0 and g = (select max(g) from cupg))
  select b.player_id, b.club_id, b.badge, b.value from b
    join roster r on r.player_id = b.player_id and r.club_id = b.club_id
  union all
  select x.player_id, r.club_id, case x.kind when 'season' then 'xi_season' else 'xi_half' end, x.score::int
    from k, best_xi x join roster r on r.player_id = x.player_id
   where (x.kind = 'season' and x.season_no = k.sn - 1) or (x.kind = 'half' and x.season_no = k.sn)
$function$;

drop function if exists public.efel_admin_cup_draw();
create or replace function public.efel_admin_cup_draw(p_order int[] default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $function$
declare sn int := cfg_int('season_no'); ids int[]; i int; txt text := '';
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  perform pg_advisory_xact_lock(hashtext('efel_cup'));
  if exists (select 1 from cup_ties where season_no = sn) then raise exception 'Η κλήρωση του Κυπέλλου έχει ήδη γίνει για αυτή τη σεζόν.'; end if;
  select array_agg(c.id order by random()) into ids
    from clubs c join leagues l on l.id = c.league_id where l.kind = 'human';
  if coalesce(array_length(ids, 1), 0) <> 8 then
    raise exception 'Το Κύπελλο θέλει ακριβώς 8 συλλόγους στην ανθρώπινη λίγκα (βρέθηκαν %).', coalesce(array_length(ids, 1), 0);
  end if;
  if p_order is not null then
    if array_length(p_order, 1) <> 8 or (select count(distinct x) from unnest(p_order) x) <> 8
       or exists (select 1 from unnest(p_order) x where x <> all(ids)) then
      raise exception 'Η σειρά της κλήρωσης πρέπει να έχει και τους 8 συλλόγους της λίγκας από μία φορά.'; end if;
    ids := p_order;
  end if;
  for i in 1..4 loop
    insert into cup_ties(season_no, round, slot, home, away, status) values (sn, 1, i, ids[2*i-1], ids[2*i], 'open');
    txt := txt || case when i > 1 then ' · ' else '' end
        || (select name from clubs where id = ids[2*i-1]) || ' – ' || (select name from clubs where id = ids[2*i]);
  end loop;
  insert into cup_ties(season_no, round, slot) values (sn, 2, 1), (sn, 2, 2), (sn, 3, 1);
  perform efel_news('note', jsonb_build_object('text', 'Κλήρωση Κυπέλλου EFEL. Προημιτελικοί: ' || txt || '.', 'cup', true));
  perform efel_notify_all('league', 'Κλήρωση Κυπέλλου EFEL', 'Προημιτελικοί: ' || txt || '. Μονός αγώνας, χωρίς προθεσμία: παίζεται όποτε το κανονίσετε.', '#matches', 'cup_draw:' || sn);
  perform efel_log('cup_draw', jsonb_build_object('season', sn, 'order', to_jsonb(ids), 'given', p_order is not null));
  return jsonb_build_object('season', sn, 'ties', 4);
end $function$;
revoke all on function public.efel_admin_cup_draw(int[]) from public, anon;
grant execute on function public.efel_admin_cup_draw(int[]) to authenticated;
