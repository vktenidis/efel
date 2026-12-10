-- EFEL · 80 · Ειδοποίηση σε όλους όταν ξεκινά live μετάδοση (απόφαση Billy 10/12/2026 22:50)
-- «Όταν ξεκινάει κάποιος live κάντο να μας βγαίνει ειδοποίηση.» Μία ειδοποίηση ανά αγώνα (αν μεταδίδουν και οι δύο, δεν έρχεται δεύτερη),
-- σε όλους τους managers και στη διοργάνωση εκτός από αυτόν που ξεκίνησε τη μετάδοση. Αν αποτύχει, η μετάδοση δεν επηρεάζεται.

create or replace function public.efel_trg_live_notify() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
declare hn text; an text; what text; u uuid;
begin
  if new.match_id is not null then
    select h.name, a.name, format('%sη αγωνιστική', m.md) into hn, an, what
      from matches m join clubs h on h.id = m.home join clubs a on a.id = m.away where m.id = new.match_id;
  elsif new.friendly_id is not null then
    select h.name, a.name, 'φιλικό' into hn, an, what
      from friendlies f join clubs h on h.id = f.home join clubs a on a.id = f.away where f.id = new.friendly_id;
  end if;
  if hn is null then return new; end if;
  for u in select distinct cm.user_id from club_managers cm join clubs c on c.id = cm.club_id where cm.ended_at is null and not c.is_auto
           union select id from profiles where is_admin loop
    if u is distinct from new.user_id then
      perform efel_notify(u, 'match', format('🔴 Live τώρα: %s – %s', hn, an),
        format('Η %s μεταδίδει ζωντανά (%s). Πάτα το «LIVE» πάνω στη σελίδα για να δεις.', (select name from clubs where id = new.club_id), what),
        '#matches', 'live:' || coalesce('m' || new.match_id, 'f' || new.friendly_id));
    end if;
  end loop;
  return new;
exception when others then raise warning 'notify live: %', sqlerrm; return new;
end $function$;
revoke execute on function public.efel_trg_live_notify() from public, anon, authenticated;

drop trigger if exists live_notify on public.live_streams;
create trigger live_notify after insert on public.live_streams
  for each row execute function public.efel_trg_live_notify();
