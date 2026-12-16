-- EFEL · 106 · Ταβάνι στην πρόταση-ανταμοιβή των ανακαλύψεων (ψηφοφορία managers 17/12, απόφαση Billy 00:38)
-- Ίδιος υπολογισμός (10–30 εκ. ανάλογα με τις φορές που ήταν βασικός), αλλά το πολύ 250% της αξίας του παίκτη.
-- Οι πωλήσεις της μεσοπεριόδου (16/12) διορθώθηκαν στο ίδιο ταβάνι με ξεχωριστή εντολή (log: discovery_cap_fix).
insert into config(key, value) values ('discovery_offer_cap_pct', '250'::jsonb) on conflict (key) do nothing;

do $do$ declare src text;
  a text := $a$    amt := efel_discovery_amount(st, pl);$a$;
  b text := $b$    amt := efel_discovery_amount(st, pl);
    -- 106: το πολύ discovery_offer_cap_pct% της αξίας (στρογγυλό στα 500)
    amt := least(amt, (round((select price from players where id = r.pid) * coalesce(cfg_int('discovery_offer_cap_pct'), 250) / 100.0 / 500.0) * 500)::int);$b$;
begin
  select pg_get_functiondef('public.efel_discovery_offers'::regproc) into src;
  if position('discovery_offer_cap_pct' in src) > 0 then return; end if;
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor discovery_offers'; end if;
  execute replace(src, a, b);
end $do$;
