-- EFEL · 54 · Κύπελλο EFEL (απόφαση Billy 9/12/2026)
-- Νοκ άουτ με τους 8 συλλόγους της ανθρώπινης λίγκας: 4 προημιτελικοί, 2 ημιτελικοί, τελικός (7 αγώνες).
-- Μονός αγώνας. Ισοπαλία: παράταση και πέναλτι μέσα στο παιχνίδι (απόφαση Billy 9/12). Δηλώνεται το τελικό σκορ
-- και, αν κρίθηκε στα πέναλτι, ποια ομάδα πέρασε.
-- Οι αγώνες του Κυπέλλου ΔΕΝ είναι στον πίνακα matches: δεν αγγίζουν βαθμολογία, ρυθμό λίγκας,
-- μεταγραφική μέσης ή το κλείσιμο της σεζόν. Δήλωση με screenshot και επιβεβαίωση από τον αντίπαλο,
-- όπως στα φιλικά. Ο νικητής περνά μόνος του στον επόμενο γύρο.
--
-- Ρυθμίσεις (πίνακας config· αλλάζουν μόνο με έγκριση Billy· τα ποσά εγκρίθηκαν 9/12 μετά τον έλεγχο της οικονομίας):
--   cup_win_bonus       10000  πριμ πρόκρισης σε κάθε νικητή αγώνα (1 GP = €1.000 → €10 εκ.)
--   cup_prize_winner    60000  έπαθλο κυπελλούχου (επιπλέον του πριμ του τελικού)
--   cup_prize_finalist  30000  έπαθλο φιναλίστ
-- Ο κυπελλούχος βγαίνει από τον πίνακα (cup_ties: round = 3, status = 'final', winner)· δεν γράφεται
-- στο season_awards, γιατί το efel_season_awards δεν ξανατρέχει αν βρει ήδη γραμμές της σεζόν.

insert into public.config(key, value) values
  ('cup_win_bonus',      '10000'),
  ('cup_prize_winner',   '60000'),
  ('cup_prize_finalist', '30000')
on conflict (key) do nothing;

create table if not exists public.cup_ties (
  id          serial primary key,
  season_no   integer not null,
  round       integer not null check (round between 1 and 3),   -- 1 προημιτελικός · 2 ημιτελικός · 3 τελικός
  slot        integer not null,                                  -- 1..4 · 1..2 · 1
  home        integer references public.clubs(id),
  away        integer references public.clubs(id),
  hg          integer,
  ag          integer,
  pens        integer references public.clubs(id),               -- ποιος πέρασε, όταν hg = ag
  winner      integer references public.clubs(id),
  status      text not null default 'pending' check (status in ('pending', 'open', 'reported', 'disputed', 'final')),
  reported_by integer,
  proof_url   text,
  paid        jsonb,
  by_admin    boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (season_no, round, slot)
);
alter table public.cup_ties enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'cup_ties_read') then
  create policy cup_ties_read on public.cup_ties for select to authenticated using (true);
end if; end $p$;
revoke all on public.cup_ties from anon, authenticated;
grant select on public.cup_ties to authenticated;

create or replace function public.efel_cup_round_name(p_round integer, p_gen boolean default false)
 returns text language sql immutable set search_path to 'public'
as $function$
  select case p_round when 1 then case when p_gen then 'προημιτελικού' else 'Προημιτελικός' end
                      when 2 then case when p_gen then 'ημιτελικού' else 'Ημιτελικός' end
                      else case when p_gen then 'τελικού' else 'Τελικός' end end
$function$;

revoke all on function public.efel_cup_round_name(integer, boolean) from public, anon;
grant execute on function public.efel_cup_round_name(integer, boolean) to authenticated;

