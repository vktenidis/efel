-- EFEL · 88 · Αυτόματο «Ολόκληρος ο αγώνας» για μεταδόσεις στο YouTube (Billy 13/12/2026 00:43)
-- «Αν το live είναι στο YouTube, πάρε το link και βάλ' το και στο Ολόκληρος ο αγώνας· μετά μένει το ίδιο link για το βίντεο.»
--  (α) Αν ο σύνδεσμος της μετάδοσης είναι ήδη βίντεο (youtube.com/live/…, watch?v=…, youtu.be/…), το video_url συμπληρώνεται μόνο του.
--  (β) Αν είναι σύνδεσμος καναλιού, η σελίδα διαβάζει από τον ενσωματωμένο player του YouTube τον κωδικό του βίντεο που μεταδίδεται
--      και τον στέλνει με efel_live_autovideo. Δεκτό μόνο για μετάδοση YouTube χωρίς βίντεο, των τελευταίων 12 ωρών, με κωδικό 11 χαρακτήρων·
--      το διορθώνει πάντα ο σύλλογος ή η διοργάνωση με efel_live_video.

create or replace function public.efel_yt_video_id(p_url text) returns text
language sql immutable set search_path to 'public' as $function$
  select coalesce(
    substring(p_url from '^https://(?:www\.|m\.)?youtube\.com/(?:live|embed|shorts)/([A-Za-z0-9_-]{11})(?:[/?#&]|$)'),
    substring(p_url from '^https://(?:www\.|m\.)?youtube\.com/watch\?(?:[^#]*&)?v=([A-Za-z0-9_-]{11})(?:[&#]|$)'),
    substring(p_url from '^https://youtu\.be/([A-Za-z0-9_-]{11})(?:[/?#&]|$)'))
$function$;

create or replace function public.efel_trg_live_autovideo() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
declare v text;
begin
  if new.video_url is null then
    v := efel_yt_video_id(new.url);
    if v is not null then new.video_url := 'https://www.youtube.com/watch?v=' || v; end if;
  end if;
  return new;
end $function$;
drop trigger if exists live_autovideo on public.live_streams;
create trigger live_autovideo before insert or update of url on public.live_streams
  for each row execute function public.efel_trg_live_autovideo();

create or replace function public.efel_live_autovideo(p_id bigint, p_vid text) returns boolean
language plpgsql security definer set search_path to 'public' as $function$
declare l live_streams;
begin
  if auth.uid() is null or coalesce(p_vid, '') !~ '^[A-Za-z0-9_-]{11}$' then return false; end if;
  select * into l from live_streams where id = p_id for update;
  if not found or l.video_url is not null or l.url !~* '^https://((www|m)\.)?youtube\.com/' or l.started_at < now() - interval '12 hours' then
    return false;
  end if;
  update live_streams set video_url = 'https://www.youtube.com/watch?v=' || p_vid where id = p_id;
  perform efel_log('live_autovideo', jsonb_build_object('live', p_id, 'video', p_vid));
  return true;
end $function$;
revoke all on function public.efel_live_autovideo(bigint, text) from public, anon;
grant execute on function public.efel_live_autovideo(bigint, text) to authenticated;

-- όσες μεταδόσεις έχουν ήδη σύνδεσμο βίντεο YouTube και κενό «Ολόκληρος ο αγώνας»
update public.live_streams set video_url = 'https://www.youtube.com/watch?v=' || efel_yt_video_id(url)
 where video_url is null and efel_yt_video_id(url) is not null;
