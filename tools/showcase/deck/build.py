import json, os, sys, importlib.util, datetime
ROOT = '/home/claude/deck'
sys.path.insert(0, ROOT + '/tools')
blobs = json.load(open(ROOT + '/tools/blobs.json'))
S = {}
for m in ['slides_a', 'slides_b', 'slides_c']:
    S.update(__import__(m).S)

S['runofshow'] = '''<section id="runofshow" hidden>
<div class="eb"><div class="slash"></div><p>ΜΟΝΟ ΓΙΑ ΤΟΝ ΠΑΡΟΥΣΙΑΣΤΗ</p></div>
<h2 style="font-size:60px">Σκαλέτα ηχογράφησης · περίπου 21 λεπτά</h2>
<table class="ros">
<tr><th style="width:16%">Χρόνος</th><th style="width:30%">Διαφάνεια</th><th style="width:30%">Σκηνή OBS</th><th style="width:24%">Live demo</th></tr>
<tr><td>0:00–0:45</td><td>Εξώφυλλο</td><td>Κάμερα + Διαφάνειες</td><td></td></tr>
<tr><td>0:45–2:15</td><td>Φύλλο 0</td><td>Κάμερα μεγάλη</td><td></td></tr>
<tr><td>2:15–5:00</td><td>Πυλώνες, Κόσμος, Ρόλοι</td><td>Διαφάνειες + κάμερα γωνία</td><td></td></tr>
<tr><td>5:00–8:15</td><td>Εφαρμογή, Ομάδα, Κάρτα</td><td>Διαφάνειες + κάμερα γωνία</td><td></td></tr>
<tr><td>8:15–10:00</td><td>Γύροι προσφορών</td><td>Demo κινητού</td><td>1 · Αγορά</td></tr>
<tr><td>10:00–11:30</td><td>Μεταγραφές</td><td>Demo κινητού</td><td>2 · Πρόταση</td></tr>
<tr><td>11:30–12:15</td><td>Ενεργοποίηση</td><td>Διαφάνειες + κάμερα</td><td></td></tr>
<tr><td>12:15–14:00</td><td>Ο αγώνας</td><td>Demo κινητού</td><td>3 · Σκορ</td></tr>
<tr><td>14:00–15:00</td><td>Ρυθμός λίγκας</td><td>Διαφάνειες + κάμερα</td><td></td></tr>
<tr><td>15:00–16:15</td><td>Χρήματα</td><td>Demo κινητού</td><td>4 · Φιλικό</td></tr>
<tr><td>16:15–17:00</td><td>Εφημερίδα</td><td>Demo υπολογιστή</td><td>5 · Εφημερίδα</td></tr>
<tr><td>17:00–18:30</td><td>Επικοινωνία</td><td>Demo κινητού</td><td>6 · Ειδοποιήσεις</td></tr>
<tr><td>18:30–21:00</td><td>Τιμή, Εκπλήξεις, Πρώτη μέρα, Τέλος</td><td>Κάμερα + Διαφάνειες</td><td></td></tr>
</table>
<aside>Κρυφή διαφάνεια: δεν εμφανίζεται στην παρουσίαση. Το πλήρες σενάριο, με τα βήματα κάθε live demo, είναι στο έγγραφο «EFEL · Σενάριο ηχογράφησης OBS».</aside>
</section>'''

order = ['cover', 'welcome', 'pillars', 'world', 'roles', 'tour', 'squad', 'card', 'draft', 'transfers', 'activation', 'match', 'pace',
         'money', 'paper', 'talk', 'honor', 'discover', 'firstday', 'close', 'runofshow']
assert set(order) == set(S), set(order) ^ set(S)
out = ROOT + '/project/slides'
for f in os.listdir(out):
    if f[:-5] not in S: os.remove(os.path.join(out, f)); print('removed', f)
for k in order:
    h = S[k]
    for n, b in blobs.items(): h = h.replace('{{' + n + '}}', '/_blob/' + b)
    assert '{{' not in h, k
    assert h.count('<aside>') == 1 and len(h.split('<aside>')[1].split('</aside>')[0]) <= 4000, (k, len(h.split('<aside>')[1]))
    open(f'{out}/{k}.html', 'w', encoding='utf-8').write(h)
d = json.load(open(ROOT + '/project/deck.json', encoding='utf-8'))
d['order'] = order
d['sections'] = {
    's1': {'description': 'Καλωσόρισμα και η ιδέα της EFEL', 'start': 'cover'},
    's2': {'description': 'Ο κόσμος, ο ρόλος σου και η εφαρμογή', 'start': 'world'},
    's3': {'description': 'Πώς παίζεις: ομάδα, κάρτα, μεταγραφές, αγώνες, ρυθμός, χρήματα', 'start': 'squad'},
    's4': {'description': 'Η ζωή της λίγκας: εφημερίδα, επικοινωνία, κανόνες, εκπλήξεις', 'start': 'paper'},
    's5': {'description': 'Η πρώτη μέρα και κλείσιμο', 'start': 'firstday'},
    's6': {'description': 'Σκαλέτα για τον παρουσιαστή (κρυφή)', 'start': 'runofshow'},
}
d['faces'] = {
    'fira-sans-condensed': {'family': 'Fira Sans Condensed', 'href': 'https://fonts.googleapis.com/css2?family=Fira+Sans+Condensed:ital,wght@0,600;0,800;1,600;1,800&display=swap'},
    'fira-sans': {'family': 'Fira Sans', 'href': 'https://fonts.googleapis.com/css2?family=Fira+Sans:ital,wght@0,400;0,600;1,400&display=swap'},
}
json.dump(d, open(ROOT + '/project/deck.json', 'w', encoding='utf-8'), ensure_ascii=False)
print('ok', len(order))
