-- efel-prod116 (απόφαση Billy 1/12, ποσά εγκεκριμένα): live μετάδοση αγώνων.
--  • Κάθε manager δίνει (προαιρετικά) link καναλιού (Twitch, YouTube, Kick, Facebook) στο προφίλ του.
--  • Πατά «Παίζω live» στον αγώνα ή στο φιλικό του· οι άλλοι βλέπουν σήμα LIVE και «Παρακολούθησε ζωντανά».
--  • Αρκεί ένας από τους δύο να μεταδώσει: όταν ο αγώνας γίνει τελικός, ανταμείβονται και οι δύο σύλλογοι.
--    Αγώνας πρωταθλήματος €2 εκ. ο καθένας (live_match_bonus), φιλικό €1 εκ. (live_friendly_bonus),
--    έως 3 live φιλικά ανά σύλλογο την εβδομάδα (live_friendly_week_max).
--  • Έλεγχος: το link και η ώρα κρατιούνται· η διοργάνωση βλέπει τη λίστα και το βίντεο (VOD) του καναλιού.
-- Ποσά σε χιλιάδες €. Χωρίς DROP.

insert into config(key, value) values ('live_match_bonus', '2000'), ('live_friendly_bonus', '1000'), ('live_friendly_week_max', '3')
  on conflict (key) do nothing;

alter table public.profiles add column if not exists stream_url text;

create table if not exists public.live_streams (
  id bigserial primary key,
  match_id int references public.matches(id) on delete cascade,
  friendly_id int references public.friendlies(id) on delete cascade,
  club_id int not null,
  user_id uuid not null,
  url text not null,
  started_at timestamptz not null default now(),
  rewarded boolean not null default false,
  check ((match_id is null) <> (friendly_id is null))
);
create unique index if not exists live_streams_match_club on public.live_streams (match_id, club_id) where match_id is not null;
create unique index if not exists live_streams_friendly_club on public.live_streams (friendly_id, club_id) where friendly_id is not null;
alter table public.live_streams enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'live_streams_read') then
  create policy live_streams_read on public.live_streams for select to anon, authenticated using (true);
end if; end $p$;
revoke insert, update, delete on public.live_streams from anon, authenticated;
grant select on public.live_streams to anon, authenticated;

create table if not exists public.live_rewards (
  id bigserial primary key,
  match_id int,
  friendly_id int,
  club_id int not null,
  amount int not null,
  created_at timestamptz not null default now()
);
create unique index if not exists live_rewards_match on public.live_rewards (match_id, club_id) where match_id is not null;
create unique index if not exists live_rewards_friendly on public.live_rewards (friendly_id, club_id) where friendly_id is not null;
alter table public.live_rewards enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'live_rewards_read') then
  create policy live_rewards_read on public.live_rewards for select to authenticated using (true);
end if; end $p$;
revoke insert, update, delete on public.live_rewards from anon, authenticated;
grant select on public.live_rewards to authenticated;

