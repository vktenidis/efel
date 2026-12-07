-- efel-prod179 (απόφαση Billy 6/12): κανένας διπλός σύλλογος ανάμεσα σε αυτόματους και ανθρώπους.
-- 1. Ο κατάλογος ομάδων (assets/crests/clubs.json) μπαίνει και στη βάση (club_catalogue), με «επίπεδο» (tier 1 μεγάλες, 2 μεσαίες, 3 οι υπόλοιπες).
-- 2. Όταν ένας manager παίρνει ομάδα που έχει αυτόματος σύλλογος, ο αυτόματος παίρνει αμέσως άλλη ελεύθερη ομάδα
--    (πρώτα ίδιο πρωτάθλημα του καταλόγου και ίδιο επίπεδο). Αλλάζουν μόνο όνομα/συντομογραφία/χρώμα/σήμα: id, λίγκα, πρόγραμμα, ρόστερ ίδια.
-- 3. Αυτόματος σύλλογος δεν παίρνει ποτέ ομάδα που έχει manager (efel_admin_identities / «Τυχαία ταυτότητα»).
-- 4. Στο τέλος διορθώνονται τα σημερινά διπλά (Panathinaikos, PAOK).
-- Χωρίς DROP. Αν αλλάξει το clubs.json, ξαναγεννιέται το insert (tools: βλ. WORKLOG 6/12).

create table if not exists public.club_catalogue (
  slug text primary key,
  league text not null,
  name text not null,
  abbr text not null,
  color text not null,
  crest text not null,
  tier smallint not null default 3,
  sort int not null default 0
);
alter table public.club_catalogue enable row level security;
do $p$ begin
  if not exists (select 1 from pg_policies where tablename = 'club_catalogue' and policyname = 'club_catalogue_read') then
    create policy club_catalogue_read on public.club_catalogue for select to authenticated using (true);
  end if;
end $p$;
revoke all on public.club_catalogue from public, anon;
revoke insert, update, delete, truncate on public.club_catalogue from authenticated;
grant select on public.club_catalogue to authenticated;

