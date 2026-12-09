-- 71_auto_min_ovr.sql · 10/12/2026
-- Billy (10/12, 00:27): οι αυτόματοι σύλλογοι πήραν πολλούς παίκτες κάτω από το όριο του καταλόγου (catalog_min_ovr, 70).
-- Αιτία: το efel_auto_fill δεν είχε όριο OVR και το «γέμισμα με τους φθηνότερους» έπαιρνε τους παίκτες των 5.000, που είναι όλοι κάτω από 70.
-- Αυτοί οι παίκτες μπαίνουν στη λίγκα μόνο ως ανακαλύψεις. Στους αυτόματους ήταν αγοράσιμοι με απλή πρόταση (npc_sell_pct 100), χωρίς ανακάλυψη.
-- 1) efel_auto_fill: ποτέ παίκτης κάτω από catalog_min_ovr.
-- 2) efel_auto_swap_low(): μία φορά, αλλάζει κάθε τέτοιον παίκτη αυτόματου συλλόγου με ελεύθερο της ίδιας ζώνης πάνω από το όριο
--    (ο φθηνότερος διαθέσιμος). Επιστρέφει ό,τι πληρώθηκε και χρεώνει τη νέα τιμή. Οι παίκτες που φεύγουν γίνονται ξανά ελεύθεροι για ανακάλυψη.
--    Δεν αγγίζει ανακαλύψεις που αγόρασε αυτόματος από manager (discovered_by) ούτε συλλόγους managers.

create or replace function public.efel_auto_fill(c integer) returns integer
language plpgsql security definer set search_path to 'public' as $function$
declare need jsonb := '{"GK":2,"DEF":7,"MID":7,"FWD":4}'; cap int := coalesce(cfg_int('auto_max_price'), 150000);
        target int := coalesce(cfg_int('auto_squad'), 20);
        tiers int[][] := array[[90000,999999],[40000,89999],[15000,39999]];
        plan int[] := array[1,2,2,2,3,3,3,3,3,3]; t int; g text; pid bigint; pr int; k int := 0; i int;
        mn int := coalesce(cfg_int('catalog_min_ovr'), 0);
begin
  foreach t in array plan loop
    exit when (select count(*) from roster where club_id = c) >= target;
    select x.key into g from jsonb_each_text(need) x
      order by (x.value::int - (select count(*) from roster r join players p on p.id=r.player_id where r.club_id=c and grp(p.pos)=x.key)) desc, random() limit 1;
    select p.id, p.price into pid, pr from players p
     where grp(p.pos) = g and p.price between tiers[t][1] and least(tiers[t][2], cap) and coalesce(p.gp, 0) > 0 and p.ovr >= mn
       and not exists (select 1 from roster r where r.player_id = p.id)
     order by random() limit 1;
    if pid is not null and efel_check_add(c, pid, pr) = '' then
      perform efel_acquire(c, pid, pr, 'auto'); update clubs set budget = budget - pr where id = c; k := k + 1;
    end if;
  end loop;
  for i in 1..40 loop
    exit when (select count(*) from roster where club_id = c) >= target;
    select x.key into g from jsonb_each_text(need) x
      where (select count(*) from roster r join players p on p.id=r.player_id where r.club_id=c and grp(p.pos)=x.key) < x.value::int
      order by random() limit 1;
    exit when g is null;
    select p.id, p.price into pid, pr from players p
     where grp(p.pos) = g and p.price < 15000 and coalesce(p.gp, 0) > 0 and p.ovr >= mn and not exists (select 1 from roster r where r.player_id = p.id)
     order by p.price, random() limit 1;
    exit when pid is null;
    if efel_check_add(c, pid, pr) = '' then
      perform efel_acquire(c, pid, pr, 'auto'); update clubs set budget = budget - pr where id = c; k := k + 1;
    end if;
    g := null;
  end loop;
  return k;
end $function$;

create or replace function public.efel_auto_swap_low() returns jsonb
language plpgsql security definer set search_path to 'public' as $function$
declare mn int := coalesce(cfg_int('catalog_min_ovr'), 0); r record; pid bigint; pr int; e text;
        swapped int := 0; skipped int := 0; refund bigint := 0; spent bigint := 0;
begin
  if mn <= 0 then return jsonb_build_object('swapped', 0, 'skipped', 0); end if;
  for r in select ro.player_id, ro.club_id, ro.paid, grp(p.pos) g
             from roster ro join players p on p.id = ro.player_id join clubs c on c.id = ro.club_id
            where c.is_auto and p.ovr < mn and p.discovered_by is null
              and not exists (select 1 from offers o where o.status in ('open', 'agreed') and (o.player_id = ro.player_id or o.swap_player = ro.player_id))
            order by ro.club_id, p.ovr, ro.player_id loop
    select p.id, p.price into pid, pr from players p
     where grp(p.pos) = r.g and p.ovr >= mn and coalesce(p.gp, 0) > 0
       and not exists (select 1 from roster x where x.player_id = p.id)
       and not exists (select 1 from transfer_sagas s where s.player_id = p.id and s.status in ('open', 'deciding'))
     order by p.price, random() limit 1;
    if pid is null then skipped := skipped + 1; continue; end if;
    -- ο έλεγχος γίνεται σαν να έχει ήδη φύγει ο παλιός (minus) και με το ποσό που θα επιστραφεί
    e := efel_check_add(r.club_id, pid, greatest(0, pr - r.paid), r.player_id);
    if e <> '' then skipped := skipped + 1; continue; end if;
    delete from roster where player_id = r.player_id and club_id = r.club_id;
    perform efel_acquire(r.club_id, pid, pr, 'auto');
    update clubs set budget = budget + r.paid - pr where id = r.club_id;
    swapped := swapped + 1; refund := refund + r.paid; spent := spent + pr;
  end loop;
  if swapped > 0 or skipped > 0 then
    perform efel_log('auto_swap_low', jsonb_build_object('swapped', swapped, 'skipped', skipped, 'refund', refund, 'spent', spent, 'min_ovr', mn));
  end if;
  return jsonb_build_object('swapped', swapped, 'skipped', skipped, 'refund', refund, 'spent', spent);
end $function$;

revoke all on function public.efel_auto_swap_low() from public, anon, authenticated;

select public.efel_auto_swap_low();
