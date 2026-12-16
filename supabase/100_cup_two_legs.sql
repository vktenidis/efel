-- EFEL · 100 · Κύπελλο EFEL: μέσα-έξω, χρυσό γκολ, σκόρερ, φόντο, κλήρωση με δοσμένη σειρά (αποφάσεις Billy 16/12)
-- · Προημιτελικοί και ημιτελικοί: δύο αγώνες, μετράει το σύνολο. Ο Α΄ αγώνας στην έδρα του πρώτου που κληρώθηκε,
--   ο Β΄ ανοίγει μόλις κλείσει ο Α΄. Ισόπαλο σύνολο: τρίτος αγώνας χρυσού γκολ (έδρα όπως ο Β΄). Αν και εκεί δεν μπει
--   γκολ, παράταση και πέναλτι μέσα στο παιχνίδι και δηλώνεται ποιος πέρασε.
-- · Τελικός: μονός αγώνας, στην ισοπαλία παράταση και πέναλτι μέσα στο παιχνίδι.
-- · Χωρίς προθεσμίες: κάθε αγώνας παίζεται όποτε τον κανονίσουν οι δύο.
-- · Σκόρερ: κάθε προπονητής δηλώνει τους δικούς του σε κάθε αγώνα (κανονικός χρόνος, παράταση, χρυσό γκολ· όχι τα πέναλτι
--   της διαδικασίας). Δική τους κατάταξη, δεν μετράνε στο πρωτάθλημα ούτε στη φόρμα. Φόντο «Σκόρερ Κυπέλλου» (cupboot).
-- · Έπαθλα όπως πριν: πριμ πρόκρισης ανά ζευγάρι, κυπελλούχος και φιναλίστ στον τελικό.
-- · Ο πίνακας cup_ties κρατά το ζευγάρι (σύνολο, νικητής, έπαθλα)· κάθε αγώνας είναι γραμμή στο cup_legs.

create table if not exists public.cup_legs (
  id          serial primary key,
  tie_id      int not null references public.cup_ties(id) on delete cascade,
  season_no   int not null,
  leg         smallint not null check (leg between 1 and 3),
  home        int not null references public.clubs(id),
  away        int not null references public.clubs(id),
  hg          int, ag int,
  pens        int references public.clubs(id),
  status      text not null default 'open' check (status in ('open', 'reported', 'disputed', 'final')),
  reported_by int,
  proof_url   text,
  by_admin    boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (tie_id, leg));
alter table public.cup_legs enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'cup_legs' and policyname = 'cup_legs_read') then
  create policy cup_legs_read on public.cup_legs for select to authenticated using (true); end if; end $p$;
grant select on public.cup_legs to authenticated;

create table if not exists public.cup_scorers (
  leg_id     int not null references public.cup_legs(id) on delete cascade,
  club_id    int not null,
  player_id  bigint not null,
  goals      int not null check (goals between 1 and 30),
  user_id    uuid,
  created_at timestamptz not null default now(),
  primary key (leg_id, club_id, player_id));
alter table public.cup_scorers enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'cup_scorers' and policyname = 'cup_scorers_read') then
  create policy cup_scorers_read on public.cup_scorers for select to anon, authenticated using (true); end if; end $p$;
grant select on public.cup_scorers to anon, authenticated;

-- Όνομα αγώνα: «Προημιτελικός · Α΄ αγώνας», «… · αγώνας χρυσού γκολ», «Τελικός»
create or replace function public.efel_cup_leg_name(p_round int, p_leg int) returns text
language sql immutable as $function$
  select efel_cup_round_name(p_round, false) || case when p_round = 3 then ''
           when p_leg = 1 then ' · Α΄ αγώνας' when p_leg = 2 then ' · Β΄ αγώνας' else ' · αγώνας χρυσού γκολ' end $function$;

-- Χρειάζεται νικητή ο αγώνας; (τελικός και χρυσό γκολ: ναι · Α΄ και Β΄ αγώνας: όχι)
create or replace function public.efel_cup_leg_decisive(p_leg int) returns boolean
language sql stable security definer set search_path to 'public' as $function$
  select l.leg = 3 or t.round = 3 from cup_legs l join cup_ties t on t.id = l.tie_id where l.id = p_leg $function$;

