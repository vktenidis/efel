-- EFEL · 91 · Φόρμα: μετράει και ο παίκτης που μπαίνει από τον πάγκο και σκοράρει (Billy 13/12/2026 14:28)
-- «Ο Malcom είναι πρώτος σκόρερ και δεν θεωρείται φορμαρισμένος, δε νοείται.»
--  · Συμμετοχή = βασικός, ή από τον πάγκο σε αγώνα όπου σκόραρε (άρα σίγουρα έπαιξε): +1% ανά συμμετοχή, +4% ανά γκολ.
--    Τα clean sheets / νίκες / ρόλος μετράνε μόνο για τον βασικό (όπως πριν).
--  · Φόρμα παίρνει όποιος έχει 3 συμμετοχές στους 5 τελευταίους αγώνες ή 3 γκολ σε αυτούς (form_min_goals).
insert into public.config(key, value) values ('form_min_goals', '3') on conflict (key) do nothing;

do $do$
declare src text;
  procedure_r text;
begin
  src := pg_get_functiondef('public.efel_form_all'::regproc);
  if position('form_min_goals' in src) > 0 then return; end if;
  foreach procedure_r in array array[
    'where a.kind = ''xi'' and a.comp = ''league''',
    'count(*) filter (where efel_form_role(p.pos) in (''gk'',''def'') and l.ga = 0)',
    'count(*) filter (where efel_form_role(p.pos) in (''def'',''dmf'',''cmf'',''amf'') and l.gf > l.ga)',
    'sum(case efel_form_role(p.pos)',
    'else 0 end)::numeric as extra',
    'where st.starts >= k.min_starts'] loop
    if (length(src) - length(replace(src, procedure_r, ''))) / length(procedure_r) <> 1 then
      raise exception 'efel_form_all: δεν βρέθηκε ακριβώς μία φορά: %', procedure_r; end if;
  end loop;
  src := replace(src, 'where a.kind = ''xi'' and a.comp = ''league''',
    'where a.comp = ''league'' and (a.kind = ''xi'' or (a.kind = ''bench'' and exists (select 1 from match_scorers s2 where s2.match_id = a.match_id and s2.club_id = a.club_id and s2.player_id = a.player_id and s2.goals > 0)))');
  src := replace(src, 'count(*) filter (where efel_form_role(p.pos) in (''gk'',''def'') and l.ga = 0)',
    'count(*) filter (where a.kind = ''xi'' and efel_form_role(p.pos) in (''gk'',''def'') and l.ga = 0)');
  src := replace(src, 'count(*) filter (where efel_form_role(p.pos) in (''def'',''dmf'',''cmf'',''amf'') and l.gf > l.ga)',
    'count(*) filter (where a.kind = ''xi'' and efel_form_role(p.pos) in (''def'',''dmf'',''cmf'',''amf'') and l.gf > l.ga)');
  src := replace(src, 'sum(case efel_form_role(p.pos)', 'sum(case when a.kind <> ''xi'' then 0 else case efel_form_role(p.pos)');
  src := replace(src, 'else 0 end)::numeric as extra', 'else 0 end end)::numeric as extra');
  src := replace(src, 'where st.starts >= k.min_starts',
    'where (st.starts >= k.min_starts or coalesce(gl.goals, 0) >= coalesce(cfg_int(''form_min_goals''), 3))');
  execute src;
end $do$;
