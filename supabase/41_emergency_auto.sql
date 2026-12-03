-- efel-prod154: λίστα έκτακτης ανάγκης αυτόματα (απόφαση Billy 3/12/2026).
-- Όταν ένας σύλλογος με manager μένει κάτω από την αποστολή (23 και ελάχιστα θέσεων) με κλειστή μεταγραφική:
--   1) ο manager ειδοποιείται και έχει emergency_auto_hours (24) ώρες να συμπληρώσει μόνος του,
--   2) μετά μπαίνουν αυτόματα παίκτες της λίστας, πρώτα στη θέση που λείπει, ώσπου να φτάσει την αποστολή,
--   3) κάθε παίκτης χρεώνεται την κατώτατη τιμή· αν δεν φτάνουν τα χρήματα δεν χρεώνεται και μπαίνει δανεικός:
--      δεν πουλιέται, δεν αποδεσμεύεται, και φεύγει μόνος του όταν ανοίξει η μεταγραφική, χωρίς χρήματα για τον manager.
-- Ίδιος κανόνας χρέωσης και στη χειροκίνητη υπογραφή από τη λίστα.

alter table public.clubs add column if not exists squad_short_since timestamptz;
insert into config(key, value) values ('emergency_auto_hours', '24') on conflict (key) do update set value = excluded.value;

-- Σύντομη περιγραφή του κενού, π.χ. «21/23 παίκτες · τερματοφύλακες 1/2».
CREATE OR REPLACE FUNCTION public.efel_squad_gap(c integer)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select concat_ws(' · ',
    (select case when count(*) < coalesce(cfg_int('match_squad_min'), 0) then count(*) || '/' || cfg_int('match_squad_min') || ' παίκτες' end
       from roster where club_id = c),
    (select string_agg(case v.g when 'GK' then 'τερματοφύλακες' when 'DEF' then 'αμυντικοί' when 'MID' then 'μέσοι' else 'επιθετικοί' end
                       || ' ' || x.have || '/' || x.need, ' · ' order by v.o)
       from (values ('GK',1),('DEF',2),('MID',3),('FWD',4)) v(g, o)
       cross join lateral (select (select count(*) from roster r join players p on p.id = r.player_id where r.club_id = c and grp(p.pos) = v.g) as have,
                                  coalesce((cfg('min_zone') ->> v.g)::int, 0) as need) x
      where x.have < x.need)) $function$;

-- Επόμενη θέση που πρέπει να συμπληρωθεί για την αποστολή (null αν ο σύλλογος είναι πλήρης).
CREATE OR REPLACE FUNCTION public.efel_emergency_zone(c integer)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare need int := coalesce(cfg_int('match_squad_min'), 0); mz jsonb := coalesce(cfg('min_zone'), '{}'::jsonb); q jsonb := cfg('quota');
        n int; z text;
begin
  select count(*) into n from roster where club_id = c;
  -- πρώτα όποια θέση είναι κάτω από το ελάχιστο
  select g into z from (values ('GK',1),('DEF',2),('MID',3),('FWD',4)) v(g, o)
   where (select count(*) from roster r join players p on p.id = r.player_id where r.club_id = c and grp(p.pos) = v.g)
         < coalesce((mz->>v.g)::int, 0)
   order by o limit 1;
  if z is not null then return z; end if;
  if n >= need then return null; end if;
  -- μετά η θέση με τη μικρότερη πλεονάζουσα κάλυψη, όπου υπάρχει χώρος (όχι τερματοφύλακας πέρα από το όριο)
  select g into z from (
    select v.g, v.o, (select count(*) from roster r join players p on p.id = r.player_id where r.club_id = c and grp(p.pos) = v.g) as have
      from (values ('MID',1),('DEF',2),('FWD',3),('GK',4)) v(g, o)) t
   where t.have < coalesce((q->>t.g)::int, 99)
   order by t.have - coalesce((mz->>t.g)::int, 0), t.o limit 1;
  return z;
end $function$;

