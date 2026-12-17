-- EFEL · 110 · Κανόνες μετά τη συζήτηση της 17/12 (Billy, 10:55: «ό,τι δεν αδικεί άλλους περνάει»)
--
-- Ισχύουν αμέσως:
--   1. Ποινή ακύρωσης προσυμφωνίας: 15% του ποσού της συμφωνίας, με ελάχιστο τα 5 εκ. (config preagree_cancel_pct / preagree_cancel_fee).
--   2. Διεκδικήσεις ελεύθερων: έως 2 νέες διεκδικήσεις ανά σύλλογο σε κάθε μεταγραφική (config saga_claims_window_max). Το +35% μένει.
--   3. Νίκη-έκπληξη: αποτέλεσμα απέναντι σε σύλλογο με 6+ βαθμούς παραπάνω πριν από το ματς δίνει +50% στο πριμ
--      (config upset_bonus). Όχι στις 3 πρώτες αγωνιστικές της σεζόν.
--   4. Ανάκαμψη: 3 εκ. για κάθε βαθμό στον Β΄ γύρο πάνω από όσους έκανε ο σύλλογος στον Α΄ (config recovery_per_point).
--      Πληρώνεται μαζί με το πριμ του αγώνα, μόλις ο σύλλογος περάσει το δικό του όριο.
--
-- Ισχύουν μόλις κλείσει η μεταγραφική μεσοπεριόδου της 1ης σεζόν (efel_rules_v2), για να μην αλλάξουν οι όροι στη μέση:
--   5. Λίστα πώλησης: πρώτη πρόταση 75% της αξίας, ταβάνι 90% (110% όταν ενδιαφέρονται δύο αυτόματοι)· η φόρμα και οι
--      διακρίσεις μετράνε όπως πριν μέσα στην αξία. Έως 4 πωλήσεις από τη λίστα ανά μεταγραφική (config list_terms_v2).
--   6. Έκτακτος παίκτης: έως 65 OVR, στην αξία του (config emergency_cover_max_ovr).

insert into config(key, value) values
  ('preagree_cancel_pct', '15'::jsonb),
  ('saga_claims_window_max', '2'::jsonb),
  ('upset_bonus', '{"gap":6,"pct":50,"from_md":4}'::jsonb),
  ('recovery_per_point', '3000'::jsonb),
  ('list_terms_v2', '{"first":75,"second":80,"cap":90,"cap_rival":110,"max_sales":4}'::jsonb),
  ('emergency_cover_max_ovr', '65'::jsonb)
on conflict (key) do nothing;

-- Οι όροι «από την επόμενη μεταγραφική»: από τη στιγμή που κλείνει η μεσοπερίοδος της 1ης σεζόν, και σε κάθε επόμενη σεζόν
create or replace function public.efel_rules_v2() returns boolean
language sql stable security definer set search_path to 'public' as $function$
  select coalesce(cfg_int('season_no'), 1) > 1 or coalesce(efel_mid_plan()->>'state', '') = 'closed' $function$;
grant execute on function public.efel_rules_v2() to anon, authenticated;

-- Πότε άνοιξε (true) ή έκλεισε (false) τελευταία φορά η αγορά
create or replace function public.efel_window_mark(p_open boolean) returns timestamptz
language sql stable security definer set search_path to 'public' as $function$
  select max(ts) from audit where action = 'window_sync' and (payload->>'open')::boolean = p_open $function$;
revoke all on function public.efel_window_mark(boolean) from public, anon, authenticated;

-- 1. Ποινή ακύρωσης προσυμφωνίας
create or replace function public.efel_preagree_fee(p_gp int) returns int
language sql stable security definer set search_path to 'public' as $function$
  select greatest(coalesce(cfg_int('preagree_cancel_fee'), 5000),
                  (round(coalesce(p_gp, 0) * coalesce(cfg_int('preagree_cancel_pct'), 15) / 100.0 / 100) * 100)::int) $function$;
grant execute on function public.efel_preagree_fee(int) to anon, authenticated;

