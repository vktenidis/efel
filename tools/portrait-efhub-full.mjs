import fs from 'node:fs/promises';
const rows=JSON.parse(await fs.readFile('standard.json'));
const target=rows;
if(new Set(target.map(r=>r[0])).size!==target.length)throw Error('Duplicate card ID');
const list=target.filter((_,i)=>i%36===Number(process.argv[2]));
const out=[];
for(const [id,name] of list){
 const url='https://efimg.com/efootballhub22/images/player_cards/'+id.slice(1)+'_l.png';
 try{
  const r=await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(20000)});
  const type=r.headers.get('content-type')||'';
  out.push({id,name,url,status:r.status,image:r.ok&&type.startsWith('image/png'),type});
  if(r.status===429||r.status===503)await new Promise(ok=>setTimeout(ok,Math.max(30000,Number(r.headers.get('retry-after')||0)*1000)));
 }catch(e){out.push({id,name,url,error:String(e)})}
 if(out.length%25===0){await fs.writeFile('efhub-full-results.json',JSON.stringify(out));console.log('Checked',out.length,'of',list.length)}
 await new Promise(ok=>setTimeout(ok,1300));
}
await fs.writeFile('efhub-full-results.json',JSON.stringify(out));
console.log('Checked',out.length,'PNG candidates',out.filter(x=>x.image).length);