-- Κλήρωση: τυχαία ζευγάρια και τυχαίος γηπεδούχος. Μία φορά ανά σεζόν.
create or replace function public.efel_admin_cup_draw()
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare sn int := cfg_int('season_no'); ids int[]; i int; txt text := '';
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  perform pg_advisory_xact_lock(hashtext('efel_cup'));
  if exists (select 1 from cup_ties where season_no = sn) then raise exception 'Η κλήρωση του Κυπέλλου έχει ήδη γίνει για αυτή τη σεζόν.'; end if;
  select array_agg(c.id order by random()) into ids
    from clubs c join leagues l on l.id = c.league_id where l.kind = 'human';
  if coalesce(array_length(ids, 1), 0) <> 8 then
    raise exception 'Το Κύπελλο θέλει ακριβώς 8 συλλόγους στην ανθρώπινη λίγκα (βρέθηκαν %).', coalesce(array_length(ids, 1), 0);
  end if;
  for i in 1..4 loop
    insert into cup_ties(season_no, round, slot, home, away, status) values (sn, 1, i, ids[2*i-1], ids[2*i], 'open');
    txt := txt || case when i > 1 then ' · ' else '' end
        || (select name from clubs where id = ids[2*i-1]) || ' – ' || (select name from clubs where id = ids[2*i]);
  end loop;
  insert into cup_ties(season_no, round, slot) values (sn, 2, 1), (sn, 2, 2), (sn, 3, 1);
  perform efel_news('note', jsonb_build_object('text', 'Κλήρωση Κυπέλλου EFEL. Προημιτελικοί: ' || txt || '.', 'cup', true));
  perform efel_notify_all('league', 'Κλήρωση Κυπέλλου EFEL', 'Προημιτελικοί: ' || txt || '. Μονός αγώνας, ο νικητής προκρίνεται.', '#matches', 'cup_draw:' || sn);
  perform efel_log('cup_draw', jsonb_build_object('season', sn, 'order', to_jsonb(ids)));
  return jsonb_build_object('season', sn, 'ties', 4);
end $function$;
revoke all on function public.efel_admin_cup_draw() from public, anon;
grant execute on function public.efel_admin_cup_draw() to authenticated;

-- Κλείσιμο αγώνα: πριμ, πρόκριση στον επόμενο γύρο, έπαθλα στον τελικό. Εσωτερική.
create or replace function public.efel_cup_finalize(p_tie integer, p_hg integer, p_ag integer, p_pens integer, p_admin boolean default false)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare t cup_ties; w int; l int; wb int := coalesce(cfg_int('cup_win_bonus'), 0); pw int := coalesce(cfg_int('cup_prize_winner'), 0);
        pf int := coalesce(cfg_int('cup_prize_finalist'), 0); pay jsonb; k text; v int; nx cup_ties; wn text; ln text; sc text; u uuid;
begin
  select * into t from cup_ties where id = p_tie for update;
  if not found then raise exception 'Δεν βρέθηκε ο αγώνας Κυπέλλου.'; end if;
  if t.status = 'final' then return; end if;
  if t.home is null or t.away is null then raise exception 'Δεν έχουν οριστεί ακόμα οι δύο ομάδες.'; end if;
  if p_hg is null or p_ag is null or p_hg < 0 or p_ag < 0 or p_hg > 30 or p_ag > 30 then raise exception 'Μη έγκυρο σκορ.'; end if;
  w := case when p_hg > p_ag then t.home when p_ag > p_hg then t.away else p_pens end;
  if w is null or w not in (t.home, t.away) then raise exception 'Ισόπαλο σκορ: δήλωσε ποια ομάδα πέρασε στα πέναλτι.'; end if;
  l := case when w = t.home then t.away else t.home end;
  pay := jsonb_build_object(w::text, wb + case when t.round = 3 then pw else 0 end);
  if t.round = 3 then pay := pay || jsonb_build_object(l::text, pf); end if;
  pay := (select coalesce(jsonb_object_agg(key, value), '{}') from jsonb_each(pay) where value::int > 0);
  update cup_ties set hg = p_hg, ag = p_ag, pens = case when p_hg = p_ag then w end, winner = w, status = 'final',
         paid = pay, by_admin = p_admin, updated_at = now() where id = p_tie;
  for k, v in select key, value::int from jsonb_each_text(pay) loop
    update clubs set budget = budget + v, earned = earned + v where id = k::int;
  end loop;
  select name into wn from clubs where id = w; select name into ln from clubs where id = l;
  sc := format('%s %s-%s %s', (select name from clubs where id = t.home), p_hg, p_ag, (select name from clubs where id = t.away))
        || case when p_hg = p_ag then format(' (στα πέναλτι πέρασε η %s)', wn) else '' end;
  -- XP όπως σε αγώνα πρωταθλήματος
  begin
    foreach k in array array[t.home::text, t.away::text] loop
      u := efel_club_user(k::int);
      if u is not null then perform efel_xp_award(u, 'cup', p_tie::text, 30 + case when k::int = w then 10 else 0 end); end if;
    end loop;
  exception when others then raise warning 'cup xp: %', sqlerrm;
  end;
  if t.round < 3 then
    if t.slot % 2 = 1 then update cup_ties set home = w, updated_at = now() where season_no = t.season_no and round = t.round + 1 and slot = (t.slot + 1) / 2;
    else update cup_ties set away = w, updated_at = now() where season_no = t.season_no and round = t.round + 1 and slot = (t.slot + 1) / 2; end if;
    select * into nx from cup_ties where season_no = t.season_no and round = t.round + 1 and slot = (t.slot + 1) / 2;
    if nx.home is not null and nx.away is not null and nx.status = 'pending' then
      update cup_ties set status = 'open', updated_at = now() where id = nx.id;
      perform efel_notify_clubs(array[nx.home, nx.away], 'league', 'Κύπελλο EFEL: ' || efel_cup_round_name(nx.round),
        format('%s – %s. Κανονίστε ώρα και παίξτε.', (select name from clubs where id = nx.home), (select name from clubs where id = nx.away)),
        '#matches', 'cup_open:' || nx.id);
    end if;
    perform efel_news('note', jsonb_build_object('text', format('Κύπελλο EFEL, %s: %s. Η %s προκρίνεται.', lower(efel_cup_round_name(t.round)), sc, wn), 'cup', true));
  else
    perform efel_news('note', jsonb_build_object('text', format('Η %s κατέκτησε το Κύπελλο EFEL της σεζόν %s! Τελικός: %s.', wn, t.season_no, sc), 'cup', true));
    perform efel_notify_all('league', 'Κυπελλούχος η ' || wn || '!', format('Τελικός Κυπέλλου EFEL: %s. Τα έπαθλα μπήκαν στα ταμεία.', sc), '#matches', 'cup_winner:' || t.season_no);
  end if;
  perform efel_log('cup_final', jsonb_build_object('tie', p_tie, 'round', t.round, 'hg', p_hg, 'ag', p_ag, 'winner', w, 'pay', pay, 'admin', p_admin));
