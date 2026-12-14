-- EFEL · 95 · Ακριβότεροι αστέρες και προσαύξηση μεσοπεριόδου (Billy 14/12: «νομίζω όλα»)
--  · Αυτόματοι σύλλογοι: ζητούν ποσοστό πάνω στην αξία (ή σε όσα πλήρωσαν) που μεγαλώνει με το OVR (config.npc_ask_tiers).
--  · Ελεύθεροι στη μεταγραφική μεσοπεριόδου: προσαύξηση που μεγαλώνει με τις ώρες από το άνοιγμα (config.mid_premium.steps).
--    Δεν αγγίζει ανακαλύψεις, συμφωνίες μεταξύ managers, γύρους κρυφών προσφορών και τις άλλες μεταγραφικές.
insert into config(key, value) values
  ('npc_ask_tiers', '[[0,100],[75,110],[78,120],[80,135],[82,150]]'::jsonb),
  ('mid_premium', '{"steps":[[0,10],[24,15],[48,20]]}'::jsonb)
on conflict (key) do nothing;

create or replace function public.efel_npc_ask_pct(o int) returns int
language sql stable security definer set search_path to 'public' as $function$
  select coalesce((select (t->>1)::int from jsonb_array_elements(cfg('npc_ask_tiers')) t
                    where coalesce(o, 0) >= (t->>0)::int order by (t->>0)::int desc limit 1),
                  coalesce(cfg_int('npc_sell_pct'), 100)) $function$;

create or replace function public.efel_mid_premium_pct() returns int
language plpgsql stable security definer set search_path to 'public' as $function$
declare mp jsonb := efel_mid_plan(); h numeric; r int := 0; s jsonb;
begin
  if not coalesce((cfg('window_open') #>> '{}')::boolean, false) or mp is null or mp->>'state' <> 'open' then return 0; end if;
  h := extract(epoch from now() - (mp->>'open_at')::timestamptz) / 3600;
  for s in select * from jsonb_array_elements(coalesce(cfg('mid_premium')->'steps', '[]'::jsonb)) order by (value->>0)::numeric loop
    if h >= (s->>0)::numeric then r := (s->>1)::int; end if;
  end loop;
  return greatest(r, 0);
end $function$;

create or replace function public.efel_free_price(p_player bigint) returns int
language sql stable security definer set search_path to 'public' as $function$
  select case when efel_mid_premium_pct() > 0 then (ceil(p.price * (100 + efel_mid_premium_pct()) / 100.0 / 1000) * 1000)::int else p.price end
    from players p where p.id = p_player $function$;

grant execute on function public.efel_npc_ask_pct(int), public.efel_mid_premium_pct(), public.efel_free_price(bigint) to anon, authenticated;

do $do$
declare src text; a text; b text;
begin
  -- αγορά ελεύθερου: τιμή με την προσαύξηση της μεσοπεριόδου
  src := pg_get_functiondef('public.efel_buy_free'::regproc);
  if position('efel_free_price' in src) = 0 then
    a := 'select price into pr from players where id = p_player;';
    if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor buy_free'; end if;
    src := replace(src, a, 'pr := efel_free_price(p_player);');
    execute src;
  end if;
  -- αυτόματος που πουλά σε manager: ποσοστό ανά OVR
  src := pg_get_functiondef('public.efel_npc_negotiate'::regproc);
  if position('efel_npc_ask_pct' in src) = 0 then
    a := 'select ro.paid, p.price into r from roster ro join players p on p.id = ro.player_id where ro.player_id = o.player_id;';
    b := 'select ro.paid, p.price, p.ovr into r from roster ro join players p on p.id = ro.player_id where ro.player_id = o.player_id;';
    if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor negotiate 1'; end if;
    src := replace(src, a, b);
    a := 'ask := (ceil(greatest(r.paid, r.price) * coalesce(cfg_int(''npc_sell_pct''), 115) / 100.0 / 1000) * 1000)::int;';
    b := 'ask := (ceil(greatest(r.paid, r.price) * efel_npc_ask_pct(r.ovr) / 100.0 / 1000) * 1000)::int;';
    if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor negotiate 2'; end if;
    src := replace(src, a, b);
    execute src;
  end if;
end $do$;
