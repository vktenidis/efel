-- efel-prod125 (Billy 2/12): κλητική στα ονόματα: «Κώστα, πού είσαι ρε φίλε;» (όχι «Κώστας»).
-- Ίδιος κανόνας με την εφαρμογή (PERS.voc). Χωρίς DROP.

CREATE OR REPLACE FUNCTION public.efel_vocative(p text)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
declare w text := btrim(coalesce(p, '')); v text[]; i int; acc int := 0; n int;
begin
  if w ~ '(η|ή|α|ά|ώ)ς$' then return left(w, -1); end if;
  if w ~ '(ος|ός)$' then
    v := array(select m[1] from regexp_matches(lower(w), '([αεηιουωάέήίόύώ])', 'g') m);
    n := coalesce(array_length(v, 1), 0);
    for i in 1..n loop if v[i] in ('ά','έ','ή','ί','ό','ύ','ώ') then acc := i; end if; end loop;
    if n >= 3 and acc = n - 2 then return left(w, -2) || 'ε'; end if;
    return left(w, -1);
  end if;
  if w ~* '^[a-z]+(is|as|os)$' and length(w) > 3 then return left(w, -1); end if;
  return w;
end $function$;

CREATE OR REPLACE FUNCTION public.efel_nudge_inactive()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; n int := 0; first text;
begin
  for r in select cm.user_id, p.display_name from club_managers cm join profiles p on p.id = cm.user_id
             where cm.ended_at is null and not p.banned and coalesce(p.last_seen, cm.started_at::timestamptz) < now() - interval '2 days'
               and not exists (select 1 from notifications x where x.user_id = cm.user_id and x.kind = 'nudge' and x.created_at > now() - interval '2 days') loop
    first := efel_vocative(split_part(btrim(coalesce(r.display_name, '')), ' ', 1));
    perform efel_notify(r.user_id, 'nudge', format('Ο βοηθός σου: «%s, πού είσαι ρε φίλε;»', coalesce(nullif(first, ''), 'Κόουτς')),
      'Δύο μέρες σε παίρνω τηλέφωνα. Μπες να δεις τις εκκρεμότητές μας, γιατί με έχουν τρελάνει.', '#home', 'nudge:' || current_date);
    n := n + 1;
  end loop;
  return n;
end $function$;

revoke execute on function public.efel_nudge_inactive() from public, anon, authenticated;
