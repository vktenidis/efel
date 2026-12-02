import fs from 'node:fs/promises';
const all=JSON.parse(await fs.readFile('standard.json'));
const rows=all.filter((_,i)=>i%36===Number(process.argv[2]));
const out=[];
for(const [id,name,pos,current] of rows){
 const source='https://efhub.com/players/'+id.slice(1);
 try{
  const r=await fetch(source,{signal:AbortSignal.timeout(20000)});
  if(r.status===429||r.status===503)await new Promise(ok=>setTimeout(ok,Math.max(30000,Number(r.headers.get('retry-after')||0)*1000)));
  if(!r.ok)throw Error('HTTP '+r.status);
  const page=(await r.text()).replace(/\\+"/g,'"');
  const matches=[...page.matchAll(/"player":\{"id":"(\d+)","name":"([^"]+)"[^{}]{0,3000}?"position":"([^"]+)"[^{}]{0,1000}?"overallRating":(\d+)/g)].filter(m=>'s'+m[1]===id);
  const values=[...new Set(matches.map(m=>Number(m[4])))];
  if(values.length!==1||values[0]<40||values[0]>110)throw Error('No unique base OVR for this ID');
  out.push({id,name,pos,current,efhubBase:values[0],sourcePosition:matches[0][3],sourceName:matches[0][2],source});
 }catch(e){out.push({id,name,pos,current,source,error:String(e)})}
 if(out.length%25===0){await fs.writeFile('efhub-ovr-results.json',JSON.stringify(out));console.log('Compared',out.length,'of',rows.length)}
 await new Promise(ok=>setTimeout(ok,1300));
}
await fs.writeFile('efhub-ovr-results.json',JSON.stringify(out));
console.log('Checked',out.length,'valid',out.filter(x=>x.efhubBase).length,'differences',out.filter(x=>x.efhubBase&&x.efhubBase!==x.current).length);