-- Προσθήκη παίκτη της λίστας: χρέωση στην κατώτατη τιμή ή δανεικός χωρίς χρέωση. Επιστρέφει 'charged' ή 'loan'.
CREATE OR REPLACE FUNCTION public.efel_emergency_add(c integer, pid bigint, p_auto boolean)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare minp int := cfg_int('min_price'); z text; have int; n int; bud bigint; loan boolean;
begin
  select grp(pos) into z from players where id = pid;
  select count(*) into n from roster where club_id = c;
  select count(*) into have from roster r join players p on p.id = r.player_id where r.club_id = c and grp(p.pos) = z;
  if n >= cfg_int('max_roster') then raise exception 'Το ρόστερ είναι γεμάτο.'; end if;
  if have >= coalesce((cfg('quota') ->> z)::int, 99) then raise exception 'Έφτασες το όριο θέσης (%: %).', z, cfg('quota') ->> z; end if;
  if exists (select 1 from roster where player_id = pid) then raise exception 'Ο παίκτης ανήκει ήδη σε σύλλογο.'; end if;
  select budget into bud from clubs where id = c;
  loan := bud < minp;
  perform efel_acquire(c, pid, case when loan then 0 else minp end, case when loan then 'emergency_loan' else 'emergency' end);
  if not loan then update clubs set budget = budget - minp where id = c; end if;
  perform efel_news('buy', jsonb_build_object('club', c, 'player', pid, 'price', case when loan then 0 else minp end,
    'emergency', true, 'loan', loan, 'auto', p_auto));
  perform efel_log(case when p_auto then 'emergency_auto' else 'emergency_sign' end,
    jsonb_build_object('club', c, 'player', pid, 'price', case when loan then 0 else minp end, 'loan', loan));
  return case when loan then 'loan' else 'charged' end;
end $function$;

CREATE OR REPLACE FUNCTION public.efel_emergency_sign(p_player bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); need int := coalesce(cfg_int('match_squad_min'), 0);
        n int; z text; short text[] := '{}'; names text[] := '{}'; zz text; zn int; have int;
