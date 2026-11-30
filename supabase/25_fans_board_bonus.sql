-- efel-prod104 · Έσοδα φιλάθλων (εισιτήρια και φανέλες) σε κάθε φιλικό + πριμ στόχου διοίκησης στο τέλος της σεζόν.
-- Απόφαση Billy 30/11/2026. Ποσά σε μονάδες λίγκας (1 μονάδα = €1.000), αλλάζουν από config:
--   fan_gate_base 500 (€0,5 εκ.) + fan_gate_per10 100 (€0,1 εκ.) ανά 10 φιλάθλους, έως fan_gate_max 2000 (€2 εκ.) ανά ομάδα και φιλικό.
--   board_bonus 30000 (€30 εκ.) για κάθε σύλλογο με manager που τερματίζει εντός του στόχου της διοίκησης.
-- Φίλαθλοι = επιβεβαιωμένα φιλικά του συλλόγου (ίδιος μετρητής με τη σελίδα, μετρά και αυτό το φιλικό).
-- Τα έσοδα φιλάθλων γράφονται στο paid ως fh/fa, ώστε να μη μετρούν στα όρια πληρωμένων φιλικών (h/a).
-- Χωρίς DROP.

insert into public.config(key, value) values
  ('fan_gate_base', '500'), ('fan_gate_per10', '100'), ('fan_gate_max', '2000'), ('board_bonus', '30000')
on conflict (key) do nothing;

alter table public.season_archive add column if not exists board_target integer;
alter table public.season_archive add column if not exists board_bonus integer not null default 0;

-- Στόχος διοίκησης: κατάταξη της λίγκας με τον μέσο όρο OVR των 11 καλύτερων του ρόστερ (ισοβαθμία: μικρότερο id).
-- 1η → τίτλος · 2η–3η → θέση 3 · ως τη μέση → θέση ⌈n/2⌉ · υπόλοιποι → να μη βγει τελευταία (n-1).
CREATE OR REPLACE FUNCTION public.efel_board_target(p_club integer)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with s as (
    select c.id, coalesce((select avg(x.ovr) from (select p.ovr from roster r join players p on p.id = r.player_id
                                                   where r.club_id = c.id order by p.ovr desc limit 11) x), 0) a
      from clubs c where c.league_id = (select league_id from clubs where id = p_club)),
  r as (select id, row_number() over (order by a desc, id) rk, count(*) over () n from s)
  select case when rk <= 1 then 1 when rk <= 3 then 3 when rk <= ceil(n / 2.0) then ceil(n / 2.0)::int else (n - 1)::int end
    from r where id = p_club
$function$;
grant execute on function public.efel_board_target(integer) to authenticated;

CREATE OR REPLACE FUNCTION public.efel_fan_gate(p_club integer, p_exclude integer)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select least(cfg_int('fan_gate_max'),
               cfg_int('fan_gate_base') + cfg_int('fan_gate_per10') * ((1 + (select count(*) from friendlies
                  where status = 'final' and id <> p_exclude and p_club in (home, away)))::int / 10))
$function$;

CREATE OR REPLACE FUNCTION public.efel_friendly_pay(f friendlies)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare fee int := cfg_int('friendly_fee'); win int := cfg_int('friendly_win'); wk int := cfg_int('friendly_week_max');
        pair int := cfg_int('friendly_pair_week_max'); since timestamptz := now() - interval '7 days';
        ph int := 0; pa int := 0; npair int; nh int; na int; fh int; fa int;
begin
  perform efel_lock_clubs(array[f.home, f.away]);
  select count(*) into npair from friendlies where id <> f.id and status = 'final' and paid is not null and updated_at >= since
    and ((home = f.home and away = f.away) or (home = f.away and away = f.home)) and ((paid->>'h')::int > 0 or (paid->>'a')::int > 0);
  select count(*) into nh from friendlies where id <> f.id and status = 'final' and updated_at >= since
    and ((home = f.home and (paid->>'h')::int > 0) or (away = f.home and (paid->>'a')::int > 0));
  select count(*) into na from friendlies where id <> f.id and status = 'final' and updated_at >= since
    and ((home = f.away and (paid->>'h')::int > 0) or (away = f.away and (paid->>'a')::int > 0));
  if npair < pair then
    if nh < wk then ph := fee + case when f.hg > f.ag then win when f.hg = f.ag then win/2 else 0 end; end if;
    if na < wk then pa := fee + case when f.ag > f.hg then win when f.hg = f.ag then win/2 else 0 end; end if;
  end if;
  fh := coalesce(efel_fan_gate(f.home, f.id), 0);
  fa := coalesce(efel_fan_gate(f.away, f.id), 0);
  if ph + fh > 0 then update clubs set budget = budget + ph + fh where id = f.home; end if;
  if pa + fa > 0 then update clubs set budget = budget + pa + fa where id = f.away; end if;
  return jsonb_build_object('h', ph, 'a', pa, 'fh', fh, 'fa', fa);
end $function$;

CREATE OR REPLACE FUNCTION public.efel_end_season_core()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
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
  update config set value = to_jsonb(sn + 1) where key = 'season_no';
  update config set value = '"offseason"' where key = 'phase';
  perform efel_log('end_season', jsonb_build_object('season', sn));
end $function$;