insert into public.club_catalogue(slug, league, name, abbr, color, crest, tier, sort) values
('afc-bournemouth','Premier League','AFC Bournemouth','BOU','#d01010','assets/crests/premier-league/afc-bournemouth.png',3,1),
('arsenal-fc','Premier League','Arsenal FC','ARS','#d01010','assets/crests/premier-league/arsenal-fc.png',1,2),
('aston-villa','Premier League','Aston Villa','AVL','#90b0f0','assets/crests/premier-league/aston-villa.png',2,3),
('brentford-fc','Premier League','Brentford FC','BRE','#f01010','assets/crests/premier-league/brentford-fc.png',3,4),
('brighton-hove-albion','Premier League','Brighton & Hove Albion','BHA','#1050b0','assets/crests/premier-league/brighton-hove-albion.png',3,5),
('chelsea-fc','Premier League','Chelsea FC','CHE','#101090','assets/crests/premier-league/chelsea-fc.png',1,6),
('coventry-city','Premier League','Coventry City','COV','#d03030','assets/crests/premier-league/coventry-city.png',3,7),
('crystal-palace','Premier League','Crystal Palace','CRY','#105090','assets/crests/premier-league/crystal-palace.png',3,8),
('everton-fc','Premier League','Everton FC','EVE','#305090','assets/crests/premier-league/everton-fc.png',2,9),
('fulham-fc','Premier League','Fulham FC','FUL','#d01010','assets/crests/premier-league/fulham-fc.png',3,10),
('hull-city','Premier League','Hull City','HUL','#f09010','assets/crests/premier-league/hull-city.png',3,11),
('ipswich-town','Premier League','Ipswich Town','IPS','#3070b0','assets/crests/premier-league/ipswich-town.png',3,12),
('leeds-united','Premier League','Leeds United','LEE','#f0d010','assets/crests/premier-league/leeds-united.png',3,13),
('liverpool-fc','Premier League','Liverpool FC','LIV','#f01030','assets/crests/premier-league/liverpool-fc.png',1,14),
('manchester-city','Premier League','Manchester City','MCI','#103070','assets/crests/premier-league/manchester-city.png',1,15),
('manchester-united','Premier League','Manchester United','MUN','#d01010','assets/crests/premier-league/manchester-united.png',1,16),
('newcastle-united','Premier League','Newcastle United','NEW','#10b0f0','assets/crests/premier-league/newcastle-united.png',1,17),
('nottingham-forest','Premier League','Nottingham Forest','NFO','#f01010','assets/crests/premier-league/nottingham-forest.png',3,18),
('sunderland-afc','Premier League','Sunderland AFC','SUN','#f01030','assets/crests/premier-league/sunderland-afc.png',3,19),
('tottenham-hotspur','Premier League','Tottenham Hotspur','TOT','#555555','assets/crests/premier-league/tottenham-hotspur-light.png',1,20),
('athletic-bilbao','LaLiga','Athletic Bilbao','ATH','#f01010','assets/crests/laliga/athletic-bilbao.png',2,21),
('atletico-de-madrid','LaLiga','Atlético de Madrid','ATM','#101070','assets/crests/laliga/atletico-de-madrid.png',1,22),
('ca-osasuna','LaLiga','CA Osasuna','OSA','#909010','assets/crests/laliga/ca-osasuna.png',3,23),
('celta-de-vigo','LaLiga','Celta de Vigo','CEL','#f03050','assets/crests/laliga/celta-de-vigo.png',3,24),
('deportivo-a-coruna','LaLiga','Deportivo A Coruña','DEP','#901070','assets/crests/laliga/deportivo-a-coruna.png',3,25),
('deportivo-alaves','LaLiga','Deportivo Alavés','ALA','#1030b0','assets/crests/laliga/deportivo-alaves.png',3,26),
('elche-cf','LaLiga','Elche CF','ELC','#f0d070','assets/crests/laliga/elche-cf.png',3,27),
('fc-barcelona','LaLiga','FC Barcelona','BAR','#f0b010','assets/crests/laliga/fc-barcelona.png',1,28),
('getafe-cf','LaLiga','Getafe CF','GET','#105090','assets/crests/laliga/getafe-cf.png',3,29),
('levante-ud','LaLiga','Levante UD','LEV','#b01030','assets/crests/laliga/levante-ud.png',3,30),
('malaga-cf','LaLiga','Málaga CF','MAL','#3070b0','assets/crests/laliga/malaga-cf.png',3,31),
('racing-santander','LaLiga','Racing Santander','RAC','#309030','assets/crests/laliga/racing-santander.png',3,32),
('rayo-vallecano','LaLiga','Rayo Vallecano','RAY','#f0b030','assets/crests/laliga/rayo-vallecano.png',3,33),
('rcd-espanyol-barcelona','LaLiga','RCD Espanyol Barcelona','ESP','#f01010','assets/crests/laliga/rcd-espanyol-barcelona.png',3,34),
('real-betis-balompie','LaLiga','Real Betis Balompié','BET','#109030','assets/crests/laliga/real-betis-balompie.png',2,35),
('real-madrid','LaLiga','Real Madrid','RMA','#f0b010','assets/crests/laliga/real-madrid.png',1,36),
('real-sociedad','LaLiga','Real Sociedad','RSO','#1070b0','assets/crests/laliga/real-sociedad.png',2,37),
('sevilla-fc','LaLiga','Sevilla FC','SEV','#d01030','assets/crests/laliga/sevilla-fc.png',2,38),
('valencia-cf','LaLiga','Valencia CF','VAL','#f0d010','assets/crests/laliga/valencia-cf.png',2,39),
('villarreal-cf','LaLiga','Villarreal CF','VIL','#105090','assets/crests/laliga/villarreal-cf.png',2,40),
('ac-milan','Serie A','AC Milan','MIL','#f01030','assets/crests/serie-a/ac-milan.png',1,41),
('ac-monza','Serie A','AC Monza','MON','#f01030','assets/crests/serie-a/ac-monza.png',3,42),
('acf-fiorentina','Serie A','ACF Fiorentina','FIO','#703090','assets/crests/serie-a/acf-fiorentina.png',2,43),
('as-roma','Serie A','AS Roma','ROM','#901030','assets/crests/serie-a/as-roma.png',2,44),
('atalanta-bc','Serie A','Atalanta BC','ATA','#1070b0','assets/crests/serie-a/atalanta-bc.png',2,45),
('bologna-fc-1909','Serie A','Bologna FC 1909','BOL','#b01030','assets/crests/serie-a/bologna-fc-1909.png',3,46),
('cagliari-calcio','Serie A','Cagliari Calcio','CAG','#b01030','assets/crests/serie-a/cagliari-calcio.png',3,47),
('como-1907','Serie A','Como 1907','COM','#105070','assets/crests/serie-a/como-1907.png',3,48),
('frosinone-calcio','Serie A','Frosinone Calcio','FRO','#105090','assets/crests/serie-a/frosinone-calcio.png',3,49),
('genoa-cfc','Serie A','Genoa CFC','GEN','#b01010','assets/crests/serie-a/genoa-cfc.png',3,50),
('inter-milan','Serie A','Inter Milan','INT','#1010b0','assets/crests/serie-a/inter-milan.png',1,51),
('juventus-fc','Serie A','Juventus FC','JUV','#555555','assets/crests/serie-a/juventus-fc-light.png',1,52),
('parma-calcio-1913','Serie A','Parma Calcio 1913','PAR','#305090','assets/crests/serie-a/parma-calcio-1913.png',3,53),
('ss-lazio','Serie A','SS Lazio','LAZ','#d0b030','assets/crests/serie-a/ss-lazio.png',2,54),
('ssc-napoli','Serie A','SSC Napoli','NAP','#10b0f0','assets/crests/serie-a/ssc-napoli.png',1,55),
('torino-fc','Serie A','Torino FC','TOR','#901010','assets/crests/serie-a/torino-fc.png',3,56),
('udinese-calcio','Serie A','Udinese Calcio','UDI','#b09050','assets/crests/serie-a/udinese-calcio.png',3,57),
('us-lecce','Serie A','US Lecce','LEC','#d09070','assets/crests/serie-a/us-lecce.png',3,58),
('us-sassuolo','Serie A','US Sassuolo','SAS','#10b050','assets/crests/serie-a/us-sassuolo.png',3,59),
('venezia-fc','Serie A','Venezia FC','VEN','#f07010','assets/crests/serie-a/venezia-fc.png',3,60),
('1-fc-koln','Bundesliga','1.FC Köln','KOE','#f01030','assets/crests/bundesliga/1-fc-koln.png',3,61),
('1-fc-union-berlin','Bundesliga','1.FC Union Berlin','FCU','#d01010','assets/crests/bundesliga/1-fc-union-berlin.png',3,62),
('1-fsv-mainz-05','Bundesliga','1.FSV Mainz 05','M05','#d01010','assets/crests/bundesliga/1-fsv-mainz-05.png',3,63),
('bayer-04-leverkusen','Bundesliga','Bayer 04 Leverkusen','B04','#f01010','assets/crests/bundesliga/bayer-04-leverkusen.png',1,64),
('bayern-munich','Bundesliga','Bayern Munich','FCB','#f01030','assets/crests/bundesliga/bayern-munich.png',1,65),
('borussia-dortmund','Bundesliga','Borussia Dortmund','BVB','#f0f010','assets/crests/bundesliga/borussia-dortmund.png',1,66),
('borussia-monchengladbach','Bundesliga','Borussia Mönchengladbach','BMG','#555555','assets/crests/bundesliga/borussia-monchengladbach.png',2,67),
('eintracht-frankfurt','Bundesliga','Eintracht Frankfurt','SGE','#d01010','assets/crests/bundesliga/eintracht-frankfurt.png',2,68),
('fc-augsburg','Bundesliga','FC Augsburg','FCA','#d01010','assets/crests/bundesliga/fc-augsburg.png',3,69),
('fc-schalke-04','Bundesliga','FC Schalke 04','S04','#105090','assets/crests/bundesliga/fc-schalke-04.png',2,70),
('hamburger-sv','Bundesliga','Hamburger SV','HSV','#1050b0','assets/crests/bundesliga/hamburger-sv.png',2,71),
('rb-leipzig','Bundesliga','RB Leipzig','RBL','#d01050','assets/crests/bundesliga/rb-leipzig.png',2,72),
('sc-freiburg','Bundesliga','SC Freiburg','SCF','#555555','assets/crests/bundesliga/sc-freiburg.png',3,73),
('sc-paderborn-07','Bundesliga','SC Paderborn 07','SCP','#1050b0','assets/crests/bundesliga/sc-paderborn-07.png',3,74),
('sv-07-elversberg','Bundesliga','SV 07 Elversberg','SVE','#d0b090','assets/crests/bundesliga/sv-07-elversberg.png',3,75),
('sv-werder-bremen','Bundesliga','SV Werder Bremen','SVW','#109050','assets/crests/bundesliga/sv-werder-bremen.png',3,76),
('tsg-1899-hoffenheim','Bundesliga','TSG 1899 Hoffenheim','TSG','#1050b0','assets/crests/bundesliga/tsg-1899-hoffenheim.png',3,77),
('vfb-stuttgart','Bundesliga','VfB Stuttgart','VFB','#d01030','assets/crests/bundesliga/vfb-stuttgart.png',2,78),
('ae-kifisia','Super League Ελλάδας','AE Kifisia','KIF','#303070','assets/crests/super-league-greece/ae-kifisia.png',3,79),
('aek-athens','Super League Ελλάδας','AEK Athens','AEK','#f0d010','assets/crests/super-league-greece/aek-athens.png',1,80),
('aris-thessaloniki','Super League Ελλάδας','Aris Thessaloniki','ARI','#f0d010','assets/crests/super-league-greece/aris-thessaloniki.png',2,81),
('asteras-aktor','Super League Ελλάδας','Asteras Aktor','AST','#103090','assets/crests/super-league-greece/asteras-aktor.png',3,82),
('atromitos-athens','Super League Ελλάδας','Atromitos Athens','ATR','#103070','assets/crests/super-league-greece/atromitos-athens.png',3,83),
('iraklis-thessaloniki','Super League Ελλάδας','Iraklis Thessaloniki','IRA','#103070','assets/crests/super-league-greece/iraklis-thessaloniki.png',3,84),
('kalamata-fc','Super League Ελλάδας','Kalamata FC','KAL','#b0b070','assets/crests/super-league-greece/kalamata-fc.png',3,85),
('levadiakos','Super League Ελλάδας','Levadiakos','LVD','#70b070','assets/crests/super-league-greece/levadiakos.png',3,86),
('ofi-crete','Super League Ελλάδας','OFI Crete','OFI','#555555','assets/crests/super-league-greece/ofi-crete.png',2,87),
('olympiacos-piraeus','Super League Ελλάδας','Olympiacos Piraeus','OLY','#f01030','assets/crests/super-league-greece/olympiacos-piraeus.png',1,88),
('panathinaikos','Super League Ελλάδας','Panathinaikos','PAO','#107030','assets/crests/super-league-greece/panathinaikos.png',1,89),
('panetolikos','Super League Ελλάδας','Panetolikos','PNE','#f0d010','assets/crests/super-league-greece/panetolikos.png',3,90),
('paok-thessaloniki','Super League Ελλάδας','PAOK Thessaloniki','PAOK','#555555','assets/crests/super-league-greece/paok-thessaloniki-light.png',1,91),
('volos-nfc','Super League Ελλάδας','Volos NFC','VOL','#d01010','assets/crests/super-league-greece/volos-nfc.png',3,92),
('kitchee-sc','Λοιπές ομάδες','Kitchee SC','KIT','#212e64','assets/crests/other/kitchee-sc-2.png',3,93),
('omonia-nicosia','Λοιπές ομάδες','Omonoia Nicosia','OMO','#00843d','assets/crests/other/omonia-nicosia.png',2,94),
('athletico-paranaense','Brasileirão','Athletico Paranaense','CAP','#d01a20','assets/crests/brasileirao/athletico-paranaense.png',2,95)

