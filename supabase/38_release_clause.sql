-- efel-prod147 (Billy 2/12, εγκρίθηκε το έγγραφο «Προτάσεις σχεδιασμού»): ρήτρα αποδέσμευσης.
-- Ρήτρα = 3× αξία EFEL (2× όταν το συμβόλαιο λήγει στο τέλος της σεζόν). Μόνο για παίκτη συλλόγου manager, από manager.
-- Από τη σεζόν clause_from_season (2). Ένα σπάσιμο ρήτρας ανά σύλλογο ανά παράθυρο. Προστασία: όχι για παίκτη που ήρθε
-- στο τρέχον ή στο προηγούμενο παράθυρο, όχι για club legend. Με ανοιχτή μεταγραφική ο παίκτης έρχεται αμέσως· αλλιώς
-- προσυμφωνία (τα χρήματα δεσμεύονται τώρα και περνούν στον πωλητή στο άνοιγμα). Χωρίς παζάρια και χωρίς 48ωρο.

insert into config(key, value) values ('clause_mult', '3'::jsonb), ('clause_mult_last', '2'::jsonb), ('clause_from_season', '2'::jsonb)
on conflict (key) do nothing;

create or replace function public.efel_clause_of(p_player bigint) returns bigint language sql stable security definer set search_path to 'public' as $$
  select p.price::bigint * case when r.contract_until is not null and r.contract_until <= cfg_int('season_no')
                                then coalesce(cfg_int('clause_mult_last'), 2) else coalesce(cfg_int('clause_mult'), 3) end
  from players p join roster r on r.player_id = p.id where p.id = p_player $$;

-- αρχές των παραθύρων της σεζόν που έχουν ήδη ανοίξει (νεότερη πρώτη)
create or replace function public.efel_window_starts() returns date[] language sql stable security definer set search_path to 'public' as $$
  select coalesce(array_agg(d order by d desc), array[]::date[]) from (
    select (w->>'from')::date d from jsonb_array_elements(efel_window_dates()) w where (w->>'from')::date <= current_date) x $$;

create or replace function public.efel_pay_clause(p_player bigint) returns text language plpgsql security definer set search_path to 'public' as $function$
declare c int := efel_require_club(); r roster; amt bigint; ws date[]; cur date; prev date; o offers; e text; fr bigint;
begin
  if (cfg('phase') #>> '{}') not in ('season','offseason') then raise exception 'Οι ρήτρες ισχύουν μέσα στη σεζόν.'; end if;
  if cfg_int('season_no') < coalesce(cfg_int('clause_from_season'), 2) then
    raise exception 'Οι ρήτρες αποδέσμευσης ανοίγουν από τη σεζόν %.', coalesce(cfg_int('clause_from_season'), 2);
  end if;
  perform 1 from players where id = p_player for update;
  select * into r from roster where player_id = p_player;
  if not found then raise exception 'Ο παίκτης είναι ελεύθερος.'; end if;
  if r.club_id = c then raise exception 'Ο παίκτης είναι ήδη δικός σου.'; end if;
  if not efel_human_club(r.club_id) then raise exception 'Ρήτρα υπάρχει μόνο για παίκτες συλλόγων με manager.'; end if;
  perform efel_lock_clubs(array[c, r.club_id]);
  if exists (select 1 from club_legends where player_id = p_player and club_id = r.club_id) then raise exception 'Οι club legends δεν έχουν ρήτρα.'; end if;
  if exists (select 1 from offers where player_id = p_player and status in ('agreed','saga')) or
     exists (select 1 from transfer_sagas where player_id = p_player and status in ('open','deciding')) then
    raise exception 'Ο παίκτης έχει ήδη συμφωνία με άλλο σύλλογο.';
  end if;
  ws := efel_window_starts(); cur := ws[1]; prev := coalesce(ws[2], ws[1]);
  if prev is not null and r.acquired_at::date >= prev then
    raise exception 'Ο παίκτης ήρθε στον σύλλογο στο τρέχον ή στο προηγούμενο παράθυρο: δεν έχει ακόμα ρήτρα.';
  end if;
  if exists (select 1 from offers where from_club = c and note = 'clause' and status in ('agreed','accepted')
             and created_at::date >= coalesce(cur, current_date - 30)) then
    raise exception 'Έσπασες ήδη μία ρήτρα σε αυτό το παράθυρο.';
  end if;
  amt := efel_clause_of(p_player);
  fr := (efel_finance(c)->>'free')::bigint + greatest(0, (efel_reserve_to() - (select count(*) from roster where club_id = c)) * cfg_int('min_price'))
        - greatest(0, (efel_reserve_to() - (select count(*) from roster where club_id = c) - 1) * cfg_int('min_price'));
  if fr < amt then raise exception 'Η ρήτρα είναι % GP και τα ελεύθερα χρήματά σου δεν φτάνουν.', efel_fmt(amt); end if;
  e := efel_check_add(c, p_player, amt); if e <> '' then raise exception '%', e; end if;
  insert into offers(from_club, to_club, player_id, gp, status, note, expires_at, turn, history, decided_at)
  values (c, r.club_id, p_player, amt, 'agreed', 'clause', now() + interval '1 day', r.club_id,
          jsonb_build_array(jsonb_build_object('by', c, 'gp', amt, 'ts', now(), 'clause', true)), now())
  returning * into o;
  e := efel_offer_min_check(o); if e <> '' then raise exception '%', e; end if;
  if (cfg('window_open') #>> '{}')::boolean then perform efel_execute_offer(o); end if;
  perform efel_news('clause', jsonb_build_object('player', p_player, 'from', r.club_id, 'to', c, 'gp', amt,
    'now', (cfg('window_open') #>> '{}')::boolean), (select league_id from clubs where id = c));
  perform efel_notify_clubs(array[r.club_id], 'offer', 'Έσπασαν τη ρήτρα',
    format('Η %s πλήρωσε τη ρήτρα του %s (%s GP). %s', (select name from clubs where id = c), (select name from players where id = p_player), efel_fmt(amt),
      case when (cfg('window_open') #>> '{}')::boolean then 'Η μεταγραφή ολοκληρώθηκε.' else 'Φεύγει στο άνοιγμα της μεταγραφικής.' end), '#transfers');
  perform efel_log('clause', jsonb_build_object('player', p_player, 'gp', amt));
  return case when (cfg('window_open') #>> '{}')::boolean then 'done' else 'agreed' end;
end $function$;

-- η ρήτρα δεν μπλοκάρεται από τον έλεγχο «συμφωνία σε εξέλιξη» (ο έλεγχος γίνεται μέσα στη συνάρτηση)
create or replace function public.efel_trg_offer_saga_block() returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if new.status = 'open' and (new.history->0->>'saga') is null and (new.history->0->>'clause') is null
     and exists (select 1 from transfer_sagas where player_id = new.player_id and status in ('open','deciding')) then
    raise exception 'Για τον παίκτη τρέχει συμφωνία σε εξέλιξη: μπες με διεκδίκηση.';
  end if;
  return new;
end $function$;

revoke execute on function public.efel_pay_clause(bigint) from public, anon;
grant execute on function public.efel_pay_clause(bigint) to authenticated;
revoke execute on function public.efel_window_starts() from public, anon;
grant execute on function public.efel_clause_of(bigint) to authenticated;
