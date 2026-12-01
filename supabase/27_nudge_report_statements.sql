-- efel-prod113 (Billy 1/12): ο βοηθός ψάχνει τον manager μετά από 2 μέρες απουσίας,
-- εβδομαδιαία οικονομική αναφορά της διοίκησης, δηλώσεις προπονητή για την εφημερίδα.
-- Χωρίς DROP, χωρίς νέα ποσά ή κανόνες. Ποσά της βάσης σε χιλιάδες € (500000 = €500 εκ.).

-- 1. Δηλώσεις προπονητή μετά τον αγώνα (προαιρετικές· αλλιώς η εφημερίδα γράφει ουδέτερη αυτόματη)
create table if not exists public.match_statements (
  id bigserial primary key,
  match_id int not null references public.matches(id) on delete cascade,
  club_id int not null,
  user_id uuid not null,
  body text not null,
  created_at timestamptz not null default now(),
  unique (match_id, club_id)
);
alter table public.match_statements enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'match_statements_read') then
  create policy match_statements_read on public.match_statements for select to anon, authenticated using (true);
end if; end $p$;
revoke insert, update, delete on public.match_statements from anon, authenticated;
grant select on public.match_statements to anon, authenticated;

CREATE OR REPLACE FUNCTION public.efel_match_statement(p_match integer, p_body text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m matches; c int := efel_my_club(); b text := btrim(coalesce(p_body, ''));
begin
  if auth.uid() is null then raise exception 'Συνδέσου πρώτα.'; end if;
  select * into m from matches where id = p_match;
  if not found then raise exception 'Δεν βρέθηκε ο αγώνας.'; end if;
  if c is null or c not in (m.home, m.away) then raise exception 'Δήλωση κάνει μόνο ο προπονητής των δύο ομάδων.'; end if;
  if m.status not in ('reported', 'final') then raise exception 'Η δήλωση γίνεται αφού δηλωθεί το σκορ.'; end if;
  if length(b) < 3 then raise exception 'Γράψε λίγα λόγια.'; end if;
  insert into match_statements(match_id, club_id, user_id, body) values (p_match, c, auth.uid(), left(b, 280))
    on conflict (match_id, club_id) do update set body = excluded.body, user_id = excluded.user_id, created_at = now();
end $function$;

-- 2. «Πού είσαι ρε φίλε;» — μία φορά ανά 2 μέρες σε όποιον manager δεν έχει μπει 2 μέρες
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
    first := split_part(btrim(coalesce(r.display_name, '')), ' ', 1);
    perform efel_notify(r.user_id, 'nudge', format('Ο βοηθός σου: «%s, πού είσαι ρε φίλε;»', coalesce(nullif(first, ''), 'Κόουτς')),
      'Δύο μέρες σε παίρνω τηλέφωνα. Μπες να δεις τις εκκρεμότητές μας, γιατί με έχουν τρελάνει.', '#home', 'nudge:' || current_date);
    n := n + 1;
  end loop;
  return n;
end $function$;

-- 3. Οικονομική αναφορά διοίκησης (εβδομαδιαία) με σημεία προσοχής
CREATE OR REPLACE FUNCTION public.efel_finance_report(p_club integer)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare f jsonb := efel_finance(p_club); sn int := cfg_int('season_no'); start bigint := cfg_int('budget');
  pend int; expiring int; w text[] := '{}'; eur text;
begin
  eur := '€' || replace(to_char(round((f->>'free')::numeric / 1000, 1), 'FM999990.0'), '.', ',') || ' εκ.';
  select count(*) filter (where activation <> 'active'), count(*) filter (where contract_until is not null and contract_until <= sn)
    into pend, expiring from roster where club_id = p_club;
  if (f->>'free')::bigint < 0 then w := array_append(w, 'το ελεύθερο υπόλοιπο είναι αρνητικό· καμία νέα δέσμευση');
  elsif start > 0 and (f->>'free')::bigint < start / 10 then w := array_append(w, 'χαμηλό ελεύθερο υπόλοιπο (κάτω από το 10% του αρχικού κεφαλαίου)'); end if;
  if (f->>'roster')::int < (f->>'reserve_to')::int then
    w := array_append(w, format('λείπουν %s παίκτες για το ελάχιστο ρόστερ· κρατούνται €%s εκ.', (f->>'reserve_to')::int - (f->>'roster')::int,
      replace(to_char(round((f->>'reserve')::numeric / 1000, 1), 'FM999990.0'), '.', ','))); end if;
  if (f->>'in_offers')::bigint > 0 then w := array_append(w, format('€%s εκ. δεσμευμένα σε προτάσεις', replace(to_char(round((f->>'in_offers')::numeric / 1000, 1), 'FM999990.0'), '.', ','))); end if;
  if pend > 0 then w := array_append(w, format('%s %s χωρίς ενεργοποίηση', pend, case when pend = 1 then 'κάρτα' else 'κάρτες' end)); end if;
  if expiring > 0 then w := array_append(w, format('%s %s λήγουν στο τέλος της σεζόν', expiring, case when expiring = 1 then 'συμβόλαιο' else 'συμβόλαια' end)); end if;
  return format('Ελεύθερα: %s', eur) || case when array_length(w, 1) > 0 then ' Προσοχή: ' || array_to_string(w, ' · ') || case when right(w[array_length(w, 1)], 1) = '.' then '' else '.' end else ' Όλα εντός πλάνου.' end;
end $function$;

CREATE OR REPLACE FUNCTION public.efel_finance_reports()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; n int := 0;
begin
  for r in select cm.user_id, cm.club_id from club_managers cm join clubs c on c.id = cm.club_id where cm.ended_at is null and not c.is_auto loop
    perform efel_notify(r.user_id, 'board', 'Οικονομική αναφορά διοίκησης', efel_finance_report(r.club_id), '#club', 'fin:' || to_char(current_date, 'IYYY-IW'));
    n := n + 1;
  end loop;
  return n;
end $function$;

revoke execute on function public.efel_nudge_inactive(), public.efel_finance_reports(), public.efel_finance_report(integer) from public, anon, authenticated;
revoke execute on function public.efel_match_statement(integer, text) from public, anon;
grant execute on function public.efel_match_statement(integer, text) to authenticated;

-- Χρονοπρογραμματισμός (UTC): υπενθύμιση κάθε μέρα 16:05 (18:05 Αθήνα), αναφορά κάθε Δευτέρα 08:10 (10:10 Αθήνα).
do $c$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.schedule('efel-nudge', '5 16 * * *', 'select public.efel_nudge_inactive()');
    perform cron.schedule('efel-finance-report', '10 8 * * 1', 'select public.efel_finance_reports()');
  end if;
end $c$;
