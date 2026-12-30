-- 124 (30/12, Billy: «τρίτος δημοσιογράφος, Χριστόφορος Παπακαμπίχτης, στήλη "Στο μπιχτό"», «συμπεριλαμβάνεις και τα coop»)
-- Επιπλέον υλικό για το ημερήσιο φύλλο: Κύπελλο, ανακοινώσεις της λίγκας (co-op, εκπλήξεις, δώρα), μεταδόσεις, αγώνες που απομένουν,
-- ομάδα του διοργανωτή στα φιλικά και οι τελευταίες στήλες «Στο μπιχτό» για να μην ξαναλέγονται αστεία.
-- Ξεχωριστή συνάρτηση: το efel_paper_day_facts μένει όπως είναι και το efel_paper_facts απλώς προσθέτει το νέο υλικό.
create or replace function public.efel_paper_day_more(p_key text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare base text := split_part(p_key, '#', 1); sn int := nullif(split_part(base, ':', 2), '')::int; d date := split_part(base, ':', 3)::date;
        cut int := least(greatest(coalesce(cfg_int('paper_day_cut_hour'), 0), 0), 12);
        t0 timestamptz := ((d::timestamp + make_interval(hours => case when d >= coalesce((cfg('paper_day_cut_from') #>> '{}')::date, '2999-01-01'::date) then cut else 0 end)) at time zone 'Europe/Athens');
        t1 timestamptz := (((d + 1)::timestamp + make_interval(hours => cut)) at time zone 'Europe/Athens');
        hl int; gc int := cfg_int('guest_club'); out jsonb;
begin
  select l.id into hl from leagues l where l.kind = 'human' order by l.id limit 1;
  select jsonb_build_object(
    'cup', jsonb_build_object(
      'games_that_day', (select coalesce(jsonb_agg(format('%s · %s, %s: %s %s-%s %s', to_char(l.updated_at at time zone 'Europe/Athens', 'DD/MM HH24:MI'),
            case t.round when 1 then 'προημιτελικός' when 2 then 'ημιτελικός' else 'τελικός' end,
            case l.leg when 1 then 'Α΄ αγώνας' when 2 then 'Β΄ αγώνας' else 'αγώνας χρυσού γκολ' end, h.name, l.hg, l.ag, a.name) order by l.updated_at), '[]'::jsonb)
          from cup_legs l join cup_ties t on t.id = l.tie_id join clubs h on h.id = l.home join clubs a on a.id = l.away
         where l.season_no = sn and l.status = 'final' and l.updated_at >= t0 and l.updated_at < t1),
      'all_ties', (select coalesce(jsonb_agg(format('%s: %s - %s · %s', case t.round when 1 then 'προημιτελικός' when 2 then 'ημιτελικός' else 'τελικός' end,
            coalesce(h.name, 'εκκρεμεί'), coalesce(a.name, 'εκκρεμεί'),
            case when t.status = 'final' then format('σύνολο %s-%s, πέρασε η %s', t.hg, t.ag, w.name) else 'δεν έχει κριθεί' end) order by t.round, t.slot), '[]'::jsonb)
          from cup_ties t left join clubs h on h.id = t.home left join clubs a on a.id = t.away left join clubs w on w.id = t.winner where t.season_no = sn)),
    -- ανακοινώσεις της λίγκας· οι κινήσεις των αυτόματων συλλόγων μένουν έξω
    'league_news', (select coalesce(jsonb_agg(to_char(n.ts at time zone 'Europe/Athens', 'DD/MM HH24:MI') || ' · ' || (n.payload->>'text') order by n.ts), '[]'::jsonb)
        from news n where n.type in ('note', 'xmas') and coalesce(n.payload->>'text', '') <> '' and not coalesce((n.payload->>'cup')::boolean, false)
         and n.payload->>'text' !~* 'παρακολουθεί τις κινήσεις|αυτόματ|προσομοιώθηκαν' and n.ts >= t0 and n.ts < t1),
    'results_with_time', (select coalesce(jsonb_agg(q.t order by q.ts), '[]'::jsonb) from (
        select m.updated_at ts, format('%s · πρωτάθλημα: %s %s-%s %s', to_char(m.updated_at at time zone 'Europe/Athens', 'HH24:MI'), h.name, m.hg, m.ag, a.name) t
          from matches m join clubs h on h.id = m.home join clubs a on a.id = m.away
         where m.league_id = hl and m.season_no = sn and m.status = 'final' and m.updated_at >= t0 and m.updated_at < t1
        union all
        select f.updated_at, format('%s · φιλικό: %s %s-%s %s', to_char(f.updated_at at time zone 'Europe/Athens', 'HH24:MI'), h.name, f.hg, f.ag, a.name)
          from friendlies f join clubs h on h.id = f.home join clubs a on a.id = f.away
         where f.status = 'final' and f.updated_at >= t0 and f.updated_at < t1) q),
    'live_broadcasts', (select coalesce(jsonb_agg(format('%s: %s', c.name, s.n) order by s.n desc), '[]'::jsonb)
        from (select ls.club_id, count(*) n from live_streams ls where ls.started_at >= t0 and ls.started_at < t1 group by 1) s join clubs c on c.id = s.club_id),
    'league_matches_left', (select coalesce(jsonb_agg(format('%s - %s', h.name, a.name) order by m.md, m.id), '[]'::jsonb)
        from matches m join clubs h on h.id = m.home join clubs a on a.id = m.away
       where m.league_id = hl and m.season_no = sn and m.status <> 'final'),
    -- πώς λέει η παρέα τον κάθε manager (config.paper_names: user_id → όνομα), αντί για το όνομα λογαριασμού
    'first_names', (select coalesce(jsonb_object_agg(c.name, coalesce(cfg('paper_names')->>(cm.user_id::text), p.display_name)), '{}'::jsonb)
        from club_managers cm join clubs c on c.id = cm.club_id join profiles p on p.id = cm.user_id where cm.ended_at is null and c.league_id = hl and not c.is_auto),
    'organiser_friendly_team', (select format('%s, η ομάδα του διοργανωτή Βασίλη Κτενίδη, παίζει μόνο φιλικά', c.name) from clubs c where c.id = gc),
    'previous_edition_third', case when cfg('paper_front')->'third'->>'head' is not null then jsonb_build_object('head', cfg('paper_front')->'third'->'head', 'body', cfg('paper_front')->'third'->'body') end,
    'recent_mpixto', (select coalesce(jsonb_agg(jsonb_build_object('head', q.s->'head', 'body', q.s->'body') order by q.i), '[]'::jsonb) from (
        select s, i from (
          select cfg('paper_front') f, 0::bigint i
          union all
          select a->'front', row_number() over (order by o desc) from jsonb_array_elements(coalesce(cfg('paper_archive'), '[]'::jsonb)) with ordinality z(a, o)) e,
          lateral (values (e.f->'second'), (e.f->'third')) v(s)
         where v.s->>'col' = 'mpixto' order by i limit 5) q)
  ) into out;
  return out;
end $function$;
revoke all on function public.efel_paper_day_more(text) from public, anon, authenticated;
grant execute on function public.efel_paper_day_more(text) to service_role;

-- Το efel_paper_facts προσθέτει το νέο υλικό στο ημερήσιο φύλλο (μία γραμμή αλλάζει, η υπόλοιπη συνάρτηση μένει ίδια)
do $mig$
declare s text := pg_get_functiondef('public.efel_paper_facts(text)'::regprocedure); o text := $a$if v_kind = 'day' then return efel_paper_day_facts(p_key); end if;$a$;
begin
  if position('efel_paper_day_more' in s) > 0 then return; end if;
  if position(o in s) = 0 then raise exception '124: δεν βρέθηκε η γραμμή του ημερήσιου φύλλου'; end if;
  execute replace(s, o, $b$if v_kind = 'day' then return efel_paper_day_facts(p_key) || efel_paper_day_more(p_key); end if;$b$);
end $mig$;

-- Τα ονόματα της παρέας, από τους managers των συλλόγων στις 30/12
insert into config(key, value)
select 'paper_names', jsonb_object_agg(cm.user_id::text, n.name)
  from club_managers cm join (values (1, 'Αντώνης'), (2, 'Γιώργος'), (3, 'Βασίλης'), (4, 'Μάνος'), (5, 'Πέτρος'), (6, 'Αντρέας'), (7, 'Σωτήρης'), (8, 'Ιπποκράτης')) n(club, name) on n.club = cm.club_id
 where cm.ended_at is null
on conflict (key) do update set value = excluded.value;
