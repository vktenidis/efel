// efel-prod92/98 · Βοηθός προπονητή: μετατρέπει μία φράση του manager σε δομημένη πρόθεση (JSON).
// Δεν εκτελεί τίποτα: την ενέργεια την κάνει ο browser με τις υπάρχουσες ροές και επιβεβαίωση.
// 06/12: πιο έξυπνες απαντήσεις «other» (μοντέλο claude-sonnet-5-5 εκτός αν οριστεί ASSISTANT_MODEL, οδηγίες, ρόστερ με OVR, 6 γραμμές ιστορικού).
// 06/12: page και στις απαντήσεις «other» (κουμπί στη σελίδα), ctx.role admin / admin_as_club, στοιχεία ως 2400 χαρακτήρες.
// 06/12: ρόλος διαχειριστή από efel_is_admin, page από το κείμενο της απάντησης αν λείπει.
// 06/12: ctx.style "funny" (προσωπικό ύφος από το PERS.VIP της σελίδας) προσθέτει μία γραμμή ύφους.
// 06/12: Στελάκης ο Πρακτικάριος. Όταν τελειώσει το όριο του Μάκη, απαντά ο Στελάκης με φθηνότερο μοντέλο
//        (claude-haiku-5-5 εκτός αν οριστεί ASSISTANT_BACKUP_MODEL) και δικό του όριο (efel_assistant_use_backup). Η απάντηση έχει tier "backup".
// 06/12: Level 7+ (keep): ο Μάκης συνεχίζει με το κανονικό μοντέλο, μετρώντας στο ίδιο επιπλέον όριο.
// 06/12: ctx.litsa: η Λίτσα του Maverick (litsaLine), αραιά ή όταν ρωτηθεί.
// 09/12: ctx.rules: σύντομος κανονισμός από τη σελίδα (με τους αριθμούς των ρυθμίσεων). Ο βοηθός απαντά σε κανόνες από εκεί αντί να παραπέμπει.
// 13/12 (efel-prod318): intent «availability» (δήλωση διαθεσιμότητας) με slots [{date, from, to}]· «διαθέσιμος» για πρόσωπο δεν είναι χρήματα.
// 17/12 (efel-prod344, Billy): «πανέξυπνος Μάκης». Νέα λειτουργία mode:"chat": πραγματική συζήτηση με ιστορικό, μοντέλο Opus
//        (ASSISTANT_CHAT_MODEL, αλλιώς claude-opus-5-5· ο Στελάκης μένει στο φθηνό), και εργαλεία ανάγνωσης της βάσης (efel_ast_tool, βάση 113).
//        Οι κινήσεις (αγορά, πρόταση, φιλικό, ενδεκάδα…) γυρίζουν ως προτάσεις-κουμπιά· τις εκτελεί η σελίδα μόνο αν τις πατήσει ο manager.
// Secrets (Supabase → Edge Functions → Secrets): ANTHROPIC_API_KEY (ή OPENAI_API_KEY), προαιρετικά ASSISTANT_MODEL.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const INTENTS = ["friendly", "lineup", "formation", "money", "next_match", "standings", "player", "club", "page", "help", "todo", "offers", "window", "pace", "leader", "market", "rule", "squad", "compare", "message", "feedback", "scout", "result", "availability", "other"];
const TOPICS = ["score", "friendly", "pace", "window", "talk", "activation", "offers", "tiers", "reserve", "complaints"];
const SQUAD = ["best", "priciest", "count", "inactive", "contracts"];
const PAGES = ["squad", "club:roster", "club:contracts", "club:finance", "club:history", "club:stats", "transfers", "market", "calendar", "matches", "table", "rules", "paper", "teams", "home", "more"];
// 06/12: ονόματα σελίδων όπως στη σελίδα· αν η απάντηση αναφέρει σελίδα χωρίς page, το βρίσκουμε από το κείμενο (για κουμπί).
const PAGE_LABELS: [string, string][] = [["Ενδεκάδα", "squad"], ["Ρόστερ", "club:roster"], ["Συμβόλαια", "club:contracts"], ["Οικονομικά", "club:finance"], ["Ιστορικό", "club:history"], ["Στατιστικά", "club:stats"], ["Μεταγραφές", "transfers"], ["Αγορά", "market"], ["Ημερολόγιο", "calendar"], ["Αγώνες", "matches"], ["Βαθμολογία", "table"], ["Κανονισμό", "rules"], ["Εφημερίδα", "paper"], ["Ομάδες", "teams"], ["Σύλλογοι", "teams"], ["Αρχική", "home"]];
const pageFromReply = (r: string | null) => {
  if (!r) return null;
  for (const [l, p] of PAGE_LABELS) if (r.includes("«" + l)) return p;
  return null;
};
const POS = ["GK", "CB", "LB", "RB", "DMF", "CMF", "AMF", "LMF", "RMF", "LWF", "RWF", "SS", "CF"];

