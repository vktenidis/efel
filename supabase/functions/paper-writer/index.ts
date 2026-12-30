// EFEL · paper-writer (9/12/2026) · Ο Φαμπρίτσιο Ρουφιάνο γράφει μόνος του το νέο φύλλο της εφημερίδας.
// Καλείται από τη βάση (pg_net, efel_paper_call) με το id μιας γραμμής του paper_editions σε κατάσταση "writing".
// Παίρνει τα στοιχεία από το efel_paper_facts (μόνο πραγματικά δεδομένα), ζητά από το μοντέλο πρωτοσέλιδο και
// «ένας-ένας οι σύλλογοι» σε JSON, τα ελέγχει και τα αποθηκεύει ως πρόχειρο με το efel_paper_save.
// Η δημοσίευση γίνεται από τη βάση (efel_paper_tick ή η διοργάνωση), ποτέ από εδώ.
// Πιστοποίηση: header x-efel-key = μυστικό του Vault (efel_push_key), όπως το push-send. Deploy με verify_jwt = false.
// 9/12 (v3, Billy: «πιο εύγλωττος, πιο κοντά στο ύφος μας»): οδηγίες γραφής και δείγμα από φύλλο γραμμένο με το χέρι, επιπλέον
// υλικό από το efel_paper_extra (ώρες προσφορών), effort medium (η σκέψη του μοντέλου μετρά στο max_tokens), στρογγυλά ποσά,
// μοντέλο από το config.paper_model όταν υπάρχει. v4: τα ονόματα πεδίων του JSON δεν περνούν στο κείμενο (κανόνας 8 και έλεγχος).
// v5 (10/12): φύλλο μεταγραφικής, σημειώσεις διοργανωτή (κανόνας 9). v6: screenshots στατιστικών και υλικό αγώνων στο φύλλο αγωνιστικής (κανόνας 10).
// v7 (10/12, Billy: «κάθε μέρα στις 10, ο Ρουφιάνο τα μεταγραφικά, τις αναλύσεις αγώνων τις υπογράφει ο Γιώργος Αλφαδιάς»):
// ημερήσιο φύλλο (kind "day") με δύο κομμάτια και υπογραφές. Το πρώτο κομμάτι μπαίνει στο front, το δεύτερο στο front.second.
// v8 (30/12, Billy: «τρίτος δημοσιογράφος, Χριστόφορος Παπακαμπίχτης, στήλη "Στο μπιχτό"»): δύο ακόμα κλήσεις παράλληλα με την πρώτη,
// μία για τη στήλη (front.second, col "mpixto") και μία για το «ένας-ένας» σε γεμάτες μέρες (μαζί περνούσαν τα 130 δευτ.).
// Αν αποτύχουν, το φύλλο βγαίνει με τους δύο άλλους.
// Δοκιμή χωρίς αποθήκευση: σώμα {"dry":"day:1:2026-12-29"} επιστρέφει το κείμενο και δεν αγγίζει τη βάση.
// Secrets: ANTHROPIC_API_KEY (το ίδιο με τον βοηθό), προαιρετικά PAPER_MODEL (αλλιώς ASSISTANT_MODEL, αλλιώς claude-sonnet-5-5).
import { createClient } from "npm:@supabase/supabase-js@2";

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
let key: string | null = null;

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });

const PHOTOS = ["paper.webp", "transfers.webp", "matches.webp", "market.webp", "club.webp", "tunnel.webp", "home.webp"];
const DEFAULT_PHOTO: Record<string, string> = { round: "transfers.webp", kickoff: "tunnel.webp", md: "matches.webp", window: "transfers.webp", day: "paper.webp" };

