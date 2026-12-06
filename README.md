# EFEL · eFootball Evolution League

Online λίγκα σε στιλ Master League για μέλη του eFootball Greece. Οι managers (άνθρωποι) παίζουν τους αγώνες μέσα στο eFootball και δηλώνουν το σκορ με screenshot· η σελίδα κρατά ρόστερ, μεταγραφές, κρυφές προσφορές, πρόγραμμα, βαθμολογία, φιλικά, ενστάσεις και την εφημερίδα της λίγκας. Διοργανωτής: Billy (Βασίλης Κτενίδης).

- **Ζωντανή σελίδα:** https://vktenidis.github.io/efel/ (GitHub Pages, branch `main`, φάκελος `/`).
- **Τι ισχύει σήμερα** (έκδοση, κανόνες, αρχιτεκτονική, διαδικασία): [`docs/STATE.md`](docs/STATE.md). Διάβασέ το πρώτο.
- **Τι έγινε πρόσφατα:** [`WORKLOG.md`](WORKLOG.md) (τελευταίες ενότητες) · ιστορικό στο [`docs/archive/`](docs/archive/).
- **Παράδοση Claude → ChatGPT:** [`CLAUDE_HANDOFF.md`](CLAUDE_HANDOFF.md) · κανόνες για το ChatGPT: [`docs/CHATGPT_RULES.md`](docs/CHATGPT_RULES.md).

## Πώς είναι φτιαγμένο

Δύο κομμάτια, χωρίς build step και χωρίς server δικό μας:

| Κομμάτι | Πού | Τι κάνει |
|---|---|---|
| Σελίδα | `index.html`, `app.js`, `assets/ui/*.css`, `sw.js` (PWA) | Στατική, στο GitHub Pages. Δεν έχει κανένα μυστικό: το `config.js` έχει μόνο το δημόσιο anon key της Supabase. |
| Βάση και κανόνες | `supabase/` | Supabase (Postgres). **Κάθε κίνηση** (αγορά, προσφορά, σκορ, ενεργοποίηση, φιλικό, ένσταση) γίνεται μόνο μέσω συναρτήσεων `efel_*` στον server· RLS για την ανάγνωση. Ρολόι `pg_cron` κάθε 15′ (`efel_tick`). |
| Edge Functions | `supabase/functions/` | `push-send` (web push) και `coach-assistant` (ο βοηθός «Μάκης», Anthropic ή OpenAI API). Τα κλειδιά είναι secrets στη Supabase, ποτέ στο repo. |
| Κατάλογος καρτών | `standard.json`, `supabase/players.csv`, `sp/*.webp`, `assets/players/`, `assets/media.json` | 19.254 standard κάρτες με τιμή σε GP· φωτογραφίες Wikimedia με πηγές στο `media-credits.html`. |
| Εργαλεία | `tools/` | Έλεγχος κειμένων (`check-text.py`), προσομοίωση τοπικής βάσης (`sim/`), screenshots με ψεύτικα δεδομένα (`showcase/`), εισαγωγή φωτογραφιών και έλεγχοι καταλόγου. |
| Tests | `tests/` | Βλ. «Έλεγχοι» παρακάτω. |

Οι κανόνες της λίγκας (budget, όρια ρόστερ, έσοδα, φιλικά, μεταγραφική) είναι γραμμές στον πίνακα `config` και αλλάζουν από τη Διαχείριση ή με migration, **μόνο με έγκριση του Billy**. Οι σημερινές τιμές: `docs/STATE.md`.

## Δουλειά στο repo

