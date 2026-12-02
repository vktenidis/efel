// «Ποιος παίζει»: λίστες σήμερα/αύριο σε ώρα Ελλάδας, ανεξάρτητα από τη ζώνη ώρας του browser.
// Τρέξε: node tests/who-plays.cjs   (ξανατρέχει τον εαυτό του σε UTC, Αθήνα, Νέα Υόρκη και Τόκιο)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

if (!process.env.WHO_TZ_CHILD) {
  for (const tz of ['UTC', 'Europe/Athens', 'America/New_York', 'Asia/Tokyo']) {
    execFileSync(process.execPath, [__filename], {env: {...process.env, TZ: tz, WHO_TZ_CHILD: '1'}, stdio: 'inherit'});
  }
  console.log('who-plays: όλες οι ζώνες ώρας πέρασαν');
  return;
}

const src = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8');
const start = src.indexOf('const ATH=');
const end = src.indexOf('let whoPlaysCache');
assert.ok(start > 0 && end > start, 'βρέθηκε το μπλοκ «Ποιος παίζει»');
const clubs = [
  {id: '1', name: 'Real Madrid', manager: 'me'},
  {id: '2', name: 'Barcelona', manager: 'b'},
  {id: '3', name: 'Arsenal', manager: 'c'},
  {id: '4', name: 'Auto FC', is_auto: true},
];
const S = {all: clubs, allMatches: [{id: '7', md: 3, status: 'open', home: '1', away: '2'}, {id: '8', md: 4, status: 'open', home: '3', away: '1', tagreed: '2026-12-10T19:00:00Z'}]};
const team = id => clubs.find(c => c.id === id);
const api = new Function('S', 'team', src.slice(start, end) +
  ';return {athDay,athTime,athAt,athAddDay,whoPlaysLists,whoSlotLabel,whoSuggest,whoLeagueMatch};')(S, team);
const {athDay, athTime, athAt, whoPlaysLists, whoSlotLabel, whoSuggest, whoLeagueMatch} = api;
const at = (day, hm) => api.athAt(day, ...hm.split(':').map(Number));
const iso = ms => new Date(ms).toISOString();
const tz = process.env.TZ;

// Ώρα Ελλάδας με θερινή/χειμερινή ώρα
assert.equal(iso(athAt('2026-12-03', 21, 0)), '2026-12-03T19:00:00.000Z');
assert.equal(iso(athAt('2027-07-01', 21, 0)), '2027-07-01T18:00:00.000Z');
assert.equal(iso(athAt('2027-03-28', 0, 0)), '2027-03-27T22:00:00.000Z');
assert.equal(iso(athAt('2027-03-29', 0, 0)), '2027-03-28T21:00:00.000Z');
assert.equal(athDay(Date.parse('2026-12-03T22:30:00Z')), '2026-12-04', 'στις 00:30 Ελλάδας είναι ήδη αύριο, ακόμη κι αν σε UTC είναι χθες');
assert.equal(athTime(Date.parse('2026-12-03T22:30:00Z')), '00:30');

// Δύο managers σε διαφορετικές ώρες + μία δήλωση γύρω στα μεσάνυχτα
const rows = [
  {id: 1, club_id: 3, starts_at: iso(at('2026-12-03', '23:30')), ends_at: iso(at('2026-12-04', '01:00'))}, // Arsenal: πέρασμα μεσάνυχτων
  {id: 2, club_id: 2, starts_at: iso(at('2026-12-03', '21:00')), ends_at: iso(at('2026-12-03', '23:00'))}, // Barcelona
  {id: 3, club_id: 3, starts_at: iso(at('2026-12-04', '18:00')), ends_at: iso(at('2026-12-04', '20:00'))}, // Arsenal αύριο
  {id: 4, club_id: 1, starts_at: iso(at('2026-12-04', '20:00')), ends_at: iso(at('2026-12-04', '22:00'))}, // δικός μου, αύριο
  {id: 5, club_id: 4, starts_at: iso(at('2026-12-03', '20:00')), ends_at: iso(at('2026-12-03', '22:00'))}, // αυτόματος: ποτέ
  {id: 6, club_id: 2, starts_at: iso(at('2026-12-03', '10:00')), ends_at: iso(at('2026-12-03', '12:00'))}, // έληξε
];
const names = list => list.map(x => x.club.name);

