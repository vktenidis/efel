# Προσομοίωση EFEL (30/11/2026)

Τοπικό αντίγραφο της βάσης + 8 εικονικοί managers με προσωπικότητα, συμβάντα και 2–3 σεζόν.
Καλεί τις πραγματικές συναρτήσεις της βάσης. Η ζωντανή βάση δεν αγγίζεται.

Στήσιμο (PostgreSQL 16, χωρίς driver: το `pgwire.py` μιλά απευθείας το πρωτόκολλο):

1. `initdb` + `pg_ctl start` με socket στο `/tmp/efelpg` και `createdb efel_base`.
2. `00_stubs.sql` (auth/storage/cron της Supabase), μετά τα `supabase/01…11`, `supabase/migrations/*` με τη σειρά,
   `\copy players from supabase/players.csv`, τα `supabase/12…20` και το `01_live_funcs.sql`.
3. `02_data.sql` (ρυθμίσεις, λίγκες, σύλλογοι, admin), `select efel_admin_reset_league('ΜΗΔΕΝΙΣΜΟΣ')` ως admin.
4. `python3 mkclock.py` → `03_simclock.sql`: τα now()/current_date γίνονται ρολόι προσομοίωσης.
5. `python3 sim.py --scenario mixed --seed 1 --out out/x.json` (σενάρια: mixed, baseline, stars, sharks, attrition, misers),
   `--set key=value` για ρυθμίσεις, `--patch file.sql` για αλλαγές κώδικα, `--seasons 3`.
6. `batch.sh` τρέχει τον πίνακα σεναρίων, `analyze.py` βγάζει τη σύνοψη.

Αναφορά: https://claude.ai/artifact/RxFpMGEicSX4EYk6wNEnoc
7. `--pace`: ρυθμός λίγκας με ομοφωνία (efel-prod96). Οι πρόθυμοι παίζουν νωρίς και ψηφίζουν· σενάριο `eager`. `clockify.py αρχείο.sql` μετατρέπει μια migration για το τοπικό ρολόι.
