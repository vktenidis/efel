-- efel-prod148 (Billy 2/12, εγκρίθηκε το έγγραφο «Προτάσεις σχεδιασμού»): δεύτερη κατηγορία και υποβιβασμός.
-- Η EFEL Europa γίνεται EFEL Championship (δεύτερη κατηγορία της Premier). Στο κλείσιμο κάθε σεζόν ο τελευταίος της Premier
-- πέφτει (με το ρόστερ του, ως αυτόματος) και ο πρωταθλητής της Championship ανεβαίνει. Ο manager του τελευταίου μένει
-- στην Premier και αναλαμβάνει τον σύλλογο που ανέβηκε: το ρόστερ του και budget €200 εκ. Μέσα στην εκτός σεζόν μπορεί να
-- πάρει μαζί του έως 3 παίκτες του παλιού του ρόστερ πληρώνοντας το 50% της αξίας τους στον παλιό σύλλογο.
-- Ιστορικό: club_managers.end_reason = 'relegated', news 'relegation'. Ρυθμίσεις: relegation (true), second_league, promoted_budget,
-- relegation_carry, relegation_carry_pct. Χωρίς DROP· αλλάζει μόνο το όνομα της λίγκας 2.

insert into config(key, value) values ('relegation', 'true'::jsonb), ('second_league', '2'::jsonb), ('promoted_budget', '200000'::jsonb),
  ('relegation_carry', '3'::jsonb), ('relegation_carry_pct', '50'::jsonb)
