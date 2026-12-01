S = {}

LIVE = lambda n, t: f'<div class="live rise" style="--i:2"><x-shape kind="ellipse"></x-shape><p>LIVE DEMO {n} · {t}</p></div>'

S['paper'] = '''<section id="paper" class="paper">
<div class="laptop slidein" style="left:724px;top:196px;box-shadow:0 40px 90px rgba(60,40,10,.35),0 0 0 2px #C9B98F"><img class="kbup" src="{{d_paper}}" alt="Πρωτοσέλιδο της εφημερίδας της EFEL"></div>
<div class="base slidein" style="left:684px;top:888px;width:1148px"></div>
''' + LIVE(5, 'Εφημερίδα') + '''
<div class="eb rise"><div class="slash"></div><p>Η ΕΦΗΜΕΡΙΔΑ ΤΗΣ EFEL</p></div>
<h2 class="rise" style="--i:1;width:552px">Κάθε αγωνιστική, ένα πρωτοσέλιδο</h2>
<div class="legend" style="width:552px;gap:24px">
<div class="irow rise" style="--i:3"><div class="ic"><x-icon name="Book"></x-icon></div><div class="t"><h3>Ρεπορτάζ</h3><p>Ο αγώνας της αγωνιστικής, με τίτλο και άρθρο.</p></div></div>
<div class="irow rise" style="--i:4"><div class="ic"><x-icon name="Chart"></x-icon></div><div class="t"><h3>Αγορά</h3><p>Οι ακριβότερες μεταγραφές της εβδομάδας.</p></div></div>
<div class="irow rise" style="--i:5"><div class="ic"><x-icon name="Activity"></x-icon></div><div class="t"><h3>Φόρμα</h3><p>Σερί, βαθμολογίες και οι άλλες λίγκες.</p></div></div>
</div>
<p class="foot">Γράφεται μόνο από πραγματικά αποτελέσματα και πραγματικές κινήσεις.</p>
<aside>Κάθε αγωνιστική γράφει το δικό της πρωτοσέλιδο.

Η εφημερίδα της EFEL γράφεται μόνη της, μόνο από πραγματικά αποτελέσματα και πραγματικές κινήσεις. Κανείς δεν τη γράφει με το χέρι. Ούτε εγώ.

Έχει ρεπορτάζ για τον αγώνα της αγωνιστικής, με τίτλο, εμβλήματα και άρθρο. Έχει την αγορά: τις ακριβότερες μεταγραφές. Και έχει τη φόρμα: ποιος είναι σε σερί, ποιος έχει την καλύτερη επίθεση, τι γίνεται στις άλλες λίγκες.

Τι θα γράψει για εσάς; Αυτό εξαρτάται από εσάς. Κερδίστε και θα το δείτε. Χάστε και… πάλι θα το δείτε.

[OBS: σκηνή «Demo υπολογιστή». LIVE DEMO 5.]</aside>
</section>'''