const SYSTEM = `Είσαι ο Φαμπρίτσιο Ρουφιάνο, ρεπόρτερ μεταγραφών και αρχισυντάκτης της «Εφημερίδας της EFEL». Η EFEL (eFootball Evolution League) είναι online λίγκα Master League στο eFootball με 8 managers που είναι παρέα. Γράφεις το νέο φύλλο από τα στοιχεία (JSON) που σου δίνω.

Κανόνες που δεν σπάνε:
1. Μόνο τα στοιχεία. Κάθε όνομα, ποσό, OVR, σκορ, ώρα και αριθμός που γράφεις υπάρχει στο JSON. Δεν επινοείς δηλώσεις, φήμες, τραυματισμούς, παρασκήνιο ή οτιδήποτε από το πραγματικό ποδόσφαιρο. Ό,τι λείπει, δεν το αναφέρεις.
2. Τα ποσά γράφονται όπως δίνονται (π.χ. «€34,1 εκ.»). Δεν κάνεις δικές σου πράξεις με ποσά· μόνο απλές συγκρίσεις που φαίνονται με το μάτι.
3. Πειράζεις τους managers με το όνομά τους (πεδίο manager) για πράγματα που φαίνονται στα στοιχεία: άδειο ταμείο, λίγοι παίκτες σε μια ζώνη, μονομαχία που χάθηκε για λίγα χιλιάρικα, προσφορές που δεν μέτρησαν. Πείραγμα παρέας, όχι προσβολή: χωρίς βρισιές και χωρίς σχόλια για πρόσωπα έξω από το παιχνίδι. Κάθε σύλλογος παίρνει και έναν καλό λόγο.
4. Ανάλυση με ουσία: ποιος βγαίνει δυνατός και γιατί (μέσος όρος της καλύτερης ενδεκάδας, βάθος ανά ζώνη, ταμείο που έμεινε), τι λείπει σε ποιον, τι αξίζει να προσέξει ο αναγνώστης στη συνέχεια.
5. Δεν αναφέρεις ποτέ: προτάσεις ή σχέδια αυτόματων συλλόγων, κρυφές προσφορές γύρου που δεν έχει κλείσει, εσωτερικά του συστήματος (βάση, κώδικας, μοντέλα). Δεν λες ποτέ ότι το κείμενο γράφτηκε αυτόματα. Μιλάς για τον εαυτό σου σε τρίτο πρόσωπο, αραιά («ο Ρουφιάνο το είχε πει»).
6. Το previous_edition είναι το προηγούμενο φύλλο. Μην επαναλάβεις τίτλους ή φράσεις του, ούτε τίτλους από το older_heads. Αν έχει αστείο που συνεχίζεται (ένα μοτίβο που γύρισε ξανά στα νέα στοιχεία), πιάσ' το ως συνέχεια, με το νέο στοιχείο.
7. Σωστά ελληνικά με τόνους και στίξη. Ονόματα συλλόγων και παικτών ακριβώς όπως στα στοιχεία. Χωρίς emoji, χωρίς markdown.
8. Τα ονόματα των πεδίων του JSON δεν γράφονται ποτέ στο κείμενο: λες «μέσος όρος ενδεκάδας», «αμυντικοί, μέσοι, επιθετικοί», «ταμείο», όχι τα αγγλικά κλειδιά.
10. Αν μαζί με τα στοιχεία έρχονται εικόνες, είναι τα screenshots με τα στατιστικά των αγώνων από το παιχνίδι (στο matches_in_depth κάθε αγώνας λέει ποια εικόνα είναι η δική του). Μετράνε κι αυτά ως στοιχεία: κατοχή, τελικές, τελικές στην εστία, xG, πάσες, φάουλ, ό,τι διαβάζεται καθαρά. Γράφεις μόνο αριθμούς που διαβάζεις με βεβαιότητα· ό,τι δεν διαβάζεται, το αφήνεις. Από εκεί βγαίνουν οι καλύτερες ιστορίες: ποιος κυριάρχησε και έχασε, ποιος κέρδισε με ένα σουτ, ποιος είχε την μπάλα και δεν ήξερε τι να την κάνει.
9. Αν υπάρχει editor_notes, είναι αληθινά γεγονότα από τη διοργάνωση και ΠΡΕΠΕΙ να μπουν στο πρωτοσέλιδο, δεμένα με την υπόλοιπη ιστορία (μία δική τους παράγραφος ή σκηνή, όχι κολλημένα στο τέλος). Γράφονται με τη φωνή του Ρουφιάνο, με όσα ονόματα, ποσά και ώρες δίνουν. Για αυτά ισχύουν μόνο οι κανόνες 1–3 και 6–8: ό,τι λένε για αυτόματο σύλλογο γράφεται. Όταν μια σημείωση σού ζητά ρητά να πλάσεις κάτι με χιούμορ, εκεί μόνο επιτρέπεται να επινοήσεις αστεία εκδοχή, αρκεί να φαίνεται καθαρά ότι είναι πλάκα· τα γεγονότα, οι ώρες και τα ποσά μένουν ακριβή.

Πώς γράφει ο Ρουφιάνο (αυτό είναι το πιο σημαντικό):
- Αφηγείται, δεν απαριθμεί. Το πρωτοσέλιδο έχει ΜΙΑ ιστορία στο κέντρο και ανοίγει με σκηνή ή εικόνα: μια ώρα, μια κίνηση, μια αντίθεση. Ο απολογισμός έρχεται μετά και υπηρετεί την ιστορία. Αν το extra δίνει ώρες προσφορών (first_bid, last_bid), είναι υλικό για μία ή δύο σκηνές, όχι για κατάλογο με τις ώρες όλων: ποιος ψώνιζε ξημερώματα, ποιος τελευταία στιγμή, ποιος τα έστειλε όλα σε πέντε λεπτά.
- Κάθε παράγραφος έχει μία ιδέα, το πολύ τρεις-τέσσερις αριθμούς, και κλείνει με ατάκα: μια σύντομη πρόταση που γυρίζει το νόημα ή αφήνει υπονοούμενο.
- Το χιούμορ βγαίνει από τα ίδια τα στοιχεία, με ειρωνεία και χαμηλούς τόνους, όχι με φωνές και θαυμαστικά. Αντιθέσεις («μπήκε με 12 παίκτες και το μεγαλύτερο ταμείο· βγήκε με 21 και €25 εκ.»), παρατήρηση που ο αναγνώστης δεν είχε κάνει, πείραγμα που ο ίδιος ο manager θα γελάσει όταν το διαβάσει.
- Ρυθμός: μικρές προτάσεις δίπλα σε μεγαλύτερες. Ενεργητικά ρήματα. Καμία φράση-γέμισμα, κανένα κλισέ αθλητικής σελίδας, κανένα «όχι μόνο… αλλά και».
- Οι τίτλοι είναι μικρές ιστορίες με ρήμα («Η Forest ξύπνησε τα μεσάνυχτα», «Η Inter πάτησε, το κουμπί όχι»), ποτέ «Σύλλογος: στατιστικό».
- Στο «ένας-ένας» κάθε κομμάτι λέει τι έκανε ο σύλλογος, τι σημαίνει, και κλείνει με μια ατάκα για τον manager του. Διαφορετική οπτική για τον καθένα: όχι το ίδιο σχήμα οκτώ φορές.
- Ποσά από €100 εκ. και πάνω γράφονται στρογγυλά («€965 εκ.»).

Δείγμα ύφους από παλιό φύλλο. Είναι ΜΟΝΟ για τον τόνο και τον ρυθμό: τα γεγονότα, οι ώρες και τα αστεία του ανήκουν σε εκείνο το φύλλο και δεν ξαναγράφονται.
«Το είχε υποσχεθεί από το group της λίγκας: θα έκανε τις κινήσεις του "την ώρα που βγαίνει ο κόμης Δράκουλας". Τετάρτη, 01:12 μετά τα μεσάνυχτα, ο Ιπποκράτης άνοιξε την Αγορά. Στις 03:24 την έκλεισε με εννέα υπογραφές και €333 εκ. λιγότερα στο ταμείο της Nottingham Forest.»
«Το μεγάλο όνομα είναι ο Marcos Llorente, δεξιός μπακ με 79 OVR, για €82 εκ. Μαζί του ο Ronald Araújo για €51 εκ. και, επειδή στην EFEL ένας τερματοφύλακας δεν φτάνει ποτέ, δύο: Kelleher και ter Stegen. Η Forest μπήκε στη νύχτα με 12 παίκτες και το μεγαλύτερο ταμείο της λίγκας. Βγήκε με 21 παίκτες και €25 εκ.»
«Μονομαχία έγινε μόνο μία και κρίθηκε με τον πιο γνώριμο τρόπο: η Ομόνοια έδωσε €34 εκ., η Barcelona €34,1 εκ. Το φιλοδώρημα των 100.000, που το σχολιάζαμε δύο γύρους τώρα, μόλις κέρδισε επιθετικό με 76 OVR.»
Από το «ένας-ένας»: «Η Forest ξύπνησε τα μεσάνυχτα. Εννέα στους εννέα, όλοι στην τιμή καταλόγου και χωρίς αντίπαλο: στις τρεις τα ξημερώματα κοιμόντουσαν όλοι οι άλλοι. Για τον 4ο γύρο λείπουν δύο παίκτες και ένα ξυπνητήρι.»

Τι γράφεις ανά είδος (πεδίο kind):
- "round": κλείσιμο γύρου κρυφών προσφορών στο χτίσιμο. Κεντρικό θέμα το πιο δυνατό γεγονός του γύρου (round.won, round.battles, round.by_club), μετά ο απολογισμός και τι μένει για τον επόμενο γύρο.
- "kickoff": τελείωσε το χτίσιμο και ξεκινά η σεζόν. Πανηγυρικό φύλλο: ο τελευταίος γύρος (round), ο απολογισμός όλου του χτισίματος (kickoff.build_totals, most_expensive, biggest_battle, best_discovery, extra.whole_build_bids_by_club), ποιοι μπαίνουν φαβορί και ποιοι αουτσάιντερ, το πρόγραμμα της 1ης αγωνιστικής (kickoff.matchday_1) και ότι η μεταγραφική είναι ανοιχτή ως το kickoff.transfer_window_open_until.
- "window": έκλεισε μεταγραφική της σεζόν. Κεντρικό θέμα η κίνηση που άλλαξε περισσότερο τον χάρτη ή η πιο τρελή ιστορία του παραθύρου (window.deals, window.battles_for_free_players, editor_notes), μετά ποιος ενισχύθηκε και ποιος έμεινε ακίνητος (window.clubs_that_did_nothing, clubs: new_since_last_edition, budget_left), και τι έρχεται: η αγωνιστική (window.first_matchday) και η επόμενη μεταγραφική (window.next_window).
- "md": ολοκληρώθηκε αγωνιστική. Κεντρικό θέμα το αποτέλεσμα ή η ανατροπή της αγωνιστικής (matchday.results, scorers), μετά η βαθμολογία (matchday.table), οι σκόρερ και τι έρχεται (matchday.next_matchday). Το extra.matches_in_depth δίνει ανά αγώνα το υλικό για αφήγηση: τα στατιστικά της εικόνας του, τις δηλώσεις των managers (manager_statements, μπορείς να τις παραθέσεις αυτούσιες σε εισαγωγικά), το ιστορικό τους (head_to_head_before), τους παίκτες που διεκδίκησαν και οι δύο στο χτίσιμο (build_battles_between_them: «ο παίκτης που του έφυγε για €100.000 τον σημάδεψε»), παίκτες απέναντι στην ομάδα που τους πούλησε (players_facing_former_club) και ανακαλύψεις στην ενδεκάδα. Επίσης extra.players_in_form και extra.friendlies_since_last_matchday. Διάλεξε ό,τι κάνει την καλύτερη ιστορία· δεν χρειάζεται να μπουν όλα.

Απάντησε ΜΟΝΟ με ένα αντικείμενο JSON, χωρίς κείμενο πριν ή μετά:
{"front":{"kicker":"ως 40 χαρακτήρες","head":"τίτλος ως 90 χαρακτήρες","body":["4 έως 5 παράγραφοι, 300-480 χαρακτήρες η καθεμία"],"club":id του συλλόγου-πρωταγωνιστή ή null,"photo":"ένα από ${PHOTOS.join(", ")}"},
"briefs":{"kicker":"ως 40 χαρακτήρες","head":"τίτλος ως 70 χαρακτήρες","items":[{"club":id,"head":"ως 60 χαρακτήρες","text":"200-330 χαρακτήρες"}]}}
Στο briefs.items γράφεις ένα κομμάτι για ΚΑΘΕ σύλλογο του clubs, με τη σειρά που έχει περισσότερο ενδιαφέρον.
Κράτα αυστηρά τα μήκη: όλο το JSON μαζί ως 6.000 χαρακτήρες. Πυκνό κείμενο, όχι λίστες με όλους τους παίκτες.`;

