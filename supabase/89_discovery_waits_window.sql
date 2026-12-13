-- EFEL · 89 · Ανακαλύψεις όλη τη σεζόν, αλλά παίζουν όταν ανοίξει η μεταγραφική (Billy 13/12/2026 10:29)
-- «Όλη τη σεζόν, απλά ο παίκτης παίζει όταν ανοίξει το παράθυρο.»
--  · Ανακάλυψη που εγκρίνεται με κλειστή μεταγραφική (εκτός χτισίματος) μπαίνει στο ρόστερ σε κατάσταση 'waiting':
--    δεν μπαίνει σε ενδεκάδα/αποστολή (όπως κάθε μη ενεργοποιημένη κάρτα).
--  · Μόλις ανοίξει η μεταγραφική, το efel_tick τη γυρίζει σε 'pending' με τις κανονικές ώρες ενεργοποίησης και ειδοποιεί τον σύλλογο.

alter table public.roster drop constraint if exists roster_activation_check;
alter table public.roster add constraint roster_activation_check
  check (activation = any (array['pending','active','unable','locked','waiting']));

create or replace function public.efel_waiting_release() returns int
language plpgsql security definer set search_path to 'public' as $function$
declare r record; k int := 0;
begin
  if not coalesce((cfg('window_open') #>> '{}')::boolean, false) then return 0; end if;
  for r in update roster ro set activation = 'pending',
                 activation_deadline = now() + make_interval(hours => coalesce(cfg_int('activation_hours'), 72)::int)
            where ro.activation = 'waiting'
        returning ro.club_id, ro.player_id, ro.activation_deadline loop
    k := k + 1;
    perform efel_notify_clubs(array[r.club_id], 'activation',
      format('Ο %s μπορεί πια να παίξει', (select name from players where id = r.player_id)),
      'Άνοιξε η μεταγραφική: ενεργοποίησέ τον ως ' || to_char(r.activation_deadline at time zone 'Europe/Athens', 'DD/MM HH24:MI') || '.',
      '#club');
  end loop;
  if k > 0 then perform efel_log('waiting_release', jsonb_build_object('n', k)); end if;
  return k;
end $function$;
revoke all on function public.efel_waiting_release() from public, anon, authenticated;

do $do$
declare src text; n int;
begin
  -- efel_academy_sign: με κλειστή μεταγραφική ο παίκτης περιμένει το παράθυρο
  src := pg_get_functiondef('public.efel_academy_sign'::regproc);
  if position('-- 89' in src) = 0 then
  n := (length(src) - length(replace(src, 'perform efel_acquire(c, p_player, price, ''academy'');', ''))) / length('perform efel_acquire(c, p_player, price, ''academy'');');
  if n <> 1 then raise exception 'academy_sign: acquire %', n; end if;
  src := replace(src, 'perform efel_acquire(c, p_player, price, ''academy'');',
    'perform efel_acquire(c, p_player, price, ''academy''); -- 89
  if not coalesce((cfg(''window_open'') #>> ''{}'')::boolean, false) and coalesce(cfg(''phase'') #>> ''{}'', '''') <> ''draft'' then
    update roster set activation = ''waiting'', activation_deadline = null where player_id = p_player;
  end if;');
  if position('Ενεργοποίησέ τον μέσα σε %s ώρες.'', pl.name, cfg_int(''activation_hours''))' in src) = 0 then raise exception 'academy_sign: notify'; end if;
  src := replace(src, 'Ενεργοποίησέ τον μέσα σε %s ώρες.'', pl.name, cfg_int(''activation_hours''))',
    '%s'', pl.name, case when (select activation from roster where player_id = p_player) = ''waiting'' then ''Παίζει όταν ανοίξει η μεταγραφική· τότε τον ενεργοποιείς.'' else format(''Ενεργοποίησέ τον μέσα σε %s ώρες.'', cfg_int(''activation_hours'')) end)');
  execute src;
  end if;

  -- efel_tick: ξεκλείδωμα των ανακαλύψεων που περιμένουν, μόλις ανοίξει η μεταγραφική
  src := pg_get_functiondef('public.efel_tick'::regproc);
  if position('efel_waiting_release' in src) = 0 then
    n := (length(src) - length(replace(src, 'update roster set activation = ''locked''', ''))) / length('update roster set activation = ''locked''');
    if n <> 1 then raise exception 'tick: %', n; end if;
    src := replace(src, 'update roster set activation = ''locked''',
      'begin perform efel_waiting_release(); exception when others then perform efel_warn(''waiting_release'', sqlerrm); end; -- 89
  update roster set activation = ''locked''');
    execute src;
  end if;
end $do$;