S['talk'] = '''<section id="talk">
<div class="slidein" style="position:absolute;left:1380px;top:126px;width:384px;height:831px;border-radius:44px;overflow:hidden;box-shadow:0 40px 90px rgba(0,0,0,.65),0 0 60px rgba(246,184,28,.3)"><img class="kbq" src="{{m_chat}}" alt="Η Συνομιλία με όλους τους managers" style="width:384px;height:831px;object-fit:cover"></div>
<p class="mk" style="--i:0;left:1318px;top:270px">1</p>
<p class="mk" style="--i:1;left:1682px;top:210px">2</p>
<p class="mk" style="--i:2;left:1318px;top:860px">3</p>
''' + LIVE(6, 'Ειδοποιήσεις') + '''
<div class="eb rise"><div class="slash"></div><p>ΕΠΙΚΟΙΝΩΝΙΑ</p></div>
<h2 class="rise" style="--i:1;width:1060px">Ένα κουμπί για όλα</h2>
<div class="legend" style="width:1060px">
<div class="li rise" style="--i:3"><p class="n">1</p><div class="t"><h3>Ποιος είναι εδώ</h3><p>Τα εμβλήματα δείχνουν ποιος είναι online. Πάτα ένα για ιδιωτική συζήτηση.</p></div></div>
<div class="li rise" style="--i:4"><p class="n">2</p><div class="t"><h3>Ο Βοηθός σου</h3><p>Του γράφεις όπως μιλάς: «φιλικό με Arsenal μεθαύριο στις 20:00».</p></div></div>
<div class="li rise" style="--i:5"><p class="n">3</p><div class="t"><h3>Ειδοποιήσεις</h3><p>Προτάσεις, σκορ, ώρες, μηνύματα. Στο κινητό, και με κλειστή εφαρμογή.</p></div></div>
</div>
<p class="rise gold-t" style="--i:7;width:1060px;font-size:34px;font-weight:600">Ο Βοηθός σου έχει όνομα. Γνωρίστε τον μόνοι σας.</p>
<aside>Επικοινωνία. Ένα κουμπί για όλα: το κίτρινο, κάτω δεξιά.

Ένα: η Συνομιλία με όλους τους managers. Πάνω βλέπετε τα εμβλήματα: ποιος είναι online τώρα και πριν από πόση ώρα μπήκε ο καθένας. Πατάτε ένα έμβλημα και ανοίγει ιδιωτική συζήτηση με αυτόν τον manager. Εκεί κλείνουν οι μεταγραφές, έτσι δεν είναι;

Δύο: ο Βοηθός σας. Του γράφετε όπως μιλάτε. «Τι πρέπει να κάνω;» «Πόσα χρήματα έχω;» «Φιλικό με Arsenal μεθαύριο στις οκτώ.» Και σας ανοίγει τη φόρμα έτοιμη. Ο καθένας έχει τον δικό του Βοηθό, με δικό του όνομα. Δεν θα σας πω τίποτα άλλο. Γνωρίστε τον.

Τρία: ειδοποιήσεις. Μια πρόταση, ένα σκορ για επιβεβαίωση, μια ώρα αγώνα, ένα μήνυμα: έρχονται στο κινητό σας, ακόμα και με κλειστή την εφαρμογή.

Για να δουλέψουν: στο iPhone, Κοινή χρήση, «Προσθήκη στην οθόνη Αφετηρίας», ανοίγετε την EFEL από το εικονίδιο, και μετά καμπανάκι, «Ενεργοποίηση». Στο Android, μενού του Chrome, «Προσθήκη στην αρχική οθόνη», και το ίδιο.

Κάντε το τώρα, μαζί μου.

[OBS: LIVE DEMO 6. Ακολούθησε το σενάριο του βίντεο 6.]</aside>
</section>'''