-- Ανοίγει τον επόμενο αγώνα ενός ζευγαριού (Α΄, Β΄ ή χρυσό γκολ) και ειδοποιεί τους δύο
create or replace function public.efel_cup_open_leg(p_tie int, p_leg int) returns int
language plpgsql security definer set search_path to 'public' as $function$
declare t cup_ties; h int; a int; nid int; nm text;
begin
  select * into t from cup_ties where id = p_tie;
  if t.home is null or t.away is null then return null; end if;
  if p_leg = 1 then h := t.home; a := t.away; else h := t.away; a := t.home; end if;
  insert into cup_legs(tie_id, season_no, leg, home, away) values (t.id, t.season_no, p_leg, h, a)
    on conflict (tie_id, leg) do nothing returning id into nid;
  if nid is null then return null; end if;
  nm := efel_cup_leg_name(t.round, p_leg);
  perform efel_notify_clubs(array[h, a], 'league', 'Κύπελλο EFEL: ' || nm,
    format('%s – %s. %sΚανονίστε ώρα και παίξτε, χωρίς προθεσμία.', (select name from clubs where id = h), (select name from clubs where id = a),
      case when p_leg = 3 then 'Ισόπαλο σύνολο: όποιος σκοράρει πρώτος περνά. ' else '' end),
    '#matches', 'cup_leg_open:' || nid);
  return nid;
end $function$;

-- Το ζευγάρι κρίθηκε: έπαθλα, πρόκριση στον επόμενο γύρο, ειδήσεις
create or replace function public.efel_cup_tie_decide(p_tie int, p_winner int, p_admin boolean) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare t cup_ties; w int := p_winner; l int; wb int := coalesce(cfg_int('cup_win_bonus'), 0); pw int := coalesce(cfg_int('cup_prize_winner'), 0);
        pf int := coalesce(cfg_int('cup_prize_finalist'), 0); pay jsonb; k text; v int; nx cup_ties; wn text; how text;
begin
  select * into t from cup_ties where id = p_tie for update;
  if t.status = 'final' then return; end if;
  l := case when w = t.home then t.away else t.home end;
  pay := jsonb_build_object(w::text, wb + case when t.round = 3 then pw else 0 end);
  if t.round = 3 then pay := pay || jsonb_build_object(l::text, pf); end if;
  pay := (select coalesce(jsonb_object_agg(key, value), '{}') from jsonb_each(pay) where value::int > 0);
  update cup_ties set winner = w, pens = case when hg = ag then w end, status = 'final', paid = pay, by_admin = p_admin, updated_at = now() where id = p_tie;
  for k, v in select key, value::int from jsonb_each_text(pay) loop
    update clubs set budget = budget + v, earned = earned + v where id = k::int;
  end loop;
  select * into t from cup_ties where id = p_tie;
  wn := (select name from clubs where id = w);
  how := case when t.round = 3 then ''
              when t.hg = t.ag then format(' (σύνολο %s-%s, πέρασε στον αγώνα χρυσού γκολ)', t.hg, t.ag)
              else format(' (σύνολο %s-%s)', greatest(t.hg, t.ag), least(t.hg, t.ag)) end;
  if t.round < 3 then
    if t.slot % 2 = 1 then update cup_ties set home = w, updated_at = now() where season_no = t.season_no and round = t.round + 1 and slot = (t.slot + 1) / 2;
    else update cup_ties set away = w, updated_at = now() where season_no = t.season_no and round = t.round + 1 and slot = (t.slot + 1) / 2; end if;
    select * into nx from cup_ties where season_no = t.season_no and round = t.round + 1 and slot = (t.slot + 1) / 2;
    if nx.home is not null and nx.away is not null and nx.status = 'pending' then
      update cup_ties set status = 'open', updated_at = now() where id = nx.id;
      perform efel_cup_open_leg(nx.id, 1);
    end if;
    perform efel_news('note', jsonb_build_object('text', format('Κύπελλο EFEL, %s: η %s προκρίνεται%s.', lower(efel_cup_round_name(t.round, false)), wn, how), 'cup', true));
  else
    perform efel_news('note', jsonb_build_object('text', format('Η %s κατέκτησε το Κύπελλο EFEL της σεζόν %s!', wn, t.season_no), 'cup', true));
    perform efel_notify_all('league', 'Κυπελλούχος η ' || wn || '!', 'Τελικός Κυπέλλου EFEL. Τα έπαθλα μπήκαν στα ταμεία.', '#matches', 'cup_winner:' || t.season_no);
  end if;
  perform efel_log('cup_tie_final', jsonb_build_object('tie', p_tie, 'round', t.round, 'agg', jsonb_build_array(t.hg, t.ag), 'winner', w, 'pay', pay, 'admin', p_admin));
end $function$;

