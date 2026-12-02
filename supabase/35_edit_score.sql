-- efel-prod142 (Billy 2/12): όποιος δήλωσε σκορ μπορεί να το διορθώσει όσο ο αντίπαλος δεν το έχει επιβεβαιώσει.
-- Ίδιοι έλεγχοι με την efel_report_score (εύρος, screenshot). Νέο screenshot προαιρετικό: χωρίς αυτό μένει το προηγούμενο.
-- Οι σκόρερ ενός συλλόγου σβήνονται αν ξεπερνούν τα νέα του γκολ. Ειδοποίηση και στους δύο συλλόγους.
CREATE OR REPLACE FUNCTION public.efel_edit_score(p_match integer, p_hg integer, p_ag integer, p_proof text DEFAULT NULL)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); m matches; proof text; hn text; an text;
begin
  select * into m from matches where id = p_match for update;
  if m.id is null or c not in (m.home, m.away) then raise exception 'Δεν είναι δικός σου αγώνας.'; end if;
  if m.status <> 'reported' then raise exception 'Το σκορ διορθώνεται μόνο όσο περιμένει επιβεβαίωση.'; end if;
  if m.reported_by is distinct from c then raise exception 'Το σκορ το δήλωσε ο αντίπαλος: αν είναι λάθος, πάτα «Λάθος».'; end if;
  if p_hg < 0 or p_ag < 0 or p_hg > 30 or p_ag > 30 then raise exception 'Μη έγκυρο σκορ.'; end if;
  proof := coalesce(p_proof, m.proof_url);
  if proof is null or proof !~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/proofs/' then
    raise exception 'Χωρίς screenshot του τελικού σκορ η δήλωση δεν γίνεται δεκτή. Ανέβασε την εικόνα και ξαναδοκίμασε.';
  end if;
  update matches set hg = p_hg, ag = p_ag, proof_url = proof, updated_at = now() where id = p_match;
  delete from match_scorers s where s.match_id = p_match and s.club_id = m.home
    and (select coalesce(sum(goals),0) from match_scorers where match_id = p_match and club_id = m.home) > p_hg;
  delete from match_scorers s where s.match_id = p_match and s.club_id = m.away
    and (select coalesce(sum(goals),0) from match_scorers where match_id = p_match and club_id = m.away) > p_ag;
  select name into hn from clubs where id = m.home; select name into an from clubs where id = m.away;
  perform efel_notify_clubs(array[m.home, m.away], 'match', format('Διορθώθηκε το σκορ: %s %s-%s %s', hn, p_hg, p_ag, an),
    format('Πριν: %s-%s. Δες το screenshot και επιβεβαίωσε, ή πάτα «Λάθος σκορ».', m.hg, m.ag), '#matches');
  perform efel_log('edit_score', jsonb_build_object('match', p_match, 'from', jsonb_build_array(m.hg, m.ag), 'hg', p_hg, 'ag', p_ag));
end $function$;
revoke execute on function public.efel_edit_score(integer, integer, integer, text) from public, anon;
grant execute on function public.efel_edit_score(integer, integer, integer, text) to authenticated;