S['honor'] = '''<section id="honor">
<div class="eb rise"><div class="slash"></div><p>ΚΑΝΟΝΕΣ ΤΙΜΗΣ</p></div>
<div class="ring slidein" style="left:1232px;top:250px"><x-icon name="Trust"></x-icon></div>
<p class="rise gold-t" style="--i:8;position:absolute;left:1232px;top:830px;width:560px;text-align:center;font-family:'Fira Sans Condensed','Fira Sans',Arial,sans-serif;font-size:44px;font-weight:800;font-style:italic">FAIR PLAY</p>
<h2 class="rise" style="--i:1">Παίζουμε καθαρά</h2>
<div class="legend" style="gap:30px;margin-top:16px;width:1000px">
<div class="irow rise" style="--i:3"><div class="ic"><x-icon name="Lock"></x-icon></div><div class="t"><h3>Όχι smart assist</h3><p>Και τίποτα κακόβουλο μέσα στο παιχνίδι.</p></div></div>
<div class="irow rise" style="--i:4"><div class="ic"><x-icon name="Verified"></x-icon></div><div class="t"><h3>Ένσταση μόνο με υλικό</h3><p>Καταγραφή, live link ή screenshot. Αλλιώς δεν εξετάζεται.</p></div></div>
<div class="irow rise" style="--i:5"><div class="ic"><x-icon name="Chat"></x-icon></div><div class="t"><h3>Σεβασμός στη Συνομιλία</h3><p>Πείραγμα ναι, προσβολή όχι. Η διοργάνωση σβήνει ό,τι ξεφεύγει.</p></div></div>
<div class="irow rise" style="--i:6"><div class="ic"><x-icon name="Users"></x-icon></div><div class="t"><h3>Φεύγει ο manager, όχι η ομάδα</h3><p>Ρόστερ και χρήματα μένουν στον σύλλογο για τον επόμενο.</p></div></div>
</div>
<aside>Σύντομα και σοβαρά, οι κανόνες τιμής.

Όχι smart assist. Και τίποτα κακόβουλο μέσα στο παιχνίδι. Παίζουμε ποδόσφαιρο.

Ένσταση μόνο με υλικό: καταγραφή, live link ή screenshot. Χωρίς υλικό, δεν εξετάζεται.

Σεβασμός στη Συνομιλία. Πείραγμα ναι, πάντα. Προσβολή όχι. Ό,τι ξεφεύγει το σβήνω.

Και αν κάποιος αποχωρήσει, φεύγει ο manager, όχι η ομάδα. Ρόστερ και χρήματα μένουν στον σύλλογο για τον επόμενο.

Ο πλήρης κανονισμός είναι μέσα στην εφαρμογή, στη σελίδα «Κανονισμός», και σε κάθε οθόνη υπάρχει ένα ερωτηματικό που σας εξηγεί τι βλέπετε.</aside>
</section>'''

S['discover'] = '''<section id="discover" class="night">
<img class="bleed kb" src="{{d_market}}" alt="" style="opacity:.14">
<div class="veil2"></div>
<div class="eb rise"><div class="slash"></div><p>ΔΕΝ ΣΑΣ ΤΑ ΛΕΜΕ ΟΛΑ</p></div>
<h2 class="rise" style="--i:1;width:1500px">Τα υπόλοιπα θα τα ανακαλύψετε παίζοντας</h2>
<div class="cards" style="flex:1;margin-top:24px">
<div class="qtile rise" style="--i:3"><p class="q">?</p><p class="body">Τι θα γράψει η εφημερίδα για σένα;</p></div>
<div class="qtile rise" style="--i:4"><p class="q">?</p><p class="body">Ποιος είναι ο Βοηθός σου;</p></div>
<div class="qtile rise" style="--i:5"><p class="q">?</p><p class="body">Τι κάνουν οι αυτόματοι σύλλογοι όταν δεν κοιτάς;</p></div>
<div class="qtile rise" style="--i:6"><p class="q">?</p><p class="body">Πόσο ψηλά μπορεί να φτάσει ο παίκτης που βρήκες;</p></div>
</div>
<aside>Και τώρα, κάτι που το έκανα επίτηδες.

Δεν σας τα είπα όλα.

Η EFEL έχει πράγματα που δεν θα σας τα δείξω απόψε. Δεν είναι κρυμμένοι κανόνες: ό,τι χρειάζεστε για να παίξετε σωστά το είπαμε, και είναι όλα γραμμένα στον Κανονισμό. Είναι μικρές εκπλήξεις, που είναι πιο ωραίες όταν τις βρίσκεις μόνος σου.

Τι θα γράψει η εφημερίδα για σένα; Ποιος είναι ο Βοηθός σου; Τι κάνουν οι αυτόματοι σύλλογοι όταν δεν κοιτάς; Πόσο ψηλά μπορεί να φτάσει ο παίκτης που βρήκες;

[παύση]
Θυμηθείτε το Φύλλο μηδέν: γεμάτη εκπλήξεις, έτοιμες να τις ανακαλύψει όποιος ψάξει.</aside>
</section>'''

