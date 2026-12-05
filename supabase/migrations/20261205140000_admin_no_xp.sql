-- 05/12/2026 (Claude): ο διοργανωτής (profiles.is_admin) δεν παίρνει XP. Εφαρμόστηκε ως migration admin_no_xp.
create or replace function public.efel_xp_award(p_user uuid, p_kind text, p_ref text, p_xp integer)
returns integer language plpgsql security definer set search_path to 'public' as $function$
declare cap int; win interval; n int; first_at timestamptz; x int := p_xp;
begin
  if p_user is null or p_xp <= 0 or coalesce((cfg('xp_enabled') #>> '{}')::boolean, true) is false then return 0; end if;
  if exists (select 1 from profiles where id = p_user and is_admin) then return 0; end if;
  cap := case p_kind when 'friendly' then 5 when 'live' then 3 when 'assistant' then 5 else null end;
  win := case p_kind when 'assistant' then interval '1 day' else interval '7 days' end;
  if cap is not null then
    select count(*) into n from manager_xp where user_id = p_user and kind = p_kind and created_at > now() - win;
    if n >= cap then return 0; end if;
  end if;
  select min(started_at) into first_at from club_managers where user_id = p_user;
  if first_at is not null and first_at > now() - interval '14 days' then x := x * 2; end if;
  insert into manager_xp(user_id, kind, ref, xp) values (p_user, p_kind, p_ref, x) on conflict do nothing;
  if not found then return 0; end if;
  return x;
end $function$;
delete from manager_xp where user_id in (select id from profiles where is_admin);
