-- EFEL · 96 · Προτάσεις αυτόματων και για χαμηλότερα OVR (Billy 14/12)
-- Σε ένα μέρος των προτάσεων (config.npc_low_pct, 35%) ο αυτόματος ψάχνει «βάθος ρόστερ»: παίκτη manager έως
-- config.npc_low_max_ovr (74), χωρίς να χρειάζεται να είναι καλύτερος από τον πιο αδύναμό του. Σε αυτές δεν δίνει
-- παίκτη σε ανταλλαγή (αν δεν έχει χώρο, δεν κάνει πρόταση). Τα όρια (2 την εβδομάδα ανά σύλλογο, 5 μέρες από την
-- απόκτηση, ελάχιστα ανά θέση) μένουν ίδια.
insert into config(key, value) values ('npc_low_pct', '35'::jsonb), ('npc_low_max_ovr', '74'::jsonb) on conflict (key) do nothing;
do $do$
declare src text; a text;
begin
  src := pg_get_functiondef('public.efel_auto_market'::regproc);
  if position('lowm' in src) > 0 then return; end if;
  a := 'reason text; fp int;';
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor declare'; end if;
  src := replace(src, a, 'reason text; fp int; lowm boolean;');
  a := E'    continue when random() > 0.35;\n';
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor random'; end if;
  src := replace(src, a, a || E'    lowm := random() < coalesce(cfg_int(''npc_low_pct''), 35) / 100.0;\n');
  a := E'       and p.ovr > (select coalesce(min(p2.ovr),0) from roster r2 join players p2 on p2.id=r2.player_id where r2.club_id=a.id and grp(p2.pos)=need)\n';
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor ovr'; end if;
  src := replace(src, a, E'       and (case when lowm then not c.is_auto and p.ovr <= coalesce(cfg_int(''npc_low_max_ovr''), 74)\n'
    || E'                 else p.ovr > (select coalesce(min(p2.ovr),0) from roster r2 join players p2 on p2.id=r2.player_id where r2.club_id=a.id and grp(p2.pos)=need) end)\n');
  a := E'    if efel_check_add(a.id, r.player_id, g) <> '''' then\n';
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor check_add'; end if;
  src := replace(src, a, a || E'      continue when lowm;\n');
  a := E'    if fp > 0 then reason := reason ||';
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor reason'; end if;
  src := replace(src, a, E'    if lowm then reason := format(''Η %s ψάχνει παίκτη για το βάθος του ρόστερ στους %s.'', a.name,\n'
    || E'              case need when ''GK'' then ''τερματοφύλακες'' when ''DEF'' then ''αμυντικούς'' when ''MID'' then ''μέσους'' else ''επιθετικούς'' end); end if;\n' || a);
  execute src;
end $do$;
