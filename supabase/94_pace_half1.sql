-- EFEL · 94 · Ρυθμός λίγκας στο 1ο μισό (Billy 14/12)
-- Όσο η μεταγραφική μεσοπεριόδου είναι «planned», οι managers που έπαιξαν όλους τους αγώνες του 1ου μισού
-- (με αντίπαλο manager) πατούν «Προχώρα στη μεταγραφική μεσοπεριόδου». Όταν πατήσουν όλοι, η μεταγραφική ανοίγει
-- αμέσως για mid_window.len_hours ώρες (pace.mid_early_at) και το 2ο μισό ακολουθεί με τον ίδιο ρυθμό.
do $do$
declare src text; a text; b text;
begin
  -- 1. efel_mid_plan: πρόωρο άνοιγμα από ψηφοφορία
  src := pg_get_functiondef('public.efel_mid_plan'::regproc);
  if position('mid_early_at' in src) = 0 then
    a := E'  o := (fri + make_interval(hours => oh)) at time zone tz;\n';
    if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor mid_plan'; end if;
    src := replace(src, a, a || E'  if mine and p ? ''mid_early_at'' then o := (p->>''mid_early_at'')::timestamptz; end if;\n');
    execute src;
  end if;
  -- 2. efel_pace_stage: στάδιο play1
  src := pg_get_functiondef('public.efel_pace_stage'::regproc);
  if position('play1' in src) = 0 then
    a := E'    elsif midok and mp->>''state'' <> ''closed'' then\n      return null;\n';
    if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor stage'; end if;
    src := replace(src, a, E'    elsif midok and mp->>''state'' = ''planned'' then\n      st := ''play1''; emd := k;\n' || a);
    a := E'    ''label'', case st when ''play2''';
    if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor label'; end if;
    src := replace(src, a, E'    ''label'', case st when ''play1'' then ''Προχώρα στη μεταγραφική μεσοπεριόδου''\n                     when ''play2''');
    execute src;
  end if;
  -- 3. efel_pace_advance: play1 → άνοιγμα τώρα μέσω efel_window_sync (εκεί και οι ειδήσεις/προσομοιώσεις)
  src := pg_get_functiondef('public.efel_pace_advance'::regproc);
  if position('play1' in src) = 0 then
    a := E'  elsif s = ''mid'' then\n';
    if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor advance'; end if;
    b := E'  elsif s = ''play1'' then\n'
      || E'    if coalesce((p->>''season'')::int <> sn, true) then p := jsonb_build_object(''season'', sn); end if;\n'
      || E'    if p ? ''mid_open_at'' then return; end if;\n'
      || E'    p := p || jsonb_build_object(''mid_early_at'', now(), ''half1_done'', coalesce(p->>''half1_done'', efel_today()::text));\n'
      || E'    update config set value = p where key = ''pace'';\n'
      || E'    perform efel_news(''note'', jsonb_build_object(''text'', ''Όλοι οι managers έπαιξαν τους αγώνες του 1ου μισού και πάτησαν: η μεταγραφική μεσοπεριόδου ανοίγει τώρα.''));\n'
      || E'    perform efel_window_sync();\n'
      || E'    perform efel_log(''pace_advance'', jsonb_build_object(''stage'', s, ''key'', st->>''key''));\n'
      || E'    delete from pace_votes where true;\n'
      || E'    return;\n';
    src := replace(src, a, b || a);
    execute src;
  end if;
end $do$;