-- Μετά από κάθε αγώνα: σύνολο, επόμενος αγώνας ή απόφαση
create or replace function public.efel_cup_tie_progress(p_tie int, p_admin boolean) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare t cup_ties; l1 cup_legs; l2 cup_legs; l3 cup_legs; ah int; aa int; w int;
begin
  select * into t from cup_ties where id = p_tie for update;
  if t.status = 'final' then return; end if;
  select * into l1 from cup_legs where tie_id = p_tie and leg = 1;
  select * into l2 from cup_legs where tie_id = p_tie and leg = 2;
  select * into l3 from cup_legs where tie_id = p_tie and leg = 3;
  if t.round = 3 then
    if l1.status = 'final' then
      update cup_ties set hg = l1.hg, ag = l1.ag, updated_at = now() where id = p_tie;
      w := case when l1.hg > l1.ag then l1.home when l1.ag > l1.hg then l1.away else l1.pens end;
      perform efel_cup_tie_decide(p_tie, w, p_admin);
    end if;
    return;
  end if;
  if l1.status is distinct from 'final' then return; end if;
  ah := l1.hg + coalesce(case when l2.status = 'final' then l2.ag end, 0);
  aa := l1.ag + coalesce(case when l2.status = 'final' then l2.hg end, 0);
  update cup_ties set hg = ah, ag = aa, updated_at = now() where id = p_tie;
  if l2.id is null then perform efel_cup_open_leg(p_tie, 2); return; end if;
  if l2.status <> 'final' then return; end if;
  if ah <> aa then perform efel_cup_tie_decide(p_tie, case when ah > aa then t.home else t.away end, p_admin); return; end if;
  if l3.id is null then perform efel_cup_open_leg(p_tie, 3); return; end if;
  if l3.status = 'final' then
    w := case when l3.hg > l3.ag then l3.home when l3.ag > l3.hg then l3.away else l3.pens end;
    perform efel_cup_tie_decide(p_tie, w, p_admin);
  end if;
end $function$;

-- Κλείνει ένας αγώνας (από επιβεβαίωση ή απόφαση διοργάνωσης)
create or replace function public.efel_cup_leg_finalize(p_leg int, p_hg int, p_ag int, p_pens int, p_admin boolean) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare l cup_legs; t cup_ties; pw int; u uuid; k int; sc text; nm text;
begin
  select * into l from cup_legs where id = p_leg for update;
  if not found then raise exception 'Δεν βρέθηκε ο αγώνας Κυπέλλου.'; end if;
  if l.status = 'final' then return; end if;
  if p_hg is null or p_ag is null or p_hg < 0 or p_ag < 0 or p_hg > 30 or p_ag > 30 then raise exception 'Μη έγκυρο σκορ.'; end if;
  pw := case when p_hg = p_ag and efel_cup_leg_decisive(p_leg) then p_pens end;
  if p_hg = p_ag and efel_cup_leg_decisive(p_leg) and (pw is null or pw not in (l.home, l.away)) then
    raise exception 'Ισόπαλο σκορ: δήλωσε ποια ομάδα πέρασε στα πέναλτι.'; end if;
  update cup_legs set hg = p_hg, ag = p_ag, pens = pw, status = 'final', by_admin = p_admin, updated_at = now() where id = p_leg;
  select * into t from cup_ties where id = l.tie_id;
  begin
    foreach k in array array[l.home, l.away] loop
      u := efel_club_user(k);
      if u is not null then perform efel_xp_award(u, 'cup', 'L' || p_leg, 30 + case when (k = l.home and p_hg > p_ag) or (k = l.away and p_ag > p_hg) or k = pw then 10 else 0 end); end if;
    end loop;
  exception when others then raise warning 'cup xp: %', sqlerrm;
  end;
  nm := efel_cup_leg_name(t.round, l.leg);
  sc := format('%s %s-%s %s', (select name from clubs where id = l.home), p_hg, p_ag, (select name from clubs where id = l.away))
        || case when pw is not null then format(' (στα πέναλτι πέρασε η %s)', (select name from clubs where id = pw)) else '' end;
  perform efel_news('note', jsonb_build_object('text', format('Κύπελλο EFEL, %s: %s.', lower(left(nm, 1)) || substr(nm, 2), sc), 'cup', true));
  perform efel_log('cup_leg_final', jsonb_build_object('leg', p_leg, 'tie', l.tie_id, 'hg', p_hg, 'ag', p_ag, 'pens', pw, 'admin', p_admin));
  perform efel_cup_tie_progress(l.tie_id, p_admin);
end $function$;

