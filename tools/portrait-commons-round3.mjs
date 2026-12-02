import fs from 'node:fs/promises';
const rows=JSON.parse(await fs.readFile('standard.json'));
const media=JSON.parse(await fs.readFile('assets/media.json'));
const missingGP=new Set((await fs.readFile('supabase/missing_gp_70plus.csv','utf8')).split(/\r?\n/).slice(1).map(l=>'s'+l.split(',')[0]));
const key=r=>Number(r[0].slice(1))%16777216+'|'+r[1];
const artwork=new Set(rows.filter(r=>r[4]).map(key));
const target=rows.filter(r=>r[3]>=70&&!missingGP.has(r[0])&&!artwork.has(key(r))&&!media.players[r[0]]);
if(target.length!==2935)throw Error('Target count '+target.length);
const shard=Number(process.argv[2]);
const todo=target.filter((_,i)=>i%12===shard);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function search(name){
 const query=name.replaceAll('"','');
 const u=new URL('https://commons.wikimedia.org/w/api.php');
 const q={action:'query',generator:'search',gsrnamespace:'6',gsrlimit:'5',gsrsearch:'"'+query+'" football filetype:bitmap',prop:'imageinfo',iiprop:'url|extmetadata',format:'json',formatversion:'2'};
 for(const [k,v] of Object.entries(q))u.searchParams.set(k,v);
 for(let i=0;i<5;i++){
  const r=await fetch(u,{headers:{'User-Agent':'EFELPortraitResearch/1.0 (https://github.com/vktenidis/efel)'},signal:AbortSignal.timeout(25000)});
  if(r.status===429||r.status===503){await sleep(Math.max(10000*2**i,Number(r.headers.get('retry-after')||0)*1000));continue}
  if(!r.ok)throw Error('HTTP '+r.status);
  const j=await r.json();if(j.error)throw Error(j.error.code);
  return (j.query?.pages??[]).flatMap(p=>{const im=p.imageinfo?.[0],m=im?.extmetadata;
   const license=m?.LicenseUrl?.value,author=m?.Artist?.value;
   if(!license||!author||!im.descriptionurl)return [];
   return [{file:p.title.replace(/^File:/,''),source:im.descriptionurl,license,author,description:m?.ImageDescription?.value?.slice(0,600),status:'needs_identity_and_image_review'}];
  });
 }
 throw Error('Rate limited');
}
const results=[];
for(const [id,name,pos,ovr] of todo){
 try{results.push({id,name,pos,ovr,candidates:await search(name)})}catch(e){results.push({id,name,error:String(e)})}
 if(results.length%25===0){await fs.writeFile('commons-round3.json',JSON.stringify(results));console.log('Processed',results.length,'of',todo.length)}
 await sleep(1300);
}
await fs.writeFile('commons-round3.json',JSON.stringify(results));
console.log('Processed',results.length,'yielded leads for',results.filter(x=>x.candidates?.length).length);
