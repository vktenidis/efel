-- EFEL · 114 · Ο πρώτος αγοραστής ελεύθερου ακυρώνει την αγορά με ποινή 15% (Billy 17/12, 22:43)
-- Αφορμή: ο Γιώργος (Athletico) ζήτησε να ακυρώσει την αγορά του Marcus Thuram. Εκείνη ακυρώθηκε χωρίς ποινή
-- από τη διοργάνωση (audit saga_cancel_admin, saga 38). Από εδώ και πέρα η ακύρωση γίνεται από την εφαρμογή με ποινή.
-- Μόνο για ελεύθερους (seller_club null) και μόνο όσο η συμφωνία είναι ανοιχτή.
-- Αν υπάρχουν διεκδικητές, η συμφωνία συνεχίζει χωρίς τον αγοραστή· αλλιώς ακυρώνεται.
-- Ανώνυμα όπως ο Ρουφιάνο: το νέο δεν γράφει σύλλογο.

insert into config(key, value) values ('saga_cancel_pct', '15'::jsonb) on conflict (key) do nothing;

create or replace function public.efel_saga_cancel_fee(p_amount int) returns int
language sql stable security definer set search_path to 'public' as $function$
  select (round(coalesce(p_amount, 0) * coalesce(cfg_int('saga_cancel_pct'), 15) / 100.0 / 100) * 100)::int $function$;
grant execute on function public.efel_saga_cancel_fee(int) to anon, authenticated;

create or replace function public.efel_saga_cancel_lead(p_saga bigint) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare c int := efel_require_club(); s transfer_sagas; b saga_bids; fee int; pn text; others int[];
begin
  select * into s from transfer_sagas where id = p_saga for update;
  if not found or s.status <> 'open' then raise exception 'Η συμφωνία δεν είναι ανοιχτή.'; end if;
  if s.seller_club is not null then raise exception 'Ακύρωση γίνεται μόνο σε αγορά ελεύθερου παίκτη.'; end if;
  select * into b from saga_bids where saga_id = p_saga and club_id = c and kind = 'lead' and status = 'active' for update;
  if not found then raise exception 'Δεν είσαι ο αγοραστής σε αυτή τη συμφωνία.'; end if;
  fee := efel_saga_cancel_fee(b.amount);
  if (select budget from clubs where id = c) < fee then
    raise exception 'Για την ακύρωση χρειάζεσαι % στο ταμείο (ποινή ακύρωσης).', replace(to_char(fee * 1000, 'FM999G999G999'), ',', '.') || ' €'; end if;
  update saga_bids set status = 'withdrawn', updated_at = now() where id = b.id;
  update clubs set budget = budget - fee where id = c;
  select name into pn from players where id = s.player_id;
  others := array(select club_id from saga_bids where saga_id = p_saga and status = 'active');
  if coalesce(array_length(others, 1), 0) = 0 then
    update transfer_sagas set status = 'cancelled', note = 'Ο αγοραστής ακύρωσε την αγορά με ποινή.' where id = p_saga;
    perform efel_news('note', jsonb_build_object('text', format('Ένας σύλλογος ακύρωσε την αγορά του %s. Ο παίκτης είναι ξανά ελεύθερος.', pn)));
  else
    perform efel_notify_clubs(others, 'offer', 'Αποσύρθηκε ο πρώτος αγοραστής',
      format('Ο πρώτος αγοραστής του %s ακύρωσε την αγορά. Η συμφωνία συνεχίζει με όσους διεκδικούν.', pn), '#transfers');
  end if;
  perform efel_notify_clubs(array[c], 'offer', 'Ακυρώθηκε η αγορά',
    format('Η αγορά του %s ακυρώθηκε. Ποινή %s· τα υπόλοιπα δεσμευμένα χρήματα ελευθερώθηκαν.', pn, efel_money_short(fee)), '#transfers');
  perform efel_log('saga_cancel_lead', jsonb_build_object('saga', p_saga, 'club', c, 'amount', b.amount, 'fee', fee, 'rivals', others));
end $function$;
revoke all on function public.efel_saga_cancel_lead(bigint) from public, anon;
grant execute on function public.efel_saga_cancel_lead(bigint) to authenticated;
