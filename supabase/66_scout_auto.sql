-- EFEL · 66 · Αυτόματη έγκριση ανακαλύψεων (Billy 9/12/2026)
-- Αίτημα scouting που περνά όλους τους ελέγχους εγκρίνεται μόνο του όταν περάσουν config.scout_auto_hours ώρες (2),
-- εκτός αν η διοργάνωση το απορρίψει ή το βάλει σε αναμονή. Αν κάτι το εμποδίζει προσωρινά (π.χ. δεν φτάνουν τα ελεύθερα
-- χρήματα), μένει ανοιχτό και ξαναδοκιμάζεται σε κάθε efel_tick· ο manager μαθαίνει τον λόγο μία φορά.
-- Το efel_tick που καλεί το efel_scout_auto() είναι στο 68_health.sql.

alter table public.scout_requests
  add column if not exists auto_note text,
  add column if not exists auto_at timestamptz,
  add column if not exists hold boolean not null default false;

insert into public.config(key, value) values ('scout_auto_hours', '2') on conflict (key) do nothing;

-- ποσά: η βάση κρατά χιλιάδες ευρώ (82000 = €82 εκ., 100 = €100.000)
create or replace function public.efel_eur(n numeric) returns text
 language sql immutable
as $function$
  select case when n is null then null
              when abs(n) >= 1000 then '€' || replace(rtrim(to_char(round(n / 1000.0, 2), 'FM999999990.99'), '.'), '.', ',') || ' εκ.'
              else '€' || replace(to_char(round(n * 1000), 'FM999,999,990'), ',', '.') end $function$;

-- τα μηνύματα των ελέγχων γράφουν «3.500 GP»: στις ειδοποιήσεις γίνονται ευρώ, όπως τα δείχνει η σελίδα
create or replace function public.efel_gp_text(t text) returns text
 language plpgsql immutable
as $function$
declare m text;
begin
  for m in select distinct (regexp_matches(t, '([0-9][0-9.]*) GP', 'g'))[1] loop
    t := replace(t, m || ' GP', efel_eur(replace(m, '.', '')::numeric));
  end loop;
  return replace(t, 'εκ..', 'εκ.');
end $function$;

create or replace function public.efel_scout_auto()
 returns integer
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare r scout_requests; hrs numeric := coalesce((cfg('scout_auto_hours') #>> '{}')::numeric, 0);
        k int := 0; e text; why text; pname text; tail text;
begin
  if hrs <= 0 then return 0; end if;
  for r in select * from scout_requests
            where status = 'pending' and not hold and created_at <= now() - make_interval(secs => hrs * 3600)
            order by created_at, id loop
    why := null; tail := null;
    if r.player_id is null or r.link is null or efel_scout_link_player(r.link) is distinct from r.player_id then
      why := 'Η κάρτα δεν αναγνωρίστηκε από το link: θα τη δει η διοργάνωση.';
    elsif not exists (select 1 from club_managers where club_id = r.club_id and user_id = r.user_id and ended_at is null) then
      why := 'Ο manager που έκανε το αίτημα δεν έχει πια τον σύλλογο.';
    else
      begin
        e := efel_academy_card_check(r.player_id);
        if e <> '' then
          why := e; tail := ' Το αίτημα μένει ανοιχτό: θα το δει η διοργάνωση.';
        else
          perform efel_academy_sign(r.id, r.player_id, null, 'Αυτόματη έγκριση');
          update scout_requests set auto_note = null, auto_at = now() where id = r.id;
          k := k + 1;
        end if;
      exception when others then
        why := sqlerrm; tail := ' Το αίτημα μένει ανοιχτό και ξαναδοκιμάζεται αυτόματα.';
      end;
    end if;
    why := left(efel_gp_text(why), 300);
    if why is not null and why is distinct from r.auto_note then
      update scout_requests set auto_note = why, auto_at = now() where id = r.id;
      select name into pname from players where id = r.player_id;
      if tail is not null then perform efel_notify(r.user_id, 'league', 'Η ανακάλυψη περιμένει',
        left(coalesce(pname || ': ', '') || why || tail, 300),
        '#transfers', 'scoutwait:' || r.id || ':' || md5(why)); end if;
    end if;
  end loop;
  return k;
end $function$;
revoke all on function public.efel_scout_auto() from public, anon, authenticated;

-- Αναμονή: η διοργάνωση σταματά την αυτόματη έγκριση για ένα αίτημα (π.χ. για να διορθώσει πρώτα την αξία της κάρτας).
create or replace function public.efel_admin_scout_hold(p_id integer, p_on boolean)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  update scout_requests set hold = coalesce(p_on, true) where id = p_id and status = 'pending';
  if not found then raise exception 'Το αίτημα δεν είναι πια ανοιχτό.'; end if;
  perform efel_log('scout_hold', jsonb_build_object('id', p_id, 'on', coalesce(p_on, true)));
end $function$;
revoke all on function public.efel_admin_scout_hold(integer, boolean) from public, anon;
grant execute on function public.efel_admin_scout_hold(integer, boolean) to authenticated;

-- Η ειδοποίηση προς τη διοργάνωση λέει πότε θα εγκριθεί μόνο του.
create or replace function public.efel_trg_scout_notify()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare u uuid; hrs numeric := coalesce((cfg('scout_auto_hours') #>> '{}')::numeric, 0); extra text := '';
begin
  if hrs > 0 and new.player_id is not null then
    extra := format(' Αν δεν το απορρίψεις, εγκρίνεται αυτόματα στις %s.',
      to_char((new.created_at + make_interval(secs => hrs * 3600)) at time zone 'Europe/Athens', 'HH24:MI'));
  end if;
  for u in select id from profiles where is_admin loop
    perform efel_notify(u, 'league', 'Νέο αίτημα scouting',
      format('Η %s έστειλε κάρτα για έγκριση.', (select name from clubs where id = new.club_id)) || extra, '#admin', 'scout:' || new.id);
  end loop;
  return new;
exception when others then raise warning 'notify scout: %', sqlerrm; return new;
end $function$;
revoke all on function public.efel_trg_scout_notify() from public, anon, authenticated;