end $function$;
revoke all on function public.efel_cup_finalize(integer, integer, integer, integer, boolean) from public, anon, authenticated;

-- Δήλωση σκορ από έναν από τους δύο managers (με screenshot).
create or replace function public.efel_cup_report(p_tie integer, p_hg integer, p_ag integer, p_pens integer, p_proof text)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare c int := efel_require_club(); t cup_ties; bad text; proof text; pw int;
begin
  select * into t from cup_ties where id = p_tie for update;
  if not found or c not in (t.home, t.away) then raise exception 'Δεν είναι δικός σου αγώνας.'; end if;
  if t.status not in ('open', 'disputed') then raise exception 'Το σκορ έχει ήδη δηλωθεί.'; end if;
  if p_hg is null or p_ag is null or p_hg < 0 or p_ag < 0 or p_hg > 30 or p_ag > 30 then raise exception 'Μη έγκυρο σκορ.'; end if;
  pw := case when p_hg = p_ag then p_pens end;
  if p_hg = p_ag and (pw is null or pw not in (t.home, t.away)) then
    raise exception 'Ισόπαλο σκορ: δήλωσε ποια ομάδα πέρασε στα πέναλτι.'; end if;
  bad := efel_squad_short(c);
  if bad <> '' then raise exception '%', bad; end if;
  proof := coalesce(p_proof, t.proof_url);
  if proof is null or proof !~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/proofs/' then
    raise exception 'Χωρίς screenshot του τελικού σκορ η δήλωση δεν γίνεται δεκτή. Ανέβασε την εικόνα και ξαναδοκίμασε.';
  end if;
  bad := efel_lineup_inactive(c);
  if bad is not null then
    raise exception 'Στην αποστολή σου υπάρχουν κάρτες χωρίς ενεργοποίηση (%). Ενεργοποίησέ τες ή βγάλε τες από την ομάδα και ξαναδοκίμασε.', bad;
  end if;
  update cup_ties set hg = p_hg, ag = p_ag, pens = pw, status = 'reported', reported_by = c, proof_url = proof, updated_at = now() where id = p_tie;
  perform efel_notify_clubs(array[t.home, t.away], 'league',
    format('Σκορ Κυπέλλου: %s %s-%s %s', (select name from clubs where id = t.home), p_hg, p_ag, (select name from clubs where id = t.away)),
    case when pw is not null then format('Στα πέναλτι πέρασε η %s. ', (select name from clubs where id = pw)) else '' end || 'Δες το screenshot και επιβεβαίωσε.',
    '#matches', 'cup_reported:' || p_tie || ':' || extract(epoch from now())::bigint);
  perform efel_log('cup_report', jsonb_build_object('tie', p_tie, 'hg', p_hg, 'ag', p_ag, 'pens', pw));
end $function$;
revoke all on function public.efel_cup_report(integer, integer, integer, integer, text) from public, anon;
grant execute on function public.efel_cup_report(integer, integer, integer, integer, text) to authenticated;

