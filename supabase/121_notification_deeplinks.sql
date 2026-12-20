-- EFEL · 121 · Οι ειδοποιήσεις ανοίγουν ό,τι αφορούν (Billy 20/12)
-- Μαζί με την efel-prod358: πατώντας ειδοποίηση (μέσα στην εφαρμογή ή push) ανοίγει κατευθείαν
-- το φιλικό (#fr:<id>: ώρα, σκορ, επιβεβαίωση), ο αγώνας (#md:<id>) ή η πρόταση (#offer:<id>).
-- Αλλάζει μόνο το url των ειδοποιήσεων· κείμενα, παραλήπτες και ref μένουν ίδια.

do $do$ declare fn regprocedure; src text; a text; b text; n int; t text[];
begin
  foreach t slice 1 in array array[
    ['efel_trg_friendly_notify()', '''#calendar''', '''#fr:'' || new.id', '7'],
    ['efel_trg_match_notify()',    '''#matches''',  '''#md:'' || new.id', '5'],
    ['efel_trg_offer_notify()',    '''#transfers''','''#offer:'' || new.id', '3']
  ] loop
    fn := t[1]::regprocedure; a := t[2]; b := t[3];
    src := pg_get_functiondef(fn);
    continue when position(b in src) > 0;  -- ήδη εφαρμοσμένο
    n := (length(src) - length(replace(src, a, ''))) / length(a);
    if n <> t[4]::int then
      raise exception '121: στο % βρέθηκαν % φορές το %, αναμενόταν %', fn, n, a, t[4];
    end if;
    execute replace(src, a, b);
  end loop;
end $do$;
