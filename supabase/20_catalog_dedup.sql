-- efel-prod94: απόφαση Billy (30/11) για τον κατάλογο.
-- 1) Διπλές κάρτες: ίδιος ποδοσφαιριστής (ίδια ταυτότητα id mod 2^24 και ίδιο όνομα) → μένει μία.
--    Προτεραιότητα: με τιμή GP, μετά το μεγαλύτερο OVR, μετά το βασικό id. Αφαιρούνται 1.109 κάρτες.
--    Οι δοκιμαστικές αναφορές τους (ρόστερ, προτάσεις, συμμετοχές) αντιγράφονται πρώτα στο efel_backup.
-- 2) Κάρτα χωρίς τιμή GP με OVR από το όριο του καταλόγου και πάνω δεν αγοράζεται ως να οριστεί τιμή.
do $do$
declare stamp text := to_char(clock_timestamp() at time zone 'Europe/Athens', 'YYYYMMDD_HH24MISS');
begin
  create temp table dup_ids on commit drop as
  with p as (select id, name, ovr, coalesce(gp,0) g, (id % 16777216) ident from players),
       r as (select id, row_number() over (partition by ident, name order by (g>0) desc, ovr desc, (id < 16777216) desc, id) rn from p)
  select id from r where rn > 1;
  execute format('create table efel_backup.%I as select * from public.players where id in (select id from dup_ids)', 'players_dups_' || stamp);
  execute format('create table efel_backup.%I as select * from public.roster where player_id in (select id from dup_ids)', 'roster_dups_' || stamp);
  execute format('create table efel_backup.%I as select * from public.offers where player_id in (select id from dup_ids) or swap_player in (select id from dup_ids)', 'offers_dups_' || stamp);
  execute format('create table efel_backup.%I as select * from public.appearances where player_id in (select id from dup_ids)', 'appearances_dups_' || stamp);
  delete from appearances where player_id in (select id from dup_ids);
  delete from offers where player_id in (select id from dup_ids) or swap_player in (select id from dup_ids);
  delete from bids where player_id in (select id from dup_ids);
  delete from roster where player_id in (select id from dup_ids);
  update scout_requests set player_id = null where player_id in (select id from dup_ids);
  delete from players where id in (select id from dup_ids);
  perform efel_log('catalog_dedup', jsonb_build_object('removed', (select count(*) from dup_ids), 'backup', stamp));
end $do$;

CREATE OR REPLACE FUNCTION public.efel_check_add(c integer, pid bigint, cost bigint, minus bigint DEFAULT NULL::bigint)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n int; ng int; g text; q int; bud bigint; pgp int; povr int; maxr int := cfg_int('max_roster'); minp int := cfg_int('min_price'); rt int := efel_reserve_to();
begin
  select grp(pos), gp, ovr into g, pgp, povr from players where id = pid;
  -- κάρτα χωρίς τιμή GP (πάνω από το όριο του καταλόγου) δεν διατίθεται μέχρι να οριστεί τιμή
  if coalesce(pgp, 0) = 0 and povr >= coalesce(cfg_int('catalog_min_ovr'), 0)
     and not exists (select 1 from players where id = pid and discovered_by is not null) then
    return 'Η κάρτα δεν έχει ακόμα τιμή GP και δεν διατίθεται στη λίγκα.';
  end if;
  select count(*) into n from roster where club_id = c and player_id is distinct from minus;
  select count(*) into ng from roster r join players p on p.id = r.player_id
    where r.club_id = c and grp(p.pos) = g and r.player_id is distinct from minus;
  q := (cfg('quota') ->> g)::int;
  select budget into bud from clubs where id = c;
  if n >= maxr then return 'Το ρόστερ είναι γεμάτο.'; end if;
  if ng >= q then return format('Έφτασες το όριο θέσης (%s: %s).', g, q); end if;
  if bud < cost then return format('Δεν σου φτάνουν τα χρήματα: χρειάζεσαι %s GP, έχεις %s GP.', efel_fmt(cost), efel_fmt(bud)); end if;
  if bud - cost < greatest(0, rt - n - 1) * minp then
    return format('Πρέπει να μείνουν %s GP για να φτάσεις τους %s παίκτες (%s GP για κάθε κενή θέση).',
                  efel_fmt(greatest(0, rt - n - 1) * minp), rt, efel_fmt(minp));
  end if;
  return '';
end $function$;
