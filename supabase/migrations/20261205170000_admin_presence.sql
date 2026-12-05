-- 05/12/2026 (Claude): ο διοργανωτής κινείται στη λίγκα χωρίς ομάδα.
-- 1) Ιδιωτικά: ο admin στέλνει χωρίς ομάδα, και οι managers στέλνουν στον admin.
drop policy if exists active_managers_send on public.manager_messages;
create policy active_managers_send on public.manager_messages for insert to authenticated with check (
  sender = (select auth.uid())
  and ((select public.efel_my_club()) is not null or (select public.efel_is_admin()))
  and (exists (select 1 from public.club_managers cm where cm.user_id = recipient and cm.ended_at is null)
       or exists (select 1 from public.profiles pr where pr.id = recipient and pr.is_admin))
);
-- 2) Ανακοίνωση με υπογραφή: 'efel' (EFEL) ή 'admin' (όνομα διοργανωτή).
drop function if exists public.efel_admin_note(text);
create or replace function public.efel_admin_note(p_text text, p_by text default 'efel')
returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  perform efel_news('note', jsonb_build_object('text', left(p_text, 500), 'broadcast', true,
    'by', case when p_by = 'admin' then 'admin' else 'efel' end,
    'user', case when p_by = 'admin' then auth.uid() end));
end $function$;
revoke all on function public.efel_admin_note(text, text) from public, anon;
grant execute on function public.efel_admin_note(text, text) to authenticated;