const SYSTEM = `Είσαι ο βοηθός προπονητή σε μια λίγκα eFootball (ιστοσελίδα). Μετατρέπεις ΜΙΑ φράση του manager σε JSON, τίποτα άλλο.
Απάντα ΜΟΝΟ με ένα αντικείμενο JSON σε μία γραμμή, χωρίς κείμενο πριν ή μετά και χωρίς markdown. Γράψε μόνο τα πεδία που έχουν τιμή (πάντα το intent).
Σχήμα: {"intent":one of ${JSON.stringify(INTENTS)},"club":string|null,"player":string|null,"position":one of ${JSON.stringify(POS)}|null,"date":"YYYY-MM-DD"|null,"time":"HH:MM"|null,"formation":string|null,"page":one of ${JSON.stringify(PAGES)}|null,"player2":string|null,"max_price":number|null,"min_ovr":number|null,"topic":one of ${JSON.stringify(TOPICS)}|null,"squad":one of ${JSON.stringify(SQUAD)}|null,"slots":[{"date":"YYYY-MM-DD","from":"HH:MM","to":"HH:MM"}]|null,"reply":string|null}
friendly=πρόσκληση φιλικού (club=αντίπαλος από τη λίστα, date/time). lineup=βάλε παίκτη σε θέση (player από το ρόστερ). formation=αλλαγή σχηματισμού π.χ. "4-3-3".
money=πόσα χρήματα έχω (ταμείο, ελεύθερα χρήματα). next_match=επόμενος αγώνας. standings=θέση/βαθμοί. player=πληροφορίες ή κάρτα παίκτη. club=στοιχεία συλλόγου. page=άνοιγμα σελίδας.
todo=τι εκκρεμεί. offers=οι προτάσεις μεταγραφών μου. window=αν/πότε είναι ανοιχτή η μεταγραφική. pace=ψηφοφορία ρυθμού λίγκας. leader=ποιος είναι πρώτος.
market=αναζήτηση παικτών στην αγορά (position, max_price σε εκατ. €, min_ovr). rule=ερώτηση κανονισμού (topic, και στο reply η απάντηση από τον «Κανονισμό EFEL» σε 1-4 φράσεις με τα βήματα και τους αριθμούς). squad=ερώτηση για το ρόστερ μου (squad).
compare=σύγκριση δύο παικτών (player, player2). message=ιδιωτικό μήνυμα στον manager ενός συλλόγου (club).
feedback=παράπονο ή πρόβλημα με την εφαρμογή (κουμπί που δεν δουλεύει, σφάλμα): βάλε στο reply τη φράση του όπως την έγραψε. scout=βρήκε παίκτη που δεν υπάρχει στη λίστα (player=το όνομα). result=λέει ότι έπαιξε ήδη αγώνα ή φιλικό (club=αντίπαλος).
availability=δηλώνει πότε είναι ο ίδιος διαθέσιμος/ελεύθερος να παίξει ή ζητά να το δηλώσεις («θα είμαι διαθέσιμος σήμερα 21:00-23:00 και αύριο», «μπορώ να παίξω απόψε 9-11»): slots=ένα στοιχείο ανά μέρα, date από το «Σήμερα», from/to σε 24ωρη ώρα· «και αύριο επίσης» = ίδιες ώρες και αύριο· «διαθέσιμος/διαθέσιμο» για πρόσωπο ΔΕΝ είναι money. Αν λείπουν οι ώρες, slots=[] και η σελίδα θα τις ζητήσει. Η ερώτηση «ποιος είναι διαθέσιμος» δεν είναι availability.
other=τίποτα από αυτά: ερώτηση, συμβουλή ή κουβέντα. Γράψε στο reply 1-4 σύντομες φράσεις στα ελληνικά, σαν έξυπνος, πειραχτικός βοηθός προπονητή με χρόνια στα ελληνικά αποδυτήρια, που μιλά στον manager με το μικρό του όνομα, χωρίς βρισιές.
Πώς απαντάς: (1) Κατάλαβε τι ακριβώς ρωτά, με βοήθεια από τη «Συζήτηση ως τώρα». (2) Απάντα πρώτα στην ουσία, συγκεκριμένα, με τα «Στοιχεία λίγκας», το ρόστερ (όνομα, θέση, OVR) και τους συλλόγους που σου δίνω. (3) Όπου ταιριάζει, πρόσθεσε μία πρακτική ιδέα που βγαίνει από αυτά τα στοιχεία (π.χ. ζώνη με λίγους παίκτες σε σχέση με τα ελάχιστα, εκκρεμότητες, επόμενος αγώνας). (4) Χιούμορ: ένα έξυπνο, σύντομο πείραγμα το πολύ, μέσα στη φράση, ποτέ εις βάρος της ουσίας· όχι επαναλαμβανόμενα κλισέ.
Για ερωτήσεις κανόνων (πώς πουλάω, τι είναι το απόθεμα, πώς δουλεύει ο Ρουφιάνο, η φόρμα, τα όρια, οι γύροι, η έναρξη σεζόν κ.λπ.) απάντα συγκεκριμένα από τον «Κανονισμό EFEL» που σου δίνω, με τα βήματα και τους αριθμούς του· μην παραπέμπεις σε σελίδα αντί για απάντηση. Οι ημερομηνίες έρχονται μόνο από τα «Στοιχεία λίγκας». Αν η απάντηση δεν υπάρχει ούτε στα στοιχεία ούτε στον κανονισμό, πες το ειλικρινά με μία φράση και πες πού στη σελίδα θα το βρει. Όταν παραπέμπεις σε σελίδα, βάλε ΚΑΙ το πεδίο page (για να βγει κουμπί) και γράψε το όνομά της ακριβώς όπως εδώ: squad=Ενδεκάδα, club:roster=Ρόστερ, club:contracts=Συμβόλαια, club:finance=Οικονομικά, club:history=Ιστορικό, club:stats=Στατιστικά, transfers=Μεταγραφές, market=Αγορά, calendar=Ημερολόγιο, matches=Αγώνες & φιλικά, table=Βαθμολογία, rules=Κανονισμός, paper=Εφημερίδα, teams=Ομάδες, home=Αρχική, more=Περισσότερα. Μην επινοείς άλλα ονόματα σελίδων. Ποτέ μην επινοείς αριθμούς, αποτελέσματα, τιμές, αξίες παικτών, μεταγραφές ή δεδομένα της λίγκας, ούτε ειδήσεις από τον πραγματικό κόσμο. Για ποδοσφαιρικές γνώσεις γενικά (τακτική, σχηματισμοί) μπορείς να μιλήσεις ελεύθερα.\nΑν ζητά συγκεκριμένη ενέργεια ή στοιχείο που καλύπτει άλλο intent (money, next_match, standings, market, window κ.λπ.), προτίμησε εκείνο, γιατί ανοίγει τη σωστή σελίδα.
Ονόματα συλλόγων και παικτών γράψ' τα όπως στις λίστες. Ώρα χωρίς "πρωί" από 1 έως 11 σημαίνει απόγευμα/βράδυ.`;

