-- EFEL · 116 · Χρόνος για να κάνεις χώρο + δωρεάν ακύρωση στα πρώτα 10 λεπτά (Billy 18/12, 12:07)
-- 1) Πέτρος/Barcelona: ο Šeško χάθηκε στο κλείσιμο επειδή οι επιθετικοί ήταν γεμάτοι (ήρθε την ίδια στιγμή ο Pépé).
--    Τώρα, αν ο πρώτος σε αγορά ελεύθερου δεν χωράει στο κλείσιμο (όριο ρόστερ, ανώτατο θέσης, ταμείο),
--    παίρνει saga_space_hours (6) ώρες να κάνει χώρο. Η βάση ξαναδοκιμάζει κάθε 15′. Τα χρήματα μένουν δεσμευμένα.
--    Αν δεν γίνει χώρος ως τότε, η συμφωνία πάει στον επόμενο ή ακυρώνεται όπως πριν.
--    Ο Šeško δόθηκε στη Barcelona με το χέρι στα ίδια χρήματα (audit saga_restore_admin).
-- 2) Μάνος/PAOK: πάτησε κατά λάθος αγορά του Laimer και πλήρωσε 13.200 για την ακύρωση 4 λεπτά μετά.
--    Τώρα η ακύρωση από τον αγοραστή είναι δωρεάν στα πρώτα saga_cancel_free_min (10) λεπτά.

alter table public.transfer_sagas add column if not exists space_until timestamptz;
insert into config(key, value) values ('saga_space_hours', '6'::jsonb), ('saga_cancel_free_min', '10'::jsonb) on conflict (key) do nothing;

-- 1) efel_saga_finish: χρόνος για χώρο στον πρώτο της λίστας (μόνο ελεύθεροι)
do $do$ declare src text;
  a1 text := $a$declare s transfer_sagas; b saga_bids; o offers; e text; oid int;$a$;
  b1 text := $b$declare s transfer_sagas; b saga_bids; o offers; e text; oid int; topb bigint; hrs int := coalesce(cfg_int('saga_space_hours'), 6); pn text;$b$;
  a2 text := $a$  if s.status not in ('open','deciding') then return false; end if;$a$;
  b2 text := $b$  if s.status not in ('open','deciding') then return false; end if;
  select id into topb from saga_bids where saga_id = s.id and status = 'active' order by (id = p_bid) desc, amount desc, created_at limit 1;$b$;
  a3 text := $a$        e := efel_check_add(b.club_id, s.player_id, b.amount); if e <> '' then raise exception '%', e; end if;
        perform efel_acquire(b.club_id, s.player_id, b.amount, 'buy');$a$;
  b3 text := $b$        e := efel_check_add(b.club_id, s.player_id, b.amount);
        if e <> '' then
          -- 116: ο πρώτος παίρνει χρόνο να κάνει χώρο
          if b.id = topb and hrs > 0 and coalesce(s.space_until, 'infinity'::timestamptz) > now() then
            if s.space_until is null then
              update transfer_sagas set space_until = now() + make_interval(hours => hrs) where id = s.id;
              select name into pn from players where id = s.player_id;
              perform efel_notify_clubs(array[b.club_id], 'offer', 'Κάνε χώρο για τον ' || pn,
                format('Η αγορά του %s δεν ολοκληρώνεται ακόμα: %s Έχεις ως τις %s να κάνεις χώρο (πώληση ή αποδέσμευση) και ολοκληρώνεται μόνη της. Τα χρήματα μένουν δεσμευμένα.',
                       pn, e, to_char((now() + make_interval(hours => hrs)) at time zone 'Europe/Athens', 'DD/MM HH24:MI')), '#transfers');
            end if;
            return false;
          end if;
          raise exception '%', e;
        end if;
        perform efel_acquire(b.club_id, s.player_id, b.amount, 'buy');$b$;
begin
  select pg_get_functiondef('public.efel_saga_finish'::regproc) into src;
  if position('topb' in src) > 0 then return; end if;
  if (length(src) - length(replace(src, a1, ''))) / length(a1) <> 1
     or (length(src) - length(replace(src, a2, ''))) / length(a2) <> 1
     or (length(src) - length(replace(src, a3, ''))) / length(a3) <> 1 then raise exception 'anchor saga_finish 116'; end if;
  execute replace(replace(replace(src, a1, b1), a2, b2), a3, b3);
end $do$;

-- 2) δωρεάν ακύρωση στα πρώτα 10 λεπτά
do $do$ declare src text;
  a text := $a$  fee := efel_saga_cancel_fee(b.amount);$a$;
  b text := $b$  fee := case when b.created_at > now() - make_interval(mins => coalesce(cfg_int('saga_cancel_free_min'), 10)::int) then 0 else efel_saga_cancel_fee(b.amount) end;$b$;
begin
  select pg_get_functiondef('public.efel_saga_cancel_lead'::regproc) into src;
  if position('saga_cancel_free_min' in src) > 0 then return; end if;
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor cancel 116'; end if;
  execute replace(src, a, b);
end $do$;

-- η σελίδα χρειάζεται το space_until και την ώρα της αγοράς του πρώτου
drop function if exists public.efel_saga_view();
create function public.efel_saga_view()
 returns table(id bigint, player_id bigint, seller_club integer, status text, started_at timestamptz, rival_until timestamptz, closes_at timestamptz,
               decide_until timestamptz, top_amount integer, leader_club integer, bidders integer, my_amount integer, my_raised boolean, my_status text,
               my_kind text, space_until timestamptz, my_at timestamptz)
 language sql stable security definer set search_path to 'public' as $function$
  select s.id, s.player_id, s.seller_club, s.status, s.started_at, s.rival_until, s.closes_at, s.decide_until,
    (select max(amount) from saga_bids b where b.saga_id = s.id and b.status = 'active'),
    case when s.status = 'done' then s.winner_club else
      (select x.club_id from (select club_id from saga_bids b where b.saga_id = s.id and b.status = 'active' order by amount desc, created_at limit 1) x
        where x.club_id = efel_my_club() or s.seller_club = efel_my_club() or efel_is_admin()) end,
    (select count(*)::int from saga_bids b where b.saga_id = s.id and b.status = 'active'),
    (select amount from saga_bids b where b.saga_id = s.id and b.club_id = efel_my_club()),
    (select raised from saga_bids b where b.saga_id = s.id and b.club_id = efel_my_club()),
    (select status from saga_bids b where b.saga_id = s.id and b.club_id = efel_my_club()),
    (select kind from saga_bids b where b.saga_id = s.id and b.club_id = efel_my_club()),
    case when exists (select 1 from saga_bids b where b.saga_id = s.id and b.club_id = efel_my_club()) or efel_is_admin() then s.space_until end,
    (select created_at from saga_bids b where b.saga_id = s.id and b.club_id = efel_my_club())
  from transfer_sagas s where s.status in ('open','deciding') or s.closes_at > now() - interval '3 days' $function$;
revoke all on function public.efel_saga_view() from public, anon;
grant execute on function public.efel_saga_view() to authenticated;

-- 3) Ismaila Sarr (AMF 76, efhub 84000281): δεύτερη κάρτα με άλλη γραφή ονόματος, όπως Aguerd/Aubameyang (Billy 18/12)
insert into players(id, name, pos, ovr, img, price, gp) values (84000281, 'Ismaila Sarr', 'AMF', 76, 0, 34000, 34000) on conflict (id) do nothing;