on conflict (slug) do update set league = excluded.league, name = excluded.name, abbr = excluded.abbr, color = excluded.color,
  crest = excluded.crest, tier = excluded.tier, sort = excluded.sort;

-- Κλειδί ονόματος, ίδιο με το catName() της σελίδας: χωρίς τόνους, χωρίς FC/AC/SC…, με τα ίδια ψευδώνυμα.
CREATE OR REPLACE FUNCTION public.efel_club_key(p text)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
declare k text;
begin
  k := lower(translate(coalesce(p, ''),
        'áàâäãåéèêëíìîïóòôöõøúùûüñçÁÀÂÄÃÅÉÈÊËÍÌÎÏÓÒÔÖÕØÚÙÛÜÑÇ',
        'aaaaaaeeeeiiiiooooooouuuuncAAAAAAEEEEIIIIOOOOOOUUUUNC'));
  k := regexp_replace(k, '[^a-z0-9 ]', ' ', 'g');
  select coalesce(string_agg(w, ' ' order by i), '') into k
    from unnest(regexp_split_to_array(btrim(k), '\s+')) with ordinality t(w, i)
   where w <> '' and w not in ('fc','cf','afc','ac','acf','sc','ssc','ss','us','cd','ud','rcd','fk','nfc','bc','cfc');
  return case k
    when 'bayern munchen' then 'bayern munich' when 'inter' then 'inter milan'
    when 'atletico madrid' then 'atletico de madrid' when 'olympiacos' then 'olympiacos piraeus'
    when 'paok' then 'paok thessaloniki' when 'aek' then 'aek athens'
    when 'tottenham' then 'tottenham hotspur' else k end;
