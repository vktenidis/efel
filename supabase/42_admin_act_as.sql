-- 42 · Ενέργειες ως σύλλογος (διαχειριστής) · efel-prod176 · 06/12/2026
-- Billy (6/12): στην «Προβολή ως σύλλογος» ο διαχειριστής βλέπει μόνο, από προεπιλογή. Αν ανοίξει ρητά τον διακόπτη
-- «Ενέργειες ως σύλλογος», κάνει κινήσεις για λογαριασμό του συλλόγου (προσφορά, αγορά, πρόταση, ενδεκάδα, σκορ κ.λπ.).
-- Πώς: όλες οι ενέργειες συλλόγου βρίσκουν τον σύλλογο με efel_my_club() (άμεσα ή μέσω efel_require_club()).
-- Όσο ο διακόπτης είναι ανοιχτός, η efel_my_club() του διαχειριστή επιστρέφει τον σύλλογο που διάλεξε. Οι κανόνες
-- (budget, όρια, παράθυρα, κλειδώματα) μένουν ίδιοι, γιατί τρέχουν οι ίδιες συναρτήσεις.
-- Ασφάλεια: μόνο efel_is_admin(), μόνο ανθρώπινοι σύλλογοι, λήξη σε 2 ώρες, audit σε κάθε άνοιγμα/κλείσιμο
-- (και κάθε ενέργεια γράφεται στο audit με actor τον διαχειριστή, όπως πάντα).

create table if not exists admin_act_as (
  user_id uuid primary key references auth.users(id) on delete cascade,
  club_id int not null references clubs(id) on delete cascade,
  since timestamptz not null default now(),
  expires_at timestamptz not null
);
alter table admin_act_as enable row level security;
-- καμία policy: μόνο μέσα από τις συναρτήσεις
revoke all on admin_act_as from public, anon, authenticated;

create or replace function efel_my_club() returns int
language sql stable security definer set search_path=public as $$
  select coalesce(
    (select a.club_id from admin_act_as a join profiles p on p.id = a.user_id and p.is_admin
      where a.user_id = auth.uid() and a.expires_at > now()),
    (select club_id from club_managers where user_id = auth.uid() and ended_at is null limit 1))
$$;

-- c = σύλλογος για να ανοίξει ο διακόπτης, null για να κλείσει. Επιστρέφει την τρέχουσα κατάσταση.
create or replace function efel_admin_act_as(c int default null) returns jsonb
language plpgsql security definer set search_path=public as $$
declare old int; r admin_act_as;
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  select club_id into old from admin_act_as where user_id = auth.uid() and expires_at > now();
  if c is null then
    delete from admin_act_as where user_id = auth.uid();
    if old is not null then perform efel_log('admin_act_as_off', jsonb_build_object('club', old)); end if;
    return jsonb_build_object('club', null);
  end if;
  if not exists (select 1 from clubs where id = c and not is_auto) then
    raise exception 'Ενέργειες γίνονται μόνο για σύλλογο της ανθρώπινης λίγκας.'; end if;
  insert into admin_act_as(user_id, club_id, since, expires_at) values (auth.uid(), c, now(), now() + interval '2 hours')
    on conflict (user_id) do update set club_id = excluded.club_id, since = now(), expires_at = excluded.expires_at
    returning * into r;
  if old is distinct from c then perform efel_log('admin_act_as_on', jsonb_build_object('club', c, 'until', r.expires_at)); end if;
  return jsonb_build_object('club', r.club_id, 'until', r.expires_at);
end $$;

revoke all on function efel_admin_act_as(int) from public, anon;
grant execute on function efel_admin_act_as(int) to authenticated;
-- efel_my_club(): create or replace κρατά τα δικαιώματα που ήδη έχει.
