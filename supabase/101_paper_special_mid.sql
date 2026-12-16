-- EFEL · 101 · Ειδική έκδοση μεσοπεριόδου (Billy 16/12: «special edition μεσοπεριόδου με ανασκόπηση… με το που πατήσουν όλοι»)
-- Το φύλλο γράφεται με το χέρι από πριν και μένει πρόχειρο (κλειδί special:<σεζόν>:mid, χωρίς αυτόματη ώρα δημοσίευσης).
-- Δημοσιεύεται μόνο του μόλις ανοίξει η μεταγραφική μεσοπεριόδου, είτε με το κουμπί και των 8 είτε με την ώρα.
-- Πριν τη δημοσίευση η βάση προσθέτει: το τελευταίο ματς του Α΄ γύρου (σκορ, σκόρερ, βαθμοί) και τα ταμεία εκείνης της στιγμής.

create or replace function public.efel_money_short(p bigint) returns text
language sql immutable as $function$
  select '€' || replace(to_char(round(p / 1000.0, 1), 'FM999990.0'), '.', ',') || ' εκ.' $function$;

create or replace function public.efel_paper_special_mid() returns int
language plpgsql security definer set search_path to 'public' as $function$
declare sn int := cfg_int('season_no'); k int := coalesce(cfg_int('window_mid_after_md'), 7); e paper_editions; m record;
        sc text; item jsonb; wal text; f jsonb; b jsonb; pts_h int; pts_a int;
begin
  select * into e from paper_editions where key = 'special:' || sn || ':mid' and status = 'draft' for update;
  if not found or e.front is null then return 0; end if;
  if not coalesce((cfg('window_open') #>> '{}')::boolean, false) then return 0; end if;
  if exists (select 1 from matches mm join leagues l on l.id = mm.league_id
              where l.kind = 'human' and mm.season_no = sn and mm.md <= k and mm.status <> 'final') then return 0; end if;
  -- το τελευταίο ματς του Α΄ γύρου
  select mm.id, mm.home, mm.away, mm.hg, mm.ag, ch.name hn, ca.name an into m
    from matches mm join leagues l on l.id = mm.league_id join clubs ch on ch.id = mm.home join clubs ca on ca.id = mm.away
   where l.kind = 'human' and mm.season_no = sn and mm.md <= k and mm.status = 'final' and not coalesce(mm.simulated, false)
   order by mm.updated_at desc limit 1;
  if m.id is not null then
    select string_agg(format('%s%s', p.name, case when s.goals > 1 then ' ×' || s.goals else '' end), ', ' order by s.goals desc, p.name) into sc
      from match_scorers s join players p on p.id = s.player_id where s.match_id = m.id;
    with side as (
      select x.club, case when x.f > x.a then 3 when x.f = x.a then 1 else 0 end pts
        from matches mm join leagues l on l.id = mm.league_id
        cross join lateral (values (mm.home, mm.hg, mm.ag), (mm.away, mm.ag, mm.hg)) x(club, f, a)
       where l.kind = 'human' and mm.season_no = sn and mm.md <= k and mm.status = 'final' and not coalesce(mm.simulated, false))
    select (select sum(pts) from side where club = m.home), (select sum(pts) from side where club = m.away) into pts_h, pts_a;
    item := jsonb_build_object('club', case when m.hg >= m.ag then m.home else m.away end,
      'head', 'Το τελευταίο ματς του Α΄ γύρου',
      'text', format('%s %s-%s %s.%s Με αυτόν τον αγώνα έκλεισε ο Α΄ γύρος: η %s τελείωσε με %s %s και η %s με %s %s.',
        m.hn, m.hg, m.ag, m.an,
        case when coalesce(sc, '') <> '' then ' Σκόρερ: ' || sc || '.' else '' end,
        m.hn, pts_h, case when pts_h = 1 then 'βαθμό' else 'βαθμούς' end, m.an, pts_a, case when pts_a = 1 then 'βαθμό' else 'βαθμούς' end));
  end if;
  -- τα ταμεία τη στιγμή της δημοσίευσης
  select string_agg(format('%s %s', c.name, efel_money_short(c.budget)), ', ' order by c.budget desc) into wal
    from clubs c join leagues l on l.id = c.league_id where l.kind = 'human';
  f := e.front;
  if wal is not null and jsonb_typeof(f->'second'->'body') = 'array' then
    f := jsonb_set(f, '{second,body}', (f->'second'->'body') || jsonb_build_array('Τα ταμεία τη στιγμή που ανοίγει η αγορά: ' || wal));
  end if;
  b := e.briefs;
  if item is not null and jsonb_typeof(b->'items') = 'array' then
    b := jsonb_set(b, '{items}', jsonb_build_array(item) || (b->'items'));
  end if;
  update paper_editions set front = f, briefs = b, written_at = coalesce(written_at, now()) where id = e.id;
  perform efel_paper_publish_internal(e.id);
  perform efel_log('paper_special_mid', jsonb_build_object('id', e.id, 'last_match', m.id));
  return 1;
end $function$;

-- Έλεγχος σε κάθε γύρο του tick (κάθε 15 λεπτά), πριν από τα κανονικά φύλλα
create or replace function public.efel_paper_tick() returns integer
language plpgsql security definer set search_path to 'public' as $function$
declare e paper_editions; k text; n int := 0;
begin
  begin
    n := n + efel_paper_special_mid();
  exception when others then raise warning 'paper special mid: %', sqlerrm;
  end;
  for e in select * from paper_editions where status = 'draft' and publish_at is not null and publish_at <= now() order by id loop
    perform efel_paper_publish_internal(e.id); n := n + 1;
  end loop;
  if not coalesce((cfg('paper_auto') #>> '{}')::boolean, false) then return n; end if;
  k := efel_paper_key();
  if k is null then return n; end if;
  select * into e from paper_editions where key = k;
  if not found then
    insert into paper_editions(key, kind, status, auto, tries, last_try)
      values (k, split_part(k, ':', 1), 'writing', true, 1, now()) returning * into e;
    perform efel_paper_call(e.id);
  elsif e.status = 'writing' and e.auto and coalesce(e.last_try, e.requested_at) < now() - interval '12 minutes' then
    if e.tries >= 3 then
      update paper_editions set status = 'failed', error = coalesce(error, 'Ο συντάκτης δεν απάντησε (3 προσπάθειες).') where id = e.id;
    else
      update paper_editions set tries = tries + 1, last_try = now() where id = e.id;
      perform efel_paper_call(e.id);
    end if;
  end if;
  return n;
end $function$;

-- Και αμέσως, μόλις πατήσουν και οι 8 (μετά το άνοιγμα της αγοράς)
do $do$ declare src text;
  a text := $a$    perform efel_window_sync();
    perform efel_log('pace_advance', jsonb_build_object('stage', s, 'key', st->>'key'));$a$;
  b text := $b$    perform efel_window_sync();
    begin
      perform efel_paper_special_mid();
    exception when others then raise warning 'paper special mid: %', sqlerrm;
    end;
    perform efel_log('pace_advance', jsonb_build_object('stage', s, 'key', st->>'key'));$b$;
begin
  select pg_get_functiondef('public.efel_pace_advance'::regproc) into src;
  if position('efel_paper_special_mid' in src) > 0 then return; end if;
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor pace_advance'; end if;
  execute replace(src, a, b);
end $do$;