-- Επιβεβαίωση από τον αντίπαλο (ή τη διοργάνωση).
create or replace function public.efel_cup_confirm(p_tie integer)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare c int := efel_my_club(); t cup_ties; bad text;
begin
  select * into t from cup_ties where id = p_tie for update;
  if not found or t.status <> 'reported' then raise exception 'Δεν υπάρχει σκορ προς επιβεβαίωση.'; end if;
  if not efel_is_admin() and (c is null or c not in (t.home, t.away) or c = t.reported_by) then
    raise exception 'Το σκορ το επιβεβαιώνει ο αντίπαλος.'; end if;
  if c in (t.home, t.away) and c <> t.reported_by then
    bad := efel_squad_short(c);
    if bad <> '' then raise exception '%', bad; end if;
    bad := efel_lineup_inactive(c);
    if bad is not null then
      raise exception 'Στην αποστολή σου υπάρχουν κάρτες χωρίς ενεργοποίηση (%). Ενεργοποίησέ τες ή βγάλε τες από την ομάδα και ξαναδοκίμασε.', bad;
    end if;
  end if;
  perform efel_cup_finalize(p_tie, t.hg, t.ag, t.pens, false);
end $function$;
revoke all on function public.efel_cup_confirm(integer) from public, anon;
grant execute on function public.efel_cup_confirm(integer) to authenticated;

-- Διαφωνία από τον αντίπαλο: ξαναδηλώνεται το σωστό σκορ.
create or replace function public.efel_cup_dispute(p_tie integer)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare c int := efel_require_club(); t cup_ties;
begin
  select * into t from cup_ties where id = p_tie for update;
  if not found or t.status <> 'reported' or c not in (t.home, t.away) or c = t.reported_by then
    raise exception 'Δεν μπορείς να αμφισβητήσεις αυτό το σκορ.'; end if;
  update cup_ties set status = 'disputed', updated_at = now() where id = p_tie;
  perform efel_notify_clubs(array[t.home, t.away], 'league', 'Διαφωνία σε αγώνα Κυπέλλου',
    format('%s – %s: δηλώστε ξανά το σωστό σκορ.', (select name from clubs where id = t.home), (select name from clubs where id = t.away)),
    '#matches', 'cup_disputed:' || p_tie || ':' || extract(epoch from now())::bigint);
  perform efel_log('cup_dispute', jsonb_build_object('tie', p_tie));
end $function$;
revoke all on function public.efel_cup_dispute(integer) from public, anon;
grant execute on function public.efel_cup_dispute(integer) to authenticated;

-- Η διοργάνωση ορίζει το σκορ (αγώνας που δεν παίχτηκε, διαφωνία).
create or replace function public.efel_admin_cup_set(p_tie integer, p_hg integer, p_ag integer, p_pens integer default null)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare t cup_ties;
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  select * into t from cup_ties where id = p_tie for update;
  if not found then raise exception 'Δεν βρέθηκε ο αγώνας Κυπέλλου.'; end if;
  if t.status = 'final' then raise exception 'Ο αγώνας έχει κλείσει. Άνοιξέ τον ξανά πρώτα.'; end if;
  perform efel_cup_finalize(p_tie, p_hg, p_ag, p_pens, true);
end $function$;
revoke all on function public.efel_admin_cup_set(integer, integer, integer, integer) from public, anon;
grant execute on function public.efel_admin_cup_set(integer, integer, integer, integer) to authenticated;

-- Η διοργάνωση ξανανοίγει κλεισμένο αγώνα: γυρίζουν πίσω τα χρήματα και η πρόκριση.
-- Μόνο αν ο επόμενος αγώνας δεν έχει δηλωθεί ακόμα.
create or replace function public.efel_admin_cup_reopen(p_tie integer)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare t cup_ties; nx cup_ties; k text; v int;
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  select * into t from cup_ties where id = p_tie for update;
  if not found then raise exception 'Δεν βρέθηκε ο αγώνας Κυπέλλου.'; end if;
  if t.status = 'final' then
    if t.round < 3 then
      select * into nx from cup_ties where season_no = t.season_no and round = t.round + 1 and slot = (t.slot + 1) / 2 for update;
      if nx.status in ('reported', 'disputed', 'final') then
        raise exception 'Ο επόμενος αγώνας (%) έχει ήδη δηλωθεί. Άνοιξε πρώτα εκείνον.', lower(efel_cup_round_name(nx.round)); end if;
      if t.slot % 2 = 1 then update cup_ties set home = null, status = 'pending', updated_at = now() where id = nx.id;
      else update cup_ties set away = null, status = 'pending', updated_at = now() where id = nx.id; end if;
    end if;
    for k, v in select key, value::int from jsonb_each_text(coalesce(t.paid, '{}')) loop
      update clubs set budget = budget - v, earned = earned - v where id = k::int;
    end loop;
    delete from manager_xp where kind = 'cup' and ref = p_tie::text;
  end if;
  update cup_ties set hg = null, ag = null, pens = null, winner = null, status = 'open', reported_by = null, paid = null,
         by_admin = false, updated_at = now() where id = p_tie;
  perform efel_log('cup_reopen', jsonb_build_object('tie', p_tie, 'was', t.status));
