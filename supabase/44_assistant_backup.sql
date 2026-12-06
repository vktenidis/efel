-- 06/12 (Billy): Στελάκης ο Πρακτικάριος. Όταν τελειώσει το ημερήσιο όριο του Μάκη (assistant_daily_limit),
-- η Edge Function «coach-assistant» απαντά με φθηνότερο μοντέλο ως Στελάκης, με δικό του όριο ημέρας.
-- Ίδιος πίνακας assistant_usage, νέα στήλη n_backup· η ημέρα αλλάζει στις 00:00 ώρα Αθήνας και τότε γυρνάει ο Μάκης.
-- Προνόμιο Level 7 (Billy 6/12): «Ο Στελάκης δεν έρχεται ποτέ, ο Μάκης είναι πάντα παρών». Το ίδιο επιπλέον όριο,
-- αλλά η function απαντά ως Μάκης με το κανονικό μοντέλο (keep = true). Πλαφόν κόστους: όριο Μάκη + όριο Στελάκη.
insert into config(key, value) values ('assistant_backup_daily_limit', '20') on conflict (key) do nothing;

alter table public.assistant_usage add column if not exists n_backup integer not null default 0;

create or replace function public.efel_assistant_use_backup() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  u uuid := auth.uid();
  lim integer := coalesce((select (value #>> '{}')::integer from config where key = 'assistant_backup_daily_limit'), 20);
  d date := (now() at time zone 'Europe/Athens')::date;
  used integer;
begin
  if u is null then raise exception 'Χρειάζεται σύνδεση.'; end if;
  if efel_my_club() is null and not efel_is_admin() then raise exception 'Ο βοηθός είναι για managers συλλόγων.'; end if;
  insert into assistant_usage(user_id, day, n, n_backup) values (u, d, 0, 1)
    on conflict (user_id, day) do update set n_backup = assistant_usage.n_backup + 1
    where assistant_usage.n_backup < lim
  returning n_backup into used;
  if used is null then raise exception 'Έφτασε και ο Στελάκης το σημερινό όριο (%). Οι απλές εντολές δουλεύουν κανονικά· αύριο γυρνάει ο Μάκης.', lim; end if;
  return jsonb_build_object('left', lim - used, 'keep', not efel_is_admin() and efel_user_level(u) >= 7);
end $$;
revoke all on function public.efel_assistant_use_backup() from public, anon;
grant execute on function public.efel_assistant_use_backup() to authenticated;
