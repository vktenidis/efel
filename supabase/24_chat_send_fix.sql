-- efel-prod104 · Διόρθωση: η μεταβλητή «id» στην efel_chat_send συγκρουόταν με τη στήλη profiles.id
-- («column reference "id" is ambiguous») και κάθε μήνυμα της συνομιλίας απορριπτόταν. Εφαρμόστηκε 30/11/2026.
CREATE OR REPLACE FUNCTION public.efel_chat_send(p_body text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare b text := btrim(coalesce(p_body, '')); n int; v_id bigint;
begin
  if auth.uid() is null then raise exception 'Συνδέσου για να γράψεις.'; end if;
  if efel_my_club() is null and not efel_is_admin() then raise exception 'Γράφουν οι managers και η διοργάνωση.'; end if;
  if exists (select 1 from profiles pr where pr.id = auth.uid() and pr.banned) then raise exception 'Ο λογαριασμός σου είναι σε αποκλεισμό.'; end if;
  if b = '' then raise exception 'Γράψε ένα μήνυμα.'; end if;
  if char_length(b) > 500 then raise exception 'Έως 500 χαρακτήρες.'; end if;
  select count(*) into n from league_chat lc where lc.user_id = auth.uid() and lc.created_at > now() - interval '30 seconds';
  if n >= 5 then raise exception 'Πολλά μηνύματα μαζί: περίμενε λίγα δευτερόλεπτα.'; end if;
  insert into league_chat(user_id, body) values (auth.uid(), b) returning league_chat.id into v_id;
  update profiles set last_seen = now() where profiles.id = auth.uid();
  return v_id;
end $function$;
grant execute on function public.efel_chat_send(text) to authenticated;
