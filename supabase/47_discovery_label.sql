-- efel-prod188 (Billy 7/12): ο παίκτης του scouting λέγεται «Ανακάλυψη» (παίκτης από το εξωτερικό), όχι «παίκτης ακαδημίας».
-- Αλλάζουν ΜΟΝΟ κείμενα μηνυμάτων. Κανόνες, ποσά, ονόματα στηλών και τιμές (roster.via = 'academy', news.academy,
-- academy_season_max, academy_price_pct) μένουν όπως στο 46_academy.sql. Ίδιες υπογραφές, χωρίς DROP, ίδια δικαιώματα.

-- Μπορεί η κάρτα να γίνει ανακάλυψη; '' = ναι, αλλιώς ο λόγος
create or replace function public.efel_academy_card_check(p_player bigint) returns text
 language plpgsql stable security definer set search_path to 'public' as $function$
declare pl players; mn int := coalesce(cfg_int('catalog_min_ovr'), 70);
begin
  select * into pl from players where id = p_player;
  if not found then return 'Η κάρτα δεν υπάρχει στον κατάλογο. Βάλε το σωστό ID.'; end if;
  if exists (select 1 from roster where player_id = p_player) then return format('Ο %s ανήκει ήδη σε σύλλογο.', pl.name); end if;
  if pl.discovered_by is not null then return format('Ο %s είναι ήδη ανακάλυψη άλλου συλλόγου.', pl.name); end if;
  if pl.ovr >= mn then return format('Ο %s έχει %s OVR: ανακάλυψη γίνονται μόνο κάρτες κάτω από %s. Τον βρίσκεις στην Αγορά.', pl.name, pl.ovr, mn); end if;
  if exists (select 1 from transfer_sagas where player_id = p_player and status in ('open','deciding')) then
    return format('Για τον %s τρέχει συμφωνία σε εξέλιξη.', pl.name);
  end if;
  return '';
end $function$;

-- Η υπογραφή: παίκτης, χρέωση, αίτημα, νέα και ειδοποίηση μαζί. Εσωτερική (χωρίς grant).
create or replace function public.efel_academy_sign(p_req integer, p_player bigint, p_by uuid, p_note text) returns integer
 language plpgsql security definer set search_path to 'public' as $function$
declare r scout_requests; pl players; c int; price int; e text; mx int := coalesce(cfg_int('academy_season_max'), 5);
        used int; fin jsonb; bids_sum bigint; n int; room bigint; b record; cname text;
begin
  perform 1 from bid_rounds where status = 'open' for update;  -- όχι μαζί με το κλείσιμο γύρου
  select * into r from scout_requests where id = p_req for update;
  if not found then raise exception 'Το αίτημα δεν υπάρχει.'; end if;
  c := r.club_id;
  perform efel_lock_clubs(array[c]);
  select * into pl from players where id = p_player for update;
  price := efel_academy_cost(pl.price);
  select name into cname from clubs where id = c;

  select count(*) into used from scout_requests
   where club_id = c and status = 'approved' and season_no = cfg_int('season_no') and id <> p_req;
  if used >= mx then raise exception 'Η % έχει ήδη % ανακαλύψεις αυτή τη σεζόν.', cname, used; end if;

  -- οι κρυφές προσφορές του ίδιου συλλόγου για τον παίκτη δεν χρειάζονται πια· των άλλων ακυρώνονται και ελευθερώνονται
  for b in delete from bids x using bid_rounds rd where rd.id = x.round_id and rd.status = 'open' and x.player_id = p_player
           returning x.club_id loop
    if b.club_id <> c then
      perform efel_notify_clubs(array[b.club_id], 'offer', 'Η προσφορά σου ακυρώθηκε',
        format('Ο %s έγινε ανακάλυψη άλλου συλλόγου. Η κρυφή προσφορά σου γι'' αυτόν ελευθερώθηκε.', pl.name), '#market');
    end if;
  end loop;

  e := efel_check_add(c, p_player, price); if e <> '' then raise exception '%', e; end if;
  -- ελεύθερα χρήματα: budget μείον κρυφές προσφορές, προτάσεις, συμφωνίες και απόθεμα ρόστερ
  fin := efel_finance(c);
  select coalesce(sum(x.amount), 0) into bids_sum from bids x join bid_rounds rd on rd.id = x.round_id where x.club_id = c and rd.status = 'open';
  select count(*) into n from roster where club_id = c;
  room := (fin->>'budget')::bigint - bids_sum - (fin->>'in_offers')::bigint - (fin->>'in_sagas')::bigint
          - greatest(0, efel_reserve_to() - n - 1) * cfg_int('min_price');
  if room < price then
    raise exception 'Τα ελεύθερα χρήματα της % δεν φτάνουν τώρα (μετράνε και οι δεσμεύσεις της).', cname;
  end if;

  perform efel_acquire(c, p_player, price, 'academy');
  update clubs set budget = budget - price where id = c;
  update players set discovered_by = c, discovered_at = coalesce(discovered_at, now()) where id = p_player;
  update scout_requests set status = 'approved', player_id = p_player, cost = price, season_no = cfg_int('season_no'),
         decision_note = coalesce(nullif(btrim(p_note), ''), decision_note),
         decided_by = coalesce(decided_by, p_by), decided_at = coalesce(decided_at, now())
   where id = p_req;
  perform efel_news('buy', jsonb_build_object('club', c, 'player', p_player, 'price', price, 'academy', true));
  perform efel_notify(r.user_id, 'league', 'Νέα ανακάλυψη',
    format('Ο %s ήρθε από το εξωτερικό και μπήκε στο ρόστερ σου ως ανακάλυψη. Ενεργοποίησέ τον μέσα σε %s ώρες.', pl.name, cfg_int('activation_hours')), '#club', 'academy:' || p_req);
  perform efel_log('academy_sign', jsonb_build_object('id', p_req, 'club', c, 'player', p_player, 'price', price));
  return price;