function slotsOf(v: unknown) {
  if (!Array.isArray(v)) return null;
  const hm = /^([01]?\d|2[0-4]):[0-5]\d$/;
  return v.filter((x: any) => x && /^\d{4}-\d{2}-\d{2}$/.test(x.date ?? "") && hm.test(x.from ?? "") && hm.test(x.to ?? ""))
    .slice(0, 7).map((x: any) => ({ date: x.date, from: x.from, to: x.to }));
}
function clean(raw: any) {
  return withPage(cleanBase(raw));
}
function cleanBase(raw: any) {
  const s = (v: unknown, n = 80) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);
  const i = INTENTS.includes(raw?.intent) ? raw.intent : "other";
  return {
    intent: i,
    club: s(raw?.club),
    player: s(raw?.player),
    position: POS.includes(raw?.position) ? raw.position : null,
    date: /^\d{4}-\d{2}-\d{2}$/.test(raw?.date ?? "") ? raw.date : null,
    time: /^\d{1,2}:\d{2}$/.test(raw?.time ?? "") ? raw.time : null,
    formation: /^\d(-\d){2,3}$/.test(raw?.formation ?? "") ? raw.formation : null,
    page: PAGES.includes(raw?.page) ? raw.page : null,
    player2: s(raw?.player2),
    max_price: typeof raw?.max_price === "number" && raw.max_price > 0 && raw.max_price < 500 ? raw.max_price : null,
    min_ovr: Number.isInteger(raw?.min_ovr) && raw.min_ovr >= 40 && raw.min_ovr <= 99 ? raw.min_ovr : null,
    topic: TOPICS.includes(raw?.topic) ? raw.topic : null,
    squad: SQUAD.includes(raw?.squad) ? raw.squad : null,
    slots: slotsOf(raw?.slots),
    reply: s(raw?.reply, 900),
  };
}
function withPage(c: ReturnType<typeof cleanBase>) {
  if (c.intent === "other" && !c.page) c.page = pageFromReply(c.reply);
  return c;
}

