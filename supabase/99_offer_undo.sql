-- EFEL · 99 · Αναίρεση απόρριψης/απόσυρσης πρότασης (ζήτημα Πέτρου 16/12: «έκανα ακύρωση αντί για αντιπρόταση»)
-- Μέσα σε config.offer_undo_min (10) λεπτά, ο ίδιος χρήστης που απέρριψε ή απέσυρε μια πρόταση μπορεί να την ξανανοίξει
-- ακριβώς όπως ήταν (ποσό, σειρά, γύρος, ιστορικό), αν ο παίκτης είναι ακόμα στον ίδιο σύλλογο και δεν τρέχει άλλη συμφωνία γι' αυτόν.
insert into config(key, value) values ('offer_undo_min', '10'::jsonb) on conflict (key) do nothing;

create or replace function public.efel_offer_undo(p_offer bigint) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare c int := efel_require_club(); o offers; mins int := coalesce(cfg_int('offer_undo_min'), 10);
begin
  select * into o from offers where id = p_offer for update;
  if not found or o.status not in ('rejected', 'cancelled') then raise exception 'Η πρόταση δεν μπορεί να ανοίξει ξανά.'; end if;
  if c not in (o.to_club, o.from_club) then raise exception 'Η πρόταση δεν σε αφορά.'; end if;
  if o.decided_at is null or o.decided_at < now() - make_interval(mins => mins) then
    raise exception 'Η αναίρεση γίνεται μόνο μέσα σε % λεπτά.', mins; end if;
  if not exists (select 1 from audit a where a.action = 'offer_rejected' and a.actor = auth.uid()
                  and a.payload->>'offer' = p_offer::text and a.ts >= o.decided_at - interval '1 second') then
    raise exception 'Αναίρεση κάνει μόνο όποιος απέρριψε την πρόταση.'; end if;
  if o.expires_at is not null and o.expires_at <= now() then raise exception 'Η πρόταση έχει λήξει.'; end if;
  if not exists (select 1 from roster where player_id = o.player_id and club_id = o.to_club) then
    raise exception 'Ο παίκτης δεν είναι πια στον ίδιο σύλλογο.'; end if;
  if exists (select 1 from offers x where x.player_id = o.player_id and x.id <> o.id and x.status in ('open', 'agreed', 'saga'))
     or exists (select 1 from transfer_sagas s where s.player_id = o.player_id and s.status in ('open', 'deciding')) then
    raise exception 'Για τον παίκτη τρέχει ήδη άλλη συμφωνία.'; end if;
  update offers set status = 'open', decided_at = null where id = p_offer;
  perform efel_log('offer_undo', jsonb_build_object('offer', p_offer));
end $function$;
revoke all on function public.efel_offer_undo(bigint) from public, anon;
grant execute on function public.efel_offer_undo(bigint) to authenticated;
