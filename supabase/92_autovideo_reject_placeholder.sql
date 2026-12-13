-- EFEL · 92 · Αυτόματο «Ολόκληρος ο αγώνας»: ο player του καναλιού δίνει πρώτα τον ψευδο-κωδικό «live_stream» (11 χαρακτήρες)
-- πριν φορτώσει το πραγματικό live· απορρίπτεται, και καθαρίζεται όπου είχε γραφτεί (live 14, 13/12).
do $do$
declare src text;
begin
  src := pg_get_functiondef('public.efel_live_autovideo'::regproc);
  if position('live_stream''' in src) = 0 then
    if (length(src) - length(replace(src, 'coalesce(p_vid, '''') !~ ''^[A-Za-z0-9_-]{11}$''', ''))) / length('coalesce(p_vid, '''') !~ ''^[A-Za-z0-9_-]{11}$''') <> 1 then raise exception 'anchor'; end if;
    src := replace(src, 'coalesce(p_vid, '''') !~ ''^[A-Za-z0-9_-]{11}$''', '(coalesce(p_vid, '''') !~ ''^[A-Za-z0-9_-]{11}$'' or p_vid = ''live_stream'')');
    execute src;
  end if;
end $do$;
update public.live_streams set video_url = null where video_url ilike '%v=live_stream';