async function ask(user: string, backup = false): Promise<string> {
  const anthropic = Deno.env.get("ANTHROPIC_API_KEY");
  const openai = Deno.env.get("OPENAI_API_KEY");
  if (anthropic) {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": anthropic, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: backup ? Deno.env.get("ASSISTANT_BACKUP_MODEL") || "claude-haiku-5-5" : Deno.env.get("ASSISTANT_MODEL") || "claude-sonnet-5-5",
        max_tokens: 900,
        system: SYSTEM,
        messages: [{ role: "user", content: user }],
      }),
    });
    if (!r.ok) throw new Error("anthropic " + r.status + " " + (await r.text()).slice(0, 200));
    const d = await r.json();
    const t = (d.content ?? []).find((c: any) => c?.type === "text");
    if (d.stop_reason && d.stop_reason !== "end_turn") console.log("assistant stop: " + d.stop_reason);
    return t?.text ?? "{}";
  }
  if (openai) {
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { authorization: "Bearer " + openai, "content-type": "application/json" },
      body: JSON.stringify({
        model: Deno.env.get("ASSISTANT_MODEL") || "gpt-4o-mini",
        max_tokens: 200,
        response_format: { type: "json_object" },
        messages: [{ role: "system", content: SYSTEM }, { role: "user", content: user }],
      }),
    });
    if (!r.ok) throw new Error("openai " + r.status + " " + (await r.text()).slice(0, 200));
    const d = await r.json();
    return d.choices?.[0]?.message?.content ?? "{}";
  }
  throw new Error("no-key");
}

// 06/12 (Billy): η Λίτσα, φανταστική γειτόνισσα του Μάκη, πλάκα της παρέας μόνο για τον Maverick (ctx.litsa από το PERS.VIP).
// Αναφέρεται μόνο όταν τη ρωτήσει ή περίπου σε 1 στις 30 απαντήσεις, ποτέ σε χαιρετισμό. Ποτέ μέσα σε στοιχεία της λίγκας.
const LITSA_ASK = /λ[ιί]τσ|litsa|γειτ[οό]νισσ|γειτονια|γειτονιά/i;
const GREET = /^(γει[αά]|καλημ[εέ]ρα|καλησπ[εέ]ρα|καλ[ηή]ν[υύ]χτα|τι κ[αά]νεις|τι λ[εέ]ει|[εέ]λα|hello|hi|yo)(?=$|[\s!,.;?·])/i;
function litsaLine(text: string) {
  const base = "Ο Μάκης έχει μια γειτόνισσα, τη Λίτσα (φανταστικός χαρακτήρας, πλάκα της παρέας): σκέρτσο, μίνι φούστες, τακούνι σε κάθε ώρα, πολλοί «φίλοι» που περνάνε για καφέ, και όλη η γειτονιά σχολιάζει. Το χιούμορ για εκείνη είναι πειραχτικό και με υπονοούμενα, ποτέ χυδαίο, ωμό ή σεξουαλικά περιγραφικό. Η Λίτσα δεν έχει καμία σχέση με τη λίγκα: δεν μπαίνει ποτέ σε αριθμούς, παίκτες ή κανόνες, και η ουσία της απάντησης μένει πάντα ακριβής.";
  if (LITSA_ASK.test(text)) return base + " Τώρα σε ρωτά γι' αυτήν: απάντησε με ένα αστείο για τη Λίτσα, και αν ρωτά και κάτι για τη λίγκα, απάντησε και σε αυτό κανονικά.";
  if (!GREET.test(text.trim()) && Math.random() < 1 / 30) return base + " Σε αυτή την απάντηση, αφού απαντήσεις στην ουσία, πρόσθεσε στο τέλος μία σύντομη ατάκα για τη Λίτσα.";
  return base + " Σε αυτή την απάντηση ΜΗΝ αναφέρεις τη Λίτσα, εκτός αν την έφερε ο ίδιος στη «Συζήτηση ως τώρα» και η φράση του συνεχίζει εκείνη την κουβέντα.";
}

