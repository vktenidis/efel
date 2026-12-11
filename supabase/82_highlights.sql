-- EFEL · 82 · Highlights αγώνων (απόφαση Billy 11/12/2026 09:51)
-- «Να τα βλέπουν, αλλά να μη πιάνουν πολύ χώρο στην αρχική.» Τα βίντεο μένουν στο YouTube (κανάλι του διοργανωτή)· εδώ κρατάμε
-- μόνο τον σύνδεσμο, δεμένο προαιρετικά με αγώνα πρωταθλήματος ή φιλικό. Τα βάζει και τα σβήνει μόνο η διοργάνωση.
-- Όταν μπαίνει νέο, ειδοποιούνται όλοι οι managers.

create table if not exists public.highlights (
  id bigserial primary key,
  match_id int references public.matches(id) on delete set null,
  friendly_id int references public.friendlies(id) on delete set null,
  title text not null,
  url text not null,
  created_by uuid,
  created_at timestamptz not null default now(),
  check (match_id is null or friendly_id is null)
);
alter table public.highlights enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'highlights_read') then
  create policy highlights_read on public.highlights for select to authenticated using (true);
end if; end $p$;
revoke all on public.highlights from anon;
revoke insert, update, delete on public.highlights from authenticated;
grant select on public.highlights to authenticated;

create or replace function public.efel_highlight_add(p_url text, p_title text default null, p_match int default null, p_friendly int default null) returns bigint
language plpgsql security definer set search_path to 'public' as $function$
declare u text := nullif(btrim(coalesce(p_url, '')), ''); t text := nullif(btrim(coalesce(p_title, '')), ''); nid bigint; usr uuid;
begin
  if not efel_is_admin() then raise exception 'Τα highlights τα ανεβάζει η διοργάνωση.'; end if;
  if u is null or length(u) > 300 or u !~* '^https://((www|m)\.)?(youtube\.com|youtu\.be)/[^\s<>"'']+$' then
    raise exception 'Βάλε σύνδεσμο https από YouTube.';
  end if;
  if p_match is not null and p_friendly is not null then raise exception 'Διάλεξε αγώνα πρωταθλήματος ή φιλικό, όχι και τα δύο.'; end if;
  if p_match is not null then
    select coalesce(t, h.name || case when m.hg is null then ' – ' else format(' %s-%s ', m.hg, m.ag) end || a.name) into t
      from matches m join clubs h on h.id = m.home join clubs a on a.id = m.away where m.id = p_match;
    if not found then raise exception 'Ο αγώνας δεν βρέθηκε.'; end if;
  elsif p_friendly is not null then
    select coalesce(t, h.name || case when f.hg is null then ' – ' else format(' %s-%s ', f.hg, f.ag) end || a.name) into t
      from friendlies f join clubs h on h.id = f.home join clubs a on a.id = f.away where f.id = p_friendly;
    if not found then raise exception 'Το φιλικό δεν βρέθηκε.'; end if;
  end if;
  if t is null then raise exception 'Γράψε τίτλο.'; end if;
  insert into highlights(match_id, friendly_id, title, url, created_by) values (p_match, p_friendly, left(t, 120), u, auth.uid()) returning id into nid;
  for usr in select distinct cm.user_id from club_managers cm join clubs c on c.id = cm.club_id where cm.ended_at is null and not c.is_auto loop
    perform efel_notify(usr, 'match', '🎬 Νέα highlights', left(t, 200), '#home', 'hl:' || nid);
  end loop;
  perform efel_log('highlight_add', jsonb_build_object('id', nid, 'match', p_match, 'friendly', p_friendly));
  return nid;
end $function$;
revoke all on function public.efel_highlight_add(text, text, int, int) from public, anon;
grant execute on function public.efel_highlight_add(text, text, int, int) to authenticated;

create or replace function public.efel_highlight_del(p_id bigint) returns void
language plpgsql security definer set search_path to 'public' as $function$
begin
  if not efel_is_admin() then raise exception 'Τα highlights τα σβήνει η διοργάνωση.'; end if;
  delete from highlights where id = p_id;
  if not found then raise exception 'Το βίντεο δεν βρέθηκε.'; end if;
  perform efel_log('highlight_del', jsonb_build_object('id', p_id));
end $function$;
revoke all on function public.efel_highlight_del(bigint) from public, anon;
grant execute on function public.efel_highlight_del(bigint) to authenticated;
