-- efel-prod93: διορθώσεις σφαλμάτων από την προσομοίωση (30/11/2026)
-- 1) Φιλικό: σκορ μόνο αφού περάσει η συμφωνημένη ώρα (το μήνυμα ήδη το λέει, ο έλεγχος έλειπε).
CREATE OR REPLACE FUNCTION public.efel_friendly_report(p_id integer, p_hg integer, p_ag integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); f friendlies;
begin
  select * into f from friendlies where id = p_id for update;
  if not found or c not in (f.home, f.away) then raise exception 'Δεν είναι δικό σου φιλικό.'; end if;
  if f.status not in ('scheduled','disputed') then raise exception 'Δήλωσε σκορ αφού συμφωνηθεί ώρα και παιχτεί το φιλικό.'; end if;
  if f.status = 'scheduled' and (f.time_agreed is null or f.time_agreed > now()) then
    raise exception 'Το φιλικό δεν έχει παιχτεί ακόμα: δήλωσε σκορ μετά τις %.', to_char(f.time_agreed at time zone 'Europe/Athens', 'DD/MM HH24:MI'); end if;
  if p_hg is null or p_ag is null or p_hg < 0 or p_ag < 0 or p_hg > 30 or p_ag > 30 then raise exception 'Μη έγκυρο σκορ.'; end if;
  update friendlies set hg = p_hg, ag = p_ag, reported_by = c, status = 'reported', updated_at = now() where id = p_id;
end $function$;

-- 2) Πρωτάθλημα: όχι δήλωση σκορ απέναντι σε σύλλογο που δεν είχε manager την ημέρα του αγώνα
--    (πριν το δηλωμένο σκορ μετράει αυτούσιο στο efel_forfeits, π.χ. 6-0 χωρίς να παιχτεί αγώνας).
CREATE OR REPLACE FUNCTION public.efel_report_score(p_match integer, p_hg integer, p_ag integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); m matches; opp int;
begin
  select * into m from matches where id = p_match for update;
  if c not in (m.home, m.away) then raise exception 'Δεν είναι δικός σου αγώνας.'; end if;
  if m.status not in ('open','disputed') then raise exception 'Το σκορ έχει ήδη δηλωθεί.'; end if;
  opp := case when m.home = c then m.away else m.home end;
  -- Ο αγώνας πρέπει να είχε αντίπαλο manager: είτε τώρα, είτε κάποιον που ήταν στον σύλλογο την ημέρα του αγώνα.
  if not efel_human_club(opp) and not exists (
       select 1 from club_managers cm where cm.club_id = opp
          and cm.started_at::date <= efel_md_date(m.md) and coalesce(cm.ended_at::date, 'infinity'::date) >= efel_md_date(m.md)) then
    raise exception 'Ο αντίπαλος σύλλογος δεν είχε manager: ο αγώνας θα κριθεί από τη διοργάνωση (προσομοίωση από τα ρόστερ).';
  end if;
  if p_hg < 0 or p_ag < 0 or p_hg > 30 or p_ag > 30 then raise exception 'Μη έγκυρο σκορ.'; end if;
  update matches set hg = p_hg, ag = p_ag, status = 'reported', reported_by = c, updated_at = now() where id = p_match;
  perform efel_log('report_score', jsonb_build_object('match', p_match, 'hg', p_hg, 'ag', p_ag));
end $function$;

-- 3) Σωστό μήνυμα όταν απλώς δεν φτάνουν τα χρήματα (πριν: «Πρέπει να μείνουν 0 GP…»).
CREATE OR REPLACE FUNCTION public.efel_check_add(c integer, pid bigint, cost bigint, minus bigint DEFAULT NULL::bigint)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n int; ng int; g text; q int; bud bigint; maxr int := cfg_int('max_roster'); minp int := cfg_int('min_price'); rt int := efel_reserve_to();
begin
  select grp(pos) into g from players where id = pid;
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


