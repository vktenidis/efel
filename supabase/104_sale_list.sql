-- EFEL · 104 · Λίστα πώλησης (ιδέα Billy 16/12· σχέδιο στο έγγραφο «EFEL-lista-polisis»)
-- · Ο manager βάζει έως 10 παίκτες σε λίστα πώλησης. Τη λίστα τη βλέπουν όλοι· άλλος manager κάνει πρόταση κανονικά.
-- · Οι αυτόματοι σύλλογοι κάνουν προτάσεις για τους παίκτες της λίστας, με δικό τους όριο (1 + πλήθος στη λίστα, έως 5
--   την εβδομάδα ανά σύλλογο), χωριστό από τις κανονικές προτάσεις.
-- · Πρώτη πρόταση περίπου 85% της αξίας (με τη φόρμα). Περιθώριο: έως 110% αν τον χρειάζονται, αλλιώς έως 97%.
-- · Σπάνια δύο αυτόματοι μαζί (8% + έως 12% με τη φόρμα + 15/10/5% για χρυσή/ασημένια/χάλκινη διάκριση): τότε ανεβαίνουν
--   ο ένας πάνω στον άλλον, ως το 130% της αξίας.
-- · Ο παίκτης μένει στη λίστα ώσπου να τον βγάλει ο manager ή να πουληθεί. Με κλειστή αγορά, η αποδοχή είναι προσυμφωνία.
insert into config(key, value) values ('sale_list_max', '10'::jsonb) on conflict (key) do nothing;
insert into config(key, value) values ('list_offer_tick_pct', '1.25'::jsonb) on conflict (key) do nothing;

create table if not exists public.sale_list (
  player_id bigint primary key,
  club_id   int not null references public.clubs(id) on delete cascade,
  listed_at timestamptz not null default now());
alter table public.sale_list enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'sale_list' and policyname = 'sale_list_read') then
  create policy sale_list_read on public.sale_list for select to authenticated using (true); end if; end $p$;
grant select on public.sale_list to authenticated;

create or replace function public.efel_sale_list_set(p_player bigint, p_on boolean) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare c int := efel_require_club(); mx int := coalesce(cfg_int('sale_list_max'), 10);
begin
  if not exists (select 1 from roster where player_id = p_player and club_id = c) then raise exception 'Ο παίκτης δεν είναι στο ρόστερ σου.'; end if;
  if p_on then
    if exists (select 1 from sale_list where player_id = p_player) then return; end if;
    if (select count(*) from sale_list s join roster r on r.player_id = s.player_id and r.club_id = s.club_id where s.club_id = c) >= mx then
      raise exception 'Η λίστα πώλησης χωρά έως % παίκτες. Βγάλε κάποιον πρώτα.', mx; end if;
    insert into sale_list(player_id, club_id) values (p_player, c);
  else
    delete from sale_list where player_id = p_player and club_id = c;
  end if;
  perform efel_log('sale_list', jsonb_build_object('player', p_player, 'on', p_on));
end $function$;
revoke all on function public.efel_sale_list_set(bigint, boolean) from public, anon;
grant execute on function public.efel_sale_list_set(bigint, boolean) to authenticated;

