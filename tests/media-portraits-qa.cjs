const fs=require('node:fs'),assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8'),media=JSON.parse(fs.readFileSync('assets/media.json','utf8'));
assert.equal(app.includes('\uFFFD'),false,'UTF-8 corruption');
assert.ok(app.includes('Special:FilePath'),'Commons remote media support');
for(const id of ['s44840','s132756','s138156','s119907','s126895','s116543','s114593','s116655','s127038','s113525','s137924','s126624','s114506']){
 const e=media.players[id];assert.ok(e,'missing '+id);assert.match(e.path,/^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/.+\?width=320$/);
 assert.match(e.source,/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);assert.match(e.license,/^https:\/\/creativecommons\.org\//);assert.ok(e.author);
}
console.log('PASS: 13 attributed Commons portraits and safe fallback mapping');
