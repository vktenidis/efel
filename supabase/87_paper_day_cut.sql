-- EFEL · 87 · Το καθημερινό φύλλο καλύπτει ως τις 06:00 της επόμενης μέρας (Billy 13/12/2026 00:34)
-- «Η αυριανή εφημερίδα να περιλαμβάνει ό,τι αγώνα παιχτεί ως σήμερα το πρωί στις 6.» Το φύλλο γράφεται 08:00 και βγαίνει 10:00,
-- άρα οι βραδινοί αγώνες μετά τα μεσάνυχτα χωράνε στο φύλλο της ίδιας βραδιάς.
-- Παράθυρο: [ημέρα 06:00, επόμενη 06:00). Το φύλλο του Σαββάτου 12/12 (πρώτο με τον κανόνα) ξεκινά από 00:00, για να μη χαθεί
-- τίποτα στη μετάβαση· από την Κυριακή 13/12 και μετά ξεκινά 06:00, όπου τελείωσε το προηγούμενο.
insert into public.config(key, value) values ('paper_day_cut_hour', '6'::jsonb), ('paper_day_cut_from', '"2026-12-13"'::jsonb)
  on conflict (key) do nothing;

do $do$
declare d text; a text; b text; n int;
begin
  d := pg_get_functiondef('public.efel_paper_day_facts'::regproc);
  if position('paper_day_cut_hour' in d) > 0 then return; end if;
  a := E't0 timestamptz := (d::timestamp at time zone ''Europe/Athens''); t1 timestamptz := ((d + 1)::timestamp at time zone ''Europe/Athens'');';
  b := E'cut int := least(greatest(coalesce(cfg_int(''paper_day_cut_hour''), 0), 0), 12);\n'
    || E'        t0 timestamptz := ((d::timestamp + make_interval(hours => case when d >= coalesce((cfg(''paper_day_cut_from'') #>> ''{}'')::date, ''2999-01-01''::date) then cut else 0 end)) at time zone ''Europe/Athens'');\n'
    || E'        t1 timestamptz := (((d + 1)::timestamp + make_interval(hours => cut)) at time zone ''Europe/Athens'');';
  n := (length(d) - length(replace(d, a, ''))) / length(a);
  if n <> 1 then raise exception '87: efel_paper_day_facts · δηλώσεις t0/t1 βρέθηκαν % φορές', n; end if;
  d := replace(d, a, b);
  a := E'''covers_day'', days[extract(dow from d)::int + 1] || '' '' || to_char(d, ''DD/MM/YYYY''),';
  b := E'''covers_day'', days[extract(dow from d)::int + 1] || '' '' || to_char(d, ''DD/MM/YYYY'')\n'
    || E'      || case when cut > 0 then format('' (από %s ως %s)'', to_char(t0 at time zone ''Europe/Athens'', ''DD/MM HH24:MI''), to_char(t1 at time zone ''Europe/Athens'', ''DD/MM HH24:MI'')) else '''' end,';
  n := (length(d) - length(replace(d, a, ''))) / length(a);
  if n <> 1 then raise exception '87: efel_paper_day_facts · covers_day βρέθηκε % φορές', n; end if;
  execute replace(d, a, b);
end $do$;
