-- efel-prod100: λειτουργία θεατή (απόφαση Billy 30/11).
-- Όποιος δεν έχει σύλλογο είναι θεατής. Δεν αναλαμβάνει σύλλογο μόνος του: στέλνει αίτημα και η διοργάνωση το εγκρίνει ή το απορρίπτει.

create table if not exists public.club_requests (
  id bigserial primary key,
  user_id uuid not null,
  club_id int not null references public.clubs(id) on delete cascade,
  note text,
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  reason text,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid
);
create unique index if not exists club_requests_one_pending on public.club_requests (user_id) where status = 'pending';
alter table public.club_requests enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'club_requests_read') then
  create policy club_requests_read on public.club_requests for select to authenticated using (user_id = (select auth.uid()) or (select efel_is_admin()));
end if; end $p$;
revoke insert, update, delete on public.club_requests from anon, authenticated;

-- Αίτημα για σύλλογο (ο θεατής). Ο διαχειριστής αναλαμβάνει απευθείας.
CREATE OR REPLACE FUNCTION public.efel_request_club(p_club integer, p_note text DEFAULT NULL)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare cl clubs; a uuid;
begin
  if auth.uid() is null then raise exception 'Συνδέσου πρώτα.'; end if;
  if exists (select 1 from profiles where id = auth.uid() and banned) then raise exception 'Ο λογαριασμός σου έχει αποκλειστεί από τις διοργανώσεις της EFEL.'; end if;
  if efel_my_club() is not null then raise exception 'Έχεις ήδη σύλλογο.'; end if;
  select * into cl from clubs where id = p_club;
  if not found then raise exception 'Δεν βρέθηκε ο σύλλογος.'; end if;
  if cl.is_auto then raise exception 'Οι αυτόματοι σύλλογοι δίνονται μόνο από τη διοργάνωση.'; end if;
  if exists (select 1 from club_managers where club_id = p_club and ended_at is null) then raise exception 'Ο σύλλογος έχει ήδη manager.'; end if;
  if efel_is_admin() then
    perform efel_assign_club(auth.uid(), p_club);
    return 'assigned';
  end if;
  if exists (select 1 from club_requests where user_id = auth.uid() and status = 'pending') then
    raise exception 'Έχεις ήδη αίτημα σε αναμονή. Ακύρωσέ το πρώτα αν θέλεις άλλον σύλλογο.'; end if;
  insert into club_requests(user_id, club_id, note) values (auth.uid(), p_club, left(nullif(btrim(p_note), ''), 300));
  for a in select id from profiles where is_admin loop
    perform efel_notify(a, 'request', format('Αίτημα για την %s', cl.name),
      format('Ο %s ζητά να αναλάβει την %s.', coalesce((select display_name from profiles where id = auth.uid()), 'χρήστης'), cl.name), '#admin');
  end loop;
  perform efel_log('request_club', jsonb_build_object('club', p_club));
  return 'pending';
end $function$;

-- Παλιό όνομα από παλιές σελίδες: γίνεται αίτημα.
CREATE OR REPLACE FUNCTION public.efel_claim_club(p_club integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ begin perform efel_request_club(p_club, null); end $function$;

CREATE OR REPLACE FUNCTION public.efel_request_cancel()
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ update club_requests set status = 'cancelled', decided_at = now() where user_id = auth.uid() and status = 'pending' $function$;

-- Ανάθεση συλλόγου (εσωτερική).
CREATE OR REPLACE FUNCTION public.efel_assign_club(p_user uuid, p_club integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare cl clubs;
begin
  select * into cl from clubs where id = p_club for update;
  if exists (select 1 from club_managers where club_id = p_club and ended_at is null) then raise exception 'Ο σύλλογος έχει ήδη manager.'; end if;
  if exists (select 1 from club_managers where user_id = p_user and ended_at is null) then raise exception 'Ο χρήστης έχει ήδη σύλλογο.'; end if;
  insert into club_managers(club_id, user_id) values (p_club, p_user);
  update clubs set status = 'active' where id = p_club;
  perform efel_news('manager', jsonb_build_object('club', p_club, 'user', p_user, 'event', 'joined'), cl.league_id);
  perform efel_log('claim_club', jsonb_build_object('club', p_club, 'user', p_user));
end $function$;

-- Απόφαση διοργάνωσης.
CREATE OR REPLACE FUNCTION public.efel_admin_request(p_id bigint, p_ok boolean, p_reason text DEFAULT NULL)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r club_requests; cn text; o record;
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  select * into r from club_requests where id = p_id for update;
  if not found or r.status <> 'pending' then raise exception 'Το αίτημα δεν είναι σε αναμονή.'; end if;
  select name into cn from clubs where id = r.club_id;
  if p_ok then
    perform efel_assign_club(r.user_id, r.club_id);
    update club_requests set status = 'approved', decided_at = now(), decided_by = auth.uid() where id = p_id;
    for o in update club_requests set status = 'rejected', decided_at = now(), decided_by = auth.uid(), reason = 'Ο σύλλογος δόθηκε σε άλλον manager.'
     where club_id = r.club_id and status = 'pending' and id <> p_id returning user_id loop
      perform efel_notify(o.user_id, 'request', format('Η %s δόθηκε σε άλλον manager', cn), 'Μπορείς να ζητήσεις άλλον ελεύθερο σύλλογο.', '#teams');
    end loop;
    perform efel_notify(r.user_id, 'request', format('Καλώς ήρθες στην %s!', cn), 'Η διοργάνωση ενέκρινε το αίτημά σου. Είσαι πλέον ο manager.', '#home');
  else
    update club_requests set status = 'rejected', decided_at = now(), decided_by = auth.uid(), reason = left(nullif(btrim(p_reason), ''), 300) where id = p_id;
    perform efel_notify(r.user_id, 'request', format('Το αίτημα για την %s δεν εγκρίθηκε', cn), coalesce(nullif(btrim(p_reason), ''), 'Μπορείς να ζητήσεις άλλον σύλλογο.'), '#teams');
  end if;
  perform efel_log('admin_request', jsonb_build_object('id', p_id, 'ok', p_ok));
end $function$;

-- Ο διαχειριστής βλέπει αιτήματα και στην Ειδοποίηση· ο θεατής παίρνει ειδοποίηση για την απόφαση (efel_notify στον ίδιο).

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'club_requests') then
    alter publication supabase_realtime add table public.club_requests;
  end if;
end $$;

revoke execute on function public.efel_assign_club(uuid, integer) from public, anon, authenticated;
revoke execute on function public.efel_request_club(integer, text), public.efel_request_cancel(), public.efel_admin_request(bigint, boolean, text) from public, anon;
grant execute on function public.efel_request_club(integer, text), public.efel_request_cancel(), public.efel_admin_request(bigint, boolean, text) to authenticated;