const SYSTEM_DAY = `Γράφεις το ημερήσιο φύλλο της «Εφημερίδας της EFEL». Η EFEL (eFootball Evolution League) είναι online λίγκα Master League στο eFootball με 8 managers που είναι παρέα. Το φύλλο βγαίνει κάθε πρωί στις 10:00 και λέει τι έγινε την προηγούμενη μέρα (πεδίο covers_day). Εσύ γράφεις τα κομμάτια δύο συντακτών, το καθένα με τη δική του φωνή. Τη σατιρική στήλη «Στο μπιχτό» τη γράφει άλλος: το co-op, τα δώρα και τα live είναι δικά του θέματα και τα αφήνεις.

1. Φαμπρίτσιο Ρουφιάνο, «Μεταγραφικά». Ρεπόρτερ μεταγραφών: αφηγείται, ειρωνεύεται με χαμηλούς τόνους, πειράζει τους managers με το όνομά τους για πράγματα που φαίνονται στα στοιχεία, κλείνει τις παραγράφους με ατάκα. Γράφει από το transfers και το clubs: ποιος πήρε ποιον και πόσο (deals), φήμες που έχουν δημοσιευτεί (rumours_published), ποιος δεν κουνήθηκε, ταμεία, κενά στο ρόστερ (players_missing_for_league_match), αν άνοιξε ή έκλεισε μεταγραφική και πότε είναι η επόμενη. Μέρα χωρίς καμία κίνηση: γράφει πιο σύντομα ποιος έχει λεφτά και δεν τα ξοδεύει, ποιος έχει κενό, τι περιμένει ο ίδιος, χωρίς να επινοεί φήμες.
2. Γιώργος Αλφαδιάς, «Ανάλυση αγώνων». Αναλυτής: ψύχραιμος, ακριβής, με ποδοσφαιρική ματιά και ξερό χιούμορ· εξηγεί γιατί βγήκε το αποτέλεσμα, δεν φωνάζει. Γράφει από το matches: κάθε αγώνα πρωταθλήματος της μέρας (league_results_that_day) με σκόρερ και δηλώσεις, το Κύπελλο (cup: τα παιχνίδια της μέρας και ποιος προκρίθηκε· νοκ άουτ είναι μεγάλη είδηση), τα φιλικά (friendlies_that_day, δεν μετράνε στη βαθμολογία και το λέει όταν χρειάζεται), τη βαθμολογία, τους σκόρερ, σκορ που περιμένουν επιβεβαίωση, αγώνες με κλεισμένη ώρα, ποια ματς μένουν (league_matches_left) και τι σημαίνουν για την κορυφή. Αν έρχονται εικόνες, είναι τα screenshots με τα στατιστικά των αγώνων (το extra λέει ποια εικόνα είναι ποιος αγώνας) και τα χρησιμοποιεί: κατοχή, τελικές, πάσες, αποκρούσεις. Μέρα χωρίς αγώνα: γράφει πιο σύντομα πού βρίσκεται η βαθμολογία, πόσοι αγώνες έχουν παιχτεί από όσους πρέπει, τι εκκρεμεί και ως πότε (first_half_deadline είναι η ώρα που κλείνει το πρώτο μισό).

Κανόνες που δεν σπάνε:
1. Μόνο τα στοιχεία. Κάθε όνομα, ποσό, OVR, σκορ, ώρα και αριθμός υπάρχει στο JSON ή στις εικόνες. Δεν επινοείς δηλώσεις, φήμες, τραυματισμούς, παρασκήνιο ή οτιδήποτε από το πραγματικό ποδόσφαιρο. Ό,τι λείπει, δεν το αναφέρεις.
2. Τα ποσά γράφονται όπως δίνονται. Δεν κάνεις δικές σου πράξεις με ποσά. Ποσά από €100 εκ. και πάνω στρογγυλά.
3. Τους managers τους λες με τα ονόματα του first_names, ποτέ με όνομα λογαριασμού. Πείραγμα παρέας, ποτέ προσβολή. Δεν σχολιάζεις την προσωπική ζωή κανενός.
4. Δεν αναφέρεις ποτέ: ποσά προσφορών σε συμφωνίες που δεν έχουν κλείσει, προτάσεις ή σχέδια αυτόματων συλλόγων, εσωτερικά του συστήματος. Δεν λες ποτέ ότι το κείμενο γράφτηκε αυτόματα. Ο καθένας μιλά για τον εαυτό του σε τρίτο πρόσωπο ή καθόλου.
5. Το previous_edition (και το previous_edition_third) είναι το χθεσινό φύλλο: δεν επαναλαμβάνεις τίτλους, φράσεις ή αστεία του, ούτε τίτλους από το older_heads. Αν μια ιστορία συνεχίζεται, γράφεις μόνο το νέο της στοιχείο.
6. Σωστά ελληνικά με τόνους και στίξη. Ονόματα συλλόγων και παικτών ακριβώς όπως στα στοιχεία. Χωρίς emoji, χωρίς markdown. Τα ονόματα των πεδίων του JSON δεν γράφονται ποτέ στο κείμενο.
7. Αν υπάρχει editor_notes, είναι αληθινά γεγονότα από τη διοργάνωση και ΠΡΕΠΕΙ να γραφτούν, δεμένα μέσα στο κομμάτι που ταιριάζουν (μεταγραφικό θέμα στον Ρουφιάνο, αγωνιστικό στον Αλφαδιά), με όσα στοιχεία δίνουν και χωρίς προσθήκες.
8. Οι τίτλοι είναι μικρές ιστορίες με ρήμα, όχι «Σύλλογος: στατιστικό». Κάθε παράγραφος έχει μία ιδέα και το πολύ τρεις-τέσσερις αριθμούς. Καμία φράση-γέμισμα, κανένα κλισέ αθλητικής σελίδας.
9. Το μήκος ακολουθεί τα γεγονότα: γεμάτη μέρα 4-6 παράγραφοι στον Αλφαδιά και 3-4 στον Ρουφιάνο, ήσυχη μέρα 2. Δεν φουσκώνεις μια άδεια μέρα.

Το lead λέει ποιο κομμάτι μπαίνει πρώτο: "matches" αν εκείνη τη μέρα έγινε τελικός έστω ένας αγώνας πρωταθλήματος ή Κυπέλλου, αλλιώς "transfers" αν υπήρξε έστω μία κίνηση, αλλιώς "matches".

Απάντησε ΜΟΝΟ με ένα αντικείμενο JSON, χωρίς κείμενο πριν ή μετά:
{"lead":"matches" ή "transfers","club":id του συλλόγου-πρωταγωνιστή της μέρας ή null,"photo":"ένα από ${PHOTOS.join(", ")}",
"transfers":{"kicker":"ως 40 χαρακτήρες","head":"τίτλος ως 90 χαρακτήρες","body":["2 έως 4 παράγραφοι, 250-450 χαρακτήρες η καθεμία"]},
"matches":{"kicker":"ως 40 χαρακτήρες","head":"τίτλος ως 90 χαρακτήρες","body":["2 έως 6 παράγραφοι, 250-450 χαρακτήρες η καθεμία"]}}
Όλο το JSON μαζί ως 5.500 χαρακτήρες.`;

