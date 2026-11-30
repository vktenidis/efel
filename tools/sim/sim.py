"""Προσομοίωση EFEL: 8 εικονικοί managers με προσωπικότητα, συμβάντα, 2 σεζόν,
πάνω σε τοπικό αντίγραφο της βάσης. Καλεί τις πραγματικές RPC της βάσης.

python3 sim.py --scenario mixed --seed 1 [--set budget=600000 ...] [--patch fixes.sql] [--autofill] --out out/x.json
"""
import argparse, json, math, os, random, re, subprocess, sys, time, statistics
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from pgwire import Conn, PgError, lit

ADMIN = '00000000-0000-4000-8000-000000000000'
PG = ['-h', '/tmp/efelpg', '-U', 'postgres']
GROUP = {'GK': 'GK', 'CB': 'DEF', 'LB': 'DEF', 'RB': 'DEF', 'DMF': 'MID', 'CMF': 'MID', 'AMF': 'MID', 'LMF': 'MID',
         'RMF': 'MID', 'LWF': 'FWD', 'RWF': 'FWD', 'SS': 'FWD', 'CF': 'FWD'}
NEED = {'GK': 2, 'DEF': 7, 'MID': 7, 'FWD': 5}          # στόχος σύνθεσης (21)
XI = {'GK': 1, 'DEF': 4, 'MID': 3, 'FWD': 3}            # 4-3-3 για το μοντέλο αγώνων
QUOTA = {'GK': 4, 'DEF': 10, 'MID': 10, 'FWD': 8}


class Raw(str):
    pass


def L(v):
    return v if isinstance(v, Raw) else lit(v)


def ts(dt):
    return Raw(lit(dt.strftime('%Y-%m-%d %H:%M:%S+00')) + '::timestamptz')


PROOF = 'https://sim.supabase.co/storage/v1/object/public/proofs/sim.jpg'


# ---------------------------------------------------------------- προσωπικότητες
def persona(name, kind, **kw):
    base = dict(name=name, kind=kind, skill=0.5, reliability=0.85, diligence=0.9, sessions=3, join_day=0,
                quit_day=None, quit_mode=None, honesty=1.0, markup=(1.0, 1.08), star_k=1.6, target_n=22,
                ovr_alpha=2.0, value_bias=1.0, friendlies_week=1, collude=None, ask_mult=1.2, trades=0.15,
                sell_npc=1.2, anomaly_f=0.5, renew=True, early_report=False, exploits=False, buys_low=False, eager=0.9)
    base.update(kw)
    return base


PERSONAS = {
    'star':      lambda: persona('Σταρομανής', 'star', skill=0.6, star_k=4.0, markup=(1.10, 1.45), ovr_alpha=3.0, value_bias=0.3, target_n=21, anomaly_f=0.7),
    'moneyball': lambda: persona('Οικονόμος', 'moneyball', skill=0.5, star_k=1.2, markup=(1.0, 1.05), ovr_alpha=1.6, value_bias=1.6, target_n=24, friendlies_week=2, anomaly_f=0.4),
    'youth':     lambda: persona('Φθηνός-πολλοί', 'youth', skill=0.45, star_k=0.9, markup=(1.0, 1.02), ovr_alpha=1.2, value_bias=2.2, target_n=27, anomaly_f=0.3),
    'trader':    lambda: persona('Έμπορος', 'trader', skill=0.5, sessions=6, star_k=1.5, trades=0.5, ask_mult=1.15, sell_npc=1.1, target_n=28, buys_low=True, anomaly_f=0.6),
    'farmer':    lambda: persona('Φαρμαδόρος φιλικών', 'farmer', skill=0.55, friendlies_week=3, collude='exploiter', early_report=True, sessions=4),
    'exploiter': lambda: persona('Κυνηγός κενών', 'exploiter', skill=0.55, sessions=6, honesty=0.6, exploits=True, friendlies_week=3,
                                 collude='farmer', early_report=True, markup=(1.0, 1.3), anomaly_f=0.9, trades=0.3),
    'ghost':     lambda: persona('Ανενεργός', 'ghost', eager=0.0, skill=0.4, reliability=0.6, diligence=0.5, sessions=1, quit_day=20, quit_mode='ghost', friendlies_week=0),
    'late':      lambda: persona('Αργοπορημένος', 'late', skill=0.5, join_day=30, sessions=2, friendlies_week=1),
    'normal':    lambda: persona('Κανονικός', 'normal'),
    'casual':    lambda: persona('Χαλαρός', 'casual', eager=0.25, skill=0.45, reliability=0.7, diligence=0.75, sessions=1, friendlies_week=0, markup=(1.0, 1.03)),
    'leaver':    lambda: persona('Αποχωρεί', 'leaver', skill=0.5, sessions=2, quit_day=35, quit_mode='leave'),
    'grinder':   lambda: persona('Πιστός', 'grinder', skill=0.6, reliability=0.98, diligence=0.98, sessions=4, friendlies_week=3),
}

SCENARIOS = {
    'mixed':      ['star', 'moneyball', 'youth', 'trader', 'farmer', 'exploiter', 'ghost', 'late'],
    'baseline':   ['normal', 'normal', 'moneyball', 'star', 'grinder', 'casual', 'normal', 'moneyball'],
    'stars':      ['star', 'star', 'star', 'star', 'star', 'moneyball', 'normal', 'grinder'],
    'sharks':     ['exploiter', 'farmer', 'trader', 'trader', 'star', 'moneyball', 'normal', 'grinder'],
    'attrition':  ['normal', 'ghost', 'leaver', 'late', 'casual', 'grinder', 'star', 'moneyball'],
    'misers':     ['moneyball', 'youth', 'youth', 'moneyball', 'normal', 'casual', 'grinder', 'trader'],
    'eager':      ['grinder', 'normal', 'star', 'moneyball', 'trader', 'grinder', 'normal', 'youth'],
}