-- 4) Προσυμφωνίες (agreed) που μένουν «κρεμασμένες» όταν ο παίκτης φεύγει από τον σύλλογο
--    (λήξη συμβολαίου, αποδέσμευση, χώρος σε αυτόματο, άλλη μεταγραφή): ακυρώνονται όπως οι ανοιχτές.
CREATE OR REPLACE FUNCTION public.efel_expire_contracts(sn integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; n int := 0;
begin
  for r in select ro.*, c.is_auto, p.ovr from roster ro join clubs c on c.id = ro.club_id join players p on p.id = ro.player_id
            where ro.contract_until <= sn loop
    if r.is_auto and random() < 0.3 + least(0.5, greatest(0, (r.ovr - 65) / 40.0)) then
      update roster set contract_until = sn + 1 + (random() < 0.5)::int where player_id = r.player_id;
    else
      delete from roster where player_id = r.player_id;
      update offers set status='invalid', decided_at=now() where status in ('open','agreed') and (player_id=r.player_id or swap_player=r.player_id);
      perform efel_news('contract_end', jsonb_build_object('club', r.club_id, 'player', r.player_id));
      n := n + 1;
    end if;
  end loop;
  return n;
end $function$;

CREATE OR REPLACE FUNCTION public.efel_release(p_player bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); r roster; refund int; e text;
begin
  perform efel_lock_clubs(array[c]);
  select * into r from roster where player_id = p_player and club_id = c for update;
  if not found then raise exception 'Ο παίκτης δεν είναι στο ρόστερ σου.'; end if;
  if not (cfg('window_open') #>> '{}')::boolean then raise exception 'Η μεταγραφική περίοδος είναι κλειστή.'; end if;
  e := efel_min_check(c, array[p_player]); if e <> '' then raise exception '%', e; end if;
  refund := (r.paid / 2000) * 1000;
  delete from roster where player_id = p_player;
  update offers set status='invalid', decided_at=now() where status in ('open','agreed') and (player_id=p_player or swap_player=p_player);
  update clubs set budget = budget + refund where id = c;
  perform efel_news('release', jsonb_build_object('club', c, 'player', p_player, 'refund', refund));
  perform efel_log('release', jsonb_build_object('player', p_player, 'refund', refund));
end $function$;

CREATE OR REPLACE FUNCTION public.efel_auto_make_room(c integer, pid bigint, minus bigint DEFAULT NULL::bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare g text; rel record; maxr int := cfg_int('max_roster');
begin
  if not coalesce((select is_auto from clubs where id = c), false) then return; end if;
  select grp(pos) into g from players where id = pid;
  if (select count(*) from roster r join players p on p.id=r.player_id where r.club_id=c and grp(p.pos)=g and r.player_id is distinct from minus) >= (cfg('quota')->>g)::int
     or (select count(*) from roster where club_id=c and player_id is distinct from minus) >= maxr then
    select r.player_id, r.paid into rel from roster r join players p on p.id=r.player_id
     where r.club_id=c and r.player_id is distinct from minus
     order by (grp(p.pos)=g) desc, p.ovr asc, r.paid asc limit 1;
    if rel.player_id is null then return; end if;
    delete from roster where player_id = rel.player_id;
    update clubs set budget = budget + floor(rel.paid/2000)*1000 where id = c;
    update offers set status='invalid', decided_at=now() where status in ('open','agreed') and (player_id=rel.player_id or swap_player=rel.player_id);
    perform efel_news('release', jsonb_build_object('club', c, 'player', rel.player_id, 'refund', floor(rel.paid/2000)*1000));
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.efel_execute_offer(o offers)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare rmv roster; rsw roster; e text; fb bigint;
begin
  perform efel_lock_clubs(array[o.from_club, o.to_club]);
  select * into rmv from roster where player_id = o.player_id and club_id = o.to_club for update;
  if not found then raise exception 'Ο παίκτης δεν ανήκει πια στον σύλλογο.'; end if;
  if o.swap_player is not null then
    select * into rsw from roster where player_id = o.swap_player and club_id = o.from_club for update;
    if not found then raise exception 'Ο παίκτης της ανταλλαγής δεν ανήκει πια στον αγοραστή.'; end if;
  end if;
  e := efel_offer_min_check(o); if e <> '' then raise exception '%', e; end if;
  select budget into fb from clubs where id = o.from_club for update;
  if fb < o.gp then raise exception 'Ο αγοραστής δεν έχει πια αρκετά GP.'; end if;
  perform efel_auto_make_room(o.from_club, o.player_id, o.swap_player);
  e := efel_check_add(o.from_club, o.player_id, o.gp, o.swap_player);
  if e <> '' then raise exception 'Ο αγοραστής (%) δεν μπορεί να ολοκληρώσει: %', (select name from clubs where id=o.from_club), e; end if;
  delete from roster where player_id = o.player_id;
  if o.swap_player is not null then delete from roster where player_id = o.swap_player; end if;
  perform efel_acquire(o.from_club, o.player_id, greatest(o.gp, 0), case when o.swap_player is null then 'transfer' else 'swap' end);
  if o.swap_player is not null then perform efel_acquire(o.to_club, o.swap_player, rsw.paid, 'swap'); end if;
  update clubs set budget = budget - o.gp where id = o.from_club;
  update clubs set budget = budget + o.gp where id = o.to_club;
  update offers set status = 'accepted', decided_at = now() where id = o.id;
  update offers set status = 'invalid', decided_at = now()
   where status in ('open','agreed') and id <> o.id and (player_id in (o.player_id, coalesce(o.swap_player,-1))
                                           or swap_player in (o.player_id, coalesce(o.swap_player,-1)));
  perform efel_news('transfer', jsonb_build_object('player', o.player_id, 'from', o.to_club, 'to', o.from_club, 'gp', o.gp, 'swap', o.swap_player));
end $function$;
