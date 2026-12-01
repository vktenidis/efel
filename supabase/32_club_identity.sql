-- efel-prod122 (απόφαση Billy 1/12): ο νέος manager διαλέγει Πρωτάθλημα → Ομάδα από τον κατάλογο σημάτων
-- (assets/crests/clubs.json). Με την έγκριση, η ελεύθερη θέση της ανθρώπινης λίγκας παίρνει όνομα, χρώμα και σήμα.
-- Οι αυτόματοι σύλλογοι παίρνουν τυχαία ονόματα/σήματα από όσα δεν διαλέχτηκαν (κουμπί στη Διαχείριση).
-- Χωρίς DROP· ο πυρήνας έγκρισης δεν αλλάζει (trigger στο club_requests).

alter table public.clubs add column if not exists crest text;
alter table public.clubs add column if not exists catalogue_slug text;
create unique index if not exists clubs_catalogue_slug on public.clubs (catalogue_slug) where catalogue_slug is not null;
alter table public.club_requests add column if not exists pick jsonb;

-- Έλεγχος μιας επιλογής από τον κατάλογο: {slug, name, abbr, color, crest}
CREATE OR REPLACE FUNCTION public.efel_pick_valid(p jsonb)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
begin
  if p is null then return ''; end if;
  if coalesce(p->>'slug', '') !~ '^[a-z0-9-]{2,60}$' then return 'Λάθος ομάδα.'; end if;
  if length(btrim(coalesce(p->>'name', ''))) not between 2 and 40 then return 'Λάθος όνομα ομάδας.'; end if;
  if coalesce(p->>'abbr', '') !~ '^[A-Z0-9]{2,4}$' then return 'Λάθος συντομογραφία.'; end if;
  if coalesce(p->>'color', '') !~* '^#[0-9a-f]{6}$' then return 'Λάθος χρώμα.'; end if;
  if coalesce(p->>'crest', '') !~ '^assets/crests/[a-z0-9-]+/[a-z0-9-]+\.(png|svg|webp)$' then return 'Λάθος σήμα.'; end if;
  return '';
end $function$;

-- Εφαρμογή ταυτότητας σε σύλλογο (εσωτερική)
CREATE OR REPLACE FUNCTION public.efel_apply_identity(p_club integer, p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare e text := efel_pick_valid(p);
begin
  if p is null then return; end if;
  if e <> '' then raise exception '%', e; end if;
  if exists (select 1 from clubs where catalogue_slug = p->>'slug' and id <> p_club) then
    raise exception 'Η % έχει ήδη επιλεγεί από άλλον σύλλογο.', p->>'name'; end if;
  update clubs set name = btrim(p->>'name'), abbr = p->>'abbr', color = lower(p->>'color'), crest = p->>'crest', catalogue_slug = p->>'slug'
   where id = p_club;
  perform efel_log('club_identity', jsonb_build_object('club', p_club, 'slug', p->>'slug'));
end $function$;

-- Αίτημα με επιλογή ομάδας από τον κατάλογο. p_club: μια ελεύθερη θέση της ανθρώπινης λίγκας.
CREATE OR REPLACE FUNCTION public.efel_request_club_pick(p_club integer, p_note text, p_pick jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare e text := efel_pick_valid(p_pick); r text;
begin
  if p_pick is null then raise exception 'Διάλεξε ομάδα.'; end if;
  if e <> '' then raise exception '%', e; end if;
  if exists (select 1 from clubs where catalogue_slug = p_pick->>'slug') then
    raise exception 'Η % έχει ήδη επιλεγεί. Διάλεξε άλλη.', p_pick->>'name'; end if;
  if exists (select 1 from club_requests where status = 'pending' and pick->>'slug' = p_pick->>'slug' and user_id <> auth.uid()) then
    raise exception 'Κάποιος άλλος έχει ήδη ζητήσει την %. Διάλεξε άλλη.', p_pick->>'name'; end if;
  r := efel_request_club(p_club, p_note);
  if r = 'assigned' then perform efel_apply_identity(p_club, p_pick);
  else update club_requests set pick = p_pick where user_id = auth.uid() and status = 'pending'; end if;
  return r;
end $function$;

-- Με την έγκριση εφαρμόζεται η ταυτότητα (χωρίς αλλαγή στην efel_admin_request)
CREATE OR REPLACE FUNCTION public.efel_trg_request_identity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.status = 'approved' and old.status is distinct from 'approved' and new.pick is not null then
    perform efel_apply_identity(new.club_id, new.pick);
  end if;
  return null;
end $function$;

do $t$ begin
  if not exists (select 1 from pg_trigger where tgname = 'efel_request_identity_trg') then
    create trigger efel_request_identity_trg after update of status on public.club_requests
      for each row execute function public.efel_trg_request_identity();
  end if;
end $t$;

-- Διαχείριση: ταυτότητα σε οποιονδήποτε σύλλογο, ή μαζικά στους αυτόματους (p_items: [{club, pick}])
CREATE OR REPLACE FUNCTION public.efel_admin_identities(p_items jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare it jsonb; n int := 0;
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  -- πρώτα αδειάζουν τα slug των συλλόγων που αλλάζουν, ώστε να επιτρέπονται ανταλλαγές
  update clubs set catalogue_slug = null where id in (select (x->>'club')::int from jsonb_array_elements(coalesce(p_items, '[]')) x);
  for it in select * from jsonb_array_elements(coalesce(p_items, '[]')) loop
    perform efel_apply_identity((it->>'club')::int, it->'pick');
    n := n + 1;
  end loop;
  return n;
end $function$;

revoke execute on function public.efel_apply_identity(integer, jsonb), public.efel_trg_request_identity() from public, anon, authenticated;
revoke execute on function public.efel_request_club_pick(integer, text, jsonb), public.efel_admin_identities(jsonb), public.efel_pick_valid(jsonb) from public, anon;
grant execute on function public.efel_request_club_pick(integer, text, jsonb), public.efel_admin_identities(jsonb) to authenticated;
