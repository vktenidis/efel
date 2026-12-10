-- EFEL · 78 · Ειδοποίηση στον διοργανωτή για σκορ πρωταθλήματος (απόφαση Billy 10/12/2026 13:54)
-- Ως τώρα το match_notify ειδοποιούσε μόνο τους δύο συλλόγους. Ο διοργανωτής δεν έχει σύλλογο, άρα δεν μάθαινε
-- ότι δηλώθηκε, αμφισβητήθηκε ή επιβεβαιώθηκε σκορ. Ξεχωριστό trigger, για να μην αλλάξει το υπάρχον.
-- Μόνο ανθρώπινη λίγκα, όχι προσομοιώσεις. Αν η ειδοποίηση αποτύχει, η δήλωση του σκορ δεν επηρεάζεται.

create or replace function public.efel_trg_match_admin_notify() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
declare hn text; an text; u uuid; ttl text; body text;
begin
  if new.status is not distinct from old.status or new.status not in ('reported', 'disputed', 'final') then return new; end if;
  if coalesce(new.simulated, false) then return new; end if;
  if not exists (select 1 from leagues where id = new.league_id and kind = 'human') then return new; end if;
  select name into hn from clubs where id = new.home; select name into an from clubs where id = new.away;
  if new.status = 'reported' then
    ttl := format('Δηλώθηκε σκορ: %s %s-%s %s', hn, new.hg, new.ag, an);
    body := format('%sη αγωνιστική. Το δήλωσε η %s και περιμένει επιβεβαίωση από τον αντίπαλο.', new.md,
      coalesce((select name from clubs where id = new.reported_by), 'διοργάνωση'));
  elsif new.status = 'disputed' then
    ttl := format('Διαφωνία στο σκορ: %s – %s', hn, an);
    body := format('%sη αγωνιστική. Ο αντίπαλος πάτησε «Λάθος». Αν δεν τα βρουν, αποφασίζεις εσύ.', new.md);
  else
    ttl := format('Τελικό: %s %s-%s %s', hn, new.hg, new.ag, an);
    body := format('%sη αγωνιστική. Το αποτέλεσμα μπήκε στη βαθμολογία.', new.md);
  end if;
  for u in select id from profiles where is_admin and id is distinct from auth.uid() loop
    perform efel_notify(u, 'match', ttl, body, '#matches',
      format('adm_match:%s:%s:%s-%s:%s', new.id, new.status, coalesce(new.hg, -1), coalesce(new.ag, -1), to_char(now(), 'YYYYMMDDHH24MI')));
  end loop;
  return new;
exception when others then raise warning 'notify admin match: %', sqlerrm; return new;
end $function$;

revoke execute on function public.efel_trg_match_admin_notify() from public, anon, authenticated;

drop trigger if exists match_admin_notify on public.matches;
create trigger match_admin_notify after update on public.matches
  for each row execute function public.efel_trg_match_admin_notify();