-- Link καναλιού στο προφίλ (κενό = διαγραφή)
CREATE OR REPLACE FUNCTION public.efel_set_stream(p_url text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare u text := btrim(coalesce(p_url, ''));
begin
  if auth.uid() is null then raise exception 'Συνδέσου πρώτα.'; end if;
  if u <> '' and u !~* '^https://([a-z0-9-]+\.)*(twitch\.tv|youtube\.com|youtu\.be|kick\.com|facebook\.com|fb\.gg)(/|$)' then
    raise exception 'Δώσε link από Twitch, YouTube, Kick ή Facebook (https://…).'; end if;
  update profiles set stream_url = nullif(left(u, 300), '') where id = auth.uid();
end $function$;

-- «Παίζω live» σε αγώνα (p_match) ή φιλικό (p_friendly)
CREATE OR REPLACE FUNCTION public.efel_go_live(p_match integer DEFAULT NULL, p_friendly integer DEFAULT NULL)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_my_club(); u text; h int; a int; st text;
begin
  if auth.uid() is null then raise exception 'Συνδέσου πρώτα.'; end if;
  if (p_match is null) = (p_friendly is null) then raise exception 'Διάλεξε αγώνα ή φιλικό.'; end if;
  select stream_url into u from profiles where id = auth.uid();
  if u is null then raise exception 'Βάλε πρώτα το link του καναλιού σου στο προφίλ.'; end if;
  if p_match is not null then select home, away, status into h, a, st from matches where id = p_match;
  else select home, away, status into h, a, st from friendlies where id = p_friendly; end if;
  if h is null then raise exception 'Δεν βρέθηκε ο αγώνας.'; end if;
  if c is null or c not in (h, a) then raise exception 'Live δηλώνει μόνο ένας από τους δύο προπονητές.'; end if;
  if st = 'final' then raise exception 'Ο αγώνας έχει ήδη τελειώσει.'; end if;
  if p_friendly is not null and st not in ('scheduled', 'reported', 'disputed') then raise exception 'Το φιλικό δεν έχει κλειστεί ακόμα.'; end if;
  insert into live_streams(match_id, friendly_id, club_id, user_id, url) values (p_match, p_friendly, c, auth.uid(), u)
    on conflict do nothing;
  perform efel_notify_clubs(array[h, a], 'live', '🔴 Live τώρα',
    format('Η %s μεταδίδει ζωντανά τον αγώνα της.', (select name from clubs where id = c)), '#matches',
    case when p_match is not null then 'live:m' || p_match else 'live:f' || p_friendly end || ':' || c);
end $function$;

-- Ανταμοιβή όταν ο αγώνας/το φιλικό γίνει τελικό και υπήρξε live
CREATE OR REPLACE FUNCTION public.efel_live_reward(p_match integer, p_friendly integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare h int; a int; amt int; cl int; wk int := coalesce(cfg_int('live_friendly_week_max'), 3);
begin
  if p_match is not null then
    if not exists (select 1 from live_streams where match_id = p_match) then return; end if;
    select home, away into h, a from matches where id = p_match; amt := coalesce(cfg_int('live_match_bonus'), 0);
  else
    if not exists (select 1 from live_streams where friendly_id = p_friendly) then return; end if;
    select home, away into h, a from friendlies where id = p_friendly; amt := coalesce(cfg_int('live_friendly_bonus'), 0);
  end if;
  if amt <= 0 then return; end if;
  foreach cl in array array[h, a] loop
    if exists (select 1 from clubs where id = cl and is_auto) then continue; end if;
    if p_friendly is not null and (select count(*) from live_rewards where club_id = cl and friendly_id is not null and created_at > now() - interval '7 days') >= wk then continue; end if;
    begin
      insert into live_rewards(match_id, friendly_id, club_id, amount) values (p_match, p_friendly, cl, amt);
    exception when unique_violation then continue;
    end;
    update clubs set budget = budget + amt, earned = earned + amt where id = cl;
    perform efel_notify((select user_id from club_managers where club_id = cl and ended_at is null), 'league', 'Πριμ live μετάδοσης',
      format('+€%s εκ. γιατί ο αγώνας μεταδόθηκε ζωντανά.', replace(rtrim(rtrim(to_char(amt / 1000.0, 'FM99990.0'), '0'), '.'), '.', ',')), '#club');
  end loop;
  update live_streams set rewarded = true where (p_match is not null and match_id = p_match) or (p_friendly is not null and friendly_id = p_friendly);
end $function$;

CREATE OR REPLACE FUNCTION public.efel_trg_live_reward()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.status = 'final' and old.status is distinct from 'final' then
    if tg_table_name = 'matches' then perform efel_live_reward(new.id, null); else perform efel_live_reward(null, new.id); end if;
  end if;
  return null;
end $function$;

do $t$ begin
  if not exists (select 1 from pg_trigger where tgname = 'efel_live_reward_matches') then
    create trigger efel_live_reward_matches after update of status on public.matches for each row execute function public.efel_trg_live_reward();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'efel_live_reward_friendlies') then
    create trigger efel_live_reward_friendlies after update of status on public.friendlies for each row execute function public.efel_trg_live_reward();
  end if;
end $t$;

revoke execute on function public.efel_live_reward(integer, integer), public.efel_trg_live_reward() from public, anon, authenticated;
revoke execute on function public.efel_set_stream(text), public.efel_go_live(integer, integer) from public, anon;
grant execute on function public.efel_set_stream(text), public.efel_go_live(integer, integer) to authenticated;
