-- efel-prod97 (αποφάσεις Billy 30/11):
-- 1) Αγώνας και φιλικό δεν δηλώνονται χωρίς screenshot.
-- 2) Συνομιλία όλων των managers + «τελευταία φορά ενεργός».
-- 3) Ειδοποιήσεις: λίστα μέσα στην εφαρμογή + push στο κινητό (Edge Function push-send μέσω pg_net).
--    Τα κλειδιά VAPID και το κοινό μυστικό ζουν στο Vault (efel_push_url, efel_push_key, efel_vapid_public, efel_vapid_private,
--    efel_vapid_subject). Μπαίνουν χωριστά με vault.create_secret, ποτέ στο repo.

create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------------- 1) screenshot
CREATE OR REPLACE FUNCTION public.efel_report_score(p_match integer, p_hg integer, p_ag integer, p_proof text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); m matches; opp int; bad text; proof text;
begin
  select * into m from matches where id = p_match for update;
  if c not in (m.home, m.away) then raise exception 'Δεν είναι δικός σου αγώνας.'; end if;
  if m.status not in ('open','disputed') then raise exception 'Το σκορ έχει ήδη δηλωθεί.'; end if;
  opp := case when m.home = c then m.away else m.home end;
  if not efel_human_club(opp) and not exists (
       select 1 from club_managers cm where cm.club_id = opp
          and cm.started_at::date <= efel_md_date(m.md) and coalesce(cm.ended_at::date, 'infinity'::date) >= efel_md_date(m.md)) then
    raise exception 'Ο αντίπαλος σύλλογος δεν είχε manager: ο αγώνας θα κριθεί από τη διοργάνωση (προσομοίωση από τα ρόστερ).';
  end if;
  if p_hg < 0 or p_ag < 0 or p_hg > 30 or p_ag > 30 then raise exception 'Μη έγκυρο σκορ.'; end if;
  proof := coalesce(p_proof, m.proof_url);
  if proof is null or proof !~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/proofs/' then
    raise exception 'Χωρίς screenshot του τελικού σκορ η δήλωση δεν γίνεται δεκτή. Ανέβασε την εικόνα και ξαναδοκίμασε.';
  end if;
  bad := efel_lineup_inactive(c);
  if bad is not null then
    raise exception 'Στην αποστολή σου υπάρχουν κάρτες χωρίς ενεργοποίηση (%). Ενεργοποίησέ τες ή βγάλε τες από την ομάδα και ξαναδοκίμασε.', bad;
  end if;
  update matches set hg = p_hg, ag = p_ag, status = 'reported', reported_by = c, proof_url = proof, updated_at = now() where id = p_match;
  perform efel_log('report_score', jsonb_build_object('match', p_match, 'hg', p_hg, 'ag', p_ag));
end $function$;

CREATE OR REPLACE FUNCTION public.efel_friendly_report(p_id integer, p_hg integer, p_ag integer, p_proof text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c int := efel_require_club(); f friendlies; proof text;
begin
  select * into f from friendlies where id = p_id for update;
  if not found or c not in (f.home, f.away) then raise exception 'Δεν είναι δικό σου φιλικό.'; end if;
  if f.status not in ('scheduled','disputed') then raise exception 'Δήλωσε σκορ αφού συμφωνηθεί ώρα και παιχτεί το φιλικό.'; end if;
  if f.status = 'scheduled' and (f.time_agreed is null or f.time_agreed > now()) then
    raise exception 'Το φιλικό δεν έχει παιχτεί ακόμα: δήλωσε σκορ μετά τις %.', to_char(f.time_agreed at time zone 'Europe/Athens', 'DD/MM HH24:MI'); end if;
  if p_hg is null or p_ag is null or p_hg < 0 or p_ag < 0 or p_hg > 30 or p_ag > 30 then raise exception 'Μη έγκυρο σκορ.'; end if;
  proof := coalesce(p_proof, f.proof_url);
  if proof is null or proof !~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/proofs/' then
    raise exception 'Χωρίς screenshot του τελικού σκορ η δήλωση δεν γίνεται δεκτή. Ανέβασε την εικόνα και ξαναδοκίμασε.';
  end if;
  update friendlies set hg = p_hg, ag = p_ag, reported_by = c, status = 'reported', proof_url = proof, updated_at = now() where id = p_id;
end $function$;


-- Οι παλιές εκδόσεις χωρίς screenshot μένουν μόνο για παλιές σελίδες στην cache: απορρίπτουν.
CREATE OR REPLACE FUNCTION public.efel_report_score(p_match integer, p_hg integer, p_ag integer)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$ begin perform efel_report_score(p_match, p_hg, p_ag, null::text); end $function$;
CREATE OR REPLACE FUNCTION public.efel_friendly_report(p_id integer, p_hg integer, p_ag integer)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$ begin perform efel_friendly_report(p_id, p_hg, p_ag, null::text); end $function$;

-- ---------------------------------------------------------------- 2) συνομιλία
alter table public.profiles add column if not exists last_seen timestamptz;