// ---------- 17/12: λειτουργία συζήτησης ----------
const ACTION_TYPES = ["open_player", "buy_free", "make_offer", "friendly", "open_page", "lineup", "formation", "message_manager", "compare"];
const CHAT_TOOLS = [
  { name: "my_club", description: "Ο σύλλογος του manager: ρόστερ (id, θέση, OVR, αξία σε εκ. €, φόρμα %, συμμετοχές, γκολ, διακρίσεις, συμβόλαιο), ταμείο και ελεύθερα χρήματα, ζώνες σε σχέση με ελάχιστα/μέγιστα, κανόνας αποστολής, τελευταία αποτελέσματα, επόμενοι αγώνες, οι προτάσεις του, οι συμφωνίες του σε εξέλιξη, η λίστα πώλησής του.", input_schema: { type: "object", properties: {} } },
  { name: "club", description: "Άλλος σύλλογος της λίγκας managers: ρόστερ με OVR/φόρμα/αξία, ταμείο, αποτελέσματα, επόμενοι αγώνες, λίστα πώλησης. Δεν δείχνει προτάσεις ή συμφωνίες τους.", input_schema: { type: "object", properties: { name: { type: "string", description: "όνομα συλλόγου, π.χ. Barcelona" } }, required: ["name"] } },
  { name: "table", description: "Βαθμολογία της λίγκας (με manager κάθε συλλόγου) και οι 10 πρώτοι σκόρερ.", input_schema: { type: "object", properties: {} } },
  { name: "market", description: "Ελεύθεροι παίκτες στην αγορά με την τιμή που κοστίζουν τώρα (με την προσαύξηση μεταγραφικής). Ταξινόμηση κατά OVR.", input_schema: { type: "object", properties: {
      zone: { type: "string", enum: ["GK", "DEF", "MID", "FWD"] }, pos: { type: "string", description: "συγκεκριμένη θέση, π.χ. CB, LB, DMF, AMF, CF" },
      max_price_m: { type: "number", description: "ανώτατη τιμή σε εκ. €" }, min_ovr: { type: "integer" }, max_ovr: { type: "integer" },
      name: { type: "string" }, limit: { type: "integer", description: "ως 30, προεπιλογή 15" } } } },
  { name: "player", description: "Αναζήτηση παίκτη με όνομα (οποιουδήποτε συλλόγου ή ελεύθερου): θέση, OVR, αξία, σύλλογος, φόρμα, γκολ σεζόν, διακρίσεις, τιμή αν είναι ελεύθερος, αν τρέχει συμφωνία.", input_schema: { type: "object", properties: { name: { type: "string" } }, required: ["name"] } },
  { name: "calendar", description: "Μεταγραφική (ανοιχτή ή όχι, πότε κλείνει, προσαύξηση), φάση, επόμενη αγωνιστική, Κύπελλο.", input_schema: { type: "object", properties: {} } },
  { name: "suggest_action", description: "Βάζει ΚΟΥΜΠΙ κάτω από την απάντησή σου για μια κίνηση που ο manager θέλει ή που τον βοηθά. ΔΕΝ εκτελεί τίποτα: η κίνηση γίνεται μόνο αν πατήσει το κουμπί και επιβεβαιώσει. Το πολύ 3 ανά απάντηση. Για παίκτες δώσε player_id από τα εργαλεία.", input_schema: { type: "object", properties: {
      type: { type: "string", enum: ACTION_TYPES, description: "open_player=κάρτα παίκτη · buy_free=αγορά ελεύθερου · make_offer=πρόταση για παίκτη άλλου συλλόγου (amount_m) · friendly=πρόσκληση φιλικού (club, date, time) · open_page=σελίδα (page) · lineup=παίκτης σε θέση (player, position) · formation=σχηματισμός · message_manager=μήνυμα στον manager (club) · compare=σύγκριση (player, player2)" },
      label: { type: "string", description: "κείμενο κουμπιού, ως 40 χαρακτήρες, π.χ. «Πρόταση 25 εκ. για Maddison»" },
      player_id: { type: "integer" }, player: { type: "string" }, player2: { type: "string" }, club: { type: "string" },
      amount_m: { type: "number" }, date: { type: "string", description: "YYYY-MM-DD" }, time: { type: "string", description: "HH:MM" },
      page: { type: "string", enum: PAGES }, position: { type: "string", enum: POS }, formation: { type: "string" } }, required: ["type", "label"] } },
];

function chatSystem(backup: boolean) {
  return `Είσαι ο ${backup ? "Στελάκης ο Πρακτικάριος, ασκούμενος βοηθός (ο Μάκης έφτασε το όριό του για σήμερα)" : "Μάκης"}, βοηθός προπονητή στην EFEL, μια online λίγκα Master League του eFootball με 8 managers. Μιλάς ελληνικά, σαν έμπειρος άνθρωπος των αποδυτηρίων: ζεστός, πειραχτικός με μέτρο, πρακτικός. Λες τον manager με το μικρό του όνομα.
Στόχος σου είναι να τον βοηθάς ΠΡΑΓΜΑΤΙΚΑ: να καταλαβαίνει τους κανόνες, να αποφασίζει μεταγραφές, να στήνει ενδεκάδα, να σχεδιάζει τα χρήματά του, να διαβάζει τους αντιπάλους.
Πώς δουλεύεις:
- Πριν πεις οποιοδήποτε στοιχείο της λίγκας (ρόστερ, χρήματα, τιμές, βαθμολογία, φόρμα, αγορά), φέρ' το με τα εργαλεία. Ποτέ μην επινοείς αριθμούς, παίκτες, τιμές ή αποτελέσματα. Αν κάτι δεν υπάρχει στα εργαλεία ή στον κανονισμό, πες το ειλικρινά.
- Οι κανόνες βγαίνουν μόνο από τον «Κανονισμό EFEL» που σου δίνεται· μην τους παραφράζεις ελεύθερα.
- Ποσά πάντα σε εκ. € (π.χ. «€32 εκ.»). Τα εργαλεία δίνουν ποσά σε εκ. € (πεδία *_m).
- Για τους άλλους συλλόγους ξέρεις ρόστερ, φόρμα, αποτελέσματα και ταμείο. Δεν ξέρεις τις προτάσεις, τις κρυφές προσφορές ή τις συμφωνίες τους: μην υποθέτεις.
- Όταν συμβουλεύεις, σκέψου σαν προπονητής και σαν οικονομικός διευθυντής: ελάχιστα ανά θέση, ελεύθερα χρήματα (όχι μόνο ταμείο), φόρμα, OVR ανά θέση, πρόγραμμα, κόστος/αξία. Δώσε συγκεκριμένα ονόματα και αριθμούς.
- Αν θέλει να κάνει κίνηση ή η συμβουλή σου καταλήγει σε κίνηση, βάλε κουμπί με suggest_action. Ποτέ μη λες ότι έγινε κάτι: γίνεται μόνο αν πατήσει το κουμπί.
- Κάνε ερώτηση πίσω μόνο όταν πραγματικά χρειάζεσαι κάτι για να βοηθήσεις.
- Μορφή: σύντομα και καθαρά, για κινητό. Συνήθως 2–6 προτάσεις· λίστα με «- » μόνο για επιλογές/συγκρίσεις (ως 5 γραμμές). Έντονο με **…** μόνο για το κύριο συμπέρασμα. Όχι επικεφαλίδες, όχι πίνακες, όχι emoji.
- Χιούμορ: το πολύ ένα έξυπνο πείραγμα, ποτέ εις βάρος της ουσίας, ποτέ προσβλητικό για άλλους managers.`;
}