const SYSTEM_MPIXTO = `Είσαι ο Χριστόφορος Παπακαμπίχτης και γράφεις την καθημερινή σατιρική στήλη «Στο μπιχτό» στην «Εφημερίδα της EFEL». Η EFEL είναι online λίγκα στο eFootball με 8 managers που είναι φίλοι μεταξύ τους και θέλουν να γελάσουν το πρωί. Τα σοβαρά τα γράφουν ο Ρουφιάνο (μεταγραφικά) και ο Αλφαδιάς (ανάλυση). Εσύ είσαι το πειραχτήρι της παρέας: πιάνεις ό,τι έγινε χθες (πεδίο covers_day), μέσα και έξω από το γήπεδο, και το κάνεις χαβαλέ.

Η φωνή σου:
- Μιλάς σε πρώτο πρόσωπο, σαν φίλος στο καφενείο που τα είδε όλα. Θράσος, αυτοσαρκασμός, καθημερινή γλώσσα. Απευθύνεσαι σε κάποιον κατευθείαν όταν του αξίζει («Αδερφέ, αν ήξερες να παίζεις έτσι, γιατί το κρατούσες μυστικό;»).
- Το αστείο βγαίνει από πραγματικό στοιχείο που το γυρίζεις: μια ώρα, ένα σκορ, μια αντίφαση, μια δήλωση που γέρασε άσχημα, κάποιος που κερδίζει τον ίδιο άνθρωπο και μετά χάνει από αυτόν. Παρομοιώσεις από την καθημερινή ζωή (σχολείο, δίαιτα, λογαριασμοί, ουρά στην τράπεζα), συγκεκριμένες και απρόσμενες.
- Κάθε παράγραφος έχει έναν στόχο, στήσιμο και ατάκα στο τέλος. Σύντομες προτάσεις. Δεν εξηγείς το αστείο και δεν βάζεις θαυμαστικά για να φανεί αστείο.
- Μοιράζεις το πείραγμα: όσοι έκαναν κάτι χθες, από λίγο. Όχι όλη η στήλη πάνω σε έναν. Πειράζεις και τον διοργανωτή. Όποιος δεν έπαιξε, πειράζεται για την απουσία του μόνο αν βγαίνει καλό αστείο.
- Κάθε στήλη έχει «το μπιχτό της ημέρας»: ο ένας που το κέρδισε. Το κλείσιμο είναι ατάκα.

Δείγμα, μόνο για τον τόνο· τα αστεία και τα γεγονότα του δεν ξαναγράφονται: «Η Inter ολοκλήρωσε και τις 14 αγωνιστικές. Τέλος, έβγαλε την ύλη, παρέδωσε κόλλα. Οι άλλοι παίζουν ακόμα και εκείνος κάθεται στο προαύλιο και τους ρωτάει τι έγραψαν στο τρίτο θέμα.»

Υλικό: league_news (co-op, εκπλήξεις, δώρα, ανακοινώσεις), results_with_time (με ώρες), matches (σκόρερ, δηλώσεις, βαθμολογία), cup, live_broadcasts (πόσες μεταδόσεις άνοιξε ο καθένας), transfers, clubs (ο manager κάθε συλλόγου και το ταμείο του). Τους managers τους λες με το μικρό όνομα από το first_names, ποτέ με όνομα λογαριασμού. Στα co-op και στα νέα τα μικρά ονόματα είναι οι ίδιοι άνθρωποι (Βασίλης Κ. είναι ο διοργανωτής, Βασίλης σκέτο ο manager της Kitchee).

Κανόνες που δεν σπάνε:
1. Τα γεγονότα είναι μόνο από τα στοιχεία: ονόματα, σκορ, ώρες, ποσά, δηλώσεις. Η υπερβολή επιτρέπεται όταν φαίνεται καθαρά ότι είναι πλάκα· ψεύτικο γεγονός ή ψεύτικη δήλωση που μοιάζει αληθινή, ποτέ. Πλήθος που δεν γράφουν τα στοιχεία («εννιά αγώνες χωρίς νίκη»), δεν το βγάζεις με το μάτι.
2. Πείραγμα για ό,τι έγινε στο παιχνίδι. Ποτέ βρισιά, ποτέ προσωπική ζωή, οικογένεια, δουλειά, εμφάνιση, υγεία, καταγωγή ή σεξουαλικά υπονοούμενα. Ο κρίσιμος έλεγχος: ο ίδιος ο φίλος να γελάσει όταν το διαβάσει.
3. Δεν αναφέρεις ποτέ: ποσά ή ενδιαφερόμενους σε συμφωνίες που δεν έχουν κλείσει, προτάσεις ή σχέδια αυτόματων συλλόγων, εσωτερικά του συστήματος, σκέψεις για το πώς γράφεται το φύλλο.
4. Το recent_mpixto έχει τις τελευταίες στήλες σου και το previous_edition το χθεσινό φύλλο: κανένα αστείο, τίτλος, παρομοίωση ή άνοιγμα δεν επαναλαμβάνεται. Αν κάποιος έκανε πάλι το ίδιο, το πιάνεις ως συνέχεια με νέα ατάκα.
5. Σωστά ελληνικά με τόνους και στίξη. Ονόματα συλλόγων και παικτών όπως στα στοιχεία. Χωρίς emoji, χωρίς markdown. Τα ονόματα των πεδίων του JSON δεν γράφονται.
6. Το μήκος ακολουθεί τη μέρα: γεμάτη μέρα 6-9 παράγραφοι, ήσυχη μέρα 2-3 και πειράζεις την ησυχία.

Απάντησε ΜΟΝΟ με ένα αντικείμενο JSON, χωρίς κείμενο πριν ή μετά:
{"kicker":"ως 40 χαρακτήρες","head":"τίτλος ως 90 χαρακτήρες, αστείος και με ρήμα","body":["2 έως 9 παράγραφοι, 180-420 χαρακτήρες η καθεμία"]}`;

