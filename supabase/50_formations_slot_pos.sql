-- efel-prod212 (Billy 8/12): οι 15 σχηματισμοί του eFootball και αλλαγή θέσης ανά σημείο της ενδεκάδας (lineup.pos).
-- Το 3-5-2 μένει έγκυρο για παλιές ενδεκάδες. Η p_pos είναι προαιρετική (παλιές εκδόσεις της σελίδας δεν τη στέλνουν).
drop function if exists public.efel_save_squad(text, jsonb, jsonb);
create or replace function public.efel_save_squad(p_f text, p_xi jsonb, p_bench jsonb, p_pos jsonb default null)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare c int := public.efel_require_club();
begin
  if p_f is null or p_f not in ('4-4-2','4-3-3','4-3-2-1','4-3-1-2','4-2-3-1','4-2-1-3','4-1-4-1','4-1-2-3',
                                '3-4-3','3-2-4-1','3-2-3-2','3-1-4-2','5-3-2','5-2-2-1','5-2-1-2','3-5-2') then
    raise exception 'Μη έγκυρος σχηματισμός.';
  end if;
  if p_xi is null or jsonb_typeof(p_xi) <> 'array' or jsonb_array_length(p_xi) <> 11 then
    raise exception 'Η ενδεκάδα πρέπει να έχει 11 θέσεις.';
  end if;
  if p_bench is null or jsonb_typeof(p_bench) <> 'array' or jsonb_array_length(p_bench) > 12 then
    raise exception 'Έως 12 αναπληρωματικοί.';
  end if;
  if p_pos is not null and jsonb_typeof(p_pos) <> 'null' and (jsonb_typeof(p_pos) <> 'array' or jsonb_array_length(p_pos) <> 11
     or exists (select 1 from jsonb_array_elements(p_pos) x where x <> 'null'::jsonb and (jsonb_typeof(x) <> 'string'
       or (x #>> '{}') not in ('GK','LB','CB','RB','LMF','DMF','CMF','AMF','RMF','LWF','SS','CF','RWF')))) then
    raise exception 'Μη έγκυρες θέσεις ενδεκάδας.';
  end if;
  if exists (select 1 from jsonb_array_elements(p_xi) x where x <> 'null'::jsonb and (jsonb_typeof(x) <> 'number' or x::text !~ '^[0-9]+$'))
     or exists (select 1 from jsonb_array_elements(p_bench) x where jsonb_typeof(x) <> 'number' or x::text !~ '^[0-9]+$') then
    raise exception 'Μη έγκυρος παίκτης.';
  end if;
  if exists (select 1 from (select x from jsonb_array_elements_text(p_xi) x where x is not null union all select x from jsonb_array_elements_text(p_bench) x) a group by x having count(*) > 1) then
    raise exception 'Ο ίδιος παίκτης δεν μπορεί να εμφανίζεται δύο φορές.';
  end if;
  if exists (select 1 from jsonb_array_elements_text(p_xi) x where x is not null and not exists
    (select 1 from public.roster r where r.club_id=c and r.player_id::text=x and r.activation='active')) then
    raise exception 'Στην ενδεκάδα μπαίνουν μόνο ενεργοποιημένοι παίκτες του ρόστερ σου.';
  end if;
  if exists (select 1 from jsonb_array_elements_text(p_bench) x where not exists
    (select 1 from public.roster r where r.club_id=c and r.player_id::text=x)) then
    raise exception 'Στον πάγκο μπαίνουν μόνο παίκτες του ρόστερ σου.';
  end if;
  update public.clubs set lineup=(coalesce(lineup,'{}'::jsonb) - 'pos') || jsonb_build_object('f',p_f,'xi',p_xi,'bench',p_bench)
    || case when p_pos is null or jsonb_typeof(p_pos)='null' then '{}'::jsonb else jsonb_build_object('pos',p_pos) end
  where id=c;
end $function$;
revoke execute on function public.efel_save_squad(text, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.efel_save_squad(text, jsonb, jsonb, jsonb) to authenticated, service_role;