end $function$;
revoke all on function public.efel_admin_cup_reopen(integer) from public, anon;
grant execute on function public.efel_admin_cup_reopen(integer) to authenticated;

-- Ο μηδενισμός της λίγκας σβήνει και το Κύπελλο (με αντίγραφο στο efel_backup, όπως οι υπόλοιποι πίνακες).
-- Η συνάρτηση είναι όπως στη ζωντανή βάση στις 9/12, με το cup_ties στη λίστα και στο σβήσιμο.

CREATE OR REPLACE FUNCTION public.efel_admin_reset_league(p_confirm text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  stamp text := to_char(clock_timestamp() at time zone 'Europe/Athens', 'YYYYMMDD_HH24MISS');
  t text; lg int; mgrs int; summary jsonb;
  tabs text[] := array['clubs','club_managers','roster','matches','offers','bids','bid_rounds','news',
                       'friendlies','complaints','sanctions','appearances','season_archive',
                       'manager_availability','config','scout_requests','cup_ties'];
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  if p_confirm is distinct from 'ΜΗΔΕΝΙΣΜΟΣ' then
    raise exception 'Για επιβεβαίωση γράψε ακριβώς: ΜΗΔΕΝΙΣΜΟΣ';
  end if;
  perform 1 from clubs for update;
  summary := efel_admin_reset_preview();
  foreach t in array tabs loop
    execute format('create table efel_backup.%I as table public.%I', t || '_' || stamp, t);
  end loop;
  delete from sanctions;
  delete from complaints;
  delete from appearances;
  delete from friendlies;
  delete from offers;
  delete from bids;
  delete from bid_rounds;
  delete from roster;
  delete from matches;
  delete from cup_ties;
  delete from season_archive;
  delete from manager_availability;
  delete from news;
  delete from scout_requests;
  delete from pace_votes;
  update players set discovered_by = null, discovered_at = null where discovered_by is not null;
  update club_managers set ended_at = now(), end_reason = 'league_reset' where ended_at is null;
  get diagnostics mgrs = row_count;
  update clubs set budget = cfg_int('budget'), earned = 0, lineup = null,
         status = case when is_auto then 'active' else 'seeking_manager' end;
  update config set value = to_jsonb(1) where key = 'season_no';
  update config set value = '"draft"' where key = 'phase';
  update config set value = 'false' where key = 'window_open';
  update config set value = '{}' where key = 'pace';
  for lg in select id from leagues loop perform efel_generate_fixtures(lg); end loop;
  perform efel_news('note', jsonb_build_object('text', 'Η λίγκα μηδενίστηκε. Νέα αρχή: σεζόν 1, χτίσιμο ομάδων.'));
  perform efel_log('admin_reset_league', summary || jsonb_build_object('backup', stamp, 'managers_ended', mgrs));
  return summary || jsonb_build_object('backup', stamp);
end $function$;

-- Ο μηδενισμός αποτελεσμάτων ξανανοίγει και τους αγώνες του Κυπέλλου (η κλήρωση μένει).
CREATE OR REPLACE FUNCTION public.efel_admin_reset_results()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m record; n int := 0; ct record;
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  for m in select id from matches where season_no = cfg_int('season_no') and status <> 'open' loop
    perform efel_admin_reopen(m.id); n := n + 1;
  end loop;
  update matches set simulated = false, time_proposed = null, time_proposed_by = null, time_agreed = null where season_no = cfg_int('season_no');
  delete from news where type = 'result';
  for ct in select id from cup_ties where season_no = cfg_int('season_no') and status in ('final', 'reported', 'disputed') order by round desc, slot loop
    perform efel_admin_cup_reopen(ct.id);
  end loop;
  delete from news where type = 'note' and coalesce((payload->>'cup')::boolean, false);
  perform efel_log('admin_reset_results', jsonb_build_object('matches', n));
  return n;
end $function$;