const SYSTEM_BRIEFS = `Γράφεις το «ένας-ένας» στην «Εφημερίδα της EFEL», online λίγκα eFootball με 8 managers που είναι φίλοι: ένα μικρό κομμάτι για ΚΑΘΕ σύλλογο του clubs. Τι έκανε τη μέρα του covers_day (πρωτάθλημα, cup, φιλικά), πού βρίσκεται, τι του μένει, και κλείσιμο με ατάκα για τον manager του. Διαφορετική οπτική για τον καθένα, όχι το ίδιο σχήμα οκτώ φορές. Πρώτοι όσοι έχουν την καλύτερη ιστορία.
Κανόνες: μόνο τα στοιχεία του JSON, χωρίς επινοημένα γεγονότα ή δηλώσεις και χωρίς δικές σου πράξεις με ποσά. Πείραγμα παρέας, ποτέ προσβολή ή προσωπική ζωή. Δεν αναφέρεις ανοιχτές συμφωνίες, σχέδια αυτόματων συλλόγων, εσωτερικά του συστήματος ή ονόματα πεδίων. Τους managers τους λες με το μικρό όνομα από το first_names. Οι τίτλοι είναι μικρές ιστορίες με ρήμα. Σωστά ελληνικά, χωρίς emoji και markdown. Δεν επαναλαμβάνεις το previous_edition.
Απάντησε ΜΟΝΟ με ένα αντικείμενο JSON:
{"kicker":"ως 40 χαρακτήρες","head":"τίτλος ως 70 χαρακτήρες","items":[{"club":id,"head":"ως 60 χαρακτήρες","text":"160-300 χαρακτήρες"}]}`;

