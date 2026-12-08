-- 08/12 (Billy): ο διαχειριστής βλέπει τον «Ρυθμό λίγκας» / «Γύρο προσφορών» στην αρχική
-- και μπορεί να σημειώσει ή να αναιρέσει το πάτημα εκ μέρους ενός συλλόγου (π.χ. όταν ο manager
-- του το είπε στο Messenger). Η ψήφος γράφεται με τον τρέχοντα manager του συλλόγου.
create or replace function public.efel_admin_pace_vote(p_club integer, p_on boolean)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare st jsonb; u uuid; why text;
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  perform pg_advisory_xact_lock(hashtext('efel_pace'));
  st := efel_pace_stage();
  if st is null then raise exception 'Δεν υπάρχει ψηφοφορία αυτή τη στιγμή.'; end if;
  select user_id into u from club_managers where club_id = p_club and ended_at is null order by started_at desc nulls last limit 1;
  if u is null then raise exception 'Ο σύλλογος δεν έχει manager.'; end if;
  if p_on then
    why := efel_pace_ready(p_club, st);
    if why <> '' then raise exception '%', why; end if;
    insert into pace_votes(stage_key, club_id, user_id) values (st->>'key', p_club, u)
      on conflict (stage_key, club_id) do update set user_id = excluded.user_id, created_at = now();
  else
    delete from pace_votes where stage_key = st->>'key' and club_id = p_club;
  end if;
  perform efel_log('pace_vote_admin', jsonb_build_object('key', st->>'key', 'club', p_club, 'on', p_on));
  return efel_pace_check();
end $function$;
revoke all on function public.efel_admin_pace_vote(integer, boolean) from public, anon;
grant execute on function public.efel_admin_pace_vote(integer, boolean) to authenticated;