create or replace function public.efel_offer_cancel_agreed(p_offer bigint) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare c int := efel_require_club(); o offers; fee int;
        hrs int := coalesce(cfg_int('preagree_cancel_hours'), 24); grace timestamptz := (cfg('preagree_grace_before') #>> '{}')::timestamptz;
        other int; pn text; cn text;
begin
  select * into o from offers where id = p_offer for update;
  if not found or o.status <> 'agreed' then raise exception 'Δεν υπάρχει προσυμφωνία να ακυρωθεί.'; end if;
  if c not in (o.from_club, o.to_club) then raise exception 'Η προσυμφωνία δεν σε αφορά.'; end if;
  if coalesce((cfg('window_open') #>> '{}')::boolean, false) then raise exception 'Η αγορά είναι ανοιχτή: η προσυμφωνία ολοκληρώνεται, δεν ακυρώνεται.'; end if;
  if not (o.decided_at > now() - make_interval(hours => hrs) or (grace is not null and o.decided_at < grace)) then
    raise exception 'Η προσυμφωνία ακυρώνεται μόνο μέσα σε % ώρες από τη στιγμή που έκλεισε.', hrs; end if;
  fee := efel_preagree_fee(o.gp);
  if (select budget from clubs where id = c) < fee then
    raise exception 'Για την ακύρωση χρειάζεσαι % στο ταμείο (ποινή ακύρωσης).', replace(to_char(fee * 1000, 'FM999G999G999'), ',', '.') || ' €'; end if;
  update offers set status = 'cancelled', decided_at = now(), note = 'Η προσυμφωνία ακυρώθηκε με ποινή.' where id = p_offer;
  update clubs set budget = budget - fee where id = c;
  other := case when c = o.from_club then o.to_club else o.from_club end;
  select name into pn from players where id = o.player_id;
  select name into cn from clubs where id = c;
  if efel_human_club(other) then
    perform efel_notify_clubs(array[other], 'offer', 'Ακυρώθηκε προσυμφωνία',
      format('Η %s ακύρωσε την προσυμφωνία για τον %s και πλήρωσε ποινή.', cn, pn), '#market', 'preagree_cancel:' || p_offer);
  end if;
  perform efel_news('note', jsonb_build_object('text', format('Η %s ακύρωσε την προσυμφωνία για τον %s, με ποινή %s.', cn, pn, efel_money_short(fee))));
  perform efel_log('offer_cancel_agreed', jsonb_build_object('offer', p_offer, 'club', c, 'fee', fee));
end $function$;
revoke all on function public.efel_offer_cancel_agreed(bigint) from public, anon;
grant execute on function public.efel_offer_cancel_agreed(bigint) to authenticated;

-- 2. Έως 2 νέες διεκδικήσεις ελεύθερων ανά σύλλογο σε κάθε μεταγραφική
do $do$ declare src text;
  a text := $a$      raise exception 'Έχεις ήδη % ενεργές διεκδικήσεις.', coalesce(cfg_int('saga_max_rival'), 3);
    end if;$a$;
  b text := $b$      raise exception 'Έχεις ήδη % ενεργές διεκδικήσεις.', coalesce(cfg_int('saga_max_rival'), 3);
    end if;
    -- 110: όριο νέων διεκδικήσεων για ελεύθερους ανά μεταγραφική
    if s.seller_club is null and (select count(*) from saga_bids x join transfer_sagas y on y.id = x.saga_id
        where x.club_id = c and x.kind = 'rival' and y.seller_club is null
          and x.created_at >= coalesce(efel_window_mark(true), now() - interval '7 days')) >= coalesce(cfg_int('saga_claims_window_max'), 2) then
      raise exception 'Έχεις κάνει ήδη % διεκδικήσεις σε αυτή τη μεταγραφική. Είναι το όριο για κάθε σύλλογο.', coalesce(cfg_int('saga_claims_window_max'), 2);
    end if;$b$;
begin
  select pg_get_functiondef('public.efel_saga_bid'::regproc) into src;
  if position('saga_claims_window_max' in src) > 0 then return; end if;
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor saga_bid'; end if;
  execute replace(src, a, b);
end $do$;

-- 3 + 4. Νίκη-έκπληξη και Ανάκαμψη, μέσα στο πριμ του αγώνα
create or replace function public.efel_pts(p_club int, p_league int, p_season int, p_md_from int, p_md_to int, p_skip int) returns int
language sql stable security definer set search_path to 'public' as $function$
  select coalesce(sum(case when s.f > s.g then 3 when s.f = s.g then 1 else 0 end), 0)::int
    from matches q cross join lateral (values (q.home, q.hg, q.ag), (q.away, q.ag, q.hg)) s(club, f, g)
   where q.league_id = p_league and q.season_no = p_season and q.status = 'final' and q.id <> p_skip
     and q.md between p_md_from and p_md_to and s.club = p_club $function$;
revoke all on function public.efel_pts(int, int, int, int, int, int) from public, anon, authenticated;

create or replace function public.efel_finalize(p_match integer, p_hg integer, p_ag integer, p_sim boolean default false) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare m matches; pay jsonb; wb int := cfg_int('win_bonus'); db int := cfg_int('draw_bonus'); hgate int := coalesce(cfg_int('home_gate'),0); k text; v int;
        ub jsonb; gap int; upct int; ufrom int; rpp int; mid int; x record; gain int; mine int; theirs int; h1 int; s2 int; ua int; ra int;
        upset jsonb := '{}'; recov jsonb := '{}'; cn text; onm text;
begin
  select * into m from matches where id = p_match for update;
  if m.status = 'final' then return; end if;
  pay := case when p_hg > p_ag then jsonb_build_object(m.home::text, wb + hgate)
              when p_hg < p_ag then jsonb_build_object(m.away::text, wb, m.home::text, hgate)
              else jsonb_build_object(m.home::text, db + hgate, m.away::text, db) end;
  -- 110: νίκη-έκπληξη και ανάκαμψη, μόνο στη λίγκα των managers και όχι σε αγώνα που κρίθηκε χωρίς να παιχτεί
  begin
    if not coalesce(p_sim, false) and exists (select 1 from leagues l where l.id = m.league_id and l.kind = 'human') then
      ub := coalesce(cfg('upset_bonus'), '{}'::jsonb);
      gap := coalesce((ub->>'gap')::int, 6); upct := coalesce((ub->>'pct')::int, 50); ufrom := coalesce((ub->>'from_md')::int, 4);
      rpp := coalesce(cfg_int('recovery_per_point'), 0); mid := coalesce(cfg_int('window_mid_after_md'), 0);
      for x in select * from (values (m.home, m.away, p_hg, p_ag), (m.away, m.home, p_ag, p_hg)) t(club, opp, f, g) loop
        gain := case when x.f > x.g then 3 when x.f = x.g then 1 else 0 end;
        ua := 0; ra := 0;
        if gain > 0 and upct > 0 and m.md >= ufrom then
          mine := efel_pts(x.club, m.league_id, m.season_no, 1, 999, m.id);
          theirs := efel_pts(x.opp, m.league_id, m.season_no, 1, 999, m.id);
          if theirs - mine >= gap then ua := round((case when gain = 3 then wb else db end) * upct / 100.0)::int; end if;
        end if;
        if gain > 0 and rpp > 0 and mid > 0 and m.md > mid then
          h1 := efel_pts(x.club, m.league_id, m.season_no, 1, mid, m.id);
          s2 := efel_pts(x.club, m.league_id, m.season_no, mid + 1, 999, m.id);
          ra := (greatest(0, s2 + gain - h1) - greatest(0, s2 - h1)) * rpp;
        end if;
        if ua + ra > 0 then
          pay := jsonb_set(pay, array[x.club::text], to_jsonb(coalesce((pay->>(x.club::text))::int, 0) + ua + ra));
          if ua > 0 then upset := upset || jsonb_build_object(x.club::text, ua); end if;
          if ra > 0 then recov := recov || jsonb_build_object(x.club::text, ra); end if;
        end if;
      end loop;
    end if;
  exception when others then
    raise warning 'finalize bonus: %', sqlerrm; upset := '{}'; recov := '{}';
    pay := case when p_hg > p_ag then jsonb_build_object(m.home::text, wb + hgate)
                when p_hg < p_ag then jsonb_build_object(m.away::text, wb, m.home::text, hgate)
                else jsonb_build_object(m.home::text, db + hgate, m.away::text, db) end;
  end;
  pay := (select coalesce(jsonb_object_agg(key, value), '{}') from jsonb_each(pay) where value::int > 0);
  update matches set hg = p_hg, ag = p_ag, status = 'final', paid = pay, simulated = p_sim, updated_at = now() where id = p_match;
  for k, v in select key, value::int from jsonb_each_text(pay) loop
    update clubs set budget = budget + v, earned = earned + v where id = k::int;
  end loop;
  perform efel_news('result', jsonb_strip_nulls(jsonb_build_object('match', p_match, 'home', m.home, 'away', m.away, 'hg', p_hg, 'ag', p_ag, 'md', m.md, 'pay', pay,
    'upset', nullif(upset, '{}'::jsonb), 'recovery', nullif(recov, '{}'::jsonb))), m.league_id);
  -- ειδοποίηση και νέο για τα έξτρα ποσά (δεν σταματούν ποτέ το αποτέλεσμα)
  begin
    for k, v in select key, value::int from jsonb_each_text(upset) loop
      select name into cn from clubs where id = k::int;
      select name into onm from clubs where id = case when k::int = m.home then m.away else m.home end;
      perform efel_notify_clubs(array[k::int], 'league', 'Νίκη-έκπληξη', format('Πήρες αποτέλεσμα από την %s, που ήταν %s+ βαθμούς μπροστά: +%s στο πριμ.', onm, coalesce(gap, 6), efel_money_short(v)), '#home', 'upset:' || p_match);
      perform efel_news('note', jsonb_build_object('text', format('Νίκη-έκπληξη: η %s πήρε αποτέλεσμα από την %s και κέρδισε +%s στο πριμ.', cn, onm, efel_money_short(v))), m.league_id);
    end loop;
    for k, v in select key, value::int from jsonb_each_text(recov) loop
      perform efel_notify_clubs(array[k::int], 'league', 'Ανάκαμψη', format('Πέρασες τους βαθμούς του Α΄ γύρου: +%s.', efel_money_short(v)), '#home', 'recovery:' || p_match);
    end loop;
  exception when others then raise warning 'finalize bonus notify: %', sqlerrm;
  end;
end $function$;

-- 5. Λίστα πώλησης: νέοι όροι από efel_rules_v2()
do $do$ declare src text;
  a1 text := $a$declare bp int; r record;$a$;
  b1 text := $b$declare v2 boolean := efel_rules_v2(); lt jsonb := coalesce(cfg('list_terms_v2'), '{}'::jsonb); bp int; r record;$b$;
  a2 text := $a$    g := (ceil(v * ((case when k2 = 0 then 0.85 else 0.90 end) + random() * 0.03) / 1000) * 1000)::int;$a$;
  b2 text := $b$    g := (ceil(v * ((case when v2 then (case when k2 = 0 then coalesce((lt->>'first')::numeric, 75) else coalesce((lt->>'second')::numeric, 80) end) / 100.0
                               else (case when k2 = 0 then 0.85 else 0.90 end) end) + random() * 0.03) / 1000) * 1000)::int;$b$;
  a3 text := $a$    capv := (floor(v * (case when rival then 1.30 when a.needy then 1.10 else 0.97 end) / 1000) * 1000)::int;$a$;
  b3 text := $b$    capv := (floor(v * (case when v2 then (case when rival then coalesce((lt->>'cap_rival')::numeric, 110) else coalesce((lt->>'cap')::numeric, 90) end) / 100.0
                              else (case when rival then 1.30 when a.needy then 1.10 else 0.97 end) end) / 1000) * 1000)::int;
    if v2 then capv := greatest(capv, 1000); g := least(g, capv); end if;$b$;
begin
  select pg_get_functiondef('public.efel_list_make'::regproc) into src;
  if position('list_terms_v2' in src) > 0 then return; end if;
  if (length(src) - length(replace(src, a1, ''))) / length(a1) <> 1 then raise exception 'anchor list_make 1'; end if;
  if (length(src) - length(replace(src, a2, ''))) / length(a2) <> 1 then raise exception 'anchor list_make 2'; end if;
  if (length(src) - length(replace(src, a3, ''))) / length(a3) <> 1 then raise exception 'anchor list_make 3'; end if;
  execute replace(replace(replace(src, a1, b1), a2, b2), a3, b3);
end $do$;

-- Πόσες πωλήσεις από τη λίστα έχει κάνει ο σύλλογος από το τελευταίο κλείσιμο της αγοράς
create or replace function public.efel_list_sales(p_club int) returns int
language sql stable security definer set search_path to 'public' as $function$
  select count(*)::int from offers x
   where x.to_club = p_club and x.history->0->>'list' = 'true' and x.status in ('accepted', 'agreed', 'done')
     and x.decided_at >= coalesce(efel_window_mark(false), '-infinity'::timestamptz) $function$;
grant execute on function public.efel_list_sales(int) to authenticated;

do $do$ declare src text;
  a text := $a$  perform efel_close_deal(o);$a$;
  b text := $b$  -- 110: όριο πωλήσεων από τη λίστα ανά μεταγραφική (από efel_rules_v2)
  if c = o.to_club and o.history->0->>'list' = 'true' and efel_rules_v2()
     and efel_list_sales(c) >= coalesce((cfg('list_terms_v2')->>'max_sales')::int, 4) then
    raise exception 'Έφτασες τις % πωλήσεις από τη λίστα σε αυτή τη μεταγραφική. Είναι το όριο για κάθε σύλλογο.', coalesce((cfg('list_terms_v2')->>'max_sales')::int, 4);
  end if;
  perform efel_close_deal(o);$b$;
begin
  select pg_get_functiondef('public.efel_respond_offer'::regproc) into src;
  if position('efel_list_sales' in src) > 0 then return; end if;
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor respond_offer'; end if;
  execute replace(src, a, b);
end $do$;

-- 6. Έκτακτος παίκτης: από efel_rules_v2() έως 65 OVR, στην αξία του
create or replace function public.efel_emergency_cover(p_zone text, p_n int default 1) returns text
language plpgsql security definer set search_path to 'public' as $function$
declare c int := efel_require_club(); fee int := coalesce(cfg_int('emergency_cover_fee'), 5000); n int := least(greatest(coalesce(p_n, 1), 1), 3);
        v2 boolean := efel_rules_v2(); mxo int := coalesce(cfg_int('emergency_cover_max_ovr'), 65);
        mz int; have int; pid bigint; names text[] := '{}'; i int; zn text;
begin
  perform efel_lock_clubs(array[c]);
  if coalesce((select is_auto from clubs where id = c), true) then raise exception 'Μόνο για συλλόγους με manager.'; end if;
  if (cfg('phase') #>> '{}') <> 'season' then raise exception 'Ο έκτακτος παίκτης υπάρχει μόνο μέσα στη σεζόν.'; end if;
  if p_zone not in ('GK', 'DEF', 'MID', 'FWD') then raise exception 'Άγνωστη θέση.'; end if;
  zn := case p_zone when 'GK' then 'τερματοφύλακα' when 'DEF' then 'αμυντικό' when 'MID' then 'μέσο' else 'επιθετικό' end;
  mz := coalesce((cfg('min_zone') ->> p_zone)::int, 0);
  have := efel_zone_after_agreed(c, p_zone);
  if have > mz then
    raise exception 'Έχεις αρκετούς στη θέση (% με ελάχιστο %): ο έκτακτος παίκτης είναι μόνο για όταν το όριο σε σταματά.', have, mz; end if;
  if not v2 and (select budget from clubs where id = c) < fee * n then
    raise exception 'Ο έκτακτος παίκτης κοστίζει % και το ταμείο δεν φτάνει.', efel_money_short(fee * n); end if;
  for i in 1..n loop
    if (select count(*) from roster where club_id = c) >= cfg_int('max_roster') then raise exception 'Το ρόστερ είναι γεμάτο (% παίκτες).', cfg_int('max_roster'); end if;
    if (select count(*) from roster r join players p on p.id = r.player_id where r.club_id = c and grp(p.pos) = p_zone) >= coalesce((cfg('quota') ->> p_zone)::int, 99) then
      raise exception 'Έφτασες το όριο θέσης (%).', cfg('quota') ->> p_zone; end if;
    pid := null;
    if v2 then
      -- 110: ο καλύτερος διαθέσιμος ως το ανώτατο rating, στην αξία του
      select p.id, p.price into pid, fee from players p
       where grp(p.pos) = p_zone and p.ovr <= mxo and coalesce(p.gp, 0) > 0 and coalesce(p.price, 0) > 0
         and not exists (select 1 from roster r where r.player_id = p.id)
         and not exists (select 1 from transfer_sagas s where s.player_id = p.id and s.status in ('open', 'deciding'))
       order by p.ovr desc, p.price, p.id limit 1;
    else
      select x.player_id into pid from efel_emergency_list() x where x.zone = p_zone limit 1;
    end if;
    if pid is null then raise exception 'Δεν υπάρχει διαθέσιμος έκτακτος %. Γράψε στη διοργάνωση.', zn; end if;
    if (select budget from clubs where id = c) < fee then
      raise exception 'Ο έκτακτος παίκτης κοστίζει % και το ταμείο δεν φτάνει.', efel_money_short(fee); end if;
    perform efel_acquire(c, pid, fee, 'emergency');
    update clubs set budget = budget - fee where id = c;
    perform efel_news('buy', jsonb_build_object('club', c, 'player', pid, 'price', fee, 'emergency', true, 'loan', false, 'auto', false));
    perform efel_log('emergency_cover', jsonb_build_object('club', c, 'player', pid, 'zone', p_zone, 'fee', fee));
    names := names || (select name from players where id = pid);
  end loop;
  return array_to_string(names, ', ');
end $function$;
revoke all on function public.efel_emergency_cover(text, int) from public, anon;
grant execute on function public.efel_emergency_cover(text, int) to authenticated;
