-- Older clients cannot save both arrays atomically; require the current editor.
create or replace function public.efel_save_lineup(p_f text, p_xi jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  raise exception 'Η έκδοση του EFEL είναι παλιά. Ανανέωσε ή κλείσε και άνοιξε ξανά την εφαρμογή πριν αποθηκεύσεις την ομάδα σου.';
end $$;
create or replace function public.efel_save_bench(p_bench jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  raise exception 'Η έκδοση του EFEL είναι παλιά. Ανανέωσε ή κλείσε και άνοιξε ξανά την εφαρμογή πριν αποθηκεύσεις την ομάδα σου.';
end $$;
revoke all on function public.efel_save_lineup(text,jsonb), public.efel_save_bench(jsonb) from public, anon;
grant execute on function public.efel_save_lineup(text,jsonb), public.efel_save_bench(jsonb) to authenticated;
