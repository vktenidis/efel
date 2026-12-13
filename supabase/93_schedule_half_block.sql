-- EFEL · 93 · Ώρες αγώνων και μισά της σεζόν
--  · Αγώνας του 2ου μισού δεν κανονίζεται (πρόταση/αποδοχή ώρας) πριν κλείσει η μεταγραφική μεσοπεριόδου·
--    αγώνας του 1ου μισού δεν κανονίζεται αφού ανοίξει (τον κρίνει η διοργάνωση). Ίδιος κανόνας με τη δήλωση σκορ.
--  · Νέα πρόταση ώρας επιτρέπεται και όταν υπάρχει παλιά συμφωνημένη ώρα (π.χ. το ραντεβού πέρασε χωρίς να παιχτεί).
create or replace function public.efel_sched_check(p_md int, p_season int) returns void
language plpgsql stable security definer set search_path to 'public' as $function$
declare k int := coalesce(cfg_int('window_mid_after_md'), 0); mp jsonb := efel_mid_plan();
        tz text := coalesce(cfg('mid_window') ->> 'tz', 'Europe/Athens');
begin
  if p_season is distinct from cfg_int('season_no') or mp is null or k <= 0
     or not coalesce((cfg('window_auto') #>> '{}')::boolean, false) then return; end if;
  if p_md <= k and mp->>'state' in ('open', 'closed') then
    raise exception 'Η μεταγραφική μεσοπεριόδου έχει ανοίξει: τους αγώνες του 1ου μισού που δεν παίχτηκαν τους κρίνει η διοργάνωση.';
  end if;
  if p_md > k and mp->>'state' <> 'closed' then
    raise exception 'Η %η αγωνιστική είναι στο 2ο μισό της σεζόν: κανονίζεται και παίζεται όταν κλείσει η μεταγραφική μεσοπεριόδου (%).',
      p_md, to_char((mp->>'close_at')::timestamptz at time zone tz, 'DD/MM HH24:MI');
  end if;
end $function$;
revoke all on function public.efel_sched_check(int, int) from public, anon;

do $do$
declare f text; src text; a text := E'select * into m from matches where id = p_match for update;\n';
begin
  foreach f in array array['efel_propose_slots','efel_propose_time','efel_pick_slot','efel_accept_time'] loop
    src := pg_get_functiondef(('public.' || f)::regproc);
    if position('efel_sched_check' in src) = 0 then
      if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor %', f; end if;
      src := replace(src, a, a || E'  perform efel_sched_check(m.md, m.season_no);\n');
      execute src;
    end if;
  end loop;
end $do$;
