create or replace function public.efel_reprice_admin() returns void
language plpgsql security invoker set search_path = '' as $$
begin
  raise exception 'Η τιμολόγηση βάσει OVR έχει τεθεί σε αναμονή. Ανανέωσε την εφαρμογή.';
end $$;
revoke all on function public.efel_reprice_admin() from public, anon;
grant execute on function public.efel_reprice_admin() to authenticated;

create or replace function efel_set_config(p_key text, p_value jsonb) returns void
language plpgsql security definer set search_path=public as $$
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  if p_key in ('efb_gp','efel_ratio') then raise exception 'Η τιμολόγηση βάσει OVR έχει τεθεί σε αναμονή. Ανανέωσε την εφαρμογή.'; end if;
  insert into config(key, value) values (p_key, p_value) on conflict (key) do update set value = excluded.value;
  perform efel_log('set_config', jsonb_build_object('key', p_key, 'value', p_value));
  if p_key = 'window_open' and p_value = 'true'::jsonb then
    perform efel_news('window', jsonb_build_object('open', true));
  end if;
end $$;