-- Δήλωση, επιβεβαίωση, διαφωνία, απόφαση διοργάνωσης: ανά αγώνα
drop function if exists public.efel_cup_report(integer, integer, integer, integer, text);
create or replace function public.efel_cup_report(p_leg int, p_hg int, p_ag int, p_pens int, p_proof text) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare c int := efel_require_club(); l cup_legs; bad text; proof text; pw int; dec boolean;
begin
  select * into l from cup_legs where id = p_leg for update;
  if not found or c not in (l.home, l.away) then raise exception 'Δεν είναι δικός σου αγώνας.'; end if;
  if l.status not in ('open', 'disputed') then raise exception 'Το σκορ έχει ήδη δηλωθεί.'; end if;
  if p_hg is null or p_ag is null or p_hg < 0 or p_ag < 0 or p_hg > 30 or p_ag > 30 then raise exception 'Μη έγκυρο σκορ.'; end if;
  dec := efel_cup_leg_decisive(p_leg);
  pw := case when p_hg = p_ag and dec then p_pens end;
  if p_hg = p_ag and dec and (pw is null or pw not in (l.home, l.away)) then
    raise exception 'Ισόπαλο σκορ: δήλωσε ποια ομάδα πέρασε στα πέναλτι.'; end if;
  bad := efel_squad_short(c);
  if bad <> '' then raise exception '%', bad; end if;
  proof := coalesce(p_proof, l.proof_url);
  if proof is null or proof !~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/proofs/' then
    raise exception 'Χωρίς screenshot του τελικού σκορ η δήλωση δεν γίνεται δεκτή. Ανέβασε την εικόνα και ξαναδοκίμασε.';
  end if;
  bad := efel_lineup_inactive(c);
  if bad is not null then
    raise exception 'Στην αποστολή σου υπάρχουν κάρτες χωρίς ενεργοποίηση (%). Ενεργοποίησέ τες ή βγάλε τες από την ομάδα και ξαναδοκίμασε.', bad;
  end if;
  update cup_legs set hg = p_hg, ag = p_ag, pens = pw, status = 'reported', reported_by = c, proof_url = proof, updated_at = now() where id = p_leg;
  perform efel_notify_clubs(array[l.home, l.away], 'league',
    format('Σκορ Κυπέλλου: %s %s-%s %s', (select name from clubs where id = l.home), p_hg, p_ag, (select name from clubs where id = l.away)),
    case when pw is not null then format('Στα πέναλτι πέρασε η %s. ', (select name from clubs where id = pw)) else '' end || 'Δες το screenshot και επιβεβαίωσε.',
    '#matches', 'cup_reported:' || p_leg || ':' || extract(epoch from now())::bigint);
  perform efel_log('cup_report', jsonb_build_object('leg', p_leg, 'hg', p_hg, 'ag', p_ag, 'pens', pw));
end $function$;
grant execute on function public.efel_cup_report(int, int, int, int, text) to authenticated;

drop function if exists public.efel_cup_confirm(integer);
create or replace function public.efel_cup_confirm(p_leg int) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare c int := efel_my_club(); l cup_legs; bad text;
begin
  select * into l from cup_legs where id = p_leg for update;
  if not found or l.status <> 'reported' then raise exception 'Δεν υπάρχει σκορ προς επιβεβαίωση.'; end if;
  if not efel_is_admin() and (c is null or c not in (l.home, l.away) or c = l.reported_by) then
    raise exception 'Το σκορ το επιβεβαιώνει ο αντίπαλος.'; end if;
  if c in (l.home, l.away) and c <> l.reported_by then
    bad := efel_squad_short(c);
    if bad <> '' then raise exception '%', bad; end if;
    bad := efel_lineup_inactive(c);
    if bad is not null then
      raise exception 'Στην αποστολή σου υπάρχουν κάρτες χωρίς ενεργοποίηση (%). Ενεργοποίησέ τες ή βγάλε τες από την ομάδα και ξαναδοκίμασε.', bad;
    end if;
  end if;
  perform efel_cup_leg_finalize(p_leg, l.hg, l.ag, l.pens, false);
end $function$;
grant execute on function public.efel_cup_confirm(int) to authenticated;

