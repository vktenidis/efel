-- 126 (1/1/2027, Billy: «Ναι»): αντιπρόταση με τους ίδιους όρους δεν στέλνεται.
-- Ο manager της Omonoia έγραψε το ποσό στο μήνυμα και άφησε το πεδίο όπως ήταν· ο αυτόματος είδε ίδιο ποσό και δέχτηκε (προτάσεις 638, 639).
-- Αλλάζει μόνο το efel_counter_offer. Οι αντιπροτάσεις των αυτόματων (efel_counter_internal) μένουν όπως είναι.
do $do$
declare src text := pg_get_functiondef('public.efel_counter_offer(integer,integer,bigint,text)'::regprocedure);
        a text := '  if p_gp < 0 or (p_gp = 0 and p_swap is null) then';
begin
  if position('126:' in src) > 0 then return; end if;
  if (length(src) - length(replace(src, a, ''))) / length(a) <> 1 then raise exception '126: δεν βρέθηκε η άγκυρα στο efel_counter_offer'; end if;
  execute replace(src, a, '  -- 126: ίδιοι όροι = αποδοχή, όχι αντιπρόταση
  if p_gp = o.gp and p_swap is not distinct from o.swap_player then
    raise exception ''Το ποσό είναι ίδιο με την πρόταση που έχεις. Άλλαξέ το στο πεδίο του ποσού ή, αν συμφωνείς, πάτα «Αποδοχή».''; end if;
' || a);
end $do$;
