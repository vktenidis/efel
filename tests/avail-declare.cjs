// Μάκης: «θα είμαι διαθέσιμος σήμερα 21:00–23:00 και αύριο» → μέρες και ώρες (efel-prod318).
// Τρέξε: node tests/avail-declare.cjs   (ξανατρέχει τον εαυτό του σε UTC, Αθήνα και Νέα Υόρκη)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

if (!process.env.AVD_TZ_CHILD) {
  for (const tz of ['UTC', 'Europe/Athens', 'America/New_York']) {
    execFileSync(process.execPath, [__filename], {env: {...process.env, TZ: tz, AVD_TZ_CHILD: '1'}, stdio: 'inherit'});
  }
  console.log('avail-declare: όλες οι ζώνες ώρας πέρασαν');
  return;
}

const src = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8');
const start = src.indexOf('const ATH=');
const end = src.indexOf('/* Καθαρή συνάρτηση: από τις γραμμές διαθεσιμότητας');
assert.ok(start > 0 && end > start, 'βρέθηκε το μπλοκ ώρας Ελλάδας');
const {availDeclareParse, availDeclareSlots, athAt} = new Function(src.slice(start, end) + '\nreturn {availDeclareParse, availDeclareSlots, athAt};')();

// Κυριακή 13/12/2026, 14:51 ώρα Ελλάδας
const now = Date.parse('2026-12-13T12:51:00Z');
const P = t => availDeclareParse(t, now);

// το μήνυμα που δεν δούλευε (ASTX.T: λατινικά χωρίς τόνους)
assert.deepEqual(P('maki simera tha ime diathesimo apo tis 21:00 eos tis 23:00 ke avrio episis boris na to dilosis'),
  {days: ['2026-12-13', '2026-12-14'], from: [21, 0], to: [23, 0], next: false});
assert.deepEqual(P('apopse 9-11 boro'), {days: ['2026-12-13'], from: [21, 0], to: [23, 0], next: false});
assert.deepEqual(P('dilose me diathesimo methavrio ke paraskevi 20:30 22:00'),
  {days: ['2026-12-15', '2026-12-18'], from: [20, 30], to: [22, 0], next: false});
assert.deepEqual(P('diathesimos avrio apo tis 10 to proi os tis 2'), {days: ['2026-12-14'], from: [10, 0], to: [14, 0], next: false});
assert.deepEqual(P('simera 22:00-01:00'), {days: ['2026-12-13'], from: [22, 0], to: [1, 0], next: true});
assert.deepEqual(P('avrio 21 eos 24'), {days: ['2026-12-14'], from: [21, 0], to: [0, 0], next: true});
assert.deepEqual(P('boro na pexo apopse 10 me 12'), {days: ['2026-12-13'], from: [22, 0], to: [0, 0], next: true});
assert.deepEqual(P('kiriaki 21:00'), {days: ['2026-12-13'], from: [21, 0], to: null, next: false});
assert.deepEqual(P('ime elevtheros avrio mehri tis 11 to vradi'), {days: ['2026-12-14'], from: null, to: [23, 0], next: false});
assert.deepEqual(P('15/12 9-11').days, ['2026-12-15']);
assert.deepEqual(P('2/1 9-11').days, ['2027-01-02']);

// διαστήματα: σωστή ώρα Ελλάδας, μεσάνυχτα, ό,τι πέρασε
const [a] = availDeclareSlots([{day: '2026-12-13', from: [21, 0], to: [23, 0], next: false}], now);
assert.equal(new Date(a.a).toISOString(), '2026-12-13T19:00:00.000Z');
assert.equal(new Date(a.b).toISOString(), '2026-12-13T21:00:00.000Z');
const [m] = availDeclareSlots([{day: '2026-12-13', from: [22, 0], to: [0, 0], next: true}], now);
assert.equal(m.b, athAt('2026-12-14', 0, 0));
const [p] = availDeclareSlots([{day: '2026-12-13', from: [13, 0], to: [14, 0], next: false}], now);
assert.ok(p.past, 'διάστημα που πέρασε');
const [r] = availDeclareSlots([{day: '2026-12-13', from: [14, 0], to: [16, 0], next: false}], now);
assert.ok(!r.past && r.a > now && r.a <= now + 6 * 6e4, 'ξεκίνησε ήδη → από τώρα');

console.log('avail-declare ok · ' + (process.env.TZ || 'local'));