drop function if exists public.efel_cup_dispute(integer);
create or replace function public.efel_cup_dispute(p_leg int) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare c int := efel_require_club(); l cup_legs;
begin
  select * into l from cup_legs where id = p_leg for update;
  if not found or l.status <> 'reported' or c not in (l.home, l.away) or c = l.reported_by then
    raise exception 'Δεν μπορείς να αμφισβητήσεις αυτό το σκορ.'; end if;
  update cup_legs set status = 'disputed', updated_at = now() where id = p_leg;
  perform efel_notify_clubs(array[l.home, l.away], 'league', 'Διαφωνία σε αγώνα Κυπέλλου',
    format('%s – %s: δηλώστε ξανά το σωστό σκορ.', (select name from clubs where id = l.home), (select name from clubs where id = l.away)),
    '#matches', 'cup_disputed:' || p_leg || ':' || extract(epoch from now())::bigint);
  perform efel_log('cup_dispute', jsonb_build_object('leg', p_leg));
end $function$;
grant execute on function public.efel_cup_dispute(int) to authenticated;

drop function if exists public.efel_admin_cup_set(integer, integer, integer, integer);
create or replace function public.efel_admin_cup_set(p_leg int, p_hg int, p_ag int, p_pens int) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare l cup_legs;
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  select * into l from cup_legs where id = p_leg for update;
  if not found then raise exception 'Δεν βρέθηκε ο αγώνας Κυπέλλου.'; end if;
  if l.status = 'final' then raise exception 'Ο αγώνας έχει κλείσει. Άνοιξέ τον ξανά πρώτα.'; end if;
  perform efel_cup_leg_finalize(p_leg, p_hg, p_ag, p_pens, true);
end $function$;
grant execute on function public.efel_admin_cup_set(int, int, int, int) to authenticated;

-- Άνοιγμα ξανά ενός αγώνα (admin). Αν το ζευγάρι είχε κριθεί, ακυρώνονται έπαθλα και πρόκριση·
-- οι επόμενοι αγώνες του ζευγαριού σβήνονται.
drop function if exists public.efel_admin_cup_reopen(integer);
create or replace function public.efel_admin_cup_reopen(p_leg int) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare l cup_legs; t cup_ties; nx cup_ties; k text; v int;
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  select * into l from cup_legs where id = p_leg for update;
  if not found then raise exception 'Δεν βρέθηκε ο αγώνας Κυπέλλου.'; end if;
  select * into t from cup_ties where id = l.tie_id for update;
  if exists (select 1 from cup_legs x where x.tie_id = l.tie_id and x.leg > l.leg and x.status <> 'open') then
    raise exception 'Ο επόμενος αγώνας του ζευγαριού έχει ήδη δηλωθεί. Άνοιξε πρώτα εκείνον.'; end if;
  if t.status = 'final' then
    if t.round < 3 then
      select * into nx from cup_ties where season_no = t.season_no and round = t.round + 1 and slot = (t.slot + 1) / 2 for update;
      if exists (select 1 from cup_legs x where x.tie_id = nx.id and x.status <> 'open') then
        raise exception 'Ο % έχει ήδη ξεκινήσει. Άνοιξε πρώτα εκείνον.', lower(efel_cup_round_name(nx.round, false)); end if;
      delete from cup_legs where tie_id = nx.id;
      if t.slot % 2 = 1 then update cup_ties set home = null, status = 'pending', hg = null, ag = null, updated_at = now() where id = nx.id;
      else update cup_ties set away = null, status = 'pending', hg = null, ag = null, updated_at = now() where id = nx.id; end if;
    end if;
    for k, v in select key, value::int from jsonb_each_text(coalesce(t.paid, '{}')) loop
      update clubs set budget = budget - v, earned = earned - v where id = k::int;
    end loop;
  end if;
  delete from manager_xp where kind = 'cup' and ref in (select 'L' || x.id from cup_legs x where x.tie_id = l.tie_id and x.leg >= l.leg);
  delete from cup_legs where tie_id = l.tie_id and leg > l.leg;
  update cup_legs set hg = null, ag = null, pens = null, status = 'open', reported_by = null, by_admin = false, updated_at = now() where id = p_leg;
  update cup_ties set status = 'open', winner = null, pens = null, paid = null, by_admin = false, updated_at = now(),
         hg = case when l.leg = 1 or t.round = 3 then null else hg end, ag = case when l.leg = 1 or t.round = 3 then null else ag end
   where id = l.tie_id;
  if l.leg = 2 then
    update cup_ties x set hg = y.hg, ag = y.ag from cup_legs y where x.id = l.tie_id and y.tie_id = l.tie_id and y.leg = 1;
  end if;
  perform efel_log('cup_reopen', jsonb_build_object('leg', p_leg, 'tie', l.tie_id, 'was', l.status, 'tie_was', t.status));
end $function$;
grant execute on function public.efel_admin_cup_reopen(int) to authenticated;

