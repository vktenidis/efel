-- EFEL · 86 · Ο παίκτης που δίνεται σε προσυμφωνία κλειδώνει όπως κι αυτός που αγοράζεται (Billy 12/12/2026)
-- Ως τώρα κλείδωνε μόνο ο παίκτης που αγοράζεις (offers.player_id σε status 'agreed'). Ο παίκτης της ανταλλαγής (swap_player)
-- μπορούσε να μπει σε άλλη πρόταση, ρήτρα, «Μεταγραφή σε 48 ώρες» ή αποδέσμευση· αν περνούσε, η προσυμφωνία ακυρωνόταν στο άνοιγμα.
-- Τώρα κάθε παίκτης μιας προσυμφωνίας (και των δύο πλευρών) είναι δεσμευμένος ως την εκτέλεσή της:
--  · νέα πρόταση που τον περιέχει: manager → σφάλμα· αυτόματος σύλλογος → η πρόταση γράφεται ως άκυρη (δεν σπάει το tick)
--  · αντιπρόταση manager, ρήτρα, «Μεταγραφή σε 48 ώρες», αποδέσμευση → σφάλμα
--  · αποδοχή άλλης πρότασης που τον περιέχει (efel_close_deal) → σφάλμα· οι αυτόματοι την καταγράφουν ως απορρίψη

create or replace function public.efel_promised(p_player bigint, p_skip int default null) returns int
language sql stable security definer set search_path to 'public' as $function$
  select o.id from offers o where p_player is not null and o.status = 'agreed' and o.id is distinct from p_skip
     and (o.player_id = p_player or o.swap_player = p_player) order by o.id limit 1
$function$;
revoke all on function public.efel_promised(bigint, int) from public, anon;
grant execute on function public.efel_promised(bigint, int) to authenticated;

create or replace function public.efel_promised_msg(p_player bigint) returns text
language sql stable security definer set search_path to 'public' as $function$
  select format('Ο %s είναι δεσμευμένος σε προσυμφωνία που ολοκληρώνεται με το άνοιγμα της μεταγραφικής.', coalesce((select name from players where id = p_player), 'παίκτης'))
$function$;
revoke all on function public.efel_promised_msg(bigint) from public, anon;

create or replace function public.efel_trg_offer_promised() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
declare bad bigint;
begin
  if new.status <> 'open' then return new; end if;
  if tg_op = 'UPDATE' and new.player_id is not distinct from old.player_id and new.swap_player is not distinct from old.swap_player then return new; end if;
  bad := case when efel_promised(new.player_id, new.id) is not null then new.player_id
              when efel_promised(new.swap_player, new.id) is not null then new.swap_player end;
  if bad is null then return new; end if;
  if tg_op = 'INSERT' and not coalesce((select is_auto from clubs where id = new.from_club), false) then
    raise exception '%', efel_promised_msg(bad);
  end if;
  new.status := 'invalid'; new.decided_at := now(); new.note := efel_promised_msg(bad);
  return new;
end $function$;
drop trigger if exists offer_promised on public.offers;
create trigger offer_promised before insert or update of player_id, swap_player, status on public.offers
  for each row execute function public.efel_trg_offer_promised();

do $do$
declare r record; d text; ins text; n int;
begin
  for r in select * from (values
      ('efel_close_deal', E'if efel_promised(o.player_id, o.id) is not null then raise exception ''%'', efel_promised_msg(o.player_id); end if;\n  if efel_promised(o.swap_player, o.id) is not null then raise exception ''%'', efel_promised_msg(o.swap_player); end if;'),
      ('efel_counter_offer', E'if efel_promised(p_swap) is not null then raise exception ''%'', efel_promised_msg(p_swap); end if;'),
      ('efel_release', E'if efel_promised(p_player) is not null then raise exception ''%'', efel_promised_msg(p_player); end if;'),
      ('efel_pay_clause', E'if efel_promised(p_player) is not null then raise exception ''%'', efel_promised_msg(p_player); end if;'),
      ('efel_saga_start', E'if efel_promised(p_player) is not null then raise exception ''%'', efel_promised_msg(p_player); end if;\n  if efel_promised(p_swap) is not null then raise exception ''%'', efel_promised_msg(p_swap); end if;')
    ) v(fn, chk) loop
    d := pg_get_functiondef(('public.' || r.fn)::regproc);
    continue when position('86: προσυμφωνία' in d) > 0;
    n := (length(d) - length(replace(d, E'\nbegin\n', ''))) / length(E'\nbegin\n');
    if n < 1 then raise exception '86: % · δεν βρέθηκε begin', r.fn; end if;
    ins := E'\nbegin\n  -- 86: προσυμφωνία · δεσμευμένοι παίκτες\n  ' || r.chk || E'\n';
    execute regexp_replace(d, E'\nbegin\n', ins);
  end loop;
end $do$;
