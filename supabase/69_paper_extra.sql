-- EFEL · 69 · Περισσότερο υλικό για τον συντάκτη της εφημερίδας (Billy 9/12/2026: «πιο εύγλωττος, πιο κοντά στο ύφος μας»)
-- Τα φύλλα που γράφτηκαν με το χέρι είχαν σκηνές («Τετάρτη, 01:12 μετά τα μεσάνυχτα…»). Για να μπορεί να τις γράψει και ο
-- αυτόματος συντάκτης χωρίς να επινοεί, το efel_paper_extra δίνει πότε έστειλε κάθε σύλλογος τις προσφορές του στον γύρο και,
-- στο φύλλο της έναρξης, τον απολογισμό προσφορών όλου του χτισίματος ανά σύλλογο. Το καλεί η Edge Function paper-writer
-- μαζί με το efel_paper_facts. Το config.paper_model (προαιρετικό) ορίζει το μοντέλο του συντάκτη χωρίς νέο deploy.

create or replace function public.efel_paper_extra(p_key text)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare base text := split_part(p_key, '#', 1); v_kind text := split_part(base, ':', 1);
        sn int := nullif(split_part(base, ':', 2), '')::int; v_no int := nullif(split_part(base, ':', 3), '')::int;
        rd bid_rounds; out jsonb := '{}'::jsonb; x jsonb;
        days text[] := array['Κυριακή','Δευτέρα','Τρίτη','Τετάρτη','Πέμπτη','Παρασκευή','Σάββατο'];
begin
  if v_kind not in ('round', 'kickoff') or sn is null then return out; end if;
  if v_kind = 'kickoff' then select max(b.no) into v_no from bid_rounds b where b.season_no = sn and b.status = 'closed'; end if;
  select * into rd from bid_rounds b where b.season_no = sn and b.no = v_no;
  if rd.id is null then return out; end if;
  select coalesce(jsonb_agg(jsonb_build_object('club', c.name, 'bids', t.n,
           'first_bid', days[extract(dow from t.a)::int + 1] || ' ' || to_char(t.a, 'HH24:MI'),
           'last_bid', days[extract(dow from t.z)::int + 1] || ' ' || to_char(t.z, 'HH24:MI')) order by t.a), '[]'::jsonb) into x
    from (select b.club_id, count(*) n, min(b.created_at) at time zone 'Europe/Athens' a, max(b.created_at) at time zone 'Europe/Athens' z
            from bids b where b.round_id = rd.id group by 1) t join clubs c on c.id = t.club_id;
  out := out || jsonb_build_object('when_each_club_sent_its_bids_this_round', x);
  if v_kind = 'kickoff' then
    select coalesce(jsonb_agg(jsonb_build_object('club', c.name, 'bids_sent', t.n, 'won', t.w, 'lost_to_higher_bid', t.l, 'did_not_count', t.i,
             'most_paid_in_a_battle', efel_eur(t.mxb)) order by t.n desc), '[]'::jsonb) into x
      from (select b.club_id, count(*) n, count(*) filter (where b.result = 'won') w, count(*) filter (where b.result in ('lost', 'rejected')) l,
                   count(*) filter (where b.result = 'invalid') i,
                   max(b.amount) filter (where b.result = 'won' and exists (select 1 from bids b2 where b2.round_id = b.round_id
                                             and b2.player_id = b.player_id and b2.club_id <> b.club_id)) mxb
              from bids b join bid_rounds br on br.id = b.round_id where br.season_no = sn group by 1) t join clubs c on c.id = t.club_id;
    out := out || jsonb_build_object('whole_build_bids_by_club', x);
  end if;
  return out;
end $function$;
revoke all on function public.efel_paper_extra(text) from public, anon, authenticated;