create table if not exists public.league_chat (
  id bigserial primary key,
  user_id uuid not null,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now(),
  deleted boolean not null default false
);
create index if not exists league_chat_created on public.league_chat (created_at desc);
alter table public.league_chat enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'league_chat_read') then
  create policy league_chat_read on public.league_chat for select to authenticated using (not deleted);
end if; end $p$;
revoke insert, update, delete on public.league_chat from anon, authenticated;

CREATE OR REPLACE FUNCTION public.efel_chat_send(p_body text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare b text := btrim(coalesce(p_body, '')); n int; id bigint;
begin
  if auth.uid() is null then raise exception 'Συνδέσου για να γράψεις.'; end if;
  if efel_my_club() is null and not efel_is_admin() then raise exception 'Γράφουν οι managers και η διοργάνωση.'; end if;
  if exists (select 1 from profiles where id = auth.uid() and banned) then raise exception 'Ο λογαριασμός σου είναι σε αποκλεισμό.'; end if;
  if b = '' then raise exception 'Γράψε ένα μήνυμα.'; end if;
  if char_length(b) > 500 then raise exception 'Έως 500 χαρακτήρες.'; end if;
  select count(*) into n from league_chat where user_id = auth.uid() and created_at > now() - interval '30 seconds';
  if n >= 5 then raise exception 'Πολλά μηνύματα μαζί: περίμενε λίγα δευτερόλεπτα.'; end if;
  insert into league_chat(user_id, body) values (auth.uid(), b) returning league_chat.id into id;
  update profiles set last_seen = now() where profiles.id = auth.uid();
  return id;
end $function$;

CREATE OR REPLACE FUNCTION public.efel_chat_delete(p_id bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  update league_chat set deleted = true where id = p_id and (user_id = auth.uid() or efel_is_admin());
  if not found then raise exception 'Δεν μπορείς να σβήσεις αυτό το μήνυμα.'; end if;
end $function$;

CREATE OR REPLACE FUNCTION public.efel_seen()
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  update profiles set last_seen = now() where id = auth.uid() and (last_seen is null or last_seen < now() - interval '2 minutes') $function$;

-- ---------------------------------------------------------------- 3) ειδοποιήσεις
create table if not exists public.notifications (
  id bigserial primary key,
  user_id uuid not null,
  kind text not null,
  title text not null,
  body text,
  url text,
  ref text,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  pushed_at timestamptz
);
create index if not exists notifications_user on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'notifications_own') then
  create policy notifications_own on public.notifications for select to authenticated using (user_id = (select auth.uid()));
end if; end $p$;
revoke insert, update, delete on public.notifications from anon, authenticated;

create table if not exists public.push_subscriptions (
  id bigserial primary key,
  user_id uuid not null,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  ua text,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'push_own') then
  create policy push_own on public.push_subscriptions for select to authenticated using (user_id = (select auth.uid()));
