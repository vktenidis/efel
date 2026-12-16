-- EFEL · 107 · Οι διακρίσεις ανεβάζουν την τιμή πώλησης σε αυτόματους (Billy 17/12, 00:46: «αύξηση στο περιθώριο κέρδους των
-- διακρίσεων, ειδικά των κορυφαίων, αλλά όχι σαν να το έχει κερδίσει κιόλας· μεσοπερίοδος είναι»)
-- · Μέσα στη σεζόν μετρά η καλύτερη διάκριση του παίκτη: χρυσή +10%, ασημένια +6%, χάλκινη +3%, Χρυσή Μπάλα +15%.
--   Μαζί μπορεί να έχει +5% για την Ομάδα του Α΄ γύρου ή +10% για την Ομάδα της Σεζόν και +5% για τον Σκόρερ Κυπέλλου.
--   Ταβάνι +15% συνολικά. Οι τιμές είναι στο config.badge_premium και αλλάζουν χωρίς κώδικα.
-- · Ισχύει όπως η φόρμα: στην πρώτη πρόταση, στο ταβάνι της διαπραγμάτευσης και στη λίστα πώλησης. Όχι στις ανακαλύψεις.
insert into config(key, value) values ('badge_premium',
  '{"gold":10,"silver":6,"bronze":3,"golden_ball":15,"xi_half":5,"xi_season":10,"cupboot":5,"max":15}'::jsonb) on conflict (key) do nothing;

create or replace function public.efel_badge_premium(p_player bigint, p_club int) returns int
language plpgsql stable security definer set search_path to 'public' as $function$
declare cf jsonb := coalesce(cfg('badge_premium'), '{}'::jsonb); b text[]; medal int := 0; extra int := 0;
begin
  select coalesce(array_agg(x.badge), '{}') into b from efel_player_badges() x where x.player_id = p_player and x.club_id = p_club;
  if cardinality(b) = 0 then return 0; end if;
  if 'golden_ball' = any(b) then medal := coalesce((cf->>'golden_ball')::int, 0);
  elsif b && array['boot','glove','wall','maestro'] then medal := coalesce((cf->>'gold')::int, 0);
  elsif b && array['boot2','glove2','wall2','maestro2'] then medal := coalesce((cf->>'silver')::int, 0);
  elsif b && array['boot3','glove3','wall3','maestro3'] then medal := coalesce((cf->>'bronze')::int, 0);
  end if;
  if 'xi_season' = any(b) then extra := extra + coalesce((cf->>'xi_season')::int, 0);
  elsif 'xi_half' = any(b) then extra := extra + coalesce((cf->>'xi_half')::int, 0); end if;
  if 'cupboot' = any(b) then extra := extra + coalesce((cf->>'cupboot')::int, 0); end if;
  return least(medal + extra, coalesce((cf->>'max')::int, 15));
end $function$;

create or replace function public.efel_badge_premium_why(p_player bigint, p_club int) returns text
language sql stable security definer set search_path to 'public' as $function$
  select string_agg(case x.badge when 'golden_ball' then 'Χρυσή Μπάλα' when 'boot' then 'Χρυσό Παπούτσι' when 'glove' then 'Χρυσό Γάντι'
           when 'wall' then 'Τείχος' when 'maestro' then 'Μαέστρος' when 'boot2' then 'Ασημένιο Παπούτσι' when 'glove2' then 'Ασημένιο Γάντι'
           when 'wall2' then 'Ασημένιο Τείχος' when 'maestro2' then 'Ασημένιος Μαέστρος' when 'boot3' then 'Χάλκινο Παπούτσι'
           when 'glove3' then 'Χάλκινο Γάντι' when 'wall3' then 'Χάλκινο Τείχος' when 'maestro3' then 'Χάλκινος Μαέστρος'
           when 'xi_half' then 'Ομάδα του Α΄ γύρου' when 'xi_season' then 'Ομάδα της Σεζόν' when 'cupboot' then 'Σκόρερ Κυπέλλου' end, ', ')
    from efel_player_badges() x
   where x.player_id = p_player and x.club_id = p_club
     and x.badge in ('golden_ball','boot','glove','wall','maestro','boot2','glove2','wall2','maestro2','boot3','glove3','wall3','maestro3','xi_half','xi_season','cupboot') $function$;

