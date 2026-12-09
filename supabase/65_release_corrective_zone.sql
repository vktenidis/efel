-- EFEL · 65 · Αποδέσμευση στον διορθωτικό γύρο και κάτω από το ελάχιστο ανά θέση (Billy 9/12/2026 19:47, μετά από μήνυμα του Αντώνη)
-- Στον 4ο (διορθωτικό) γύρο ο manager θέλει να αλλάξει παίκτη θέσης που είναι ήδη στο ελάχιστο (π.χ. 4ος επιθετικός).
-- Πριν, η αποδέσμευση απορριπτόταν («ο σύλλογος πρέπει να κρατά τουλάχιστον…»), άρα δεν γινόταν αντικατάσταση.
-- Τώρα, όσο η λίγκα είναι στο χτίσιμο (phase = draft), το ελάχιστο ανά θέση δεν ελέγχεται στην αποδέσμευση.
-- Το ελάχιστο ισχύει κανονικά για αγώνες: όποιος μείνει κάτω από αυτό μετά τη μεταγραφική της έναρξης παίρνει
-- προειδοποίηση και μετά παίκτη έκτακτης ανάγκης στη θέση που λείπει (efel_emergency_zone). Στη σεζόν δεν αλλάζει τίποτα.
-- Κανόνας: καμία DELETE/UPDATE χωρίς WHERE.

create or replace function public.efel_release(p_player bigint)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare c int := efel_require_club(); r roster; refund int; e text;
begin
  perform efel_lock_clubs(array[c]);
  select * into r from roster where player_id = p_player and club_id = c for update;
  if not found then raise exception 'Ο παίκτης δεν είναι στο ρόστερ σου.'; end if;
  if not efel_release_allowed() then raise exception 'Η αποδέσμευση γίνεται όταν είναι ανοιχτή η μεταγραφική ή στον τελευταίο γύρο προσφορών.'; end if;
  if coalesce(cfg('phase') #>> '{}', '') <> 'draft' then
    e := efel_min_check(c, array[p_player]); if e <> '' then raise exception '%', e; end if;
  end if;
  refund := (r.paid / 2000) * 1000;
  delete from roster where player_id = p_player;
  update offers set status='invalid', decided_at=now() where status in ('open','agreed') and (player_id=p_player or swap_player=p_player);
  update clubs set budget = budget + refund where id = c;
  perform efel_news('release', jsonb_build_object('club', c, 'player', p_player, 'refund', refund));
  perform efel_log('release', jsonb_build_object('player', p_player, 'refund', refund));
end $function$;
