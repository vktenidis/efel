-- EFEL · 108 · Αιώνιοι αντίπαλοι και ανακοίνωση σχέσεων συλλόγων (Billy 17/12)
--
-- Α. Σχέσεις από φιλικά: όταν ένα ζευγάρι φτάνει 5 / 10 / 30 επιβεβαιωμένα φιλικά, ειδοποίηση στους δύο managers και νέο στη λίγκα.
-- Β. Αιώνιοι αντίπαλοι: βγαίνουν αυτόματα από τα πραγματικά δεδομένα της σεζόν, στη μεταγραφική μεσοπεριόδου.
--    Πόντοι ανά ζευγάρι (config rival_weights):
--      κλειστό ματς πρωταθλήματος (ισοπαλία ή διαφορά 1 γκολ) +3 · ως 3 βαθμούς διαφορά στη βαθμολογία +2
--      μάχη στον Ρουφιάνο για τον ίδιο παίκτη +3 · ζευγάρι στο Κύπελλο +3 · μεταγραφή μεταξύ τους +2 · κάθε φιλικό +1
--    Οι σύλλογοι χωρίζονται σε αμοιβαία ζευγάρια με τους περισσότερους συνολικά πόντους (μετά: το πιο «δυνατό» αδύναμο ζευγάρι).
--    Πρώτα γράφονται ως πρόχειρο (status draft) και ο διαχειριστής τα δημοσιεύει.
--    Νίκη σε αγώνα πρωταθλήματος με τον αιώνιο: +25% στο πριμ νίκης (config rival_win_pct).

insert into config(key, value) values
  ('rival_weights', '{"close":3,"near":2,"saga":3,"cup":3,"trade":2,"friendly":1,"near_pts":3}'::jsonb),
  ('rival_win_pct', '25'::jsonb)
on conflict (key) do nothing;

create table if not exists public.efel_rivals (
  season_no int not null,
  club_a int not null references clubs(id),
  club_b int not null references clubs(id),
  score int not null default 0,
  why jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft','live')),
  created_at timestamptz not null default now(),
  published_at timestamptz,
  primary key (season_no, club_a),
  unique (season_no, club_b),
  check (club_a < club_b)
);
alter table public.efel_rivals enable row level security;
drop policy if exists rivals_read on public.efel_rivals;
create policy rivals_read on public.efel_rivals for select using (status = 'live');
grant select on public.efel_rivals to anon, authenticated;

-- Ο αιώνιος ενός συλλόγου (μόνο δημοσιευμένα ζευγάρια)
create or replace function public.efel_rival_of(p_club int, p_season int) returns int
language sql stable security definer set search_path to 'public' as $function$
  select case when club_a = p_club then club_b else club_a end
    from efel_rivals where season_no = p_season and status = 'live' and (club_a = p_club or club_b = p_club) $function$;

-- Πόντοι για κάθε ζευγάρι συλλόγων managers της σεζόν
create or replace function public.efel_rival_scores(p_season int default null)
returns table(a int, b int, score int, why jsonb)
language plpgsql stable security definer set search_path to 'public' as $function$
declare sn int := coalesce(p_season, cfg_int('season_no')); wt jsonb := coalesce(cfg('rival_weights'), '{}'::jsonb);
        since timestamptz := efel_season_since();