-- Κανονικές προτάσεις αυτόματων
do $do$ declare src text;
  a1 text := $a$declare a record; r record; sw bigint;$a$;
  b1 text := $b$declare bp int; a record; r record; sw bigint;$b$;
  a2 text := $a$    fp := case when r.owner_auto then 0 else coalesce(r.fp, 0) end;
    g := (ceil(r.price * (1 + fp / 100.0) * (1.0 + random()*0.1) / 1000) * 1000)::int;$a$;
  b2 text := $b$    fp := case when r.owner_auto then 0 else coalesce(r.fp, 0) end;
    bp := case when r.owner_auto then 0 else efel_badge_premium(r.player_id, r.club_id) end;
    g := (ceil(r.price * (1 + (fp + bp) / 100.0) * (1.0 + random()*0.1) / 1000) * 1000)::int;$b$;
  a3 text := $a$    if fp > 0 then reason := reason || format(' Είναι σε φόρμα: η πρόταση είναι ανεβασμένη κατά %s%%.', fp); end if;$a$;
  b3 text := $b$    if fp > 0 then reason := reason || format(' Είναι σε φόρμα: η πρόταση είναι ανεβασμένη κατά %s%%.', fp); end if;
    if bp > 0 then reason := reason || format(' Έχει διάκριση (%s): +%s%%.', efel_badge_premium_why(r.player_id, r.club_id), bp); end if;$b$;
  a4 text := $a$jsonb_build_object('by', a.id, 'gp', g, 'swap', sw, 'ts', now(), 'form', fp)$a$;
  b4 text := $b$jsonb_build_object('by', a.id, 'gp', g, 'swap', sw, 'ts', now(), 'form', fp, 'badge', bp)$b$;
  i int; aa text[]; bb text[];
begin
  select pg_get_functiondef('public.efel_auto_market'::regproc) into src;
  if position('efel_badge_premium' in src) > 0 then return; end if;
  aa := array[a1, a2, a3, a4]; bb := array[b1, b2, b3, b4];
  for i in 1..4 loop
    if (length(src) - length(replace(src, aa[i], ''))) / length(aa[i]) <> 1 then raise exception 'anchor auto_market %', i; end if;
    src := replace(src, aa[i], bb[i]);
  end loop;
  execute src;
end $do$;

-- Ταβάνι διαπραγμάτευσης: η διάκριση μετρά μαζί με τη φόρμα
do $do$ declare src text;
  a text := $a$(floor(pr * coalesce(cfg_int('npc_pay_pct'), 120) / 100.0 * (1 + fp / 100.0) / 1000) * 1000)::int));$a$;
  b text := $b$(floor(pr * coalesce(cfg_int('npc_pay_pct'), 120) / 100.0 * (1 + fp / 100.0 + coalesce(nullif(o.history->0->>'badge', '')::int, 0) / 100.0) / 1000) * 1000)::int));$b$;
begin
  select pg_get_functiondef('public.efel_npc_negotiate'::regproc) into src;
  if position($c$o.history->0->>'badge'$c$ in src) > 0 then return; end if;
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor npc_negotiate'; end if;
  execute replace(src, a, b);
end $do$;

-- Λίστα πώλησης
do $do$ declare src text;
  a1 text := $a$declare r record; a record; k2 int := 0;$a$;
  b1 text := $b$declare bp int; r record; a record; k2 int := 0;$b$;
  a2 text := $a$  v := (r.price * (1 + fp / 100.0))::int;$a$;
  b2 text := $b$  bp := efel_badge_premium(r.player_id, r.club_id);
  v := (r.price * (1 + (fp + bp) / 100.0))::int;$b$;
  a3 text := $a$            || case when fp > 0 then format(' Είναι σε φόρμα: η αξία του μετρά +%s%%.', fp) else '' end;$a$;
  b3 text := $b$            || case when fp > 0 then format(' Είναι σε φόρμα: η αξία του μετρά +%s%%.', fp) else '' end
            || case when bp > 0 then format(' Έχει διάκριση (%s): +%s%%.', efel_badge_premium_why(r.player_id, r.club_id), bp) else '' end;$b$;
  i int; aa text[]; bb text[];
begin
  select pg_get_functiondef('public.efel_list_make'::regproc) into src;
  if position('efel_badge_premium' in src) > 0 then return; end if;
  aa := array[a1, a2, a3]; bb := array[b1, b2, b3];
  for i in 1..3 loop
    if (length(src) - length(replace(src, aa[i], ''))) / length(aa[i]) <> 1 then raise exception 'anchor list_make %', i; end if;
    src := replace(src, aa[i], bb[i]);
  end loop;
  execute src;
end $do$;
