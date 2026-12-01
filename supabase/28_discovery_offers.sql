-- efel-prod114 (απόφαση Billy 1/12): η «ανακάλυψη» ενός manager που παίζει βασικός παίρνει
-- πρόταση από αυτόματο σύλλογο όταν ανοίξει η μεταγραφική.
-- Κανόνας: μετράνε οι αγώνες πρωταθλήματος του συλλόγου από τότε που ο παίκτης είναι δικός του.
--   0 φορές βασικός → καμία πρόταση· 1 φορά → €10 εκ.· γραμμικά έως €30 εκ. όταν είναι βασικός στο 50% των αγώνων (ή περισσότερο).
--   Μία πρόταση ανά παίκτη σε κάθε μεταγραφική. Ο manager αποδέχεται ή απορρίπτει με την κανονική ροή προτάσεων.
-- Ποσά της βάσης σε χιλιάδες € (10000 = €10 εκ.). Ρυθμίσεις: discovery_offer_min, discovery_offer_max, discovery_offer_full_pct. Χωρίς DROP.

insert into config(key, value) values ('discovery_offer_min', '10000'), ('discovery_offer_max', '30000'), ('discovery_offer_full_pct', '50')
  on conflict (key) do nothing;

create table if not exists public.discovery_offers (
  id bigserial primary key,
  player_id bigint not null,
  club_id int not null,
  window_key text not null,
  offer_id int,
  from_club int,
  amount int not null,
  starts int not null,
  played int not null,
  created_at timestamptz not null default now(),
  unique (player_id, window_key)
);
alter table public.discovery_offers enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'discovery_offers_read') then
  create policy discovery_offers_read on public.discovery_offers for select to authenticated using (true);
end if; end $p$;
revoke insert, update, delete on public.discovery_offers from anon, authenticated;
grant select on public.discovery_offers to authenticated;

-- Το ποσό για starts βασικές συμμετοχές σε played αγώνες (καθαρή συνάρτηση, για έλεγχο).
CREATE OR REPLACE FUNCTION public.efel_discovery_amount(p_starts integer, p_played integer)
 RETURNS integer
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select case when coalesce(p_starts, 0) < 1 or coalesce(p_played, 0) < 1 then 0
    when p_starts >= ceil(p_played * pct / 100.0) then hi else
    (round((lo + (hi - lo) * least(1.0, (p_starts - 1)::numeric / greatest(1, ceil(p_played * pct / 100.0) - 1))) / 500.0) * 500)::int end
  from (select coalesce(cfg_int('discovery_offer_min'), 10000) lo, coalesce(cfg_int('discovery_offer_max'), 30000) hi,
               coalesce(cfg_int('discovery_offer_full_pct'), 50) pct) c
$function$;

CREATE OR REPLACE FUNCTION public.efel_discovery_offers()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare wkey text; r record; since timestamptz; st int; pl int; amt int; a clubs; oid int; k int := 0;
begin
  if not coalesce((cfg('window_open') #>> '{}')::boolean, false) then return 0; end if;
  select 's' || cfg_int('season_no') || ':' || (w->>'from') into wkey from jsonb_array_elements(efel_window_dates()) w
   where current_date between (w->>'from')::date and (w->>'to')::date limit 1;
  wkey := coalesce(wkey, 's' || cfg_int('season_no') || ':' || to_char(current_date, 'IYYY-IW'));
  for r in select p.id pid, p.name pname, rr.club_id, rr.acquired_at, p.discovered_at, c.name cname
             from players p join roster rr on rr.player_id = p.id and rr.club_id = p.discovered_by
             join clubs c on c.id = rr.club_id
            where not c.is_auto
              and not exists (select 1 from discovery_offers d where d.player_id = p.id and d.window_key = wkey)
              and not exists (select 1 from offers o where o.player_id = p.id and o.status in ('open', 'agreed')) loop
    since := greatest(r.acquired_at, coalesce(r.discovered_at, r.acquired_at));
    select count(*) into pl from matches m where m.status = 'final' and m.season_no = cfg_int('season_no')
       and r.club_id in (m.home, m.away) and m.updated_at > since;
    select count(*) into st from appearances x where x.club_id = r.club_id and x.player_id = r.pid
       and x.comp = 'league' and x.kind = 'xi' and x.created_at > since;
    amt := efel_discovery_amount(st, pl);
    continue when amt <= 0;
    select c2.* into a from clubs c2 where c2.is_auto and c2.status = 'active' and efel_check_add(c2.id, r.pid, amt) = '' order by random() limit 1;
    continue when a.id is null;
    insert into offers(from_club, to_club, player_id, gp, expires_at, note, turn, history)
    values (a.id, r.club_id, r.pid, amt, now() + make_interval(hours => coalesce(cfg_int('offer_hours'), 48)::int),
            format('Η %s παρακολουθεί τον %s από την ανακάλυψή του: βασικός σε %s από %s αγώνες. Κάνει πρόταση.', a.name, r.pname, st, pl),
            r.club_id, jsonb_build_array(jsonb_build_object('by', a.id, 'gp', amt, 'swap', null, 'ts', now())))
    returning id into oid;
    insert into discovery_offers(player_id, club_id, window_key, offer_id, from_club, amount, starts, played)
      values (r.pid, r.club_id, wkey, oid, a.id, amt, st, pl);
    perform efel_news('note', jsonb_build_object('text', format('Η %s παρακολουθεί τις κινήσεις του %s, της ανακάλυψης της %s, και τις διαθέσεις του συλλόγου.', a.name, r.pname, r.cname)), null);
    k := k + 1;
  end loop;
  return k;
end $function$;

revoke execute on function public.efel_discovery_offers() from public, anon, authenticated;

do $c$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.schedule('efel-discovery-offers', '17 * * * *', 'select public.efel_discovery_offers()');
  end if;
end $c$;
