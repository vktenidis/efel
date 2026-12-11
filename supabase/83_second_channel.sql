-- EFEL · 83 · Δεύτερο κανάλι live στο προφίλ (απόφαση Billy 11/12/2026 10:52)
-- «Όποιος έχει δύο να επιλέγει.» Manager που μεταδίδει π.χ. φιλικά στο Twitch και πρωτάθλημα στο YouTube κρατά και τα δύο link
-- στο προφίλ και διαλέγει όταν πατά «Παίζω live». Οι παλιές efel_set_stream / efel_go_live μένουν όπως είναι (πρώτο κανάλι).

alter table public.profiles add column if not exists stream_url2 text;

create or replace function public.efel_set_stream2(p_url text) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare u text := btrim(coalesce(p_url, ''));
begin
  if auth.uid() is null then raise exception 'Συνδέσου πρώτα.'; end if;
  if u <> '' and u !~* '^https://([a-z0-9-]+\.)*(twitch\.tv|youtube\.com|youtu\.be|kick\.com|facebook\.com|fb\.gg)(/|$)' then
    raise exception 'Δώσε link από Twitch, YouTube, Kick ή Facebook (https://…).'; end if;
  update profiles set stream_url2 = nullif(left(u, 300), '') where id = auth.uid();
end $function$;
revoke all on function public.efel_set_stream2(text) from public, anon;
grant execute on function public.efel_set_stream2(text) to authenticated;

create or replace function public.efel_go_live2(p_match integer default null, p_friendly integer default null, p_which integer default 1) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare c int := efel_my_club(); u text; h int; a int; st text;
begin
  if auth.uid() is null then raise exception 'Συνδέσου πρώτα.'; end if;
  if (p_match is null) = (p_friendly is null) then raise exception 'Διάλεξε αγώνα ή φιλικό.'; end if;
  select case when p_which = 2 then coalesce(stream_url2, stream_url) else coalesce(stream_url, stream_url2) end into u from profiles where id = auth.uid();
  if u is null then raise exception 'Βάλε πρώτα το link του καναλιού σου στο προφίλ.'; end if;
  if p_match is not null then select home, away, status into h, a, st from matches where id = p_match;
  else select home, away, status into h, a, st from friendlies where id = p_friendly; end if;
  if h is null then raise exception 'Δεν βρέθηκε ο αγώνας.'; end if;
  if c is null or c not in (h, a) then raise exception 'Live δηλώνει μόνο ένας από τους δύο προπονητές.'; end if;
  if st = 'final' then raise exception 'Ο αγώνας έχει ήδη τελειώσει.'; end if;
  if p_friendly is not null and st not in ('scheduled', 'reported', 'disputed') then raise exception 'Το φιλικό δεν έχει κλειστεί ακόμα.'; end if;
  insert into live_streams(match_id, friendly_id, club_id, user_id, url) values (p_match, p_friendly, c, auth.uid(), u)
    on conflict do nothing;
  perform efel_notify_clubs(array[h, a], 'live', '🔴 Live τώρα',
    format('Η %s μεταδίδει ζωντανά τον αγώνα της.', (select name from clubs where id = c)), '#matches',
    case when p_match is not null then 'live:m' || p_match else 'live:f' || p_friendly end || ':' || c);
end $function$;
revoke all on function public.efel_go_live2(integer, integer, integer) from public, anon;
grant execute on function public.efel_go_live2(integer, integer, integer) to authenticated;
