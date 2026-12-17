-- EFEL · 111 · Συμφωνία ελεύθερου χωρίς διεκδίκηση κλείνει στις 24 ώρες (Billy 17/12, 12:31, μετά από Βασίλη/Kitchee)
-- Το δεύτερο 24ωρο υπάρχει μόνο για να ανεβάσουν όσοι έχουν ήδη μπει. Όταν στο τέλος των διεκδικήσεων (rival_until)
-- υπάρχει μόνο ο πρώτος αγοραστής, κανείς άλλος δεν μπορεί να μπει, άρα η συμφωνία ολοκληρώνεται αμέσως και ο παίκτης
-- μετρά στο ρόστερ και στα ελάχιστα θέσης μία μέρα νωρίτερα.
do $do$ declare src text;
  a text := $a$  for s in select * from transfer_sagas where status = 'open' and closes_at <= now() order by closes_at loop$a$;
  b text := $b$  -- 111: χωρίς διεκδίκηση στο τέλος του 24ώρου, η συμφωνία κλείνει αμέσως (δεν μπορεί πια να μπει άλλος)
  for s in select * from transfer_sagas t where t.status = 'open'
            and (t.closes_at <= now() or (t.rival_until <= now()
                 and (select count(*) from saga_bids x where x.saga_id = t.id and x.status = 'active') <= 1))
           order by t.closes_at loop$b$;
begin
  select pg_get_functiondef('public.efel_saga_tick'::regproc) into src;
  if position('111:' in src) > 0 then return; end if;
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor saga_tick'; end if;
  execute replace(src, a, b);
end $do$;
