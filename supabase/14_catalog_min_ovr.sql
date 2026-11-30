-- efel-prod80: απόφαση Billy (29/11) — οι ελεύθερες κάρτες κάτω από 70 OVR δεν εμφανίζονται στην αναζήτηση.
-- Δεν σβήνεται καμία εγγραφή· οι κάρτες σε ρόστερ φαίνονται κανονικά. Ο admin αλλάζει το όριο με efel_set_config.
insert into config(key, value) values ('catalog_min_ovr', '70') on conflict (key) do nothing;