-- Σκόρερ ανά αγώνα
drop function if exists public.efel_cup_scorers(int, jsonb);
create or replace function public.efel_cup_scorers(p_leg int, p_items jsonb) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare l cup_legs; c int := efel_my_club(); mine int; tot int := 0; it jsonb; pid bigint; g int;
begin
  if auth.uid() is null then raise exception 'Συνδέσου πρώτα.'; end if;
  select * into l from cup_legs where id = p_leg;
  if not found then raise exception 'Δεν βρέθηκε ο αγώνας Κυπέλλου.'; end if;
  if c is null or c not in (l.home, l.away) then raise exception 'Σκόρερ δηλώνει μόνο ο προπονητής των δύο ομάδων.'; end if;
  if l.status not in ('reported', 'final') or l.hg is null then raise exception 'Οι σκόρερ δηλώνονται αφού δηλωθεί το σκορ.'; end if;
  if l.season_no <> cfg_int('season_no') then raise exception 'Η σεζόν αυτού του αγώνα έχει κλείσει.'; end if;
  mine := case when c = l.home then l.hg else l.ag end;
  if jsonb_typeof(coalesce(p_items, '[]')) <> 'array' then raise exception 'Λάθος μορφή.'; end if;
  for it in select * from jsonb_array_elements(coalesce(p_items, '[]')) loop
    pid := (it->>'player')::bigint; g := coalesce((it->>'goals')::int, 0);
    if g < 1 or g > 30 then raise exception 'Λάθος αριθμός γκολ.'; end if;
    if not exists (select 1 from roster where club_id = c and player_id = pid) then raise exception 'Ο σκόρερ πρέπει να είναι στο ρόστερ σου.'; end if;
    tot := tot + g;
  end loop;
  if tot > mine then raise exception 'Δήλωσες % γκολ, αλλά η ομάδα σου έβαλε % (τα πέναλτι της διαδικασίας δεν μετράνε).', tot, mine; end if;
  delete from cup_scorers where leg_id = p_leg and club_id = c;
  insert into cup_scorers(leg_id, club_id, player_id, goals, user_id)
    select p_leg, c, (x->>'player')::bigint, sum((x->>'goals')::int), auth.uid()
      from jsonb_array_elements(coalesce(p_items, '[]')) x group by (x->>'player')::bigint;
  perform efel_log('cup_scorers', jsonb_build_object('leg', p_leg, 'items', p_items));
end $function$;
revoke all on function public.efel_cup_scorers(int, jsonb) from public, anon;
grant execute on function public.efel_cup_scorers(int, jsonb) to authenticated;

create or replace function public.efel_cup_top_scorers(p_season int default null)
returns table(player_id bigint, club_id int, goals int)
language sql stable security definer set search_path to 'public' as $function$
  select s.player_id, (array_agg(s.club_id order by l.updated_at desc))[1], sum(s.goals)::int
    from cup_scorers s join cup_legs l on l.id = s.leg_id
   where l.status = 'final' and l.season_no = coalesce(p_season, cfg_int('season_no'))
   group by s.player_id order by 3 desc $function$;
grant execute on function public.efel_cup_top_scorers(int) to anon, authenticated;

