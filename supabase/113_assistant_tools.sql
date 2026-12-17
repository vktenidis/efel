-- EFEL · 113 · Εργαλεία για τον Μάκη (Billy 17/12: «κάνε τον Μάκη πανέξυπνο, να κάνουν διάλογο»)
-- Μόνο ανάγνωση. Τα καλεί η Edge Function coach-assistant με το JWT του manager.
-- Βλέπει: τα δικά του όλα· για τους άλλους συλλόγους ρόστερ, φόρμα, αποτελέσματα και ταμείο (απόφαση Billy),
-- ΟΧΙ τις κρυφές προσφορές, τις προτάσεις ή τις συμφωνίες τους.
-- Ποσά σε εκατ. € (1 μονάδα βάσης = €1.000).

create or replace function public.efel_ast_tool(p_tool text, p_args jsonb default '{}'::jsonb, p_as_club int default null)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare me int; lg int; sn int := coalesce(cfg_int('season_no'), 1); out jsonb; cid int; q text; lim int;
begin
  me := efel_my_club();
  if p_as_club is not null and efel_is_admin() then me := p_as_club; end if;
  select id into lg from leagues where kind = 'human' order by id limit 1;
  q := nullif(trim(coalesce(p_args->>'name', p_args->>'club', '')), '');

  if p_tool = 'table' then
    with lm as (select * from matches where league_id = lg and season_no = sn and status = 'final'),
    s as (select x.club, count(*) p, sum((x.f > x.g)::int) w, sum((x.f = x.g)::int) d, sum((x.f < x.g)::int) l, sum(x.f) gf, sum(x.g) ga,
                 sum(case when x.f > x.g then 3 when x.f = x.g then 1 else 0 end) pts
            from lm cross join lateral (values (lm.home, lm.hg, lm.ag), (lm.away, lm.ag, lm.hg)) x(club, f, g) group by 1)
    select jsonb_build_object(
      'table', (select jsonb_agg(jsonb_build_object('club', c.name, 'p', coalesce(s.p, 0), 'w', coalesce(s.w, 0), 'd', coalesce(s.d, 0), 'l', coalesce(s.l, 0),
                 'gf', coalesce(s.gf, 0), 'ga', coalesce(s.ga, 0), 'pts', coalesce(s.pts, 0), 'manager', (select coalesce(pr.display_name, '') from club_managers cm join profiles pr on pr.id = cm.user_id where cm.club_id = c.id and cm.ended_at is null limit 1))
                 order by coalesce(s.pts, 0) desc, coalesce(s.gf, 0) - coalesce(s.ga, 0) desc, coalesce(s.gf, 0) desc)
                 from clubs c left join s on s.club = c.id where c.league_id = lg),
      'scorers', (select jsonb_agg(x) from (select jsonb_build_object('player', p.name, 'club', c.name, 'goals', sum(ms.goals)) x
                    from match_scorers ms join matches m on m.id = ms.match_id and m.season_no = sn and m.league_id = lg and m.status = 'final'
                    join players p on p.id = ms.player_id join clubs c on c.id = ms.club_id group by p.name, c.name order by sum(ms.goals) desc limit 10) z))
    into out;
    return out;
  end if;

  if p_tool in ('me', 'club') then
    if p_tool = 'me' then cid := me;
    else select id into cid from clubs where league_id = lg and (name ilike '%' || q || '%' or abbr ilike q) order by (name ilike q) desc limit 1; end if;
    if cid is null then return jsonb_build_object('error', case when p_tool = 'me' then 'Δεν έχεις σύλλογο.' else 'Δεν βρέθηκε σύλλογος της λίγκας με αυτό το όνομα.' end); end if;
    with ro as (select r.*, p.name, p.pos, p.ovr, p.price, grp(p.pos) z from roster r join players p on p.id = r.player_id where r.club_id = cid),
    fm as (select * from efel_form_all() where club_id = cid),
    ap as (select a.player_id, count(*) filter (where a.kind = 'xi') xi, count(*) filter (where a.kind = 'bench') bench
             from appearances a join matches m on m.id = a.match_id where a.club_id = cid and m.season_no = sn and a.comp = 'league' group by 1),
    gl as (select ms.player_id, sum(ms.goals) g from match_scorers ms join matches m on m.id = ms.match_id and m.season_no = sn and m.status = 'final' where ms.club_id = cid group by 1),
    bd as (select player_id, string_agg(badge, ',') b from efel_player_badges() where club_id = cid group by 1)
    select jsonb_build_object(
      'club', c.name, 'is_mine', cid = me,
      'manager', (select coalesce(pr.display_name, '') from club_managers cm join profiles pr on pr.id = cm.user_id where cm.club_id = cid and cm.ended_at is null limit 1),
      'budget_m', round(c.budget / 1000.0, 1),
      'finance', case when cid = me then (select jsonb_build_object('free_m', round((f->>'free')::numeric / 1000, 1), 'in_offers_m', round((f->>'in_offers')::numeric / 1000, 1),
                     'in_sagas_m', round((f->>'in_sagas')::numeric / 1000, 1), 'reserve_m', round((f->>'reserve')::numeric / 1000, 1)) from efel_finance(cid) f) end,
      'lineup_formation', c.lineup->>'f',
      'squad_rule', nullif(efel_squad_short(cid), ''),
      'zones', (select jsonb_object_agg(z, n) from (select z, count(*) n from ro group by z) zz),
      'zone_min', cfg('min_zone'), 'zone_max', cfg('quota'), 'max_roster', cfg_int('max_roster'),
      'roster', (select jsonb_agg(jsonb_build_object('id', ro.player_id, 'name', ro.name, 'pos', ro.pos, 'ovr', ro.ovr, 'value_m', round(ro.price / 1000.0, 1),
                   'form_pct', coalesce(fm.pct, 0), 'xi', coalesce(ap.xi, 0), 'bench', coalesce(ap.bench, 0), 'goals', coalesce(gl.g, 0),
                   'via', ro.via, 'contract_until_season', ro.contract_until, 'badges', bd.b,
                   'locked_emergency', case when ro.via = 'emergency' then efel_emergency_locked(ro.player_id, cid) end)
                   order by case ro.z when 'GK' then 1 when 'DEF' then 2 when 'MID' then 3 else 4 end, ro.ovr desc)
                 from ro left join fm on fm.player_id = ro.player_id left join ap on ap.player_id = ro.player_id left join gl on gl.player_id = ro.player_id left join bd on bd.player_id = ro.player_id),
      'last_results', (select jsonb_agg(x order by md desc) from (select m.md, jsonb_build_object('md', m.md, 'home', h.name, 'away', a.name, 'score', m.hg || '-' || m.ag) x
                        from matches m join clubs h on h.id = m.home join clubs a on a.id = m.away
                        where m.league_id = lg and m.season_no = sn and m.status = 'final' and cid in (m.home, m.away) order by m.md desc limit 5) r),
      'next_matches', (select jsonb_agg(x order by md) from (select m.md, jsonb_build_object('md', m.md, 'opponent', case when m.home = cid then a.name else h.name end,
                         'home', m.home = cid, 'agreed_time', m.time_agreed) x
                        from matches m join clubs h on h.id = m.home join clubs a on a.id = m.away
                        where m.league_id = lg and m.season_no = sn and m.status <> 'final' and cid in (m.home, m.away) order by m.md limit 4) r),
      'my_offers', case when cid = me then (select jsonb_agg(jsonb_build_object('player', p.name, 'player_id', o.player_id, 'from', fc.name, 'to', tc.name, 'amount_m', round(o.gp / 1000.0, 1),
                     'swap', (select name from players where id = o.swap_player), 'status', o.status, 'my_turn', o.turn = cid, 'round', o.round, 'expires', o.expires_at, 'note', left(o.note, 160)))
                   from offers o join players p on p.id = o.player_id join clubs fc on fc.id = o.from_club join clubs tc on tc.id = o.to_club
                   where cid in (o.from_club, o.to_club) and o.status in ('open', 'agreed')) end,
      'my_deals_in_progress', case when cid = me then (select jsonb_agg(jsonb_build_object('player', p.name, 'my_amount_m', round(b.amount / 1000.0, 1), 'leading', b.amount = (select max(amount) from saga_bids x where x.saga_id = s.id and x.status = 'active'),
                     'claims_until', s.rival_until, 'closes', s.closes_at))
                   from transfer_sagas s join saga_bids b on b.saga_id = s.id and b.club_id = cid and b.status = 'active' join players p on p.id = s.player_id where s.status in ('open', 'deciding')) end,
      'on_sale_list', (select jsonb_agg(p.name) from sale_list s join players p on p.id = s.player_id where s.club_id = cid))
    into out from clubs c where c.id = cid;
    return out;
  end if;

  if p_tool = 'market' then
    lim := least(greatest(coalesce((p_args->>'limit')::int, 15), 1), 30);
    select jsonb_build_object('window_open', coalesce((cfg('window_open') #>> '{}')::boolean, false), 'mid_premium_pct', efel_mid_premium_pct(),
      'players', coalesce(jsonb_agg(x), '[]'::jsonb)) into out from (
      select jsonb_build_object('id', p.id, 'name', p.name, 'pos', p.pos, 'ovr', p.ovr, 'value_m', round(p.price / 1000.0, 1), 'price_now_m', round(efel_free_price(p.id) / 1000.0, 1)) x
        from players p
       where p.ovr >= coalesce((p_args->>'min_ovr')::int, coalesce(cfg_int('catalog_min_ovr'), 0)) and p.ovr <= coalesce((p_args->>'max_ovr')::int, 99)
         and coalesce(p.gp, 0) > 0 and coalesce(p.price, 0) > 0
         and (p_args->>'pos' is null or p.pos = upper(p_args->>'pos'))
         and (p_args->>'zone' is null or grp(p.pos) = upper(p_args->>'zone'))
         and (p_args->>'max_price_m' is null or p.price <= (p_args->>'max_price_m')::numeric * 1000 / (1 + efel_mid_premium_pct() / 100.0))
         and (q is null or p.name ilike '%' || q || '%')
         and not exists (select 1 from roster r where r.player_id = p.id)
         and not exists (select 1 from transfer_sagas s where s.player_id = p.id and s.status in ('open', 'deciding'))
       order by p.ovr desc, p.price limit lim) z;
    return out;
  end if;

  if p_tool = 'player' then
    if q is null then return jsonb_build_object('error', 'Δώσε όνομα παίκτη.'); end if;
    select coalesce(jsonb_agg(x), '[]'::jsonb) into out from (
      select jsonb_build_object('id', p.id, 'name', p.name, 'pos', p.pos, 'ovr', p.ovr, 'value_m', round(p.price / 1000.0, 1),
        'club', c.name, 'league', l.name, 'is_mine', r.club_id = me, 'via', case when r.club_id = me then r.via end,
        'form_pct', (select pct from efel_form_all() f where f.player_id = p.id and f.club_id = r.club_id),
        'goals_season', (select sum(ms.goals) from match_scorers ms join matches m on m.id = ms.match_id and m.season_no = sn where ms.player_id = p.id),
        'badges', (select string_agg(badge, ',') from efel_player_badges() b where b.player_id = p.id),
        'free_price_now_m', case when r.player_id is null then round(efel_free_price(p.id) / 1000.0, 1) end,
        'deal_in_progress', exists (select 1 from transfer_sagas s where s.player_id = p.id and s.status in ('open', 'deciding')),
        'on_sale_list', exists (select 1 from sale_list s where s.player_id = p.id)) x
        from players p left join roster r on r.player_id = p.id left join clubs c on c.id = r.club_id left join leagues l on l.id = c.league_id
       where p.name ilike '%' || q || '%' and coalesce(p.price, 0) > 0
       order by (p.name ilike q) desc, (r.club_id is not null and c.league_id = lg) desc, p.ovr desc limit 6) z;
    return jsonb_build_object('matches', out);
  end if;

  if p_tool = 'calendar' then
    return jsonb_build_object(
      'window', jsonb_build_object('open', coalesce((cfg('window_open') #>> '{}')::boolean, false), 'mid', efel_mid_plan(), 'mid_premium_pct', efel_mid_premium_pct()),
      'phase', cfg('phase') #>> '{}', 'season', sn,
      'next_matchday', (select min(md) from matches where league_id = lg and season_no = sn and status <> 'final'),
      'cup', (select jsonb_agg(jsonb_build_object('round', t.round, 'home', h.name, 'away', a.name, 'status', t.status, 'winner', w.name) order by t.round, t.slot)
                from cup_ties t left join clubs h on h.id = t.home left join clubs a on a.id = t.away left join clubs w on w.id = t.winner where t.season_no = sn));
  end if;

  return jsonb_build_object('error', 'Άγνωστο εργαλείο: ' || coalesce(p_tool, ''));
end $function$;
revoke all on function public.efel_ast_tool(text, jsonb, int) from public, anon;
grant execute on function public.efel_ast_tool(text, jsonb, int) to authenticated;