end $function$;

-- Ελεύθερη ομάδα του καταλόγου: κανένας σύλλογος δεν έχει το slug ή το όνομά της, κανένα αίτημα σε αναμονή δεν τη ζητά.
-- Προτίμηση: ίδιο πρωτάθλημα καταλόγου, μετά πλησιέστερο επίπεδο, τυχαία μέσα στην ομάδα.
CREATE OR REPLACE FUNCTION public.efel_free_identity(p_league text, p_tier integer)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object('slug', c.slug, 'name', c.name, 'abbr', c.abbr, 'color', c.color, 'crest', c.crest)
    from club_catalogue c
   where not exists (select 1 from clubs k where k.catalogue_slug = c.slug or efel_club_key(k.name) = efel_club_key(c.name))
     and not exists (select 1 from club_requests r where r.status = 'pending' and r.pick->>'slug' = c.slug)
     and efel_pick_valid(jsonb_build_object('slug', c.slug, 'name', c.name, 'abbr', c.abbr, 'color', c.color, 'crest', c.crest)) = ''
   order by (c.league is distinct from p_league)::int * 10 + abs(c.tier - coalesce(p_tier, 2)), random()
   limit 1
$function$;

-- Κάθε αυτόματος σύλλογος με όνομα ή slug ίδιο με σύλλογο manager παίρνει άλλη ελεύθερη ομάδα.
CREATE OR REPLACE FUNCTION public.efel_dedupe_auto_clubs()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a record; ref club_catalogue; pk jsonb; n int := 0;
begin
  for a in
    select c.id, c.name, c.catalogue_slug from clubs c
     where c.is_auto and exists (select 1 from clubs h where not h.is_auto and h.id <> c.id
             and ((c.catalogue_slug is not null and h.catalogue_slug = c.catalogue_slug) or efel_club_key(h.name) = efel_club_key(c.name)))
     order by c.id
  loop
    ref := null;
    select * into ref from club_catalogue
     where slug = a.catalogue_slug or efel_club_key(name) = efel_club_key(a.name)
     order by (slug = a.catalogue_slug) desc nulls last limit 1;
    update clubs set catalogue_slug = null where id = a.id;
    pk := efel_free_identity(ref.league, ref.tier);
    if pk is null then raise exception 'Δεν υπάρχει ελεύθερη ομάδα στον κατάλογο για τον αυτόματο σύλλογο %.', a.name; end if;
    perform efel_apply_identity(a.id, pk);
    perform efel_log('auto_identity_dedupe', jsonb_build_object('club', a.id, 'from', a.name, 'to', pk->>'name', 'slug', pk->>'slug'));
    n := n + 1;
  end loop;
  return n;