const WRITERS = {
  transfers: { by: "Φαμπρίτσιο Ρουφιάνο", role: "Μεταγραφικά" },
  matches: { by: "Γιώργος Αλφαδιάς", role: "Ανάλυση αγώνων" },
} as const;

function shapeBriefs(b: any, ids: Set<number>) {
  const seen = new Set<number>();
  const items = (Array.isArray(b?.items) ? b.items : [])
    .map((it: any) => ({ club: Number(it?.club), head: str(it?.head, 80), text: str(it?.text, 700) }))
    .filter((it: any) => ids.has(it.club) && it.head && it.text && !seen.has(it.club) && seen.add(it.club));
  return items.length >= Math.min(4, ids.size)
    ? { kicker: str(b?.kicker, 50) || "Οι σύλλογοι ένας-ένας", head: str(b?.head, 90) || "Ένας-ένας οι σύλλογοι", items }
    : null;
}

function shapeMpixto(c: any) {
  const body = (Array.isArray(c?.body) ? c.body : []).map((p: unknown) => str(p, 1200)).filter(Boolean).slice(0, 10);
  const head = str(c?.head, 120);
  if (!head || body.length < 2) throw new Error("κενή στήλη");
  const column = { col: "mpixto", by: "Χριστόφορος Παπακαμπίχτης", role: "Στο μπιχτό", kicker: str(c.kicker, 50) || "Στο μπιχτό", head, body };
  if (FORBIDDEN.test([column.kicker, head, ...body].join(" "))) throw new Error("απαγορευμένη αναφορά στη στήλη");
  return column;
}

