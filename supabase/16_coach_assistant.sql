-- efel-prod92: Βοηθός προπονητή. Οι περισσότερες εντολές λύνονται στον browser χωρίς δίκτυο.
-- Μόνο όσες δεν καταλαβαίνει ο τοπικός αναλυτής πηγαίνουν στην Edge Function «coach-assistant».
-- Εδώ μετράμε αυτές τις κλήσεις ανά χρήστη και ημέρα (ώρα Αθήνας), με όριο assistant_daily_limit.
insert into config(key, value) values ('assistant_daily_limit', '20') on conflict (key) do nothing;

create table if not exists public.assistant_usage (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  n integer not null default 0,
  primary key (user_id, day)
);
alter table public.assistant_usage enable row level security;
drop policy if exists assistant_usage_read on public.assistant_usage;
create policy assistant_usage_read on public.assistant_usage for select to authenticated
  using (user_id = auth.uid() or efel_is_admin());
revoke insert, update, delete on public.assistant_usage from anon, authenticated;
grant select on public.assistant_usage to authenticated;

-- Καλείται από την Edge Function με το JWT του χρήστη. Γράφει μία χρήση και επιστρέφει πόσες μένουν.
-- Μόνο managers με ενεργό σύλλογο (ή admin). Αν το όριο έχει εξαντληθεί, σφάλμα και καμία χρέωση API.
create or replace function public.efel_assistant_use() returns integer
language plpgsql security definer set search_path = public as $$
declare
  u uuid := auth.uid();
  lim integer := coalesce((select (value #>> '{}')::integer from config where key = 'assistant_daily_limit'), 20);
  d date := (now() at time zone 'Europe/Athens')::date;
  used integer;
begin
  if u is null then raise exception 'Χρειάζεται σύνδεση.'; end if;
  if efel_my_club() is null and not efel_is_admin() then raise exception 'Ο βοηθός είναι για managers συλλόγων.'; end if;
  insert into assistant_usage(user_id, day, n) values (u, d, 1)
    on conflict (user_id, day) do update set n = assistant_usage.n + 1
    where assistant_usage.n < lim
  returning n into used;
  if used is null then raise exception 'Έφτασες το σημερινό όριο του βοηθού (%). Οι απλές εντολές δουλεύουν κανονικά.', lim; end if;
  return lim - used;
end $$;
revoke all on function public.efel_assistant_use() from public, anon;
grant execute on function public.efel_assistant_use() to authenticated;
