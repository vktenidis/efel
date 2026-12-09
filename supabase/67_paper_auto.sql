-- EFEL · 67 · Η εφημερίδα γράφεται μόνη της (Billy 9/12/2026)
-- Μετά από κάθε γύρο χτισίματος, την έναρξη της σεζόν και κάθε αγωνιστική που ολοκληρώνεται, το efel_tick ζητά νέο φύλλο
-- από την Edge Function paper-writer (ίδιο κλειδί AI με τον βοηθό). Η function παίρνει τα στοιχεία από το efel_paper_facts,
-- γράφει πρωτοσέλιδο και «ένας-ένας οι σύλλογοι» στο ύφος του Φαμπρίτσιο Ρουφιάνο και τα αποθηκεύει ως πρόχειρο.
-- Η διοργάνωση ειδοποιείται· αν δεν το απορρίψει, το φύλλο δημοσιεύεται μόνο του μετά από config.paper_auto_hours ώρες (2).
-- Το φύλλο που αντικαθίσταται πάει στο config.paper_archive. Το config.paper_flash_next (σημείωμα διοργανωτή) μπαίνει στο
-- επόμενο φύλλο που θα δημοσιευτεί και μετά σβήνεται. Το efel_tick που καλεί το efel_paper_tick() είναι στο 68_health.sql.

create table if not exists public.paper_editions (
  id bigserial primary key,
  key text not null unique,
  kind text not null,
  status text not null default 'writing' check (status in ('writing','draft','published','discarded','failed')),
  auto boolean not null default true,
  tries int not null default 0,
  requested_at timestamptz not null default now(),
  last_try timestamptz,
  written_at timestamptz,
  publish_at timestamptz,
  published_at timestamptz,
  front jsonb,
  briefs jsonb,
  model text,
  error text
);
alter table public.paper_editions enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'paper_editions_admin') then
  create policy paper_editions_admin on public.paper_editions for select to authenticated using ((select efel_is_admin()));
end if; end $p$;
revoke all on public.paper_editions from anon, authenticated;
grant select on public.paper_editions to authenticated;

insert into public.config(key, value) values ('paper_auto', 'true'), ('paper_auto_hours', '2') on conflict (key) do nothing;

-- Ποιο είναι το πιο πρόσφατο γεγονός που αξίζει φύλλο: round:<σεζόν>:<γύρος>, kickoff:<σεζόν>, md:<σεζόν>:<αγωνιστική>
create or replace function public.efel_paper_key()
 returns text
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare sn int := cfg_int('season_no'); ph text := cfg('phase') #>> '{}'; hl int; r record; k jsonb;
begin
  select id into hl from leagues where kind = 'human' order by id limit 1;
  if ph = 'draft' then
    select no, closed_at into r from bid_rounds where season_no = sn and status = 'closed' order by no desc limit 1;
    if found and r.closed_at > now() - interval '24 hours' then return format('round:%s:%s', sn, r.no); end if;
    return null;
  end if;
  if ph = 'season' then
    select q.md, q.t into r from (
      select md, max(updated_at) t from matches where league_id = hl and season_no = sn
       group by md having bool_and(status = 'final')) q
     where q.t > now() - interval '48 hours' order by q.t desc, q.md desc limit 1;
    if found then return format('md:%s:%s', sn, r.md); end if;
    k := cfg('kickoff');
    if k is not null and (k->>'at')::timestamptz > now() - interval '24 hours' then return format('kickoff:%s', sn); end if;
  end if;
  return null;
end $function$;
revoke all on function public.efel_paper_key() from public, anon, authenticated;

