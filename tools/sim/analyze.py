import json, glob, os, statistics as st, sys
from collections import defaultdict, Counter

runs = {}
for f in sorted(glob.glob('/home/claude/sim/out2/[ABCD]_*.json')):
    runs[os.path.basename(f)[:-5]] = json.load(open(f))


def mean(x):
    x = list(x)
    return round(st.mean(x), 1) if x else None


def spearman(a, b):
    ra = {v: i for i, v in enumerate(sorted(range(len(a)), key=lambda i: a[i]))}
    rb = {v: i for i, v in enumerate(sorted(range(len(b)), key=lambda i: b[i]))}
    n = len(a)
    d2 = sum((ra[i] - rb[i]) ** 2 for i in range(n))
    return 1 - 6 * d2 / (n * (n * n - 1))


out = {}
for grp in 'ABCD':
    R = {k: v for k, v in runs.items() if k.startswith(grp)}
    if not R:
        continue
    g = out[grp] = {}
    g['runs'] = len(R)
    g['bugs'] = sum(r['n_bugs'] for r in R.values())
    g['violations'] = sum(r['n_violations'] for r in R.values())
    g['bug_list'] = Counter((b['fn'], b['code'], b['msg'][:90]) for r in R.values() for b in r['bugs']).most_common(10)
    g['viol_list'] = Counter(v['kind'] for r in R.values() for v in r['violations']).most_common()
    probes = defaultdict(lambda: [0, 0])
    for r in R.values():
        for k, v in r['probes'].items():
            probes[k][0] += v['allowed']; probes[k][1] += v['blocked']
    g['probes'] = dict(probes)
    # ανά προσωπικότητα
    per = defaultdict(lambda: defaultdict(list))
    corr, spread, champs, fr_share, money_s1, money_s2, admin = [], [], Counter(), [], [], [], Counter()
    for name, r in R.items():
        kinds = {m['club']: m['kind'] for m in r['managers']}
        for sn, tab in r['tables'].items():
            pts = [t['pts'] for t in tab]
            spread.append(max(pts) - min(pts))
            champs[tab[0]['who']] += 1
            for t in tab:
                per[t['who']][f'pos_s{sn}'].append(t['pos'])
                per[t['who']][f'pts_s{sn}'].append(t['pts'])
            # δύναμη (μέσος όρος ημερήσιων) vs βαθμοί
            days = [d for d in r['daily'] if d['phase'] == '"season"' or d['phase'] == 'season']
        for c, l in r['ledger'].items():
            k = l['who']
            for key in ('league_income', 'friendly_income', 'prizes', 'bids_won', 'free_buys', 'sales', 'purchases', 'renewals', 'release_refunds', 'actual'):
                per[k][key].append(l.get(key, 0))
            inc = l.get('league_income',0) + l.get('friendly_income',0) + l.get('prizes',0)
            if inc:
                fr_share.append(l.get('friendly_income',0) / inc)
            if l['diff'] != 0:
                g.setdefault('ledger_mismatch', []).append((name, c, l['diff']))
        # χρήματα στο τέλος κάθε σεζόν (ημερήσια στιγμιότυπα)
        ends = [e for e in r['events'] if e['kind'] == 'end_season']
        for e in ends:
            d = next((d for d in r['daily'] if d['date'] >= e['t'][:10]), r['daily'][-1])
            tot = sum(c['b'] for c in d['clubs'] if c['id'] <= 8) / 8
            (money_s1 if e['season'] == 1 else money_s2).append(tot)
        for k, v in r['overdue_admin'].items():
            admin[k] += v
        # συσχέτιση: μέση δύναμη σεζόν 1 vs βαθμοί σεζόν 1
        if '1' in r['tables']:
            s1 = [d for d in r['daily'] if d['window'] in ('false', 'true') and d['phase'] in ('season',)]
            strength = defaultdict(list)
            for d in r['daily']:
                if d['date'] <= next(e['t'][:10] for e in ends if e['season'] == 1) and d['phase'] == 'season':
                    for c in d['clubs']:
                        if c['id'] <= 8:
                            strength[c['id']].append(c['s'])
            tab = r['tables']['1']
            a = [mean(strength[t['club']]) or 0 for t in tab]
            b = [t['pts'] for t in tab]
            corr.append(spearman(a, b))
    g['per_kind'] = {k: {kk: mean(vv) for kk, vv in v.items()} for k, v in per.items()}
    g['spread_pts'] = mean(spread)
    g['champions'] = dict(champs)
    g['friendly_share'] = mean(fr_share)
    g['avg_budget_end_s1'] = mean(money_s1)
    g['avg_budget_end_s2'] = mean(money_s2)
    g['strength_points_spearman'] = round(st.mean(corr), 2) if corr else None
    g['admin_interventions_per_run'] = {k: round(v / len(R), 1) for k, v in admin.items()}
    g['transfers'] = dict(sum((Counter(r['transfers']) for r in R.values()), Counter()))
    g['npc_premium'] = mean(x for r in R.values() for x in r['npc_premium'])
    g['auto_roster_end'] = mean(r['auto_roster_end'] for r in R.values())
    g['flags'] = dict(sum((Counter(r['flags']) for r in R.values()), Counter()))
    g['bid_results'] = dict(sum((Counter(r['bid_results']) for r in R.values()), Counter()))
    g['rejected_ties'] = sum(r['rejected_ties'] for r in R.values())
    g['top_errors'] = Counter()
    for r in R.values():
        for who, fn, msg, n in r['errors']:
            g['top_errors'][(fn, msg[:80])] += n
    g['top_errors'] = g['top_errors'].most_common(15)

# παραλλαγές C ανά ρύθμιση
var = {}
for name, r in runs.items():
    if not name.startswith('C'):
        continue
    key = name.rsplit('_', 1)[0]
    v = var.setdefault(key, defaultdict(list))
    for sn, tab in r['tables'].items():
        pts = [t['pts'] for t in tab]
        v['spread'].append(max(pts) - min(pts))
    for c, l in r['ledger'].items():
        v['end_budget'].append(l['actual'])
        v['income'].append(l.get('league_income',0) + l.get('friendly_income',0) + l.get('prizes',0))
        v['spent_draft'].append(-l.get('bids_won',0))
        v['friendly_income'].append(l.get('friendly_income',0))
    v['transfers_AH'].append(r['transfers'].get('A<-H', 0))
    v['transfers_HA'].append(r['transfers'].get('H<-A', 0))
    # μέση δύναμη ανθρώπων στο τέλος
    d = r['daily'][-1]
    v['end_strength'].append(mean(c['s'] for c in d['clubs'] if c['id'] <= 8))
out['C_variants'] = {k: {kk: mean(vv) for kk, vv in v.items()} for k, v in var.items()}
json.dump(out, open('/home/claude/sim/summary.json', 'w'), ensure_ascii=False, indent=1, default=str)
print(json.dumps(out, ensure_ascii=False, indent=1, default=str)[:20000])
