-- EFEL · 102 · Ακύρωση προσυμφωνίας με ποινή (Billy 16/12, 23:00)
-- · Όποιος σύλλογος συμμετέχει σε μια προσυμφωνία μπορεί να την ακυρώσει μέσα σε 24 ώρες από τη στιγμή που έκλεισε.
-- · Όσες είχαν κλείσει πριν από αυτή την αλλαγή ακυρώνονται ως το άνοιγμα της μεταγραφικής, για να είναι δίκαιο για όλους.
-- · Με ανοιχτή αγορά δεν υπάρχει ακύρωση: οι προσυμφωνίες ολοκληρώνονται τη στιγμή που ανοίγει.
-- · Ποινή: config.preagree_cancel_fee (5.000 = 5 εκ. €), από το ταμείο αυτού που ακυρώνει.
insert into config(key, value) values ('preagree_cancel_hours', '24'::jsonb) on conflict (key) do nothing;
insert into config(key, value) values ('preagree_cancel_fee', '5000'::jsonb) on conflict (key) do nothing;
insert into config(key, value) values ('preagree_grace_before', to_jsonb(now())) on conflict (key) do nothing;

create or replace function public.efel_offer_cancel_agreed(p_offer bigint) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare c int := efel_require_club(); o offers; fee int := coalesce(cfg_int('preagree_cancel_fee'), 5000);
        hrs int := coalesce(cfg_int('preagree_cancel_hours'), 24); grace timestamptz := (cfg('preagree_grace_before') #>> '{}')::timestamptz;
        other int; pn text; cn text;
begin
  select * into o from offers where id = p_offer for update;
  if not found or o.status <> 'agreed' then raise exception 'Δεν υπάρχει προσυμφωνία να ακυρωθεί.'; end if;
  if c not in (o.from_club, o.to_club) then raise exception 'Η προσυμφωνία δεν σε αφορά.'; end if;
  if coalesce((cfg('window_open') #>> '{}')::boolean, false) then raise exception 'Η αγορά είναι ανοιχτή: η προσυμφωνία ολοκληρώνεται, δεν ακυρώνεται.'; end if;
  if not (o.decided_at > now() - make_interval(hours => hrs) or (grace is not null and o.decided_at < grace)) then
    raise exception 'Η προσυμφωνία ακυρώνεται μόνο μέσα σε % ώρες από τη στιγμή που έκλεισε.', hrs; end if;
  if (select budget from clubs where id = c) < fee then
    raise exception 'Για την ακύρωση χρειάζεσαι % στο ταμείο (ποινή ακύρωσης).', replace(to_char(fee * 1000, 'FM999G999G999'), ',', '.') || ' €'; end if;
  update offers set status = 'cancelled', decided_at = now(), note = 'Η προσυμφωνία ακυρώθηκε με ποινή.' where id = p_offer;
  update clubs set budget = budget - fee where id = c;
  other := case when c = o.from_club then o.to_club else o.from_club end;
  select name into pn from players where id = o.player_id;
  select name into cn from clubs where id = c;
  if efel_human_club(other) then
    perform efel_notify_clubs(array[other], 'offer', 'Ακυρώθηκε προσυμφωνία',
      format('Η %s ακύρωσε την προσυμφωνία για τον %s και πλήρωσε ποινή.', cn, pn), '#market', 'preagree_cancel:' || p_offer);
  end if;
  perform efel_news('note', jsonb_build_object('text', format('Η %s ακύρωσε την προσυμφωνία για τον %s, με ποινή %s.', cn, pn, efel_money_short(fee))));
  perform efel_log('offer_cancel_agreed', jsonb_build_object('offer', p_offer, 'club', c, 'fee', fee));
end $function$;
revoke all on function public.efel_offer_cancel_agreed(bigint) from public, anon;
grant execute on function public.efel_offer_cancel_agreed(bigint) to authenticated;
