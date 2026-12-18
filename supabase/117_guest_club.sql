-- EFEL · 117 · Σύλλογος της διοργάνωσης για φιλικά (Billy 18/12, 13:08)
-- «Θέλω να μπορώ να παίζω κι εγώ φιλικά.» Ο Billy παίρνει δικό του σύλλογο σε χωριστή λίγκα (kind 'guest'),
-- χωρίς ρόστερ, βαθμολογία, πρόγραμμα, αγορά ή βραβεία. Οι managers τον καλούν σε φιλικό όπως κάθε σύλλογο
-- και παίρνουν ό,τι παίρνουν σε κάθε φιλικό (efel_friendly_pay δεν αλλάζει).
-- Φύλακες: όπου η βάση διαλέγει συλλόγους με «not is_auto» χωρίς να κοιτάει τη λίγκα και θα τον μετρούσε
-- (ελλείψεις ρόστερ/έκτακτοι, εβδομαδιαία οικονομικά, βραβεία σεζόν, κλείσιμο σεζόν).

alter table public.leagues drop constraint if exists leagues_kind_check;
alter table public.leagues add constraint leagues_kind_check check (kind = any (array['human','auto','guest']));

do $do$ declare lg int; cl int; uid uuid := '39ce6464-aa54-417b-9765-a214005be879';
begin
  select id into lg from leagues where kind = 'guest';
  if lg is null then
    insert into leagues(id, name, kind, sort) values ((select max(id) + 1 from leagues), 'Φιλικά διοργάνωσης', 'guest', 99) returning id into lg;
  end if;
  select id into cl from clubs where league_id = lg limit 1;
  if cl is null then
    insert into clubs(id, league_id, name, abbr, color, is_auto, budget, earned, status)
    values ((select max(id) + 1 from clubs), lg, 'EFEL All-Stars', 'ALL', '#c9a227', false, 0, 0, 'active') returning id into cl;
  end if;
  if not exists (select 1 from club_managers where user_id = uid and ended_at is null) then
    insert into club_managers(club_id, user_id, role, started_at) values (cl, uid, 'manager', now());
  end if;
  insert into config(key, value) values ('guest_club', to_jsonb(cl)) on conflict (key) do update set value = excluded.value;
end $do$;

create or replace function public.efel_guest_club(c integer) returns boolean
language sql stable security definer set search_path to 'public' as $function$
  select exists (select 1 from clubs x join leagues l on l.id = x.league_id where x.id = c and l.kind = 'guest') $function$;

-- ρόστερ: ο σύλλογος της διοργάνωσης δεν «χρειάζεται» ποτέ παίκτες (άρα ούτε έκτακτους)
do $do$ declare src text;
  a text := $a$  if c is null or coalesce((select is_auto from clubs where id = c), true) then return ''; end if;$a$;
  b text := $b$  if c is null or coalesce((select is_auto from clubs where id = c), true) or efel_guest_club(c) then return ''; end if;$b$;
begin
  select pg_get_functiondef('public.efel_squad_short'::regproc) into src;
  if position('efel_guest_club' in src) > 0 then return; end if;
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor squad_short 117'; end if;
  execute replace(src, a, b);
end $do$;

-- εβδομαδιαία οικονομικά, βραβεία σεζόν, κλείσιμο σεζόν: μόνο οι κανονικές λίγκες
do $do$ declare f text; src text; a text; b text;
begin
  for f, a, b in values
    ('efel_finance_reports', $a$where cm.ended_at is null and not c.is_auto loop$a$, $b$where cm.ended_at is null and not c.is_auto and not efel_guest_club(c.id) loop$b$),
    ('efel_season_awards', $a$from clubs c where not c.is_auto and exists$a$, $b$from clubs c where not c.is_auto and not efel_guest_club(c.id) and exists$b$),
    ('efel_end_season_core', $a$for lg in select * from leagues loop$a$, $b$for lg in select * from leagues where kind <> 'guest' loop$b$)
  loop
    select pg_get_functiondef(('public.' || f)::regproc) into src;
    continue when position(b in src) > 0;
    if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor % 117', f; end if;
    execute replace(src, a, b);
  end loop;
end $do$;