begin
  return query
  with mc as (select c.id from clubs c join leagues l on l.id = c.league_id where l.kind = 'human' and not c.is_auto),
  pr as (select x.id a, y.id b from mc x join mc y on x.id < y.id),
  lm as (select m.* from matches m join leagues l on l.id = m.league_id
          where l.kind = 'human' and m.season_no = sn and m.status = 'final' and not coalesce(m.simulated, false)),
  pts as (select s.club, sum(case when s.f > s.g then 3 when s.f = s.g then 1 else 0 end)::int p
            from lm cross join lateral (values (lm.home, lm.hg, lm.ag), (lm.away, lm.ag, lm.hg)) s(club, f, g) group by s.club),
  cl as (select least(home, away) a, greatest(home, away) b,
                jsonb_agg(jsonb_build_object('md', md, 'h', home, 'a', away, 'hg', hg, 'ag', ag) order by md) j, count(*)::int n
           from lm where abs(hg - ag) <= 1 group by 1, 2),
  sg as (select least(x.club_id, y.club_id) a, greatest(x.club_id, y.club_id) b,
                jsonb_agg(distinct s.player_id) j, count(distinct s.id)::int n
           from transfer_sagas s join saga_bids x on x.saga_id = s.id join saga_bids y on y.saga_id = s.id and y.club_id <> x.club_id
          where s.started_at >= since and x.club_id in (select id from mc) and y.club_id in (select id from mc)
          group by 1, 2),
  cu as (select least(home, away) a, greatest(home, away) b, count(*)::int n from cup_ties where season_no = sn and home is not null and away is not null group by 1, 2),
  tr as (select least(from_club, to_club) a, greatest(from_club, to_club) b, jsonb_agg(distinct player_id) j, count(*)::int n
           from offers where status = 'done' and coalesce(decided_at, created_at) >= since
            and from_club in (select id from mc) and to_club in (select id from mc) group by 1, 2),
  fr as (select least(home, away) a, greatest(home, away) b, count(*)::int n
           from friendlies where status = 'final' and updated_at >= since group by 1, 2)
  select pr.a, pr.b,
    (coalesce(cl.n, 0) * coalesce((wt->>'close')::int, 3)
     + case when pa.p is not null and pb.p is not null and abs(pa.p - pb.p) <= coalesce((wt->>'near_pts')::int, 3) then coalesce((wt->>'near')::int, 2) else 0 end
     + coalesce(sg.n, 0) * coalesce((wt->>'saga')::int, 3)
     + case when coalesce(cu.n, 0) > 0 then coalesce((wt->>'cup')::int, 3) else 0 end
     + coalesce(tr.n, 0) * coalesce((wt->>'trade')::int, 2)
     + coalesce(fr.n, 0) * coalesce((wt->>'friendly')::int, 1))::int,
    jsonb_strip_nulls(jsonb_build_object(
      'close', cl.j,
      'pts', case when pa.p is not null and pb.p is not null then jsonb_build_array(pa.p, pb.p) end,
      'near', pa.p is not null and pb.p is not null and abs(pa.p - pb.p) <= coalesce((wt->>'near_pts')::int, 3),
      'saga', sg.j, 'cup', coalesce(cu.n, 0) > 0, 'trade', tr.j, 'friendly', fr.n))
  from pr
  left join cl on cl.a = pr.a and cl.b = pr.b
  left join sg on sg.a = pr.a and sg.b = pr.b
  left join cu on cu.a = pr.a and cu.b = pr.b
  left join tr on tr.a = pr.a and tr.b = pr.b
  left join fr on fr.a = pr.a and fr.b = pr.b
  left join pts pa on pa.club = pr.a
  left join pts pb on pb.club = pr.b;
end $function$;

-- Αναδρομικό ζευγάρωμα: μέγιστο σύνολο πόντων, μετά το μεγαλύτερο ελάχιστο ζευγάρι, μετά το πρώτο στη σειρά
create or replace function public.efel_rival_match(p_rem int[], p_sc jsonb, out total int, out minp int, out pairs int[])
language plpgsql immutable as $function$
declare n int := coalesce(array_length(p_rem, 1), 0); f int; j int; s int; r record; rest int[]; t int; mn int;
begin
  total := -1; minp := -1; pairs := '{}';
  if n < 2 then total := 0; minp := 1000000; return; end if;
  f := p_rem[1];
  if n % 2 = 1 then  -- μονός αριθμός: ο πρώτος μπορεί να μείνει χωρίς ζευγάρι
    select * into r from efel_rival_match(p_rem[2:n], p_sc);
    total := r.total; minp := r.minp; pairs := r.pairs;
  end if;
  for j in 2..n loop
    s := coalesce((p_sc->>(least(f, p_rem[j]) || '-' || greatest(f, p_rem[j])))::int, 0);
    rest := p_rem[2:j-1] || p_rem[j+1:n];
    select * into r from efel_rival_match(rest, p_sc);
    t := s + r.total; mn := least(s, r.minp);
    if t > total or (t = total and mn > minp) then
      total := t; minp := mn; pairs := array[least(f, p_rem[j]), greatest(f, p_rem[j])] || r.pairs;
    end if;
  end loop;
end $function$;