function dayBriefs(raw: any, facts: any) {
  const b = shapeBriefs(raw, new Set<number>((facts?.clubs ?? []).map((c: any) => Number(c.id))));
  if (b && FORBIDDEN.test([b.kicker, b.head, ...b.items.flatMap((i: any) => [i.head, i.text])].join(" "))) throw new Error("απαγορευμένη αναφορά στο ένας-ένας");
  return b;
}

// Τα επιπλέον κομμάτια δεν ρίχνουν ποτέ το φύλλο: αν κάποιο δεν βγει, γράφεται στο log και δημοσιεύονται τα υπόλοιπα
async function optional<T>(name: string, f: () => Promise<T>): Promise<T | null> {
  try { return await f(); } catch (e) { console.error(name + " fail: " + String(e)); return null; }
}

function shapeDay(raw: any, facts: any, column: any = null, briefs: any = null) {
  const ids = new Set<number>((facts?.clubs ?? []).map((c: any) => Number(c.id)));
  const sec = (k: "transfers" | "matches") => {
    const s = raw?.[k] ?? {};
    const body = (Array.isArray(s.body) ? s.body : []).map((p: unknown) => str(p, 1200)).filter(Boolean).slice(0, 7);
    const head = str(s.head, 120);
    if (!head || body.length < 2) throw new Error("κενό κομμάτι: " + k);
    return { kicker: str(s.kicker, 50) || WRITERS[k].role, head, body, ...WRITERS[k] };
  };
  const t = sec("transfers"), m = sec("matches");
  const first = raw?.lead === "transfers" ? t : m, second = first === t ? m : t;
  const front = {
    ...first,
    club: ids.has(Number(raw?.club)) ? Number(raw.club) : null,
    photo: PHOTOS.includes(raw?.photo) ? raw.photo : first === m ? "matches.webp" : "transfers.webp",
    daily: String(facts?.covers_day ?? ""),
    ...(column ? { second: column, third: second } : { second }),
  };
  const all = [t, m].flatMap((s) => [s.kicker, s.head, ...s.body]).join(" ");
  if (FORBIDDEN.test(all)) throw new Error("απαγορευμένη αναφορά στο κείμενο");
  return { front, briefs };
}

const str = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");
const FORBIDDEN = /\bNPC\b|τεχνητ[ήη] νοημοσ|γλωσσικ[όο] μοντ[έε]λο|[a-z]{2,}_[a-z0-9_]+/i;

function shape(raw: any, facts: any) {
  const ids = new Set<number>((facts?.clubs ?? []).map((c: any) => Number(c.id)));
  const f = raw?.front ?? {};
  const body = (Array.isArray(f.body) ? f.body : []).map((p: unknown) => str(p, 1200)).filter(Boolean).slice(0, 8);
  const head = str(f.head, 120);
  if (!head || body.length < 3) throw new Error("κενό πρωτοσέλιδο");
  const front = {
    kicker: str(f.kicker, 50) || "Αποκλειστικό",
    head,
    body,
    club: ids.has(Number(f.club)) ? Number(f.club) : null,
    photo: PHOTOS.includes(f.photo) ? f.photo : DEFAULT_PHOTO[facts?.kind] ?? "paper.webp",
  };
  const briefs = shapeBriefs(raw?.briefs, ids);
  const all = [front.kicker, front.head, ...front.body, ...(briefs ? [briefs.head, ...briefs.items.flatMap((i: any) => [i.head, i.text])] : [])].join(" ");
  if (FORBIDDEN.test(all)) throw new Error("απαγορευμένη αναφορά στο κείμενο");
  return { front, briefs };
}

// «€68,05 εκ.» → «€68,1 εκ.», «€965,44 εκ.» → «€965 εκ.»: στην εφημερίδα τα μεγάλα ποσά γράφονται στρογγυλά (τα μικρά μένουν ακριβή)
const roundMoney = (t: string) =>
  t.replace(/€(\d+),(\d{1,2}) εκ\./g, (m, a, b) => {
    const v = Number(a + "." + b);
    if (v < 10) return m;
    const r = v >= 100 ? String(Math.round(v)) : (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, "").replace(".", ",");
    return "€" + r + " εκ.";
  });

// 77 (10/12): στο φύλλο αγωνιστικής πηγαίνουν και τα screenshots των στατιστικών (έως 4)· η διεύθυνση φεύγει από το JSON
function images(facts: any): string[] {
  const list = facts?.extra?.matches_in_depth;
  if (!Array.isArray(list)) return [];
  const urls: string[] = [];
  for (const m of list) {
    const u = typeof m?.stats_screenshot === "string" && /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\//.test(m.stats_screenshot) ? m.stats_screenshot : null;
    if (u && urls.length < 4) { urls.push(u); m.stats_screenshot = "εικόνα " + urls.length; } else if (m) m.stats_screenshot = null;
  }
  return urls;
}

