-- EFEL · 84 · Ο παίκτης που δίνεται σε ανταλλαγή μετρά στο 70% της αξίας του (απόφαση Billy 11/12/2026 12:40)
-- «Δεν θέλω λούπες κερδοφορίας ή τρύπες για πονηριές.» Ως τώρα ο παίκτης της ανταλλαγής μετρούσε 100%: ανταλλαγή ίδιας αξίας
-- με αυτόματο σύλλογο περνούσε σχεδόν δωρεάν και πάντα. Τώρα μετρά config.swap_value_pct (70) της τιμής του:
--  · όταν manager ζητά παίκτη από αυτόματο σύλλογο (efel_npc_negotiate, πλευρά πωλητή)
--  · στο εύρος 50–200% μεταξύ managers (efel_offer_value_check)
-- Όταν ο αυτόματος είναι ο αγοραστής και δίνει δικό του παίκτη, ο παίκτης του συνεχίζει να μετρά 100% σε όσα πληρώνει (72).
-- Προσυμφωνίες που έχουν ήδη κλείσει δεν ξαναελέγχονται ως προς την αξία.

insert into public.config(key, value) values ('swap_value_pct', '70'::jsonb) on conflict (key) do nothing;

create or replace function public.efel_swap_pct() returns int
language sql stable security definer set search_path to 'public' as $function$
  select least(100, greatest(1, coalesce(cfg_int('swap_value_pct'), 100)))
$function$;

create or replace function public.efel_swap_value(p_player bigint) returns int
language sql stable security definer set search_path to 'public' as $function$
  select coalesce((select floor(price * efel_swap_pct() / 100.0)::int from players where id = p_player), 0)
$function$;
revoke all on function public.efel_swap_pct() from public, anon;
revoke all on function public.efel_swap_value(bigint) from public, anon;
grant execute on function public.efel_swap_pct() to authenticated;
grant execute on function public.efel_swap_value(bigint) to authenticated;

do $do$
declare d text; n int;
  function_rep constant text[][] := array[
    ['efel_npc_negotiate', 'offered := o.gp + coalesce((select price from players where id = o.swap_player), 0);', 'offered := o.gp + efel_swap_value(o.swap_player);'],
    ['efel_npc_negotiate', 'greatest(o.gp, ask - coalesce((select price from players where id = o.swap_player), 0)), o.swap_player,', 'greatest(o.gp, ask - efel_swap_value(o.swap_player)), o.swap_player,'],
    ['efel_npc_negotiate', ''' συνολικά (μαζί με την ανταλλαγή)''', 'format('' συνολικά (ο παίκτης της ανταλλαγής μετρά στο %s%% της αξίας του)'', efel_swap_pct())'],
    ['efel_offer_value_check', 'val := coalesce(p_gp, 0) + coalesce((select price from players where id = p_swap), 0);', 'val := coalesce(p_gp, 0) + efel_swap_value(p_swap);']];
  i int;
begin
  for i in 1 .. array_length(function_rep, 1) loop
    d := pg_get_functiondef(('public.' || function_rep[i][1])::regproc);
    n := (length(d) - length(replace(d, function_rep[i][2], ''))) / length(function_rep[i][2]);
    if n = 0 and position(function_rep[i][3] in d) > 0 then continue; end if;  -- ήδη περασμένο
    if n <> 1 then raise exception '84: % · βρέθηκε % φορές: %', function_rep[i][1], n, left(function_rep[i][2], 60); end if;
    execute replace(d, function_rep[i][2], function_rep[i][3]);
  end loop;
  d := pg_get_functiondef('public.efel_offer_value_check'::regproc);
  if position('μετρά και η ανταλλαγή' in d) > 0 then
    execute replace(d, 'μετρά και η ανταλλαγή', 'ο παίκτης της ανταλλαγής μετρά στο 70%% της αξίας του');
  end if;
end $do$;