end $function$;

-- Αίτημα manager
create or replace function public.efel_scout_request(p_link text, p_proof text, p_note text)
 returns integer
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare c int := efel_require_club(); rid int; l text := nullif(btrim(p_link), ''); pf text := nullif(btrim(p_proof), '');
        lim int; pend int; mx int := coalesce(cfg_int('academy_season_max'), 5); pid bigint; e text;
begin
  perform efel_lock_clubs(array[c]);
  if l is null and pf is null then raise exception 'Βάλε link ή screenshot της κάρτας.'; end if;
  if l is not null and (l !~ '^https://' or length(l) > 500) then raise exception 'Το link πρέπει να ξεκινά με https://'; end if;
  if pf is not null and pf !~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/proofs/' then raise exception 'Μη έγκυρη εικόνα.'; end if;
  if length(coalesce(p_note, '')) > 500 then raise exception 'Η σημείωση είναι πολύ μεγάλη.'; end if;
  lim := 3 + (efel_user_level(auth.uid()) >= 5)::int;
  select count(*) into pend from scout_requests where club_id = c and status = 'pending';
  if pend >= lim then
    raise exception 'Έχεις ήδη % ανοιχτά αιτήματα scouting. Περίμενε απάντηση ή απόσυρε ένα.', lim;
  end if;
  if efel_academy_used(c) + pend >= mx then
    raise exception 'Έφτασες το όριο των % ανακαλύψεων για τη σεζόν (μετράνε και τα ανοιχτά αιτήματα).', mx;
  end if;
  if l is not null then
    pid := efel_scout_link_player(l);
    if pid is not null then
      e := efel_academy_card_check(pid); if e <> '' then raise exception '%', e; end if;
      if exists (select 1 from scout_requests where club_id = c and status = 'pending' and player_id = pid) then
        raise exception 'Έχεις ήδη ανοιχτό αίτημα για αυτόν τον παίκτη.';
      end if;
    end if;
  end if;
  insert into scout_requests(club_id, user_id, link, proof_url, note, player_id, season_no)
    values (c, auth.uid(), l, pf, nullif(btrim(p_note), ''), pid, cfg_int('season_no')) returning id into rid;
  perform efel_log('scout_request', jsonb_build_object('id', rid, 'club', c));
  return rid;
end $function$;

-- Οι ειδοποιήσεις που έχουν ήδη σταλεί με το παλιό κείμενο (7/12: 4 στη ζωντανή) γράφονται με το νέο.
update public.notifications
   set title = 'Νέα ανακάλυψη',
       body = regexp_replace(body, '^Ο (.*) μπήκε στο ρόστερ σου\. ', 'Ο \1 ήρθε από το εξωτερικό και μπήκε στο ρόστερ σου ως ανακάλυψη. ')
 where title = 'Νέος παίκτης ακαδημίας';