end $function$;

-- Εφαρμογή ταυτότητας (ίδια με το 32, με τον κανόνα «κανένας διπλός»)
CREATE OR REPLACE FUNCTION public.efel_apply_identity(p_club integer, p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare e text := efel_pick_valid(p); v_auto boolean;
begin
  if p is null then return; end if;
  if e <> '' then raise exception '%', e; end if;
  select is_auto into v_auto from clubs where id = p_club;
  if not found then raise exception 'Δεν βρέθηκε ο σύλλογος.'; end if;
  if v_auto then
    if exists (select 1 from clubs where id <> p_club and not is_auto
                and (catalogue_slug = p->>'slug' or efel_club_key(name) = efel_club_key(p->>'name'))) then
      raise exception 'Η % ανήκει σε σύλλογο manager. Οι αυτόματοι σύλλογοι δεν παίρνουν ομάδα ανθρώπου.', p->>'name'; end if;
  else
    -- ο manager έχει προτεραιότητα: ο αυτόματος με την ίδια ομάδα την αφήνει και παίρνει άλλη παρακάτω
    update clubs set catalogue_slug = null
     where is_auto and id <> p_club and (catalogue_slug = p->>'slug' or efel_club_key(name) = efel_club_key(p->>'name'));
  end if;
  if exists (select 1 from clubs where catalogue_slug = p->>'slug' and id <> p_club) then
    raise exception 'Η % έχει ήδη επιλεγεί από άλλον σύλλογο.', p->>'name'; end if;
  update clubs set name = btrim(p->>'name'), abbr = p->>'abbr', color = lower(p->>'color'), crest = p->>'crest', catalogue_slug = p->>'slug'
   where id = p_club;
  perform efel_log('club_identity', jsonb_build_object('club', p_club, 'slug', p->>'slug'));
  if not v_auto then perform efel_dedupe_auto_clubs(); end if;
end $function$;

-- Αίτημα με επιλογή ομάδας: «πιασμένη» μόνο αν την έχει άλλος σύλλογος manager (όχι αυτόματος, όχι η ίδια η θέση)
CREATE OR REPLACE FUNCTION public.efel_request_club_pick(p_club integer, p_note text, p_pick jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare e text := efel_pick_valid(p_pick); r text;
begin
  if p_pick is null then raise exception 'Διάλεξε ομάδα.'; end if;
  if e <> '' then raise exception '%', e; end if;
  if exists (select 1 from clubs where not is_auto and id <> p_club
              and (catalogue_slug = p_pick->>'slug' or efel_club_key(name) = efel_club_key(p_pick->>'name'))) then
    raise exception 'Η % έχει ήδη επιλεγεί. Διάλεξε άλλη.', p_pick->>'name'; end if;
  if exists (select 1 from club_requests where status = 'pending' and pick->>'slug' = p_pick->>'slug' and user_id <> auth.uid()) then
    raise exception 'Κάποιος άλλος έχει ήδη ζητήσει την %. Διάλεξε άλλη.', p_pick->>'name'; end if;
  r := efel_request_club(p_club, p_note);
  if r = 'assigned' then perform efel_apply_identity(p_club, p_pick);
  else update club_requests set pick = p_pick where user_id = auth.uid() and status = 'pending'; end if;
  return r;
end $function$;

revoke execute on function public.efel_club_key(text), public.efel_free_identity(text, integer), public.efel_dedupe_auto_clubs() from public, anon, authenticated;
revoke execute on function public.efel_apply_identity(integer, jsonb) from public, anon, authenticated;
revoke execute on function public.efel_request_club_pick(integer, text, jsonb) from public, anon;
grant execute on function public.efel_request_club_pick(integer, text, jsonb) to authenticated;

-- Διόρθωση των σημερινών διπλών
select public.efel_dedupe_auto_clubs();