-- Κλήρωση: προαιρετική σειρά 8 συλλόγων (1-2, 3-4, 5-6, 7-8)· ο πρώτος κάθε ζευγαριού έχει έδρα στον Α΄ αγώνα
drop function if exists public.efel_admin_cup_draw();
create or replace function public.efel_admin_cup_draw(p_order int[] default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $function$
declare sn int := cfg_int('season_no'); ids int[]; i int; txt text := ''; tid int;
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  perform pg_advisory_xact_lock(hashtext('efel_cup'));
  if exists (select 1 from cup_ties where season_no = sn) then raise exception 'Η κλήρωση του Κυπέλλου έχει ήδη γίνει για αυτή τη σεζόν.'; end if;
  select array_agg(c.id order by random()) into ids
    from clubs c join leagues l on l.id = c.league_id where l.kind = 'human';
  if coalesce(array_length(ids, 1), 0) <> 8 then
    raise exception 'Το Κύπελλο θέλει ακριβώς 8 συλλόγους στην ανθρώπινη λίγκα (βρέθηκαν %).', coalesce(array_length(ids, 1), 0);
  end if;
  if p_order is not null then
    if array_length(p_order, 1) <> 8 or (select count(distinct x) from unnest(p_order) x) <> 8
       or exists (select 1 from unnest(p_order) x where x <> all(ids)) then
      raise exception 'Η σειρά της κλήρωσης πρέπει να έχει και τους 8 συλλόγους της λίγκας από μία φορά.'; end if;
    ids := p_order;
  end if;
  insert into cup_ties(season_no, round, slot) values (sn, 2, 1), (sn, 2, 2), (sn, 3, 1);
  for i in 1..4 loop
    insert into cup_ties(season_no, round, slot, home, away, status) values (sn, 1, i, ids[2*i-1], ids[2*i], 'open') returning id into tid;
    insert into cup_legs(tie_id, season_no, leg, home, away) values (tid, sn, 1, ids[2*i-1], ids[2*i]);
    txt := txt || case when i > 1 then ' · ' else '' end
        || (select name from clubs where id = ids[2*i-1]) || ' – ' || (select name from clubs where id = ids[2*i]);
  end loop;
  perform efel_news('note', jsonb_build_object('text', 'Κλήρωση Κυπέλλου EFEL. Προημιτελικοί: ' || txt || '.', 'cup', true));
  perform efel_notify_all('league', 'Κλήρωση Κυπέλλου EFEL', 'Προημιτελικοί: ' || txt || '. Μέσα-έξω, μετράει το σύνολο· χωρίς προθεσμία.', '#matches', 'cup_draw:' || sn);
  perform efel_log('cup_draw', jsonb_build_object('season', sn, 'order', to_jsonb(ids), 'given', p_order is not null));
  return jsonb_build_object('season', sn, 'ties', 4);
end $function$;
revoke all on function public.efel_admin_cup_draw(int[]) from public, anon;
grant execute on function public.efel_admin_cup_draw(int[]) to authenticated;

-- Παλιά συνάρτηση μονού αγώνα: δεν χρησιμοποιείται πια
drop function if exists public.efel_cup_finalize(integer, integer, integer, integer, boolean);

-- Τροπαιοθήκη: ρεκόρ και καριέρα από τους αγώνες (cup_legs), όχι από το σύνολο του ζευγαριού
do $do$ declare src text; a text := 'select t.id, ''cup'', t.season_no, t.updated_at, x.club, x.f, x.a, x.opp
      from cup_ties t'; b text := 'select t.id, ''cup'', t.season_no, t.updated_at, x.club, x.f, x.a, x.opp
      from cup_legs t';
begin
  select pg_get_functiondef('public.efel_trophy_cabinet'::regproc) into src;
  if position(b in src) > 0 then return; end if;
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor trophy_cabinet'; end if;
  execute replace(src, a, b);
end $do$;

-- Μηδενισμός αποτελεσμάτων: ανοίγει τον Α΄ αγώνα κάθε ζευγαριού που έχει δηλωμένο αγώνα, από τον τελικό προς τα πίσω
do $do$ declare src text;
  a text := $a$for ct in select id from cup_ties where season_no = cfg_int('season_no') and status in ('final', 'reported', 'disputed') order by round desc, slot loop
    perform efel_admin_cup_reopen(ct.id);$a$;
  b text := $b$for ct in select l.id from cup_legs l join cup_ties t on t.id = l.tie_id where t.season_no = cfg_int('season_no') and l.status <> 'open' order by t.round desc, t.slot, l.leg desc loop
    perform efel_admin_cup_reopen(ct.id);$b$;
begin
  select pg_get_functiondef('public.efel_admin_reset_results'::regproc) into src;
  if position(b in src) > 0 then return; end if;
  if position(a in src) = 0 then raise exception 'anchor reset_results'; end if;
  execute replace(src, a, b);
end $do$;

-- Φόντο «Σκόρερ Κυπέλλου» (cupboot) στον πρώτο σκόρερ του Κυπέλλου (ισοβαθμία: όλοι)
create or replace function public.efel_player_badges()
 returns table(player_id bigint, club_id integer, badge text, value integer)
 language sql stable security definer set search_path to 'public'
as $function$
  with k as (select cfg_int('season_no')::int as sn,
                    coalesce(cfg_int('form_mid_win_pct'), 3)::int as mw, coalesce(cfg_int('form_mid_role_pct'), 2)::int as mr),
  fm as (
    select m.id, m.home, m.away, m.hg, m.ag, m.updated_at from k, matches m join leagues l on l.id = m.league_id
     where l.kind = 'human' and m.season_no = k.sn and m.status = 'final' and not coalesce(m.simulated, false)),
  side as (
    select fm.id as match_id, c.club as club_id, fm.updated_at,
           case when c.club = fm.home then fm.hg else fm.ag end as gf,
           case when c.club = fm.home then fm.ag else fm.hg end as ga
      from fm cross join lateral (values (fm.home), (fm.away)) c(club)),
  xi as (
    select a.player_id, a.club_id, efel_form_role(p.pos) as role, s.gf, s.ga
      from appearances a join side s on s.match_id = a.match_id and s.club_id = a.club_id
      join players p on p.id = a.player_id
     where a.kind = 'xi' and a.comp = 'league'),
  goals as (
    select s.player_id, s.club_id, sum(s.goals)::int as g
      from match_scorers s join side d on d.match_id = s.match_id and d.club_id = s.club_id
     group by s.player_id, s.club_id),
  cs as (
    select player_id, club_id, count(*)::int as n from xi where role = 'gk' and ga = 0 group by player_id, club_id),
  mid as (
    select player_id, club_id, floor(sum(
             case when gf > ga then k.mw else 0 end
           + case role when 'dmf' then case when ga <= 1 then k.mr else 0 end
                       when 'amf' then case when gf >= 3 then k.mr else 0 end
                       else case when ga <= 1 then k.mr / 2.0 else 0 end + case when gf >= 3 then k.mr / 2.0 else 0 end end))::int as n
      from k, xi where role in ('dmf','cmf','amf') group by player_id, club_id),
  def_club as (
    select club_id, count(*) as played, sum(ga)::numeric / count(*) as gapm from side group by club_id),
  rank_def as (
    select d.club_id, d.played, dense_rank() over (order by d.gapm) as dr from def_club d
     where d.played * 2 >= (select max(played) from def_club)),
  wall as (
    select x.player_id, x.club_id, count(*)::int as n, b.dr from xi x join rank_def b on b.club_id = x.club_id
     where x.role = 'def' and b.dr <= 3 group by x.player_id, x.club_id, b.played, b.dr having count(*) * 2 >= b.played),
  last3 as (
    select s.club_id, s.match_id from (
      select s.*, row_number() over (partition by s.club_id order by s.updated_at desc, s.match_id desc) as rn from side s) s
     where s.rn <= 3),
  streak as (
    select g.player_id, g.club_id, count(*)::int as n
      from match_scorers g join last3 l on l.match_id = g.match_id and l.club_id = g.club_id
     group by g.player_id, g.club_id
    having count(*) = 3),
  saga as (
    select t.player_id, t.winner_club as club_id, max(b.amount)::int as amount
      from transfer_sagas t join saga_bids b on b.saga_id = t.id and b.club_id = t.winner_club
     where t.status = 'done' and t.winner_club is not null
       and t.started_at >= coalesce((cfg('season_start') #>> '{}')::date, '2000-01-01'::date)
     group by t.player_id, t.winner_club),
  medal as (
    select 'boot' as kind, player_id, club_id, g as v, dense_rank() over (order by g desc) as dr from goals where g > 0
    union all
    select 'glove', player_id, club_id, n, dense_rank() over (order by n desc) from cs where n > 0
    union all
    select 'maestro', player_id, club_id, n, dense_rank() over (order by n desc) from mid where n > 0
    union all
    select 'wall', player_id, club_id, n, dr from wall),
  cupg as (
    select s.player_id, s.club_id, sum(s.goals)::int as g
      from k, cup_scorers s join cup_legs l on l.id = s.leg_id
     where l.season_no = k.sn and l.status = 'final' group by s.player_id, s.club_id),
  b as (
    select a.player_id, a.club_id, 'golden_ball'::text as badge, a.value
      from k, season_awards a where a.kind = 'golden_ball' and a.season_no = k.sn - 1 and a.player_id is not null
    union all
    select player_id, club_id, kind || case dr when 1 then '' else dr::text end, v from medal where dr <= 3
    union all
    select player_id, club_id, 'transfer', amount from saga where amount = (select max(amount) from saga)
    union all
    select player_id, club_id, 'streak', n from streak
    union all
    select player_id, club_id, 'cupboot', g from cupg where g > 0 and g = (select max(g) from cupg))
  select b.player_id, b.club_id, b.badge, b.value from b
    join roster r on r.player_id = b.player_id and r.club_id = b.club_id
  union all
  select x.player_id, r.club_id, case x.kind when 'season' then 'xi_season' else 'xi_half' end, x.score::int
    from k, best_xi x join roster r on r.player_id = x.player_id
   where (x.kind = 'season' and x.season_no = k.sn - 1) or (x.kind = 'half' and x.season_no = k.sn)
$function$;

