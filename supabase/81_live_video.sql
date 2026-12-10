-- EFEL · 81 · Σύνδεσμος βίντεο σε μετάδοση (απόφαση Billy 10/12/2026 22:58)
-- «Να μπει πεδίο να βάζουν λινκ και αν βάλουν να υπάρχει και σαν ιστορικό.» Η μετάδοση κρατά τον σύνδεσμο του καναλιού (url)·
-- το νέο video_url είναι ο σύνδεσμος του συγκεκριμένου βίντεο, που τον βάζει όποτε θέλει ο manager που μετέδωσε, ή η διοργάνωση.
-- Μόνο σε μετάδοση που υπάρχει ήδη: νέα γραμμή δεν δημιουργείται από εδώ, γιατί η γραμμή δίνει XP και πριμ μετάδοσης.
-- Επίσης: το live_notify (80) δεν ξαναειδοποιεί τους δύο συλλόγους του αγώνα, που ειδοποιούνται ήδη από το efel_go_live.

alter table public.live_streams add column if not exists video_url text;

create or replace function public.efel_live_video(p_id bigint, p_url text) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare l live_streams; u text := nullif(btrim(coalesce(p_url, '')), '');
begin
  if auth.uid() is null then raise exception 'Συνδέσου πρώτα.'; end if;
  select * into l from live_streams where id = p_id;
  if not found then raise exception 'Η μετάδοση δεν βρέθηκε.'; end if;
  if not (efel_is_admin() or l.user_id = auth.uid() or l.club_id is not distinct from efel_my_club()) then
    raise exception 'Τον σύνδεσμο τον βάζει ο σύλλογος που έκανε τη μετάδοση.';
  end if;
  if u is not null and (length(u) > 300 or u !~* '^https://((www|m|clips)\.)?(youtube\.com|youtu\.be|twitch\.tv|kick\.com)/[^\s<>"'']+$') then
    raise exception 'Βάλε σύνδεσμο https από YouTube, Twitch ή Kick.';
  end if;
  update live_streams set video_url = u where id = p_id;
end $function$;
revoke all on function public.efel_live_video(bigint, text) from public, anon;
grant execute on function public.efel_live_video(bigint, text) to authenticated;

create or replace function public.efel_trg_live_notify() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
declare hn text; an text; what text; u uuid; h int; a int;
begin
  if new.match_id is not null then
    select hc.name, ac.name, format('%sη αγωνιστική', m.md), m.home, m.away into hn, an, what, h, a
      from matches m join clubs hc on hc.id = m.home join clubs ac on ac.id = m.away where m.id = new.match_id;
  elsif new.friendly_id is not null then
    select hc.name, ac.name, 'φιλικό', f.home, f.away into hn, an, what, h, a
      from friendlies f join clubs hc on hc.id = f.home join clubs ac on ac.id = f.away where f.id = new.friendly_id;
  end if;
  if hn is null then return new; end if;
  -- οι δύο σύλλογοι του αγώνα ειδοποιούνται από το efel_go_live· εδώ όλοι οι υπόλοιποι και η διοργάνωση
  for u in select distinct cm.user_id from club_managers cm join clubs c on c.id = cm.club_id
            where cm.ended_at is null and not c.is_auto and cm.club_id not in (h, a)
           union select id from profiles where is_admin loop
    if u is distinct from new.user_id then
      perform efel_notify(u, 'match', format('🔴 Live τώρα: %s – %s', hn, an),
        format('Η %s μεταδίδει ζωντανά (%s). Πάτα το «LIVE» πάνω στη σελίδα για να δεις.', (select name from clubs where id = new.club_id), what),
        '#matches', 'live:' || coalesce('m' || new.match_id, 'f' || new.friendly_id));
    end if;
  end loop;
  return new;
exception when others then raise warning 'notify live: %', sqlerrm; return new;
end $function$;
revoke execute on function public.efel_trg_live_notify() from public, anon, authenticated;
