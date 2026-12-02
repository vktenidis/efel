-- efel-prod145 (Billy 2/12, εγκρίθηκε το έγγραφο «Προτάσεις σχεδιασμού»): XP και levels manager.
-- XP ανά ενέργεια με όρια ανά εβδομάδα/μέρα, διπλό XP τις 14 πρώτες μέρες του manager.
-- Οφέλη στη βάση: L3 +1 κρυφή προσφορά ανά γύρο, L4 +1 πληρωμένο φιλικό τη βδομάδα, L5 +1 ανοιχτό αίτημα scouting,
-- L8 +5% εισιτήρια φιλικών, L9 δικό σου πρωτοσέλιδο μία φορά τη σεζόν. Τα υπόλοιπα (περιγράμματα, αναφορά αντιπάλου,
-- βοηθός χωρίς παραίτηση, σήμα στο Hall of Fame) είναι στην εφαρμογή.

create table if not exists public.manager_xp (
  id bigserial primary key,
  user_id uuid not null,
  kind text not null,
  ref text not null,
  xp int not null,
  created_at timestamptz not null default now(),
  unique (user_id, kind, ref)
);
create index if not exists manager_xp_user on public.manager_xp (user_id, kind, created_at desc);
alter table public.manager_xp enable row level security;
drop policy if exists manager_xp_read on public.manager_xp;
create policy manager_xp_read on public.manager_xp for select to authenticated using (true);
revoke insert, update, delete on public.manager_xp from anon, authenticated;

insert into config(key, value) values
  ('xp_levels', '[0,100,250,450,700,1000,1400,1900,2500,3200]'::jsonb),
  ('xp_enabled', 'true'::jsonb)
on conflict (key) do nothing;

create or replace function public.efel_level_of(p_xp int) returns int language sql immutable as $$
  select coalesce((select count(*) from jsonb_array_elements_text('[0,100,250,450,700,1000,1400,1900,2500,3200]'::jsonb) t(v) where t.v::int <= p_xp), 1)::int $$;

create or replace function public.efel_user_level(p_user uuid) returns int language sql stable security definer set search_path to 'public' as $$
  select efel_level_of(coalesce((select sum(xp) from manager_xp where user_id = p_user), 0)::int) $$;

-- όρια: friendly 5/εβδομάδα, live 3/εβδομάδα, assistant 5/μέρα
create or replace function public.efel_xp_award(p_user uuid, p_kind text, p_ref text, p_xp int)
 returns int language plpgsql security definer set search_path to 'public' as $function$