-- Προτάσεις αυτόματων για τους παίκτες της λίστας (καλείται από efel_auto_market, κάθε 15 λεπτά)
create or replace function public.efel_list_market() returns int
language plpgsql security definer set search_path to 'public' as $function$
declare r record; a record; k int := 0; k2 int; v int; fp int; capv int; g int; rival boolean; p2 numeric; bd text; zn text; note text;
        tick numeric := coalesce((cfg('list_offer_tick_pct') #>> '{}')::numeric, 1.25) / 100.0;
begin
  delete from sale_list s where not exists (select 1 from roster ro where ro.player_id = s.player_id and ro.club_id = s.club_id);
  if (cfg('phase') #>> '{}') <> 'season' then return 0; end if;
  for r in
    select s.player_id, s.club_id, p.price, p.ovr, grp(p.pos) as z, p.name, coalesce(fm.pct, 0) as fp
      from sale_list s join roster ro on ro.player_id = s.player_id and ro.club_id = s.club_id
      join players p on p.id = s.player_id join clubs c on c.id = s.club_id
      left join efel_form_all() fm on fm.player_id = s.player_id and fm.club_id = s.club_id
     where not c.is_auto and ro.activation = 'active'
       and not exists (select 1 from offers x where x.player_id = s.player_id and x.status in ('open', 'agreed'))
       and not exists (select 1 from offers x where x.player_id = s.player_id and x.history->0->>'list' = 'true' and x.created_at > now() - interval '24 hours')
     order by random()
  loop
    continue when random() > tick;
    continue when (select count(*) from offers x where x.to_club = r.club_id and x.history->0->>'list' = 'true' and x.created_at > now() - interval '7 days')
                  >= least(5, 1 + (select count(*) from sale_list where club_id = r.club_id));
    fp := least(r.fp, coalesce(cfg_int('form_max_pct'), 25));
    v := (r.price * (1 + fp / 100.0))::int;
    select string_agg(x.badge, ',') into bd from efel_player_badges() x where x.player_id = r.player_id and x.club_id = r.club_id;
    bd := coalesce(bd, '');
    p2 := 0.08 + 0.12 * fp / 25.0
          + case when bd ~ '(^|,)(boot|glove|wall|maestro|golden_ball|cupboot)(,|$)' then 0.15
                 when bd ~ '(boot|glove|wall|maestro)2' then 0.10
                 when bd ~ '(boot|glove|wall|maestro)3' then 0.05 else 0 end;
    rival := random() < p2;
    zn := case r.z when 'GK' then 'τερματοφύλακες' when 'DEF' then 'αμυντικούς' when 'MID' then 'μέσους' else 'επιθετικούς' end;
    k2 := 0;
    for a in
      select c.id, c.name,
             ((select count(*) from roster rr join players pp on pp.id = rr.player_id where rr.club_id = c.id and grp(pp.pos) = r.z)
                < ('{"GK":2,"DEF":8,"MID":8,"FWD":7}'::jsonb ->> r.z)::int
              or r.ovr > coalesce((select min(pp.ovr) from roster rr join players pp on pp.id = rr.player_id where rr.club_id = c.id and grp(pp.pos) = r.z), 0)) as needy
        from clubs c where c.is_auto order by 3 desc, random()
    loop
      g := (ceil(v * ((case when k2 = 0 then 0.85 else 0.90 end) + random() * 0.03) / 1000) * 1000)::int;
      continue when efel_check_add(a.id, r.player_id, g) <> '';
      capv := (floor(v * (case when rival then 1.30 when a.needy then 1.10 else 0.97 end) / 1000) * 1000)::int;
      note := format('Η %s είδε τον %s στη λίστα πώλησης%s.', a.name, r.name,
                case when a.needy then ' και τον χρειάζεται στους ' || zn else '' end)
              || case when rival then ' Για τον ίδιο παίκτη ενδιαφέρεται και άλλος σύλλογος.' else '' end
              || case when fp > 0 then format(' Είναι σε φόρμα: η αξία του μετρά +%s%%.', fp) else '' end;
      insert into offers(from_club, to_club, player_id, gp, swap_player, expires_at, note, turn, history)
      values (a.id, r.club_id, r.player_id, g, null, now() + make_interval(hours => cfg_int('offer_hours')::int), note, r.club_id,
              jsonb_build_array(jsonb_build_object('by', a.id, 'gp', g, 'swap', null, 'ts', now(), 'form', fp, 'list', true, 'cap', capv)));
      k := k + 1; k2 := k2 + 1;
      exit when k2 >= case when rival then 2 else 1 end;
    end loop;
  end loop;
  return k;
end $function$;

-- Δύο αυτόματοι για τον ίδιο παίκτη της λίστας: ο χαμηλότερος ανεβαίνει πάνω από τον άλλον (μία φορά την ώρα, ως το ταβάνι του)
create or replace function public.efel_list_war() returns int
language plpgsql security definer set search_path to 'public' as $function$
declare o offers; best int; bestn text; capv int; nv int; k int := 0; nm text; txt text;
begin
  for o in select x.* from offers x join clubs c on c.id = x.from_club
            where x.status = 'open' and c.is_auto and x.history->0->>'list' = 'true' and coalesce(x.turn, x.to_club) = x.to_club loop
    select y.gp, cy.name into best, bestn from offers y join clubs cy on cy.id = y.from_club
     where y.player_id = o.player_id and y.status = 'open' and cy.is_auto and y.id <> o.id order by y.gp desc limit 1;
    continue when best is null or o.gp > best;
    continue when coalesce((o.history->-1->>'ts')::timestamptz, o.created_at) > now() - interval '1 hour';
    capv := coalesce((o.history->0->>'cap')::int, o.gp);
    nv := least(capv, (ceil(best * 1.04 / 1000) * 1000)::int);
    continue when nv <= o.gp;
    nm := (select name from clubs where id = o.from_club);
    txt := format('Η %s ανεβαίνει στα %s GP για να ξεπεράσει την πρόταση της %s.', nm, efel_fmt(nv), bestn);
    update offers set gp = nv, note = txt,
           history = history || jsonb_build_array(jsonb_build_object('by', o.from_club, 'gp', nv, 'swap', null, 'ts', now(), 'note', txt))
     where id = o.id;
    k := k + 1;
  end loop;
  return k;
end $function$;

-- Σύνδεση με την αγορά των αυτόματων
do $do$ declare src text;
  a text := $a$  k := k + efel_npc_negotiate();$a$;
  b text := $b$  k := k + efel_npc_negotiate();
  begin
    k := k + efel_list_war() + efel_list_market();
  exception when others then raise warning 'list market: %', sqlerrm;
  end;$b$;
  a2 text := $a$where xa.is_auto and x.to_club = rr.club_id$a$;
  b2 text := $b$where xa.is_auto and x.to_club = rr.club_id and coalesce(x.history->0->>'list', '') <> 'true'$b$;
begin
  select pg_get_functiondef('public.efel_auto_market'::regproc) into src;
  if position('efel_list_market' in src) = 0 then
    if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor auto_market 1'; end if;
    src := replace(src, a, b);
  end if;
  if position(b2 in src) = 0 then
    if (length(src) - length(replace(src, a2, ''))) / length(a2) <> 1 then raise exception 'anchor auto_market 2'; end if;
    src := replace(src, a2, b2);
  end if;
  execute src;
end $do$;

-- Στη διαπραγμάτευση ο αυτόματος σέβεται το ταβάνι της πρότασης της λίστας
do $do$ declare src text;
  a text := $a$      mid := least((ceil((prev_tot + maxpay) / 2000.0) * 1000)::int, maxpay);$a$;
  b text := $b$      if (o.history->0->>'cap') ~ '^[0-9]+$' then maxpay := greatest(first_tot, (o.history->0->>'cap')::int); end if;
      mid := least((ceil((prev_tot + maxpay) / 2000.0) * 1000)::int, maxpay);$b$;
begin
  select pg_get_functiondef('public.efel_npc_negotiate'::regproc) into src;
  if position($c$o.history->0->>'cap'$c$ in src) > 0 then return; end if;
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor npc_negotiate'; end if;
  execute replace(src, a, b);
end $do$;