-- Υπολογισμός πρόχειρων ζευγαριών (ξαναγράφει όσα είναι πρόχειρα, όχι τα δημοσιευμένα)
create or replace function public.efel_rivals_compute(p_season int default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $function$
declare sn int := coalesce(p_season, cfg_int('season_no')); sc jsonb; cl int[]; r record; i int;
begin
  if exists (select 1 from efel_rivals where season_no = sn and status = 'live') then
    raise exception 'Οι αιώνιοι της σεζόν % έχουν ήδη ανακοινωθεί.', sn;
  end if;
  select coalesce(jsonb_object_agg(a || '-' || b, score), '{}') into sc from efel_rival_scores(sn);
  select array_agg(c.id order by c.id) into cl from clubs c join leagues l on l.id = c.league_id where l.kind = 'human' and not c.is_auto;
  select * into r from efel_rival_match(cl, sc);
  delete from efel_rivals where season_no = sn and status = 'draft';
  i := 1;
  while i < coalesce(array_length(r.pairs, 1), 0) loop
    insert into efel_rivals(season_no, club_a, club_b, score, why)
    select sn, s.a, s.b, s.score, s.why from efel_rival_scores(sn) s where s.a = r.pairs[i] and s.b = r.pairs[i+1];
    i := i + 2;
  end loop;
  return (select jsonb_agg(jsonb_build_object('a', ca.name, 'b', cb.name, 'score', x.score, 'why', x.why) order by x.score desc)
            from efel_rivals x join clubs ca on ca.id = x.club_a join clubs cb on cb.id = x.club_b where x.season_no = sn);
end $function$;

-- Κείμενο εξήγησης για ένα ζευγάρι (για ειδοποίηση και νέα)
create or replace function public.efel_rival_why_text(p_why jsonb) returns text
language plpgsql stable security definer set search_path to 'public' as $function$
declare parts text[] := '{}'; x jsonb; s text;
begin
  if jsonb_typeof(p_why->'close') = 'array' then
    select string_agg(format('%s %s-%s %s', ch.abbr, e->>'hg', e->>'ag', ca.abbr), ', ') into s
      from jsonb_array_elements(p_why->'close') e join clubs ch on ch.id = (e->>'h')::int join clubs ca on ca.id = (e->>'a')::int;
    parts := parts || ('κλειστό ματς στο πρωτάθλημα (' || s || ')');
  end if;
  if coalesce((p_why->>'near')::boolean, false) then
    parts := parts || format('δίπλα στη βαθμολογία (%s και %s βαθμοί)', p_why->'pts'->>0, p_why->'pts'->>1);
  end if;
  if jsonb_typeof(p_why->'saga') = 'array' then
    select string_agg(p.name, ', ') into s from jsonb_array_elements_text(p_why->'saga') e join players p on p.id = e::int;
    parts := parts || ('μάχη στον Ρουφιάνο για ' || s);
  end if;
  if coalesce((p_why->>'cup')::boolean, false) then parts := parts || 'ζευγάρι στο Κύπελλο'::text; end if;
  if jsonb_typeof(p_why->'trade') = 'array' then
    select string_agg(p.name, ', ') into s from jsonb_array_elements_text(p_why->'trade') e join players p on p.id = e::int;
    parts := parts || ('μεταγραφή μεταξύ τους (' || s || ')');
  end if;
  if coalesce((p_why->>'friendly')::int, 0) > 0 then
    parts := parts || format('%s %s', p_why->>'friendly', case when (p_why->>'friendly')::int = 1 then 'φιλικό' else 'φιλικά' end);
  end if;
  return coalesce(array_to_string(parts, ' · '), '');
end $function$;

-- Δημοσίευση από τον διαχειριστή: ειδοποίηση σε όλους και νέο ανά ζευγάρι
create or replace function public.efel_admin_rivals_publish(p_season int default null) returns int
language plpgsql security definer set search_path to 'public' as $function$
declare sn int := coalesce(p_season, cfg_int('season_no')); x record; n int := 0; lg int; pct int := coalesce(cfg_int('rival_win_pct'), 25);
begin
  if not efel_is_admin() then raise exception 'Μόνο ο διαχειριστής.'; end if;
  select id into lg from leagues where kind = 'human' order by id limit 1;
  for x in select r.*, ca.name an, cb.name bn from efel_rivals r join clubs ca on ca.id = r.club_a join clubs cb on cb.id = r.club_b
            where r.season_no = sn and r.status = 'draft' order by r.score desc loop
    update efel_rivals set status = 'live', published_at = now() where season_no = sn and club_a = x.club_a;
    perform efel_news('rivals', jsonb_build_object('a', x.club_a, 'b', x.club_b, 'season', sn, 'score', x.score,
      'why', efel_rival_why_text(x.why),
      'text', format('⚔ Αιώνιοι αντίπαλοι: %s – %s. %s. Στο 2ο μισό η νίκη μεταξύ τους δίνει +%s%% στο πριμ νίκης.',
                     x.an, x.bn, initcap(left(efel_rival_why_text(x.why), 1)) || substr(efel_rival_why_text(x.why), 2), pct)), lg);
    perform efel_notify_clubs(array[x.club_a, x.club_b], 'league', format('⚔ Αιώνιος αντίπαλος: %s – %s', x.an, x.bn),
      format('Γιατί: %s. Νίκη μεταξύ σας στο 2ο μισό: +%s%% στο πριμ.', efel_rival_why_text(x.why), pct), '#home', 'rivals:' || sn);
    n := n + 1;
  end loop;
  perform efel_log('rivals_publish', jsonb_build_object('season', sn, 'pairs', n));
  return n;
end $function$;
revoke execute on function public.efel_admin_rivals_publish(int) from public, anon;
grant execute on function public.efel_admin_rivals_publish(int) to authenticated;
revoke execute on function public.efel_rivals_compute(int) from public, anon, authenticated;
revoke execute on function public.efel_rival_scores(int) from public, anon, authenticated;

-- Πριμ νίκης +25% στο ντέρμπι των αιωνίων (πρωτάθλημα)
do $do$
declare d text; a text := 'pay := (select coalesce(jsonb_object_agg(key, value), ''{}'') from jsonb_each(pay) where value::int > 0);';
begin
  d := pg_get_functiondef('public.efel_finalize(integer,integer,integer,boolean)'::regprocedure);
  if position('efel_rival_of' in d) > 0 then return; end if;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'efel_finalize: δεν βρέθηκε το σημείο'; end if;
  d := replace(d, a, $x$if p_hg <> p_ag and efel_rival_of(m.home, m.season_no) = m.away then
    rv := round(wb * coalesce(cfg_int('rival_win_pct'), 25) / 100.0)::int;
    k := (case when p_hg > p_ag then m.home else m.away end)::text;
    pay := jsonb_set(pay, array[k], to_jsonb(coalesce((pay->>k)::int, 0) + rv));
  end if;
  $x$ || a);
  d := replace(d, 'k text; v int;', 'k text; v int; rv int := 0;');
  d := replace(d, '''md'', m.md, ''pay'', pay)', '''md'', m.md, ''pay'', pay, ''rival'', rv)');
  execute d;
end $do$;

-- Α. Ανακοίνωση επιπέδου σχέσης όταν επιβεβαιώνεται φιλικό
create or replace function public.efel_trg_friendly_relation() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
declare n int; lvl text; hn text; an text; lg int;
begin
  if new.status <> 'final' or old.status = 'final' then return new; end if;
  select count(*) into n from friendlies where status = 'final' and least(home, away) = least(new.home, new.away) and greatest(home, away) = greatest(new.home, new.away);
  lvl := case n when 5 then 'Γνώριμοι σύλλογοι' when 10 then 'Φιλικά σωματεία' when 30 then 'Αδελφοποιημένοι σύλλογοι' end;
  if lvl is null then return new; end if;
  if exists (select 1 from news where type = 'relation' and (payload->>'a')::int = least(new.home, new.away)
             and (payload->>'b')::int = greatest(new.home, new.away) and (payload->>'played')::int = n) then return new; end if;
  select name into hn from clubs where id = new.home; select name, league_id into an, lg from clubs where id = new.away;
  perform efel_notify_clubs(array[new.home, new.away], 'friendly', format('🤝 %s – %s: %s', hn, an, lvl),
    format('Φτάσατε τα %s φιλικά μεταξύ σας.', n), '#calendar', 'relation:' || least(new.home, new.away) || '-' || greatest(new.home, new.away) || ':' || n);
  perform efel_news('relation', jsonb_build_object('a', least(new.home, new.away), 'b', greatest(new.home, new.away), 'played', n, 'level', lvl,
    'text', format('🤝 %s και %s έγιναν «%s» με %s φιλικά μεταξύ τους.', hn, an, lvl, n)), lg);
  return new;
exception when others then raise warning 'relation: %', sqlerrm; return new;
end $function$;
drop trigger if exists friendly_relation on public.friendlies;
create trigger friendly_relation after update on public.friendlies for each row execute function public.efel_trg_friendly_relation();