on conflict (key) do nothing;
update leagues set name = 'EFEL Championship' where id = (select (value #>> '{}')::int from config where key = 'second_league') and name = 'EFEL Europa';

create table if not exists public.relegation_moves (
  id bigserial primary key,
  season_no int not null,
  user_id uuid not null,
  from_club int not null references clubs(id),
  to_club int not null references clubs(id),
  picks_left int not null,
  picked bigint[] not null default '{}',
  created_at timestamptz not null default now()
);
alter table public.relegation_moves enable row level security;
drop policy if exists relegation_moves_read on public.relegation_moves;
create policy relegation_moves_read on public.relegation_moves for select using (true);
revoke insert, update, delete on public.relegation_moves from anon, authenticated;

create or replace function public.efel_relegate(sn int) returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare hl int; l2 int := cfg_int('second_league'); rel int; pro int; mgr uuid; res jsonb := '{}';
begin
  if not coalesce((cfg('relegation') #>> '{}')::boolean, false) or l2 is null then return res; end if;
  select id into hl from leagues where kind = 'human' order by id limit 1;
  select club_id into rel from season_archive where season_no = sn and league_id = hl order by position desc limit 1;
  select club_id into pro from season_archive where season_no = sn and league_id = l2 and position = 1;
  if rel is null or pro is null then return res; end if;
  select user_id into mgr from club_managers where club_id = rel and ended_at is null order by started_at desc limit 1;
  -- αλλαγή κατηγορίας
  update clubs set league_id = l2, is_auto = true, status = 'active' where id = rel;
  update clubs set league_id = hl where id = pro;
  if mgr is not null then
    update club_managers set ended_at = now(), end_reason = 'relegated' where club_id = rel and ended_at is null;
    insert into club_managers(club_id, user_id, started_at) values (pro, mgr, now());
    update clubs set is_auto = false, status = 'active', budget = coalesce(cfg_int('promoted_budget'), 200000) where id = pro;
    update roster set activation = 'pending', activation_deadline = now() + make_interval(hours => cfg_int('activation_hours')::int)
      where club_id = pro and activation = 'active';
    insert into relegation_moves(season_no, user_id, from_club, to_club, picks_left)
      values (sn, mgr, rel, pro, coalesce(cfg_int('relegation_carry'), 3));
    perform efel_notify(mgr, 'league', 'Υποβιβασμός και νέος σύλλογος',
      format('Η %s έπεσε στην Championship. Αναλαμβάνεις την %s που ανέβηκε. Μπορείς να πάρεις μαζί σου έως %s παίκτες στο %s%% της αξίας τους.',
        (select name from clubs where id = rel), (select name from clubs where id = pro), coalesce(cfg_int('relegation_carry'), 3), coalesce(cfg_int('relegation_carry_pct'), 50)), '#club');
  else
    update clubs set is_auto = true where id = pro;
  end if;
  perform efel_news('relegation', jsonb_build_object('season', sn, 'down', rel, 'up', pro, 'manager', mgr), hl);
  return jsonb_build_object('down', rel, 'up', pro, 'manager', mgr);
end $function$;

create or replace function public.efel_relegation_pick(p_player bigint) returns void language plpgsql security definer set search_path to 'public' as $function$
declare m relegation_moves; r roster; cost int; e text; pct int := coalesce(cfg_int('relegation_carry_pct'), 50);
begin
  select * into m from relegation_moves where user_id = auth.uid() and picks_left > 0 order by id desc limit 1 for update;
  if not found then raise exception 'Δεν έχεις παίκτες να πάρεις από τον παλιό σύλλογο.'; end if;
  if (cfg('phase') #>> '{}') <> 'offseason' then raise exception 'Οι παίκτες του παλιού συλλόγου έρχονται μόνο στην εκτός σεζόν.'; end if;
  if not exists (select 1 from club_managers where club_id = m.to_club and user_id = auth.uid() and ended_at is null) then
    raise exception 'Δεν είσαι πια manager του συλλόγου που ανέβηκε.'; end if;
  perform efel_lock_clubs(array[m.from_club, m.to_club]);
  select * into r from roster where player_id = p_player and club_id = m.from_club for update;
  if not found then raise exception 'Ο παίκτης δεν είναι πια στον παλιό σου σύλλογο.'; end if;
  cost := ceil((select price from players where id = p_player) * pct / 100.0);
  e := efel_check_add(m.to_club, p_player, cost); if e <> '' then raise exception '%', e; end if;
  update roster set club_id = m.to_club, paid = cost, via = 'relegation', acquired_at = now() where player_id = p_player;
  update clubs set budget = budget - cost where id = m.to_club;
  update clubs set budget = budget + cost where id = m.from_club;
  update relegation_moves set picks_left = picks_left - 1, picked = picked || p_player where id = m.id;
  perform efel_news('transfer', jsonb_build_object('player', p_player, 'from', m.from_club, 'to', m.to_club, 'gp', cost, 'relegation', true));
end $function$;
revoke execute on function public.efel_relegate(int) from public, anon, authenticated;
revoke execute on function public.efel_relegation_pick(bigint) from public, anon;
grant execute on function public.efel_relegation_pick(bigint) to authenticated;

-- κλείσιμο σεζόν: ίδιο με πριν + υποβιβασμός μετά τις λήξεις συμβολαίων
CREATE OR REPLACE FUNCTION public.efel_end_season_core()
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare lg record; s record; i int; pz jsonb := cfg('prizes'); sn int := cfg_int('season_no'); amt int;
        bb int := coalesce(cfg_int('board_bonus'), 0); tg int; mgr uuid;
begin
  if exists (select 1 from season_archive where season_no = sn) then raise exception 'Η σεζόν έχει ήδη κλείσει.'; end if;
  for lg in select * from leagues loop
    i := 0;
    for s in select * from efel_standings(lg.id, sn) loop
      i := i + 1; amt := coalesce((pz ->> (i-1))::int, 0);
      mgr := (select user_id from club_managers where club_id = s.club_id and ended_at is null);
      tg := efel_board_target(s.club_id);
      insert into season_archive(season_no, club_id, league_id, position, points, w, d, l, gf, ga, prize, manager_id, board_target, board_bonus)
      values (sn, s.club_id, lg.id, i, s.pts, s.w, s.d, s.l, s.gf, s.ga, amt, mgr, tg,
              case when mgr is not null and tg is not null and i <= tg then bb else 0 end);
      if mgr is not null and tg is not null and i <= tg and bb > 0 then
        amt := amt + bb;
        perform efel_notify(mgr, 'league', 'Πιάσατε τον στόχο της διοίκησης!', format('Πριμ €%s εκ. στο ταμείο.', bb / 1000), '#club');
      end if;
      update clubs set budget = budget + amt, earned = earned + amt where id = s.club_id;
    end loop;
    perform efel_news('season_end', jsonb_build_object('season', sn, 'league', lg.id,
      'champion', (select club_id from season_archive where season_no=sn and league_id=lg.id and position=1)), lg.id);
  end loop;
  perform efel_expire_contracts(sn);
  begin
    perform efel_relegate(sn);
  exception when others then raise warning 'relegation: %', sqlerrm;
  end;
  update config set value = to_jsonb(sn + 1) where key = 'season_no';
  update config set value = '"offseason"' where key = 'phase';
  perform efel_log('end_season', jsonb_build_object('season', sn));
end $function$;