-- ── Μέρος 2 (Billy 11/12 12:46): στην ανταλλαγή ο παίκτης που παίρνεις κρατά τη λήξη συμβολαίου αυτού που έδωσες.
-- Η ανταλλαγή έδινε καινούργιο διετές: από τη 2η σεζόν θα ήταν φθηνότερη από την ανανέωση (30% ανά σεζόν).
-- ── Μέρος 3: προς αυτόματους συλλόγους ως config.npc_open_offers_max (3) ανοιχτές προτάσεις μαζί, και μετά από απόρριψη
-- ο ίδιος παίκτης ξαναζητιέται μετά από config.npc_reoffer_days (3) μέρες.
insert into public.config(key, value) values ('npc_open_offers_max', '3'::jsonb), ('npc_reoffer_days', '3'::jsonb) on conflict (key) do nothing;

do $do$
declare d text; n int; a text; b text;
begin
  d := pg_get_functiondef('public.efel_execute_offer'::regproc);
  a := 'if o.swap_player is not null then perform efel_acquire(o.to_club, o.swap_player, rsw.paid, ''swap''); end if;';
  b := a || E'\n  -- 84: η ανταλλαγή δεν ανανεώνει συμβόλαιο· καθένας κρατά τη λήξη του παίκτη που έδωσε\n'
         || '  if o.swap_player is not null then' || E'\n'
         || '    update roster set contract_until = greatest(cfg_int(''season_no''), rsw.contract_until) where player_id = o.player_id and club_id = o.from_club;' || E'\n'
         || '    update roster set contract_until = greatest(cfg_int(''season_no''), rmv.contract_until) where player_id = o.swap_player and club_id = o.to_club;' || E'\n'
         || '  end if;';
  if position('84: η ανταλλαγή δεν ανανεώνει' in d) = 0 then
    n := (length(d) - length(replace(d, a, ''))) / length(a);
    if n <> 1 then raise exception '84: efel_execute_offer · βρέθηκε % φορές', n; end if;
    execute replace(d, a, b);
  end if;

  d := pg_get_functiondef('public.efel_make_offer'::regproc);
  a := 'if owner = c then raise exception ''Ο παίκτης είναι ήδη δικός σου.''; end if;';
  b := a || E'\n  -- 84: όριο ανοιχτών προτάσεων προς αυτόματους και αναμονή μετά από απόρριψη\n'
         || '  if (select is_auto from clubs where id = owner) then' || E'\n'
         || '    if (select count(*) from offers x join clubs k on k.id = x.to_club where x.status = ''open'' and x.from_club = c and k.is_auto) >= coalesce(cfg_int(''npc_open_offers_max''), 3) then' || E'\n'
         || '      raise exception ''Μπορείς να έχεις ως % ανοιχτές προτάσεις προς αυτόματους συλλόγους. Περίμενε απάντηση ή απόσυρε μία.'', coalesce(cfg_int(''npc_open_offers_max''), 3);' || E'\n'
         || '    end if;' || E'\n'
         || '    if exists (select 1 from offers x where x.from_club = c and x.to_club = owner and x.player_id = p_player and x.status = ''rejected''' || E'\n'
         || '                 and x.decided_at > now() - make_interval(days => coalesce(cfg_int(''npc_reoffer_days''), 3)::int)) then' || E'\n'
         || '      raise exception ''Ο σύλλογος απέρριψε πρόσφατα πρότασή σου για αυτόν τον παίκτη. Μπορείς να τον ξαναζητήσεις % μέρες μετά την απόρριψη.'', coalesce(cfg_int(''npc_reoffer_days''), 3);' || E'\n'
         || '    end if;' || E'\n'
         || '  end if;';
  if position('84: όριο ανοιχτών προτάσεων' in d) = 0 then
    n := (length(d) - length(replace(d, a, ''))) / length(a);
    if n <> 1 then raise exception '84: efel_make_offer · βρέθηκε % φορές', n; end if;
    execute replace(d, a, b);
  end if;
end $do$;
