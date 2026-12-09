-- 09/12 (Billy): ο τελευταίος γύρος κρυφών προσφορών του χτισίματος (build_rounds, 4ος) είναι «διορθωτικός»:
-- όποιος θέλει αποδεσμεύει παίκτες με τον κανονικό κανόνα (επιστροφή 50%) και κάνει προσφορές για άλλους.
-- Τα όρια (25 στο χτίσιμο, ελάχιστα ανά θέση) μένουν ίδια. Εκτός από αυτόν τον γύρο, αποδέσμευση μόνο με ανοιχτή μεταγραφική.
create or replace function public.efel_release_allowed()
 returns boolean language sql stable security definer set search_path to 'public'
as $function$
  select coalesce((cfg('window_open') #>> '{}')::boolean, false)
      or ((cfg('phase') #>> '{}') = 'draft'
          and exists (select 1 from bid_rounds where status = 'open' and season_no = cfg_int('season_no')
                       and no >= greatest(coalesce(cfg_int('build_rounds'), 4), 1)
                       and (closes_at is null or closes_at > now())))
$function$;

create or replace function public.efel_release(p_player bigint)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare c int := efel_require_club(); r roster; refund int; e text;
begin
  perform efel_lock_clubs(array[c]);
  select * into r from roster where player_id = p_player and club_id = c for update;
  if not found then raise exception 'Ο παίκτης δεν είναι στο ρόστερ σου.'; end if;
  if not efel_release_allowed() then raise exception 'Η αποδέσμευση γίνεται όταν είναι ανοιχτή η μεταγραφική ή στον τελευταίο γύρο προσφορών.'; end if;
  e := efel_min_check(c, array[p_player]); if e <> '' then raise exception '%', e; end if;
  refund := (r.paid / 2000) * 1000;
  delete from roster where player_id = p_player;
  update offers set status='invalid', decided_at=now() where status in ('open','agreed') and (player_id=p_player or swap_player=p_player);
  update clubs set budget = budget + refund where id = c;
  perform efel_news('release', jsonb_build_object('club', c, 'player', p_player, 'refund', refund));
  perform efel_log('release', jsonb_build_object('player', p_player, 'refund', refund));
end $function$;
