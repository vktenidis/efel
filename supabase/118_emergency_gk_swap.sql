-- EFEL · 118 · Έκτακτος για ανταλλαγή τερματοφύλακα (Μάνος/PAOK 18/12)
-- Στους τερματοφύλακες ελάχιστο = ανώτατο = 2. Όποιος δίνει τερματοφύλακα σε ανταλλαγή χρειάζεται προσωρινά τρίτο,
-- αλλά το efel_emergency_cover τον έκοβε με «Έφτασες το όριο θέσης (2)». Τώρα επιτρέπει ως ανώτατο + n,
-- αφού ο έκτακτος δίνεται μόνο όταν η θέση είναι ήδη στο ελάχιστο και η κίνηση που ακολουθεί βγάζει παίκτη από αυτήν.
do $do$ declare src text;
  a text := $a$grp(p.pos) = p_zone) >= coalesce((cfg('quota') ->> p_zone)::int, 99) then$a$;
  b text := $b$grp(p.pos) = p_zone) >= coalesce((cfg('quota') ->> p_zone)::int, 99) + n then -- 118: η κίνηση που ακολουθεί βγάζει παίκτη από τη θέση$b$;
begin
  select pg_get_functiondef('public.efel_emergency_cover'::regproc) into src;
  if position('-- 118' in src) > 0 then return; end if;
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor 118'; end if;
  execute replace(src, a, b);
end $do$;