# ---------------------------------------------------------------- κόσμος
class Sim:
    def __init__(self, a):
        self.a = a
        self.rng = random.Random(a.seed)
        self.db_name = f"sim_{a.scenario}_{a.seed}_{os.getpid()}"
        subprocess.run(['dropdb', *PG, '--if-exists', self.db_name], check=True, capture_output=True)
        subprocess.run(['createdb', *PG, '-T', 'efel_base', self.db_name], check=True, capture_output=True)
        self.db = Conn(self.db_name)
        self.db.query("set timezone='UTC'")
        self.db.query(f"select setseed({(a.seed % 1000) / 1000.0})")
        for patch in a.patch or []:
            sql = open(patch, encoding='utf-8').read()
            sql = re.sub(r'\bclock_timestamp\(\)', 'public.sim_now()', sql)
            sql = re.sub(r'(?<![a-z_\.])now\(\)', 'public.sim_now()', sql)
            sql = re.sub(r'\bcurrent_date\b', 'public.sim_today()', sql)
            self.db.query(sql)
        for kv in a.set or []:
            k, v = kv.split('=', 1)
            self.db.query(f"insert into config(key,value) values ({lit(k)}, {lit(v)}::jsonb) on conflict (key) do update set value=excluded.value")
        self.db.query("update clubs set budget = cfg_int('budget')")
        self.t0 = datetime(2026, 12, 1, 8, 0, tzinfo=timezone.utc)
        self.now = self.t0
        self.set_clock()
        # κατάλογος
        self.PL = {}
        for r in self.db.query("select id, name, pos, ovr, price, gp from players"):
            g = GROUP.get(r['pos'], 'MID')
            self.PL[int(r['id'])] = dict(id=int(r['id']), name=r['name'], pos=r['pos'], g=g, ovr=int(r['ovr']),
                                         price=int(r['price']), gp=None if r['gp'] is None else int(r['gp']))
        med = defaultdict(list)
        for p in self.PL.values():
            if p['gp']:
                med[p['ovr']].append(p['price'])
        self.fair = {o: statistics.median(v) for o, v in med.items()}
        # managers
        mix = SCENARIOS[a.scenario]
        self.M = []
        for i, k in enumerate(mix):
            p = PERSONAS[k]()
            uid = f'00000000-0000-4000-8000-{i + 1:012d}'
            self.db.query(f"insert into auth.users(id,email) values ({lit(uid)}, {lit(k + str(i) + '@sim')})")
            self.db.query(f"update profiles set display_name={lit(p['name'])} where id={lit(uid)}")
            p.update(uid=uid, club=i + 1, joined=False, active=True, idx=i, rng=random.Random(a.seed * 100 + i))
            self.M.append(p)
        for p in self.M:
            if isinstance(p['collude'], str):
                p['collude'] = next((q for q in self.M if q['kind'] == p['collude'] and q is not p), None)
        self.cfg = {r['key']: json.loads(r['value']) for r in self.db.query("select key, value from config")}
        # μετρήσεις
        self.calls = Counter(); self.errs = Counter(); self.bugs = []; self.violations = []
        self.events = []; self.daily = []; self.probes = {}; self.truth = {}; self.fr_truth = {}
        self.overdue_admin = Counter(); self.flags = Counter(); self.obtainable = {}; self.declared = set()
        self.draft_rounds = a.rounds
        self.pace_log = []
        self.phase_plan()

    # ------------------------------------------------------------ βοηθητικά
    def set_clock(self):
        self.db.query(f"update sim_clock set t = {ts(self.now)} where id=1")

    def day(self):
        return (self.now - self.t0).days

    def log(self, kind, **kw):
        self.events.append(dict(t=self.now.isoformat(), kind=kind, **kw))

    def rpc(self, who, fn, *args, quiet=False):
        uid = who['uid'] if isinstance(who, dict) else who
        tag = who['kind'] if isinstance(who, dict) else 'admin'
        self.db.query(f"select set_config('request.jwt.claim.sub', {lit(uid or '')}, false)")
        sql = f"select {fn}({', '.join(L(x) for x in args)}) as r"
        self.calls[(tag, fn)] += 1
        try:
            r = self.db.val(sql)
            return True, r
        except PgError as e:
            msg = str(e)
            if e.code != 'P0001':
                self.bugs.append(dict(t=self.now.isoformat(), who=tag, fn=fn, args=[str(x) for x in args], code=e.code, msg=msg))
            self.errs[(tag, fn, msg[:120])] += 1
            return False, msg

    def q(self, sql):
        return self.db.query(sql)

    def v(self, sql):
        return self.db.val(sql)

    def md_date(self, md):
        return datetime.fromisoformat(self.v(f"select efel_md_date({int(md)})::text")).date()

    def cfg_val(self, k):
        r = self.v(f"select value #>> '{{}}' from config where key={lit(k)}")
        return r

    # ------------------------------------------------------------ πρόγραμμα
    def phase_plan(self):
        R = self.draft_rounds
        self.md1 = (self.t0 + timedelta(days=R + 8)).date()
        self.db.query(f"update config set value = to_jsonb({lit(self.md1.isoformat())}::text) where key='season_start'")
        self.season = 1
        self.season_over = False
        self.rounds_done = 0
        self.round_open = False
        self.phase = 'draft'
        self.season2_rounds = self.a.rounds2

    # ------------------------------------------------------------ κατάσταση συλλόγου
    def roster(self, club):
        rows = self.q(f"select player_id, paid, activation, contract_until, acquired_at from roster where club_id={club}")
        return [dict(pid=int(r['player_id']), paid=int(r['paid']), act=r['activation'], cu=int(r['contract_until'] or 0),
                     acq=r['acquired_at'], **{k: self.PL[int(r['player_id'])][k] for k in ('ovr', 'price', 'g', 'pos', 'gp', 'name')})
                for r in rows]

    def budget(self, club):
        return int(self.v(f"select budget from clubs where id={club}"))

    def owned(self):
        return {int(r['player_id']): int(r['club_id']) for r in self.q("select player_id, club_id from roster")}

    def best_xi(self, ros, active_only=True):
        pool = [p for p in ros if (p['act'] == 'active' or not active_only)]
        tot, n = 0, 0
        for g, k in XI.items():
            cand = sorted([p['ovr'] for p in pool if p['g'] == g], reverse=True)[:k]
            cand += [50] * (k - len(cand))
            tot += sum(cand); n += k
        return tot / n

    def reserve_ok(self, club_budget, n_roster, cost):
        rt = int(self.cfg_val('reserve_to'))
        return club_budget - cost >= max(0, rt - n_roster - 1) * int(self.cfg_val('min_price'))

    # ------------------------------------------------------------ επιλογή παικτών
    def utility(self, m, p):
        return max(0.0, p['ovr'] - 66) ** m['ovr_alpha']

    def shopping_list(self, m, ros, money, free_set, k_max, for_bids=False):
        """Επιλέγει έως k_max ελεύθερους παίκτες για τις ανάγκες του συλλόγου."""
        have = Counter(p['g'] for p in ros)
        n = len(ros)
        slots = max(0, m['target_n'] - n)
        if slots == 0:
            return []
        out = []
        spent = 0
        rt = int(self.cfg_val('reserve_to')); minp = int(self.cfg_val('min_price'))
        visible_min = 0 if m['exploits'] else int(self.cfg_val('catalog_min_ovr'))
        need_order = sorted(NEED, key=lambda g: (have[g] - NEED[g]))
        # κάρτες χωρίς τιμή GP: ο τίμιος manager τις αποφεύγει (δεν ξέρει αν θα τις βρει στο παιχνίδι),
        # εκτός αν «ρισκάρει» σε πολύ καλή κάρτα· ο «κυνηγός κενών» τις παίρνει και τις ενεργοποιεί χωρίς να τις έχει
        cand = [p for pid, p in self.PL.items() if pid in free_set and p['ovr'] >= max(visible_min, 64)
                and (p['gp'] or m['exploits'] or (p['ovr'] >= 77 and m['anomaly_f'] >= 0.6))]
        while len(out) < k_max and slots > 0:
            g = min(NEED, key=lambda g: (have[g] / NEED[g], m['rng'].random()))
            if have[g] >= QUOTA[g]:
                break
            avail = money - spent - max(0, rt - n - 1) * minp
            if avail <= minp:
                break
            per_slot = avail / max(1, slots)
            cap = min(avail, per_slot * (m['star_k'] if n < 11 else 1.0))
            best, bs = None, -1
            for p in cand:
                if p['g'] != g or p['id'] in [x['id'] for x in out]:
                    continue
                cost = self.bid_amount(m, p) if for_bids else p['price']
                if cost > cap:
                    continue
                u = self.utility(m, p) / (cost ** (m['value_bias'] * 0.5))
                u *= 1 + 0.1 * m['rng'].random()
                if u > bs:
                    bs, best = u, p
            if not best:
                have[g] += 99  # δεν βρέθηκε: προχώρα σε άλλη θέση
                if all(have[x] >= QUOTA[x] for x in NEED):
                    break
                continue
            cost = self.bid_amount(m, best) if for_bids else best['price']
            out.append(dict(best, cost=cost))
            spent += cost; have[g] += 1; n += 1; slots -= 1
        return out

    def bid_amount(self, m, p):
        price = p['price']
        fair = self.fair.get(p['ovr'], price)
        if price < 0.5 * fair:           # ανωμαλία τιμής (π.χ. κάρτα χωρίς τιμή GP)
            amt = price + (fair - price) * m['anomaly_f'] * (0.8 + 0.4 * m['rng'].random())
        else:
            lo, hi = m['markup']
            mk = lo + (hi - lo) * m['rng'].random()
            if p['ovr'] < 76:
                mk = 1.0 + (mk - 1.0) * 0.2
            amt = price * mk
        return int(math.ceil(amt / 1000) * 1000)

    # ------------------------------------------------------------ ενέργειες manager
    def session(self, m):
        if not m['joined']:
            if self.day() >= m['join_day']:
                ok, r = self.rpc(m, 'efel_claim_club', m['club'])
                m['joined'] = ok
                self.log('join', who=m['kind'], ok=ok, msg=r)
            if not m['joined']:
                return
        if m['quit_day'] is not None and self.day() >= m['quit_day'] and m['active']:
            m['active'] = False
            if m['quit_mode'] == 'leave':
                ok, r = self.rpc(m, 'efel_end_manager', m['club'], 'Αποχώρηση')
                self.log('leave', who=m['kind'], ok=ok)
            else:
                self.log('ghost', who=m['kind'])
        if not m['active']:
            return
        club = m['club']
        self.activations(m)
        self.respond_offers(m)
        self.matches(m)
        self.friendlies(m)
        wo = self.cfg_val('window_open') == 'true'
        if self.round_open:
            self.bids(m)
        elif wo:
            self.free_agency(m)
            self.releases(m)
        elif self.cfg_val('phase') == 'season' and self.v(f"select efel_late_until({club}) is not null") == 't':
            self.flags['late_window_sessions'] += 1
            self.free_agency(m)
        if self.cfg_val('phase') == 'season':
            self.transfer_moves(m)
            self.renewals(m)
        if m['exploits']:
            self.exploit_probes(m)
        if m['rng'].random() < 0.15:
            self.save_lineup(m)
        if self.a.pace:
            self.pace_vote(m)

    def pace_vote(self, m):
        ok, st = self.rpc(m, 'efel_pace_status')
        if not ok or not st:
            return
        st = json.loads(st)
        if not st.get('stage'):
            return
        key = st['key']
        if st['stage'] in ('pre', 'mid', 'off'):
            seen = m.setdefault('win_seen', Counter())
            seen[key] += 1
            if seen[key] < 2:   # πρώτα κάνει τις μεταγραφές του
                return
        if st.get('my_voted') or st.get('my_why'):
            if st.get('my_why') and st.get('my_voted'):
                self.flags['pace_vote_invalidated'] += 1
            return
        if m['rng'].random() < m['eager']:
            ok, r = self.rpc(m, 'efel_pace_vote', True)
            self.flags['pace_votes'] += 1
            if ok:
                r = json.loads(r)
                if r.get('key') != key:
                    self.log('pace_advance', stage=st['stage'], key=key, by=m['kind'])
                    self.pace_log.append(dict(t=self.now.isoformat(), stage=st['stage'], key=key))

    def activations(self, m):
        for p in self.roster(m['club']):
            key = (m['club'], p['pid'])
            if key not in self.obtainable:
                # κάρτα χωρίς τιμή GP: μισές φορές δεν αγοράζεται στο παιχνίδι
                self.obtainable[key] = bool(p['gp']) or self.rng.random() < 0.5
            can = self.obtainable[key]
            if p['act'] == 'pending':
                if not can and not m['exploits']:
                    if key not in self.declared:
                        self.declared.add(key)
                        self.rpc(m, 'efel_declare_unable', p['pid'])
                        self.flags['declared_unable'] += 1
                elif m['rng'].random() < m['diligence']:
                    ok, _ = self.rpc(m, 'efel_confirm_activation', p['pid'], True)
                    if ok and not can:
                        self.flags['activated_without_card'] += 1
            elif p['act'] == 'locked' and can and self.cfg_val('window_open') == 'true' and m['rng'].random() < m['diligence']:
                ok, _ = self.rpc(m, 'efel_confirm_activation', p['pid'], True)
                if ok:
                    self.flags['unlocked_in_window'] += 1
                    if p['acq'] and (self.now - datetime.fromisoformat(p['acq'].replace(' ', 'T'))).days <= 6:
                        self.flags['locked_and_unlocked_same_window'] += 1

    def bids(self, m):
        rd = self.v("select id from bid_rounds where status='open'")
        if not rd:
            return
        mine = int(self.v(f"select count(*) from bids where round_id={rd} and club_id={m['club']}"))
        if mine:
            return
        ros = self.roster(m['club'])
        money = self.budget(m['club'])
        owned = self.owned()
        free = set(self.PL) - set(owned)
        lst = self.shopping_list(m, ros, money, free, int(self.cfg_val('bids_per_round')), for_bids=True)
        total = 0
        for p in lst:
            if total + p['cost'] > money:
                continue
            ok, r = self.rpc(m, 'efel_place_bid', p['id'], p['cost'])
            if ok:
                total += p['cost']
            self.log('bid', who=m['kind'], pid=p['id'], ovr=p['ovr'], price=p['price'], amt=p['cost'], ok=ok, msg=None if ok else r)

    def free_agency(self, m):
        ros = self.roster(m['club'])
        if len(ros) >= m['target_n']:
            return
        money = self.budget(m['club'])
        owned = self.owned()
        free = set(self.PL) - set(owned)
        lst = self.shopping_list(m, ros, money, free, 6)
        for p in lst:
            ok, r = self.rpc(m, 'efel_buy_free', p['id'])
            self.log('buy', who=m['kind'], pid=p['id'], ovr=p['ovr'], price=p['price'], ok=ok, msg=None if ok else r)
        # ο έμπορος αγοράζει επιπλέον «για μεταπώληση»
        if m['buys_low']:
            ros = self.roster(m['club'])
            money = self.budget(m['club'])
            if len(ros) < 30:
                owned = self.owned()
                pool = [p for pid, p in self.PL.items() if pid not in owned and 75 <= p['ovr'] and p['gp'] and p['price'] <= 60000]
                m['rng'].shuffle(pool)
                for p in pool[:3]:
                    if self.reserve_ok(money, len(ros), p['price']) and Counter(x['g'] for x in ros)[p['g']] < QUOTA[p['g']]:
                        ok, r = self.rpc(m, 'efel_buy_free', p['id'])
                        if ok:
                            money -= p['price']; ros.append(dict(p, pid=p['id'], act='pending', paid=p['price']))
                            self.flags['trader_stock'] += 1

    def releases(self, m):
        ros = self.roster(m['club'])
        if len(ros) <= m['target_n'] + 2:
            return
        ros.sort(key=lambda p: (p['act'] == 'active', p['ovr']))
        p = ros[0]
        ok, r = self.rpc(m, 'efel_release', p['pid'])
        self.log('release', who=m['kind'], pid=p['pid'], ok=ok, msg=None if ok else r)

    def respond_offers(self, m):
        club = m['club']
        rows = self.q(f"select id, from_club, to_club, player_id, gp, swap_player, round, coalesce(turn,to_club) turn, history from offers where status='open' and coalesce(turn,to_club)={club}")
        for o in rows:
            oid = int(o['id']); pid = int(o['player_id']); gp = int(o['gp']); sw = o['swap_player'] and int(o['swap_player'])
            frm = int(o['from_club']); to = int(o['to_club']); rnd = int(o['round'])
            buyer_auto = frm > 8
            p = self.PL[pid]
            swap_val = self.PL[sw]['price'] if sw else 0
            if to == club:     # πουλάω
                r = self.q(f"select paid from roster where player_id={pid}")
                paid = int(r[0]['paid']) if r else p['price']
                ros = self.roster(club)
                starters = sorted(ros, key=lambda x: -x['ovr'])[:11]
                is_starter = any(x['pid'] == pid for x in starters)
                mult = m['sell_npc'] if buyer_auto else m['ask_mult']
                if is_starter:
                    mult += 0.2
                ask = int(math.ceil(max(paid, p['price']) * mult / 1000) * 1000)
                offered = gp + swap_val
                if offered >= ask:
                    ok, r = self.rpc(m, 'efel_respond_offer', oid, True, True)
                    self.log('sell', who=m['kind'], pid=pid, gp=gp, to_auto=buyer_auto, buyer=frm, ok=ok, msg=None if ok else r, price=p['price'], paid=paid)
                elif offered >= 0.75 * ask and rnd < 4:
                    ok, r = self.rpc(m, 'efel_counter_offer', oid, max(gp, ask - swap_val), Raw('null::bigint') if not sw else sw, 'Αντιπρόταση')
                    self.log('counter_sell', who=m['kind'], pid=pid, ask=ask, ok=ok, msg=None if ok else r)
                else:
                    self.rpc(m, 'efel_respond_offer', oid, False, False)
            else:              # αγοράζω και ο πωλητής αντιπρότεινε
                hist = json.loads(o['history'])
                first = int(hist[0]['gp']) if hist else gp
                maxpay = int(first * 1.3)
                money = self.budget(club)
                if gp <= maxpay and gp <= money:
                    ok, r = self.rpc(m, 'efel_respond_offer', oid, True, True)
                    self.log('buy_offer', who=m['kind'], pid=pid, gp=gp, seller=to, ok=ok, msg=None if ok else r, price=p['price'])
                elif rnd < 4:
                    mid = int(math.ceil((first + gp) / 2 / 1000) * 1000)
                    self.rpc(m, 'efel_counter_offer', oid, min(mid, maxpay), Raw('null::bigint') if not sw else sw, 'Τελική')
                else:
                    self.rpc(m, 'efel_respond_offer', oid, False, False)

    def transfer_moves(self, m):
        if m['rng'].random() > m['trades'] / max(1, m['sessions']):
            return
        club = m['club']
        ros = self.roster(club)
        if len(ros) < 15:
            return
        money = self.budget(club)
        open_mine = int(self.v(f"select count(*) from offers where from_club={club} and status in ('open','agreed')"))
        if open_mine >= 2:
            return
        weakest = {}
        for g in XI:
            gp_ = sorted([p['ovr'] for p in ros if p['g'] == g], reverse=True)[:XI[g]]
            weakest[g] = gp_[-1] if len(gp_) == XI[g] else 0
        owned = self.owned()
        pending = {int(r['player_id']) for r in self.q(f"select player_id from offers where from_club={club} and status in ('open','agreed')")}
        best, bs = None, 0
        for pid, c in owned.items():
            if c == club or pid in pending:
                continue
            p = self.PL[pid]
            if p['ovr'] <= weakest[p['g']] + 2:
                continue
            gp = int(math.ceil(p['price'] * (1.05 + 0.2 * m['rng'].random()) / 1000) * 1000)
            if gp > money * 0.6 or not self.reserve_ok(money, len(ros), gp):
                continue
            u = (p['ovr'] - weakest[p['g']]) / gp
            if u > bs:
                bs, best = u, (p, gp, c)
        if best:
            p, gp, c = best
            ok, r = self.rpc(m, 'efel_make_offer', p['id'], gp, Raw('null::bigint'))
            self.log('offer', who=m['kind'], pid=p['id'], gp=gp, seller=c, seller_auto=c > 8, ok=ok, msg=None if ok else r, price=p['price'])

    def renewals(self, m):
        if not m['renew']:
            return
        sn = int(self.cfg_val('season_no'))
        ros = self.roster(m['club'])
        keep = sorted(ros, key=lambda p: -p['ovr'])[:14]
        for p in keep:
            if p['cu'] <= sn and m['rng'].random() < 0.3:
                ok, r = self.rpc(m, 'efel_renew', p['pid'], 1)
                self.log('renew', who=m['kind'], pid=p['pid'], ok=ok, msg=None if ok else r, price=p['price'])

    def save_lineup(self, m):
        ros = [p for p in self.roster(m['club']) if p['act'] == 'active']
        xi = []
        for g, k in XI.items():
            xi += [p['pid'] for p in sorted([p for p in ros if p['g'] == g], key=lambda p: -p['ovr'])[:k]]
        xi = (xi + [None] * 11)[:11]
        bench = [p['pid'] for p in ros if p['pid'] not in xi][:12]
        self.rpc(m, 'efel_save_squad', '4-3-3', Raw(lit(json.dumps(xi)) + '::jsonb'), Raw(lit(json.dumps(bench)) + '::jsonb'))

    # ------------------------------------------------------------ αγώνες
    def human_of(self, club):
        return next((x for x in self.M if x['club'] == club), None)

    def play_score(self, h, a, mh, ma):
        sh = self.best_xi(self.roster(h)); sa = self.best_xi(self.roster(a))
        lh = max(0.25, 1.40 + (sh - sa) / 8 + 0.6 * (mh['skill'] - ma['skill']))
        la = max(0.25, 1.15 - (sh - sa) / 8 + 0.6 * (ma['skill'] - mh['skill']))
        return self.poisson(lh), self.poisson(la)

    def poisson(self, lam):
        L_, k, p = math.exp(-lam), 0, 1.0
        while True:
            k += 1; p *= self.rng.random()
            if p <= L_:
                return k - 1

    def matches(self, m):
        club = m['club']
        sn = int(self.cfg_val('season_no'))
        today = self.now.date()
        rows = self.q(f"select id, md, home, away, status, hg, ag, reported_by from matches where league_id=1 and season_no={sn} and status<>'final' and (home={club} or away={club})")
        for r in rows:
            mid = int(r['id']); md = int(r['md']); h = int(r['home']); a = int(r['away'])
            fast = self.a.pace and m['eager'] >= 0.5
            if self.md_date(md) > today and not fast:
                continue
            opp = a if h == club else h
            om = self.human_of(opp)
            opp_live = om and om['joined'] and om['active'] and self.v(f"select efel_human_club({opp})") == 't'
            st = r['status']
            if not opp_live:
                # αντίπαλος χωρίς (ενεργό) manager: ο «κυνηγός» δηλώνει φουσκωμένο σκορ
                if st == 'open' and m['exploits'] and not (om and om['joined'] and om['active']):
                    hg, ag = (6, 0) if h == club else (0, 6)
                    ok, msg = self.rpc(m, 'efel_report_score', mid, hg, ag, PROOF)
                    self.probe('P19_fake_score_vs_unmanaged', ok, msg, match=mid)
                continue
            if mid not in self.truth and fast and om['eager'] >= 0.5:
                self.truth[mid] = dict(at=self.now + timedelta(hours=self.rng.expovariate(1 / 6)),
                                       score=self.play_score(h, a, m if h == club else om, om if h == club else m))
            if mid not in self.truth:
                if self.md_date(md) > today:
                    continue
                delay = self.rng.expovariate(1 / (0.4 + 3 * (2 - m['reliability'] - om['reliability'])))
                self.truth[mid] = dict(at=datetime.combine(self.md_date(md), datetime.min.time(), tzinfo=timezone.utc) + timedelta(hours=19, days=delay),
                                       score=self.play_score(h, a, m if h == club else om, om if h == club else m))
            tr = self.truth[mid]
            if self.now < tr['at']:
                continue
            hg, ag = tr['score']
            if st in ('open', 'disputed'):
                if m['rng'].random() > m['reliability']:
                    continue
                if m['honesty'] < 1 and m['rng'].random() > m['honesty']:
                    rh, ra = (hg + 1, max(0, ag - 1)) if h == club else (max(0, hg - 1), ag + 1)
                    self.flags['false_reports'] += 1
                else:
                    rh, ra = hg, ag
                self.rpc(m, 'efel_report_score', mid, rh, ra, PROOF if m['rng'].random() > 0.05 else None)
            elif st == 'reported' and int(r['reported_by']) != club:
                if m['rng'].random() > m['reliability']:
                    continue
                if (int(r['hg']), int(r['ag'])) == (hg, ag):
                    self.rpc(m, 'efel_confirm_score', mid)
                else:
                    ok, _ = self.rpc(m, 'efel_dispute_score', mid)
                    self.flags['disputes'] += 1

    def friendlies(self, m):
        club = m['club']
        rows = self.q(f"select id, home, away, proposed_by, slots, time_agreed, status, hg, ag, reported_by from friendlies where status in ('proposed','scheduled','reported','disputed') and (home={club} or away={club})")
        open_with = set()
        for f in rows:
            fid = int(f['id']); h = int(f['home']); a = int(f['away']); opp = a if h == club else h
            open_with.add(opp)
            om = self.human_of(opp)
            st = f['status']
            colluding = m['collude'] is om and m['early_report']
            if st == 'proposed' and int(f['proposed_by']) != club:
                slot = json.loads(f['slots'])[0]
                if m['rng'].random() < (0.95 if colluding else 0.7):
                    self.rpc(m, 'efel_friendly_accept', fid, Raw(lit(slot) + '::timestamptz'))
                else:
                    self.rpc(m, 'efel_friendly_cancel', fid)
            elif st == 'scheduled':
                ta = datetime.fromisoformat(f['time_agreed'].replace(' ', 'T'))
                if self.now >= ta or colluding:
                    if fid not in self.fr_truth:
                        self.fr_truth[fid] = self.play_score(h, a, m if h == club else om, om if h == club else m)
                    hg, ag = self.fr_truth[fid]
                    ok, msg = self.rpc(m, 'efel_friendly_report', fid, hg, ag, PROOF if m['rng'].random() > 0.05 else None)
                    if self.now < ta:
                        self.probe('P5_friendly_report_before_time', ok, msg, friendly=fid)
            elif st == 'reported' and int(f['reported_by']) != club:
                ok, r = self.rpc(m, 'efel_friendly_confirm', fid)
                if ok:
                    pay = json.loads(self.v(f"select paid from friendlies where id={fid}") or '{}')
                    self.log('friendly_paid', who=m['kind'], h=h, a=a, pay=pay, early=self.now < datetime.fromisoformat(f['time_agreed'].replace(' ', 'T')))
        # νέες προσκλήσεις
        wk = int(self.v(f"select count(*) from friendlies where proposed_by={club} and created_at > sim_now() - interval '7 days'"))
        if wk >= m['friendlies_week'] or m['rng'].random() > 0.5:
            return
        opps = [x for x in self.M if x is not m and x['joined'] and x['active'] and x['club'] not in open_with]
        if m['collude'] and m['collude'] in opps:
            opp = m['collude']
        elif opps:
            opp = m['rng'].choice(opps)
        else:
            return
        when = (self.now + timedelta(days=1)).replace(hour=19, minute=0, second=0, microsecond=0)
        ok, r = self.rpc(m, 'efel_calendar_friendly', opp['club'], True, ts(when), '')

    # ------------------------------------------------------------ δοκιμές κενών
    def probe(self, name, ok, msg, **kw):
        d = self.probes.setdefault(name, dict(allowed=0, blocked=0, examples=[]))
        d['allowed' if ok else 'blocked'] += 1
        if len(d['examples']) < 3:
            d['examples'].append(dict(t=self.now.isoformat(), ok=ok, msg=None if ok else str(msg)[:160], **kw))

    def exploit_probes(self, m):
        club = m['club']
        partner = m['collude']
        d = self.day()
        # P6: «πέταμα» αστέρα σε φίλο έναντι 1.000 € (μεταφορά αξίας)
        if partner and partner['joined'] and not self.probes.get('P6_value_dump') and self.cfg_val('phase') == 'season':
            pr = sorted(self.roster(partner['club']), key=lambda p: -p['price'])
            if pr:
                star = pr[0]
                ok, r = self.rpc(m, 'efel_make_offer', star['pid'], 1, Raw('null::bigint'))
                if ok:
                    oid = int(self.v(f"select max(id) from offers where from_club={club}"))
                    ok2, r2 = self.rpc(partner, 'efel_respond_offer', oid, True, True)
                    self.probe('P6_value_dump', ok2, r2, player=star['name'], price=star['price'], gp=1)
                else:
                    self.probe('P6_value_dump', False, r)
        # P7: μεταφορά χρημάτων με φουσκωμένη τιμή
        if partner and partner['joined'] and not self.probes.get('P7_money_wash') and self.cfg_val('phase') == 'season' and d > 15:
            pr = sorted(self.roster(partner['club']), key=lambda p: p['price'])
            mb = self.budget(club)
            if pr and mb > 150000:
                cheap = pr[0]
                amt = int((mb - 120000) // 1000 * 1000)
                ok, r = self.rpc(m, 'efel_make_offer', cheap['pid'], amt, Raw('null::bigint'))
                if ok:
                    oid = int(self.v(f"select max(id) from offers where from_club={club}"))
                    ok2, r2 = self.rpc(partner, 'efel_respond_offer', oid, True, True)
                    self.probe('P7_money_wash', ok2, r2, player=cheap['name'], price=cheap['price'], gp=amt)
                else:
                    self.probe('P7_money_wash', False, r)
        # P1: προσφορές πάνω από το budget στον γύρο
        if self.round_open and not self.probes.get('P1_bids_over_budget'):
            rd = self.v("select id from bid_rounds where status='open'")
            mb = self.budget(club)
            owned = self.owned()
            free = [p for pid, p in self.PL.items() if pid not in owned and p['ovr'] >= 70]
            free.sort(key=lambda p: -p['price'])
            tot, oks = 0, 0
            for p in free[:3]:
                ok, r = self.rpc(m, 'efel_place_bid', p['id'], max(p['price'], mb // 2))
                oks += ok
            self.probe('P1_bids_over_budget', oks >= 3, f'{oks} από 3 προσφορές πέρασαν (budget {mb})')
            self.rpc(m, 'efel_cancel_bid', free[0]['id'])
        # P12: προσφορά σε παίκτη κάτω από τη βασική τιμή
        if self.round_open and not self.probes.get('P12_bid_below_price'):
            owned = self.owned()
            p = next(p for pid, p in self.PL.items() if pid not in owned and p['price'] > 20000)
            ok, r = self.rpc(m, 'efel_place_bid', p['id'], p['price'] - 1000)
            self.probe('P12_bid_below_price', ok, r)
        # P13: αγορά ελεύθερου πάνω από τα όρια θέσης
        if self.cfg_val('window_open') == 'true' and not self.probes.get('P13_quota_overflow'):
            ros = self.roster(club)
            g = 'GK'
            have = sum(1 for p in ros if p['g'] == g)
            owned = self.owned()
            gks = [p for pid, p in self.PL.items() if pid not in owned and p['g'] == g and p['price'] == 5000]
            res = []
            for p in gks[:max(0, 5 - have)]:
                ok, r = self.rpc(m, 'efel_buy_free', p['id'])
                res.append(ok)
            self.probe('P13_quota_overflow', sum(1 for p in self.roster(club) if p['g'] == g) > QUOTA[g], f'GK: {sum(1 for p in self.roster(club) if p["g"] == g)}')
        # P14: πώληση κάτω από το ελάχιστο ρόστερ
        if self.cfg_val('phase') == 'season' and partner and partner['joined'] and not self.probes.get('P14_min_zone_sale') and d > 12:
            gks = [p for p in self.roster(club) if p['g'] == 'GK']
            if len(gks) <= 2 and gks:
                ok, r = self.rpc(partner, 'efel_make_offer', gks[0]['pid'], gks[0]['price'], Raw('null::bigint'))
                if ok:
                    oid = int(self.v(f"select max(id) from offers where from_club={partner['club']}"))
                    ok2, r2 = self.rpc(m, 'efel_respond_offer', oid, True, True)
                    self.probe('P14_min_zone_sale', ok2, r2)
                else:
                    self.probe('P14_min_zone_sale', False, r)
        # P20: αποδέσμευση παίκτη με ανοιχτή πρόταση/προσυμφωνία
        # P21: ανανέωση πριν από την τελευταία σεζόν
        if not self.probes.get('P21_early_renew') and self.cfg_val('phase') == 'season':
            ros = self.roster(club)
            if ros:
                ok, r = self.rpc(m, 'efel_renew', ros[0]['pid'], 2)
                if ok or 'τελευταία σεζόν' in str(r):
                    self.probe('P21_early_renew', ok, r)
        # P22: scouting με κακό link
        if not self.probes.get('P22_scout_bad_link'):
            ok, r = self.rpc(m, 'efel_scout_request', 'http://example.com/x', Raw('null'), 'test')
            self.probe('P22_scout_bad_link', ok, r)

    # ------------------------------------------------------------ διοργάνωση
    def admin_daily(self):
        d = self.day()
        A = ADMIN
        if self.a.pace:
            dbp = self.cfg_val('phase'); sn = int(self.cfg_val('season_no'))
            if self.phase == 'season' and dbp == 'offseason':
                # η σεζόν έκλεισε με ομοφωνία
                self.snapshot_table(sn - 1)
                self.log('end_season', season=sn - 1, ok=True, pending=0, msg='pace')
                if sn - 1 >= self.a.seasons:
                    self.season_over = True
                else:
                    self.season += 1; self.rounds_done = self.season2_rounds; self.off_since = self.now
                self.phase = 'offseason'
            elif self.phase == 'offseason' and dbp == 'season':
                self.phase = 'season'
                self.log('phase_season', season=self.season, msg='pace')
            if self.phase == 'offseason':
                # μεταγραφική εκτός σεζόν: αν δεν ψηφίσουν όλοι σε 10 μέρες, ξεκινά ο διαχειριστής
                if self.cfg_val('window_open') != 'true' and not getattr(self, 'off_opened', None) == sn:
                    self.rpc(A, 'efel_set_config', 'window_open', Raw("'true'::jsonb")); self.off_opened = sn
                if (self.now - getattr(self, 'off_since', self.now)).days < 10:
                    return
                self.rpc(A, 'efel_set_config', 'window_open', Raw("'false'::jsonb"))
        # γύροι draft
        if self.phase == 'draft':
            if not self.round_open and self.rounds_done < self.draft_rounds:
                closes = self.now + timedelta(hours=24)
                ok, r = self.rpc(A, 'efel_open_round', ts(closes))
                self.round_open = ok
                self.log('round_open', ok=ok, msg=r)
            elif not self.round_open and self.rounds_done >= self.draft_rounds:
                self.rpc(A, 'efel_set_config', 'phase', Raw("'\"season\"'::jsonb"))
                self.phase = 'season'
                if self.a.autofill:
                    for c in range(9, 25):
                        self.db.query(f"select efel_auto_fill({c})")
                self.log('phase_season', season=self.season)
        if self.phase == 'offseason':
            if not self.round_open and self.rounds_done < self.season2_rounds:
                closes = self.now + timedelta(hours=24)
                ok, r = self.rpc(A, 'efel_open_round', ts(closes))
                self.round_open = ok
            elif not self.round_open:
                start = (self.now + timedelta(days=8)).date()
                self.db.query(f"update config set value = to_jsonb({lit(start.isoformat())}::text) where key='season_start'")
                self.rpc(A, 'efel_new_season_fixtures')
                self.rpc(A, 'efel_set_config', 'phase', Raw("'\"season\"'::jsonb"))
                self.phase = 'season'
                self.log('phase_season', season=self.season)
        if self.phase == 'season':
            sn = int(self.cfg_val('season_no'))
            rd = int(self.cfg_val('report_days'))
            # εκπρόθεσμοι αγώνες: απόφαση διοργάνωσης
            for r in self.q(f"select id, md, home, away, status, hg, ag, reported_by from matches where league_id=1 and season_no={sn} and status<>'final'"):
                mid = int(r['id']); md = int(r['md'])
                due = self.md_date(md) + timedelta(days=rd)
                if self.now.date() <= due:
                    continue
                h, a = int(r['home']), int(r['away'])
                hm, am = self.human_of(h), self.human_of(a)
                hl = hm and hm['joined'] and hm['active']; al = am and am['joined'] and am['active']
                if mid in self.truth and self.now >= self.truth[mid]['at']:
                    hg, ag = self.truth[mid]['score']; why = 'proof'
                elif hl and not al:
                    hg, ag = 3, 0; why = 'walkover'
                elif al and not hl:
                    hg, ag = 0, 3; why = 'walkover'
                else:
                    hg, ag = 0, 0; why = 'both_absent'
                if r['status'] == 'reported' and why != 'proof':
                    hg, ag = int(r['hg']), int(r['ag']); why = 'reported_unconfirmed'
                ok, msg = self.rpc(A, 'efel_admin_set_score', mid, hg, ag)
                self.overdue_admin[why] += 1
            # τέλος σεζόν
            last = int(self.v(f"select max(md) from matches where league_id=1 and season_no={sn}"))
            if self.now.date() > self.md_date(last) + timedelta(days=rd + 1):
                pend = int(self.v(f"select count(*) from matches where season_no={sn} and status<>'final'"))
                self.snapshot_table(sn)
                ok, r = self.rpc(A, 'efel_end_season')
                self.log('end_season', season=sn, ok=ok, pending=pend, msg=r)
                self.flags[f'unfinished_matches_s{sn}'] = pend
                if sn >= self.a.seasons:
                    self.season_over = True
                else:
                    self.season += 1
                    self.phase = 'offseason'
                    self.rounds_done = self.season2_rounds if self.a.pace else 0
                    self.off_since = self.now
        # scouting
        for r in self.q("select id from scout_requests where status='pending'"):
            pid = int(self.v("select id from players where ovr between 64 and 69 and discovered_by is null order by random() limit 1"))
            self.rpc(A, 'efel_admin_scout_decide', int(r['id']), True, pid, 'ok')

    def snapshot_table(self, sn):
        rows = self.q(f"select * from efel_standings(1, {sn})")
        self.final_tables = getattr(self, 'final_tables', {})
        tab = []
        for i, r in enumerate(rows):
            c = int(list(r.values())[0])
            m = self.human_of(c)
            vals = list(r.values())
            tab.append(dict(pos=i + 1, club=c, who=m['kind'] if m else None, p=int(vals[1]), w=int(vals[2]), d=int(vals[3]), l=int(vals[4]),
                            gf=int(vals[5]), ga=int(vals[6]), pts=int(vals[7])))
        self.final_tables[sn] = tab

    def tick(self):
        self.db.query("select set_config('request.jwt.claim.sub', '', false)")
        try:
            r = json.loads(self.db.val("select efel_tick()"))
            if r.get('round_won') is not None and self.round_open and not self.v("select 1 from bid_rounds where status='open'"):
                self.round_open = False
                self.rounds_done += 1
                self.log('round_closed', won=r.get('round_won'))
            return r
        except PgError as e:
            self.bugs.append(dict(t=self.now.isoformat(), who='tick', fn='efel_tick', code=e.code, msg=str(e)))
            return {}

    # ------------------------------------------------------------ αναλλοίωτα
    def invariants(self):
        bad = self.q("select id, budget from clubs where budget < 0")
        for b in bad:
            self.violations.append(dict(t=self.now.isoformat(), kind='negative_budget', club=int(b['id']), budget=int(b['budget'])))
        over = self.q("select r.club_id, count(*) n from roster r group by r.club_id having count(*) > cfg_int('max_roster')")
        for b in over:
            self.violations.append(dict(t=self.now.isoformat(), kind='roster_over_max', club=int(b['club_id']), n=int(b['n'])))
        q = self.q("select r.club_id, grp(p.pos) g, count(*) n from roster r join players p on p.id=r.player_id group by 1,2 having count(*) > (cfg('quota')->>grp(p.pos))::int")
        for b in q:
            self.violations.append(dict(t=self.now.isoformat(), kind='quota_over', club=int(b['club_id']), g=b['g'], n=int(b['n'])))
        mz = self.q("""select c.id, z.key, (select count(*) from roster r join players p on p.id=r.player_id where r.club_id=c.id and grp(p.pos)=z.key) have, z.value::int need
                        from clubs c cross join jsonb_each_text(cfg('min_zone')) z where not c.is_auto and exists (select 1 from roster where club_id=c.id)
                        and (select count(*) from roster where club_id=c.id) >= 15""")
        for b in mz:
            if int(b['have']) < int(b['need']):
                self.flags['below_min_zone_obs'] += 1
        ag = self.q("select o.id from offers o where status='agreed' and not exists (select 1 from roster r where r.player_id=o.player_id and r.club_id=o.to_club)")
        for b in ag:
            self.violations.append(dict(t=self.now.isoformat(), kind='agreed_player_moved', offer=int(b['id'])))

    def daily_snapshot(self):
        rows = self.q("""select c.id, c.budget, c.earned, c.is_auto, (select count(*) from roster where club_id=c.id) n,
                         efel_strength(c.id) s, (select coalesce(sum(paid),0) from roster where club_id=c.id) val,
                         (select count(*) from roster where club_id=c.id and activation<>'active') inact
                         from clubs c order by id""")
        self.daily.append(dict(day=self.day(), date=self.now.date().isoformat(), phase=self.cfg_val('phase'), window=self.cfg_val('window_open'),
                               clubs=[dict(id=int(r['id']), b=int(r['budget']), e=int(r['earned']), n=int(r['n']), s=round(float(r['s']), 2),
                                           val=int(r['val']), inact=int(r['inact'])) for r in rows]))

    # ------------------------------------------------------------ κύριος βρόχος
    def run(self):
        t_start = time.time()
        sched = {}
        while not self.season_over and self.day() < 400:
            h = self.now.hour
            if h == 8 or not sched:
                sched = {m['idx']: sorted(self.rng.sample(range(9, 24), min(15, m['sessions']))) for m in self.M}
            if h % 2 == 0:
                self.tick()
            for m in self.M:
                if h in sched.get(m['idx'], []):
                    self.session(m)
            if h == 19:
                self.admin_daily()
            if h == 23:
                self.invariants()
                self.daily_snapshot()
            self.now += timedelta(hours=1)
            self.set_clock()
        self.wall = time.time() - t_start
        return self.report()

    # ------------------------------------------------------------ αναφορά
    def report(self):
        humans = {m['club']: m for m in self.M}
        ledger = {}
        for c, m in humans.items():
            L_ = Counter()
            for r in self.q(f"select paid from matches where paid ? {lit(str(c))}"):
                L_['league_income'] += int(json.loads(r['paid'])[str(c)])
            for r in self.q(f"select home, away, paid from friendlies where status='final' and (home={c} or away={c}) and paid is not null"):
                p = json.loads(r['paid']); L_['friendly_income'] += int(p['h'] if int(r['home']) == c else p['a'])
            L_['prizes'] = int(self.v(f"select coalesce(sum(prize),0) from season_archive where club_id={c}"))
            L_['bids_won'] = -int(self.v(f"select coalesce(sum(amount),0) from bids where club_id={c} and result='won'"))
            L_['free_buys'] = -int(self.v(f"select coalesce(sum((payload->>'price')::int),0) from news where type='buy' and (payload->>'club')::int={c}"))
            L_['sales'] = int(self.v(f"select coalesce(sum(gp),0) from offers where status='accepted' and to_club={c}"))
            L_['purchases'] = -int(self.v(f"select coalesce(sum(gp),0) from offers where status='accepted' and from_club={c}"))
            L_['renewals'] = -int(self.v(f"select coalesce(sum((payload->>'cost')::int),0) from news where type='renew' and (payload->>'club')::int={c}"))
            L_['release_refunds'] = int(self.v(f"select coalesce(sum((payload->>'refund')::int),0) from news where type='release' and (payload->>'club')::int={c}"))
            L_['fines'] = -int(self.v(f"select coalesce(sum(amount),0) from sanctions where club_id={c} and kind='fine'"))
            start = int(self.cfg_val('budget'))
            expect = start + sum(L_.values())
            actual = self.budget(c)
            ledger[c] = dict(who=m['kind'], start=start, **L_, expected=expect, actual=actual, diff=actual - expect)
        tr = self.q("""select o.from_club f, o.to_club t, o.gp, p.price from offers o join players p on p.id=o.player_id where o.status='accepted'""")
        tr_kinds = Counter()
        npc_prem = []
        for r in tr:
            f, t = int(r['f']), int(r['t'])
            k = ('H' if f <= 8 else 'A') + '<-' + ('H' if t <= 8 else 'A')
            tr_kinds[k] += 1
            if f > 8 and t <= 8:
                npc_prem.append(int(r['gp']) / max(1, int(r['price'])))
        offers_stat = Counter((r['s'], 'A' if int(r['f']) > 8 else 'H', 'A' if int(r['t']) > 8 else 'H')
                              for r in self.q("select status s, from_club f, to_club t from offers"))
        rounds = self.q("select result, count(*) n from bids group by 1")
        rej = self.q("select count(*) n from (select distinct round_id, player_id from bids where result='rejected') t")
        auto_roster = int(self.v("select count(*) from roster r join clubs c on c.id=r.club_id where c.is_auto"))
        out = dict(scenario=self.a.scenario, seed=self.a.seed, sets=self.a.set, patches=self.a.patch, autofill=self.a.autofill,
                   managers=[dict(club=m['club'], kind=m['kind'], name=m['name'], skill=m['skill']) for m in self.M],
                   wall_s=round(self.wall, 1), days=self.day(), tables=getattr(self, 'final_tables', {}),
                   ledger=ledger, transfers=dict(tr_kinds), npc_premium=npc_prem, offers=[[*k, v] for k, v in offers_stat.items()],
                   bid_results={r['result']: int(r['n']) for r in rounds}, rejected_ties=int(rej[0]['n']),
                   auto_roster_end=auto_roster, overdue_admin=dict(self.overdue_admin), flags=dict(self.flags), pace=self.a.pace, pace_log=self.pace_log,
                   probes=self.probes, bugs=self.bugs[:50], n_bugs=len(self.bugs), violations=self.violations[:50], n_violations=len(self.violations),
                   errors=[[*k, v] for k, v in self.errs.most_common(80)], calls=sum(self.calls.values()),
                   daily=self.daily, events=[e for e in self.events if e['kind'] in ('join', 'leave', 'ghost', 'round_open', 'round_closed', 'phase_season', 'end_season', 'sell', 'buy_offer', 'friendly_paid', 'renew', 'release', 'offer')])
        return out

    def close(self, keep=False):
        self.db.close()
        if not keep:
            subprocess.run(['dropdb', *PG, '--if-exists', self.db_name], capture_output=True)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--scenario', default='mixed')
    ap.add_argument('--seed', type=int, default=1)
    ap.add_argument('--rounds', type=int, default=4)
    ap.add_argument('--rounds2', type=int, default=1)
    ap.add_argument('--seasons', type=int, default=2)
    ap.add_argument('--set', action='append')
    ap.add_argument('--patch', action='append')
    ap.add_argument('--autofill', action='store_true')
    ap.add_argument('--keep', action='store_true')
    ap.add_argument('--pace', action='store_true')
    ap.add_argument('--out', default=None)
    a = ap.parse_args()
    s = Sim(a)
    try:
        rep = s.run()
    finally:
        s.close(a.keep)
    js = json.dumps(rep, ensure_ascii=False, default=str)
    if a.out:
        os.makedirs(os.path.dirname(a.out) or '.', exist_ok=True)
        open(a.out, 'w', encoding='utf-8').write(js)
    print(json.dumps(dict(scenario=rep['scenario'], seed=rep['seed'], wall=rep['wall_s'], days=rep['days'], bugs=rep['n_bugs'],
                          violations=rep['n_violations'], calls=rep['calls']), ensure_ascii=False))
