-- efel-prod209 (Billy 8/12): οι ανακαλύψεις γίνονται με υποχρεωτικό screenshot από το παιχνίδι.
-- Το link του pesdb μένει προαιρετικό: αν υπάρχει, δίνει αυτόματα το ID της κάρτας.
-- Λόγος: το pesdb έχει και κάρτες που δεν υπάρχουν στο παιχνίδι (Nakajima, Hudlin, Lucas Mendes, 7/12).
CREATE OR REPLACE FUNCTION public.efel_scout_request(p_link text, p_proof text, p_note text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); rid int; l text := nullif(btrim(p_link), ''); pf text := nullif(btrim(p_proof), '');
        lim int; pend int; mx int := coalesce(cfg_int('academy_season_max'), 5); pid bigint; e text;
begin
  perform efel_lock_clubs(array[c]);
  if pf is null then raise exception 'Χρειάζεται screenshot της κάρτας από το παιχνίδι (Μεταγραφές), να φαίνονται τιμή και rating.'; end if;
  if l is not null and (l !~ '^https://' or length(l) > 500) then raise exception 'Το link πρέπει να ξεκινά με https://'; end if;
  if pf !~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/proofs/' then raise exception 'Μη έγκυρη εικόνα.'; end if;
  if length(coalesce(p_note, '')) > 500 then raise exception 'Η σημείωση είναι πολύ μεγάλη.'; end if;
  lim := 3 + (efel_user_level(auth.uid()) >= 5)::int;
  select count(*) into pend from scout_requests where club_id = c and status = 'pending';
  if pend >= lim then
    raise exception 'Έχεις ήδη % ανοιχτά αιτήματα scouting. Περίμενε απάντηση ή απόσυρε ένα.', lim;
  end if;
  if efel_academy_used(c) + pend >= mx then
    raise exception 'Έφτασες το όριο των % ανακαλύψεων για τη σεζόν (μετράνε και τα ανοιχτά αιτήματα).', mx;
  end if;
  if l is not null then
    pid := efel_scout_link_player(l);
    if pid is not null then
      e := efel_academy_card_check(pid); if e <> '' then raise exception '%', e; end if;
      if exists (select 1 from scout_requests where club_id = c and status = 'pending' and player_id = pid) then
        raise exception 'Έχεις ήδη ανοιχτό αίτημα για αυτόν τον παίκτη.';
      end if;
    end if;
  end if;
  insert into scout_requests(club_id, user_id, link, proof_url, note, player_id, season_no)
    values (c, auth.uid(), l, pf, nullif(btrim(p_note), ''), pid, cfg_int('season_no')) returning id into rid;
  perform efel_log('scout_request', jsonb_build_object('id', rid, 'club', c));
  return rid;
end $function$;
