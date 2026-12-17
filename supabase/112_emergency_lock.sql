-- EFEL · 112 · Ο έκτακτος παίκτης δεν μεταπωλείται (Billy 17/12, 14:23)
-- Αφορμή: έκτακτος 70άρης για 5 εκ., πώληση από τη λίστα στα 7 εκ., νέος έκτακτος για το ελάχιστο θέσης, ξανά πώληση (8 φορές).
-- Για 7 μέρες από την απόκτηση ο έκτακτος παίκτης δεν πουλιέται, δεν δίνεται σε ανταλλαγή και δεν μπαίνει στη λίστα πώλησης.
-- Η αποδέσμευση μένει ελεύθερη (επιστρέφει το 50% όσων πληρώθηκαν, άρα δεν βγάζει κέρδος).

insert into config(key, value) values ('emergency_lock_days', '7'::jsonb) on conflict (key) do nothing;

create or replace function public.efel_emergency_locked(p_player bigint, p_club int) returns boolean
language sql stable security definer set search_path to 'public' as $function$
  select exists (select 1 from roster r where r.player_id = p_player and r.club_id = p_club and r.via = 'emergency'
                  and r.acquired_at > now() - make_interval(days => coalesce(cfg_int('emergency_lock_days'), 7)::int)) $function$;
grant execute on function public.efel_emergency_locked(bigint, int) to authenticated;

-- Πώληση ή ανταλλαγή
do $do$ declare src text;
  a text := $a$  -- 110: όριο πωλήσεων από τη λίστα$a$;
  b text := $b$  -- 112: ο έκτακτος παίκτης δεν πουλιέται ούτε δίνεται σε ανταλλαγή για λίγες μέρες
  if efel_emergency_locked(o.player_id, o.to_club) or (o.swap_player is not null and efel_emergency_locked(o.swap_player, o.from_club)) then
    raise exception 'Ο έκτακτος παίκτης δεν πουλιέται ούτε δίνεται σε ανταλλαγή για % μέρες από την απόκτησή του. Μπορείς να τον αποδεσμεύσεις.', coalesce(cfg_int('emergency_lock_days'), 7);
  end if;
  -- 110: όριο πωλήσεων από τη λίστα$b$;
begin
  select pg_get_functiondef('public.efel_respond_offer'::regproc) into src;
  if position('112:' in src) > 0 then return; end if;
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor respond_offer 112'; end if;
  execute replace(src, a, b);
end $do$;

-- Λίστα πώλησης
create or replace function public.efel_trg_sale_list_emergency() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
begin
  if efel_emergency_locked(new.player_id, new.club_id) then
    raise exception 'Ο έκτακτος παίκτης δεν μπαίνει στη λίστα πώλησης για % μέρες από την απόκτησή του.', coalesce(cfg_int('emergency_lock_days'), 7);
  end if;
  return new;
end $function$;
drop trigger if exists sale_list_emergency on public.sale_list;
create trigger sale_list_emergency before insert on public.sale_list for each row execute function public.efel_trg_sale_list_emergency();