begin
  perform efel_lock_clubs(array[c]);
  if coalesce((select is_auto from clubs where id = c), true) then raise exception 'Μόνο για συλλόγους με manager.'; end if;
  if (cfg('phase') #>> '{}') <> 'season' then raise exception 'Η λίστα έκτακτης ανάγκης ισχύει μόνο μέσα στη σεζόν.'; end if;
  if efel_squad_short(c) = '' then
    raise exception 'Η αποστολή σου είναι πλήρης: η λίστα έκτακτης ανάγκης είναι μόνο για να φτάσεις τους % παίκτες και τα ελάχιστα ανά θέση.', need;
  end if;
  if coalesce((cfg('window_open') #>> '{}')::boolean, false) or efel_late_until(c) is not null then
    raise exception 'Μπορείς να πάρεις παίκτη κανονικά από την Αγορά: η λίστα έκτακτης ανάγκης είναι για όταν η μεταγραφική είναι κλειστή.';
  end if;
  perform 1 from players where id = p_player for update;
  if not exists (select 1 from efel_emergency_list() x where x.player_id = p_player) then
    raise exception 'Ο παίκτης δεν είναι πια στη λίστα έκτακτης ανάγκης. Ανανέωσε τη σελίδα.';
  end if;
  select grp(pos) into z from players where id = p_player;
  for zz, zn in select key, value::int from jsonb_each_text(coalesce(cfg('min_zone'), '{}'::jsonb)) loop
    select count(*) into have from roster r join players p on p.id = r.player_id where r.club_id = c and grp(p.pos) = zz;
    if have < zn then
      short := short || zz;
      names := names || case zz when 'GK' then 'τερματοφύλακες' when 'DEF' then 'αμυντικούς' when 'MID' then 'μέσους' else 'επιθετικούς' end;
    end if;
  end loop;
  if cardinality(short) > 0 and not z = any(short) then
    raise exception 'Πρώτα συμπλήρωσε τη θέση που σου λείπει: %.', array_to_string(names, ', ');
  end if;
  perform efel_emergency_add(c, p_player, false);
  if efel_squad_short(c) = '' then update clubs set squad_short_since = null where id = c; end if;
end $function$;

-- Κάθε tick: προειδοποίηση και, μετά την προθεσμία, αυτόματη συμπλήρωση.
CREATE OR REPLACE FUNCTION public.efel_emergency_auto()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; z text; pid bigint; k int := 0; hrs int := coalesce(cfg_int('emergency_auto_hours'), 24);
        added text[]; loans int; res text; i int; why text;
begin
  if (cfg('phase') #>> '{}') <> 'season' or coalesce(cfg_int('match_squad_min'), 0) <= 0 then return 0; end if;
  for r in select c.id, c.squad_short_since, cm.user_id from clubs c
             join club_managers cm on cm.club_id = c.id and cm.ended_at is null
            where not c.is_auto order by c.id loop
    why := efel_squad_short(r.id);
    if why = '' or coalesce((cfg('window_open') #>> '{}')::boolean, false) or efel_late_until(r.id) is not null then
      if r.squad_short_since is not null then update clubs set squad_short_since = null where id = r.id; end if;
      continue;
    end if;
    if r.squad_short_since is null then
      update clubs set squad_short_since = now() where id = r.id;
      perform efel_notify(r.user_id, 'league', 'Λείπουν παίκτες για αγώνα',
        format('Αποστολή: %s. Χωρίς αυτήν δεν δηλώνεις σκορ. Αν δεν συμπληρώσεις ως %s, μπαίνουν αυτόματα παίκτες έκτακτης ανάγκης.',
               efel_squad_gap(r.id), to_char((now() + make_interval(hours => hrs)) at time zone 'Europe/Athens', 'DD/MM HH24:MI')),
        '#market', 'squad:' || r.id || ':' || to_char(now(), 'YYYYMMDDHH24MI'));
      continue;
    end if;
    if r.squad_short_since + make_interval(hours => hrs) > now() then continue; end if;

    perform efel_lock_clubs(array[r.id]);
    added := '{}'; loans := 0;
    for i in 1..30 loop
      z := efel_emergency_zone(r.id);
      exit when z is null;
      pid := null;
      select x.player_id into pid from efel_emergency_list() x where x.zone = z limit 1;
      exit when pid is null;
      res := efel_emergency_add(r.id, pid, true);
      added := added || (select name from players where id = pid);
      if res = 'loan' then loans := loans + 1; end if;
    end loop;
    if cardinality(added) > 0 then
      k := k + 1;
      perform efel_notify(r.user_id, 'league', 'Μπήκαν παίκτες έκτακτης ανάγκης',
        array_to_string(added, ', ') || '.' ||
        case when loans = 1 then ' 1 χωρίς χρέωση (δανεικός): φεύγει όταν ανοίξει η μεταγραφική.' when loans > 1 then format(' %s χωρίς χρέωση (δανεικοί): φεύγουν όταν ανοίξει η μεταγραφική.', loans) else '' end ||
        case when loans = 0 then format(' Χρέωση €%s εκ. ο καθένας.', cfg_int('min_price') / 1000)
             when cardinality(added) > loans then format(' Οι υπόλοιποι χρεώθηκαν €%s εκ. ο καθένας.', cfg_int('min_price') / 1000) else '' end,
        '#club', 'squadauto:' || r.id || ':' || to_char(now(), 'YYYYMMDDHH24MI'));
    end if;
    -- αν έμεινε ακόμα κενό (άδεια λίστα), ο κύκλος ξαναρχίζει
    update clubs set squad_short_since = case when efel_squad_short(r.id) = '' then null else now() end where id = r.id;
  end loop;
  return k;
end $function$;

-- Οι δανεικοί φεύγουν μόλις ανοίξει η μεταγραφική (από οποιονδήποτε δρόμο: αυτόματα, ψήφος, διοργάνωση).
CREATE OR REPLACE FUNCTION public.efel_release_loans()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; k int := 0;
begin
  perform set_config('efel.loan_ok', '1', true);
  for r in select ro.club_id, ro.player_id, p.name from roster ro join players p on p.id = ro.player_id
            where ro.via = 'emergency_loan' order by ro.club_id loop
    delete from roster where player_id = r.player_id;
    update clubs set lineup = jsonb_set(jsonb_set(lineup,
        '{xi}', coalesce((select jsonb_agg(case when x = to_jsonb(r.player_id) then 'null'::jsonb else x end) from jsonb_array_elements(lineup->'xi') x), '[]'::jsonb)),
        '{bench}', coalesce((select jsonb_agg(x) from jsonb_array_elements(lineup->'bench') x where x <> to_jsonb(r.player_id)), '[]'::jsonb))
     where id = r.club_id and lineup is not null and lineup ? 'xi';
    perform efel_news('note', jsonb_build_object('text', format('%s: ο %s (δανεικός έκτακτης ανάγκης) αποχώρησε με το άνοιγμα της μεταγραφικής.',
      (select name from clubs where id = r.club_id), r.name)));
    perform efel_notify_clubs(array[r.club_id], 'league', 'Αποχώρησε δανεικός παίκτης',
      format('Ο %s έφυγε με το άνοιγμα της μεταγραφικής. Συμπλήρωσε την αποστολή σου από την Αγορά.', r.name), '#market',
      'loanout:' || r.player_id || ':' || to_char(now(), 'YYYYMMDD'));
    k := k + 1;
  end loop;
  perform set_config('efel.loan_ok', '', true);
  if k > 0 then perform efel_log('release_loans', jsonb_build_object('players', k)); end if;
  return k;
end $function$;

CREATE OR REPLACE FUNCTION public.efel_trg_window_loans()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.key = 'window_open' and new.value = 'true'::jsonb and old.value is distinct from 'true'::jsonb then
    perform efel_release_loans();
  end if;
  return new;
end $function$;
drop trigger if exists window_loans on public.config;
create trigger window_loans after update on public.config for each row execute function public.efel_trg_window_loans();

-- Ο δανεικός δεν πουλιέται, δεν ανταλλάσσεται, δεν αποδεσμεύεται.
CREATE OR REPLACE FUNCTION public.efel_trg_loan_roster()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if old.via = 'emergency_loan' and coalesce(current_setting('efel.loan_ok', true), '') <> '1'
     and efel_my_club() is not null and not efel_is_admin()
     and (tg_op = 'DELETE' or new.club_id is distinct from old.club_id) then
    raise exception 'Ο % είναι δανεικός έκτακτης ανάγκης: δεν πουλιέται ούτε αποδεσμεύεται, φεύγει μόνος του όταν ανοίξει η μεταγραφική.',
      (select name from players where id = old.player_id);
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $function$;
drop trigger if exists loan_roster on public.roster;
create trigger loan_roster before delete or update of club_id on public.roster for each row execute function public.efel_trg_loan_roster();

CREATE OR REPLACE FUNCTION public.efel_trg_loan_offer()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if exists (select 1 from roster where via = 'emergency_loan' and player_id in (new.player_id, new.swap_player)) then
    if efel_my_club() is null then return null; end if;  -- αυτόματοι σύλλογοι: η πρόταση απλώς δεν γίνεται
    raise exception 'Ο παίκτης είναι δανεικός έκτακτης ανάγκης: δεν μεταγράφεται.';
  end if;
  return new;
end $function$;
drop trigger if exists loan_offer on public.offers;
create trigger loan_offer before insert on public.offers for each row execute function public.efel_trg_loan_offer();

CREATE OR REPLACE FUNCTION public.efel_trg_loan_saga()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if exists (select 1 from roster where via = 'emergency_loan' and player_id = new.player_id) then
    if efel_my_club() is null then return null; end if;
    raise exception 'Ο παίκτης είναι δανεικός έκτακτης ανάγκης: δεν μεταγράφεται.';
  end if;
  return new;
end $function$;
drop trigger if exists loan_saga on public.transfer_sagas;
create trigger loan_saga before insert on public.transfer_sagas for each row execute function public.efel_trg_loan_saga();

CREATE OR REPLACE FUNCTION public.efel_tick()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m record; hs numeric; as_ numeric; n_sim int := 0; n_exp int; n_lock int; n_round int := 0; n_mkt int; n_win int; n_ff int; pace jsonb; n_em int := 0;
begin
  n_win := efel_window_sync();
  if (cfg('window_open') #>> '{}')::boolean then perform efel_execute_agreed(); end if;
  for m in select mt.* from matches mt join leagues l on l.id = mt.league_id
            where l.kind = 'auto' and mt.status = 'open' and mt.season_no = cfg_int('season_no')
              and efel_md_date(mt.md) <= current_date and (cfg('phase') #>> '{}') = 'season'
            order by mt.md loop
    hs := efel_strength(m.home); as_ := efel_strength(m.away);
    perform efel_finalize(m.id, efel_poisson(greatest(0.3, 1.45 + (hs-as_)/8)), efel_poisson(greatest(0.3, 1.15 - (hs-as_)/8)), true);
    n_sim := n_sim + 1;
  end loop;
  n_ff := efel_forfeits() + efel_overdue();
  begin
    n_em := efel_emergency_auto();
  exception when others then raise warning 'emergency: %', sqlerrm;
  end;
  update offers set status = 'expired', decided_at = now() where status = 'open' and expires_at < now();
  get diagnostics n_exp = row_count;
  update roster set activation = 'locked'
   where activation in ('pending','unable') and activation_deadline < now();
  get diagnostics n_lock = row_count;
  if exists (select 1 from bid_rounds where status='open' and closes_at < now()) then
    n_round := efel_close_round_internal();
  end if;
  n_mkt := efel_auto_market();
  begin
    pace := efel_pace_check();
  exception when others then raise warning 'pace: %', sqlerrm;
  end;
  return jsonb_build_object('simulated', n_sim, 'expired', n_exp, 'locked', n_lock, 'round_won', n_round,
                            'market', n_mkt, 'window', n_win, 'forfeits', n_ff, 'emergency', n_em, 'pace', pace->>'stage');
end $function$;

revoke execute on function public.efel_squad_gap(integer), public.efel_emergency_zone(integer), public.efel_emergency_add(integer, bigint, boolean),
  public.efel_emergency_auto(), public.efel_release_loans(), public.efel_trg_window_loans(), public.efel_trg_loan_roster(),
  public.efel_trg_loan_offer(), public.efel_trg_loan_saga() from public, anon, authenticated;
