-- EFEL · 57 · Ειδοποίηση διαχειριστών για νέο αίτημα scouting
-- Υπάρχει στη ζωντανή βάση από τις 7/12/2026 (μπήκε απευθείας, χωρίς αρχείο στο repo). Εδώ γράφεται όπως ακριβώς
-- είναι στη ζωντανή στις 9/12, για να μη χαθεί αν στηθεί η βάση από την αρχή. Καμία αλλαγή συμπεριφοράς.
-- Κάθε νέο αίτημα scouting (insert στο scout_requests) στέλνει ειδοποίηση σε όλους τους διαχειριστές.

create or replace function public.efel_trg_scout_notify()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare u uuid;
begin
  for u in select id from profiles where is_admin loop
    perform efel_notify(u, 'league', 'Νέο αίτημα scouting',
      format('Η %s έστειλε κάρτα για έγκριση.', (select name from clubs where id = new.club_id)), '#admin', 'scout:' || new.id);
  end loop;
  return new;
exception when others then raise warning 'notify scout: %', sqlerrm; return new;
end $function$;
revoke all on function public.efel_trg_scout_notify() from public, anon, authenticated;

drop trigger if exists scout_notify on public.scout_requests;
create trigger scout_notify after insert on public.scout_requests
  for each row execute function public.efel_trg_scout_notify();