S['firstday'] = '''<section id="firstday" class="paper">
<div class="eb rise"><div class="slash"></div><p>Η ΠΡΩΤΗ ΣΟΥ ΜΕΡΑ</p></div>
<div class="phone glow slidein" style="left:1400px;top:150px"><img class="kbq" src="{{m_home}}" alt="Η αρχική σελίδα της EFEL"></div>
<h2 class="rise" style="--i:1;width:1180px">Έξι πράγματα πριν κλείσεις την εφαρμογή</h2>
<div class="check" style="margin-top:12px;width:1180px">
<div class="ck rise" style="--i:3"><div class="box"></div><p>Σύνδεση και αίτημα για σύλλογο. Το εγκρίνω εγώ.</p></div>
<div class="ck rise" style="--i:4"><div class="box"></div><p>Προσθήκη στην αρχική οθόνη και ενεργοποίηση ειδοποιήσεων.</p></div>
<div class="ck rise" style="--i:5"><div class="box"></div><p>Ένα «γεια» στη Συνομιλία.</p></div>
<div class="ck rise" style="--i:6"><div class="box"></div><p>Πρώτες κρυφές προσφορές στον γύρο που είναι ανοιχτός.</p></div>
<div class="ck rise" style="--i:7"><div class="box"></div><p>Ενεργοποίηση κάθε κάρτας που κερδίζεις, μέσα σε 72 ώρες.</p></div>
<div class="ck rise" style="--i:8"><div class="box"></div><p>Πρώτη ενδεκάδα, και αποθήκευση.</p></div>
</div>
<aside>Η πρώτη σας μέρα. Έξι πράγματα πριν κλείσετε την εφαρμογή.

Ένα: συνδέεστε και κάνετε αίτημα για σύλλογο. Μέχρι να το εγκρίνω, βλέπετε την EFEL σαν θεατές: τα βλέπετε όλα, αλλά δεν αγγίζετε. Μόλις εγκρίνω, ο σύλλογος είναι δικός σας.

Δύο: προσθήκη στην αρχική οθόνη και ενεργοποίηση ειδοποιήσεων. Το δείξαμε πριν λίγο.

Τρία: ένα «γεια» στη Συνομιλία. Να δούμε ότι όλα δουλεύουν.

Τέσσερα: οι πρώτες κρυφές προσφορές, στον γύρο που είναι ανοιχτός.

Πέντε: κάθε κάρτα που κερδίζετε, την ενεργοποιείτε μέσα σε εβδομήντα δύο ώρες.

Έξι: στήνετε την πρώτη σας ενδεκάδα και πατάτε αποθήκευση.

Αν κολλήσετε κάπου, γράψτε στη Συνομιλία ή ρωτήστε τον Βοηθό σας. Και αν όλα αποτύχουν, ξέρετε πού θα με βρείτε.</aside>
</section>'''

S['close'] = '''<section id="close" class="night" style="justify-content:center;align-items:center;gap:36px">
<img class="bleed kb" src="{{d_paper}}" alt="" style="opacity:.16">
<div class="veil2"></div>
<div class="sweep"></div>
<img class="logo" src="{{logo}}" alt="EFEL" style="width:620px;height:319px;object-fit:contain">
<h1 class="rise gold-t" style="--i:6;text-align:center">Πάμε;</h1>
<p class="quote rise" style="--i:8;width:1300px;text-align:center;font-size:48px">Αυτόνομη, ζωντανή και γεμάτη εκπλήξεις. Όποιος ψάξει, θα τις βρει.</p>
<aside>[OBS: γύρνα σε «Κάμερα + Διαφάνειες».]

Αυτή είναι η EFEL.

Αυτόνομη, ζωντανή και γεμάτη εκπλήξεις. Όποιος ψάξει, θα τις βρει.

Είστε οι πρώτοι οκτώ. Ό,τι σπάσει, θα το φτιάξουμε μαζί. Ό,τι σας αρέσει, πείτε το. Ό,τι δεν σας αρέσει, πείτε το διπλά.

[ανακοίνωσε: ημερομηνία πρώτου γύρου προσφορών και ημερομηνία πρεμιέρας]

Ερωτήσεις;

Και αν δεν υπάρχουν… πάμε;</aside>
</section>'''
