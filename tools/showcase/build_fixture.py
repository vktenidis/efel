"""EFEL · δεδομένα βιτρίνας για screenshots της παρουσίασης (όχι για τη βάση).
Φτιάχνει μια ρεαλιστική λίγκα: 8 ανθρώπινοι σύλλογοι, 4 αγωνιστικές παιγμένες, προτάσεις, φιλικό, συνομιλία, ειδοποιήσεις.
python3 tools/showcase/build_fixture.py > /tmp/showcase.json
"""
import json, random, datetime as dt, sys
random.seed(7)
cat = json.load(open('standard.json', encoding='utf-8'))
EFB = {"64":5000,"65":7000,"66":8000,"67":9000,"68":10000,"69":12000,"70":15000,"71":18000,"72":22000,"73":28000,"74":35000,"75":45000,"76":55000,"77":70000,"78":90000,"79":110000,"80":130000,"81":150000,"82":220000,"83":300000,"84":420000,"85":450000}
now = dt.datetime(2026, 12, 1, 18, 30, tzinfo=dt.timezone.utc)
iso = lambda d: d.isoformat().replace('+00:00', 'Z')
GRP = {'GK':'GK','CB':'DEF','LB':'DEF','RB':'DEF','DMF':'MID','CMF':'MID','AMF':'MID','LMF':'MID','RMF':'MID','LWF':'FWD','RWF':'FWD','SS':'FWD','CF':'FWD'}
NEED = {'GK':2,'DEF':6,'MID':6,'FWD':4}
gpof = lambda o: EFB.get(str(min(85, max(64, o))), 5000)
price = lambda o: max(5000, gpof(o))  # κανονισμός: βασική τιμή = Standard GP, 1 GP = 1.000 €

human = [(1,'Real Madrid','RMA','#d6a72a'),(2,'Barcelona','BAR','#a50044'),(3,'Manchester City','MCI','#6cabdd'),(4,'Bayern München','FCB','#dc052d'),
         (5,'Liverpool','LIV','#c8102e'),(6,'Arsenal','ARS','#ef0107'),(7,'Paris Saint-Germain','PSG','#004170'),(8,'Inter','INT','#0068a8')]
auto = [(9,'Juventus','JUV','#1b1b1b'),(10,'Chelsea','CHE','#034694'),(11,'AC Milan','ACM','#fb090b'),(12,'Atlético Madrid','ATM','#cb3524'),
        (13,'Borussia Dortmund','BVB','#fde100'),(14,'Napoli','NAP','#12a0d7'),(15,'Olympiacos','OLY','#e30613'),(16,'Panathinaikos','PAO','#007a33')]
names = ['Billy','Κώστας','Νίκος','Γιώργος','Θανάσης','Μάκης','Λευτέρης','Σάκης']
uid = lambda i: 'qa-user' if i == 1 else f'10000000-0000-4000-8000-{i:012d}'

pool = [p for p in cat if p[4] and p[3] >= 70]
random.shuffle(pool); pool.sort(key=lambda p: -p[3])
roster, players, taken = [], {}, set()
for cid, *_ in human + auto:
    have = {k: 0 for k in NEED}
for rnd in range(18):
    for cid, *_ in (human + auto if rnd % 2 == 0 else list(reversed(human + auto))):
        have = {k: sum(1 for r in roster if r['club_id'] == cid and GRP[r['_pos']] == k) for k in NEED}
        want = next((k for k in ['GK','DEF','MID','FWD','DEF','MID'] if have[k] < NEED[k]), None)
        if not want: continue
        for p in pool:
            if p[0] in taken or GRP[p[2]] != want: continue
            if cid > 8 and p[3] > 81: continue
            taken.add(p[0]); pid = int(p[0][1:])
            pr = price(p[3]); paid = int(pr * random.uniform(0.85, 1.6) / 1000) * 1000
            roster.append({'player_id': pid, 'club_id': cid, 'paid': paid, 'activation': 'active', 'contract_until': random.choice([1, 2, 2]),
                           'acquired_at': iso(now - dt.timedelta(days=random.randint(14, 30))), 'via': 'round', '_pos': p[2], '_ovr': p[3]})
            players[pid] = {'id': pid, 'price': pr, 'gp': gpof(p[3])}
            break
