-- EFEL · 98 · Ρυθμός προτάσεων αυτόματων με τους αγώνες, όχι μόνο με το ημερολόγιο (Billy 16/12)
--  · Όριο 2 προτάσεων ανά σύλλογο manager: ανανεώνεται όταν περάσουν 7 μέρες Ή όταν ο σύλλογος παίξει
--    config.npc_offer_matches (3) αγώνες πρωταθλήματος, όποιο έρθει πρώτο.
--  · Νέος παίκτης ζητείται μετά από npc_cooldown_days (5) μέρες Ή μετά από 3 αγώνες του συλλόγου του.
insert into config(key, value) values ('npc_offer_matches', '3'::jsonb) on conflict (key) do nothing;

-- πότε επικυρώθηκε ο n-οστός πιο πρόσφατος αγώνας πρωταθλήματος του συλλόγου στην τρέχουσα σεζόν (null αν δεν έχει τόσους)
create or replace function public.efel_club_nth_match_at(p_club int, p_n bigint) returns timestamptz
language sql stable security definer set search_path to 'public' as $function$
  select m.updated_at from matches m join leagues l on l.id = m.league_id
   where l.kind = 'human' and m.season_no = cfg_int('season_no') and m.status = 'final'
     and not coalesce(m.simulated, false) and p_club in (m.home, m.away)
   order by m.updated_at desc offset greatest(p_n, 1) - 1 limit 1 $function$;

do $do$
declare src text; a text; b text;
begin
  src := pg_get_functiondef('public.efel_auto_market'::regproc);
  if position('efel_club_nth_match_at' in src) > 0 then return; end if;
  a := E'       and rr.acquired_at < now() - make_interval(days => cool)\n';
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor cool'; end if;
  src := replace(src, a, E'       and (rr.acquired_at < now() - make_interval(days => cool)\n'
    || E'            or coalesce(efel_club_nth_match_at(rr.club_id, coalesce(cfg_int(''npc_offer_matches''), 3)), ''-infinity''::timestamptz) > rr.acquired_at)\n');
  a := E'               where xa.is_auto and x.to_club = rr.club_id and x.created_at > now() - interval ''7 days'') < wk\n';
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception 'anchor week'; end if;
  src := replace(src, a, E'               where xa.is_auto and x.to_club = rr.club_id\n'
    || E'                 and x.created_at > greatest(now() - interval ''7 days'',\n'
    || E'                       coalesce(efel_club_nth_match_at(rr.club_id, coalesce(cfg_int(''npc_offer_matches''), 3)), ''-infinity''::timestamptz))) < wk\n');
  execute src;
end $do$;
