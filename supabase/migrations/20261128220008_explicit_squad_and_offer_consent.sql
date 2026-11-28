create or replace function efel_confirm_activation(p_player bigint, p_terms boolean) returns void
language plpgsql security definer set search_path=public as $$
declare c int := efel_require_club(); r roster;
begin
  if p_terms is not true then raise exception 'Πρέπει να επιβεβαιώσεις ότι έχεις την κάρτα στο eFootball.'; end if;
  select * into r from roster where player_id = p_player and club_id = c for update;
  if not found then raise exception 'Ο παίκτης δεν είναι στο ρόστερ σου.'; end if;
  if r.activation = 'active' then return; end if;
  if r.activation = 'locked' and not (cfg('window_open') #>> '{}')::boolean then
    raise exception 'Η ενεργοποίηση είναι κλειδωμένη μέχρι το επόμενο μεταγραφικό παράθυρο.'; end if;
  update roster set activation = 'active', activation_deadline = null where player_id = p_player;
  perform efel_log('activation_confirmed', jsonb_build_object('player', p_player, 'rule', cfg('rule_version')));
end $$;

create or replace function efel_respond_offer(p_offer int, p_accept boolean, p_terms boolean default false) returns void
language plpgsql security definer set search_path=public as $$
declare c int := efel_require_club(); o offers;
begin
  select * into o from offers where id = p_offer for update;
  if not found or o.status <> 'open' then raise exception 'Η πρόταση δεν είναι πια ανοιχτή.'; end if;
  if c not in (o.to_club, o.from_club) then raise exception 'Η πρόταση δεν σε αφορά.'; end if;
  if p_accept is null then raise exception 'Διάλεξε αποδοχή ή απόρριψη της πρότασης.'; end if;
  if not p_accept then
    update offers set status = case when c = o.from_club then 'cancelled' else 'rejected' end, decided_at = now() where id = p_offer;
    perform efel_log('offer_rejected', jsonb_build_object('offer', p_offer));
    return;
  end if;
  if coalesce(o.turn, o.to_club) <> c then raise exception 'Περιμένεις απάντηση από τον άλλο σύλλογο.'; end if;
  if p_terms is not true then raise exception 'Αποδέξου τους όρους: η μεταγραφή είναι οριστική.'; end if;
  perform efel_close_deal(o);
  perform efel_log('offer_accepted', jsonb_build_object('offer', p_offer, 'rule', cfg('rule_version')));
end $$;
