-- efel-prod78: όσο τρέχει γύρος κρυφών προσφορών, δεν επιτρέπεται αγορά ελεύθερου παίκτη.
create or replace function public.efel_buy_free(p_player bigint)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare c int := efel_require_club(); pr int; e text;
begin
  perform efel_lock_clubs(array[c]);
  if not (cfg('window_open') #>> '{}')::boolean then raise exception 'Η μεταγραφική περίοδος είναι κλειστή.'; end if;
  if exists (select 1 from bid_rounds where status = 'open') then raise exception 'Τρέχει γύρος κρυφών προσφορών: κάνε προσφορά στον γύρο.'; end if;
  perform 1 from players where id = p_player for update;
  if exists (select 1 from roster where player_id = p_player) then raise exception 'Ο παίκτης ανήκει ήδη σε σύλλογο.'; end if;
  select price into pr from players where id = p_player;
  if pr is null then raise exception 'Ο παίκτης δεν υπάρχει στον κατάλογο.'; end if;
  e := efel_check_add(c, p_player, pr); if e <> '' then raise exception '%', e; end if;
  perform efel_acquire(c, p_player, pr, 'buy');
  update clubs set budget = budget - pr where id = c;
  perform efel_news('buy', jsonb_build_object('club', c, 'player', p_player, 'price', pr));
  perform efel_log('buy', jsonb_build_object('player', p_player, 'price', pr));
end $function$;