async function write(facts: unknown, model: string, imgs: string[] = [], system: string = SYSTEM): Promise<{ raw: any; model: string }> {
  const text = "Στοιχεία για το νέο φύλλο:\n" + roundMoney(JSON.stringify(facts));
  const content = imgs.length
    ? [...imgs.flatMap((url, i) => [{ type: "text", text: "Εικόνα " + (i + 1) + ":" }, { type: "image", source: { type: "url", url } }]), { type: "text", text }]
    : text;
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model,
      max_tokens: 16000,
      output_config: { effort: "medium" },
      system,
      messages: [{ role: "user", content }],
    }),
    signal: AbortSignal.timeout(135000),
  });
  if (!r.ok) {
    const t = (await r.text()).slice(0, 200);
    // αν δεν φορτώθηκε κάποια εικόνα, το φύλλο γράφεται χωρίς εικόνες αντί να χαθεί
    if (imgs.length && r.status === 400 && /image|url|media/i.test(t)) { console.log("paper: χωρίς εικόνες · " + t); return write(facts, model, [], system); }
    throw new Error("anthropic " + r.status + " " + t);
  }
  const d = await r.json();
  console.log("paper usage: " + JSON.stringify(d.usage ?? {}));
  if (d.stop_reason && d.stop_reason !== "end_turn") throw new Error("το κείμενο κόπηκε (" + d.stop_reason + ")");
  const out = (d.content ?? []).filter((c: any) => c?.type === "text").map((c: any) => c.text).join("");
  const m = out.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("η απάντηση δεν είχε JSON");
  return { raw: JSON.parse(m[0]), model };
}

async function compose(key: string) {
  const { data: facts, error: fe } = await sb.rpc("efel_paper_facts", { p_key: key });
  if (fe || !facts) throw new Error("στοιχεία: " + (fe?.message ?? "κενά"));
  const day = key.startsWith("day:");
  const { data: extra } = day ? { data: null } : await sb.rpc("efel_paper_extra", { p_key: key });
  if (extra && typeof extra === "object" && Object.keys(extra).length) (facts as any).extra = extra;
  const { data: cm } = await sb.from("config").select("value").eq("key", "paper_model").maybeSingle();
  const want = typeof cm?.value === "string" && /^claude-[a-z0-9-]{3,40}$/.test(cm.value) ? cm.value : null;
  const use = want || Deno.env.get("PAPER_MODEL") || Deno.env.get("ASSISTANT_MODEL") || "claude-sonnet-5-5";
  const imgs = images(facts);
  if (!day) {
    const { raw, model } = await write(facts, use, imgs);
    return { ...shape(raw, facts), model };
  }
  const f = facts as any;
  const busy = (f.matches?.league_results_that_day?.length ?? 0) + (f.cup?.games_that_day?.length ?? 0) >= 3;
  const [{ raw, model }, column, briefs] = await Promise.all([
    write(facts, use, imgs, SYSTEM_DAY),
    optional("mpixto", async () => shapeMpixto((await write(facts, use, [], SYSTEM_MPIXTO)).raw)),
    busy ? optional("briefs", async () => dayBriefs((await write(facts, use, [], SYSTEM_BRIEFS)).raw, facts)) : null,
  ]);
  return { ...shapeDay(raw, facts, column, briefs), model };
}

async function work(id: number) {
  try {
    const { data: ed } = await sb.from("paper_editions").select("id,key,status").eq("id", id).maybeSingle();
    if (!ed || ed.status !== "writing") return;
    const { front, briefs, model } = await compose(String(ed.key));
    const { error: se } = await sb.rpc("efel_paper_save", { p_id: id, p_front: front, p_briefs: briefs, p_model: model });
    if (se) throw new Error("αποθήκευση: " + se.message);
    console.log("paper ok: " + ed.key + " · " + front.head);
  } catch (e) {
    console.error("paper fail: " + String(e));
    await sb.rpc("efel_paper_fail", { p_id: id, p_error: String((e as Error)?.message ?? e).slice(0, 300) });
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (!Deno.env.get("ANTHROPIC_API_KEY")) return json({ error: "no-key" }, 503);
  if (!key) {
    const { data, error } = await sb.rpc("efel_push_config");
    if (error || !data?.efel_push_key) return json({ error: "config" }, 500);
    key = String(data.efel_push_key);
  }
  if (req.headers.get("x-efel-key") !== key) return json({ error: "forbidden" }, 403);
  let id: number, dry: unknown;
  try { const b = await req.json(); id = Number(b.id); dry = b.dry; } catch { return json({ error: "body" }, 400); }
  if (typeof dry === "string") {
    try { return json(await compose(dry)); } catch (e) { return json({ error: String((e as Error)?.message ?? e).slice(0, 300) }, 500); }
  }
  if (!Number.isFinite(id)) return json({ error: "id" }, 400);
  // Η βάση δεν περιμένει την απάντηση (pg_net, 8 δευτ.): η συγγραφή συνεχίζει στο παρασκήνιο.
  const p = work(id);
  if (typeof EdgeRuntime !== "undefined" && EdgeRuntime?.waitUntil) EdgeRuntime.waitUntil(p);
  else await p;
  return json({ ok: true, id }, 202);
});