declare cap int; win interval; n int; first_at timestamptz; x int := p_xp;
begin
  if p_user is null or p_xp <= 0 or coalesce((cfg('xp_enabled') #>> '{}')::boolean, true) is false then return 0; end if;
  cap := case p_kind when 'friendly' then 5 when 'live' then 3 when 'assistant' then 5 else null end;
  win := case p_kind when 'assistant' then interval '1 day' else interval '7 days' end;
  if cap is not null then
    select count(*) into n from manager_xp where user_id = p_user and kind = p_kind and created_at > now() - win;
    if n >= cap then return 0; end if;
  end if;
  select min(started_at) into first_at from club_managers where user_id = p_user;
  if first_at is not null and first_at > now() - interval '14 days' then x := x * 2; end if;
  insert into manager_xp(user_id, kind, ref, xp) values (p_user, p_kind, p_ref, x) on conflict do nothing;
  if not found then return 0; end if;
  return x;
end $function$;
revoke execute on function public.efel_xp_award(uuid, text, text, int) from public, anon, authenticated;

create or replace function public.efel_club_user(p_club int) returns uuid language sql stable security definer set search_path to 'public' as $$
  select user_id from club_managers where club_id = p_club and ended_at is null order by started_at desc limit 1 $$;

-- αγώνας πρωταθλήματος που οριστικοποιήθηκε (όχι προσομοίωση)
create or replace function public.efel_trg_xp_match() returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare u uuid; c int; won boolean;
begin
  if new.status = 'final' and old.status is distinct from 'final' and not coalesce(new.simulated, false)
     and exists (select 1 from leagues where id = new.league_id and kind = 'human') then
    foreach c in array array[new.home, new.away] loop
      u := efel_club_user(c);
      if u is not null then
        won := (c = new.home and new.hg > new.ag) or (c = new.away and new.ag > new.hg);
        perform efel_xp_award(u, 'match', new.id::text, 30 + case when won then 10 else 0 end);
      end if;
    end loop;
    if old.status = 'reported' and auth.uid() is not null and old.updated_at > now() - interval '24 hours' then
      perform efel_xp_award(auth.uid(), 'confirm', new.id::text, 5);
    end if;
  end if;
  return null;
end $function$;
drop trigger if exists xp_match on public.matches;
create trigger xp_match after update of status on public.matches for each row execute function public.efel_trg_xp_match();

create or replace function public.efel_trg_xp_friendly() returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare c int;
begin
  if new.status = 'final' and old.status is distinct from 'final' then
    foreach c in array array[new.home, new.away] loop perform efel_xp_award(efel_club_user(c), 'friendly', new.id::text, 10); end loop;
  end if;
  return null;
end $function$;
drop trigger if exists xp_friendly on public.friendlies;
create trigger xp_friendly after update of status on public.friendlies for each row execute function public.efel_trg_xp_friendly();

create or replace function public.efel_trg_xp_live() returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if new.match_id is not null then perform efel_xp_award(new.user_id, 'live', 'm' || new.match_id, 15); end if;
  return null;
end $function$;
drop trigger if exists xp_live on public.live_streams;
create trigger xp_live after insert on public.live_streams for each row execute function public.efel_trg_xp_live();

create or replace function public.efel_trg_xp_roster() returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  perform efel_xp_award(efel_club_user(new.club_id), 'transfer', new.club_id || ':' || new.player_id || ':' || to_char(now(), 'YYYYMMDD'), 10);
  return null;
end $function$;
drop trigger if exists xp_roster on public.roster;
create trigger xp_roster after insert on public.roster for each row execute function public.efel_trg_xp_roster();

create or replace function public.efel_trg_xp_scout() returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then perform efel_xp_award(new.user_id, 'scout', new.id::text, 20); end if;
  return null;
end $function$;
drop trigger if exists xp_scout on public.scout_requests;
create trigger xp_scout after update of status on public.scout_requests for each row execute function public.efel_trg_xp_scout();

create or replace function public.efel_trg_xp_post() returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  perform efel_xp_award(coalesce(new.user_id, auth.uid()), 'post', new.match_id::text, 3);
  return null;
end $function$;
drop trigger if exists xp_statement on public.match_statements;
create trigger xp_statement after insert on public.match_statements for each row execute function public.efel_trg_xp_post();
drop trigger if exists xp_scorers on public.match_scorers;
create trigger xp_scorers after insert on public.match_scorers for each row execute function public.efel_trg_xp_post();

create or replace function public.efel_trg_xp_pace() returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  perform efel_xp_award(new.user_id, 'pace', new.stage_key, 5);
  return null;
end $function$;
drop trigger if exists xp_pace on public.pace_votes;
create trigger xp_pace after insert on public.pace_votes for each row execute function public.efel_trg_xp_pace();

revoke execute on function public.efel_trg_xp_match(), public.efel_trg_xp_friendly(), public.efel_trg_xp_live(), public.efel_trg_xp_roster(),
  public.efel_trg_xp_scout(), public.efel_trg_xp_post(), public.efel_trg_xp_pace() from public, anon, authenticated;

-- βοηθός: καλείται από την εφαρμογή (1 XP, έως 5 τη μέρα)
create or replace function public.efel_xp_assistant() returns int language plpgsql security definer set search_path to 'public' as $function$
begin
  if auth.uid() is null then return 0; end if;
  return efel_xp_award(auth.uid(), 'assistant', to_char(now(), 'YYYYMMDDHH24MISSMS'), 1);
end $function$;
revoke execute on function public.efel_xp_assistant() from public, anon;
grant execute on function public.efel_xp_assistant() to authenticated;

-- levels όλων (για προφίλ, περιγράμματα, Hall of Fame)
create or replace function public.efel_levels() returns table(user_id uuid, xp int, level int) language sql stable security definer set search_path to 'public' as $$
  select user_id, sum(xp)::int, efel_level_of(sum(xp)::int) from manager_xp group by user_id $$;
revoke execute on function public.efel_levels() from public, anon;
grant execute on function public.efel_levels() to authenticated;

-- L3: +1 κρυφή προσφορά ανά γύρο
CREATE OR REPLACE FUNCTION public.efel_place_bid(p_player bigint, p_amount integer)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); rd bid_rounds; pr int; n int; other bigint; bud bigint; e text; lim int;
begin
  perform efel_lock_clubs(array[c]);
  select * into rd from bid_rounds where status = 'open' limit 1;
  if not found then raise exception 'Δεν υπάρχει ανοιχτός γύρος προσφορών.'; end if;
  if rd.closes_at is not null and now() > rd.closes_at then raise exception 'Ο γύρος έχει λήξει.'; end if;
  if exists (select 1 from roster where player_id = p_player) then raise exception 'Ο παίκτης ανήκει ήδη σε σύλλογο.'; end if;
  select price into pr from players where id = p_player;
  if p_amount < pr then raise exception 'Η ελάχιστη προσφορά είναι % GP.', efel_fmt(pr); end if;
  lim := cfg_int('bids_per_round') + (efel_user_level(auth.uid()) >= 3)::int;
  select count(*) into n from bids where round_id = rd.id and club_id = c and player_id <> p_player;
  if n >= lim then raise exception 'Έφτασες το όριο προσφορών του γύρου.'; end if;
  select coalesce(sum(amount),0) into other from bids where round_id = rd.id and club_id = c and player_id <> p_player;
  select budget into bud from clubs where id = c;
  if other + p_amount > bud then raise exception 'Οι προσφορές σου ξεπερνούν το budget.'; end if;
  e := efel_check_add(c, p_player, p_amount);
  if e <> '' then raise exception '%', e; end if;
  insert into bids(round_id, club_id, player_id, amount) values (rd.id, c, p_player, p_amount)
    on conflict (round_id, club_id, player_id) do update set amount = excluded.amount, created_at = now();
end $function$;

-- L4: +1 πληρωμένο φιλικό τη βδομάδα · L8: +5% στα εισιτήρια
CREATE OR REPLACE FUNCTION public.efel_friendly_pay(f friendlies)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare fee int := cfg_int('friendly_fee'); win int := cfg_int('friendly_win'); wk int := cfg_int('friendly_week_max');
        pair int := cfg_int('friendly_pair_week_max'); since timestamptz := now() - interval '7 days';
        ph int := 0; pa int := 0; npair int; nh int; na int; fh int; fa int; lh int; la int; wh int; wa int;
begin
  perform efel_lock_clubs(array[f.home, f.away]);
  lh := efel_user_level(efel_club_user(f.home)); la := efel_user_level(efel_club_user(f.away));
  wh := wk + (lh >= 4)::int; wa := wk + (la >= 4)::int;
  select count(*) into npair from friendlies where id <> f.id and status = 'final' and paid is not null and updated_at >= since
    and ((home = f.home and away = f.away) or (home = f.away and away = f.home)) and ((paid->>'h')::int > 0 or (paid->>'a')::int > 0);
  select count(*) into nh from friendlies where id <> f.id and status = 'final' and updated_at >= since
    and ((home = f.home and (paid->>'h')::int > 0) or (away = f.home and (paid->>'a')::int > 0));
  select count(*) into na from friendlies where id <> f.id and status = 'final' and updated_at >= since
    and ((home = f.away and (paid->>'h')::int > 0) or (away = f.away and (paid->>'a')::int > 0));
  if npair < pair then
    if nh < wh then ph := fee + case when f.hg > f.ag then win when f.hg = f.ag then win/2 else 0 end; end if;
    if na < wa then pa := fee + case when f.ag > f.hg then win when f.hg = f.ag then win/2 else 0 end; end if;
  end if;
  fh := coalesce(efel_fan_gate(f.home, f.id), 0);
  fa := coalesce(efel_fan_gate(f.away, f.id), 0);
  if lh >= 8 then fh := round(fh * 1.05); end if;
  if la >= 8 then fa := round(fa * 1.05); end if;
  if ph + fh > 0 then update clubs set budget = budget + ph + fh where id = f.home; end if;
  if pa + fa > 0 then update clubs set budget = budget + pa + fa where id = f.away; end if;
  return jsonb_build_object('h', ph, 'a', pa, 'fh', fh, 'fa', fa);
end $function$;

-- L5: +1 ανοιχτό αίτημα scouting
CREATE OR REPLACE FUNCTION public.efel_scout_request(p_link text, p_proof text, p_note text)
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); rid int; l text := nullif(btrim(p_link), ''); pf text := nullif(btrim(p_proof), ''); lim int;
begin
  perform efel_lock_clubs(array[c]);
  if l is null and pf is null then raise exception 'Βάλε link ή screenshot της κάρτας.'; end if;
  if l is not null and (l !~ '^https://' or length(l) > 500) then raise exception 'Το link πρέπει να ξεκινά με https://'; end if;
  if pf is not null and pf !~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/proofs/' then raise exception 'Μη έγκυρη εικόνα.'; end if;
  if length(coalesce(p_note, '')) > 500 then raise exception 'Η σημείωση είναι πολύ μεγάλη.'; end if;
  lim := 3 + (efel_user_level(auth.uid()) >= 5)::int;
  if (select count(*) from scout_requests where club_id = c and status = 'pending') >= lim then
    raise exception 'Έχεις ήδη % ανοιχτά αιτήματα scouting. Περίμενε απάντηση ή απόσυρε ένα.', lim;
  end if;
  insert into scout_requests(club_id, user_id, link, proof_url, note)
    values (c, auth.uid(), l, pf, nullif(btrim(p_note), '')) returning id into rid;
  perform efel_log('scout_request', jsonb_build_object('id', rid, 'club', c));
  return rid;
end $function$;

-- L9: δικό σου πρωτοσέλιδο, μία φορά τη σεζόν
create or replace function public.efel_my_front(p_text text) returns void language plpgsql security definer set search_path to 'public' as $function$
declare c int := efel_require_club(); t text := btrim(coalesce(p_text, '')); sn int := cfg_int('season_no');
begin
  if efel_user_level(auth.uid()) < 9 then raise exception 'Το δικό σου πρωτοσέλιδο ξεκλειδώνει στο level 9.'; end if;
  if length(t) < 5 or length(t) > 90 then raise exception 'Ο τίτλος θέλει 5 έως 90 χαρακτήρες.'; end if;
  if exists (select 1 from news where type = 'front' and (payload->>'user') = auth.uid()::text and (payload->>'season')::int = sn) then
    raise exception 'Έχεις ήδη το πρωτοσέλιδό σου γι'' αυτή τη σεζόν.';
  end if;
  perform efel_news('front', jsonb_build_object('club', c, 'user', auth.uid(), 'season', sn, 'text', t), (select league_id from clubs where id = c));
end $function$;
revoke execute on function public.efel_my_front(text) from public, anon;
grant execute on function public.efel_my_front(text) to authenticated;
