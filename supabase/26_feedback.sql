-- efel-prod111: παράπονα και προβλήματα μέσω του βοηθού (Billy 1/12).
-- Ο manager γράφει στον βοηθό «πατάω το κουμπί … και δεν δουλεύει». Το μήνυμα καταγράφεται
-- και φτάνει στη διοργάνωση ως ειδοποίηση προτεραιότητας (push). Χωρίς DROP.

create table if not exists public.feedback (
  id bigserial primary key,
  user_id uuid not null,
  club_id int,
  body text not null,
  page text,
  ua text,
  status text not null default 'open' check (status in ('open','seen','fixed','wontfix')),
  admin_note text,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists feedback_status on public.feedback (status, created_at desc);
alter table public.feedback enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'feedback_read') then
  create policy feedback_read on public.feedback for select to authenticated using (user_id = (select auth.uid()) or (select efel_is_admin()));
end if; end $p$;
revoke insert, update, delete on public.feedback from anon, authenticated;

-- Νέο μήνυμα προβλήματος. Έως 15 ανά 24 ώρες ανά χρήστη.
CREATE OR REPLACE FUNCTION public.efel_feedback_send(p_body text, p_page text DEFAULT NULL, p_ua text DEFAULT NULL)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare b text := btrim(coalesce(p_body, '')); fid bigint; a uuid; who text; cl text;
begin
  if auth.uid() is null then raise exception 'Συνδέσου πρώτα.'; end if;
  if length(b) < 3 then raise exception 'Γράψε λίγα λόγια για το πρόβλημα.'; end if;
  if (select count(*) from feedback where user_id = auth.uid() and created_at > now() - interval '24 hours') >= 15 then
    raise exception 'Έχεις στείλει πολλά μηνύματα σήμερα. Η διοργάνωση τα έχει ήδη· δοκίμασε ξανά αύριο.'; end if;
  insert into feedback(user_id, club_id, body, page, ua)
    values (auth.uid(), efel_my_club(), left(b, 1000), left(nullif(btrim(p_page), ''), 60), left(nullif(btrim(p_ua), ''), 200))
    returning id into fid;
  who := coalesce((select display_name from profiles where id = auth.uid()), 'manager');
  cl := (select name from clubs where id = efel_my_club());
  for a in select id from profiles where is_admin loop
    perform efel_notify(a, 'feedback', format('⚠ Πρόβλημα από %s', who),
      left(coalesce(cl || ': ', '') || b, 300), '#admin', 'fb:' || fid);
  end loop;
  perform efel_log('feedback', jsonb_build_object('id', fid));
  return fid;
end $function$;

-- Η διοργάνωση σημειώνει την κατάσταση. Στο «διορθώθηκε» ειδοποιείται ο χρήστης.
CREATE OR REPLACE FUNCTION public.efel_admin_feedback(p_id bigint, p_status text, p_note text DEFAULT NULL)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare f feedback;
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  if p_status not in ('open','seen','fixed','wontfix') then raise exception 'Άγνωστη κατάσταση.'; end if;
  update feedback set status = p_status, admin_note = left(nullif(btrim(p_note), ''), 300), decided_at = now()
    where id = p_id returning * into f;
  if not found then raise exception 'Δεν βρέθηκε το μήνυμα.'; end if;
  if p_status = 'fixed' then
    perform efel_notify(f.user_id, 'feedback', 'Το πρόβλημα που ανέφερες διορθώθηκε',
      coalesce(f.admin_note, left(f.body, 140)), '#home', 'fbfix:' || f.id);
  end if;
  perform efel_log('feedback_status', jsonb_build_object('id', p_id, 'status', p_status));
end $function$;

revoke execute on function public.efel_feedback_send(text, text, text), public.efel_admin_feedback(bigint, text, text) from public, anon;
grant execute on function public.efel_feedback_send(text, text, text), public.efel_admin_feedback(bigint, text, text) to authenticated;
