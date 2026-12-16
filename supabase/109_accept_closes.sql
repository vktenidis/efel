-- EFEL · 109 · Η αποδοχή κλείνει τη συμφωνία · ανώνυμες διεκδικήσεις (απόφαση Billy με τους managers, 17/12 01:27)
--
-- 1. Πρόταση μεταξύ managers (με χρήματα ή ανταλλαγή): όταν ο πωλητής την αποδεχτεί, η συμφωνία κλείνει.
--    Με ανοιχτή μεταγραφική ο παίκτης αλλάζει σύλλογο αμέσως· με κλειστή γίνεται προσυμφωνία όπως πριν.
--    Δεν ανοίγει πια «συμφωνία σε εξέλιξη» 48 ωρών με διεκδικήσεις.
--    Όσο η πρόταση είναι ανοιχτή, κάθε άλλος manager μπορεί να κάνει τη δική του πρόταση στον πωλητή, που διαλέγει.
--    Με την αποδοχή, οι άλλες ανοιχτές προτάσεις για τον ίδιο παίκτη κλείνουν.
-- 2. Ελεύθεροι παίκτες: μένει η συμφωνία σε εξέλιξη (Ρουφιάνο) με διεκδικήσεις, αλλά δεν φαίνεται ποιος σύλλογος
--    αγοράζει ή διεκδικεί μέχρι να κλείσει (Here we go). Πρόταση Πέτρου / Kyriazidis.

-- 1. Αποδοχή = κλείσιμο
do $do$
declare d text;
  a text := $a$  if efel_saga_on() and efel_human_club(o.to_club) and efel_human_club(o.from_club) and not efel_pre_last() then$a$;
  b text := $b$  if false and efel_saga_on() and efel_human_club(o.to_club) and efel_human_club(o.from_club) and not efel_pre_last() then  -- 109: η αποδοχή κλείνει τη συμφωνία$b$;
  c text := $c$  perform efel_close_deal(o);
  perform efel_log('offer_accepted'$c$;
  e text := $e$  perform efel_close_deal(o);
  update offers set status = 'invalid', decided_at = now(), note = 'Ο πωλητής δέχτηκε άλλη πρόταση για τον παίκτη.'
   where player_id = o.player_id and status = 'open' and id <> o.id;
  perform efel_log('offer_accepted'$e$;
begin
  d := pg_get_functiondef('public.efel_respond_offer(integer,boolean,boolean)'::regprocedure);
  if position('109:' in d) > 0 then return; end if;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'respond_offer: λείπει το σημείο (saga)'; end if;
  if (length(d) - length(replace(d, c, ''))) / length(c) <> 1 then raise exception 'respond_offer: λείπει το σημείο (close)'; end if;
  d := replace(replace(d, a, b), c, e);
  execute d;
end $do$;

-- 2. Ανώνυμα άρθρα Ρουφιάνο ως το κλείσιμο
create or replace function public.efel_saga_rumor(s transfer_sagas, p_stage text, p_club integer, p_rival integer)
returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  perform efel_news('rumor', jsonb_build_object('player', s.player_id,
      'club', case when p_stage = 'done' then p_club end,
      'rival', case when p_stage = 'done' then p_rival end,
      'from', s.seller_club, 'stage', p_stage, 'saga', s.id),
    coalesce((select league_id from clubs where id = p_club), (select id from leagues where kind = 'human' order by id limit 1)));
end $function$;

-- Ο πρώτος της συμφωνίας φαίνεται μόνο στον ίδιο (και στον πωλητή)
create or replace function public.efel_saga_view()
returns table(id bigint, player_id bigint, seller_club integer, status text, started_at timestamp with time zone, rival_until timestamp with time zone,
              closes_at timestamp with time zone, decide_until timestamp with time zone, top_amount integer, leader_club integer, bidders integer,
              my_amount integer, my_raised boolean, my_status text, my_kind text)
language sql stable security definer set search_path to 'public' as $function$
  select s.id, s.player_id, s.seller_club, s.status, s.started_at, s.rival_until, s.closes_at, s.decide_until,
    (select max(amount) from saga_bids b where b.saga_id = s.id and b.status = 'active'),
    case when s.status = 'done' then s.winner_club else
      (select x.club_id from (select club_id from saga_bids b where b.saga_id = s.id and b.status = 'active' order by amount desc, created_at limit 1) x
        where x.club_id = efel_my_club() or s.seller_club = efel_my_club() or efel_is_admin()) end,
    (select count(*)::int from saga_bids b where b.saga_id = s.id and b.status = 'active'),
    (select amount from saga_bids b where b.saga_id = s.id and b.club_id = efel_my_club()),
    (select raised from saga_bids b where b.saga_id = s.id and b.club_id = efel_my_club()),
    (select status from saga_bids b where b.saga_id = s.id and b.club_id = efel_my_club()),
    (select kind from saga_bids b where b.saga_id = s.id and b.club_id = efel_my_club())
  from transfer_sagas s where s.status in ('open','deciding') or s.closes_at > now() - interval '3 days' $function$;

-- Εφημερίδα: μάχες για ελεύθερους μόνο όταν έχουν κλείσει (νικητής ο πραγματικός)
do $do$
declare d text;
  a text := $a$where ts.started_at >= wf and ts.started_at <= wto group by ts.id, ts.player_id having count(*) > 1) s$a$;
  b text := $b$where ts.status = 'done' and ts.started_at >= wf and ts.started_at <= wto group by ts.id, ts.player_id having count(*) > 1) s$b$;
begin
  d := pg_get_functiondef('public.efel_paper_facts(text)'::regprocedure);
  if position(b in d) > 0 then return; end if;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'paper_facts: λείπει το σημείο'; end if;
  execute replace(d, a, b);
end $do$;

-- Τα άρθρα των συμφωνιών που τρέχουν ακόμα γίνονται ανώνυμα
update news set payload = payload - 'club' - 'rival'
 where type = 'rumor' and coalesce(payload->>'stage', '') <> 'done'
   and (payload->>'saga')::bigint in (select id from transfer_sagas where status in ('open','deciding'));