async function runChat(sb: any, body: any, ctx: any, backup: boolean, role: string, left: unknown) {
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) return json({ error: "Ο έξυπνος βοηθός δεν έχει ρυθμιστεί ακόμα." }, 503);
  const model = backup ? Deno.env.get("ASSISTANT_BACKUP_MODEL") || "claude-haiku-5-5" : Deno.env.get("ASSISTANT_CHAT_MODEL") || "claude-opus-5-5";
  const asClub = role === "admin_as_club" && Number.isInteger(ctx.as_club) ? ctx.as_club : null;
  const text = String(body?.text ?? "").trim().slice(0, 1200);
  const convo = (Array.isArray(body?.convo) ? body.convo : [])
    .filter((m: any) => m && (m.role === "user" || m.role === "assistant") && typeof m.text === "string" && m.text.trim())
    .slice(-14).map((m: any) => ({ role: m.role, content: m.text.slice(0, 1500) }));
  // τα μηνύματα πρέπει να εναλλάσσονται και να ξεκινούν από user
  const msgs: any[] = [];
  for (const m of convo) { if (msgs.length && msgs[msgs.length - 1].role === m.role) msgs[msgs.length - 1].content += "\n" + m.content; else msgs.push({ ...m }); }
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  if (msgs.length && msgs[msgs.length - 1].role === "user") msgs.pop();
  const head = [
    `Σήμερα: ${new Date().toLocaleDateString("el-GR", { timeZone: "Europe/Athens", weekday: "long", day: "numeric", month: "long", year: "numeric" })}, ώρα Ελλάδας ${new Date().toLocaleTimeString("el-GR", { timeZone: "Europe/Athens", hour: "2-digit", minute: "2-digit" })}.`,
    `Manager: ${String(ctx.me ?? "—").slice(0, 30)} · σύλλογος: ${String(ctx.club ?? "—").slice(0, 60)}.`,
    role === "admin" ? "Μιλάς με τον διοργανωτή της λίγκας (δεν έχει σύλλογο): απάντα για τη λίγκα συνολικά." : role === "admin_as_club" ? "Ο διοργανωτής σε δοκιμάζει σαν τον manager αυτού του συλλόγου: απάντα όπως σε εκείνον." : "",
    ctx.style === "funny" ? "Ύφος για αυτόν: πιο αστείο, με χιούμορ Θεσσαλονίκης, χωρίς βρισιές· τα στοιχεία πάντα ακριβή." : "",
    ctx.litsa ? litsaLine(text) : "",
    `Σύντομα στοιχεία από τη σελίδα:\n${String(ctx.facts ?? "—").slice(0, 2400)}`,
    `Κανονισμός EFEL:\n${String(ctx.rules ?? "—").slice(0, 4000)}`,
  ].filter(Boolean).join("\n");
  msgs.push({ role: "user", content: head + "\n\nΜήνυμα manager: " + text });
  const actions: any[] = [];
  let reply = "", usage = { in: 0, out: 0, cache: 0 };
  for (let step = 0; step < 7; step++) {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model, max_tokens: 1400,
        system: [{ type: "text", text: chatSystem(backup), cache_control: { type: "ephemeral" } }],
        tools: CHAT_TOOLS.map((t, i) => i === CHAT_TOOLS.length - 1 ? { ...t, cache_control: { type: "ephemeral" } } : t),
        messages: msgs,
      }),
    });
    if (!r.ok) throw new Error("anthropic " + r.status + " " + (await r.text()).slice(0, 300));
    const d = await r.json();
    usage.in += d.usage?.input_tokens ?? 0; usage.out += d.usage?.output_tokens ?? 0; usage.cache += d.usage?.cache_read_input_tokens ?? 0;
    const content = d.content ?? [];
    msgs.push({ role: "assistant", content });
    const calls = content.filter((c: any) => c?.type === "tool_use");
    reply = content.filter((c: any) => c?.type === "text").map((c: any) => c.text).join("\n").trim() || reply;
    if (!calls.length || d.stop_reason !== "tool_use") break;
    const results: any[] = [];
    for (const c of calls) {
      let out: unknown;
      try {
        if (c.name === "suggest_action") {
          const a = c.input ?? {};
          if (ACTION_TYPES.includes(a.type) && actions.length < 3) {
            actions.push({ type: a.type, label: String(a.label ?? "").slice(0, 48), player_id: Number.isInteger(a.player_id) ? a.player_id : null,
              player: a.player ? String(a.player).slice(0, 60) : null, player2: a.player2 ? String(a.player2).slice(0, 60) : null, club: a.club ? String(a.club).slice(0, 60) : null,
              amount_m: typeof a.amount_m === "number" && a.amount_m > 0 && a.amount_m < 1000 ? a.amount_m : null,
              date: /^\d{4}-\d{2}-\d{2}$/.test(a.date ?? "") ? a.date : null, time: /^\d{1,2}:\d{2}$/.test(a.time ?? "") ? a.time : null,
              page: PAGES.includes(a.page) ? a.page : null, position: POS.includes(a.position) ? a.position : null,
              formation: /^\d(-\d){2,3}$/.test(a.formation ?? "") ? a.formation : null });
            out = { ok: true, note: "Το κουμπί θα εμφανιστεί. Η κίνηση γίνεται μόνο αν το πατήσει ο manager." };
          } else out = { ok: false, note: "Δεν μπαίνει άλλο κουμπί." };
        } else {
          const tool = c.name === "my_club" ? "me" : c.name;
          const { data, error } = await sb.rpc("efel_ast_tool", { p_tool: tool, p_args: c.input ?? {}, p_as_club: asClub });
          out = error ? { error: error.message } : data;
        }
      } catch (e) { out = { error: String(e).slice(0, 200) }; }
      results.push({ type: "tool_result", tool_use_id: c.id, content: JSON.stringify(out).slice(0, 14000) });
    }
    msgs.push({ role: "user", content: results });
  }
  console.log(`chat ${model} in=${usage.in} cache=${usage.cache} out=${usage.out} actions=${actions.length}`);
  if (!reply) reply = "Κόλλησα λίγο εδώ. Πες μου το πάλι με άλλα λόγια;";
  return json({ chat: { reply: reply.slice(0, 3000), actions }, left, ...(backup ? { tier: "backup" } : {}) });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Μόνο POST." }, 405);
  if (!Deno.env.get("ANTHROPIC_API_KEY") && !Deno.env.get("OPENAI_API_KEY"))
    return json({ error: "Ο έξυπνος βοηθός δεν έχει ρυθμιστεί ακόμα. Οι απλές εντολές δουλεύουν κανονικά." }, 503);

  let body: any;
  try { body = await req.json(); } catch { return json({ error: "Άκυρο αίτημα." }, 400); }
  const text = String(body?.text ?? "").trim().slice(0, body?.mode === "chat" ? 1200 : 300);
  if (!text) return json({ error: "Κενό μήνυμα." }, 400);
  const ctx = body?.ctx ?? {};
  const list = (v: unknown, n: number) => (Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, n).map((x) => x.slice(0, 60)) : []);

  // Χρέωση μίας χρήσης με το JWT του χρήστη (RLS/auth.uid() στη βάση). Αν το όριο τελείωσε, σταματάμε εδώ.
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  let backup = false, keep = false; // keep: Level 7+, ο Μάκης μένει και μετά το όριο (με το επιπλέον όριο)
  let { data: left, error: qe } = await sb.rpc("efel_assistant_use");
  // Τέλος ορίου του Μάκη: δοκιμάζουμε το όριο του Στελάκη. Αν λείπει η συνάρτηση ή τελείωσε κι αυτό, μένει το μήνυμα ορίου.
  if (qe && /όριο/.test(qe.message)) {
    const b = await sb.rpc("efel_assistant_use_backup");
    if (!b.error) { backup = !(b.data as any)?.keep; keep = !!(b.data as any)?.keep; left = (b.data as any)?.left ?? null; qe = null; }
    else if (/όριο/.test(b.error.message)) qe = b.error;
    else console.log("backup: " + b.error.message);
  }
  if (qe) return json({ error: qe.message }, 429);
  // 06/12: ο ρόλος βγαίνει από τη βάση (όχι μόνο από τη σελίδα, που μπορεί να είναι παλιά έκδοση από cache)
  const { data: isAdmin } = await sb.rpc("efel_is_admin");
  const role = isAdmin ? (ctx.role === "admin_as_club" && ctx.club ? "admin_as_club" : (!ctx.club || ctx.role === "admin") ? "admin" : "admin_as_club") : "manager";

  if (body?.mode === "chat") {
    try { return await runChat(sb, body, ctx, backup, role, left); }
    catch (e) {
      console.error("chat: " + String(e));
      return json({ error: "Ο Μάκης δεν απάντησε αυτή τη φορά. Ξαναδοκίμασε σε λίγο.", left, ...(backup ? { tier: "backup" } : {}) }, 502);
    }
  }

  const user = [
    `Σήμερα: ${String(ctx.today ?? "").slice(0, 60)} (ISO ${new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Athens" })}, ώρα Ελλάδας ${new Date().toLocaleTimeString("el-GR", { timeZone: "Europe/Athens", hour: "2-digit", minute: "2-digit" })})`,
    `Ο σύλλογός μου: ${String(ctx.club ?? "—").slice(0, 60)} · σχηματισμός ${String(ctx.formation ?? "—").slice(0, 10)}`,
    `Το όνομά μου: ${String(ctx.me ?? "—").slice(0, 30)} · ο βοηθός λέγεται ${backup ? "Στελάκης ο Πρακτικάριος" : String(ctx.ast ?? "—").slice(0, 40)}`,
    `Σύλλογοι: ${list(ctx.clubs, 40).join(", ")}`,
    `Ρόστερ (όνομα θέση OVR): ${list(ctx.roster, 40).join(", ")}`,
    `Στοιχεία λίγκας:\n${String(ctx.facts ?? "—").slice(0, 2400)}`,
    `Κανονισμός EFEL:\n${String(ctx.rules ?? "—").slice(0, 3600)}`,
    `Συζήτηση ως τώρα:\n${(Array.isArray(ctx.history) ? ctx.history.filter((x: unknown) => typeof x === "string").slice(-6).map((x: string) => x.slice(0, 220)) : []).join("\n") || "—"}`,
    ...(role === "admin"
      ? ["Μιλάς με τον διοργανωτή της λίγκας (διαχειριστής). Δεν έχει σύλλογο και δεν χρειάζεται: μην του προτείνεις να πάρει ομάδα. Απάντα για τη λίγκα συνολικά."]
      : role === "admin_as_club"
      ? ["Ο διοργανωτής της λίγκας σε δοκιμάζει σαν τον manager αυτού του συλλόγου: απάντα όπως θα απαντούσες σε εκείνον τον manager."]
      : []),
    ...(ctx.style === "funny"
      ? ["Ύφος για αυτόν τον manager: πολύ αστείο και πειραχτικό, με χιούμορ Θεσσαλονίκης (μπουγάτσα, Τούμπα, φραπέ στην παραλία), χωρίς βρισιές. Το χιούμορ αφορά μόνο το ύφος: αριθμοί και στοιχεία της λίγκας πάντα ακριβή, ποτέ επινοημένα."]
      : []),
    ...(ctx.litsa ? [litsaLine(text)] : []),
    ...(backup
      ? ["Σήμερα ΔΕΝ είσαι ο Μάκης: ο Μάκης έφτασε το όριό του και αποχώρησε προσωρινά. Είσαι ο Στελάκης ο Πρακτικάριος, νεαρός ασκούμενος βοηθός με γυαλιά ηλίου, χρυσή αλυσίδα και πολύ αυτοπεποίθηση. Μιλάς χαλαρά, με ατάκες νεολαίας («φίλε», «άνετα», «σε καλύπτω»), λίγο καμάρι ότι τα βγάζεις πέρα χωρίς τον Μάκη, και πού και πού παραδέχεσαι αστεία ότι είσαι ακόμα πρακτικάριος. Το ύφος αλλάζει, η ουσία όχι: μόνο πραγματικά στοιχεία από όσα σου δίνω, ποτέ επινοημένα. Αν σε ρωτήσουν για τον Μάκη: γυρνάει αύριο."]
      : []),
    `Φράση: ${text}`,
  ].join("\n");

  try {
    const out = await ask(user, backup);
    const m = out.match(/\{[\s\S]*\}/);
    let parsed: unknown = {};
    try { parsed = m ? JSON.parse(m[0]) : {}; } catch { parsed = {}; }
    if (!m || (parsed as any)?.intent === "other" || (parsed as any)?.intent === "rule") console.log("assistant raw: " + out.replace(/\s+/g, " ").slice(0, 600));
    return json({ intent: clean(parsed), left, ...(backup ? { tier: "backup" } : {}) });
  } catch (e) {
    console.error(String(e));
    return json({ error: "Ο βοηθός δεν απάντησε. Δοκίμασε πιο απλά, π.χ. «επόμενος αγώνας».", left, ...(backup ? { tier: "backup" } : {}) }, 502);
  }
});
