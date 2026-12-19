-- EFEL · 120 · All-Stars: χωρίς προτάσεις αυτόματων και χωρίς λήξη συμβολαίων (Billy 20/12, 01:00)
-- Συνέχεια του 119. Αθόρυβη αλλαγή (απόφαση Billy): χωρίς είδηση, ειδοποίηση ή άρθρο.
-- 1) efel_auto_market: η κανονική πρόταση αναβάθμισης περνούσε από «c.is_auto or (…)» χωρίς έλεγχο guest_club,
--    οπότε οι αυτόματοι μπορούσαν να ζητήσουν παίκτη της EFEL All-Stars. Τώρα ο σύλλογος της διοργάνωσης δεν είναι στόχος.
-- 2) efel_expire_contracts: οι παίκτες της All-Stars (contract_until 2) δεν λήγουν στο κλείσιμο σεζόν
--    (αλλιώς θα έφευγαν και θα έβγαιναν 27 ειδήσεις «τέλος συμβολαίου»).
-- Οι managers ΚΡΑΤΟΥΝ τις προτάσεις προς την All-Stars και τις ρήτρες από τη 2η σεζόν (απόφαση Billy).
-- ΚΑΝΟΝΑΣ: όποια μελλοντική αλλαγή σε αυτές τις συναρτήσεις κρατά την εξαίρεση του guest_club.

do $do$ declare fn regprocedure; src text; a text; b text; t text[];
begin
  foreach t slice 1 in array array[
    ['efel_auto_market()',
     '       and (c.is_auto or (',
     '       and c.id is distinct from cfg_int(''guest_club'') -- 120
       and (c.is_auto or ('],
    ['efel_expire_contracts(integer)',
     'where ro.contract_until <= sn',
     'where ro.contract_until <= sn and ro.club_id is distinct from cfg_int(''guest_club'') /* 120 */']
  ] loop
    fn := t[1]::regprocedure; a := t[2]; b := t[3];
    src := pg_get_functiondef(fn);
    continue when src like '%-- 120%' or src like '%/* 120 */%';  -- ήδη εφαρμοσμένο
    if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then
      raise exception '120: η άγκυρα δεν βρέθηκε ακριβώς μία φορά στο %', fn;
    end if;
    execute replace(src, a, b);
  end loop;
end $do$;