-- Κλήση της Edge Function (ίδιο μυστικό με το push-send, από το Vault)
create or replace function public.efel_paper_call(p_id bigint)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare u text; k text;
begin
  select decrypted_secret into u from vault.decrypted_secrets where name = 'efel_push_url';
  select decrypted_secret into k from vault.decrypted_secrets where name = 'efel_push_key';
  if u is null or k is null then raise exception 'Λείπουν οι ρυθμίσεις (Vault) για την κλήση του συντάκτη.'; end if;
  u := regexp_replace(u, 'push-send/?$', 'paper-writer');
  if u !~ '/paper-writer$' then raise exception 'Το efel_push_url δεν έχει τη γνωστή μορφή.'; end if;
  perform net.http_post(url := u, body := jsonb_build_object('id', p_id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-efel-key', k), timeout_milliseconds := 8000);
exception when others then
  update paper_editions set error = left('κλήση: ' || sqlerrm, 300) where id = p_id;
end $function$;
revoke all on function public.efel_paper_call(bigint) from public, anon, authenticated;

-- Τα στοιχεία για τον συντάκτη. Μόνο πραγματικά δεδομένα, με ονόματα και έτοιμα ποσά, ώστε να μη χρειάζεται να υπολογίσει τίποτα.
create or replace function public.efel_paper_facts(p_key text)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare base text := split_part(p_key, '#', 1); v_kind text := split_part(base, ':', 1);
        sn int := nullif(split_part(base, ':', 2), '')::int; v_no int := nullif(split_part(base, ':', 3), '')::int;
        hl int; since timestamptz; rd bid_rounds; out jsonb; v_clubs jsonb; x jsonb; k jsonb; nrounds int := greatest(coalesce(cfg_int('build_rounds'), 4), 1);
        days text[] := array['Κυριακή','Δευτέρα','Τρίτη','Τετάρτη','Πέμπτη','Παρασκευή','Σάββατο']; nowa timestamp := now() at time zone 'Europe/Athens';
begin
  if v_kind not in ('round', 'kickoff', 'md') or sn is null then raise exception 'Άγνωστο κλειδί φύλλου: %', p_key; end if;
  select l.id into hl from leagues l where l.kind = 'human' order by l.id limit 1;
  if v_kind = 'kickoff' then select max(b.no) into v_no from bid_rounds b where b.season_no = sn and b.status = 'closed'; end if;
  if v_kind in ('round', 'kickoff') then
    select * into rd from bid_rounds b where b.season_no = sn and b.no = v_no;
    select max(b.closed_at) into since from bid_rounds b where b.season_no = sn and b.no < v_no and b.status = 'closed';
  else
    select max(m.updated_at) into since from matches m where m.league_id = hl and m.season_no = sn and m.md = v_no - 1;
    since := coalesce(since, (cfg('kickoff')->>'at')::timestamptz);
  end if;
  since := coalesce(since, now() - interval '30 days');

  out := jsonb_build_object('key', base, 'kind', v_kind, 'season', sn,
    'today', days[extract(dow from nowa)::int + 1] || ' ' || to_char(nowa, 'DD/MM/YYYY HH24:MI'),
    'phase', cfg('phase') #>> '{}');

  -- οι σύλλογοι των managers όπως είναι τώρα
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'name', c.name,
      'manager', (select p.display_name from club_managers cm join profiles p on p.id = cm.user_id
                   where cm.club_id = c.id and cm.ended_at is null order by cm.started_at limit 1),
      'roster', (select count(*) from roster r where r.club_id = c.id),
      'budget_left', efel_eur(c.budget),
      'spent', efel_eur((select coalesce(sum(r.paid), 0) from roster r where r.club_id = c.id)),
      'avg_top11_ovr', (select round(avg(t.o), 1) from (select p.ovr o from roster r join players p on p.id = r.player_id
                                                        where r.club_id = c.id order by p.ovr desc limit 11) t),
      'by_zone', (select jsonb_object_agg(z.g, z.n) from (select grp(p.pos) g, count(*) n from roster r join players p on p.id = r.player_id
                                                       where r.club_id = c.id group by 1) z),
      'discoveries', (select count(*) from roster r where r.club_id = c.id and r.via = 'academy'),
      'best', (select jsonb_agg(b.t) from (select format('%s (%s, %s OVR, %s)', p.name, p.pos, p.ovr, efel_eur(r.paid)) t
                 from roster r join players p on p.id = r.player_id where r.club_id = c.id order by p.ovr desc, r.paid desc, p.id limit 3) b),
      'new_since_last_edition', (select jsonb_agg(n.t) from (select format('%s (%s, %s OVR) %s%s', p.name, p.pos, p.ovr, efel_eur(r.paid),
                   case r.via when 'academy' then ' · ανακάλυψη' when 'bid' then '' when 'emergency' then ' · έκτακτη ανάγκη' else '' end) t
                 from roster r join players p on p.id = r.player_id where r.club_id = c.id and r.acquired_at > since
                order by r.paid desc, p.id limit 12) n)
    ) order by c.id), '[]'::jsonb) into v_clubs
    from clubs c where c.league_id = hl and not c.is_auto;
  out := out || jsonb_build_object('clubs', v_clubs);

  if v_kind in ('round', 'kickoff') and rd.id is not null then
    select jsonb_build_object(
      'round', rd.no, 'of', nrounds, 'closed_at', to_char(rd.closed_at at time zone 'Europe/Athens', 'DD/MM HH24:MI'),
      'closed_early_all_ready', rd.closed_at < rd.closes_at - interval '5 minutes',
      'signings', (select count(*) from bids b where b.round_id = rd.id and b.result = 'won'),
      'total_spent', efel_eur((select coalesce(sum(b.amount), 0) from bids b where b.round_id = rd.id and b.result = 'won')),
      'won', (select coalesce(jsonb_agg(w.t), '[]'::jsonb) from (
                select format('%s → %s (%s, %s OVR) %s%s', c.name, p.name, p.pos, p.ovr, efel_eur(b.amount),
                         case when (select count(*) from bids b2 where b2.round_id = rd.id and b2.player_id = b.player_id) > 1 then ' · με αντίπαλο' else '' end) t
                  from bids b join clubs c on c.id = b.club_id join players p on p.id = b.player_id
                 where b.round_id = rd.id and b.result = 'won' order by b.amount desc, b.id limit 60) w),
      'battles', (select coalesce(jsonb_agg(q.j), '[]'::jsonb) from (
                select jsonb_build_object('player', format('%s (%s, %s OVR)', p.name, p.pos, p.ovr),
                         'bids', (select jsonb_agg(format('%s %s%s', c.name, efel_eur(b.amount),
                                    case b.result when 'won' then ' (κέρδισε)' when 'invalid' then ' (δεν μέτρησε)' when 'rejected' then ' (ισοπαλία, ο παίκτης έμεινε ελεύθερος)' else '' end)
                                    order by b.amount desc) from bids b join clubs c on c.id = b.club_id
                                   where b.round_id = rd.id and b.player_id = g.player_id)) j
                  from (select b.player_id, max(b.amount) mx from bids b where b.round_id = rd.id group by 1 having count(*) > 1) g
                  join players p on p.id = g.player_id order by g.mx desc limit 8) q),
      'by_club', (select coalesce(jsonb_agg(jsonb_build_object('club', c.name, 'bids', s.n, 'won', s.w, 'lost', s.l, 'did_not_count', s.i,
                           'spent', efel_eur(s.sp)) order by s.sp desc), '[]'::jsonb)
                    from (select b.club_id, count(*) n, count(*) filter (where b.result = 'won') w,
                                 count(*) filter (where b.result in ('lost', 'rejected')) l, count(*) filter (where b.result = 'invalid') i,
                                 coalesce(sum(b.amount) filter (where b.result = 'won'), 0) sp
                            from bids b where b.round_id = rd.id group by 1) s join clubs c on c.id = s.club_id)
    ) into x;
    out := out || jsonb_build_object('round', x);
  end if;

  if v_kind = 'kickoff' then
    k := coalesce(cfg('kickoff'), efel_build_recap());
    select jsonb_build_object(
      'build_totals', jsonb_build_object('signings', k->'totals'->'transfers', 'spent', efel_eur((k->'totals'->>'spent')::numeric),
                         'discoveries', k->'totals'->'disc', 'rounds', k->'totals'->'rounds', 'hidden_bids_sent', k->'totals'->'bids'),
      'most_expensive', (select jsonb_agg(format('%s (%s, %s OVR) στην %s για %s', p.name, p.pos, p.ovr, c.name, efel_eur((t->>2)::numeric)))
                           from jsonb_array_elements(coalesce(k->'top', '[]'::jsonb)) t
                           join players p on p.id = (t->>0)::bigint join clubs c on c.id = (t->>1)::int),
      'biggest_battle', (select format('%s: %s προσφορές στον γύρο %s, τον πήρε η %s με %s%s', p.name, k->'battle'->>'n', k->'battle'->>'round', c.name,
                           efel_eur((k->'battle'->>'amount')::numeric), coalesce(' (επόμενη ' || efel_eur((k->'battle'->>'second')::numeric) || ')', ''))
                           from players p left join clubs c on c.id = (k->'battle'->>'club')::int where p.id = (k->'battle'->>'player')::bigint),
      'best_discovery', (select format('%s (%s, %s OVR) της %s για %s', p.name, p.pos, p.ovr, c.name, efel_eur((k->'discovery'->>2)::numeric))
                           from players p join clubs c on c.id = (k->'discovery'->>1)::int where p.id = (k->'discovery'->>0)::bigint),
      'matchday_1', (select coalesce(jsonb_agg(format('%s - %s', h.name, a.name) order by m.id), '[]'::jsonb)
                       from matches m join clubs h on h.id = m.home join clubs a on a.id = m.away
                      where m.league_id = hl and m.season_no = sn and m.md = 1),
      'matchday_every_days', cfg_int('md_every_days'),
      'transfer_window_open_until', to_char((k->>'window_until')::timestamptz at time zone 'Europe/Athens', 'DD/MM HH24:MI')
    ) into x;
    out := out || jsonb_build_object('kickoff', x);
  end if;

  if v_kind = 'md' then
    select jsonb_build_object(
      'matchday', v_no,
      'results', (select coalesce(jsonb_agg(jsonb_build_object('match', format('%s %s-%s %s', h.name, m.hg, m.ag, a.name),
                     'scorers', (select jsonb_agg(format('%s (%s)%s', p.name, c.name, case when s.goals > 1 then ' x' || s.goals else '' end) order by s.goals desc)
                                   from match_scorers s join players p on p.id = s.player_id join clubs c on c.id = s.club_id where s.match_id = m.id),
                     'decided_without_play', nullif(m.decided, '')) order by m.id), '[]'::jsonb)
                    from matches m join clubs h on h.id = m.home join clubs a on a.id = m.away
                   where m.league_id = hl and m.season_no = sn and m.md = v_no and m.status = 'final'),
      'table', (select coalesce(jsonb_agg(format('%s. %s · %s αγ. · %s-%s-%s · γκολ %s-%s · %s β.', t.pos, t.name, t.p, t.w, t.d, t.l, t.gf, t.ga, t.pts) order by t.pos), '[]'::jsonb)
                  from (select row_number() over (order by s.pts desc, s.gf - s.ga desc, s.gf desc, c.name) pos, c.name, s.*
                          from (select q.club, count(*) p, count(*) filter (where q.gf > q.ga) w, count(*) filter (where q.gf = q.ga) d,
                                       count(*) filter (where q.gf < q.ga) l, sum(q.gf) gf, sum(q.ga) ga,
                                       sum(case when q.gf > q.ga then 3 when q.gf = q.ga then 1 else 0 end) pts
                                  from (select m.home club, m.hg gf, m.ag ga from matches m where m.league_id = hl and m.season_no = sn and m.status = 'final'
                                        union all
                                        select m.away, m.ag, m.hg from matches m where m.league_id = hl and m.season_no = sn and m.status = 'final') q
                                 group by q.club) s join clubs c on c.id = s.club) t),
      'top_scorers', (select coalesce(jsonb_agg(g.t), '[]'::jsonb) from (
                        select format('%s (%s) %s γκολ', p.name, c.name, sum(s.goals)) t
                          from match_scorers s join matches m on m.id = s.match_id join players p on p.id = s.player_id join clubs c on c.id = s.club_id
                         where m.league_id = hl and m.season_no = sn and m.status = 'final'
                         group by p.id, p.name, c.name order by sum(s.goals) desc, p.name limit 5) g),
      'next_matchday', (select coalesce(jsonb_agg(format('%s - %s', h.name, a.name) order by m.id), '[]'::jsonb)
                          from matches m join clubs h on h.id = m.home join clubs a on a.id = m.away
                         where m.league_id = hl and m.season_no = sn and m.md = v_no + 1),
      'transfer_window_open', coalesce((cfg('window_open') #>> '{}')::boolean, false)
    ) into x;
    out := out || jsonb_build_object('matchday', x);
  end if;

  -- προηγούμενα φύλλα: για το ύφος και για να μην επαναλαμβάνονται τίτλοι και αστεία
  out := out || jsonb_build_object(
    'previous_edition', case when jsonb_typeof(cfg('paper_front')) = 'object'
        then jsonb_build_object('kicker', cfg('paper_front')->'kicker', 'head', cfg('paper_front')->'head', 'body', cfg('paper_front')->'body',
                                'briefs', cfg('paper_briefs')->'items') end,
    'older_heads', (select jsonb_agg(a->'front'->'head') from jsonb_array_elements(coalesce(cfg('paper_archive'), '[]'::jsonb)) a));
  return out;
end $function$;
revoke all on function public.efel_paper_facts(text) from public, anon, authenticated;

-- Δημοσίευση πρόχειρου: το τρέχον πρωτοσέλιδο πάει στο αρχείο με τον επόμενο αριθμό τεύχους
create or replace function public.efel_paper_publish_internal(p_id bigint)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare e paper_editions; cur jsonb := cfg('paper_front'); br jsonb := cfg('paper_briefs'); arch jsonb := coalesce(cfg('paper_archive'), '[]'::jsonb);
        nno int; fl jsonb := cfg('paper_flash_next'); f jsonb; u uuid;
begin
  select * into e from paper_editions where id = p_id for update;
  if not found or e.status <> 'draft' or e.front is null then raise exception 'Το φύλλο δεν είναι πια πρόχειρο.'; end if;
  if jsonb_typeof(arch) <> 'array' then arch := '[]'::jsonb; end if;
  if jsonb_typeof(cur) = 'object' and coalesce(cur->>'head', '') <> '' then
    select coalesce(max((a->>'no')::int), -1) + 1 into nno from jsonb_array_elements(arch) a;
    arch := arch || jsonb_build_array(jsonb_build_object('no', nno, 'date', coalesce(cur->>'from', to_jsonb(now())#>>'{}'),
              'front', cur - 'from' - 'until', 'briefs', case when jsonb_typeof(br) = 'object' then br end));
    insert into config(key, value) values ('paper_archive', arch) on conflict (key) do update set value = excluded.value;
  end if;
  f := e.front || jsonb_build_object('from', now());
  if jsonb_typeof(fl) = 'object' and coalesce(fl->>'head', '') <> '' then
    f := f || jsonb_build_object('flash', fl);
    delete from config where key = 'paper_flash_next';
  end if;
  insert into config(key, value) values ('paper_front', f) on conflict (key) do update set value = excluded.value;
  if jsonb_typeof(e.briefs) = 'object' then
    insert into config(key, value) values ('paper_briefs', e.briefs) on conflict (key) do update set value = excluded.value;
  else
    delete from config where key = 'paper_briefs';
  end if;
  update paper_editions set status = 'published', published_at = now() where id = p_id;
  for u in select distinct cm.user_id from club_managers cm join clubs c on c.id = cm.club_id where cm.ended_at is null and not c.is_auto
           union select id from profiles where is_admin loop
    perform efel_notify(u, 'league', 'Νέο φύλλο στην εφημερίδα', left(e.front->>'head', 280), '#paper', 'paperpub:' || p_id);
  end loop;
  perform efel_log('paper_publish', jsonb_build_object('id', p_id, 'key', e.key));
end $function$;
revoke all on function public.efel_paper_publish_internal(bigint) from public, anon, authenticated;

-- Αποθήκευση από την Edge Function
create or replace function public.efel_paper_save(p_id bigint, p_front jsonb, p_briefs jsonb, p_model text default null)
 returns text
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare e paper_editions; hrs numeric := (cfg('paper_auto_hours') #>> '{}')::numeric; v_at timestamptz; u uuid; body text;
begin
  select * into e from paper_editions where id = p_id for update;
  if not found or e.status <> 'writing' then return 'skip'; end if;
  if jsonb_typeof(p_front) <> 'object' or coalesce(p_front->>'head', '') = '' or jsonb_typeof(p_front->'body') <> 'array'
     or jsonb_array_length(p_front->'body') < 2 then
    raise exception 'Το φύλλο δεν έχει τίτλο ή κείμενο.';
  end if;
  v_at := case when e.auto and hrs is not null then now() + make_interval(secs => greatest(hrs, 0) * 3600) end;
  update paper_editions set status = 'discarded' where status = 'draft' and id <> p_id;
  update paper_editions set status = 'draft', front = p_front, briefs = case when jsonb_typeof(p_briefs) = 'object' then p_briefs end,
         model = left(p_model, 60), written_at = now(), publish_at = v_at, error = null where id = p_id;
  if e.auto and hrs is not null and hrs <= 0 then
    perform efel_paper_publish_internal(p_id);
    return 'published';
  end if;
  body := '«' || left(p_front->>'head', 150) || '». ' || case when v_at is not null
            then format('Δημοσιεύεται μόνο του στις %s, εκτός αν το απορρίψεις.', to_char(v_at at time zone 'Europe/Athens', 'HH24:MI'))
            else 'Περιμένει να το δημοσιεύσεις.' end;
  for u in select id from profiles where is_admin loop
    perform efel_notify(u, 'league', 'Ο Ρουφιάνο έγραψε νέο φύλλο', body, '#paper', 'paperdraft:' || p_id || ':' || e.tries);
  end loop;
  return 'draft';
end $function$;
revoke all on function public.efel_paper_save(bigint, jsonb, jsonb, text) from public, anon, authenticated;

create or replace function public.efel_paper_fail(p_id bigint, p_error text)
 returns void
 language sql
 security definer
 set search_path to 'public'
as $function$
  update paper_editions set error = left(p_error, 300), status = case when tries >= 3 or not auto then 'failed' else status end
   where id = p_id and status = 'writing' $function$;
revoke all on function public.efel_paper_fail(bigint, text) from public, anon, authenticated;

-- Σε κάθε efel_tick: δημοσιεύει όσα πρόχειρα έφτασαν την ώρα τους και ζητά φύλλο για νέο γεγονός (ως 3 προσπάθειες)
create or replace function public.efel_paper_tick()
 returns integer
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare e paper_editions; k text; n int := 0;
begin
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
revoke all on function public.efel_paper_tick() from public, anon, authenticated;

-- Ενέργειες διοργάνωσης πάνω σε φύλλο: publish (τώρα), discard, rewrite (γράψ' το ξανά), hold (όχι αυτόματη δημοσίευση)
create or replace function public.efel_admin_paper(p_id bigint, p_action text)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare e paper_editions;
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  select * into e from paper_editions where id = p_id for update;
  if not found then raise exception 'Το φύλλο δεν υπάρχει.'; end if;
  if p_action = 'publish' then
    perform efel_paper_publish_internal(p_id);
  elsif p_action = 'discard' then
    if e.status not in ('draft', 'writing', 'failed') then raise exception 'Το φύλλο έχει ήδη δημοσιευτεί.'; end if;
    update paper_editions set status = 'discarded', publish_at = null where id = p_id;
  elsif p_action = 'hold' then
    if e.status <> 'draft' then raise exception 'Το φύλλο δεν είναι πρόχειρο.'; end if;
    update paper_editions set publish_at = null where id = p_id;
  elsif p_action = 'rewrite' then
    if e.status = 'published' then raise exception 'Το φύλλο έχει ήδη δημοσιευτεί.'; end if;
    update paper_editions set status = 'writing', tries = 1, last_try = now(), error = null, front = null, briefs = null,
           publish_at = null, written_at = null where id = p_id;
    perform efel_paper_call(p_id);
  else
    raise exception 'Άγνωστη ενέργεια.';
  end if;
  perform efel_log('paper_admin', jsonb_build_object('id', p_id, 'action', p_action));
end $function$;
revoke all on function public.efel_admin_paper(bigint, text) from public, anon;
grant execute on function public.efel_admin_paper(bigint, text) to authenticated;

-- Τα φύλλα που έχουν ήδη γραφτεί με το χέρι δεν ξαναγράφονται: ό,τι έχει κλείσει ως τώρα μετρά ως δημοσιευμένο.
insert into public.paper_editions(key, kind, status, auto, published_at)
select format('round:%s:%s', b.season_no, b.no), 'round', 'published', false, b.closed_at
  from public.bid_rounds b where b.status = 'closed'
on conflict (key) do nothing;
