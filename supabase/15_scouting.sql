-- efel-prod81: Scouting. Αποφάσεις Billy (30/11):
-- ο manager στέλνει αίτημα (link ή screenshot) για κάρτα κάτω από το όριο OVR του καταλόγου,
-- έως 3 ανοιχτά αιτήματα ανά σύλλογο. Με την έγκριση του admin η κάρτα εμφανίζεται σε όλους
-- με σήμα «Ανακάλυψη» και το όνομα του συλλόγου που τη βρήκε. Αγοράζεται με τους κανονικούς κανόνες.

alter table public.players add column if not exists discovered_by integer references public.clubs(id);
alter table public.players add column if not exists discovered_at timestamptz;

create table if not exists public.scout_requests (
  id serial primary key,
  club_id integer not null references public.clubs(id),
  user_id uuid not null references public.profiles(id),
  link text,
  proof_url text,
  note text,
  status text not null default 'pending' check (status in ('pending','approved','rejected','withdrawn')),
  player_id bigint references public.players(id),
  decision_note text,
  decided_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists scout_requests_club_status on public.scout_requests(club_id, status);

alter table public.scout_requests enable row level security;
drop policy if exists scout_requests_read on public.scout_requests;
create policy scout_requests_read on public.scout_requests for select to authenticated
  using (efel_is_admin() or club_id = efel_my_club());
revoke insert, update, delete on public.scout_requests from anon, authenticated;
grant select on public.scout_requests to authenticated;

create or replace function public.efel_scout_request(p_link text, p_proof text, p_note text)
 returns integer
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare c int := efel_require_club(); rid int; l text := nullif(btrim(p_link), ''); pf text := nullif(btrim(p_proof), '');
begin
  perform efel_lock_clubs(array[c]);
  if l is null and pf is null then raise exception 'Βάλε link ή screenshot της κάρτας.'; end if;
  if l is not null and (l !~ '^https://' or length(l) > 500) then raise exception 'Το link πρέπει να ξεκινά με https://'; end if;
  if pf is not null and pf !~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/proofs/' then raise exception 'Μη έγκυρη εικόνα.'; end if;
  if length(coalesce(p_note, '')) > 500 then raise exception 'Η σημείωση είναι πολύ μεγάλη.'; end if;
  if (select count(*) from scout_requests where club_id = c and status = 'pending') >= 3 then
    raise exception 'Έχεις ήδη 3 ανοιχτά αιτήματα scouting. Περίμενε απάντηση ή απόσυρε ένα.';
  end if;
  insert into scout_requests(club_id, user_id, link, proof_url, note)
    values (c, auth.uid(), l, pf, nullif(btrim(p_note), '')) returning id into rid;
  perform efel_log('scout_request', jsonb_build_object('id', rid, 'club', c));
  return rid;
end $function$;

create or replace function public.efel_scout_withdraw(p_id integer)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare c int := efel_require_club();
begin
  update scout_requests set status = 'withdrawn', decided_at = now()
   where id = p_id and club_id = c and status = 'pending';
  if not found then raise exception 'Το αίτημα δεν είναι πια ανοιχτό.'; end if;
end $function$;

create or replace function public.efel_admin_scout_decide(p_id integer, p_approve boolean, p_player bigint, p_note text)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare r scout_requests; pl players;
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  select * into r from scout_requests where id = p_id for update;
  if not found or r.status <> 'pending' then raise exception 'Το αίτημα δεν είναι πια ανοιχτό.'; end if;
  if p_approve then
    select * into pl from players where id = p_player for update;
    if not found then raise exception 'Η κάρτα δεν υπάρχει στον κατάλογο. Βάλε το σωστό ID.'; end if;
    if pl.discovered_by is not null then raise exception 'Η κάρτα έχει ήδη ανακαλυφθεί.'; end if;
    update players set discovered_by = r.club_id, discovered_at = now() where id = pl.id;
    update scout_requests set status = 'approved', player_id = pl.id, decision_note = nullif(btrim(p_note), ''),
           decided_by = auth.uid(), decided_at = now() where id = p_id;
    perform efel_news('note', jsonb_build_object('text',
      'Ανακάλυψη: η ' || (select name from clubs where id = r.club_id) || ' βρήκε τον ' || pl.name || ' (' || pl.ovr || ' OVR).'));
  else
    update scout_requests set status = 'rejected', decision_note = nullif(btrim(p_note), ''),
           decided_by = auth.uid(), decided_at = now() where id = p_id;
  end if;
  perform efel_log('scout_decide', jsonb_build_object('id', p_id, 'approve', p_approve, 'player', p_player));
end $function$;

revoke all on function public.efel_scout_request(text, text, text) from public, anon;
revoke all on function public.efel_scout_withdraw(integer) from public, anon;
revoke all on function public.efel_admin_scout_decide(integer, boolean, bigint, text) from public, anon;
grant execute on function public.efel_scout_request(text, text, text) to authenticated;
grant execute on function public.efel_scout_withdraw(integer) to authenticated;
grant execute on function public.efel_admin_scout_decide(integer, boolean, bigint, text) to authenticated;

-- Ο μηδενισμός λίγκας σβήνει και τα αιτήματα/ανακαλύψεις (με αντίγραφο).
create or replace function public.efel_admin_reset_league(p_confirm text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  stamp text := to_char(clock_timestamp() at time zone 'Europe/Athens', 'YYYYMMDD_HH24MISS');
  t text; lg int; mgrs int; summary jsonb;
  tabs text[] := array['clubs','club_managers','roster','matches','offers','bids','bid_rounds','news',
                       'friendlies','complaints','sanctions','appearances','season_archive',
                       'manager_availability','config','scout_requests'];
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  if p_confirm is distinct from 'ΜΗΔΕΝΙΣΜΟΣ' then
    raise exception 'Για επιβεβαίωση γράψε ακριβώς: ΜΗΔΕΝΙΣΜΟΣ';
  end if;

  -- Κλείδωμα όλων των συλλόγων ώστε να μη γίνει καμία κίνηση παράλληλα.
  perform 1 from clubs for update;
  summary := efel_admin_reset_preview();

  -- 1. Αντίγραφο ασφαλείας.
  foreach t in array tabs loop
    execute format('create table efel_backup.%I as table public.%I', t || '_' || stamp, t);
  end loop;

  -- 2. Σβήσιμο κατάστασης λίγκας (σειρά λόγω foreign keys).
  delete from sanctions;
  delete from complaints;
  delete from appearances;
  delete from friendlies;
  delete from offers;
  delete from bids;
  delete from bid_rounds;
  delete from roster;
  delete from matches;
  delete from season_archive;
  delete from manager_availability;
  delete from news;
  delete from scout_requests;
  update players set discovered_by = null, discovered_at = null where discovered_by is not null;

  -- 3. Αποδέσμευση managers (μένει το ιστορικό).
  update club_managers set ended_at = now(), end_reason = 'league_reset' where ended_at is null;
  get diagnostics mgrs = row_count;

  -- 4. Σύλλογοι από την αρχή.
  update clubs set budget = cfg_int('budget'), earned = 0, lineup = null,
         status = case when is_auto then 'active' else 'seeking_manager' end;

  -- 5. Ρυθμίσεις: σεζόν 1, χτίσιμο ομάδων, κλειστή μεταγραφική.
  update config set value = to_jsonb(1) where key = 'season_no';
  update config set value = '"draft"' where key = 'phase';
  update config set value = 'false' where key = 'window_open';

  -- 6. Νέο πρόγραμμα αγώνων. Οι αυτόματοι σύλλογοι γεμίζουν μετά τους γύρους του draft.
  for lg in select id from leagues loop perform efel_generate_fixtures(lg); end loop;

  perform efel_news('note', jsonb_build_object('text', 'Η λίγκα μηδενίστηκε. Νέα αρχή: σεζόν 1, χτίσιμο ομάδων.'));
  perform efel_log('admin_reset_league', summary || jsonb_build_object('backup', stamp, 'managers_ended', mgrs));
  return summary || jsonb_build_object('backup', stamp);
end $function$;

create or replace function public.efel_admin_reset_preview()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  return jsonb_build_object(
    'roster', (select count(*) from roster),
    'matches', (select count(*) from matches),
    'offers', (select count(*) from offers),
    'bids', (select count(*) from bids),
    'rounds', (select count(*) from bid_rounds),
    'news', (select count(*) from news),
    'friendlies', (select count(*) from friendlies),
    'complaints', (select count(*) from complaints),
    'sanctions', (select count(*) from sanctions),
    'appearances', (select count(*) from appearances),
    'archive', (select count(*) from season_archive),
    'managers', (select count(*) from club_managers where ended_at is null),
    'availability', (select count(*) from manager_availability),
    'scouting', (select count(*) from scout_requests),
    'budget', cfg_int('budget'));
end $function$;