// 20:00 Ελλάδας, 3/12
let now = at('2026-12-03', '20:00');
let R = whoPlaysLists(rows, now, '1');
assert.equal(R.today, '2026-12-03');
assert.equal(R.tomorrow, '2026-12-04');
assert.deepEqual(names(R.lists.today), ['Barcelona', 'Arsenal'], 'ταξινόμηση κατά ώρα έναρξης, χωρίς δικό μου/αυτόματο/ληγμένο');
assert.deepEqual(names(R.lists.tomorrow), ['Arsenal']);
assert.deepEqual(R.mine, {today: false, tomorrow: true});
assert.equal(whoSlotLabel(R.lists.today[0].slots[0], R.today, R.today), '21:00 – 23:00');
assert.equal(whoSlotLabel(R.lists.today[1].slots[0], R.today, R.today), '23:30 – 01:00 (μετά τα μεσάνυχτα)');
assert.deepEqual(R.lists.tomorrow[0].slots.map(s => whoSlotLabel(s, R.tomorrow, R.today)), ['από απόψε 23:30 – 01:00', '18:00 – 20:00']);
assert.equal(athTime(whoSuggest(R.lists.today[0].slots, now)), '21:00', 'πρόταση στην αρχή του διαστήματος');
assert.equal(athTime(whoSuggest(R.lists.tomorrow[0].slots, now)), '18:00', 'για αύριο: όχι απόψε, πρώτα το διάστημα που ξεκινά αύριο');
assert.equal(athDay(whoSuggest(R.lists.tomorrow[0].slots, now)), '2026-12-04');
assert.equal(whoLeagueMatch({id: '1'}, '2')?.id, '7', 'αγώνας πρωταθλήματος χωρίς ώρα με Barcelona');
assert.equal(whoLeagueMatch({id: '1'}, '3'), null, 'με Arsenal η ώρα έχει ήδη συμφωνηθεί');

// 22:20: η Barcelona παίζει ακόμα, πρόταση στο επόμενο τέταρτο· 22:40: δεν χωρά 30λεπτο
now = at('2026-12-03', '22:20');
R = whoPlaysLists(rows, now, '1');
assert.equal(athTime(whoSuggest(R.lists.today[0].slots, now)), '22:30');
assert.equal(whoSuggest(R.lists.today[0].slots, at('2026-12-03', '22:40')), null);
assert.equal(athTime(whoSuggest(R.lists.today[1].slots, now, at('2026-12-03', '21:00'))), '23:30', '«μετά τις 21:00»');

// Μετά τα μεσάνυχτα Ελλάδας (σε UTC είναι ακόμα 3/12): το «αύριο» έγινε «σήμερα»
now = at('2026-12-04', '00:10');
R = whoPlaysLists(rows, now, '1');
assert.equal(R.today, '2026-12-04');
assert.deepEqual(names(R.lists.today), ['Arsenal']);
assert.deepEqual(R.lists.today[0].slots.map(s => whoSlotLabel(s, R.today, R.today)), ['από χθες 23:30 – 01:00', '18:00 – 20:00']);
assert.deepEqual(names(R.lists.tomorrow), [], 'κανείς για αύριο (5/12)');
assert.equal(athTime(whoSuggest(R.lists.today[0].slots, now)), '18:00', 'η συνέχεια από χθες (λήγει 01:00) έρχεται μετά');
assert.deepEqual(R.mine, {today: true, tomorrow: false});

// 01:05: το διάστημα των μεσανύχτων έληξε
R = whoPlaysLists(rows, at('2026-12-04', '01:05'), '1');
assert.deepEqual(R.lists.today[0].slots.map(s => whoSlotLabel(s, R.today, R.today)), ['18:00 – 20:00']);

// Χωρίς σύλλογο (π.χ. διοργανωτής): όλοι εμφανίζονται
R = whoPlaysLists(rows, at('2026-12-04', '19:00'), null);
assert.deepEqual(names(R.lists.today), ['Arsenal', 'Real Madrid']);

console.log('who-plays ok ·', tz);