# ελεύθεροι στην αγορά
for p in [p for p in pool if p[0] not in taken and 72 <= p[3] <= 82][:400]:
    players[int(p[0][1:])] = {'id': int(p[0][1:]), 'price': price(p[3]), 'gp': gpof(p[3])}
# δύο νέες κάρτες του Billy περιμένουν ενεργοποίηση
mine = [r for r in roster if r['club_id'] == 1]
for r in sorted(mine, key=lambda r: r['_ovr'])[:2]:
    r['activation'] = 'pending'; r['activation_deadline'] = iso(now + dt.timedelta(hours=31)); r['acquired_at'] = iso(now - dt.timedelta(hours=41)); r['via'] = 'buy'
# ενδεκάδα 4-3-3
def best(cid, pos_list, n, used):
    c = [r for r in roster if r['club_id'] == cid and r['_pos'] in pos_list and r['player_id'] not in used and r['activation'] == 'active']
    c.sort(key=lambda r: -r['_ovr']); out = [r['player_id'] for r in c[:n]]; used.update(out); return out
lineups = {}
for cid, *_ in human:
    used = set()
    xi = best(cid, ['GK'], 1, used) + best(cid, ['LB'], 1, used) + best(cid, ['CB'], 2, used) + best(cid, ['RB'], 1, used) \
        + best(cid, ['DMF','CMF'], 2, used) + best(cid, ['AMF','CMF'], 1, used) + best(cid, ['LWF','LMF'], 1, used) + best(cid, ['CF','SS'], 1, used) + best(cid, ['RWF','RMF'], 1, used)
    xi = [x for x in xi if x]
    while len(xi) < 11:
        xi += best(cid, list(GRP), 1, used)
    bench = best(cid, list(GRP), 5, used)
    lineups[cid] = {'f': '4-3-3', 'xi': xi[:11], 'bench': bench}

