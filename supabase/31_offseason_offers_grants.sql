-- efel-prod118 (Billy 1/12): προτάσεις μεταξύ managers επιτρέπονται και στο διάστημα μετά τη σεζόν (offseason).
-- Οι συμφωνίες εκτελούνται όπως πάντα μόνο με ανοιχτή μεταγραφική. Και καθάρισμα δικαιωμάτων που έδειξε ο Supabase advisor.
-- Χωρίς DROP, ποσά και κανόνες τιμών ίδια.

CREATE OR REPLACE FUNCTION public.efel_make_offer(p_player bigint, p_gp integer, p_swap bigint DEFAULT NULL::bigint)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); owner int; e text; oid int;
begin
  perform efel_lock_clubs(array[c]);
  if (cfg('phase') #>> '{}') not in ('season', 'offseason') then raise exception 'Οι προτάσεις ανοίγουν όταν ξεκινήσει η σεζόν.'; end if;
  if exists (select 1 from offers where status='agreed' and player_id=p_player) then
    raise exception 'Ο παίκτης έχει ήδη προσυμφωνήσει με άλλο σύλλογο.'; end if;
  select club_id into owner from roster where player_id = p_player;
  if owner is null then raise exception 'Ο παίκτης είναι ελεύθερος: αγόρασέ τον από την αγορά.'; end if;
  if owner = c then raise exception 'Ο παίκτης είναι ήδη δικός σου.'; end if;
  if p_gp < 0 or (p_gp = 0 and p_swap is null) then raise exception 'Βάλε GP ή παίκτη σε ανταλλαγή.'; end if;
  if p_swap is not null and not exists (select 1 from roster where player_id = p_swap and club_id = c) then
    raise exception 'Ο παίκτης της ανταλλαγής δεν είναι δικός σου.'; end if;
  if exists (select 1 from offers where status='open' and from_club=c and player_id=p_player) then
    raise exception 'Έχεις ήδη ανοιχτή πρόταση για αυτόν τον παίκτη.'; end if;
  if (efel_finance(c)->>'budget')::bigint - (efel_finance(c)->>'in_offers')::bigint < p_gp then
    raise exception 'Δεν σου φτάνουν τα GP (μετράνε και οι άλλες ανοιχτές προτάσεις σου).'; end if;
  e := efel_offer_value_check(c, owner, p_player, p_gp, p_swap); if e <> '' then raise exception '%', e; end if;
  e := efel_check_add(c, p_player, p_gp, p_swap); if e <> '' then raise exception '%', e; end if;
  insert into offers(from_club, to_club, player_id, gp, swap_player, expires_at, turn, history)
  values (c, owner, p_player, p_gp, p_swap, now() + make_interval(hours => cfg_int('offer_hours')::int), owner,
          jsonb_build_array(jsonb_build_object('by', c, 'gp', p_gp, 'swap', p_swap, 'ts', now())))
  returning id into oid;
  perform efel_log('offer', jsonb_build_object('offer', oid, 'player', p_player, 'gp', p_gp, 'swap', p_swap));
  return oid;
end $function$;

-- Συναρτήσεις trigger δεν καλούνται ποτέ από τη σελίδα· τα triggers δουλεύουν χωρίς EXECUTE.
revoke execute on function public.efel_trg_friendly_notify(), public.efel_trg_match_notify(), public.efel_trg_message_notify(),
  public.efel_trg_news_notify(), public.efel_trg_notification_push(), public.efel_trg_offer_notify() from public, anon, authenticated;
-- Μόνο για συνδεδεμένους (όχι ανώνυμα).
revoke execute on function public.efel_board_target(integer), public.efel_fan_gate(integer, integer) from public, anon;
grant execute on function public.efel_board_target(integer), public.efel_fan_gate(integer, integer) to authenticated;
