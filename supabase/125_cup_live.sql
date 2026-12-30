-- 125 (30/12, Billy: «Στο κύπελλο λένε δε μπορούν να κάνουν live»)
-- Η μετάδοση δεχόταν μόνο αγώνα πρωταθλήματος ή φιλικό. Τώρα δέχεται και αγώνα Κυπέλλου, με το ίδιο πριμ και XP του πρωταθλήματος.
-- Τίποτα αναδρομικό. Το υπάρχον efel_go_live2 μένει όπως είναι.
alter table public.live_streams add column if not exists cup_leg_id integer references public.cup_legs(id) on delete cascade;
alter table public.live_rewards add column if not exists cup_leg_id integer;
alter table public.live_streams drop constraint if exists live_streams_check;
alter table public.live_streams add constraint live_streams_check check (num_nonnulls(match_id, friendly_id, cup_leg_id) = 1);
create unique index if not exists live_streams_cup_club on public.live_streams (cup_leg_id, club_id) where cup_leg_id is not null;
create unique index if not exists live_rewards_cup on public.live_rewards (cup_leg_id, club_id) where cup_leg_id is not null;

create or replace function public.efel_go_live_cup(p_leg integer, p_which integer default 1) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare c int := efel_my_club(); u text; l cup_legs;
begin
  if auth.uid() is null then raise exception 'Συνδέσου πρώτα.'; end if;
  select case when p_which = 2 then coalesce(stream_url2, stream_url) else coalesce(stream_url, stream_url2) end into u from profiles where id = auth.uid();
  if u is null then raise exception 'Βάλε πρώτα το link του καναλιού σου στο προφίλ.'; end if;
  select * into l from cup_legs where id = p_leg;
  if not found then raise exception 'Δεν βρέθηκε ο αγώνας.'; end if;
  if c is null or c not in (l.home, l.away) then raise exception 'Live δηλώνει μόνο ένας από τους δύο προπονητές.'; end if;
  if l.status = 'final' then raise exception 'Ο αγώνας έχει ήδη τελειώσει.'; end if;
  insert into live_streams(cup_leg_id, club_id, user_id, url) values (p_leg, c, auth.uid(), u) on conflict do nothing;
  perform efel_notify_clubs(array[l.home, l.away], 'live', '🔴 Live τώρα',
    format('Η %s μεταδίδει ζωντανά τον αγώνα Κυπέλλου.', (select name from clubs where id = c)), '#live:c' || p_leg, 'live:c' || p_leg || ':' || c);
end $function$;
revoke all on function public.efel_go_live_cup(integer, integer) from public, anon;
grant execute on function public.efel_go_live_cup(integer, integer) to authenticated;

create or replace function public.efel_trg_live_reward_cup() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
declare amt int := coalesce(cfg_int('live_match_bonus'), 0); cl int;
begin
  if new.status <> 'final' or old.status is not distinct from 'final' or amt <= 0
     or not exists (select 1 from live_streams where cup_leg_id = new.id) then return null; end if;
  foreach cl in array array[new.home, new.away] loop
    if exists (select 1 from clubs where id = cl and is_auto) then continue; end if;
    begin
      insert into live_rewards(cup_leg_id, club_id, amount) values (new.id, cl, amt);
    exception when unique_violation then continue;
    end;
    update clubs set budget = budget + amt, earned = earned + amt where id = cl;
    perform efel_notify((select user_id from club_managers where club_id = cl and ended_at is null), 'league', 'Πριμ live μετάδοσης',
      format('+€%s εκ. γιατί ο αγώνας Κυπέλλου μεταδόθηκε ζωντανά.', replace(rtrim(rtrim(to_char(amt / 1000.0, 'FM99990.0'), '0'), '.'), '.', ',')), '#club');
  end loop;
  update live_streams set rewarded = true where cup_leg_id = new.id;
  return null;
end $function$;
revoke all on function public.efel_trg_live_reward_cup() from public, anon, authenticated;
drop trigger if exists efel_live_reward_cup on public.cup_legs;
create trigger efel_live_reward_cup after update of status on public.cup_legs for each row execute function public.efel_trg_live_reward_cup();

create or replace function public.efel_trg_xp_live() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
begin
  if new.match_id is not null then perform efel_xp_award(new.user_id, 'live', 'm' || new.match_id, 15);
  elsif new.cup_leg_id is not null then perform efel_xp_award(new.user_id, 'live', 'c' || new.cup_leg_id, 15); end if;
  return null;
end $function$;

create or replace function public.efel_trg_live_notify() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
declare hn text; an text; what text; u uuid; h int; a int;
begin
  if new.match_id is not null then
    select hc.name, ac.name, format('%sη αγωνιστική', m.md), m.home, m.away into hn, an, what, h, a
      from matches m join clubs hc on hc.id = m.home join clubs ac on ac.id = m.away where m.id = new.match_id;
  elsif new.friendly_id is not null then
    select hc.name, ac.name, 'φιλικό', f.home, f.away into hn, an, what, h, a
      from friendlies f join clubs hc on hc.id = f.home join clubs ac on ac.id = f.away where f.id = new.friendly_id;
  elsif new.cup_leg_id is not null then
    select hc.name, ac.name, 'Κύπελλο', l.home, l.away into hn, an, what, h, a
      from cup_legs l join clubs hc on hc.id = l.home join clubs ac on ac.id = l.away where l.id = new.cup_leg_id;
  end if;
  if hn is null then return new; end if;
  -- οι δύο σύλλογοι του αγώνα ειδοποιούνται από το efel_go_live· εδώ όλοι οι υπόλοιποι και η διοργάνωση
  for u in select distinct cm.user_id from club_managers cm join clubs c on c.id = cm.club_id
            where cm.ended_at is null and not c.is_auto and cm.club_id not in (h, a)
           union select id from profiles where is_admin loop
    if u is distinct from new.user_id then
      perform efel_notify(u, 'match', format('🔴 Live τώρα: %s – %s', hn, an),
        format('Η %s μεταδίδει ζωντανά (%s). Πάτα το «LIVE» πάνω στη σελίδα για να δεις.', (select name from clubs where id = new.club_id), what),
        '#matches', 'live:' || coalesce('m' || new.match_id, 'f' || new.friendly_id, 'c' || new.cup_leg_id));
    end if;
  end loop;
  return new;
exception when others then raise warning 'notify live: %', sqlerrm; return new;
end $function$;