1. Δουλεύει **ένας τη φορά** (Billy, Claude ή ChatGPT). Ο Billy λέει ποιος.
2. Κάθε αλλαγή σε **branch + pull request**, με πράσινο CI, και merge από τον Billy. Όχι commits απευθείας στο `main`.
3. Πριν από κάθε commit: `npm run check` (UTF-8, ελληνικά, τέλη γραμμής, ίδια έκδοση cache παντού, `node --check app.js`).
4. **Έκδοση cache:** κάθε αλλαγή στη σελίδα ανεβάζει το `efel-prodNN` **σε όλα** τα σημεία: `index.html` (`?v=` σε app.js, economy-model.js, league.css, v5.css, home-dashboard.css), `sw.js` (`CACHE` και λίστα `CORE`). Το `check-text.py` το ελέγχει.
5. **Βάση:** κάθε αλλαγή είναι νέο αρχείο SQL (βλ. `docs/STATE.md`, «Βάση»). Εφαρμόζεται στη ζωντανή βάση μόνο με ρητή έγκριση του Billy, αφού δοκιμαστεί τοπικά (`tools/sim/`).
6. Από τον μηδενισμό της 05/12/2026 ως τη 2η αγωνιστική: **πάγωμα**, μόνο διορθώσεις (`fix/*`). Οι ιδέες γράφονται στο `CLAUDE_HANDOFF.md`, όχι σε κώδικα.

## Έλεγχοι

```
npm run check         # κείμενα, κωδικοποίηση, έκδοση cache, node --check
npm run test:quick    # economy, gp-display, who-plays (μόνο Node)
npm test              # test:quick + service worker (θέλει Playwright: npm i --no-save playwright && npx playwright install chromium)
npm run test:browser  # tests/browser.cjs: θέλει στατικό server στο :8765 (python3 -m http.server 8765) — ΓΝΩΣΤΟ: σπάει από το c3e9de4, βλ. STATE
npm run test:db       # tests/calendar-db.cjs: θέλει @electric-sql/pglite
```

Το CI (`.github/workflows/text-check.yml`) τρέχει `check` και `test` σε κάθε push και pull request.

Σελίδα με γεμάτη λίγκα χωρίς βάση (screenshots κινητού και υπολογιστή με ψεύτικα δεδομένα):
```
python3 tools/showcase/build_fixture.py > /tmp/showcase.json
python3 -m http.server 8765
node tools/showcase/shots.cjs /tmp/showcase.json /tmp/shots
```

## Εγκατάσταση από το μηδέν (νέο περιβάλλον)

1. **Supabase:** νέο project (Frankfurt). SQL Editor: τα αρχεία του `supabase/` με τη σειρά που γράφει το `docs/STATE.md`. Database → Extensions → `pg_cron`. Table Editor → `players` → Import CSV → `supabase/players.csv`.
2. **Google OAuth:** Google Cloud Console → OAuth client ID (Web). Redirect URI: `https://<project>.supabase.co/auth/v1/callback`. Supabase → Authentication → Providers → Google. Authentication → URL Configuration → Site URL = η διεύθυνση της σελίδας.
3. **Σελίδα:** `config.js` με Project URL και anon key. GitHub → Settings → Pages → `main`, `/ (root)`.
4. **Edge Functions:** deploy `push-send` και `coach-assistant`· secrets `ANTHROPIC_API_KEY` (ή `OPENAI_API_KEY`), VAPID και push στο Vault (βλ. `supabase/22_proof_chat_notify.sql`).
5. Είσοδος με Google → SQL: κάνε τον λογαριασμό σου admin (`profiles.is_admin`) → Διαχείριση → «Δημιουργία κόσμου».

## Αντίγραφα και επιστροφή

- Σελίδα: κάθε έκδοση είναι commit· `git revert` τη γυρίζει πίσω και το Pages ενημερώνεται σε 1-2 λεπτά.
- Βάση: πριν από κάθε μεγάλη αλλαγή, αντίγραφα πινάκων στο σχήμα `efel_backup` (π.χ. `efel_backup.*_20261205_125524`). Το `audit` καταγράφει κάθε ενέργεια διοργάνωσης. **Προσοχή:** τα αυτόματα backups της Supabase εξαρτώνται από το plan· στο free plan μην υπολογίζεις σε αυτά. Εξωτερικό `pg_dump` σε τακτά διαστήματα: ανοιχτό σημείο στο `docs/STATE.md`.
