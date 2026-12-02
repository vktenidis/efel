import fs from 'node:fs/promises';
const rows=JSON.parse(await fs.readFile('standard.json','utf8')),media=JSON.parse(await fs.readFile('assets/media.json','utf8')),details=JSON.parse(await fs.readFile('details.json','utf8'));
const missingGP=new Set((await fs.readFile('supabase/missing_gp_70plus.csv','utf8')).split(/\r?\n/).slice(1).map(line=>'s'+line.split(',')[0]));
const shard=Number(process.argv[2]), shards=12;
const identity=p=>Number(p[0].slice(1))%16777216+'|'+p[1],faces=new Set(rows.filter(p=>p[4]).map(identity));
const todo=rows.filter(p=>p[3]>=70&&!p[4]&&!media.players[p[0]]&&!faces.has(identity(p))&&!missingGP.has(p[0])).filter((_,i)=>i%shards===shard);
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
async function api(base,p){const u=new URL(base);Object.entries(p).forEach(([k,v])=>u.searchParams.set(k,v));for(let attempt=0;attempt<5;attempt++){const r=await fetch(u,{headers:{'User-Agent':'EFELPortraitResearch/1.0 (https://github.com/vktenidis/efel)'}});if(r.status===429||r.status===503){await new Promise(ok=>setTimeout(ok,Math.max(15000,Number(r.headers.get('retry-after')||0)*1000)*2**attempt));continue}if(!r.ok)throw Error('HTTP '+r.status);return r.json()}throw Error('rate limit retries exhausted')}
let results=[];
for(const [id,name,pos,ovr] of todo){
 try{
 const found=await api('https://www.wikidata.org/w/api.php',{action:'wbsearchentities',search:name,language:'en',format:'json',limit:'5'});
 const exact=found.search.filter(x=>norm(x.label)===norm(name)&&/football|soccer/i.test(x.description||''));
 if(exact.length!==1){results.push({id,name,status:'ambiguous_or_missing',count:exact.length});continue}
 const entity=await api('https://www.wikidata.org/w/api.php',{action:'wbgetentities',ids:exact[0].id,props:'claims',format:'json'});
 const claims=entity.entities[exact[0].id].claims,filename=claims.P18?.[0]?.mainsnak?.datavalue?.value,birth=claims.P569?.[0]?.mainsnak?.datavalue?.value?.time;
 const d=Object.entries(details).filter(([k,v])=>k.startsWith(name+'|')&&v.a);const ages=[...new Set(d.map(([,v])=>Number(v.a)))];
 if(!filename||!birth){results.push({id,name,status:'needs_identity_or_image',wikidata:exact[0].id,ages});continue}
 const year=Number(birth.slice(1,5)),age=2026-year;
 if(ages.length===1&&Math.abs(age-ages[0])>1){results.push({id,name,status:'age_mismatch',wikidata:exact[0].id,age,gameAge:ages[0]});continue}
 const info=await api('https://commons.wikimedia.org/w/api.php',{action:'query',titles:'File:'+filename,prop:'imageinfo',iiprop:'url|extmetadata',format:'json'});
 const page=Object.values(info.query.pages)[0],im=page.imageinfo?.[0],meta=im?.extmetadata;
 results.push({id,name,status:meta?.LicenseUrl?.value&&meta?.Artist?.value?(ages.length===1?'candidate':'candidate_needs_identity_review'):'missing_license',wikidata:exact[0].id,birth,gameAge:ages[0],file:filename,source:im?.descriptionurl,license:meta?.LicenseUrl?.value,author:meta?.Artist?.value});
 }catch(e){results.push({id,name,status:'error',error:String(e)})}
 if(results.length%50===0){await fs.writeFile('portrait-candidates.json',JSON.stringify(results,null,2));console.log('Processed',results.length,'of',todo.length)}
 await new Promise(r=>setTimeout(r,1300));
}
await fs.writeFile('portrait-candidates.json',JSON.stringify(results,null,2));console.log(JSON.stringify({total:results.length,counts:Object.fromEntries(Object.entries(Object.groupBy(results,x=>x.status)).map(([k,v])=>[k,v.length]))},null,2));
