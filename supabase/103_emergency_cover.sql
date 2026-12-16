-- EFEL · 103 · Έκτακτος παίκτης για να καλυφθεί το ελάχιστο θέσης (Billy 16/12, μετά από τον Μάνο/PAOK)
-- Όταν μια πώληση, ανταλλαγή ή αποδοχή πρότασης κόβεται επειδή ο σύλλογος θα έπεφτε κάτω από το ελάχιστο μιας θέσης
-- (min_zone, μετρώντας και τις προσυμφωνίες), ο manager μπορεί να πάρει αμέσως έναν παίκτη χαμηλού rating από τη λίστα
-- έκτακτης ανάγκης για config.emergency_cover_fee (5.000 = 5 εκ. €), ακόμα και με κλειστή αγορά.
insert into config(key, value) values ('emergency_cover_fee', '5000'::jsonb) on conflict (key) do nothing;

-- Πόσους έχει ο σύλλογος σε μια θέση αν ολοκληρωθούν οι προσυμφωνίες του (όπως μετρά το efel_min_check)
create or replace function public.efel_zone_after_agreed(c int, z text) returns int
language sql stable security definer set search_path to 'public' as $function$
  with outs as (
    select player_id as pid from offers where status = 'agreed' and to_club = c
    union select swap_player from offers where status = 'agreed' and from_club = c and swap_player is not null),
  ins as (
    select player_id as pid from offers where status = 'agreed' and from_club = c
    union select swap_player from offers where status = 'agreed' and to_club = c and swap_player is not null)
  select count(*)::int from (
    select r.player_id from roster r join players p on p.id = r.player_id
     where r.club_id = c and grp(p.pos) = z and r.player_id not in (select pid from outs)
    union
    select p.id from players p where p.id in (select pid from ins) and grp(p.pos) = z) t $function$;

create or replace function public.efel_emergency_cover(p_zone text, p_n int default 1) returns text
language plpgsql security definer set search_path to 'public' as $function$
declare c int := efel_require_club(); fee int := coalesce(cfg_int('emergency_cover_fee'), 5000); n int := least(greatest(coalesce(p_n, 1), 1), 3);
        mz int; have int; pid bigint; names text[] := '{}'; i int; zn text;
begin
  perform efel_lock_clubs(array[c]);
  if coalesce((select is_auto from clubs where id = c), true) then raise exception 'Μόνο για συλλόγους με manager.'; end if;
  if (cfg('phase') #>> '{}') <> 'season' then raise exception 'Ο έκτακτος παίκτης υπάρχει μόνο μέσα στη σεζόν.'; end if;
  if p_zone not in ('GK', 'DEF', 'MID', 'FWD') then raise exception 'Άγνωστη θέση.'; end if;
  zn := case p_zone when 'GK' then 'τερματοφύλακα' when 'DEF' then 'αμυντικό' when 'MID' then 'μέσο' else 'επιθετικό' end;
  mz := coalesce((cfg('min_zone') ->> p_zone)::int, 0);
  have := efel_zone_after_agreed(c, p_zone);
  if have > mz then
    raise exception 'Έχεις αρκετούς στη θέση (% με ελάχιστο %): ο έκτακτος παίκτης είναι μόνο για όταν το όριο σε σταματά.', have, mz; end if;
  if (select budget from clubs where id = c) < fee * n then
    raise exception 'Ο έκτακτος παίκτης κοστίζει % και το ταμείο δεν φτάνει.', efel_money_short(fee * n); end if;
  for i in 1..n loop
    if (select count(*) from roster where club_id = c) >= cfg_int('max_roster') then raise exception 'Το ρόστερ είναι γεμάτο (% παίκτες).', cfg_int('max_roster'); end if;
    if (select count(*) from roster r join players p on p.id = r.player_id where r.club_id = c and grp(p.pos) = p_zone) >= coalesce((cfg('quota') ->> p_zone)::int, 99) then
      raise exception 'Έφτασες το όριο θέσης (%).', cfg('quota') ->> p_zone; end if;
    pid := null;
    select x.player_id into pid from efel_emergency_list() x where x.zone = p_zone limit 1;
    if pid is null then raise exception 'Δεν υπάρχει διαθέσιμος έκτακτος %. Γράψε στη διοργάνωση.', zn; end if;
    perform efel_acquire(c, pid, fee, 'emergency');
    update clubs set budget = budget - fee where id = c;
    perform efel_news('buy', jsonb_build_object('club', c, 'player', pid, 'price', fee, 'emergency', true, 'loan', false, 'auto', false));
    perform efel_log('emergency_cover', jsonb_build_object('club', c, 'player', pid, 'zone', p_zone, 'fee', fee));
    names := names || (select name from players where id = pid);
  end loop;
  return array_to_string(names, ', ');
end $function$;
revoke all on function public.efel_emergency_cover(text, int) from public, anon;
grant execute on function public.efel_emergency_cover(text, int) to authenticated;