end if; end $p$;
revoke insert, update, delete on public.push_subscriptions from anon, authenticated;

CREATE OR REPLACE FUNCTION public.efel_push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_ua text DEFAULT NULL)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then raise exception 'Συνδέσου πρώτα.'; end if;
  if p_endpoint !~ '^https://' or char_length(p_endpoint) > 1000 then raise exception 'Μη έγκυρη συνδρομή.'; end if;
  insert into push_subscriptions(user_id, endpoint, p256dh, auth, ua) values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(p_ua, 200))
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, ua = excluded.ua;
end $function$;

CREATE OR REPLACE FUNCTION public.efel_push_unsubscribe(p_endpoint text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ delete from push_subscriptions where endpoint = p_endpoint and user_id = auth.uid() $function$;

CREATE OR REPLACE FUNCTION public.efel_notifications_read(p_id bigint DEFAULT NULL)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  update notifications set read_at = now() where user_id = auth.uid() and read_at is null and (p_id is null or id = p_id) $function$;

-- Για την Edge Function (service_role): κλειδιά από το Vault.
CREATE OR REPLACE FUNCTION public.efel_push_config()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_object_agg(name, decrypted_secret) from vault.decrypted_secrets
   where name in ('efel_push_key','efel_vapid_public','efel_vapid_private','efel_vapid_subject') $function$;

-- Το δημόσιο κλειδί VAPID το χρειάζεται ο browser για να γραφτεί.
CREATE OR REPLACE FUNCTION public.efel_vapid_public()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select decrypted_secret from vault.decrypted_secrets where name = 'efel_vapid_public' $function$;

-- Μία ειδοποίηση σε έναν χρήστη (χωρίς διπλή, αν δοθεί ref).
CREATE OR REPLACE FUNCTION public.efel_notify(p_user uuid, p_kind text, p_title text, p_body text, p_url text, p_ref text DEFAULT NULL)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if p_user is null then return; end if;
  if p_ref is not null and exists (select 1 from notifications where user_id = p_user and kind = p_kind and ref = p_ref) then return; end if;
  insert into notifications(user_id, kind, title, body, url, ref) values (p_user, p_kind, left(p_title, 120), left(p_body, 300), p_url, p_ref);
end $function$;

-- Στους managers των συλλόγων, εκτός από αυτόν που έκανε την ενέργεια.
CREATE OR REPLACE FUNCTION public.efel_notify_clubs(p_clubs integer[], p_kind text, p_title text, p_body text, p_url text, p_ref text DEFAULT NULL)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare u uuid;
begin
  for u in select distinct cm.user_id from club_managers cm where cm.club_id = any(p_clubs) and cm.ended_at is null
             and cm.user_id is distinct from auth.uid() loop
    perform efel_notify(u, p_kind, p_title, p_body, p_url, p_ref);
  end loop;
end $function$;

CREATE OR REPLACE FUNCTION public.efel_notify_all(p_kind text, p_title text, p_body text, p_url text, p_ref text DEFAULT NULL)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare u uuid;
begin
  for u in select distinct cm.user_id from club_managers cm where cm.ended_at is null loop
    perform efel_notify(u, p_kind, p_title, p_body, p_url, p_ref);
  end loop;
end $function$;

-- push: κάθε νέα ειδοποίηση πάει στην Edge Function, αν ο χρήστης έχει γραφτεί.
CREATE OR REPLACE FUNCTION public.efel_trg_notification_push()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare u text; k text;
begin
  if not exists (select 1 from push_subscriptions where user_id = new.user_id) then return new; end if;
  select decrypted_secret into u from vault.decrypted_secrets where name = 'efel_push_url';
  select decrypted_secret into k from vault.decrypted_secrets where name = 'efel_push_key';
  if u is null or k is null then return new; end if;
  begin
    perform net.http_post(url := u, body := jsonb_build_object('id', new.id),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-efel-key', k), timeout_milliseconds := 8000);
  exception when others then raise warning 'push: %', sqlerrm;
  end;
  return new;
end $function$;
create or replace trigger notification_push after insert on public.notifications for each row execute function public.efel_trg_notification_push();

-- Αγώνες ανθρώπινης λίγκας
CREATE OR REPLACE FUNCTION public.efel_trg_match_notify()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare hn text; an text; t text; cl int[];
begin
  if not exists (select 1 from leagues where id = new.league_id and kind = 'human') then return new; end if;
  select name into hn from clubs where id = new.home; select name into an from clubs where id = new.away;
  t := format('%s – %s (%sη αγωνιστική)', hn, an, new.md); cl := array[new.home, new.away];
  if new.status = 'reported' and old.status is distinct from 'reported' then
    perform efel_notify_clubs(cl, 'match', format('Δηλώθηκε σκορ: %s %s-%s %s', hn, new.hg, new.ag, an),
      'Δες το screenshot και επιβεβαίωσε, ή πάτα «Λάθος σκορ».', '#matches');
  elsif new.status = 'disputed' and old.status is distinct from 'disputed' then
    perform efel_notify_clubs(cl, 'match', 'Διαφωνία στο σκορ', t || ': ο αντίπαλος διαφωνεί. Δηλώστε ξανά το σωστό σκορ.', '#matches');
  elsif new.status = 'final' and old.status is distinct from 'final' and auth.uid() is not null then
    perform efel_notify_clubs(cl, 'match', format('Τελικό: %s %s-%s %s', hn, new.hg, new.ag, an), 'Το αποτέλεσμα μπήκε στη βαθμολογία.', '#matches');
  elsif new.time_agreed is not null and old.time_agreed is distinct from new.time_agreed then
    perform efel_notify_clubs(cl, 'match', 'Κλείστηκε ώρα αγώνα', t || ' · ' || to_char(new.time_agreed at time zone 'Europe/Athens', 'DD/MM HH24:MI'), '#matches');
  elsif new.time_proposed is not null and old.time_proposed is distinct from new.time_proposed then
    perform efel_notify_clubs(cl, 'match', 'Πρόταση ώρας αγώνα', t || ' · ' || to_char(new.time_proposed at time zone 'Europe/Athens', 'DD/MM HH24:MI') || '. Αποδέξου ή πρότεινε άλλη.', '#matches');
  end if;
  return new;
exception when others then raise warning 'notify match: %', sqlerrm; return new;
end $function$;
create or replace trigger match_notify after update on public.matches for each row execute function public.efel_trg_match_notify();

-- Προτάσεις μεταγραφών
CREATE OR REPLACE FUNCTION public.efel_trg_offer_notify()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare p text; fc text; w text;
begin
  select name into p from players where id = new.player_id; select name into fc from clubs where id = new.from_club;
  if tg_op = 'INSERT' then
    if new.status = 'open' then
      perform efel_notify_clubs(array[coalesce(new.turn, new.to_club)], 'offer', format('Νέα πρόταση για τον %s', p), format('Από %s. Απάντησε στις Μεταγραφές.', fc), '#transfers');
    end if;
    return new;
  end if;
  if new.status = 'open' and old.status = 'open' and new.turn is distinct from old.turn then
    perform efel_notify_clubs(array[new.turn], 'offer', format('Αντιπρόταση για τον %s', p), 'Σε περιμένει απάντηση στις Μεταγραφές.', '#transfers');
  elsif new.status is distinct from old.status and new.status in ('accepted','agreed','rejected','expired','cancelled','invalid') then
    w := case new.status when 'accepted' then 'Ολοκληρώθηκε' when 'agreed' then 'Προσυμφωνία: ολοκληρώνεται με το άνοιγμα της μεταγραφικής'
           when 'rejected' then 'Απορρίφθηκε' when 'expired' then 'Έληξε χωρίς απάντηση' when 'cancelled' then 'Αποσύρθηκε' else 'Ακυρώθηκε' end;
    perform efel_notify_clubs(array[new.from_club, new.to_club], 'offer', format('Πρόταση για τον %s: %s', p, lower(w)), w || '.', '#transfers');
  end if;
  return new;
exception when others then raise warning 'notify offer: %', sqlerrm; return new;
end $function$;
create or replace trigger offer_notify after insert or update on public.offers for each row execute function public.efel_trg_offer_notify();

-- Φιλικά
CREATE OR REPLACE FUNCTION public.efel_trg_friendly_notify()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare hn text; an text; t text; cl int[];
begin
  select name into hn from clubs where id = new.home; select name into an from clubs where id = new.away;
  t := format('Φιλικό %s – %s', hn, an); cl := array[new.home, new.away];
  if tg_op = 'INSERT' then
    perform efel_notify_clubs(cl, 'friendly', 'Πρόσκληση σε φιλικό', t || ': διάλεξε ώρα στο Ημερολόγιο.', '#calendar');
  elsif new.status is distinct from old.status then
    if new.status = 'scheduled' then
      perform efel_notify_clubs(cl, 'friendly', 'Κλείστηκε φιλικό', t || coalesce(' · ' || to_char(new.time_agreed at time zone 'Europe/Athens', 'DD/MM HH24:MI'), ''), '#calendar');
    elsif new.status = 'reported' then
      perform efel_notify_clubs(cl, 'friendly', format('Σκορ φιλικού: %s %s-%s %s', hn, new.hg, new.ag, an), 'Δες το screenshot και επιβεβαίωσε.', '#calendar');
    elsif new.status = 'disputed' then
      perform efel_notify_clubs(cl, 'friendly', 'Διαφωνία σε φιλικό', t || ': δηλώστε ξανά το σωστό σκορ.', '#calendar');
    elsif new.status = 'cancelled' then
      perform efel_notify_clubs(cl, 'friendly', 'Ακυρώθηκε φιλικό', t, '#calendar');
    elsif new.status = 'final' then
      perform efel_notify_clubs(cl, 'friendly', format('Φιλικό: %s %s-%s %s', hn, new.hg, new.ag, an), 'Τα έσοδα μπήκαν στο ταμείο.', '#calendar');
    end if;
  end if;
  return new;
exception when others then raise warning 'notify friendly: %', sqlerrm; return new;
end $function$;
create or replace trigger friendly_notify after insert or update on public.friendlies for each row execute function public.efel_trg_friendly_notify();

-- Ιδιωτικά μηνύματα
CREATE OR REPLACE FUNCTION public.efel_trg_message_notify()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform efel_notify(new.recipient, 'message', format('Μήνυμα από %s', coalesce((select display_name from profiles where id = new.sender), 'manager')),
    left(new.body, 140), '#msg:' || new.sender);
  return new;
exception when others then raise warning 'notify message: %', sqlerrm; return new;
end $function$;
create or replace trigger message_notify after insert on public.manager_messages for each row execute function public.efel_trg_message_notify();

-- Ειδήσεις για όλους: μεταγραφική, τέλος σεζόν, ανακοινώσεις διοργάνωσης και ρυθμός λίγκας.
CREATE OR REPLACE FUNCTION public.efel_trg_news_notify()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare p jsonb := new.payload; txt text := new.payload->>'text';
begin
  if new.type = 'window' then
    perform efel_notify_all('league', case when (p->>'open')::boolean then 'Άνοιξε η μεταγραφική' else 'Έκλεισε η μεταγραφική' end,
      case when (p->>'open')::boolean then 'Ελεύθεροι στη βασική τιμή και προτάσεις μεταξύ managers.' else 'Οι προτάσεις που κλείνουν τώρα γίνονται προσυμφωνίες.' end, '#market');
  elsif new.type = 'season_end' and exists (select 1 from leagues where id = (p->>'league')::int and kind = 'human') then
    perform efel_notify_all('league', format('Τέλος σεζόν %s', p->>'season'),
      format('Πρωταθλήτρια η %s. Τα έπαθλα μπήκαν στα ταμεία.', (select name from clubs where id = (p->>'champion')::int)), '#paper');
  elsif new.type = 'note' and (coalesce((p->>'broadcast')::boolean, false) or txt like 'Όλοι οι managers%') then
    perform efel_notify_all('league', 'EFEL', txt, '#paper');
  end if;
  return new;
exception when others then raise warning 'notify news: %', sqlerrm; return new;
end $function$;
create or replace trigger news_notify after insert on public.news for each row execute function public.efel_trg_news_notify();

CREATE OR REPLACE FUNCTION public.efel_admin_note(p_text text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  perform efel_news('note', jsonb_build_object('text', left(p_text, 500), 'broadcast', true));
end $function$;

-- Υπενθυμίσεις (από τον χρόνο): ενεργοποίηση που λήγει σε 12 ώρες, και ο τελευταίος που λείπει από τον ρυθμό λίγκας.
CREATE OR REPLACE FUNCTION public.efel_reminders()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; k int := 0; st jsonb;
begin
  for r in select ro.club_id, ro.player_id, ro.activation_deadline, p.name from roster ro join players p on p.id = ro.player_id
            where ro.activation = 'pending' and ro.activation_deadline between now() and now() + interval '12 hours' loop
    perform efel_notify_clubs(array[r.club_id], 'activation', format('Ενεργοποίησε τον %s', r.name),
      'Η προθεσμία λήγει ' || to_char(r.activation_deadline at time zone 'Europe/Athens', 'DD/MM HH24:MI') || '. Χωρίς ενεργοποίηση δεν παίζει.', '#club',
      r.player_id::text || ':' || to_char(r.activation_deadline, 'YYYYMMDDHH24'));
    k := k + 1;
  end loop;
  st := efel_pace_check();
  if st->>'stage' is not null and (st->>'need')::int >= 2 and (st->>'votes')::int = (st->>'need')::int - 1 then
    for r in select (x->>'club')::int club from jsonb_array_elements(st->'clubs') x where not ((x->>'voted')::boolean and (x->>'ready')::boolean) loop
      perform efel_notify_clubs(array[r.club], 'pace', 'Σε περιμένουν όλοι',
        format('%s/%s managers πάτησαν «%s». Λείπεις μόνο εσύ.', st->>'votes', st->>'need', st->>'label'), '#home', st->>'key');
    end loop;
  end if;
  return k;
end $function$;

-- Ο χρόνος τρέχει και τις υπενθυμίσεις.
do $$ begin
  if not exists (select 1 from cron.job where jobname = 'efel-reminders') then
    perform cron.schedule('efel-reminders', '7,37 * * * *', 'select public.efel_reminders()');
  end if;
exception when others then raise warning 'cron: %', sqlerrm;
end $$;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'league_chat') then
      alter publication supabase_realtime add table public.league_chat; end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'notifications') then
      alter publication supabase_realtime add table public.notifications; end if;
  end if;
end $$;

revoke execute on function public.efel_push_config(), public.efel_notify(uuid, text, text, text, text, text),
  public.efel_notify_clubs(integer[], text, text, text, text, text), public.efel_notify_all(text, text, text, text, text),
  public.efel_reminders() from public, anon, authenticated;
grant execute on function public.efel_push_config() to service_role;
revoke execute on function public.efel_chat_send(text), public.efel_chat_delete(bigint), public.efel_seen(), public.efel_vapid_public(),
  public.efel_push_subscribe(text, text, text, text), public.efel_push_unsubscribe(text), public.efel_notifications_read(bigint),
  public.efel_report_score(integer, integer, integer, text), public.efel_friendly_report(integer, integer, integer, text) from public, anon;
grant execute on function public.efel_chat_send(text), public.efel_chat_delete(bigint), public.efel_seen(), public.efel_vapid_public(),
  public.efel_push_subscribe(text, text, text, text), public.efel_push_unsubscribe(text), public.efel_notifications_read(bigint),
  public.efel_report_score(integer, integer, integer, text), public.efel_friendly_report(integer, integer, integer, text) to authenticated;
