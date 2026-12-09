-- EFEL · 74 · Όρια ρόστερ 30 / 33 (απόφαση Billy 10/12/2026 00:50, ζωντανή βάση 00:53)
-- Στη 24ωρη μεταγραφική της έναρξης οι σύλλογοι με 25 παίκτες (Kitchee, Barcelona) δεν μπορούσαν να προσθέσουν κανέναν.
--   build_max_roster 25 → 30   όριο στο χτίσιμο και στη μεταγραφική της έναρξης (efel_check_add, efel_pre_cap_check)
--   max_roster       30 → 33   όριο στην υπόλοιπη σεζόν
--   quota                      ανώτατα ανά θέση: GK 2 → 3, DEF 10 → 11, MID 10 → 11, FWD 8 (ίδιο). Το παλιό σύνολο ήταν 30,
--                              άρα χωρίς αυτό το 33 δεν γέμιζε ποτέ. Τη μοιρασιά τη διάλεξε ο Claude ως προεπιλογή.
-- Μόνο ρυθμίσεις, καμία συνάρτηση: η σελίδα και ο Μάκης διαβάζουν τα όρια από το config.
-- Προσοχή: το build_max_roster ισχύει και στο χτίσιμο της επόμενης σεζόν. Αν τότε πρέπει να είναι πάλι 25, αλλάζει πριν ανοίξει.
-- Τα ελάχιστα δεν άλλαξαν: 23 παίκτες για αγώνα (match_squad_min), min_zone GK 2 · DEF 5 · MID 6 · FWD 4, απόθεμα ως τους 23.

update public.config set value = '30' where key = 'build_max_roster';
update public.config set value = '33' where key = 'max_roster';
update public.config set value = value || '{"GK": 3, "DEF": 11, "MID": 11}'::jsonb where key = 'quota';