def rr(ids):
    ids = list(ids); n = len(ids); out = []
    for r in range(n - 1):
        out.append([(ids[i], ids[n - 1 - i]) if r % 2 == 0 else (ids[n - 1 - i], ids[i]) for i in range(n // 2)])
        ids = [ids[0]] + [ids[-1]] + ids[1:-1]
    return out + [[(b, a) for a, b in md] for md in out]
start = (now - dt.timedelta(days=13)).date()
matches, mid = [], 1
for lg, clubs in ((1, human), (2, auto)):
    for md, games in enumerate(rr([c[0] for c in clubs]), 1):
        for h, a in games:
            m = {'id': mid, 'league_id': lg, 'season_no': 1, 'md': md, 'home': h, 'away': a, 'status': 'open', 'hg': None, 'ag': None,
                 'updated_at': iso(now - dt.timedelta(days=13 - (md - 1) * 3))}
            if md <= 4:
                m.update(status='final', hg=random.choice([0,1,1,2,2,3,4]), ag=random.choice([0,0,1,1,2,3]), decided=None if lg == 1 else 'sim')
            mid += 1; matches.append(m)
# δραματικό ματς στην 4η για το πρωτοσέλιδο
for m in matches:
    if m['league_id'] == 1 and m['md'] == 4 and 1 in (m['home'], m['away']):
        m['hg'], m['ag'] = (4, 1) if m['home'] == 1 else (1, 4)
my5 = next(m for m in matches if m['league_id'] == 1 and m['md'] == 5 and 1 in (m['home'], m['away']))
opp5 = my5['away'] if my5['home'] == 1 else my5['home']
my5.update(status='reported', hg=2, ag=2, reported_by=opp5, proof_url='https://hujtqzcmxrvtwwsgpedu.supabase.co/storage/v1/object/public/proofs/demo.jpg',
           time_agreed=iso(now - dt.timedelta(hours=3)))
my6 = next(m for m in matches if m['league_id'] == 1 and m['md'] == 6 and 1 in (m['home'], m['away']))
my6.update(time_proposed=iso(now + dt.timedelta(days=1, hours=2, minutes=30)), time_proposed_by=my6['away'] if my6['home'] == 1 else my6['home'],
           time_slots=[iso(now + dt.timedelta(days=1, hours=2, minutes=30)), iso(now + dt.timedelta(days=2, hours=3))])

their = sorted([r for r in roster if r['club_id'] == 2], key=lambda r: -r['_ovr'])[3]
mine_star = sorted([r for r in roster if r['club_id'] == 1], key=lambda r: -r['_ovr'])[4]
offers = [
    {'id': 1, 'from_club': 2, 'to_club': 1, 'player_id': mine_star['player_id'], 'gp': int(players[mine_star['player_id']]['price'] * 1.3 / 1000) * 1000, 'swap_player': None,
     'status': 'open', 'turn': 1, 'round': 1, 'created_at': iso(now - dt.timedelta(hours=5)), 'expires_at': iso(now + dt.timedelta(hours=67)), 'note': 'Τον θέλω για το κέντρο, κάνε μου τιμή.', 'history': []},
    {'id': 2, 'from_club': 1, 'to_club': 2, 'player_id': their['player_id'], 'gp': int(players[their['player_id']]['price'] * 1.1 / 1000) * 1000, 'swap_player': None,
     'status': 'open', 'turn': 2, 'round': 2, 'created_at': iso(now - dt.timedelta(hours=20)), 'expires_at': iso(now + dt.timedelta(hours=52)), 'note': None, 'history': []},
]
friendlies = [{'id': 1, 'home': 1, 'away': 6, 'proposed_by': 6, 'status': 'scheduled', 'time_agreed': iso(now + dt.timedelta(hours=26)), 'slots': [],
               'created_at': iso(now - dt.timedelta(hours=9)), 'updated_at': iso(now - dt.timedelta(hours=8)), 'hg': None, 'ag': None, 'paid': None}]
chat = [(2, 'Παίζουμε απόψε στις 22:00 την 5η; 🎮'), (1, 'Οκ, στείλε πρόσκληση στο ημερολόγιο'), (5, 'Ποιος έχει διάθεση για φιλικό αύριο;'),
        (6, 'Εγώ! Στείλε ώρα 👍'), (3, 'Ο Μάκης πουλάει κεντρικό χαφ; Ακούω προτάσεις 😏'), (7, 'Καλή επιτυχία σε όλους απόψε, θα έχει γέλιο')]
league_chat = [{'id': i + 1, 'user_id': uid(u), 'body': b, 'created_at': iso(now - dt.timedelta(minutes=95 - i * 14))} for i, (u, b) in enumerate(chat)]
notes = [('match', f'Δηλώθηκε σκορ: 2-2', 'Δες το screenshot και επιβεβαίωσε, ή πάτα «Λάθος σκορ».', '#matches', 50),
         ('offer', 'Νέα πρόταση', 'Από Barcelona. Απάντησε στις Μεταγραφές.', '#transfers', 300),
         ('friendly', 'Κλείστηκε φιλικό', 'Φιλικό Real Madrid – Arsenal · αύριο 22:00', '#calendar', 480),
         ('activation', 'Ενεργοποίησε τη νέα σου κάρτα', 'Χωρίς ενεργοποίηση δεν παίζει.', '#club', 900)]
notifications = [{'id': 10 - i, 'kind': k, 'title': t, 'body': b, 'url': u, 'created_at': iso(now - dt.timedelta(minutes=m)), 'read_at': None if i < 3 else iso(now)}
                 for i, (k, t, b, u, m) in enumerate(notes)]
news = [{'id': 1, 'type': 'transfer', 'ts': iso(now - dt.timedelta(hours=30)), 'scope': 'league', 'league_id': 1,
         'payload': {'player': their['player_id'], 'from': 9, 'to': 2, 'gp': 24000}},
        {'id': 2, 'type': 'note', 'ts': iso(now - dt.timedelta(hours=10)), 'scope': 'league', 'league_id': 1, 'payload': {'text': 'Καλώς ήρθατε στην EFEL! Καλή επιτυχία σε όλους.'}}]
for m in matches:
    if m['league_id'] == 1 and m['status'] == 'final':
        news.append({'id': 100 + m['id'], 'type': 'result', 'ts': m['updated_at'], 'scope': 'league', 'league_id': 1,
                     'payload': {'match': m['id'], 'home': m['home'], 'away': m['away'], 'hg': m['hg'], 'ag': m['ag'], 'md': m['md']}})

out = {
  'profiles': [{'id': uid(i + 1), 'display_name': names[i], 'is_admin': False, 'efootball_name': names[i] + '_EFEL', 'platform': random.choice(['console','console','mobile']),
                'last_seen': iso(now - dt.timedelta(minutes=[0, 3, 12, 40, 75, 180, 300, 30][i]))} for i in range(8)],
  'config': [{'key': k, 'value': v} for k, v in {'phase': 'season', 'season_no': 1, 'window_open': False, 'window_auto': True, 'window_days': 7, 'window_mid_after_md': 9,
      'season_start': str(start), 'md_every_days': 3, 'report_days': 4, 'efel_ratio': 1, 'efb_gp': EFB, 'budget': 500000, 'win_bonus': 18000, 'draw_bonus': 6000,
      'home_gate': 3000, 'prizes': [120000,90000,70000,55000,45000,35000,30000,25000], 'activation_hours': 72, 'transfer_min_pct': 50, 'transfer_max_pct': 200,
      'max_roster': 30, 'squad_target': 25, 'reserve_to': 18, 'quota': {'GK':4,'DEF':10,'MID':10,'FWD':8}, 'catalog_min_ovr': 70, 'contract_seasons': 2,
      'friendly_fee': 4000, 'friendly_win': 2000, 'pace_enabled': True, 'pace': {}}.items()],
  'leagues': [{'id': 1, 'name': 'EFEL Premier', 'kind': 'human', 'sort': 1}, {'id': 2, 'name': 'EFEL Europa', 'kind': 'auto', 'sort': 2}],
  'clubs': [{'id': c, 'league_id': 1, 'name': n, 'abbr': a, 'color': col, 'budget': random.randint(40, 120) * 1000, 'earned': random.randint(40, 110) * 1000,
             'is_auto': False, 'status': 'active', 'lineup': lineups[c]} for c, n, a, col in human] +
           [{'id': c, 'league_id': 2, 'name': n, 'abbr': a, 'color': col, 'budget': 300000, 'earned': 0, 'is_auto': True, 'status': 'active'} for c, n, a, col in auto],
  'club_managers': [{'id': i, 'club_id': i, 'user_id': uid(i), 'started_at': '2026-11-20', 'ended_at': None} for i in range(1, 9)],
  'roster': [{k: v for k, v in r.items() if not k.startswith('_')} for r in roster],
  'players': list(players.values()),
  'matches': matches, 'offers': offers, 'friendlies': friendlies, 'league_chat': league_chat, 'notifications': notifications, 'news': news,
  'bid_rounds': [{'id': 1, 'no': 4, 'status': 'closed'}], 'bids': [], 'season_archive': [], 'scout_requests': [], 'club_requests': [],
  'pace': {'stage': 'play1', 'key': '1:play1', 'season': 1, 'end_md': 9, 'label': 'Προχώρα στη μεταγραφική μεσοπεριόδου', 'enabled': True, 'need': 8,
           'me': 1, 'my_voted': False, 'my_why': '', 'votes': 7, 'clubs': [{'club': i, 'voted': i != 1, 'ready': True, 'why': ''} for i in range(1, 9)]},
  'finance': {'free': 0},
}
mt = next(c for c in out['clubs'] if c['id'] == 1)
out['finance'] = {'free': mt['budget'] - 30000, 'budget': mt['budget'], 'reserve': 30000}
json.dump(out, sys.stdout, ensure_ascii=False)
