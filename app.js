
{
const GROUP={GK:'GK',CB:'DEF',LB:'DEF',RB:'DEF',DMF:'MID',CMF:'MID',AMF:'MID',LMF:'MID',RMF:'MID',LWF:'FWD',RWF:'FWD',SS:'FWD',CF:'FWD'};
const GNAME={GK:'��������碘���',DEF:'���������',MID:'�⩦�',FWD:'����������'};
const QUOTA={GK:4,DEF:10,MID:10,FWD:8},MINP=5000;let MAXR=30;
const CLUBS=[['Real Madrid','RMA','#d6a72a'],['Barcelona','BAR','#a50044'],['Manchester City','MCI','#6cabdd'],['Bayern M?nchen','BAY','#0066b2'],['Liverpool','LIV','#c8102e'],['Arsenal','ARS','#ef0107'],['Paris Saint-Germain','PSG','#004170'],['Inter','INT','#111111'],['Juventus','JUV','#333333'],['Chelsea','CHE','#034694']];
const ECON={budget:500000,winBonus:18000,drawBonus:6000,prizes:[120000,90000,70000,55000,45000,35000,30000,25000]};
function priceByRank(r,T){T=T||8;const tiers=[[2*T,130000,90000],[7*T,70000,40000],[17*T,35000,15000],[27*T,12000,6000]];let lo=0;
  for(const [hi,a,b] of tiers){if(r<hi){const f=(r-lo)/Math.max(1,hi-lo-1);return Math.round((a-(a-b)*f)/1000)*1000}lo=hi}return MINP}
const tierOf=p=>p>=90000?['���⨘�','#c99a12']:p>=40000?['������妪','#123c86']:p>=15000?['������','#1f9d55']:['�橫��','#8a96a8'];
const tierTag=pr=>{const [l,c]=tierOf(pr);return `<span class="tag" style="background:${c};color:#fff">${l}</span>`};
const COLORS=['#e1262d','#2f6fd6','#f2c230','#1d8a4e','#8e44ad','#f07c1e','#17a2b8','#222f3e','#c0392b','#16a085'];
const S={all:[],allMatches:[],leagues:[],lg:null,prices:{},archive:[],fin:null,cfg:null,teams:[],cat:[],cmap:{},matches:[],offers:[],news:[],bids:[],me:null,owner:false,names:{},md:1,mf:{q:'',g:'',av:'free',pos:'',tier:'',pmin:'',pmax:'',omin:'',omax:'',sort:'ovr',afford:false,view:'list',offset:0},offerFor:null,loaded:false};

let installPrompt=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});
addEventListener('appinstalled',()=>{installPrompt=null});
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function httpsURL(value){try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:null}catch{return null}}
const euroNumber=new Intl.NumberFormat('el-GR',{maximumFractionDigits:2});
// Keep historical balances stable when the admin changes the card pricing ratio.
const EUR_PER_UNIT=1000;
const euros=units=>Number(units)*EUR_PER_UNIT;
const exactMoney=units=>euroNumber.format(euros(units))+' ?';
const validEuros=value=>Number.isSafeInteger(value)&&value>=0&&value<=2147483647*EUR_PER_UNIT&&value%EUR_PER_UNIT===0;
function euroInput(id,units,minUnits=0){
  return `<input id="${esc(id)}" class="euro-input" type="number" inputmode="numeric" min="${euros(minUnits)}" max="${euros(2147483647)}" step="${EUR_PER_UNIT}" value="${euros(units)}" required aria-label="���� �� ����" title="���� �� ����, ��� 1.000 ?">`;
}
function readEuros(id){
  const input=document.getElementById(id),value=input.valueAsNumber;
  if(!validEuros(value)||value<Number(input.min)){
    input.setCustomValidity(value<Number(input.min)?'��ᮠ��� ���� '+euroNumber.format(Number(input.min))+' ?.':'��������暞�� ���� �� ����, �� �㣘�� �� 1.000 ?.');
    input.reportValidity();return null;
  }
  return value;
}
function euroLabel(amount){
  const value=euros(amount), magnitude=Math.abs(value);
  if(!Number.isFinite(value))return '?';
  if(magnitude>=1e9)return euroNumber.format(value/1e9)+' ���. ?';
  if(magnitude>=1e6)return euroNumber.format(value/1e6)+' ����. ?';
  return euroNumber.format(value)+' ?';
}
function leagueMoney(amount){
  return `<span class="league-money" title="${euroNumber.format(euros(amount))} ?"><strong>${euroLabel(amount)}</strong></span>`;
}

const grp=p=>GROUP[p]||'MID';
const team=id=>S.all.find(t=>t.id===id);
const myTeam=()=>S.me?S.all.find(t=>t.manager&&t.manager===S.me):null;
let rosterOwners=new Map();
const ownerOf=pid=>rosterOwners.get(pid)||null;
const searchName=name=>name.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const tname=id=>esc(team(id)?.name||'?');

// Curated media keyed by catalogue and club IDs.
let MEDIA={players:{},clubs:{}};
function mediaPath(entry){const path=entry?.path;return typeof path==='string'&&/^assets\/(players|clubs)\/[a-zA-Z0-9_-]+\.(webp|png|jpg|svg)$/.test(path)?path:null}
function mediaCredits(entry){if(!entry?.author||!entry?.source||!entry?.license)return '';let source,license;try{source=new URL(entry.source);license=new URL(entry.license)}catch{return ''}if(source.protocol!=='https:'||source.hostname!=='commons.wikimedia.org'||license.protocol!=='https:'||license.hostname!=='creativecommons.org')return '';return `<details class="media-credit"><summary>���� �૦����嘪</summary><small>�૦�����: ${esc(entry.author)} � <a href="${esc(source.href)}" target="_blank" rel="noopener noreferrer">����</a> � <a href="${esc(license.href)}" target="_blank" rel="noopener noreferrer">ꛜ�� ��㩞�</a> � ������ ���⟦��, ��������� �� WebP ��� ���������� �ᛨ��.</small></details>`}
function playerPortrait(p){const entry=MEDIA.players?.[p.id];return entry?.name===p.name?mediaPath(entry):null}
function clubPortrait(t){const entry=MEDIA.clubs?.[t.id];if(entry?.name!==t.name)return null;const url=entry.crestUrl;if(typeof url==='string'&&/^https:\/\/raw\.githubusercontent\.com\/luukhopman\/football-logos\/(?:master|[0-9a-f]{40})\/logos\/[A-Za-z0-9_%.-]+\/[A-Za-z0-9_%.-]+\.png$/.test(url))return url;return mediaPath(entry)}
function mediaImage(path,alt,cls,w,h,fallback){return `<span class="media-wrap" style="width:${w}px;height:${h}px"><span class="media-fallback">${fallback}</span><img class="${cls}" src="${esc(path)}" alt="${esc(alt)}" width="${w}" height="${h}" referrerpolicy="no-referrer" loading="lazy" decoding="async" data-ready="false" onload="this.previousElementSibling.hidden=true;this.dataset.ready='true'" onerror="this.remove()"></span>`}

function crest(t,s=40,skipMedia=false){if(!t)return '';const path=skipMedia?null:clubPortrait(t);if(path)return mediaImage(path,t.name,'club-media'+(['9','16','22'].includes(String(t.id))?' dark-crest':''),s,Math.round(s*1.15),crest(t,s,true));const c=/^#[0-9a-f]{6}$/i.test(t.color||'')?t.color:'#888',k=(t.order||0)%5,id='cp'+esc(t.id);
  const ini=esc(t.abbr||(t.name||'?').split(/\s+/).filter(Boolean).map(w=>w[0]).join('').slice(0,3).toUpperCase());
  const P=['<path d="M8 0h5v46H8zM18 0h5v46h-5zM28 0h5v46h-5z" fill="rgba(255,255,255,.85)"/>','<path d="M-4 30 30-4h12L2 40z" fill="rgba(255,255,255,.85)"/>','<rect x="20" width="20" height="46" fill="rgba(255,255,255,.85)"/>','<path d="M0 14 20 26 40 14v9L20 35 0 23z" fill="rgba(255,255,255,.85)"/>','<circle cx="20" cy="22" r="11" fill="none" stroke="rgba(255,255,255,.85)" stroke-width="3"/>'][k];
  return `<svg class="cr" width="${s}" height="${Math.round(s*1.15)}" viewBox="0 0 40 46" aria-hidden="true"><defs><clipPath id="${id}"><path d="M20 2 37 7v15c0 11-7 18-17 22C10 40 3 33 3 22V7z"/></clipPath></defs><g clip-path="url(#${id})"><rect width="40" height="46" fill="${c}"/>${P}</g><path d="M20 2 37 7v15c0 11-7 18-17 22C10 40 3 33 3 22V7z" fill="none" stroke="#fff" stroke-width="2"/><path d="M20 2 37 7v15c0 11-7 18-17 22C10 40 3 33 3 22V7z" fill="none" stroke="rgba(0,0,0,.35)" stroke-width=".8"/><text x="20" y="26.5" text-anchor="middle" font-family="Fira Sans Condensed,sans-serif" font-weight="800" font-size="${ini.length>2?10:12}" fill="#fff" stroke="rgba(0,0,0,.55)" stroke-width="2.2" paint-order="stroke">${ini}</text></svg>`}
const tdot=id=>crest(team(id),18);
const tlink=id=>team(id)?`<button class="lnk" data-act="tinfo" data-id="${esc(id)}">${tname(id)}</button>`:'?';
const pl=pid=>S.cmap[pid]||{id:pid,name:'ꚤ੫��',pos:'CMF',ovr:0,price:MINP};
const ago=ts=>{const d=(Date.now()-ts)/6e4;return d<1?'�騘':d<60?Math.floor(d)+'?':d<1440?Math.floor(d/60)+' �.':new Date(ts).toLocaleDateString('el-GR',{day:'numeric',month:'short'})};
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),3200)}
const cfg=()=>S.cfg||{};
let DET={},cataloguePromise=null,supportingMediaStarted=false;
function cardImg(p,w,cls){if(!p.img)return faceImg(p,w);const k=p.img-1,s=Math.floor(k/100),i=k%100;return `<span class="${cls}" style="display:inline-block;width:${w}px;height:${Math.round(w*170/120)}px;background:url(sp/${s}.webp) ${(i%10)*100/9}% ${Math.floor(i/10)*100/9}%/1000% 1000% no-repeat"></span>`}
const TIERS=[['star','���⨘�',90000,1e9,'#c99a12'],['top','������妪',40000,89999,'#2b6fd6'],['core','������',15000,39999,'#1f9d55'],['squad','�橫��',5001,14999,'#7d8aa0'],['base','������ ����',0,5000,'#4b5870']];
const tierKey=pr=>(TIERS.find(t=>pr>=t[2]&&pr<=t[3])||TIERS[4])[0];
function faceImg(p,sz,skipMedia=false){const path=skipMedia?null:playerPortrait(p);if(path)return mediaImage(path,p.name,'eface player-media',sz,sz,faceImg(p,sz,true));const face=p.img||p.variantFace;if(!face){const ini=esc(p.name.split(/\s+/).filter(Boolean).map(w=>w[0]).join('').slice(0,2).toUpperCase());return `<span class=\"eface noimg g-${grp(p.pos)}\" style=\"width:${sz}px;height:${sz}px\"><svg viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"24\" r=\"12\"/><path d=\"M8 62c2-14 12-22 24-22s22 8 24 22z\"/></svg><b style=\"font-size:${Math.round(sz*.26)}px\">${ini}</b></span>`}const k=face-1,s=Math.floor(k/100),i=k%100,c=i%10,r=Math.floor(i/10),f=sz/64;
  return `<span class="eface" style="width:${sz}px;height:${sz}px;background:url(sp/${s}.webp) ${-(c*120+47)*f}px ${-(r*170+15)*f}px/${1200*f}px ${1700*f}px no-repeat"></span>`}
function efelCard(pid,w){const p=pl(pid),o=ownerOf(pid),tk=tierKey(p.price),T=TIERS.find(t=>t[0]===tk),sc=(w||180)/180;
  const nm=p.name.split(' '),last=nm.length>1?nm.slice(-1)[0]:p.name,first=nm.length>1?nm.slice(0,-1).join(' '):'';
  return `<div class="ecard t-${tk}" style="--s:${sc}"><div class="ec-in">
   <div class="ec-top"><div class="ec-ovr">${p.ovr}<small>${esc(p.pos)}</small></div><div class="ec-logo">EF<b>E</b>L</div></div>
   <div class="ec-face ${p.img?'original':''}">${p.img?cardImg(p,Math.round(85*sc),'original-card'):faceImg(p,Math.round(104*sc))}</div>
   <div class="ec-name">${first?`<small>${esc(first)}</small>`:''}${esc(last)}</div>
   <div class="ec-tier">${T[1]}</div>
   <div class="ec-foot"><span>${o?crest(o,Math.round(18*sc)):'���矜���'}</span><b>${euroLabel(p.price)}</b></div>
  </div></div>`}
async function fetchJson(path){
  const response=await fetch(path);
  if(!response.ok)throw new Error('� �㯞 ��⫬�� ('+response.status+')');
  return response.json();
}
function loadCatalogue(){
  if(!cataloguePromise){
    cataloguePromise=Promise.all([fetchJson('standard.json'),fetchJson('assets/verified-ratings.json?v=efel-prod30').catch(()=>({}))]).then(([data,ratings])=>{
      S.cat=data.map(([id,name,pos,ovr,img])=>({id,name,search:searchName(name),pos,ovr,img,price:MINP}));
      // The low 24 bits identify the footballer. Require an exact name match as well.
      const identity=p=>Number(p.id.slice(1))%16777216+'|'+p.name;
      const groups=new Map();
      for(const player of S.cat){
        const ref=ratings[player.id];
        if(ref?.base===player.ovr&&Number.isInteger(ref.max)&&ref.max>=player.ovr&&(httpsURL(ref.source)||(player.img>0&&player.img===ref.artworkIndex))){
          player.maxRating=ref.max;player.ratingSource=ref.source;
        }
        const key=identity(player);
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(player);
      }
      for(const group of groups.values()){
        if(group.length<2||!group.every(p=>p.maxRating))continue;
        const [preferred,...others]=group.sort((a,b)=>b.maxRating-a.maxRating||a.id.localeCompare(b.id));
        for(const p of others)p.marketAlternative=preferred.id;
      }
      const artwork=new Map();
      for(const player of S.cat){
        if(player.img&&!artwork.has(identity(player)))artwork.set(identity(player),player.img);
      }
      for(const player of S.cat){
        if(!player.img)player.variantFace=artwork.get(identity(player));
      }
      S.cmap=Object.fromEntries(S.cat.map(p=>[p.id,p]));
    }).catch(error=>{cataloguePromise=null;throw error});
  }
  if(!supportingMediaStarted){
    supportingMediaStarted=true;
    fetchJson('assets/media.json?v=efel-prod30').then(data=>{MEDIA=data;if(S.loaded)render()}).catch(()=>{});
    fetchJson('details.json').then(data=>{DET=data||{}}).catch(()=>{});
  }
  return cataloguePromise;
}
let modalTrigger;
function openM(html){
  const overlay=$('#ov');
  if(overlay.hidden)modalTrigger=document.activeElement;
  $('#mb').innerHTML=html;
  overlay.hidden=false;
  $('#view').inert=true;
  $('.top').inert=true;
  overlay.querySelector('.mx').focus();
}
function closeM(){
  $('#ov').hidden=true;
  $('#view').inert=false;
  $('.top').inert=false;
  S.pend=null;
  if(modalTrigger?.isConnected)modalTrigger.focus({preventScroll:true});
  modalTrigger=null;
}
document.addEventListener('keydown',event=>{
  const tab=event.target.closest?.('.seg.club [role="tab"]');
  if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  const tabs=[...tab.parentElement.querySelectorAll('[role="tab"]')];
  const index=tabs.indexOf(tab);
  const next=event.key==='Home'?0:event.key==='End'?tabs.length-1:
    (index+tabs.length+(event.key==='ArrowLeft'?-1:1))%tabs.length;
  event.preventDefault();
  tabs[next].click();
});
document.addEventListener('keydown',event=>{
  if(event.key!=='Tab'||$('#ov').hidden)return;
  const controls=[...$('#ov').querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary')].filter(el=>el.getClientRects().length);
  const first=controls[0],last=controls.at(-1);
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}
  if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}
});
function ask(o){S.pend=o.run;const p=pl(o.pid);const amount=n=>n!=null&&Number.isFinite(Number(n))?exactMoney(n):'?';
  openM(`<div class="box transaction-confirm"><div class="bh">${o.title}</div>${pcardHTML(o.pid)}<p style="margin:0">${o.note||''}</p>
  <div class="flow"><div><span>${o.label||'Budget'} �騘</span><b>${amount(o.before)}</b></div><div class="ar"></div><div><span>����</span><b class="${o.before!=null&&o.after!=null&&o.after<o.before?'neg':''}">${amount(o.after)}</b></div></div>
  <div class="row" style="justify-content:flex-end"><button class="ghost" data-act="closeM">ꡬ��</button><button class="${o.warn?'warn':''}" data-act="go">${o.ok}</button></div></div>`)}
const SN={speed:'Speed',acceleration:'Acceleration',finishing:'Finishing',lowPass:'Low Pass',dribbling:'Dribbling',physicalContact:'Physical Contact',defensiveAwareness:'Defensive Awareness',stamina:'Stamina',gkAwareness:'GK Awareness',gkCatching:'GK Catching',gkParrying:'GK Parrying',gkReflexes:'GK Reflexes',gkReach:'GK Reach',jump:'Jump'};
const plink=pid=>`<button class="lnk" data-act="pinfo" data-id="${esc(pid)}">${esc(pl(pid).name)}${dupTag(pid)}</button>`;
function pcardHTML(pid){const p=pl(pid),d=DET[p.name+'|'+p.ovr],o=ownerOf(pid);
  return `<div class="pcard">${efelCard(pid,130)}<div class="o">${p.ovr}<small>${esc(p.pos)}</small></div><h3>${esc(p.name)}</h3><div class="s">${d?esc(d.ps)+' � ':''}${o?esc(o.name):'���矜���'}</div><div class="s">��� EFEL ${leagueMoney(p.price)}</div></div>`}
function playerHTML(pid){const p=pl(pid),d=DET[p.name+'|'+p.ovr],o=ownerOf(pid),mt=myTeam(),r=o&&(o.roster||[]).find(x=>x.pid===pid);
  const season=cfg().phase==='season'&&cfg().windowOpen;let act='';
  if(mt&&season&&!o)act=`<button data-act="buy" data-id="${esc(pid)}">����� � ${exactMoney(p.price)}</button>`;
  else if(mt&&cfg().phase==='season'&&o&&o.id!==mt.id)act=`<button data-act="offer" data-id="${esc(pid)}">��櫘�� ���� ${esc(o.name)}</button>`;
  else if(mt&&cfg().phase!=='season'&&cfg().biddingOpen&&!o)act=`<span class="small muted">�ᤜ ����� �������� ��� �� �婫� ��� �����.</span>`;
  const mine=!!(mt&&o&&o.id===mt.id&&r);
  const renewalCost=n=>Math.ceil(p.price*(cfg().renewPct||30)/100*n/1000)*1000;
  const contractPanel=mine?`<section class="player-contract" aria-label="�����娠�� �������妬"><div class="context-heading"><h3>����梘��</h3>${helpBubble('��㟜�� �������妬','<p>� �����ਫ਼ ���嚜� ���� �������� ���� ��� �������妬. ��ᢜ�� ��ᨡ��� ��� ��� �� ������ �橫�� ���� ��������驜��.</p><p>� ����⩣���� �夜��� 櫘� �夘� ������� � ����������� ��� ��⚮���� �� �� �橫�� �������� ��� ������磜��� �⩜��.</p>',null,true)}</div><p>${r.cu!=null?`�� �� �⢦� ��� ���� <b>${esc(r.cu)}</b>${contractEnds(r)?' � �㚜� �⫦�':''}`:'� �㥞 ��� �夘� ����⩠��.'}</p>
    ${contractEnds(r)?`<div class="player-contract-actions"><button data-act="renew" data-id="${esc(pid)}|1">�����ਫ਼ 1 ���� � ${exactMoney(renewalCost(1))}</button><button class="ghost" data-act="renew" data-id="${esc(pid)}|2">�����ਫ਼ 2 ���� � ${exactMoney(renewalCost(2))}</button></div>`:'<p class="small muted">� �����ਫ਼ ���嚜� ���� �������� ���� ��� �������妬.</p>'}
    ${cfg().windowOpen?`<button class="ghost" data-act="release" data-id="${esc(pid)}">����⩣���� ��填�</button>`:`<p class="small muted">� ����⩣���� �夘� ����⩠�� 櫘� ���奜� � ����������� (${windowText()}).</p>`}</section>`:'';
  return `<div class="box player-detail"><div class="bh">������� ��填�</div>${pcardHTML(pid)}${p.maxRating?`<p class="small">������ OVR ${p.ovr} � <b>MAX OVR ${p.maxRating}</b>${p.ratingSource?` � <a href="${esc(p.ratingSource)}" target="_blank" rel="noopener">PESDB ?</a>`:''}</p>`:''}${p.img?`<details class="original-art"><summary>���櫬�� �ᨫ� eFootball</summary>${cardImg(p,180,'original-card')}</details>`:''}${mediaCredits(MEDIA.players?.[p.id])}${valueBox(p)}${contractPanel}
  <div class="kv"><div>��ᛘ<b>${o?tlink(o.id)+(o.is_auto?' (���棘��)':''):'���矜���'}</b></div>${r&&r.activation!=='active'?`<div>���ᩫ���<b>${actLabel(r)}</b></div>`:''}${r?`<div>�橫�� ��桫����<b>${exactMoney(r.paid)}</b></div><div>����梘��<b>� ���� ${r.cu??'?'}${contractEnds(r)?' � �㚜�':''}</b></div>`:''}${d?`<div>ﯦ�<b>${esc(d.h)} cm</b></div><div>�曠<b>${esc(d.f)}</b></div><div>�����<b>${d.a}</b></div><div>Weak foot<b>${esc(d.wf)}</b></div><div>Form<b>${esc(d.fm)}</b></div>`:''}</div>
  ${d?d.st.map(([k,v])=>`<div class="sbar"><span>${SN[k]||k}</span><div class="bar"><i style="width:${Math.min(100,v)}%;background:${v>=85?'var(--ok)':v>=75?'var(--sky)':'#9aa7b8'}"></i></div><b>${v}</b></div>`).join('')+`<div class="sks">${d.sk.map(s=>`<span>${esc(s)}</span>`).join('')}</div>`:'<p class="muted small">��� ��ᨮ��� ��������� ������� ��� ���� ��� ��填�.</p>'}
  <div class="row" style="margin-top:12px">${starBtn(pid,true)}<button class="ghost" data-act="cmp" data-id="${esc(pid)}">${S.cmpA===pid?'���ਫ਼ �皡�����':S.cmpA?'�皡���� �� '+esc(pl(S.cmpA).name):'? �皡����'}</button>${o?`<button class="ghost" data-act="tinfo" data-id="${esc(o.id)}">${crest(o,18)} ${esc(o.name)}</button>`:''}</div><div class="row" style="margin-top:12px;justify-content:space-between"><a href="https://www.google.com/search?q=${encodeURIComponent('site:efootbase.com '+p.name)}" target="_blank" rel="noopener">����㫞�� ��� eFootBase ��� Google ?</a>${act}</div></div>`}
const FORM={'4-4-2':[['GK',50,90],['LB',14,70],['CB',37,75],['CB',63,75],['RB',86,70],['LMF',14,45],['CMF',38,50],['CMF',62,50],['RMF',86,45],['CF',38,18],['CF',62,18]],
 '4-3-3':[['GK',50,90],['LB',14,70],['CB',37,75],['CB',63,75],['RB',86,70],['CMF',26,48],['DMF',50,58],['CMF',74,48],['LWF',16,22],['CF',50,16],['RWF',84,22]],
 '4-2-3-1':[['GK',50,90],['LB',14,70],['CB',37,75],['CB',63,75],['RB',86,70],['DMF',36,58],['DMF',64,58],['LMF',16,36],['AMF',50,38],['RMF',84,36],['CF',50,15]],
 '3-5-2':[['GK',50,90],['CB',26,74],['CB',50,77],['CB',74,74],['LMF',10,46],['DMF',34,56],['AMF',50,38],['DMF',66,56],['RMF',90,46],['CF',38,17],['CF',62,17]],
 '3-4-3':[['GK',50,90],['CB',26,74],['CB',50,77],['CB',74,74],['LMF',12,48],['CMF',38,52],['CMF',62,52],['RMF',88,48],['LWF',18,22],['CF',50,16],['RWF',82,22]]};
function autoXI(t,f){const ros=(t?.roster||[]).map(r=>pl(r.pid)).sort((a,b)=>b.ovr-a.ovr),used=new Set(),slots=FORM[f]||FORM['4-4-2'],xi=Array(11).fill(null);
  for(const pass of [0,1,2])slots.forEach(([pos],i)=>{if(xi[i])return;const c=ros.find(p=>!used.has(p.id)&&(pass===0?p.pos===pos:pass===1?grp(p.pos)===grp(pos):grp(p.pos)!=='GK'||pos==='GK'));if(c){xi[i]=c.id;used.add(c.id)}});return xi}
function getLU(t){if(!t)return {f:'4-4-2',xi:Array(11).fill(null)};const ids=new Set((t.roster||[]).map(r=>r.pid));
  if(t.lineup&&FORM[t.lineup.f]){const xi=(t.lineup.xi||[]).slice(0,11).map(x=>ids.has(x)?x:null);while(xi.length<11)xi.push(null);return {f:t.lineup.f,xi}}return {f:'4-4-2',xi:autoXI(t,'4-4-2')}}
function xiAvg(t){const x=getLU(t).xi.filter(Boolean).map(id=>pl(id).ovr);return x.length?Math.round(x.reduce((a,b)=>a+b,0)/x.length):0}
function matchHTML(id){const m=S.allMatches.find(x=>x.id===id);if(!m)return '';const st=standings(m.league_id),pos=k=>st.findIndex(s=>s.id===k),H=st[pos(m.home)]||{},A2=st[pos(m.away)]||{};
  const fin=m.status==='final',h2h=S.allMatches.filter(x=>x.id!==m.id&&x.status==='final'&&((x.home===m.home&&x.away===m.away)||(x.home===m.away&&x.away===m.home)));
  const dots=f=>(f||[]).slice(-5).map(r=>`<span class="dot ${r}"></span>`).join('')||'<span class="muted">?</span>';
  const row=(lab,a,b,hiA)=>`<tr><td class="${hiA===1?'hi':''}"><b>${a}</b></td><td>${lab}</td><td class="${hiA===2?'hi':''}"><b>${b}</b></td></tr>`;
  const cmpN=(a,b,low)=>a===b?0:(low?a<b:a>b)?1:2;
  const ha=xiAvg(team(m.home)),aa=xiAvg(team(m.away));
  const mid=fin?`<div class="score" style="font-size:34px">${m.hs} - ${m.as}</div>`:`<div class="x">VS</div>`;
  const mt=myTeam(),mine=mt&&(m.home===mt.id||m.away===mt.id),opM=mine?team(m.home===mt.id?m.away:m.home)?.manager:null,opP=opM?S.prof?.[opM]||{}:null;
  return `<div class="box match-detail"><div class="bh">${esc(leagueName(m.league_id))} � ${m.md}�<small>${fin?(m.sim?'��������ਫ਼':'������ ����⢜���'):m.status==='reported'?'�����⤜� ��������ਫ਼':m.status==='disputed'?'��� ������':m.tagreed?'�: '+fmtDT(m.tagreed):'��� ⮜� �������'}</small></div>
  ${derbyTag(m)}${isLive(m)?'<div class="livebadge">?? ��坜��� �騘</div>':''}<div class="vs"><div class="t">${crest(team(m.home),58)}${tlink(m.home)}</div>${mid}<div class="t">${crest(team(m.away),58)}${tlink(m.away)}</div></div>
  <div class="match-managers" aria-label="��������� ��餘">${[m.home,m.away].map((id,i)=>{
    const club=team(id),uid=club?.manager;
    return `<div class="match-manager"><small>${i?'��������磜���':'������箦�'}</small>${uid?mgrLine(uid):`<span>${club?.is_auto?'���棘��� �碢����':'��� manager'}</span>`}</div>`;
  }).join('')}</div>
  ${fin?`<p style="text-align:center;margin:4px 0 8px;font-weight:700">${m.hs>m.as?tname(m.home)+' �塞��':m.hs<m.as?tname(m.away)+' �塞��':'�������'}</p>`:''}
  ${opM?`<div class="note small" style="margin:6px 0">���姘���: ${mgrLine(opM)}${opP.efootball_name?` � eFootball: <b>${esc(opP.efootball_name)}</b>`:''}${opP.contact?` � ${esc(opP.contact)}`:''}</div>`:''}
  <table class="cmp"><tbody>
  ${row('�⩞',(pos(m.home)+1)+'�',(pos(m.away)+1)+'�',cmpN(pos(m.home),pos(m.away),1))}
  ${row('������',H.pts??0,A2.pts??0,cmpN(H.pts||0,A2.pts||0))}
  <tr><td>${dots(H.form)}</td><td>�樣� (5 ���.)</td><td>${dots(A2.form)}</td></tr>
  ${row('���� ���',H.gf??0,A2.gf??0,cmpN(H.gf||0,A2.gf||0))}
  ${row('���� ����',H.ga??0,A2.ga??0,cmpN(H.ga||0,A2.ga||0,1))}
  ${row('�.�. OVR �����ᛘ�',ha||'?',aa||'?',cmpN(ha,aa))}
  ${row('Budget',exactMoney(team(m.home)?.budget),exactMoney(team(m.away)?.budget),0)}
  </tbody></table>
  <p class="small muted" style="margin:10px 0 0">${h2h.length?'������磜��� �������㩜��: '+h2h.map(x=>`<button class="lnk" data-act="mcard" data-id="${x.id}">${tname(x.home)} ${x.hs}-${x.as} ${tname(x.away)} (${x.md}�)</button>`).join(' � '):'��髞 ����⫨��� �� �� ���� ��� ����.'}</p>
  ${m.proof?`<p class="small" style="margin:8px 0 0">?? <a href="${esc(m.proof)}" target="_blank" rel="noopener">Screenshot ������� ����</a></p>`:''}${fin?`<div class="row" style="justify-content:center;margin-top:10px"><button class="ghost" data-act="shareRes" data-id="${m.id}">?? �������垩� ������⩣����</button></div>`:''}
  ${!fin&&(mine||(S.owner&&!team(m.home)?.is_auto))?`<div class="row" style="justify-content:flex-end;margin-top:10px"><button data-act="gomd" data-id="${m.id}">${m.status==='reported'?'��������ਫ਼ ����':'��ਫ਼ ����'}</button></div>`:''}</div>`}
function resultDate(m){
  const final=S.news.find(n=>n.type==='result'&&n.match===m.id&&n.hs===m.hs&&n.as===m.as);
  const candidates=[[m.sim?null:m.tagreed,'����ञ�⤞ ⤘���'],[final?.ts,'����������垩�'],[m.up,'�����ਫ਼ ����']];
  for(const [value,label] of candidates){
    const date=value&&new Date(value);
    if(date&&Number.isFinite(date.getTime()))return {date,label};
  }
  return {date:null,label:'��� �����������⤞ ���������'};
}
function resultTime(info){
  if(!info.date)return '<small>��� ���������</small>';
  const day=info.date.toLocaleDateString('el-GR',{day:'numeric',month:'short',year:'numeric'});
  const clock=info.label==='����ञ�⤞ ⤘���'?' � '+info.date.toLocaleTimeString('el-GR',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}):'';
  return `<time datetime="${info.date.toISOString()}" title="${info.label}">${day}${clock}<small>${info.label}</small></time>`;
}
function clubResult(m,id,info){
  const diff=(m.hs-m.as)*(m.home===id?1:-1),scoreClass=diff>0?'W':diff<0?'L':'D';
  const side=tid=>`<span class="result-side">${crest(team(tid),26)}<span>${tname(tid)}</span></span>`;
  return `<button type="button" class="club-result" data-act="mcard" data-id="${esc(m.id)}">
    ${resultTime(info)}<span class="result-teams">${side(m.home)}<b class="score-chip ${scoreClass}">${m.hs}?${m.as}</b>${side(m.away)}</span></button>`;
}
function teamHTML(id){const t=team(id);if(!t)return '';const st=standings(t.league_id),i=st.findIndex(s=>s.id===id),s=st[i]||{};
  const ms=S.allMatches.filter(m=>m.status==='final'&&(m.home===id||m.away===id)).map(m=>({m,info:resultDate(m)})).sort((a,b)=>(b.info.date?.getTime()||0)-(a.info.date?.getTime()||0)||b.m.md-a.m.md);
  const nxt=S.allMatches.filter(m=>m.status!=='final'&&(m.home===id||m.away===id)).sort((a,b)=>a.md-b.md)[0];
  const val=(t.roster||[]).reduce((a,r)=>a+pl(r.pid).price,0);
  const tr=S.news.filter(n=>(n.type==='round'&&n.items.some(x=>x[0]===id))||((n.type==='buy'||n.type==='release')&&n.tid===id)||(n.type==='transfer'&&(n.from===id||n.to===id))).slice(0,8);
  const trl=tr.map(n=>{if(n.type==='round')return n.items.filter(x=>x[0]===id).map(x=>`<div><span>�稦� ${n.round}: ${plink(x[1])}</span><span class="muted">${exactMoney(x[2])}</span></div>`).join('');
    if(n.type==='buy')return `<div><span>�����: ${plink(n.pid)}</span><span class="muted">${exactMoney(n.price)}</span></div>`;if(n.type==='release')return `<div><span>����⩣����: ${plink(n.pid)}</span><span class="muted">+${exactMoney(n.refund)}</span></div>`;
    return n.to===id?`<div><span>��� ${tname(n.from)}: ${plink(n.pid)}</span><span class="muted">${exactMoney(n.gp)}</span></div>`:`<div><span>�� ${tname(n.to)}: ${plink(n.pid)}</span><span class="muted">+${exactMoney(n.gp)}</span></div>`}).join('');
  const top=(t.roster||[]).map(r=>pl(r.pid)).sort((a,b)=>b.price-a.price||(b.maxRating??b.ovr)-(a.maxRating??a.ovr)||a.name.localeCompare(b.name)).slice(0,5);
  return `<div class="box tbox" style="--tc:${esc(t.color||'#456')}"><div class="bh">����⢘ ��ᛘ�<small>${t.is_auto?'���棘��� �碢����':t.manager?'Manager: '+esc(S.names[t.manager]||'?'):'�ᮤ�� manager'}</small></div>
  <div class="row" style="gap:14px;margin-bottom:10px">${crest(t,64)}<div><h3 style="font-size:26px">${esc(t.name)}</h3>${t.manager?`<div class="small" style="margin:2px 0">${mgrLine(t.manager)}${S.prof?.[t.manager]?.contact?` � ${esc(S.prof[t.manager].contact)}`:''}</div>`:''}<div class="muted small">${esc(leagueName(t.league_id))}${i>=0?' � '+(i+1)+'� �⩞ � '+(s.pts||0)+' ������':''}</div><div style="margin-top:4px">${(s.form||[]).slice(-5).map(f=>`<span class="dot ${f}"></span>`).join('')}</div></div></div>
  <div class="kv"><div>����<b>${s.w||0}� ${s.d||0}� ${s.l||0}�</b></div><div>����<b>${s.gf||0} - ${s.ga||0}</b></div><div>Budget<b>${exactMoney(t.budget)}</b></div><div>��� �橫��<b>${exactMoney(val)}</b></div><div>맘��� ����<b>${exactMoney(t.earned||0)}</b></div><div>�.�. OVR �����ᛘ�<b>${xiAvg(t)||'?'}</b></div></div>
  ${!t.is_auto?friendlyProgress(t):''}
  ${myTeam()&&t.manager&&t.manager!==S.me?`<button class="ghost" data-act="thread" data-id="${esc(t.manager)}">�㤬�� ���� manager</button>`:''}
  ${top.length?`<h4 class="club-heading">��� ������� ��填��</h4><div class="top-values">${top.map(p=>`<button class="value-player" data-act="pinfo" data-id="${esc(p.id)}"><span class="pos ${grp(p.pos)}">${esc(p.pos)}</span><strong>${esc(p.name)}</strong><span title="${exactMoney(p.price)}">${euroLabel(p.price)}</span></button>`).join('')}</div>`:''}
  <h4 class="club-heading">������⩣���</h4>${ms.length?`<div class="club-results">${ms.map(({m,info})=>clubResult(m,id,info)).join('')}</div>`:'<p class="small muted">���⤘� ��餘� ��棘.</p>'}
  ${nxt?`<p class="small muted">��棜��� ��餘� � ${nxt.tagreed?fmtDT(nxt.tagreed):'������� 騘�'} � ${tlink(nxt.home===id?nxt.away:nxt.home)} <button class="ghost" data-act="mcard" data-id="${nxt.id}">����⢘ ��餘</button></p>`:''}
  ${trl?`<div class="small muted" style="margin:12px 0 4px">���������</div><div class="ros">${trl}</div>`:''}${clubHistory(id)}${t.manager?careerHTML(t.manager):''}</div>`}
const DAYMS=864e5;
const isoD=d=>d.toISOString().slice(0,10);
const seasonStart=()=>new Date((cfg().seasonStart||'2026-12-01')+'T12:00:00Z');
const mdDate=md=>new Date(seasonStart().getTime()+(md-1)*(cfg().mdEvery||3)*DAYMS);
const simToday=()=>new Date();
const fmtD=d=>d.toLocaleDateString('el-GR',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
function vCalendar(){const mt=myTeam(),mds=[...new Set(S.matches.map(m=>m.md))].sort((a,b)=>a-b),byDate={};
  for(const md of mds)byDate[isoD(mdDate(md))]=md;
  const today=localDay(simToday());
  if(!S.calM){const d=simToday();S.calM=new Date(Date.UTC(d.getFullYear(),d.getMonth(),1,12))}
  const m0=S.calM,first=new Date(m0),lead=(first.getUTCDay()+6)%7,start=new Date(first.getTime()-lead*DAYMS);
  let cells='';for(let i=0;i<42;i++){const d=new Date(start.getTime()+i*DAYMS),k=isoD(d),md=byDate[k],out=d.getUTCMonth()!==m0.getUTCMonth();
    if(i>=35&&out&&i%7===0)break;
    const wn=inWindow(k);let inner=`<b class="d">${d.getUTCDate()}</b>${wn?'<span class="wtag" aria-hidden="true">?</span>':''}`;
    if(md){const ms=S.matches.filter(m=>m.md===md),done=ms.filter(m=>m.status==='final').length,my=mt&&ms.find(m=>m.home===mt.id||m.away===mt.id);
      inner+=`<span class="mdl2">${md}�<span class="lw"> ��ठ�����</span></span>`;
      if(my){const hm=my.home===mt.id,op=hm?my.away:my.home;let r='';if(my.status==='final'){const f=hm?my.hs:my.as,a=hm?my.as:my.hs;r=`<span class="res ${f>a?'W':f<a?'L':'D'}">${f}-${a}</span>`}
        inner+=`<span class="op">${crest(team(op),18)}<span>${hm?'vs':'@'} ${esc(team(op)?.abbr||'')}</span>${r}</span>`}
      inner+=`<span class="pl">${done}/${ms.length} ��餜�</span>`}
    const booked=calendarBookings(k,mt);
    if(booked.length)inner+=`<small class="cal-booked">? ${booked.length}</small>`;
    cells+=`<button class="cday ${md?'md':''} ${wn?'win':''} ${out?'out':''} ${k===today?'today':''}" aria-label="${fmtD(d)}${wn?', ����������� ���妛��':''}" data-act="calendarDay" data-id="${k}">${inner}</button>`}
  queueMicrotask(markCalendarAvailability);
  const mn=m0.toLocaleDateString('el-GR',{month:'long',year:'numeric',timeZone:'UTC'});
  const nextMd=mds.filter(md=>S.matches.some(m=>m.md===md&&m.status!=='final')).slice(0,5);
  const wl=(S.windows||[]).filter(x=>x.to>=today).map(x=>`<div class="wrow"><span><b>����������� � ${esc(x.label)}</b></span><span>${fmtD(new Date(x.from+'T12:00:00Z'))} ? ${fmtD(new Date(x.to+'T12:00:00Z'))}</span></div>`).join('');
  const ev=wl+nextMd.map(md=>{const my=mt&&S.matches.find(m=>m.md===md&&(m.home===mt.id||m.away===mt.id));return `<div><span><b>${md}�</b> � ${fmtD(mdDate(md))}</span><span>${my?`${my.home===mt.id?'vs':'@'} ${tname(my.home===mt.id?my.away:my.home)}`:'<span class="muted">?</span>'}</span></div>`}).join('');
  const sim=leagueBar()+(S.owner?`<section class="card"><h2>��椦� ��� �嚡��</h2><div class="simbar"><span class="day">${fmtD(new Date())}</span><button class="ghost" data-act="tick">뢜���� �騘</button></div><p class="small muted" style="margin:8px 0 0">� server ��⮜� �椦� ��� �ៜ 15 ����� �� ��� ���������� ���������: ��坜� ���� ��餜� �� ���棘�� ����� 櫘� ��ᩜ� � �⨘ ����, �ᤜ� ���㩜�� �����, �㚜� ����ᩜ�� ��� �������圪.</p></section>
  <section class="card"><h2>��������ਫ਼ (������)</h2><div class="simbar"><label class="small"><input type="checkbox" id="simHuman" ${S.simHuman!==false?'checked':''}> ��� � ����駠�� �嚡�</label>
   <button data-act="sim" data-id="1">��棜�� ��ठ����� ?</button><button class="ghost" data-act="sim" data-id="3">+3</button><button class="ghost" data-act="sim" data-id="half" data-confirm="1">�� �� �⩞</button><button class="ghost" data-act="sim" data-id="30" data-confirm="1">�� �� �⢦�</button></div>
   <p class="small muted" style="margin:8px 0 0">��坜� ���� ��� ��棜��� ��ठ�����, ��� �� �����⤜� ��������圪, ��� �� ���棘��� �碢���� �ᤦ�� ���㩜�� ����� �� �ៜ �㣘. �� ������⩣��� �����餦���� ?��������ਫ਼?. ���� ��� �������� ⤘���, �� ��㤜�� 梘 ��� �� �����娠�� �� ?��������� �����������?.</p></section>`:'');
  return `${sim}<div class="calwrap">
  <section class="card"><h2><span>������暠� ����</span><span class="row" style="gap:6px"><button class="ghost" style="min-height:34px;padding:0 10px" aria-label="������磜��� �㤘�" data-act="calNav" data-id="-1">?</button><span style="font:700 15px Fira Sans;color:#cfe3ff;text-transform:capitalize;min-width:130px;text-align:center">${mn}</span><button class="ghost" style="min-height:34px;padding:0 10px" aria-label="��棜��� �㤘�" data-act="calNav" data-id="1">?</button></span></h2>
   <div class="calg">${['��','��','��','��','��','��','��'].map(x=>`<div class="wd">${x}</div>`).join('')}${cells}</div><p class="small muted" style="margin:10px 0 0"><span aria-hidden="true" style="color:#f5c542;font-size:1.15em">?</span> ����������� ���妛��</p></section>
  <section class="card"><h2>��棜��</h2><button class="ghost" data-act="inbox">���磘�� managers</button>${ev?`<div class="evl">${ev}</div>`:'<p class="muted">� ���� �������韞��.</p>'}
   <p class="small muted" style="margin-top:10px">��ठ����� �ៜ ${cfg().mdEvery||3} �⨜� ��� ${fmtD(seasonStart())}. �� ��餜� ��� ����駠��� �嚡�� ��坦���� �� 槦�� ����� �⢜��.</p></section></div>`}
/* ---------- Supabase ---------- */
const SBC=window.EFEL_CONFIG||{};
const sb=(window.supabase&&SBC.url)?window.supabase.createClient(SBC.url,SBC.key):null;
const sid=n=>n==null?null:String(n);
const spid=n=>n==null?null:'s'+n;
const npid=p=>p==null?null:+String(p).slice(1);
async function rpc(fn,args){const {data,error}=await sb.rpc(fn,args||{});if(error)throw error;return data}
async function w(fn,ok){try{await fn();if(ok)toast(ok);await loadAll();return true}catch(e){toast((e?.message||'�᫠ �㚜 ������, ���壘�� ����.').replace(/([\d.]+) GP\b/g,(_,n)=>exactMoney(Number(n.replaceAll('.','')))).replaceAll('�� GP','�� ����⩠�� ��㣘��').replaceAll('�ᢜ GP','�ᢜ ����'))}}
function mapNews(n){const p=n.payload||{},ts=Date.parse(n.ts),b={type:n.type,ts,league:sid(n.league_id),scope:n.scope||'league'};
  if(n.type==='round')return {...b,round:p.round,items:(p.items||[]).map(i=>[sid(i[0]),spid(i[1]),i[2],i[3]]),rej:(p.rejected||[]).map(i=>[spid(i[0]),i[1],i[2]])};
  if(n.type==='result')return {...b,match:sid(p.match),home:sid(p.home),away:sid(p.away),hs:p.hg,as:p.ag,md:p.md,pay:p.pay};
  if(n.type==='transfer')return {...b,pid:spid(p.player),from:sid(p.from),to:sid(p.to),gp:p.gp,swap:spid(p.swap)};
  if(n.type==='agreed')return {...b,pid:spid(p.player),from:sid(p.from),to:sid(p.to),gp:p.gp,swap:spid(p.swap)};
  if(n.type==='buy')return {...b,tid:sid(p.club),pid:spid(p.player),price:p.price};
  if(n.type==='release')return {...b,tid:sid(p.club),pid:spid(p.player),refund:p.refund};
  if(n.type==='manager')return {...b,type:'note',text:p.event==='joined'?`� ${team(sid(p.club))?.name||'��ᛘ'} ��⡫��� �� manager.`:`� ${team(sid(p.club))?.name||'��ᛘ'} �ᮤ�� manager.`};
  if(n.type==='window')return {...b,type:'note',text:p.open===false?'롢���� � ����������� ���妛��.':'ꤦ��� � ����������� ���妛��!'};
  if(n.type==='renew')return {...b,type:'renew',tid:sid(p.club),pid:spid(p.player),cost:p.cost,until:p.until};
  if(n.type==='contract_end')return {...b,type:'contract_end',tid:sid(p.club),pid:spid(p.player)};
  if(n.type==='round_open')return {...b,type:'note',text:`ꤦ��� � ${p.round}�� �稦� ����� ��������${p.closes_at?' � ���夜� '+fmtDT(p.closes_at):''}.`};
  if(n.type==='season_end')return {...b,type:'note',text:`�⢦� ���� ${p.season}: ��૘��㫨�� � ${team(sid(p.champion))?.name||'?'} (${leagueName(sid(p.league))}).`};
  return {...b,type:'note',text:p.text||''}}
const fmtDT=t=>new Date(t).toLocaleString('el-GR',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const leagueName=id=>S.leagues.find(l=>l.id===id)?.name||'';
function applyLeague(){const lg=S.lg||S.leagues.find(l=>l.kind==='human')?.id;S.lg=lg;
  S.teams=S.all.filter(t=>t.league_id===lg);S.matches=S.allMatches.filter(m=>m.league_id===lg)}
let loading=null, priceCache=null;
async function loadPrices(user,configRows){
  const pricingConfig=configRows.filter(row=>['efel_ratio','efb_gp','min_price'].includes(row.key));
  const key=JSON.stringify(pricingConfig);
  if(priceCache?.user===user&&priceCache.key===key&&Date.now()-priceCache.time<120000)
    return {data:priceCache.data,error:null};
  const batch=1000;
  const query=(start,count)=>sb.from('players').select('id,price,gp',count?{count:'exact'}:undefined)
    .order('id').range(start,start+batch-1);
  const first=await query(0,true);
  if(first.error)return first;
  const pages=await Promise.all(Array.from({length:Math.max(0,Math.ceil(first.count/batch)-1)},
    (_,i)=>query((i+1)*batch,false)));
  const failed=pages.find(page=>page.error);
  if(failed)return failed;
  const data=[...first.data,...pages.flatMap(page=>page.data)];
  if(S.me===user)priceCache={user,key,time:Date.now(),data};
  return {data,error:null};
}
async function loadAll(){if(!sb||!S.me)return;if(loading)return loading.catch(()=>{});const user=S.me;loading=(async()=>{
  const q=t=>sb.from(t).select('*');
  const config=q('config');
  const configReady=Promise.resolve(config);
  const catalogue=loadCatalogue();
  const [cf,lg,cl,cm,pf,ro,ma,of,ne,br,bi,pr,ar]=await Promise.all([configReady,q('leagues').order('sort'),q('clubs').order('id'),
    sb.from('club_managers').select('*'),sb.from('profiles').select('id,display_name,is_admin,avatar_url,efootball_name,platform,contact'),q('roster'),
    configReady.then(({data,error})=>error?{error}:q('matches').eq('season_no',Number(data.find(r=>r.key==='season_no')?.value)||1).order('md')),sb.from('offers').select('*').order('created_at',{ascending:false}).limit(300),
    Promise.all([sb.from('news').select('*').neq('scope','world').order('ts',{ascending:false}).limit(80),sb.from('news').select('*').eq('scope','world').order('ts',{ascending:false}).limit(60)]).then(([a,b])=>a.error?a:{data:[...(a.data||[]),...(b.data||[])].sort((x,y)=>Date.parse(y.ts)-Date.parse(x.ts))}),sb.from('bid_rounds').select('*').order('id',{ascending:false}).limit(5),
    q('bids'),configReady.then(({data,error})=>error?{error}:loadPrices(user,data)),sb.from('season_archive').select('*'),catalogue]);
  if(S.me!==user)return;
  const err=[cf,lg,cl,ma,ro,pr].find(x=>x.error);if(err){S.loadFailed=true;render();toast('��ᢣ� �樫ਫ਼�: '+err.error.message);return}
  S.loadFailed=false;
  const C={};for(const r of cf.data)C[r.key]=r.value;
  const seasonNo=+C.season_no||1;
  const rd=(br.data||[])[0];const openR=rd&&rd.status==='open'?rd:null;
  S.cfg={name:'eFootball Evolution League',budget:+C.budget,winBonus:+C.win_bonus,drawBonus:+C.draw_bonus,prizes:C.prizes,
    bidsPerRound:+C.bids_per_round,phase:C.phase,windowOpen:!!C.window_open,biddingOpen:!!openR,round:openR?openR.no:(rd?rd.no+1:1),
    roundClosesAt:openR?.closes_at,deadline:openR?.closes_at?fmtDT(openR.closes_at):'',seasonStart:C.season_start,mdEvery:+C.md_every_days,
    seasonNo,activationHours:+C.activation_hours,coverMax:+C.cover_max_ovr,catalog:'standard',windowAuto:!!C.window_auto,contractSeasons:+C.contract_seasons||2,renewPct:+C.renew_pct||30,counterRounds:+C.counter_rounds||4,windowMid:+C.window_mid_after_md||9,windowDays:+C.window_days||7,efb:C.efb_gp||{},ratio:+C.efel_ratio||3,homeGate:+C.home_gate||0,frFee:Number(C.friendly_fee??1500),frWin:Number(C.friendly_win??500),frWeek:Number(C.friendly_week_max??8),frPair:Number(C.friendly_pair_week_max??3),reserveTo:+C.reserve_to||+C.squad_target||25,minZone:C.min_zone||null,reportDays:+C.report_days||4,forfeitDays:+C.forfeit_days||3,npcPay:+C.npc_pay_pct||120,npcCool:+C.npc_cooldown_days||21,npcWeek:+C.npc_offers_week||2,forfeitMode:C.forfeit_mode||'sim'};
  MAXR=+C.max_roster||30;SQT=+C.squad_target||25;if(C.quota)Object.assign(QUOTA,C.quota);
  try{S.windows=await rpc('efel_window_dates')}catch(e){S.windows=[]}
  if(S.me!==user)return;
  S.prof={};for(const p of pf.data||[]){S.names[p.id]=p.display_name;S.prof[p.id]=p}
  S.owner=!!(pf.data||[]).find(p=>p.id===S.me)?.is_admin;
  S.leagues=(lg.data||[]).map(l=>({id:sid(l.id),name:l.name,kind:l.kind}));
  const mg={};S.mgrHist=cm.data||[];for(const m of S.mgrHist)if(!m.ended_at)mg[m.club_id]=m.user_id;
  S.audit=[];if(S.owner){try{S.audit=(await sb.from('audit').select('*').order('ts',{ascending:false}).limit(40)).data||[]}catch(e){}}
  if(S.me!==user)return;
  const ros={};for(const r of ro.data||[])(ros[r.club_id]=ros[r.club_id]||[]).push({pid:spid(r.player_id),paid:r.paid,activation:r.activation,deadline:r.activation_deadline,via:r.via,at:Date.parse(r.acquired_at),cu:r.contract_until});
  S.all=(cl.data||[]).map(c=>({id:sid(c.id),name:c.name,abbr:c.abbr,color:c.color,budget:+c.budget,earned:+c.earned,is_auto:c.is_auto,status:c.status,
    league_id:sid(c.league_id),order:c.id,manager:mg[c.id]||null,roster:ros[c.id]||[],
    lineup:c.lineup?{f:c.lineup.f,xi:(c.lineup.xi||[]).map(x=>x?spid(x):null),bench:(c.lineup.bench||[]).map(x=>spid(x))}:null}));
  rosterOwners=new Map(S.all.flatMap(t=>t.roster.map(r=>[r.pid,t])));
  S.allMatches=(ma.data||[]).filter(m=>m.season_no===seasonNo).map(m=>({id:sid(m.id),league_id:sid(m.league_id),md:m.md,home:sid(m.home),away:sid(m.away),
    hs:m.hg,as:m.ag,status:m.status,by:sid(m.reported_by),tprop:m.time_proposed,tpropBy:sid(m.time_proposed_by),tagreed:m.time_agreed,sim:m.simulated,up:m.updated_at,proof:httpsURL(m.proof_url),slots:m.time_slots||(m.time_proposed?[m.time_proposed]:[]),decided:m.decided}));
  S.offers=(of.data||[]).map(o=>({id:sid(o.id),from:sid(o.from_club),to:sid(o.to_club),pid:spid(o.player_id),gp:o.gp,swap:spid(o.swap_player),
    status:o.status==='accepted'?'done':o.status,note:o.note,expires:o.expires_at,ts:Date.parse(o.decided_at||o.created_at),turn:sid(o.turn??o.to_club),round:o.round||1,hist:o.history||[]}));
  {const lc=(br.data||[]).find(r=>r.status==='closed');S.lastRes=lc?(bi.data||[]).filter(b=>b.round_id===lc.id&&b.result&&sid(b.club_id)===S.all.find(t=>t.manager===S.me)?.id).map(b=>({pid:spid(b.player_id),amt:b.amount,result:b.result,reason:b.reason,round:lc.id,no:lc.no})).sort((a,b)=>({won:0,rejected:1,lost:2,invalid:3}[a.result]-{won:0,rejected:1,lost:2,invalid:3}[b.result])):[];if(lc&&lc.closed_at&&Date.now()-Date.parse(lc.closed_at)>10*864e5)S.lastRes=[]}
  S.bids=(bi.data||[]).filter(b=>openR&&b.round_id===openR.id).map(b=>({id:sid(b.id),round:openR.no,tid:sid(b.club_id),pid:spid(b.player_id),amt:b.amount}));
  S.prices={};S.gamePrices={};for(const p of pr.data||[]){S.prices['s'+p.id]=p.price;S.gamePrices['s'+p.id]=p.gp??null;}
  S.archive=ar.data||[];
  {const mt0=S.all.find(t=>t.manager===S.me),ids=new Set(S.offers.filter(o=>o.status==='open'&&mt0&&o.turn===mt0.id).map(o=>o.id));if(S._turn&&[...ids].some(x=>!S._turn.has(x)))setTimeout(()=>toast('�� ��櫘�� � ������櫘�� �� �����⤜� ���� ���������'),300);S._turn=ids}
  applyLeague();
  S.news=(ne.data||[]).map(mapNews);
  const mt=myTeam();S.fin=null;
  if(mt){try{S.fin=await rpc('efel_finance',{c:+mt.id})}catch(e){}}
  if(S.me!==user)return;
  try{await loadExtras(user)}catch(e){}
  if(S.me!==user)return;
  pickCat();S.loaded=true;render();setTimeout(()=>{if(S.me!==user)return;if(!LS.get('onb_'+S.me,0)&&!myTeam()){LS.set('onb_'+S.me,1);onboarding(0)}else momentsCheck()},700)})();try{await loading}catch(error){if(S.me===user){S.loadFailed=true;render();toast(error.message||'� �嚡� ��� �樫ੜ.')}}finally{loading=null;if(S.me&&S.me!==user)loadAll()}}
function pickCat(){for(const player of S.cat){player.price=S.prices[player.id]||MINP;player.gp=S.gamePrices?.[player.id]??null;}}

/* ---------- ��������� �⦬ backend ---------- */
const isAutoLg=()=>S.leagues.find(l=>l.id===S.lg)?.kind==='auto';
function leagueBar(){if(S.leagues.length<2)return '';return `<div class="lgbar" role="group" aria-label="������� �嚡��">${S.leagues.map(l=>`<button class="${l.id===S.lg?'':'ghost'}" aria-pressed="${l.id===S.lg}" data-act="league" data-id="${l.id}">${esc(l.name)}${l.kind==='auto'?' <small>���棘��</small>':''}</button>`).join('')}</div>`}
function actLabel(r){if(!r)return '';if(r.activation==='pending')return '������� ��������垩��'+(r.deadline?' � '+fmtDT(r.deadline):'');if(r.activation==='unable')return '�ᨫ� �� ����⩠�� � ��� ������ �� ��奜�';if(r.activation==='locked')return '������⤞ � �� ��棜�� ���៬��';return '������'}
function actChip(r){if(!r||r.activation==='active'||!r.activation)return '';const c={pending:'#c99a12',unable:'#c0392b',locked:'#6b7a90'}[r.activation];return `<span class="tag" style="background:${c};color:#fff" title="${esc(actLabel(r))}">${{pending:'�������',unable:'�� ����⩠���',locked:'������⤦�'}[r.activation]}</span>`}
function timeUI(m,mt){if(m.status!=='open')return '';if(m.tagreed)return `<span class="small"><b>�:</b> ${fmtDT(m.tagreed)}</span>`;
  const mine=m.tpropBy===mt.id;let h='';
  if(m.tprop&&!mine)h+=`<span class="small">� ���姘��� ������:</span>${m.slots.map(x=>`<button data-act="pickSlot" data-id="${m.id}|${esc(x)}">${fmtDT(x)} ?</button>`).join('')}<button class="ghost" data-act="slotEdit" data-id="${m.id}">��櫜��� ᢢ� 騘</button>`;
  else if(m.tprop)h+=`<span class="small muted">��櫜���� ${m.slots.map(x=>fmtDT(x)).join(' / ')} � �����⤜�� ��ᤫ���</span><button class="ghost" data-act="slotEdit" data-id="${m.id}">������</button>`;
  else h+=`<button class="ghost" data-act="slotEdit" data-id="${m.id}">��櫜��� 騘</button>`;
  return h}
function myPending(){const mt=myTeam();const ms=S.allMatches.filter(m=>m.status!=='final'&&(m.home===mt.id||m.away===mt.id));
  return ms.length?`<div class="ros">${ms.map(m=>{const hm=m.home===mt.id,op=hm?m.away:m.home;return `<div><span>${m.md}� � ${hm?'vs':'@'} ${tlink(op)}${m.status==='reported'?' � <b>'+m.hs+'-'+m.as+'</b>':''}${m.tagreed?' � '+fmtDT(m.tagreed):''}</span><button class="ghost" style="min-height:32px;padding:0 10px" data-act="gomd" data-id="${m.id}">ꤦ����</button></div>`}).join('')}</div>`:'<p class="small muted">���⤘� ������� ��餘�.</p>'}
function avatar(uid,sz){sz=sz||28;const p=S.prof?.[uid],n=p?.display_name||S.names[uid]||'?';const ini=esc(n.split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase());
  const placeholder=`<span class="av avi" style="width:${sz}px;height:${sz}px;font-size:${Math.round(sz*.4)}px">${ini}</span>`;
  const url=httpsURL(p?.avatar_url);
  return url?mediaImage(url,'','av',sz,sz,placeholder):placeholder;
}
const PLAT={console:'����梘',mobile:'������'};
function mgrLine(uid){if(!uid)return '';const p=S.prof?.[uid]||{};return `<button class="lnk mgrl" data-act="mgr" data-id="${esc(uid)}">${avatar(uid,22)} ${esc(S.names[uid]||'Manager')}</button>${p.platform?` <span class="tag">${PLAT[p.platform]}</span>`:''}`}
function inWindow(k){for(const w of S.windows||[])if(k>=w.from&&k<=w.to)return w;return null}
function windowText(){const t=isoD(new Date()),ws=(S.windows||[]).filter(w=>w.to>=t);if(cfg().windowOpen){const w=inWindow(t);return w?`������� � ${fmtD(new Date(w.to+'T12:00:00Z'))}`:'�������'}
  return ws.length?`���嚜� ${fmtD(new Date(ws[0].from+'T12:00:00Z'))}`:'�������'}
const contractEnds=r=>r&&r.cu!=null&&r.cu<=(cfg().seasonNo||1);
const contractChip=r=>contractEnds(r)?'<span class="tag n" title="�� ����梘�� �㚜� ��� �⢦� ��� ����">�㚜�</span>':'';
/* ������ manager: ������櫞��� ��� ���������� ���椘 */
function officeHTML(mt){const f=S.fin||{},todo=myTodos(mt);
  const fin=`<div class="kv" style="margin-top:6px;grid-template-columns:1fr 1fr"><div>���矜��<b>${exactMoney(f.free??mt.budget)}</b></div><div>�� ��������<b>${exactMoney(f.in_bids||0)}</b></div><div>�� ����ᩜ��<b>${exactMoney(f.in_offers||0)}</b></div><div>��柜�� �橫�� <button class="qm" data-act="help" data-id="reserve" aria-label="�� �夘�">?</button><b>${exactMoney(f.reserve||0)}</b></div></div><p class="small muted" style="margin:6px 0 0">�� ��柜�� ����� ${exactMoney(MINP)} ��� �ៜ ���� �⩞ � ���� ${cfg().reserveTo||SQT}.</p>`;
  return `<section class="box"><div class="bh">������ manager<small>${todo.length?todo.length+(todo.length>1?' ������櫞���':' ������櫞��'):' ���ᥜ�'}</small></div>${todo.length?`<div class="ros todo">${todo.join('')}</div>`:'<p class="small muted">���� ������櫞�� ���� �� ������.</p>'}${fin}</section>`}
/* ����� ���� */
function archiveHTML(){if(!S.archive.length)return '';const g={};for(const a of S.archive){const k=a.season_no+'|'+a.league_id;(g[k]=g[k]||[]).push(a)}
  return `<section class="card"><h2>����� ������</h2>${Object.entries(g).sort((a,b)=>b[0].localeCompare(a[0],undefined,{numeric:true})).map(([k,rows])=>{rows.sort((a,b)=>a.position-b.position);const [sn,lg]=k.split('|');
   return `<details><summary><b>���� ${sn}</b> � ${esc(leagueName(lg))} � ��૘��㫨�� ${tname(sid(rows[0].club_id))}</summary><div class="ros">${rows.map(a=>`<div><span>${a.position}. ${tname(sid(a.club_id))}${a.manager_id&&S.names[a.manager_id]?' <span class="muted small">('+esc(S.names[a.manager_id])+')</span>':''}</span><span class="muted">${a.points} �. � ${a.w}-${a.d}-${a.l} � ${a.gf}:${a.ga}${a.prize?' � +'+exactMoney(a.prize):''}</span></div>`).join('')}</div></details>`}).join('')}</section>`}
function vAdmin(){
  if(!S.owner)return '<section class="card empty">�椦 ��� �� ������ਫ਼.</section>';
  const c=cfg(),human=S.all.filter(t=>!t.is_auto),pend=S.allMatches.filter(m=>m.status!=='final').length;
  const dl=new Date(Date.now()+2*DAYMS);dl.setMinutes(0,0,0);const dlv=new Date(dl.getTime()-dl.getTimezoneOffset()*6e4).toISOString().slice(0,16);
  return adminDash()+`<section class="card"><h2>�������� ���� ����</h2><button class="ghost" data-act="economyLab">��������ਫ਼ �� ����</button></section><section class="card"><h2>����婜��</h2><div class="row">
   <label class="small">������ budget (?)<br>${euroInput('a_budget',c.budget)}</label>
   <label class="small">���� ��� �塞<br>${euroInput('a_wb',c.winBonus)}</label>
   <label class="small">���� ��� �������<br>${euroInput('a_db',c.drawBonus)}</label>
   <label class="small">맘��� �⩞� �� ? (�� �棣�)<br><input id="a_pz" value="${esc((c.prizes||[]).map(euros).join(', '))}" style="min-width:260px"></label>
   <label class="small">�������� ��� �稦<br><input id="a_bpr" type="number" min="1" max="25" value="${c.bidsPerRound}" style="width:100px"></label>
   <label class="small">뤘��� ����<br><input id="a_ss" type="date" value="${esc(c.seasonStart)}"></label>
   <label class="small">��ठ����� �ៜ (�⨜�)<br><input id="a_me" type="number" min="1" max="14" value="${c.mdEvery}" style="width:90px"></label>
   <label class="small">�ᩞ<br><select id="a_phase"><option value="draft" ${c.phase==='draft'?'selected':''}>��婠�� ����</option><option value="season" ${c.phase==='season'?'selected':''}>���២���</option><option value="offseason" ${c.phase==='offseason'?'selected':''}>���� ����</option></select></label>
  </div><div class="row" style="margin-top:12px"><label><input type="checkbox" id="a_wo" ${c.windowOpen?'checked':''}> ����������� ���妛�� �������</label></div>
  <button style="margin-top:12px" data-act="saveCfg">����㡜���</button>
  <p class="small muted">�� ������ ��᭦���� ��� ����� �������� ��� ������ਫ਼�.</p></section>

  <section class="card"><h2>�稦� ����� ��������</h2>${c.biddingOpen?`<p><b>�稦� ${c.round} �������</b> � ���夜� ${esc(c.deadline)} � ${S.bids.length} �������� ��� ${new Set(S.bids.map(b=>b.tid)).size} ����暦��. ���夜� �椦� ��� ���� 騘 ���.</p><button data-act="resolve" data-confirm="1">���婠�� �騘</button>`:`<div class="row"><label class="small">�㥞 �稦� ${c.round}<br><input id="a_rc" type="datetime-local" value="${dlv}"></label><button data-act="openRound">ꤦ���� �稦�</button></div>`}
   <p class="small muted">��� ���婠�� �ៜ ��填�� �ᜠ ���� ����櫜�� ��������� �� ������� �� 槦��� ⮜� ���⯜� ���櫜��, ���� �� 槦��� ��橭��� ��髦�.</p></section>

  <section class="card"><h2>��椦� ��� ����</h2><p>���� ${c.seasonNo} � ${pend} ��餜� �� ������櫞�� �� 梜� ��� �嚡��.</p><div class="row"><button data-act="tick">��⥜ ��� ��椦 �騘</button><button class="warn" data-act="endSeason" data-confirm="1">���婠�� ���� (����� + ⧘���)</button><button class="warn" data-act="resetResults" data-confirm="1">��������� �����������</button>${c.phase==='offseason'?'<button data-act="newSeason" data-confirm="1">��暨���� �☪ ����</button>':''}</div>
   <p class="small muted">�� ���婠�� ���� ����� �� ��������� �ៜ �嚡�� ��� �����, ����餜� �� ⧘��� �⩞� ��� ����᝜� ��� ������ ����.</p></section>

  <section class="card"><h2>�碢���� ����駠��� �嚡��</h2>${human.map(t=>`<div class="row" style="border-top:1px solid var(--line);padding:10px 0"><input type="color" id="tc_${t.id}" value="${esc(t.color)}" style="width:54px;padding:4px" aria-label="��飘"><input id="tn_${t.id}" value="${esc(t.name)}" aria-label="��"><input id="ta_${t.id}" value="${esc(t.abbr||'')}" maxlength="4" style="width:70px" aria-label="������������"><span class="small muted">${t.manager?esc(S.names[t.manager]||'Manager'):'�ᮤ�� manager'}</span><button class="ghost" data-act="saveTeam" data-id="${t.id}">����㡜���</button>${t.manager?`<button class="ghost" data-act="freeTeam" data-id="${t.id}" data-confirm="1">���娜�� manager</button>`:''}</div>`).join('')}</section>

  <section class="card"><h2>��圪 ������ ��� ⩦�� ⛨��</h2><p class="small muted">�� ���� �夘� �� ���� �� Standard ����� �� GP (efootballdb, 29/11/2026), �� 1 GP = 1.000 ? ��� ���高�� ���� 5 ����. ?.</p><div class="row"><label class="small">멦�� ⛨�� ��� ��餘 (?)<br>${euroInput('a_hg',c.homeGate||0)}</label></div><button style="margin-top:10px" data-act="saveGate">����㡜��� ���� ⛨��</button></section>
  <section class="card"><h2>������ਫ਼</h2><textarea id="a_note" placeholder="��ᯜ ��� ������ਫ਼ ��� �� ��૦�⢠��" style="min-height:80px"></textarea><button style="margin-top:8px" data-act="note">�����圬��</button></section>`+auditHTML();
}
function standings(lg){lg=lg||S.lg;const T={};for(const t of S.all.filter(t=>t.league_id===lg))T[t.id]={id:t.id,p:0,w:0,d:0,l:0,gf:0,ga:0,pts:0,form:[]};
  for(const m of S.allMatches.filter(m=>m.league_id===lg&&m.status==='final').sort((a,b)=>a.md-b.md)){const h=T[m.home],a=T[m.away];if(!h||!a)continue;
    h.p++;a.p++;h.gf+=m.hs;h.ga+=m.as;a.gf+=m.as;a.ga+=m.hs;
    if(m.hs>m.as){h.w++;a.l++;h.pts+=3;h.form.push('W');a.form.push('L')}else if(m.hs<m.as){a.w++;h.l++;a.pts+=3;h.form.push('L');a.form.push('W')}else{h.d++;a.d++;h.pts++;a.pts++;h.form.push('D');a.form.push('D')}}
  return Object.values(T).sort((x,y)=>y.pts-x.pts||(y.gf-y.ga)-(x.gf-x.ga)||y.gf-x.gf||tname(x.id).localeCompare(tname(y.id)))}

function vRules(){const c=cfg(),B=c.budget||ECON.budget,T=S.all.length||24,pz=c.prizes||ECON.prizes,sec=(t,b)=>`<section class="card"><h2>${t}</h2>${b}</section>`;
  return `<div class="rules" style="display:grid;gap:14px;max-width:900px"><div class="rsearch"><input type="search" id="rq" placeholder="?? ����㫞�� ���� ��������� (�.�. ����梘��, ������櫘��)" aria-label="����㫞�� ���� ���������"></div>
  ${sec('1. ��ᛜ� ��� �ᤘ����',`<ul><li>8 ��ᛜ� ���� ����駠�� �嚡�, �� ��� �ᤘ����. �ៜ �ᤘ���� �������ᤜ� ��� ��ᛘ ��� ��� �� ���囘 ��ᛜ�.</li><li>� ������� �� <b>${exactMoney(B)}</b> budget �嚡�� ��� ᛜ�� �橫��.</li><li>�ៜ ��填�� ��㡜� �� <b>�� �椦 ��ᛘ</b>. ��� �� ��� �᨜�� ��� ᢢ��, ��� �ᤜ�� ��櫘��.</li></ul>`)}
  ${sec('2. �橫��',`<ul><li>�������� �橫�� <b>${SQT} ��填��</b> ��� �� <b>${MAXR}</b> (${MAXR-SQT} �����⦤ �⩜�� ��� �������). ���� ��ᛘ: 11 �������, 12 �������ࣘ����� ��� ���⨙��. � ��� �⩞: ${Object.keys(QUOTA).map(g=>`${GNAME[g]} ${QUOTA[g]}`).join(' � ')}.</li><li><b>�������⤦ ��梦���:</b> ��� ������ �� ���⯜�� �橘 ��� �� �� ��� �⤦�� ${exactMoney(MINP)} ��� �ៜ ���� �⩞ � ���� ${cfg().reserveTo||SQT} ��填��. �� �⩜�� ��� ${(cfg().reserveTo||SQT)+1} � ${MAXR} ��� �����禬� ��㣘��.</li>${cfg().minZone?`<li><b>��ᮠ��� �橫��:</b> � �碢���� ����� �ᤫ� ����ᮠ���� ${Object.keys(cfg().minZone).map(g=>`${cfg().minZone[g]} ${GNAME[g]?.toLowerCase()}`).join(', ')}. �颞��, ��������� � ����⩣���� ��� �� ��㤜� ��� ��� ���� ��� �夜���, �竜 � ���������.</li>`:''}<li>����� ��餜� ������������ <b>�椦</b> ��填�� ��� �橫�� ���, ��� ��⧜� �� ���� ⮜�� ����ᩜ� ��� ��� eFootball.</li></ul>`)}
  ${sec('3. ��婠�� ����: ����� ��������',`<ul><li>�� ��婠�� �夜��� �� �稦��. �� �ៜ �稦 �ᤜ�� �� <b>${c.bidsPerRound||8} ����� ��������</b> ��� ����� ��� ��⧜� �� �ੜ�.</li><li>� ��ᮠ��� �������� �夘� � ������ ���� ��� ��填�.</li><li>��� ���婠�� ��� �稦� � ��填�� �ᜠ �� <b>槦��� �ੜ �� ������櫜��</b>. �� ������� ��� ��娤�� 槦��� ⮜� ���⯜� ���櫜�� �� ��填�� � ���夞 ��� ������ਫ਼. �� ⮦�� ���⯜� ��� �� 因�, � ��填�� <b>�����姫�� ��� ����ᩜ��</b> ��� �⤜� ���矜���.</li><li>�� ��填�� �������餦���� �� ����� ��� �� �����竜�� �������� ���� �� ����櫜��. ���� �� ���婠�� ��⧜�� ��� �ៜ �������� ��� ����� �⨛���� � ⮘���.</li><li>�� ��㣘�� ���餦���� �椦 �� ����婜�� ��� ��填�.</li></ul>`)}
  ${sec('4. ��� ������',`<ul><li>� <b>���� EFEL</b> �夘� � ��⮦��� ������ ���� ��� �嚡�, �� ����. �� �������� ������ �� ����⨦�� ��� ����.</li><li>� ������ ���� �ៜ �ᨫ�� �夘� � ���� ��� Standard �ᨫ�� �� GP ��� �����因, �� 1 GP = 1.000 ? (�.�. 450.000 GP = 450 ����. ?). ���� �ᨫ� ��� ����坜� ���櫜�� ��� 5 ����. ?.</li><li>� ������ ��填�, ����᝜�� ��� 因� �ᨫ� ��� eFootball �� �� ���� ��� GP.  �� �� �驜�� ��� �嚡�, ��� �����因 ����餜�� �ᤫ� ��� 因� ���� GP. <button class="lnk" data-act="help" data-id="tiers">������櫜��</button></li></ul>`)}
  ${sec('5. ��餜�',`<ul><li><b>����� �稦�</b>, �� ��ठ����� �ៜ ${c.mdEvery||3} �⨜� (��� �� ������暠�).</li><li>� ��餘� ��坜��� ��� eFootball. � ⤘� ���餜� �� ���� ���� �������� ��� � ���姘��� �� <b>��������餜�</b>. �� ����ज�, ���� ?�៦�? ��� �� ���� ���餜��� ����.</li><li>����᫜ screenshot ��� ������� ���� ��� ���� ������ (�� ����᝜�� �� ??? Screenshot? �姢� ��� ��ਫ਼ ����). ������ ��歘�� ⮜� � ������ਫ਼.</li><li><b>������:</b> �����坦���� ��� �� ���囘 ��餜� �� 槦��� manager �⢜��. �� ���������⤦ ���� ��娤��� ��� �� �� ${exactMoney(c.frFee??1500)} ��� � ������ +${exactMoney(c.frWin??500)} (�� ${c.frWeek??8} �����⤘ ������ ��� �碢��� ��� ${c.frPair??3} ��� ����ᨠ �ៜ 7 �⨜�). ��� ������ ��� ���������.</li><li>������: �塞 3, ������� 1. ��������: ������� ������, ���� ���� ���.</li><li><b>��������:</b> �� ���� ���餜��� � ${c.reportDays||4} �⨜� ���� ��� ��������� ��� ��ठ�����. ���� � ��餘� �����坜��� ?����柜����? ��� ������坜� � ������ਫ਼.</li><li><b>�碢���� ��� manager:</b> �� � ⤘� �碢���� ��� ⮜� manager ${c.forfeitDays||3} �⨜� ���� ��� ���������, ${c.forfeitMode==='walkover'?'� ��餘� �������餜��� 3-0 ��� ��� ����暦� ��� ⮜�':'� ��餘� ��������餜��� ��� �� �礘�� �� �� �橫��'} (�� � �碢���� �� manager ⮜� 㛞 ���驜� ����, ����ᜠ ����).</li></ul>`)}
  ${sec('6. 맘���',`<ul><li>�塞 <b>+${exactMoney(c.winBonus??ECON.winBonus)}</b>, ������� <b>+${exactMoney(c.drawBonus??ECON.drawBonus)}</b>, ���� �梠� ������������ �� ����.</li><li><b>멦�� ⛨��:</b> � ������箦� ��娤�� �����⦤ <b>+${exactMoney(c.homeGate||0)}</b> ��� �����㨠� �� �ៜ ��餘, �,�� �� �� �夜�.</li><li>������ �⩞: ${pz.map((v,i)=>`${i+1}� ${exactMoney(v)}`).join(' � ')}.</li></ul>`)}
  ${sec('7. ���������',`<ul><li> � ����������� ���妛�� �夘� �������, ����᝜�� ���矜���� ��� ������ ���� ����.</li><li>��� ��填� ᢢ�� ��ᛘ� ��⢤��� <b>��櫘��</b> �� ��㣘��, ��������� � ��� �� ��. � �᫦��� �� �⮜��� � ��� �����姫��.</li><li><b>����⩣����:</b> ��娤��� ��� �� 50% ��� 橘 ���ੜ�.</li></ul>`)}
  ${sec('8. ��������垩� �ᨫ��',`<ul><li>�ៜ ��桫��� ������ �� <b>������� ��������垩��</b>. 뮜�� <b>${c.activationHours||72} 騜�</b> ��� ��� ������ਫ਼ �� ���驜�� 櫠 ⮜�� ��� �ᨫ� ��� eFootball.</li><li>� ��������� �夘� ��������: �� ��㣘�� ��� �� ������ᚣ��� <b>��� ������⭦����</b> �� ��� �����㩜�� ��� �ᨫ�.</li><li>�� ��� ⮜�� ���������㩜� ��� ��填�, ��� ������ �� ��� �ᢜ�� ���� �����ᛘ. ��墜�� ᢢ�� ������ ��填� ��� �� �橫�� ���� ��� �����埜��� ���棘�� ����������᫞�. ���� ��� �������� � ��������垩� �����餜� �⮨� �� ��棜�� ����������� ���៬��.</li><li>� ��填�� �����⤜� ��� �橫�� ���. � �夘� ������⤦�, ������ �� ��� ���������㩜�� ��� ��棜�� ����������� ���៬��. � �颞�� � ����⩣���� ��������� ���� ���婫������ ���検�.</li></ul>`)}
  ${sec('����梘�� ��� ����������� ���妛��',`<ul><li>�ៜ �� ��桫��� ⨮���� �� ����梘�� <b>${c.contractSeasons||2} ����</b>. �� �㥞 �� ��⧜�� ��� ������� �ៜ ��填�.</li><li>���� �������� ���� ��� �������妬 ������ �� ��� <b>�����驜��</b> ��� 1 � 2 ����, �� �橫�� ${c.renewPct||30}% ��� ���� ��� ��� ����.</li><li>�� ��� ���������, ��� �⢦� ��� ���� �⤜� <b>���矜���</b> ��� ��� ��������� 槦��� �⢜�. 뫩� ���⤘� ���� ��� �⤜� ��� �ᤫ� �� �� ��ᛘ.</li><li>� ����������� ���妛�� ���嚜� <b>�椞 ���</b>: �� �����ᛘ ���� ��� �����⨘ ��� �� �����ᛘ ���� ��� ${c.windowMid||9}� ��ठ�����. ��夜��� ��� ������暠�.</li><li>�� �ៜ ��櫘�� ������ �� �ᤜ�� <b>������櫘��</b>, ��� �� ����駦�� ��� �� ���棘���� ����暦��, �� ${c.counterRounds||4} �稦��. ����ᩜ�� ��⢤��� <b>梞 �� ����</b>. �� ������� ����������� � ������ �夜��� <b>���������</b> ��� �������餜��� ���棘�� �� �� ᤦ����. ����� ���矜�� ��� ��������穜�� �夦���� �椦 �� ������� �����������.</li></ul>`)}
  ${sec('9. �橣�� EFEL',`<ul><li>����� �嚡��: � <b>EFEL Premier</b> �� managers ��� �� ���棘��� (<b>Europa</b>, <b>Classic</b>) ��� ��坦�� �検� ���� ���� ��������圪 ����.</li><li>�ៜ ��填�� ��㡜� �� <b>⤘� �碢��� �� 梦 ��� �橣�</b>. �� ���棘��� �碢���� ����ᝦ��, ����ᤜ ��� �ᤦ�� ����ᩜ�� �� ���������� �暦 (�� �⩞ �⢦�� �� �������婦��). ����餦�� �� ${c.npcPay||120}% ��� ��嘪 EFEL, ��� �ᤦ�� ��櫘�� ��� ��填� ��� ��⡫���� ���� ��� ���櫜�� ��� ${c.npcCool||21} �⨜� ��� ��⢤��� �� ${c.npcWeek||2} ����ᩜ�� ��� �����ᛘ �� �ៜ manager.</li><li>������⩣��� ���棘�� ����� ��� ���夦�� ���� ��� ��������� ��� ����駠���.</li><li><b>����ਜ� � manager, ��� ����眫�� � ��ᛘ:</b> �橫��, ������ ��� ��㣘�� �⤦�� ���� �碢��� ��� ��� ��棜��.</li></ul>`)}
  ${sec('����ᩜ�� ��� �����������',RULE_COMPLAINTS)}
  ${sec('10. �����������',`<ul><li>��坦��� ���� ��餜� ��� ���� 騘 ���� ��� ������餦��� �� �᫠ ��� �����坜�.</li><li>������� �� �����ᢦ�� ��� ������ਫ਼. � ������ਫ਼ ������ �� �����驜� ������⩣��� � �� �����⩜� �ᤘ���� ��� ��� ������⮜�.</li></ul>`)}
  </div>`}
/* ---------- render ---------- */
function route(){return (location.hash||'#home').slice(1)}
function render(force){
  scheduleSquadSave();
  const ae=document.activeElement;
  if(!force&&ae&&/INPUT|TEXTAREA|SELECT/.test(ae.tagName)&&ae.id!=='fq'&&$('#view').contains(ae)){S.dirty=true;return}
  S.dirty=false;
  // Preserve the live disclosure state even before the deferred toggle event fires.
  const scoutDrawer=$('#view .scout-drawer'),marketFilters=$('#view .market-filters');
  if(scoutDrawer)S.scoutOpen=scoutDrawer.open;
  if(marketFilters&&S.mf)S.mf.filters=marketFilters.open;
  const r=route();
  $('#view').dataset.route=r;
  for(const a of document.querySelectorAll('#nav a')){const current=a.hash==='#'+r||(a.hash==='#calendar'&&r==='matches')||(a.hash==='#market'&&r==='transfers');a.classList.toggle('on',current);if(current)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
  $('#navAdmin').hidden=!S.owner;
  const mt=myTeam(),ln='eFootball Evolution League';renderHeader();
  document.documentElement.style.setProperty('--accent',mt&&/^#[0-9a-f]{6}$/i.test(mt.color||'')?mt.color:'#f6b81c');
  const incomingOfferCount=mt?S.offers.filter(o=>o.status==='open'&&o.turn===mt.id).length:0;
  const marketLink=document.querySelector('#nav a[href="#market"]');
  if(marketLink){
    if(incomingOfferCount)marketLink.dataset.badge=incomingOfferCount;
    else delete marketLink.dataset.badge;
  }
  const tk=S.news.filter(n=>n.scope!=='world').slice(0,8).map(n=>{const d=document.createElement('div');d.innerHTML=newsLine(n).h;return d.textContent}).join('   ?   ');
  const live=S.allMatches.filter(isLive).map(m=>`?? �������� ����: ${team(m.home)?.name} - ${team(m.away)?.name}`),wE=(()=>{const w=inWindow(isoD(new Date()));return cfg().windowOpen&&w&&w.to===isoD(new Date())?['? DEADLINE DAY: �㣜�� ���夜� � �����������']:[]})();
  $('#tick').textContent=[...wE,...live,tk].filter(Boolean).join('   ?   ')||ln;
  if(!sb){$('#view').innerHTML='<div class="card empty">��姦�� �� ����婜�� �礛���� (config.js).</div>';return}
  document.body.classList.toggle('sign-in',!S.me);
  if(!S.me){$('#view').innerHTML=`<section class="signin"><div class="signin-content"><h2>eFootball<br>Evolution League</h2><p>��ᢘ�� �碢���, ��婜 �� �橫�� ��� ��� ��奜 ��� ���២��� ��� EFEL.</p><button data-act="login">�礛��� �� Google</button></div></section>`;return}
  if(!S.loaded){$('#view').innerHTML=S.loadFailed?'<section class="card empty state-error" role="alert"><p>� �嚡� ��� �樫ੜ.</p><button data-act="retryLoad">���壘�� ����</button></section>':'<div class="card empty state-loading" role="status">�樫ਫ਼ �嚡��?</div>';return}
  if(r==='admin'&&!S.owner){$('#view').innerHTML='<section class="card empty">� �����娠�� �夘� ����⩠�� ����� ���������.</section>';return}
  if(!S.all.length){$('#view').innerHTML=S.owner?`<div class="card"><h2>�� ��㩦��� ��� �橣� ��� EFEL</h2><p class="muted">���������� 3 �嚡�� (1 ����駠��, 2 ���棘���), 24 ����暦��, �橫�� ��� ���� ���棘���� ��� ��暨����. �⢜� ��高 �� ⮜� �������� � ���ᢦ��� ������.</p><button data-act="setupWorld">��������� �橣��</button></div>`:'<div class="card empty">� �嚡� ��� ⮜� ������ ��棘.</div>';return}
  const pages={club:vClub,paper:vPaper,more:vMore,rules:vRules,calendar:vCalendar,squad:()=>{S.clubTab='xi';return vClub()},home:vHome,table:vTable,matches:vMatches,market:vMarket,teams:vTeams,transfers:vTransfers,admin:vAdmin};
  const hub = r==='calendar'||r==='matches'
    ? sectionNav(r,'match-hub','��餜�',[
      ['calendar','cal','������暠�'],['matches','pitch','��餜� & ������']
    ])
    : r==='market'||r==='transfers'
      ? sectionNav(r,'market-hub','�����',[
        ['market','search','��填��'],['transfers','swap','���������',incomingOfferCount]
      ])
      : '';
  $('#view').innerHTML=hub+(Object.hasOwn(pages,r)?pages[r]:vHome)();
}

function sectionNav(current,kind,title,items){
  const links=items.map(([route,icon,label,count])=>{
    const badge=count?`<b class="hub-count" aria-hidden="true">${count}</b>`:'';
    const name=count?` aria-label="${esc(label)} � ${count} ${count===1?'��櫘��':'����ᩜ��'} ��� ��ᤫ���"`:'';
    return `<a href="#${route}"${current===route?' aria-current="page"':''}${name}>${ico(icon,'hub-icon')}<span>${esc(label)}</span>${badge}</a>`;
  }).join('');
  return `<section class="section-hub ${kind}"><h1>${title}</h1><nav aria-label="������� ��櫞��� � ${title}">${links}</nav></section>`;
}

function tableHTML(full){
  const st=standings();if(!st.length)return '<p class="muted">��� ��ᨮ��� ��ᛜ� ��棘.</p>';
  return `${full?'<p class="standings-scroll-hint">�稜 ��� �夘�� ��� 梘 �� ���������� </p>':''}<div class="${full?'scroll standings-scroll':''}" ${full?'role="region" aria-label="�夘��� ��������嘪, �碠�� ����椫��" tabindex="0"':''}><table class="${full?'ft':''}"><thead><tr><th>#</th><th>��ᛘ</th><th class="num">��</th>${full?'<th class="num">�</th><th class="num">�</th><th class="num">�</th><th class="num">����</th>':''}<th class="num">��</th><th class="num">�</th>${full?'<th class="num" title="������ ��� ��餘">�/��</th><th>�樣�</th>':''}</tr></thead><tbody>${st.map((s,i)=>`<tr><td>${i+1}</td><td><span class="standings-team">${tdot(s.id)}${tlink(s.id)}</span></td><td class="num">${s.p}</td>${full?`<td class="num">${s.w}</td><td class="num">${s.d}</td><td class="num">${s.l}</td><td class="num">${s.gf}-${s.ga}</td>`:''}<td class="num">${s.gf-s.ga>0?'+':''}${s.gf-s.ga}</td><td class="num pts">${s.pts}${full?'':`<small class="ppg">/${s.p}</small>`}</td>${full?`<td class="num"><b>${s.p?(s.pts/s.p).toFixed(2):'?'}</b><div class="mbar"><i style="width:${s.p?s.pts/s.p/3*100:0}%"></i></div></td><td>${s.form.slice(-5).map(f=>`<span class="dot ${f}" title="${f==='W'?'�塞':f==='D'?'�������':'쫫�'}"></span>`).join('')}</td>`:''}</tr>`).join('')}</tbody></table></div>`;
}

function newsLine(n){const P=plink,T=tlink;
  if(n.type==='round')return {tag:'<span class="tag t">�稦�</span>',h:`�稦� ${n.round}: ${n.items.length} ���������${n.rej?.length?` � ${n.rej.length} ��填�� ��⨨����`:''}`,b:n.items.slice(0,12).map(i=>`${tdot(i[0])}${T(i[0])}  <b>${P(i[1])}</b> ${exactMoney(i[2])}${i[3]>1?` <span class="muted small">(${i[3]} ��������)</span>`:''}`).join('<br>')+(n.items.length>12?`<br><span class="muted">��� ᢢ�� ${n.items.length-12}</span>`:'')};
  if(n.type==='result')return {tag:'<span class="tag r">����⢜���</span>',h:`${T(n.home)} ${n.hs}-${n.as} ${T(n.away)}`,b:`${n.md}� ��ठ�����`+(n.pay?Object.entries(n.pay).map(([t,v])=>` � ${tname(t)} +${exactMoney(v)}`).join(''):'')};
  if(n.type==='prizes')return {tag:'<span class="tag t">맘���</span>',h:`������� ��២�: ��૘��㫨�� � ${T(n.items[0]?.[0])}`,b:n.items.map(i=>`${i[2]}. ${T(i[0])} +${exactMoney(i[1])}`).join('<br>')};
  if(n.type==='transfer')return {tag:'<span class="tag t">���������</span>',h:`${P(n.pid)} ��� ${T(n.from)} �� ${T(n.to)}`,b:[n.gp?exactMoney(n.gp):'',n.swap?`��������� �� ${P(n.swap)}`:''].filter(Boolean).join(' + ')};
  if(n.type==='agreed')return {tag:'<span class="tag t">���������</span>',h:`${P(n.pid)}: ������ ${T(n.from)} ��� ${T(n.to)}`,b:[n.gp?exactMoney(n.gp):'',n.swap?`��������� �� ${P(n.swap)}`:''].filter(Boolean).join(' + ')+' � �������餜��� �� �� ᤦ���� ��� �����������'};
  if(n.type==='buy')return {tag:'<span class="tag t">�����</span>',h:`${T(n.tid)} ��樘�� ��� ${P(n.pid)}`,b:exactMoney(n.price)+' ��� ���� ���矜����'};
  if(n.type==='renew')return {tag:'<span class="tag t">�����ਫ਼</span>',h:`${T(n.tid)}: �����ਫ਼ ��� ��� ${P(n.pid)}`,b:`� �� ���� ${n.until} � ${exactMoney(n.cost)}`};
  if(n.type==='contract_end')return {tag:'<span class="tag n">�㥞 �������妬</span>',h:`� ${P(n.pid)} ⣜��� ���矜���`,b:`뢞�� �� ����梘�� ��� �� ��� ${T(n.tid)}. ������ �� ��� �������㩜� 槦��� �⢜�.`};
  if(n.type==='release')return {tag:'<span class="tag">����⩣����</span>',h:`${T(n.tid)} ����⩣���� ��� ${P(n.pid)}`,b:'��������� '+exactMoney(n.refund)};
  return {tag:'<span class="tag n">������ਫ਼</span>',h:esc(n.text),b:''};
}
function lineup(mt){const L=getLU(mt),slots=FORM[L.f];
  return `<div class="pitch faces">${slots.map(([pos,x,y],i)=>{const p=L.xi[i]?pl(L.xi[i]):null;return p?`<button class="pf" style="left:${x}%;top:${y}%" data-act="pinfo" data-id="${esc(p.id)}" title="${esc(p.name)} � ${esc(p.pos)} ${p.ovr}">${faceImg(p,40)}<b>${p.ovr}</b><span>${esc(p.name.split(' ').slice(-1)[0])}</span></button>`:`<a class="pf e" href="#squad" style="left:${x}%;top:${y}%" aria-label="���� �⩞ ${pos}"><i>+</i><span>${pos}</span></a>`}).join('')}</div>`}
function vMore(){
  function link(route,description){
    const nav=document.querySelector(`#nav a[href="#${route}"]`);
    if(!nav||nav.hidden)return '';
    const badge=nav.dataset.badge?`<b class="menu-count">${esc(nav.dataset.badge)}</b>`:'';
    return `<a class="morebtn" href="#${route}">${nav.innerHTML}<small>${description}</small>${badge}</a>`;
  }
  function group(title,items){
    return `<section class="menu-group"><h3>${title}</h3><div class="moregrid">${items.join('')}</div></section>`;
  }
  return `<section class="card menu-directory"><h2>�����</h2>${group('� ��ᛘ ��� �� ���������',[
    link('home','��榛�� ��� ��殦�'),link('club','�橫��, �����ᛘ ��� ����梘��'),
    link('market','��填��, ��������圪 ��� ����ᩜ��'),
    myTeam()?'<button class="morebtn" data-act="gpinfo">'+IC.coins+'<span>����������</span><small>멦�� ��� �����穜��</small></button>':''])}
    ${group('��餜� ��� �嚡�',[link('calendar','��暨����, ���� ��� ������'),link('table','���᫘�� ��૘������'),link('teams','�碢���� ��� ���������'),link('paper','���㩜�� ��� �嚡��'),link('rules','���検� ������ਫ਼�')])}
    ${group('����������',[
      '<button class="morebtn" data-act="inbox">'+IC.mail+'<span>���磘��</span><small>�������圪 ���������</small></button>',
      `<button class="morebtn" data-act="mgr" data-id="${esc(S.me)}">${avatar(S.me,24)}<span>����⢘ ���������</span></button>`,link('admin','������� �����������')])}
    <details class="menu-settings"><summary>����婜�� �����������</summary><div class="moregrid">${[
      `<button class="morebtn" data-act="profile">${IC.user}<span>���������� �����</span></button>`,
      '<button class="morebtn" data-act="installInfo">'+IC.chev+'<span>�����ᩫ��� EFEL</span><small>�����㡞 ���� ������ ��椞</small></button>',
      '<button class="morebtn" data-act="logout">'+IC.chev+'<span>����礛���</span></button>'].join('')}</div></details></section>`;
}
function vTable(){return leagueBar()+`<section class="card"><h2>���������</h2><div class="small muted" style="margin-bottom:10px">�塞 3, ������� 1. ��������: ������� ������, ���� ���� ���. ����ᤜ �椦 ���������⤘ ������⩣���.${isAutoLg()?' �� ��餜� ���� ��� �嚡�� ��������餦���� ��� ��� ��������禤��� �� ��� ����駠��.':''}</div>${tableHTML(true)}</section>`+archiveHTML()}

function vMatches(){
  if(!S.matches.length)return leagueBar()+`<section class="card empty">${cfg().phase==='offseason'?'� ���� �������韞��. �� ��暨���� ��� �☪ ���� ���夜� �梠� ��� �����㩜� � ������ਫ਼.':'�� ��暨���� ��� ⮜� ���� ��棘. �� �� ��ᢜ� � ����������� 櫘� ���婜� �� ��婠�� �� ����.'}</section>`;
  const mds=[...new Set(S.matches.map(m=>m.md))].sort((a,b)=>a-b);
  if(!mds.includes(S.md))S.md=(S.matches.filter(m=>m.status!=='final').sort((a,b)=>a.md-b.md)[0]||{md:mds[0]}).md;
  const mt=myTeam();
  const list=S.matches.filter(m=>m.md===S.md).map(m=>{
    const mineSide=mt&&(m.home===mt.id||m.away===mt.id);
    let sc='?',act='';
    if(m.status==='final')sc=`${m.hs} - ${m.as}`;
    else if(m.status==='reported'){sc=`${m.hs} - ${m.as}`;
      if(mineSide&&m.by!==mt.id)act=`<span class="small muted">�� ��ੜ � ${tname(m.by)}. �夘� �੫�;</span><button data-act="confirm" data-id="${m.id}">��������ਫ਼</button><button class="ghost" data-act="dispute" data-id="${m.id}">�៦�</button>`;
      else act=`<span class="small muted">�����⤜� ��������ਫ਼ ��� ��� ���姘��</span>`;
      if(S.owner)act+=`<button class="ghost" data-act="confirm" data-id="${m.id}">�����ਫ਼ (admin)</button>`;}
    if(m.status==='disputed')act=`<span class="tag n">��� ������</span> `;
    if((m.status==='open'||m.status==='disputed')&&(mineSide||(S.owner&&!isAutoLg()))){sc=`${stepper('hs_'+m.id,'���� ������箦�')}<span class="sep">-</span>${stepper('as_'+m.id,'���� ��������磜���')}`;act+=`<label class="proofbtn" title="Screenshot ������� ����"><input type="file" id="pr_${m.id}" accept="image/png,image/jpeg,image/webp" hidden><span>?? Screenshot</span></label><button data-act="report" data-id="${m.id}">��ਫ਼ ����</button>`}
    if(mineSide&&m.status!=='final')act+=timeUI(m,mt);
    if(m.sim&&m.status==='final')act+='<span class="small muted">��������ਫ਼</span>';
    if(m.decided)act+=`<span class="tag n" title="� ⤘� �碢���� ��� �宜 manager">${m.decided==='sim'?'��������ਫ਼ (��� manager)':'������ਫ਼'}</span>`;
    if(m.status!=='final'&&!isAutoLg()&&isOverdue(m))act+=`<span class="tag n" title="�⨘�� � �������� ��ਫ਼� ����">����柜����</span>`;
    if(m.status==='final'&&!m.sim)act+=`<button class="ghost" data-act="shareRes" data-id="${m.id}" title="�������垩�">??</button>`;
    if(m.proof)act+=`<a class="small" href="${esc(m.proof)}" target="_blank" rel="noopener">??</a>`;
    if(S.owner&&m.status==='final'&&!m.sim)act=`<button class="ghost" data-act="reopen" data-id="${m.id}">ꤦ���� ����</button>`;
    return `${derbyTag(m)}<div class="match ${isLive(m)?'live':''}"><div class="h">${tlink(m.home)} ${tdot(m.home)}</div><div class="score">${sc}</div><div class="a">${tdot(m.away)}${tlink(m.away)}</div><div class="mact">${act}<button class="ghost" data-act="mcard" data-id="${m.id}">����⢘</button></div></div>`}).join('');
  return leagueBar()+`<section class="card"><h2>��餜�</h2><p class="small"><b>������ �� ��奜�� �������㧦�� ����⩠�� ��餘, ��� ������ૠ�� ����� ��ठ�����.</b></p><p class="small muted">�����㩫� 騘, ��奫� ��� eFootball, ⤘� ���餜� �� ���� ��� � ���姘��� �� ��������餜�. ����㩫� screenshot ��� ������� ����.</p>${mt&&!isAutoLg()?`<div class="panel"><b>�� �������� ��餜� ���</b>${myPending()}</div>`:''}<div class="mds">${mds.map(d=>`<button class="${d===S.md?'':'ghost'}" data-act="md" data-md="${d}">${d}�<small>${fmtShort(mdDate(d))}</small></button>`).join('')}</div>${list}</section>`;
}

function myBids(){const mt=myTeam();return mt?S.bids.filter(b=>b.round===cfg().round&&b.tid===mt.id):[]}
const POSL=["GK", "CB", "LB", "RB", "DMF", "CMF", "AMF", "LMF", "RMF", "LWF", "RWF", "SS", "CF"];
function pager(total,offset,size,action){
  if(total<=size)return '';
  return `<div class="pager" aria-label="��������垩�"><button class="ghost" data-act="${action}" data-id="${offset-size}" ${offset?'':'disabled'}>������磜��</button><span aria-live="polite">${offset+1}?${Math.min(total,offset+size)} / ${total.toLocaleString('el-GR')}</span><button class="ghost" data-act="${action}" data-id="${offset+size}" ${offset+size<total?'':'disabled'}>��棜��</button></div>`;
}
function pageResults(filter,offset,selector){
  filter.offset=Math.max(0,Number(offset)||0);
  render(true);
  $(selector)?.scrollIntoView({block:'center'});
  $(selector)?.focus({preventScroll:true});
}
function vMarket(){
  const mt=myTeam(),draft=cfg().phase!=='season',open=draft?!!cfg().biddingOpen:!!cfg().windowOpen;
  const f=S.mf,q=searchName(f.q);

  const free=S.fin?.free??mt?.budget??Infinity,n=v=>v===''||v==null?null:+v;
  const pmin=n(f.pmin),pmax=n(f.pmax),omin=n(f.omin),omax=n(f.omax);
  const advancedFilters=[
    f.g&&GNAME[f.g],f.pos,
    pmin!=null&&`���� � ${pmin.toLocaleString('el-GR')} ����. ?`,
    pmax!=null&&`���� � ${pmax.toLocaleString('el-GR')} ����. ?`,
    omin!=null&&`OVR � ${omin}`,omax!=null&&`OVR � ${omax}`
  ].filter(Boolean);
  const SL=shortSet();let rows=S.cat.filter(p=>{const o=ownerOf(p.id);
    if(p.marketAlternative&&!o&&!SL.has(p.id)&&!S.bids.some(b=>b.pid===p.id))return false;
    if(q&&!p.search.includes(q))return false;
    if(f.g&&grp(p.pos)!==f.g)return false;if(f.pos&&p.pos!==f.pos)return false;
    if(f.tier&&tierKey(p.price)!==f.tier)return false;
    if(pmin!=null&&euros(p.price)<pmin*1e6)return false;if(pmax!=null&&euros(p.price)>pmax*1e6)return false;
    if(omin!=null&&(p.maxRating??p.ovr)<omin)return false;if(omax!=null&&(p.maxRating??p.ovr)>omax)return false;
    if(f.av==='short'&&!SL.has(p.id))return false;if(f.av==='free'&&o)return false;if(f.av==='human'&&!(o&&!o.is_auto))return false;if(f.av==='auto'&&!(o&&o.is_auto))return false;if(f.av==='mine'&&!(o&&mt&&o.id===mt.id))return false;
    if(f.afford&&!o&&p.price>free)return false;return true});
  const so={ovr:(a,b)=>(b.maxRating??b.ovr)-(a.maxRating??a.ovr)||b.price-a.price,pdesc:(a,b)=>b.price-a.price||b.ovr-a.ovr,pasc:(a,b)=>a.price-b.price||b.ovr-a.ovr,value:(a,b)=>(b.ovr/b.price)-(a.ovr/a.price)||b.ovr-a.ovr,name:(a,b)=>a.name.localeCompare(b.name)}[f.sort]||null;
  if(so)rows=rows.sort(so);
  const offset=Math.min(f.offset||0,Math.max(0,Math.ceil(rows.length/60)-1)*60);
  const shown=rows.slice(offset,offset+60);
  const mb=myBids(),committed=mb.reduce((s,b)=>s+b.amt,0);
  const status=draft
    ? (open?`�稦� ${cfg().round} �������`:'������� �稦� ��������')
    : (open?'������� �����������':'������� �����������');
  const detail=draft?(open&&cfg().deadline?`���夜� ${cfg().deadline}`:''):windowText();
  const rules=draft
    ? `<p>� �������� ��� �����⤜� �����. ������ �� �ᤜ�� �� ${cfg().bidsPerRound||8} �������� ��� �稦. ����坜� � ����櫜�� ⚡��� ��������.</p><p>�� ������� ������嫘� 槦��� ⮜� ���⯜� ���櫜��. �� ⮦�� ���⯜� �� 因�, � ��填�� �����姫��. ���餜��� �椦 �� �����㩜�� ��� ��填�. �� �������� ��� �� ��柜�� �����ᝦ�� �� ����⩠�� budget.</p>`
    : '<p> � ����������� �夘� �������, ����᝜�� ���矜���� ��� ������ ����. ��� ��填� ᢢ�� ����暦� ������ �� ���墜�� ��櫘�� 梞 �� ����. �� �����㩜�� �� ������� �����������, �����ਜ嫘� ���������.</p>';
  const head=`<div class="market-status">${ico(open?'unlock':'lock')}<div><b>${status}</b>${detail&&!['�������','�������'].includes(detail)?`<small>${esc(detail)}</small>`:''}
    ${!draft&&!open?'<small>������ �� ���墜�� ��櫘�� �� �碢���.</small>':''}</div>
    ${helpBubble(draft?'����� ��������':'�� ���������� � �����������',rules,null,true)}</div>`;
  const bsim=bidSim(mt,mb),bidsBox=draft&&mt?`<div class="panel"><b>�� �������� ��� ���� �稦 ${cfg().round} (${mb.length}/${cfg().bidsPerRound||8}) � �礦�� ${exactMoney(committed)} ��� ${exactMoney(mt.budget)}</b>${mb.length?bsim.html:''}${mb.length?mb.map(b=>`<div class="row" style="justify-content:space-between"><span><span class="pos ${grp(pl(b.pid).pos)}">${esc(pl(b.pid).pos)}</span> ${esc(pl(b.pid).name)} � <b>${exactMoney(b.amt)}</b>${bsim.bad.has(b.pid)?' <span class="tag n" title="�� ����婜�� 梜� ��� �����竜���, ���� ��� �� ����㩜� ��� ����⣘���">? �������眠</span>':''}</span>${open?`<button class="ghost" data-act="unbid" data-id="${b.id}">���ਫ਼</button>`:''}</div>`).join(''):'<span class="muted small">���� �������� ��棘.</span>'}</div>`:'';
  const rowsH=f.view==='cards'?'':shown.map(p=>{const o=ownerOf(p.id),mine=mt&&o&&o.id===mt.id;let a='';
    if(mt&&open){
      if(draft&&!o){const ex=mb.find(b=>b.pid===p.id);a=`${euroInput('bid_'+p.id,ex?ex.amt:p.price,p.price)}<button data-act="bid" data-id="${p.id}">${ex?'������':'��������'}</button>`}
      else if(!draft&&!o)a=`<button data-act="buy" data-id="${p.id}">�����</button>`;
      }
    if(mt&&!draft&&o&&!mine)a+=`<button class="ghost" data-act="offer" data-id="${p.id}">��櫘��</button>`;
    return `<tr><td><span class="pos ${grp(p.pos)}">${esc(p.pos)}</span></td><td>${starBtn(p.id)}${cardImg(p,26,'thumb')}${plink(p.id)}</td><td class="num">${p.maxRating??p.ovr}${p.maxRating?' <small>MAX</small>':''}</td><td class="num">${leagueMoney(p.price)} ${tierTag(p.price)}</td><td>${o?`${tdot(o.id)}${tname(o.id)}`:'<span class="muted">���矜���</span>'}</td><td><div class="row">${a}</div></td></tr>`}).join('');
  return `<section class="card"><div class="context-heading market-help-heading"><h2>����� ������<button class="hbtn" data-act="help" data-id="tiers">? ����</button></h2></div>${head}${bidsBox}${shortPanel()}${S.offerFor?offerBox():''}
  <div class="filters">
   <input type="search" id="fq" placeholder="����㫞�� ��填�" value="${esc(f.q)}" aria-label="����㫞��">
   <div class="fchips">${[['','� �� �������圪'],...TIERS.map(t=>[t[0],t[1]])].map(([k,l])=>`<button class="fchip ${f.tier===k?'on':''} ${k?'t-'+k:''}" data-act="ftier" data-id="${k}">${l}</button>`).join('')}</div>
   <details class="market-filters" ${f.filters?'open':''}>
    <summary>�墫�� �⩞�, ���� ��� OVR${advancedFilters.length?`<span class="market-filter-summary">${advancedFilters.map(filter=>`<span>${esc(filter)}</span>`).join('')}</span>`:''}</summary>
   <div class="fgrid">
    <label>�餞<select id="fg"><option value="">�</option>${Object.keys(GNAME).map(g=>`<option value="${g}" ${f.g===g?'selected':''}>${GNAME[g]}</option>`).join('')}</select></label>
    <label>�⩞<select id="fpos"><option value="">�</option>${POSL.map(x=>`<option ${f.pos===x?'selected':''}>${x}</option>`).join('')}</select></label>
    <label>���� ��� (����. ?)<input id="fpmin" type="number" min="0" step="0.1" value="${esc(f.pmin)}" placeholder="�.�. 20"></label>
    <label>�� (����. ?)<input id="fpmax" type="number" min="0" step="0.1" value="${esc(f.pmax)}" placeholder="�.�. 80"></label>
    <label>OVR ���<input id="fomin" type="number" min="40" max="99" value="${esc(f.omin)}" placeholder="�.�. 75"></label>
    <label>��<input id="fomax" type="number" min="40" max="99" value="${esc(f.omax)}"></label>
   </div>
   </details>
   <div class="fgrid market-sort">
    <label>��������櫞��<select id="fav">${[['free','�椦 ���矜���'],['all','�'],['short','? �婫� ��������矞���'],['human','�� managers'],['auto','�� ���棘���� ����暦��'],['mine','�� ����� ���']].map(([v,l])=>`<option value="${v}" ${f.av===v?'selected':''}>${l}</option>`).join('')}</select></label>
    <label>�����棞��<select id="fsort">${[['ovr','OVR '],['pdesc','���� '],['pasc','���� '],['value','��� ��� �� �����'],['name','��']].map(([v,l])=>`<option value="${v}" ${f.sort===v?'selected':''}>${l}</option>`).join('')}</select></label>
   </div>
   <div class="row" style="justify-content:space-between">${mt?`<label class="small"><input type="checkbox" id="faff" ${f.afford?'checked':''}> �椦 橦� ��ᤜ ��� ����⩠�� budget ��� (${exactMoney(free)})</label>`:'<span></span>'}
    <span class="row" style="gap:6px"><button class="ghost sm ${f.view==='list'?'on':''}" aria-pressed="${f.view==='list'}" data-act="fview" data-id="list">�婫�</button><button class="ghost sm ${f.view==='cards'?'on':''}" aria-pressed="${f.view==='cards'}" data-act="fview" data-id="cards">�ᨫ��</button><button class="ghost sm" data-act="freset">���������</button></span></div>
  </div>
  ${S.cat.length?`<p class="small muted">${rows.length.toLocaleString('el-GR')} ��填��${rows.length>shown.length?` � ��⧜�� ${offset+1}?${offset+shown.length}`:''}. �� �������� ������坦���� �� ����, ��� 1.000 ?. 1 GP = 1.000 ?.</p>${!rows.length?'<div class="market-empty" role="status"><b>��� ��⟞��� ��填��</b><span>���壘�� ����������� ����㫞�� � ���ᨠ�� �� �墫��.</span><button class="ghost" data-act="freset">��������� �墫��</button></div>':f.view==='cards'?`<div class="cgrid">${shown.map(p=>`<div class="cwrap"><button class="cbtn" data-act="pinfo" data-id="${esc(p.id)}" aria-label="${esc(p.name)}">${efelCard(p.id,150)}</button>${starBtn(p.id)}</div>`).join('')}</div>`:`<table class="mk"><thead><tr><th>�⩞</th><th>��填��</th><th class="num">OVR</th><th class="num">��� EFEL</th><th>��ᛘ</th><th></th></tr></thead><tbody>${rowsH}</tbody></table>`}${pager(rows.length,offset,60,'fpage')}`:'<p class="empty">� ���ᢦ��� �夘� ᛜ���.</p>'}</section>`;
}
function offerBox(){
  const p=pl(S.offerFor),o=ownerOf(p.id),mt=myTeam();if(!o||!mt)return '';
  return `<div class="panel" id="offerBox"><b>��櫘�� ���� ${esc(o.name)} ��� ��� ${esc(p.name)}</b>
  <label class="small">�������� (?)<br>${euroInput('ogp',p.price)}<output class="gp-preview" for="ogp">${euroLabel(p.price)}</output></label>
  <label class="small">��� ��填� �� ��������� (�����������)<br><select id="oswap"><option value="">���⤘�</option>${(mt.roster||[]).map(r=>`<option value="${r.pid}">${esc(pl(r.pid).pos)} � ${esc(pl(r.pid).name)}</option>`).join('')}</select></label>
  <div class="row"><button data-act="sendOffer">�������� ��櫘���</button><button class="ghost" data-act="closeOffer">ꡬ��</button></div></div>`;
}

function vTeams(){
  if(!S.teams.length)return leagueBar()+'<section class="card empty">��� ⮦�� ������������ ��ᛜ� ��棘.</section>';
  const mt=myTeam(),table=standings();
  return leagueBar()+`<section class="team-directory-intro"><h1>��ᛜ�</h1></section><div class="teams">${[...S.teams].sort((a,b)=>a.order-b.order).map(t=>{const ros=t.roster||[],rank=table.findIndex(row=>row.id===t.id),record=table[rank];
    const by={GK:[],DEF:[],MID:[],FWD:[]};for(const r of ros)by[grp(pl(r.pid).pos)].push(r);
    const mgr=t.is_auto?'<span class="tag">���棘��� �碢����</span>':t.manager?mgrLine(t.manager):'<span class="tag t">�ᮤ�� manager</span>';
    return `<section class="card tcard ${mt&&mt.id===t.id?'is-mine':''}" style="--c:${esc(t.color)}"><h2><span>${crest(t,56)} ${esc(t.name)}</span><button class="ghost" style="min-height:32px;padding:0 10px;font-size:13px" data-act="tinfo" data-id="${t.id}">����� </button></h2><div class="team-manager">${mt&&mt.id===t.id?'<span class="team-mine">� ��ᛘ ���</span>':''}${t.is_auto?'':t.manager?'<span>���������</span>':''}${mgr}</div>
    <div class="team-record"><div><b>${rank>=0?rank+1:'?'}</b><span>�⩞</span></div><div><b>${record?.pts??'?'}</b><span>������</span></div><div><b>${ros.length}/${MAXR}</b><span>��填��</span></div></div>
    <div class="team-budget"><span>Budget</span><b>${exactMoney(t.budget)}</b></div>
    ${!t.is_auto&&!t.manager&&S.me&&!mt?`<button data-act="claim" data-id="${t.id}">��ᢘ�� ���� ��� ��ᛘ</button>`:''}
    ${ros.length?`<details><summary>��� �橫�� <span>${ros.length} ${ros.length===1?'��填��':'��填��'}</span></summary>${mt&&mt.id===t.id?`<p class="small muted" style="margin:6px 0">�᫘ ⤘� ��填� ��� ����梘��, �����ਫ਼ � ����⩣����. ${cfg().windowOpen?'� ����������� �夘� �������.':'��������穜�� �夦���� �椦 �� ������� ����������� ('+windowText()+').'}</p>`:''}<div class="ros">${Object.keys(by).map(g=>by[g].length?`<div class="team-roster-zone">${GNAME[g]} <span>${by[g].length}</span></div>`+by[g].sort((a,b)=>pl(b.pid).ovr-pl(a.pid).ovr).map(r=>`<div class="team-roster-player"><span>${faceImg(pl(r.pid),32)} <span class="pos ${g}">${esc(pl(r.pid).pos)}</span> ${plink(r.pid)} <span class="muted">${pl(r.pid).ovr}</span> ${mt&&mt.id===t.id?actChip(r)+contractChip(r):''}</span><span class="row" style="gap:6px"><span class="muted num" title="���� ��桫����">��桫��� ${exactMoney(r.paid)}</span></span></div>`).join(''):'').join('')}</div></details>`:''}
    </section>`}).join('')}</div>`;
}

function offerValid(o){const tgt=ownerOf(o.pid);if(!tgt||tgt.id!==o.to)return false;if(o.swap){const s=ownerOf(o.swap);if(!s||s.id!==o.from)return false}return true}
function offerTerms(o){return [o.gp?exactMoney(o.gp):'',o.swap?esc(pl(o.swap).name)+' (���������)':''].filter(Boolean).join(' + ')||'0 ?'}
const left=ts=>{const h=(Date.parse(ts)-Date.now())/36e5;return h<=0?'�㚜� �騘':h<1?'�㚜� �� '+Math.max(1,Math.round(h*60))+'?':h<48?'�㚜� �� '+Math.round(h)+' 騜�':'�㚜� '+fmtDT(ts)};
const clubChip=id=>{const t=team(id);return t?`<button class="clubchip" data-act="tinfo" data-id="${esc(id)}" title="${esc(t.name)}">${crest(t,30)}<span>${esc(t.name)}</span>${t.is_auto?'<small>���棘���</small>':''}</button>`:'?'};
function offerThread(o){const mt=myTeam(),h=o.hist||[];if(h.length<2)return '';
  return `<div class="chat">${h.map((x,i)=>{const by=sid(x.by),me=mt&&by===mt.id;return `<div class="bub ${me?'me':''}">${crest(team(by),18)}<div><b>${[x.gp?exactMoney(x.gp):'',x.swap?esc(pl(spid(x.swap)).name):''].filter(Boolean).join(' + ')||'?'}</b>${i===0?' <span class="muted">��髞 ��櫘��</span>':''}${x.note?`<div>${esc(x.note)}</div>`:''}<small>${me?'���':esc(team(by)?.abbr||'')} � ${ago(Date.parse(x.ts))}</small></div></div>`}).join('')}</div>`}
const DEALST={turn:['�� �����⤜�','t'],wait:['�����⤜�� ��ᤫ���','w'],agreed:['���������','a'],done:['�������韞��','d'],rejected:['�����孟���','x'],expired:['뢞��','x'],invalid:['����韞��','x'],cancelled:['����稟���','x']};
function dealCard(o,acts){const mt=myTeam(),p=pl(o.pid),st=o.status==='open'?(mt&&o.turn===mt.id?'turn':'wait'):o.status,[lab,cls]=DEALST[st]||[o.status,'x'],maxR=cfg().counterRounds||4;
  const buyer=mt&&o.from===mt.id,seller=mt&&o.to===mt.id;
  const who=buyer?`�⢜�� ��� ${plink(o.pid)} ��� ${tlink(o.to)}`:seller?`� ${tlink(o.from)} �⢜� ��� ${plink(o.pid)} ���`:`� ${tlink(o.from)} �⢜� ��� ${plink(o.pid)} ��� ${tlink(o.to)}`;
  return `<article class="deal s-${cls}"><button class="dl-card cbtn" data-act="pinfo" data-id="${esc(o.pid)}" aria-label="${esc(p.name)}">${efelCard(o.pid,108)}</button>
   <div class="dl-body"><div class="dl-top"><span class="ribbon r-${cls}">${lab}</span>${o.status==='open'&&o.round>1?`<span class="tag">�稦� ${o.round}/${maxR}</span>`:''}${o.status==='open'&&o.expires?`<span class="small muted">? ${left(o.expires)}</span>`:''}${o.status!=='open'?`<span class="small muted">${ago(o.ts)}</span>`:''}</div>
    <div class="dl-who">${who}</div>
    <div class="dl-route">${clubChip(o.to)}<span class="dl-arrow" aria-hidden="true">?</span>${clubChip(o.from)}</div>
    <div class="dl-fee"><span class="fee">${o.gp?leagueMoney(o.gp):'���������'}</span>${o.swap?`<span class="swap">+ ${faceImg(pl(o.swap),26)} ${plink(o.swap)} <small>${pl(o.swap).ovr} � ���������</small></span>`:''}<span class="small muted">������ ���� ${exactMoney(p.price)}</span></div>
    ${o.note&&(o.hist||[]).length<2?`<div class="quote">?${esc(o.note)}?</div>`:''}
    ${o.status==='agreed'?`<div class="note small">�����㩘��. � ��������� �������餜��� ���棘�� �� �� ᤦ���� ��� ����������� (${windowText()}). �� ��㣘�� ��� �������� �⤦�� �������⤘ � �櫜.</div>`:''}
    ${offerThread(o)}
    ${acts?`<div class="row dl-acts">${acts}</div>`:''}</div></article>`}
function tTile(x){const p=pl(x.pid);return `<div class="ttile"><button class="cbtn" data-act="pinfo" data-id="${esc(x.pid)}" aria-label="${esc(p.name)}">${faceImg(p,46)}</button><div class="tt-b"><div>${plink(x.pid)} <span class="muted small">${esc(p.pos)} � ${p.ovr}</span></div>
  <div class="tt-r">${x.from?`<button class="lnk" data-act="tinfo" data-id="${esc(x.from)}" title="${esc(team(x.from)?.name||'')}">${crest(team(x.from),20)}</button>`:'<span class="tag">���矜���</span>'}<span class="dl-arrow">?</span><button class="lnk" data-act="tinfo" data-id="${esc(x.to)}">${crest(team(x.to),20)} ${tname(x.to)}</button></div></div>
  <div class="tt-f"><b>${x.v?exactMoney(x.v):'���������'}</b><small>${x.lab} � ${ago(x.ts)}</small></div></div>`}
function worldMoves(){const out=[];for(const n of S.news){
  if(n.type==='transfer')out.push({pid:n.pid,from:n.from,to:n.to,v:n.gp,ts:n.ts,lab:n.swap?'���������':'���������'});
  else if(n.type==='agreed')out.push({pid:n.pid,from:n.from,to:n.to,v:n.gp,ts:n.ts,lab:'���������'});
  else if(n.type==='buy')out.push({pid:n.pid,from:null,to:n.tid,v:n.price,ts:n.ts,lab:'����� ���矜���'});
  else if(n.type==='round')for(const i of n.items)out.push({pid:i[1],from:null,to:i[0],v:i[2],ts:n.ts,lab:'�稦� '+n.round})}
  return out}
/* ---------- actions (梜� ������ ��� ��� server) ---------- */
const TERMS='<p class="small" style="margin:8px 0 0;color:#ffd766">� ��������� �夘� ��������. �� ��㣘�� ��� �� ������ᚣ��� ��� ������⭦���� �� ��� ������ �� �����㩜�� ��� �ᨫ� ��� eFootball.</p>';
const A={
  async login(){const {error}=await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}});if(error)toast(error.message)},
  async logout(){await sb.auth.signOut();location.reload()},
  async claim(id){await w(()=>rpc('efel_claim_club',{p_club:+id}),'���� 㨟�� ���� �碢���!')},
  bid(pid){const mt=myTeam(),p=pl(pid),eur=readEuros('bid_'+pid);
    if(eur===null)return;const amt=eur/EUR_PER_UNIT;
    if(amt<p.price)return toast('� ��ᮠ��� �������� �夘� '+exactMoney(p.price));
    const f=S.fin||{};const other=(f.in_bids||0)-((myBids().find(b=>b.pid===pid)||{}).amt||0);
    ask({title:'����� ��������',pid,label:'����⩠�� ��㣘��',before:(f.free??mt.budget)+((myBids().find(b=>b.pid===pid)||{}).amt||0),after:(f.free??mt.budget)+((myBids().find(b=>b.pid===pid)||{}).amt||0)-amt,
      note:`�����⨜�� <b>${exactMoney(amt)}</b>. ���餜��� �椦 �� ����婜�� ��� ��填� ��� ���婠�� ��� �稦�${cfg().deadline?' ('+esc(cfg().deadline)+')':''}.${TERMS}`,ok:'�����騞�� ��������',
      run:async()=>{if(await w(()=>rpc('efel_place_bid_eur',{p_player:npid(pid),p_eur:eur})))toastAct('� �������� ������㟞�� �����','���娜��',()=>w(()=>rpc('efel_cancel_bid',{p_player:npid(pid)}),'� �������� �����⟞��'))}})},
  async unbid(id){const b=S.bids.find(x=>x.id===id);if(b)await w(()=>rpc('efel_cancel_bid',{p_player:npid(b.pid)}),'� �������� ����韞��')},
  buy(pid){const p=pl(pid),f=S.fin,valid=n=>n!=null&&Number.isFinite(Number(n));
    const before=valid(f?.free)?Number(f.free):null,complete=f&&[f.free,f.reserve,f.reserve_to,f.roster].every(valid);
    const slots=complete?Math.max(0,Number(f.reserve_to)-Number(f.roster)):0;
    const released=complete&&slots?Math.max(0,Number(f.reserve))/slots:0;
    const after=complete?before-p.price+released:null;
    ask({title:'����� ��填�',pid,label:'����⩠�� ��㣘��',before,after,
      note:`���� <b>${exactMoney(p.price)}</b>. ${complete?'�� ��梦��� ���� �夘� ����������.':'� ��������槞�� ��� �����姦� ���� ��� ����� ��� �夘� ����⩠��.'} � ��填�� ���夜� ��� �橫�� ��� �� ?������� ��������垩��?: ⮜�� ${cfg().activationHours||72} 騜� �� ��������驜�� 櫠 ⮜�� ��� �ᨫ� ��� eFootball.${TERMS}`,ok:'��������ਫ਼ �����',
      run:()=>w(()=>rpc('efel_buy_free',{p_player:npid(pid)}),'� '+p.name+' �夘� ���� ���')})},
  release(pid){const mt=myTeam(),r=(mt.roster||[]).find(x=>x.pid===pid);if(!r)return;const refund=Math.floor(r.paid/2000)*1000;
    ask({title:'����⩣���� ��填�',pid,before:mt.budget,after:mt.budget+refund,note:`��娤��� ��� �� ���� ��� �� ${exactMoney(r.paid)} ��� ���ੜ� ��� � ��填�� �夜��� ���矜���.`,ok:'����⩣����',warn:1,
      run:()=>w(()=>rpc('efel_release',{p_player:npid(pid)}),'��������竞��')})},
  offer(pid){closeM();if(location.hash!=='#market'){S._keep=pid;location.hash='#market'}S.offerFor=pid;S.mf.av='all';render(true);$('#offerBox')?.scrollIntoView({behavior:'smooth',block:'center'})},
  ftier(k){S.mf.tier=k||'';S.mf.offset=0;render(true)},
  fview(v){S.mf.view=v;render(true)},
  retryLoad(){return loadAll()},
  fpage(i){pageResults(S.mf,i,'#fq')},
  freset(){S.mf={...S.mf,q:'',g:'',pos:'',tier:'',pmin:'',pmax:'',omin:'',omax:'',av:'free',sort:'ovr',afford:false,offset:0};render(true)},
  closeOffer(){S.offerFor=null;render(true)},
  sendOffer(){const mt=myTeam(),pid=S.offerFor,o=ownerOf(pid),eur=readEuros('ogp'),swap=$('#oswap').value||null;
    if(!o||eur===null)return;const g=eur/EUR_PER_UNIT;if(!g&&!swap)return toast('�ᢜ ���� � ��填� �� ���������');
    ask({title:'��櫘�� ���������',pid,before:mt.budget,after:mt.budget-g,label:'Budget �� �� ������',
      note:`��⢤��� ���� ${esc(o.name)}: <b>${[g?exactMoney(g):'',swap?esc(pl(swap).name):''].filter(Boolean).join(' + ')}</b>. �� ��㣘�� �����禤��� 橦 � ��櫘�� �夘� ������� ��� �㚜� �� 72 騜�.${cfg().windowOpen?'':' � ����������� �夘� �������: �� �����㩜��, � ��������� �������餜��� �� �� ᤦ���� ���.'}${TERMS}`,ok:'�������� ��櫘���',
      run:()=>w(async()=>{await rpc('efel_make_offer_eur',{p_player:npid(pid),p_eur:eur,p_swap:npid(swap)});S.offerFor=null},'� ��櫘�� ��ᢟ���')})},
  counter(id){const o=S.offers.find(x=>x.id===id);if(!o)return;const mt=myTeam(),buyer=o.from===mt.id,B=team(o.from);
    openM(`<div class="box"><div class="bh">������櫘��</div>${pcardHTML(o.pid)}<p class="small">�騘: <b>${offerTerms(o)}</b>${buyer?'':` ��� ��� ${tname(o.from)}`}. �稦� ${o.round}/${cfg().counterRounds||4}.</p>
     <label class="small">������櫘�� (?)<br>${euroInput('cgp',o.gp)}<output class="gp-preview" for="cgp">${euroLabel(o.gp)}</output></label>
     <label class="small">��填�� ��������� ��� ${buyer?'�⤘':'��� '+esc(B.name)} (�����������)<br><select id="cswap"><option value="">���⤘�</option>${(B.roster||[]).map(r=>pl(r.pid)).sort((a,b)=>b.ovr-a.ovr).map(p=>`<option value="${p.id}" ${o.swap===p.id?'selected':''}>${esc(p.pos)} � ${esc(p.name)} � ${p.ovr}</option>`).join('')}</select></label>
     <label class="small">�㤬�� (�����������)<br><input id="cnote" maxlength="200" placeholder="${buyer?'�.�. �������� ��� ��櫘��':'�.�. ��� ��� ��� ������, ����� �嚦 �������'}"></label>
     <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="ghost" data-act="closeM">ꡬ��</button><button data-act="sendCounter" data-id="${id}">�������� ������櫘���</button></div></div>`)},
  async sendCounter(id){const eur=readEuros('cgp'),sw=$('#cswap').value||null,nt=$('#cnote').value;if(eur===null)return;if(!eur&&!sw)return toast('�ᢜ ���� � ��填� �� ���������');closeM();
    await w(()=>rpc('efel_counter_offer_eur',{p_offer:+id,p_eur:eur,p_swap:npid(sw),p_note:nt}),'� ������櫘�� ��ᢟ���')},
  slotEdit(id){leagueTimeForm(id)},
  async sendSlots(id){const time=readFutureTime('league-time');if(!time)return;
    await submitCalendar(()=>rpc('efel_calendar_propose',{p_match:+id,p_time:time,p_note:$('#league-note').value.trim()}),'� ��櫘�� ��ᢟ���')},
  async pickSlot(v){const [id,t]=v.split('|');await submitCalendar(()=>rpc('efel_pick_slot',{p_match:+id,p_time:t}),'� 騘 �����㟞��!')},
  renew(v){const [pid,n]=v.split('|'),p=pl(pid),cost=Math.ceil(p.price*(cfg().renewPct||30)/100*(+n)/1000)*1000,mt=myTeam(),f=S.fin||{};
    ask({title:'�����ਫ਼ �������妬',pid,before:f.free??mt.budget,after:(f.free??mt.budget)-cost,label:'����⩠�� ��㣘��',note:`�����餜�� ��� <b>${esc(p.name)}</b> ��� ${n} ${+n>1?'����':'����'} �� �橫�� <b>${exactMoney(cost)}</b>.`,ok:'�����ਫ਼',
      run:()=>w(()=>rpc('efel_renew',{p_player:npid(pid),p_seasons:+n}),'�� ����梘�� �����韞��')})},
  profile(){const p=S.prof?.[S.me]||{};openM(`<div class="box"><div class="bh">�� ����� ���</div>
    <div class="row" style="gap:14px;align-items:center;margin-bottom:10px">${avatar(S.me,72)}<div><label class="ghost-file"><input type="file" id="avf" accept="image/png,image/jpeg,image/webp" hidden><span class="btnlike">��♘�� �૦�����</span></label><div class="small muted" style="margin-top:6px">�� ��� ����ᩜ��, �⤜� � �૦����� ��� Google ���.</div></div></div>
    <label class="small">�� ��� ��⧦�� �� ᢢ��<br><input id="pf_n" maxlength="40" value="${esc(p.display_name||'')}"></label>
    <label class="small">�� ��� eFootball<br><input id="pf_e" maxlength="40" value="${esc(p.efootball_name||'')}"></label>
    <label class="small">�����樣�<br><select id="pf_p"><option value="">?</option><option value="console" ${p.platform==='console'?'selected':''}>����梘</option><option value="mobile" ${p.platform==='mobile'?'selected':''}>������</option></select></label>
    <label class="small">��������� (����� ��� �⢞ ��� �嚡��)<br><input id="pf_c" maxlength="80" value="${esc(p.contact||'')}" placeholder="�.�. Discord: billy#1234"></label>
    <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="ghost" data-act="logout2" style="margin-right:auto">륦���</button><button class="ghost" data-act="closeM">ꡬ��</button><button data-act="saveProfile">����㡜���</button></div></div>`)},
  async saveProfile(){const v=id=>$(id)?.value||'';const a=[v('#pf_n'),v('#pf_e'),v('#pf_p'),v('#pf_c')];closeM();
    await w(()=>rpc('efel_update_profile',{p_name:a[0],p_efname:a[1],p_platform:a[2],p_contact:a[3],p_avatar:null}),'�� ����� �������竞��')},
  accept(id){const of=S.offers.find(o=>o.id===id);if(!of)return;const mt=myTeam();if(of.from===mt.id){const f=S.fin||{};
    return ask({title:'������� ��',pid:of.pid,label:'Budget',before:mt.budget,after:mt.budget-of.gp,note:`����᝜�� ��� <b>${esc(pl(of.pid).name)}</b> ��� ��� ${tname(of.to)} ��� <b>${offerTerms(of)}</b>.${TERMS}`,ok:'�������',
      run:()=>w(()=>rpc('efel_respond_offer',{p_offer:+id,p_accept:true,p_terms:true}),cfg().windowOpen?'� ��������� �������韞��!':'���������! �������餜��� �� �� ᤦ���� ��� �����������')})}
    const T=team(of.to);
    ask({title:'������� ��櫘���',pid:of.pid,before:T.budget,after:T.budget+of.gp,note:`�夜�� ��� <b>${esc(pl(of.pid).name)}</b> ���� ${tname(of.from)} ��� ��娤��� <b>${[of.gp?exactMoney(of.gp):'',of.swap?esc(pl(of.swap).name):''].filter(Boolean).join(' + ')}</b>.${of.swap?TERMS:''}`,ok:'�������',
      run:()=>w(()=>rpc('efel_respond_offer',{p_offer:+id,p_accept:true,p_terms:true}),cfg().windowOpen?'� ��������� �������韞��!':'���������! �������餜��� �� �� ᤦ���� ��� �����������')})},
  async reject(id){const o=S.offers.find(x=>x.id===id);await w(()=>rpc('efel_respond_offer',{p_offer:+id,p_accept:false,p_terms:false}),o&&o.from===myTeam()?.id?'� ��櫘�� ����稟���':'�����孟���')},
  async cancel(id){await w(()=>rpc('efel_cancel_offer',{p_offer:+id}),'����稟���')},
  async go(){const f=S.pend;S.pend=null;closeM();if(f)await f()},
  closeM(){closeM()},
  pinfo(pid){openM(playerHTML(pid))},
  tinfo(id){openM(teamHTML(id))},
  mcard(id){openM(matchHTML(id))},
  gomd(id){const m=S.allMatches.find(x=>x.id===id);closeM();if(m){S.lg=m.league_id;applyLeague();S.md=m.md}location.hash='#matches';render(true)},
  league(id){S.lg=id;applyLeague();S.md=null;S.calM=null;render(true)},
  slot(i){i=+i;const L=S.lu;if(!L)return;const s=S.sel;
    if(!s)S.sel={k:'x',i};else if(s.k==='x'){if(s.i!==i){const t=L.xi[i];L.xi[i]=L.xi[s.i];L.xi[s.i]=t;L.dirty=1}S.sel=null}else{L.xi[i]=s.pid;L.dirty=1;S.sel=null}render(true)},
  bench(pid){const L=S.lu;if(!L)return;const s=S.sel;
    if(s&&s.k==='x'){L.xi[s.i]=pid;L.dirty=1;S.sel=null}else S.sel=s&&s.k==='b'&&s.pid===pid?null:{k:'b',pid};render(true)},
  autoLU(){const mt=myTeam();S.lu={f:S.lu.f,xi:autoXI(mt,S.lu.f),dirty:1,t:mt.id};S.sel=null;render(true)},
  async saveLU(){const L=S.lu;await w(async()=>{await rpc('efel_save_lineup',{p_f:L.f,p_xi:L.xi.map(npid)});L.dirty=0},'� �����ᛘ �������竞��')},
  md(_,el){S.md=+el.dataset.md;render(true)},
  async report(id){const hs=$('#hs_'+id).value,as=$('#as_'+id).value;if(hs===''||as==='')return toast('������ੜ ��� �� �� ����');
    const m=S.allMatches.find(x=>x.id===id),mt=myTeam(),mine=mt&&(m.home===mt.id||m.away===mt.id),file=$('#pr_'+id)?.files?.[0];
    if(S.owner&&!mine)return w(()=>rpc('efel_admin_set_score',{p_match:+id,p_hg:+hs,p_ag:+as}),'������㟞��');
    await w(async()=>{await rpc('efel_report_score',{p_match:+id,p_hg:+hs,p_ag:+as});
      if(file){if(file.size>4e6)return toast('�� ���� ��ᢟ���, ���� � ���椘 ������� �� 4MB');const path=`${S.me}/m${id}-${Date.now()}.${file.type.split('/')[1]||'jpg'}`;
        const {error}=await sb.storage.from('proofs').upload(path,file,{contentType:file.type});if(!error)await rpc('efel_attach_proof',{p_match:+id,p_url:sb.storage.from('proofs').getPublicUrl(path).data.publicUrl})}},file?'�� ���� ��� �� screenshot ��ᢟ���� ���� ���姘��':'��ᢟ��� ���� ���姘�� ��� ��������ਫ਼')},
  stp(v){const [id,d]=v.split('|'),i=$('#'+id);if(!i)return;i.value=Math.max(0,Math.min(30,(+i.value||0)+(+d)))},
  star(pid){const s=shortSet();if(s.has(pid))s.delete(pid);else s.add(pid);LS.set('short_'+S.me,[...s]);const on=s.has(pid);toast(on?'? ��� �婫� ��������矞���':'��㡜 ��� �� �婫�');const button=$('#mb .player-detail [data-act=star]');if(button&&button.dataset.id===pid)updateStarButton(button,on);render(true)},
  cmp(pid){if(S.cmpA===pid){S.cmpA=null;openM(playerHTML(pid));return}if(S.cmpA&&S.cmpA!==pid){const a=S.cmpA;S.cmpA=null;openM(compareHTML(a,pid));return}S.cmpA=pid;closeM();toast('ꤦ��� ⤘� ��竜�� ��填� ��� �᫘ ?�皡����?')},
  trTab(k){S.trTab=k;render(true);$(`#transfer-view-${k}`)?.focus({preventScroll:true})},trWorld(k){S.trWorld=k;render(true)},
  help(k){const H={offers:['�� ���������� �� ����ᩜ��','<ul><li>��⢤��� ��櫘�� �� ��㣘��, ��填� �� ��������� � ��� �� ��.</li><li>� ᢢ�� �碢���� �⮜���, �����姫�� � �ᤜ� <b>������櫘��</b>. �� ����� �� ��⧜�� ��� ?�� �����⤦��? / ?�� �������?.</li><li>�� ������� ����������� � ������ �������餜��� ����. �� ������� �夜��� <b>���������</b> ��� �������餜��� �椞 ��� �� �� ᤦ����.</li><li>�� ���棘��� �碢���� ������� �⩘ �� 15 �����: ����� ���姦� 15% ��� ��� ��� ���, ��� � �������� �����夦�� �� 30%.</li></ul>'],
    tiers:['��� ��填�','<p>� ���� EFEL �夘� � ��⮦��� ������ ��� ��� �嚡�� �� ����. �� �������� ������ �� �夘� �����������.</p><p>� ������ ���� �夘� � ���� ��� Standard �ᨫ�� �� GP, �� 1 GP = 1.000 ?. �� �������� ������� ��� ���� ��� ������ �� �夘� ����櫜���. ��� �����因 ����餜�� �ᤫ� �� 因� GP.</p>'],
    reserve:['��柜�� �橫��','<p>� �嚡� ����� '+exactMoney(MINP)+' ��� �ៜ ���� �⩞ � ���� '+(cfg().reserveTo||SQT)+' ��填��, 驫� ����� �� �� ��夜� ��� �� ������ �� ���婜� �橫��.  ���坜�� �� �橫��, �� ��柜�� �����夜�.</p>'],
    activation:['��������垩� �ᨫ��','<p>���� ��� �ៜ ��桫��� ���餜�� �⩘ �� '+(cfg().activationHours||72)+' 騜� 櫠 ⮜�� ��� �ᨫ� ��� eFootball. �⮨� �� ������������� ��� ������ �� ��奜�� ��ᢜ�� ᢢ�� ������ ��填� ��� �� �橫�� ���. ��� �����埜��� ���棘�� ����������᫞�.</p>']}[k];if(!H)return;
    openM(`<div class="box help-detail"><div class="bh">${H[0]}</div>${H[1]}<div class="row" style="justify-content:flex-end"><button data-act="closeM">���ᢘ��</button></div></div>`)},
  shareRes(id){shareResult(id)},shareSign(pid){shareSign(pid)},
  onbGo(k){onboarding(k)},onbEnd(){closeM()},
  rq(){},mgr(uid){openM(mgrCard(uid))},clubTab(k){S.clubTab=k;render(true);$(`#club-tab-${k}`)?.focus({preventScroll:true})},
  async confirm(id){await w(()=>rpc('efel_confirm_score',{p_match:+id}),'�� ����⢜��� ��㡜 ��� ���������')},
  async dispute(id){await w(()=>rpc('efel_dispute_score',{p_match:+id}),'�����韞�� ������. ���驫� ���� �� �੫� ����.')},
  async reopen(id){await w(()=>rpc('efel_admin_reopen',{p_match:+id}),'� ��餘� ᤦ��� ���� ��� �� ��㣘�� �����⟞���')},
  async proposeTime(id){const v=$('#tp_'+id)?.value;if(!v)return toast('��ᢜ�� �⨘ ��� 騘');await w(()=>rpc('efel_propose_time',{p_match:+id,p_time:new Date(v).toISOString()}),'� ��櫘�� 騘� ��ᢟ���')},
  async acceptTime(id){await w(()=>rpc('efel_accept_time',{p_match:+id}),'� 騘 �����㟞��')},
  actConfirm(pid){const p=pl(pid);openM(`<div class="box"><div class="bh">��������垩� �ᨫ��</div>${pcardHTML(pid)}
    <label class="row" style="align-items:flex-start;gap:10px;margin:10px 0"><input type="checkbox" id="actTerms" style="min-height:auto;margin-top:4px"><span>����� 櫠 �� ��� �ᨫ� <b>${esc(p.name)}</b> (standard) ���� ���������� ��� ��� eFootball.</span></label>
    <div class="row" style="justify-content:flex-end"><button class="ghost" data-act="closeM">ꡬ��</button><button data-act="actDo" data-id="${esc(pid)}">��������垩�</button></div></div>`)},
  async actDo(pid){if(!$('#actTerms')?.checked)return toast('��⡘�� �� ��ਫ਼');closeM();await w(()=>rpc('efel_confirm_activation',{p_player:npid(pid),p_terms:true}),'� ��填�� ���������㟞��')},
  async actUnable(pid){await w(()=>rpc('efel_declare_unable',{p_player:npid(pid)}),'������᭞��. ��墜�� ᢢ�� ������ ��填� ��� �� �橫�� ���.')},
  async leaveClub(){const mt=myTeam();if(!mt)return;await w(()=>rpc('efel_end_manager',{p_club:+mt.id,p_reason:'����騞��'}),'����騞���. � �碢���� �����坜� ��� �����⤜� �� manager.')},
  calNav(d){const m=S.calM||new Date();S.calM=new Date(Date.UTC(m.getUTCFullYear(),m.getUTCMonth()+(+d),1,12));render(true)},
  calday(md){md=+md;const ms=S.matches.filter(m=>m.md===md);openM(`<div class="box"><div class="bh">${md}� ��ठ�����<small>${fmtD(mdDate(md))}</small></div>${ms.map(m=>`<div class="match"><div class="h">${tlink(m.home)} ${tdot(m.home)}</div><div class="score">${m.status==='final'||m.status==='reported'?`${m.hs} - ${m.as}`:'?'}</div><div class="a">${tdot(m.away)}${tlink(m.away)}</div><div class="mact">${m.status==='reported'?'<span class="small muted">�����⤜� ��������ਫ਼</span>':''}<button class="ghost" data-act="mcard" data-id="${m.id}">����⢘</button></div></div>`).join('')}</div>`)},
  /* ������ਫ਼ */
  async setupWorld(){await w(()=>rpc('efel_setup_world'),'� �橣�� ��������㟞��: 3 �嚡��, 24 �碢����')},
  async saveCfg(){
    const amounts=['a_budget','a_wb','a_db'].map(readEuros);
    if(amounts.includes(null))return;
    const prizes=$('#a_pz').value.trim().split(/[,\s]+/).filter(Boolean).map(Number);
    if(!prizes.every(validEuros))return toast('�ៜ ⧘��� ��⧜� �� �夘� �������᩠� �� 1.000 ?.');
    const set=(k,v)=>rpc('efel_set_config',{p_key:k,p_value:v});await w(async()=>{
      await set('budget',amounts[0]/EUR_PER_UNIT);await set('win_bonus',amounts[1]/EUR_PER_UNIT);await set('draw_bonus',amounts[2]/EUR_PER_UNIT);
      await set('prizes',prizes.map(v=>v/EUR_PER_UNIT));await set('bids_per_round',+$('#a_bpr').value);
      await set('season_start',$('#a_ss').value);await set('md_every_days',+$('#a_me').value);await set('phase',$('#a_phase').value);
      if(!!cfg().windowOpen!==$('#a_wo').checked)await set('window_open',$('#a_wo').checked)},'�������竞��')},
  async openRound(){const v=$('#a_rc').value;if(!v)return toast('�ᢜ ��������� �㥞�');await w(()=>rpc('efel_open_round',{p_closes:new Date(v).toISOString()}),'� �稦� ᤦ���')},
  async resolve(){await w(async()=>{const n=await rpc('efel_close_round');toast(`� �稦� ⡢����: ${n} ���������`)})},
  async sim(n){const hum=$('#simHuman')?.checked!==false;S.simHuman=hum;let k=+n;if(n==='half'){const open=S.allMatches.filter(m=>m.status!=='final').map(m=>m.md),done=Math.min(...(open.length?open:[1]))-1,tot=Math.max(...S.allMatches.map(m=>m.md));k=Math.max(1,Math.ceil(tot/2)-done)}
    await w(async()=>{const r=await rpc('efel_admin_sim',{p_mds:k,p_human:hum});toast(`��宫���� ${r.simulated} ��餜� � ${r.market} ���㩜�� �����`)})},
  async resetResults(){await w(async()=>{const n=await rpc('efel_admin_reset_results');toast(`�����婫���� ${n} ��餜�`)})},
  async tick(){await w(async()=>{const r=await rpc('efel_admin_tick');toast(`��������韞��� ${r.simulated} ��餜� � ${r.market} ���㩜�� ����� � ${r.expired} ⢞��� � ${r.locked} �����韞���`)})},
  async endSeason(){await w(()=>rpc('efel_end_season'),'� ���� ⡢����: ����� ��� ⧘���')},
  async newSeason(){await w(()=>rpc('efel_new_season_fixtures'),'��㡜 �� ��暨���� ��� �☪ ����')},
  async saveTeam(id){await w(()=>rpc('efel_admin_club',{p_club:+id,p_name:$('#tn_'+id).value.trim(),p_abbr:$('#ta_'+id).value.trim(),p_color:$('#tc_'+id).value}),'�������竞��')},
  async freeTeam(id){await w(()=>rpc('efel_end_manager',{p_club:+id,p_reason:'��歘�� ������ਫ਼�'}),'� �碢���� �ᮤ�� manager')},
  async saveGate(){const gate=readEuros('a_hg');if(gate===null)return;await w(async()=>{await rpc('efel_set_config',{p_key:'home_gate',p_value:gate/EUR_PER_UNIT})},'�� ⩦�� ⛨�� �������竞���')},
  async note(){const t=$('#a_note').value.trim();if(!t)return;await w(()=>rpc('efel_admin_note',{p_text:t}),'�������竞��')}
};

document.addEventListener('click',async e=>{if(e.target.id==='ov'){closeM();return}
  const el=e.target.closest('[data-act]');if(!el||el.disabled)return;
  if(el.dataset.confirm&&!el.dataset.armed){el.dataset.armed='1';const t=el.textContent;el.textContent='�᫘ ���� ��� ��������ਫ਼';setTimeout(()=>{if(el.isConnected){el.textContent=t;delete el.dataset.armed}},3500);return}
  if(!Object.hasOwn(A,el.dataset.act))return;
  const action=A[el.dataset.act];
  const keepFocus=el.matches('.star-detail[data-act="star"]')&&el===document.activeElement;
  el.disabled=true;
  try{await action(el.dataset.id,el)}
  finally{
    el.disabled=false;
    if(keepFocus&&el.isConnected&&document.activeElement===document.body)el.focus({preventScroll:true});
  }
});
document.addEventListener('input',e=>{if(e.target.matches('.euro-input'))e.target.setCustomValidity('');if(['ogp','cgp'].includes(e.target.id)){
  const preview=e.target.parentElement.querySelector('output');if(preview)preview.textContent=e.target.value===''?'':validEuros(e.target.valueAsNumber)?euroLabel(e.target.valueAsNumber/EUR_PER_UNIT):'�㣘 ����� 1.000 ?';
  return}if(e.target.id==='rq'){const q=e.target.value.trim().toLowerCase();for(const c of document.querySelectorAll('.rules section.card')){const hit=!q||c.textContent.toLowerCase().includes(q);c.hidden=!hit;for(const li of c.querySelectorAll('li'))li.classList.toggle('hit',!!q&&li.textContent.toLowerCase().includes(q))}return}if(e.target.id==='fq'){S.mf.q=e.target.value;S.mf.offset=0;clearTimeout(S._q);S._q=setTimeout(()=>{render();const i=$('#fq');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}},250)}});
document.addEventListener('change',e=>{if(e.target.id==='simHuman')S.simHuman=e.target.checked;if(e.target.id==='avf'){const f=e.target.files[0];if(!f)return;if(f.size>2e6)return toast('� �૦����� ��⧜� �� �夘� �� 2MB');const P=S.prof?.[S.me]||{},path=`${S.me}/avatar-${Date.now()}.${f.type.split('/')[1]||'jpg'}`;toast('��♘���?');
    sb.storage.from('avatars').upload(path,f,{upsert:true,contentType:f.type}).then(({error})=>{if(error)return toast('��� ��♞��: '+error.message);const url=sb.storage.from('avatars').getPublicUrl(path).data.publicUrl;closeM();
      w(()=>rpc('efel_update_profile',{p_name:'',p_efname:P.efootball_name||'',p_platform:P.platform||'',p_contact:P.contact||'',p_avatar:url}),'� �૦����� ��� ��♞��')})}if(e.target.id==='fsel'&&S.lu){S.lu.f=e.target.value;S.lu.dirty=1;S.sel=null;render(true)}{const M={fg:'g',fpos:'pos',fpmin:'pmin',fpmax:'pmax',fomin:'omin',fomax:'omax',fsort:'sort',fav:'av'};if(M[e.target.id]){S.mf[M[e.target.id]]=e.target.value;S.mf.offset=0;render(true)}if(e.target.id==='faff'){S.mf.afford=e.target.checked;render(true)}}});
document.addEventListener('toggle',event=>{if(!event.target.isConnected)return;if(event.target.matches('.market-filters'))S.mf.filters=event.target.open;if(event.target.matches('.scout-drawer'))S.scoutOpen=event.target.open},true);
document.addEventListener('focusout',()=>setTimeout(()=>{if(S.dirty)render()},0));
addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('.office-bubble:popover-open')&&!$('#ov').hidden)closeM()});
addEventListener('hashchange',()=>{if(S.lu&&!S.lu.dirty&&!S.lu.saving)S.lu=null;S.sel=null;closeM();S.offerFor=S._keep||null;S._keep=null;render(true);scrollTo(0,0)});
/* ================= ��������: ������囘, ������, shortlist, ������ ================= */
const LS={get(k,d){try{const v=localStorage.getItem('efel_'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('efel_'+k,JSON.stringify(v))}catch(e){}}};
function toastAct(m,label,fn){const t=$('#toast');t.innerHTML=`<span>${esc(m)}</span> <button class="ghost sm" id="toastBtn">${esc(label)}</button>`;t.classList.add('on');clearTimeout(tt);
  $('#toastBtn').onclick=()=>{t.classList.remove('on');fn()};tt=setTimeout(()=>t.classList.remove('on'),10000)}
const fmtShort=d=>d.toLocaleDateString('el-GR',{weekday:'short',day:'numeric',month:'numeric',timeZone:'UTC'});
const isLive=m=>m.tagreed&&m.status!=='final'&&Date.now()>Date.parse(m.tagreed)-15*6e4&&Date.now()<Date.parse(m.tagreed)+2*36e5;

/* ---------- shortlist ��� �皡���� ---------- */
const shortSet=()=>new Set(LS.get('short_'+S.me,[]));
const starText=on=>on?'���娜�� ��� ��������矞��':'��������矞�� ��填�';
const starBtn=(pid,detail=false)=>{const on=shortSet().has(pid),label=starText(on);return `<button type="button" class="star ${detail?'star-detail':''} ${on?'on':''}" data-act="star" data-id="${esc(pid)}" title="${label}" aria-label="${label}" aria-pressed="${on}">${on?'?':'?'}${detail?' '+label:''}</button>`};
function updateStarButton(button,on){const label=starText(on);button.classList.toggle('on',on);button.setAttribute('aria-pressed',String(on));button.setAttribute('aria-label',label);button.title=label;button.textContent=(on?'?':'?')+(button.classList.contains('star-detail')?' '+label:'')}

function shortPanel(){const ids=[...shortSet()];if(!ids.length)return '';const mt=myTeam(),f=S.fin;
  const ps=ids.map(pl),freeP=ps.filter(p=>!ownerOf(p.id)),cost=freeP.reduce((a,p)=>a+p.price,0);
  const rosterCount=mt?(mt.roster||[]).length:0,availableSlots=Math.max(0,MAXR-rosterCount),fits=freeP.length<=availableSlots;
  const valid=x=>x!==null&&x!==undefined&&Number.isFinite(Number(x));
  const hasFinance=f&&[f.free,f.reserve,f.reserve_to,f.roster,f.in_bids].every(valid);
  let estimate='';
  if(mt&&freeP.length&&!fits)estimate=`<span class="short-warning">��� �ਦ� 梦�: ����⩠��� �⩜�� ${availableSlots}.</span>`;
  else if(mt&&freeP.length&&hasFinance&&Number(f.in_bids)>0)estimate='<span>�� ����⩠�� ���� ��� ����� ��� ������坜��� 橦 ��ᨮ��� ������� ����� ��������.</span>';
  else if(mt&&freeP.length&&hasFinance){
    const reserve=Math.max(0,Number(f.reserve)),reservedSlots=Math.max(0,Number(f.reserve_to)-Number(f.roster));
    const released=reservedSlots?Math.min(reserve,freeP.length*(reserve/reservedSlots)):0;
    const after=Number(f.free)-cost+released;
    estimate=`<span>���������� ����⩠�� ����: <b class="${after<0?'neg':''}">${exactMoney(after)}</b>.</span>`;
  }else if(mt&&freeP.length)estimate='<span>�� ����⩠�� ���� ��� ����� ��� �夘� ����⩠�� ���� �� ������.</span>';
  return `<div class="panel short"><b>? �婫� ��������矞��� (${ids.length})</b><div class="shortl">${ps.map(p=>{const o=ownerOf(p.id);return `<span class="schip">${cardImg(p,18,'thumb')}${plink(p.id)} <span class="muted">${p.ovr} � ${exactMoney(p.price)}${o?' � '+esc(o.abbr||o.name):''}</span><button class="x" data-act="star" data-id="${esc(p.id)}" aria-label="���娜��">?</button></span>`}).join('')}</div>
   ${mt?`<div class="short-plan small"><b>��������� �婫��</b><span>���矜��� ��填��: ${freeP.length} � �礦�� ������ ����: <b>${exactMoney(cost)}</b>.</span><span>����⩠��� �⩜�� ��� �橫��: ${availableSlots} ��� ${MAXR}.</span>${estimate}<span class="muted">�� ������ ���� ��� �� ����������� �⩞� ��⚮����� ���� ��� ��桫���.</span></div>`:''}</div>`}

function compareHTML(a,b){const P=[pl(a),pl(b)],D=P.map(p=>DET[p.name+'|'+p.ovr]),O=P.map(p=>ownerOf(p.id)),R=P.map((p,i)=>O[i]&&(O[i].roster||[]).find(r=>r.pid===p.id));
  const row=(lab,va,vb,num)=>{const hi=num&&va!=null&&vb!=null&&Number.isFinite(Number(va))&&Number.isFinite(Number(vb))&&Number(va)!==Number(vb)?(Number(va)>Number(vb)?0:1):-1;return `<tr><td class="${hi===0?'hi':''}"><b>${va??'?'}</b></td><td>${lab}</td><td class="${hi===1?'hi':''}"><b>${vb??'?'}</b></td></tr>`};
  const keys=[...new Set([...(D[0]?.st||[]).map(x=>x[0]),...(D[1]?.st||[]).map(x=>x[0])])],st=(d,k)=>(d?.st||[]).find(x=>x[0]===k)?.[1];
  return `<div class="box"><div class="bh">�皡����</div><div class="cmpcards">${efelCard(a,140)}${efelCard(b,140)}</div><table class="cmp"><tbody>
   ${row('OVR',P[0].ovr,P[1].ovr,1)}${row('�⩞',esc(P[0].pos),esc(P[1].pos))}${row('����',exactMoney(P[0].price),exactMoney(P[1].price))}
   ${row('��ᛘ',O[0]?esc(O[0].name):'���矜���',O[1]?esc(O[1].name):'���矜���')}${row('����梘�� �',R[0]?.cu??'?',R[1]?.cu??'?')}
   ${D[0]||D[1]?row('�����',D[0]?.a,D[1]?.a)+row('ﯦ�',D[0]?.h,D[1]?.h,1)+row('�曠',esc(D[0]?.f||'?'),esc(D[1]?.f||'?')):''}
   ${keys.map(k=>row(SN[k]||k,st(D[0],k),st(D[1],k),1)).join('')}</tbody></table>
   ${!D[0]&&!D[1]?'<p class="small muted">��� ��ᨮ��� ��������� ���������� ��� ����� ���� ��填��.</p>':''}</div>`}

/* ---------- �������� ����暦� ��� ����⨘ manager ---------- */
function clubHistory(id){const t=team(id);const arc=(S.archive||[]).filter(a=>sid(a.club_id)===id).sort((a,b)=>a.season_no-b.season_no);
  const titles=arc.filter(a=>a.position===1);const fin=S.allMatches.filter(m=>m.status==='final'&&(m.home===id||m.away===id));
  let big=null;for(const m of fin){const f=m.home===id?m.hs:m.as,a=m.home===id?m.as:m.hs;if(f>a&&(!big||f-a>big.d||(f-a===big.d&&f>big.f)))big={d:f-a,f,a,m}}
  const rec=(t?.roster||[]).slice().sort((a,b)=>b.paid-a.paid)[0];
  return `<div class="small muted" style="margin:12px 0 4px">����夘 ��� ������</div><div class="trophies">${titles.length?titles.map(a=>`<span class="trophy" title="��૘��㫨�� ���� ${a.season_no}">??<small>${a.season_no}</small></span>`).join(''):'<span class="small muted">���⤘� �嫢�� ��棘. � ��髞 ���� ��᭜��� �騘.</span>'}</div>
   <div class="kv">${arc.length?`<div>����<b>${arc.map(a=>a.season_no+': '+a.position+'�').join(' � ')}</b></div>`:''}${big?`<div>�����竜�� �塞<b>${big.f}-${big.a} vs ${tname(big.m.home===id?big.m.away:big.m.home)}</b></div>`:''}${rec?`<div>���������-����<b>${esc(pl(rec.pid).name)} � ${exactMoney(rec.paid)}</b></div>`:''}</div>`}
function badges(uid){const out=[],mt=S.all.find(t=>t.manager===uid);if(!mt)return out;
  const fin=S.allMatches.filter(m=>m.status==='final'&&(m.home===mt.id||m.away===mt.id)).sort((a,b)=>a.md-b.md);
  const res=fin.map(m=>{const f=m.home===mt.id?m.hs:m.as,a=m.home===mt.id?m.as:m.hs;return f>a?'W':f<a?'L':'D'});
  let run=0,best=0,wrun=0,wbest=0;for(const r of res){run=r==='L'?0:run+1;best=Math.max(best,run);wrun=r==='W'?wrun+1:0;wbest=Math.max(wbest,wrun)}
  if(res.includes('W'))out.push(['?','��髞 �塞']);if(best>=5)out.push(['???','5 �㫫���']);if(wbest>=3)out.push(['??','3 �塜� ����']);
  if(fin.some(m=>(m.home===mt.id?m.hs:m.as)>=4))out.push(['??','4ᨘ']);if(fin.length>=10)out.push(['??','10 ��餜�']);
  const allPaid=S.all.flatMap(t=>(t.roster||[]).map(r=>({t,r}))).sort((a,b)=>b.r.paid-a.r.paid)[0];if(allPaid&&allPaid.t.id===mt.id)out.push(['??','���������-����']);
  const t=(S.archive||[]).filter(a=>a.manager_id===uid&&a.position===1).length;if(t)out.push(['??',t+(t>1?' �嫢��':' �嫢��')]);
  return out}
function careerHTML(uid){const h=(S.mgrHist||[]).filter(x=>x.user_id===uid).sort((a,b)=>Date.parse(a.started_at)-Date.parse(b.started_at)),b=badges(uid);
  return `<div class="small muted" style="margin:10px 0 4px">����⨘</div><div class="ros">${h.map(x=>`<div><span>${crest(team(sid(x.club_id)),16)} ${tname(sid(x.club_id))}</span><span class="muted small">��� ${new Date(x.started_at).toLocaleDateString('el-GR')}${x.ended_at?' � '+new Date(x.ended_at).toLocaleDateString('el-GR'):' � �㣜��'}</span></div>`).join('')||'<div class="muted small">?</div>'}</div>
   <div class="badges">${b.map(([i,l])=>`<span class="badge">${i} ${l}</span>`).join('')||'<span class="small muted">�� �����婜�� ����坦���� ��� �㧜��.</span>'}</div>`}

/* ---------- ������囘 EFEL ---------- */
function vPaper(){const hl=S.leagues.find(l=>l.kind==='human')?.id;if(!hl)return '<section class="card empty">��� ��ᨮ�� �嚡� ��棘.</section>';
  const ms=S.allMatches.filter(m=>m.league_id===hl&&m.status==='final');if(!ms.length)return `<section class="card paper"><a class="pclose" href="#home" aria-label="���婠�� ������囘�">? ���婠��</a><div class="mast">� ��������� ��� EFEL</div><p class="lead">�� ��髦 �碢� ���������� �� �� ��髦 ��稠���. ��奫� ��� ��髦 ��� ��餘!</p></section>`;
  const md=Math.max(...ms.map(m=>m.md)),cur=ms.filter(m=>m.md===md),st=standings(hl),pos=id=>st.findIndex(s=>s.id===id)+1;
  const big=cur.slice().sort((a,b)=>Math.abs(b.hs-b.as)-Math.abs(a.hs-a.as)||(b.hs+b.as)-(a.hs+a.as))[0];
  const W=big.hs>=big.as?big.home:big.away,L=W===big.home?big.away:big.home,ws=Math.max(big.hs,big.as),ls=Math.min(big.hs,big.as);
  const head=big.hs===big.as?`��墜� ${big.hs}-${big.as} ��ᣜ�� �� ${tlink(big.home)} ��� ${tlink(big.away)}`:ws-ls>=3?`� ${tlink(W)} ��⢬�� ��� ${tlink(L)} �� ${ws}-${ls}`:`� ${tlink(W)} �皠�� ��� ${tlink(L)} (${ws}-${ls})`;
  const lead=st[0],gap=st[1]?lead.pts-st[1].pts:0;
  const streak=st.map(s=>{let n=0;for(const f of s.form.slice().reverse()){if(f==='W')n++;else break}let u=0;for(const f of s.form.slice().reverse()){if(f!=='L')u++;else break}return {id:s.id,n,u}});
  const hot=streak.slice().sort((a,b)=>b.n-a.n)[0],unb=streak.slice().sort((a,b)=>b.u-a.u)[0];
  const ups=S.allMatches.filter(m=>m.league_id===hl&&m.status==='final'&&m.md>=md-1&&m.hs!==m.as).map(m=>{const w=m.hs>m.as?m.home:m.away,l=w===m.home?m.away:m.home;return {m,w,l,d:xiAvg(team(l))-xiAvg(team(w))}}).filter(x=>x.d>=3).sort((a,b)=>b.d-a.d)[0];
  const wk=Date.now()-7*864e5,tr=[];for(const n of S.news){if(n.ts<wk)continue;if(n.type==='transfer')tr.push({pid:n.pid,to:n.to,v:n.gp||0});if(n.type==='buy')tr.push({pid:n.pid,to:n.tid,v:n.price});if(n.type==='round')for(const i of n.items)tr.push({pid:i[1],to:i[0],v:i[2]})}
  const topTr=tr.sort((a,b)=>b.v-a.v)[0];
  const goals=cur.reduce((a,m)=>a+m.hs+m.as,0),att=st.slice().sort((a,b)=>b.gf-a.gf)[0],def=st.slice().sort((a,b)=>a.ga-b.ga)[0];
  const others=S.leagues.filter(l=>l.kind==='auto').map(l=>{const s=standings(l.id)[0];return s?`<li><b>${esc(l.name)}:</b> ��髞 � ${tlink(s.id)} �� ${s.pts} ������</li>`:''}).join('');
  return `<section class="card paper"><a class="pclose" href="#home" aria-label="���婠�� ������囘�">? ���婠��</a><div class="mast">� ��������� ��� EFEL</div><div class="edition">�碢� ${md} � ${fmtD(mdDate(md))} � ${md}� ��ठ����� EFEL Premier</div>
  <h1 class="headline">${head}</h1><p class="lead">${pos(W)?`� ${tlink(W)} �夘� ��⦤ ${pos(W)}� ��� ���������.`:''} ${lead?`���� ������ � ${tlink(lead.id)} �� ${lead.pts} ������${gap?`, ${gap} ������� ��� �� ${tlink(st[1].id)}`:', ��晘��� �� �� '+tlink(st[1]?.id)}.`:''}</p>
  <div class="pcols">
   <div><h4>������⩣��� ${md}��</h4>${cur.map(m=>`<div class="pres">${tlink(m.home)} <b>${m.hs}-${m.as}</b> ${tlink(m.away)}</div>`).join('')}<p class="small muted">${goals} ���� ���� ��ठ�����.</p></div>
   <div><h4>�� �樣�</h4>${hot&&hot.n>=2?`<p>?? � <b>${tlink(hot.id)}</b> ����ᜠ ${hot.n} �����棜��� �塜�.</p>`:''}${unb&&unb.u>=3?`<p>??? � <b>${tlink(unb.id)}</b> ⮜� �� �ᩜ� ${unb.u} ��餜�.</p>`:''}${ups?`<p>?? <b>롧����:</b> � ${tlink(ups.w)} �塞�� ��� ${tlink(ups.l)}, ��� ��� ������ ⮜� ${ups.d} ���ᛜ� ��� ������ �����ᛘ.</p>`:''}<p>?? ���竜�� ��埜��: <b>${tlink(att.id)}</b> (${att.gf}). ���竜�� ᣬ��: <b>${tlink(def.id)}</b> (${def.ga}).</p></div>
   <div><h4>�����</h4>${topTr?`<p>?? ��������� ��� �����ᛘ�: � <b>${esc(pl(topTr.pid).name)}</b> ���� ${tlink(topTr.to)} ��� ${exactMoney(topTr.v)}.</p>`:'<p class="muted">쩬�� �����ᛘ ���� �����.</p>'}<p class="small">�����������: ${windowText()}.</p><h4>���� ᢢ�� �嚡��</h4><ul>${others}</ul></div>
  </div><p class="small muted">� ������囘 ��᭜��� ���棘�� �椦 ��� ���������� ������⩣��� ��� ���㩜�� ��� �嚡��.</p></section>`}

/* ---------- ������: ����᢬�� �稦� ��� �������� ---------- */
function showReveal(n){LS.set('seenRound_'+S.me,n.ts);const it=n.items.slice(0,16);
  openM(`<div class="box reveal"><div class="bh">���婠�� �稦� ${n.round}<small>${n.items.length} ���������</small></div><p class="small muted">�� �ᡜ��� ���嚦��?</p><div class="rlist">${it.map((i,k)=>`<div class="ritem" style="animation-delay:${k*0.9}s">${cardImg(pl(i[1]),26,'thumb')}<span>� <b>${esc(pl(i[1]).name)}</b> �ᜠ ���?</span><b class="rto" style="animation-delay:${k*0.9+0.6}s">${crest(team(i[0]),18)} ${tname(i[0])} <span class="muted small">${exactMoney(i[2])}${i[3]>1?' � '+i[3]+' ��������':''}</span></b></div>`).join('')}</div>
  ${n.items.length>16?`<p class="small muted">��� ᢢ�� ${n.items.length-16} ��� ��.</p>`:''}<div class="row" style="justify-content:flex-end"><button data-act="closeM">���婠��</button></div></div>`)}
function confetti(){return `<div class="confetti">${Array.from({length:28},(_,i)=>`<i style="left:${(i*37)%100}%;animation-delay:${(i%7)*0.12}s;background:${['#f5c542','#2b8fe8','#e1262d','#1f9d55','#fff'][i%5]}"></i>`).join('')}</div>`}
function showSigning(pid){const mt=myTeam();openM(`<div class="box signing">${confetti()}<div class="bh">�� ���������!</div><div class="flip">${efelCard(pid,180)}</div>
  <h2 class="welcome">���� 㨟�� ��� ${esc(mt?.name||'')}, ${esc(pl(pid).name)}!</h2><p class="small muted" style="text-align:center">��� ���ᩜ�� �� ���������㩜�� ��� �ᨫ� ��� �� ������ �⩘ �� ${cfg().activationHours||72} 騜�.</p>
  <div class="row" style="justify-content:center"><button data-act="shareSign" data-id="${esc(pid)}">�������垩�</button><button class="ghost" data-act="closeM">���⮜��</button></div></div>`)}
function momentsCheck(){const mt=myTeam();if(!mt||!$('#ov').hidden)return;
  const ids=new Set((mt.roster||[]).map(r=>r.pid));if(S._myRos&&S._myRosClub===mt.id){const nw=[...ids].filter(x=>!S._myRos.has(x));S._myRos=ids;if(nw.length){showSigning(nw[0]);return}}else{S._myRosClub=mt.id;S._myRos=ids}
  const r=S.news.find(n=>n.type==='round');if(r&&r.ts>LS.get('seenRound_'+S.me,0)&&Date.now()-r.ts<3*864e5)showReveal(r)}

/* ---------- ���検� ��� �������垩� ---------- */
async function shareCanvas(cv,name,text){const blob=await new Promise(r=>cv.toBlob(r,'image/png'));const file=new File([blob],name,{type:'image/png'});
  if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],text});return}catch(e){}}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();toast('� ���椘 ���♞��')}
function canvasBase(){const cv=document.createElement('canvas');cv.width=cv.height=1080;const x=cv.getContext('2d');const g=x.createLinearGradient(0,0,0,1080);g.addColorStop(0,'#132a55');g.addColorStop(1,'#050b18');x.fillStyle=g;x.fillRect(0,0,1080,1080);
  x.strokeStyle='rgba(255,255,255,.05)';x.lineWidth=40;for(let i=-1080;i<2160;i+=110){x.beginPath();x.moveTo(i,0);x.lineTo(i+700,1080);x.stroke()}
  x.fillStyle='#f5c542';x.font='italic 900 64px "Fira Sans Condensed",sans-serif';x.textAlign='center';x.fillText('EFEL',540,110);x.fillStyle='#cfe0ff';x.font='600 28px "Fira Sans",sans-serif';x.fillText('eFootball Evolution League',540,150);return [cv,x]}
function clubDisc(x,t,cx,cy,r){x.fillStyle=t?.color||'#456';x.beginPath();x.arc(cx,cy,r,0,7);x.fill();x.lineWidth=8;x.strokeStyle='#fff';x.stroke();x.fillStyle='#fff';x.font=`900 ${r*0.62}px "Fira Sans Condensed",sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillText(t?.abbr||'?',cx,cy+4);x.textBaseline='alphabetic'}
async function shareResult(id){const m=S.allMatches.find(x=>x.id===id);if(!m)return;const [cv,x]=canvasBase(),H=team(m.home),Aw=team(m.away),st=standings(m.league_id),p=k=>st.findIndex(s=>s.id===k)+1;
  x.fillStyle='#fff';x.font='700 34px "Fira Sans",sans-serif';x.fillText(`${leagueName(m.league_id)} � ${m.md}� ��ठ�����`,540,260);
  clubDisc(x,H,290,520,150);clubDisc(x,Aw,790,520,150);x.fillStyle='#f5c542';x.font='900 190px "Fira Sans Condensed",sans-serif';x.textAlign='center';x.fillText(`${m.hs}-${m.as}`,540,590);
  x.fillStyle='#fff';x.font='800 46px "Fira Sans Condensed",sans-serif';x.fillText(H?.name||'',290,740);x.fillText(Aw?.name||'',790,740);
  x.fillStyle='#9fb3d1';x.font='600 30px "Fira Sans",sans-serif';x.fillText(`${p(m.home)}� �⩞`,290,790);x.fillText(`${p(m.away)}� �⩞`,790,790);
  x.fillStyle='#cfe0ff';x.font='600 30px "Fira Sans",sans-serif';x.fillText(m.hs===m.as?'�������':(m.hs>m.as?H:Aw)?.name+' �塞��',540,920);
  await shareCanvas(cv,`efel-${m.md}-${H?.abbr}-${Aw?.abbr}.png`,`${H?.name} ${m.hs}-${m.as} ${Aw?.name} � EFEL`)}
async function shareSign(pid){const p=pl(pid),mt=myTeam(),[cv,x]=canvasBase();x.fillStyle='#fff';x.font='800 40px "Fira Sans Condensed",sans-serif';x.fillText('��� ���������',540,250);
  if(p.img){const im=new Image();im.src=`sp/${Math.floor((p.img-1)/100)}.webp`;await new Promise(r=>{im.onload=r;im.onerror=r});const k=(p.img-1)%100,c=k%10,rw=Math.floor(k/10);
    x.save();x.beginPath();x.arc(540,500,180,0,7);x.clip();x.drawImage(im,c*120+47,rw*170+15,64,64,360,320,360,360);x.restore()}else{clubDisc(x,{color:'#284a86',abbr:p.name.split(' ').map(w=>w[0]).join('').slice(0,2)},540,500,180)}
  x.lineWidth=10;x.strokeStyle='#f5c542';x.beginPath();x.arc(540,500,185,0,7);x.stroke();
  x.fillStyle='#f5c542';x.font='900 120px "Fira Sans Condensed",sans-serif';x.fillText(p.ovr,200,420);x.font='800 40px "Fira Sans Condensed",sans-serif';x.fillText(p.pos,200,470);
  x.fillStyle='#fff';x.font='900 72px "Fira Sans Condensed",sans-serif';x.fillText(p.name.toUpperCase(),540,780);x.fillStyle='#cfe0ff';x.font='700 40px "Fira Sans",sans-serif';x.fillText(`���� 㨟�� ��� ${mt?.name||''}!`,540,850);
  clubDisc(x,mt,540,960,60);await shareCanvas(cv,`efel-${p.name.replace(/\s+/g,'-')}.png`,`${p.name} ��� ${mt?.name} � EFEL`)}

/* ---------- ����� ��髞� ���曦� ---------- */
const ONB=[['���� 㨟�� ���� EFEL!','��� �फ��� �嚡� ��� �� ����� Master League. �������ᤜ�� �碢���, ��坜�� �橫�� 25 ������ �� budget, ��坜�� ���� ��餜� ��� ��� eFootball ��� ���餜�� �� ���� ���.'],
  ['� �����','���矜���� ��填�� ���� ��娤��� �� ����� �������� ����� �稦�� � ��� ������ ���� 櫘� �夘� ������� � �����������. ��填� ᢢ�� ��� ���� �� ��櫘��, ��� ������ �� �ᤜ�� ������櫘��. �ៜ ��填�� ��㡜� �� ⤘� �椦 �碢���.'],
  ['�� ��餜�','��� �� ������暠� ���餜�� ��������櫞�� ��� �����夜�� 騘 ��餘 � �������. ��坜�� ��� eFootball, ⤘� ���餜� �� ���� ��� � ᢢ�� �� ��������餜�. �塜� ��� �⩜�� �⨤��� ⩦��.'],
  ['뫦����;','���夘 ����⚦���� ⤘� ���矜�� �碢��� ��� ��� ��ᛜ� ��� ������ੜ �� ����� ��� (�����樣� ��� �� �� ��婡���).']];
function onboarding(k){k=+k||0;const [t,b]=ONB[k];openM(`<div class="box onb"><div class="bh">${t}<small>${k+1}/${ONB.length}</small></div><p>${b}</p><div class="dots">${ONB.map((_,i)=>`<i class="${i===k?'on':''}"></i>`).join('')}</div>
  <div class="row" style="justify-content:space-between"><button class="ghost" data-act="onbEnd">���ᢜ���</button>${k<ONB.length-1?`<button data-act="onbGo" data-id="${k+1}">��棜�� </button>`:`<a href="#teams"><button data-act="onbEnd">��ᢜ�� �碢���</button></a>`}</div></div>`)}

/* ---------- �夘��� ��⚮�� ������ਫ਼� ---------- */
function adminDash(){const hl=S.leagues.find(l=>l.kind==='human')?.id,today=Date.now();
  const H=S.allMatches.filter(m=>m.league_id===hl&&m.status!=='final');
  const dis=H.filter(m=>m.status==='disputed'),stale=H.filter(m=>m.status==='reported'&&m.up&&today-Date.parse(m.up)>48*36e5),late=H.filter(m=>m.status!=='disputed'&&isOverdue(m));
  const free=S.all.filter(t=>!t.is_auto&&!t.manager),acts=S.all.filter(t=>!t.is_auto).flatMap(t=>(t.roster||[]).filter(r=>r.activation==='pending'&&r.deadline&&Date.parse(r.deadline)-today<24*36e5).map(r=>({t,r})));
  const tile=(n,l,list)=>`<div class="tile ${n?'warn':''}"><b>${n}</b><span>${l}</span>${list?`<div class="small">${list}</div>`:''}</div>`;
  const ml=a=>a.slice(0,4).map(m=>`<button class="lnk" data-act="mcard" data-id="${m.id}">${m.md}� ${esc(team(m.home)?.abbr||'')}-${esc(team(m.away)?.abbr||'')}</button>`).join(' ');
  return `<section class="card"><h2>�夘��� ��⚮��</h2><div class="tiles">${tile(dis.length,'�����圪 ����',ml(dis))}${tile(stale.length,'����⤘ ���� >48 騜� ��� ��������ਫ਼',ml(stale))}${tile(late.length,'��餜� ��� ���������� >7 �⨜�',ml(late))}${tile(acts.length,'���������㩜�� ��� �㚦�� �� 24 騜�',acts.slice(0,4).map(x=>esc(x.t.abbr)+': '+esc(pl(x.r.pid).name)).join(', '))}${tile(free.length,'�碢���� ��� manager',free.map(t=>esc(t.abbr)).join(' � '))}${tile(S.offers.filter(o=>o.status==='open').length,'������� ����ᩜ�� �� 梦 ��� �橣�')}</div></section>`}
function auditHTML(){if(!S.audit?.length)return '';const L={offer:'��櫘��',counter:'������櫘��',offer_accepted:'������� ��櫘���',offer_rejected:'��樨��� ��櫘���',release:'����⩣����',renew:'�����ਫ਼',admin_sim:'��������ਫ਼',admin_reset_results:'���������',admin_reopen:'ꤦ���� ��餘',admin_club:'������ ����暦�',end_manager:'����騞�� manager',end_season:'���婠�� ����',set_config:'�矣���'};
  return `<section class="card"><h2>����� ��������</h2><div class="ros">${S.audit.map(a=>`<div><span>${L[a.action]||esc(a.action)} <span class="muted small">${esc(S.names[a.actor]||'�穫���')}</span></span><span class="muted small">${ago(Date.parse(a.ts))}</span></div>`).join('')}</div></section>`}

Object.assign(A,{
  installInfo(){const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
    const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    const instructions=installed?'<p>�� EFEL �夘� 㛞 ������� � ��������.</p>':ios?'<p>��� Safari �᫞�� <b>����� ��㩞</b> ��� ���� <b>�����㡞 ���� ��椞 ������嘪</b>.</p>':'<p>ꤦ��� �� ����� ��� browser ��� ��墜�� <b>�����ᩫ��� ��������</b> � <b>�����㡞 ���� ������ ��椞</b>. � ������� ������ �� ����⨜� ��� �������.</p>';
    openM(`<div class="box install-detail"><div class="bh">�����ᩫ��� EFEL</div>${instructions}${!installed&&installPrompt?'<button data-act="installNow">�����ᩫ���</button>':''}<p class="small muted">�� �������㩜�� 櫘� � �������� �夘� ������� ��� �夘� ��棞 ����⩠���.</p></div>`)},
  async installNow(){const prompt=installPrompt;if(!prompt)return;installPrompt=null;try{await prompt.prompt();await prompt.userChoice}catch(e){toast('���壘�� ��� �� ����� ��� browser.')}closeM()}
});
/* ---------- PWA ---------- */
if('serviceWorker' in navigator&&location.protocol==='https:')addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));

function stepper(id,lab){return `<span class="stp"><button class="ghost" data-act="stp" data-id="${id}|-1" aria-label="��妤">?</button><input id="${id}" inputmode="numeric" type="number" min="0" max="30" value="0" aria-label="${lab}"><button class="ghost" data-act="stp" data-id="${id}|1" aria-label="���">+</button></span>`}
function derbyTag(m){if(!m)return '';const st=standings(m.league_id),pa=st.findIndex(s=>s.id===m.home),pb=st.findIndex(s=>s.id===m.away);
  if(m.status!=='final'&&st[0]?.p>0&&pa>=0&&pb>=0&&pa<3&&pb<3)return '<div class="derby">?? �ᮞ ������</div>';
  if(S.allMatches.some(x=>x.id!==m.id&&x.status==='final'&&x.home===m.away&&x.away===m.home&&x.league_id===m.league_id&&x.md<m.md))return '<div class="derby re">? ���ᤪ</div>';return ''}
function paperTeaser(){const hl=S.leagues.find(l=>l.kind==='human')?.id,ms=S.allMatches.filter(m=>m.league_id===hl&&m.status==='final');if(!ms.length)return '';
  const md=Math.max(...ms.map(m=>m.md)),big=ms.filter(m=>m.md===md).sort((a,b)=>Math.abs(b.hs-b.as)-Math.abs(a.hs-a.as)||(b.hs+b.as)-(a.hs+a.as))[0],W=big.hs>=big.as?big.home:big.away,L=W===big.home?big.away:big.home;
  return `<a class="pteaser" href="#paper"><span class="pt-m">� ��������� ��� EFEL � �碢� ${md}</span><b>${big.hs===big.as?`��墜� ${big.hs}-${big.as}: ${tname(big.home)} - ${tname(big.away)}`:`${tname(W)} ${Math.max(big.hs,big.as)}-${Math.min(big.hs,big.as)} ${tname(L)}`}</b><span class="pt-go">��ᙘ�� �� �碢� </span></a>`}

/* ================= v3: ��圪, � ��ᛘ ���, ������, manager ================= */
const bar=(v,max,cls)=>`<div class="pbar ${cls||''}"><i style="width:${max?Math.max(2,Math.min(100,v/max*100)):0}%"></i></div>`;
function valueBox(p){
  const known=Number.isSafeInteger(p.gp)&&p.gp>0;
  const gamePrice=known?p.gp.toLocaleString('el-GR')+' GP':'�� ����⩠�� ���� GP';
  const note=known?'� �������� ��� �嚡� ������ �� �夘� �����竜��. � ���� GP �夘� ���ਠ���.':'� ���高�� ��� ��� �嚡�� �夘� 5.000.000 ?. ��� �������� ���������⤞ ���� ����� ��� �����因.';
  return `<div class="vals"><div class="v-efel"><span>��� �嚡� (������ ����)</span><b>${exactMoney(p.price)}</b></div><div class="v-efb"><span>��� �����因 (Standard)</span><b>${gamePrice}</b><small>${note}</small></div></div>`;
}
function seasonStats(id){const lg=team(id)?.league_id,all=S.allMatches.filter(m=>m.league_id===lg&&(m.home===id||m.away===id)),fin=all.filter(m=>m.status==='final').sort((a,b)=>a.md-b.md);
  const st=standings(lg),pos=st.findIndex(s=>s.id===id)+1,s=st[pos-1]||{};return {all,fin,st,pos,s,total:all.length,played:fin.length}}
function boardTarget(id){const t=team(id),lg=t?.league_id,ranks=S.all.filter(x=>x.league_id===lg).map(x=>({id:x.id,a:xiAvg(x)})).sort((a,b)=>b.a-a.a),r=ranks.findIndex(x=>x.id===id)+1,n=ranks.length;
  const tgt=r<=1?1:r<=3?3:r<=Math.ceil(n/2)?Math.ceil(n/2):n-1;return {r,n,tgt,label:tgt===1?'���ᡫ��� �嫢��':tgt===n-1?'�� �� ���� ��������':`�⩞ ${tgt} � ���竜��`}}
function nextWindow(){const t=isoD(new Date()),w=inWindow(t);if(cfg().windowOpen&&w){const left=Math.round((Date.parse(w.to+'T23:59:00Z')-Date.now())/864e5);return {open:true,txt:`������� � ���夜� �� ${Math.max(0,left)} ${left===1?'�⨘':'�⨜�'}`,pct:100-left/(cfg().windowDays||7)*100,w}}
  const nx=(S.windows||[]).filter(x=>x.from>t).sort((a,b)=>a.from.localeCompare(b.from))[0];if(!nx)return {open:false,txt:'��� ⮜� �������',pct:0};
  const d=Math.ceil((Date.parse(nx.from+'T00:00:00Z')-Date.now())/864e5);return {open:false,txt:`${nx.label||'���嚜�'} ${fmtD(new Date(nx.from+'T12:00:00Z'))} � �� ${d} ${d===1?'�⨘':'�⨜�'}`,pct:Math.max(3,100-d/30*100),d,w:nx}}
function weekly(mt){const wk=Date.now()-7*864e5,id=mt.id,ms=S.allMatches.filter(m=>m.status==='final'&&(m.home===id||m.away===id)&&m.up&&Date.parse(m.up)>=wk).sort((a,b)=>a.md-b.md);
  let w=0,d=0,l=0,gf=0,ga=0,inc=0;for(const m of ms){const f=m.home===id?m.hs:m.as,a=m.home===id?m.as:m.hs;gf+=f;ga+=a;f>a?w++:f<a?l++:d++}
  for(const n of S.news)if(n.ts>=wk&&n.type==='result'&&n.pay&&n.pay[id])inc+=+n.pay[id];
  const ins=[],outs=[];for(const n of S.news){if(n.ts<wk)continue;if(n.type==='transfer'){if(n.to===id)ins.push([n.pid,-n.gp]);if(n.from===id)outs.push([n.pid,n.gp])}if(n.type==='buy'&&n.tid===id)ins.push([n.pid,-n.price]);if(n.type==='release'&&n.tid===id)outs.push([n.pid,n.refund]);if(n.type==='round')for(const i of n.items)if(i[0]===id)ins.push([i[1],-i[2]])}
  const renewals=S.news.filter(n=>n.ts>=wk&&n.type==='renew'&&n.tid===id).reduce((sum,n)=>sum+n.cost,0);
  const net=inc+[...ins,...outs].reduce((a,x)=>a+x[1],0)-renewals;
  return `<section class="box weekly"><div class="bh">� �����ᛘ ���<small>�������圪 7 �⨜�</small></div>
   <div class="wk"><div><b>${ms.length}</b><span>��餜�</span></div><div><b class="W">${w}</b><span>�塜�</span></div><div><b class="D">${d}</b><span>������圪</span></div><div><b class="L">${l}</b><span>㫫��</span></div><div><b>${gf}-${ga}</b><span>����</span></div><div><b class="${net<0?'neg':'up'}">${net<0?'?':'+'}${euroLabel(Math.abs(net))}</b><span>������ ⩦��</span></div></div>
   ${ms.length?`<div class="club-results">${ms.map(m=>clubResult(m,id,resultDate(m))).join('')}</div>`:'<p class="small muted">���⤘� ��餘� ���� ��� �����ᛘ.</p>'}
   ${ins.length||outs.length?`<div class="small" style="margin-top:6px">${ins.map(x=>`<span class="tag in">? ${plink(x[0])}</span>`).join(' ')} ${outs.map(x=>`<span class="tag out">? ${plink(x[0])}</span>`).join(' ')}</div>`:''}
   <p class="small muted" style="margin:6px 0 0">멦�� ��� ��餜�: +${exactMoney(inc)}</p></section>`}
function officeHero(mt){const S2=seasonStats(mt.id),B=boardTarget(mt.id),W=nextWindow(),f=S2.s.form||[],uid=mt.manager;
  const onTrack=S2.pos&&S2.pos<=B.tgt,ppg=S2.played?(S2.s.pts/S2.played).toFixed(2):'?';
  return `<section class="office" style="--tc:${esc(mt.color||'#456')}">
   <div class="of-id"><div class="of-crest">${crest(mt,78)}</div><div><div class="of-k">������ manager</div><h1>${esc(mt.name)}</h1>
     <button class="mgrbtn" data-act="mgr" data-id="${esc(uid)}">${avatar(uid,26)} ${esc(S.names[uid]||'')}<small>�� ����� ��� ?</small></button>
     <div class="of-pos"><b>${S2.pos||'?'}�</b> �⩞ � <b>${S2.s.pts||0}</b> ������ �� <b>${S2.played}</b> ��餜� � ${ppg} �/��</div></div></div>
   <div class="of-grid">
    <div class="of-c"><span>��榛�� ����</span><b>${S2.played}/${S2.total} ��餜�</b>${bar(S2.played,S2.total)}<small>${S2.total-S2.played} ����⤦��</small></div>
    <div class="of-c ${onTrack?'ok':'warn'}"><span>��殦� ���塞���</span><b>${B.label}</b>${bar(Math.max(0,B.n-(S2.pos||B.n)+1),B.n-B.tgt+1,onTrack?'ok':'warn')}<small>${onTrack?'�婘� ���� ��殦� ?':`�騘 ${S2.pos}� � ����᝜��� ${S2.pos-B.tgt} �⩜�� ��棘`}<br>� �����ᛘ ��� �夘� ${B.r}� ��� ������ ��� ${B.n}</small></div>
    <div class="of-c"><span>�樣�</span><b class="formrow">${f.slice(-5).map(x=>`<i class="fm ${x}">${x==='W'?'�':x==='D'?'�':'�'}</i>`).join('')||'<span class="muted">?</span>'}</b><small>�������妠 5 ��餜�</small></div>
    <div class="of-c ${W.open?'ok':''}"><span>����������� ���妛��</span><b>${W.open?'?? �������':'?? �������'}</b>${bar(W.pct,100,W.open?'ok':'')}<small>${W.txt}</small></div>
   </div></section>`}
function roundResults(){const r=S.lastRes;if(!r||!r.length)return '';const seen=LS.get('rr_'+S.me+'_'+r[0].round,0);
  const W=r.filter(b=>b.result==='won').length;
  return `<section class="box rres"><div class="bh">�� ������⩣��� �� �������� ��� � �稦� ${r[0].no||''}<small>${W}/${r.length} �������⤜�</small></div>
   <div class="rr">${r.map(b=>{const p=pl(b.pid),L={won:['�⨛����','ok'],lost:['뮘���','x'],rejected:['��⨨���','r'],invalid:['ꡬ��','r']}[b.result]||['?',''];
     return `<div class="rrow r-${L[1]}">${faceImg(p,40)}<div class="rr-b"><div>${plink(b.pid)} <span class="muted small">${esc(p.pos)} ${p.ovr}</span> � <b>${exactMoney(b.amt)}</b> <span class="rchip ${L[1]}">${L[0]}</span></div><div class="small">${esc(b.reason||'')}</div></div></div>`}).join('')}</div></section>`}

/* ---------- � ��ᛘ ��� ---------- */
function vClub(){const mt=myTeam();if(!mt)return `<section class="card emptyst"><div class="eico">???</div><h2 style="all:unset;font:800 20px 'Fira Sans Condensed'">��� ⮜�� �碢��� ��棘</h2><p>��ᢜ�� ⤘� ���矜�� �碢��� ��� �� ⮜�� �� ���� ��� ��ᛘ.</p><a href="#teams"><button>��ᢜ�� �碢���</button></a></section>`;
  const tab=S.clubTab||'xi',ros=mt.roster||[],f=S.fin||{},S2=seasonStats(mt.id);
  const val=ros.reduce((a,r)=>a+pl(r.pid).price,0),paid=ros.reduce((a,r)=>a+(r.paid||0),0);
  const tabs=[
    ['xi','pitch','�����ᛘ'],['roster','shirt','�橫��',ros.length],
    ['contracts','document','����梘��',ros.filter(contractEnds).length],
    ['finance','coins','����������'],['history','clip','��������'],
    ['stats','chart','����������'],['info','user','�������']
  ];
  const pitch=tab==='xi'?squadPitch(mt):'';
  const formation=S.lu?.t===mt.id?S.lu.f:getLU(mt).f;
  let body='';
  if(tab==='xi')body=squadBench(mt);else if(tab==='info')body=clubInfo(mt);else if(tab==='stats')body=clubStats(mt);
  else if(tab==='roster'){const by={GK:[],DEF:[],MID:[],FWD:[]};for(const r of ros)by[grp(pl(r.pid).pos)].push(r);
    body=Object.keys(by).map(g=>`<div class="zone"><div class="zh"><b>${GNAME[g]}</b><span>${by[g].length}/${QUOTA[g]}</span>${bar(by[g].length,QUOTA[g],by[g].length>=QUOTA[g]?'full':'')}</div>
     ${by[g].length?`<div class="rlist2">${by[g].sort((a,b)=>pl(b.pid).ovr-pl(a.pid).ovr).map(r=>{const p=pl(r.pid);return `<div class="prow">
       <button class="cbtn" data-act="pinfo" data-id="${esc(r.pid)}" aria-label="${esc(p.name)}">${faceImg(p,42)}</button>
       <div class="pr-n">${plink(r.pid)}<div class="small"><span class="pos ${g}">${esc(p.pos)}</span> <b>${p.ovr}</b> ${actChip(r)}${contractChip(r)} <span class="muted">����梘�� � ���� ${r.cu??'?'}</span></div></div>
       <div class="pr-v"><span title="��� ���� EFEL">EFEL <b>${euroLabel(p.price)}</b></span><span class="muted" title="�� ���ੜ�">���. ${euroLabel(r.paid||0)}</span></div>
       </div>`}).join('')}</div>`:'<p class="small muted">���⤘� ��填�� �� ���� �� �餞.</p>'}</div>`).join('')+`<div class="row" style="margin-top:10px"><a href="#squad"><button>�����ᛘ</button></a><a href="#market"><button class="ghost">�����</button></a></div>`}
  else if(tab==='contracts'){
    const seasons=cfg().contractSeasons||2,rate=cfg().renewPct||30;
    const contracts=ros.slice().sort((a,b)=>(a.cu??99)-(b.cu??99)||pl(b.pid).ovr-pl(a.pid).ovr);
    const help=helpBubble('���検� ���������',`<p>�ៜ �� ��桫��� ⮜� ����梘�� ${seasons} ����. ���� �������� ���� ������ �� �����驜�� �� ${rate}% ��� ��嘪 EFEL ��� ����. ��� �����ਫ਼ � ��填�� �⤜� ���矜��� ��� �⢦� ��� ����.</p>`,null,true);
    body=`<div class="context-heading contract-list-heading"><h3>����梘�� ������</h3>${help}</div>
      ${contracts.length?`<ul class="ct contract-list">${contracts.map(r=>{
        const player=pl(r.pid),expiring=contractEnds(r);
        const cost=Math.ceil(player.price*rate/100/1000)*1000;
        return `<li><button class="contract-row ${expiring?'expires':''}" data-act="pinfo" data-id="${esc(r.pid)}">
          <span class="contract-identity">${faceImg(player,32)}<strong>${esc(player.name)}</strong></span>
          <span class="contract-term"><small>�㥞</small><b>${r.cu==null?'?':'���� '+esc(r.cu)}${expiring?' � �⫦�':''}</b></span>
          <span class="contract-price"><small>�����ਫ਼ / ����</small><b>${exactMoney(cost)}</b></span>
          ${ico('chev','contract-next')}
        </button></li>`;
      }).join('')}</ul>`:'<p class="small muted">��� ��ᨮ��� ����梘�� ������.</p>'}`;
  }
  else if(tab==='finance'){const inc=S.news.filter(n=>n.type==='result'&&n.pay&&n.pay[mt.id]).map(n=>({t:`${n.md}� � ${tname(n.home)} ${n.hs}-${n.as} ${tname(n.away)}`,v:+n.pay[mt.id],ts:n.ts}));
    const tx=[];for(const n of S.news){if(n.type==='transfer'){if(n.to===mt.id)tx.push({t:`����� ${esc(pl(n.pid).name)} ��� ${tname(n.from)}`,v:-n.gp,ts:n.ts});if(n.from===mt.id)tx.push({t:`�颞�� ${esc(pl(n.pid).name)} ���� ${tname(n.to)}`,v:n.gp,ts:n.ts})}
      if(n.type==='buy'&&n.tid===mt.id)tx.push({t:`����� ${esc(pl(n.pid).name)} (���矜���)`,v:-n.price,ts:n.ts});if(n.type==='release'&&n.tid===mt.id)tx.push({t:`����⩣���� ${esc(pl(n.pid).name)}`,v:n.refund,ts:n.ts});if(n.type==='renew'&&n.tid===mt.id)tx.push({t:`�����ਫ਼ ${esc(pl(n.pid).name)}`,v:-n.cost,ts:n.ts});
      if(n.type==='round')for(const i of n.items)if(i[0]===mt.id)tx.push({t:`�稦� ${n.round}: ${esc(pl(i[1]).name)}`,v:-i[2],ts:n.ts})}
    const all=[...inc,...tx].sort((a,b)=>b.ts-a.ts).slice(0,30),bud=cfg().budget||500000;
    body=`<div class="kv"><div>Budget �騘<b>${exactMoney(mt.budget)}</b></div><div>���矜�� ��� ���㩜��<b>${exactMoney(f.free??mt.budget)}</b></div><div>�������⤘ �� ����ᩜ��<b>${exactMoney(f.in_offers||0)}</b></div><div>��柜�� �橫�� <button class="qm" data-act="help" data-id="reserve">?</button><b>${exactMoney(f.reserve||0)}</b></div><div>멦�� ����<b>${exactMoney(mt.earned||0)}</b></div><div>�����⤘ �� ��填��<b>${exactMoney(paid)}</b></div></div>
     <div class="small muted" style="margin:4px 0">Budget ��� ��� ������ ��������櫞�� (${exactMoney(bud)})</div>${bar(mt.budget,bud)}
     <div class="kv" style="margin-top:10px"><div>��� �橫�� ���� EFEL<b>${exactMoney(val)}</b></div></div>
     <h3 class="h3">���㩜��</h3>${all.length?`<div class="ros">${all.map(x=>`<div><span>${x.t} <span class="muted small">${ago(x.ts)}</span></span><b class="${x.v<0?'neg':'up'}">${x.v<0?'?':'+'}${exactMoney(Math.abs(x.v))}</b></div>`).join('')}</div>`:'<p class="small muted">���� �夞�� ��棘.</p>'}
     <p class="small muted">멦�� ��餘: �塞 +${exactMoney(cfg().winBonus)}, ������� +${exactMoney(cfg().drawBonus)}, ��� � ������箦� +${exactMoney(cfg().homeGate||0)} ��� �����㨠�.</p>`}
  else{const ms=S2.fin;body=clubHistory(mt.id)+careerHTML(mt.manager)+`<div class="small muted" style="margin:12px 0 4px">������⩣��� ����</div>${ms.length?`<div class="wkm">${ms.map(m=>{const hm=m.home===mt.id,f2=hm?m.hs:m.as,a=hm?m.as:m.hs;return `<button class="chipm ${f2>a?'W':f2<a?'L':'D'}" data-act="mcard" data-id="${m.id}">${m.md}� ${crest(team(hm?m.away:m.home),16)} ${f2}-${a}</button>`}).join('')}</div>`:'<p class="small muted">���⤘� ��餘� ��棘.</p>'}`}
  return `<div class="club4"><h1 class="ptitle">${ico('shirt','gold')}<span>� ��ᛘ ���</span><button class="fmt" data-act="clubGo" data-id="xi">${esc(formation)}</button></h1>
   <div class="seg club" role="tablist" aria-label="��櫞��� ����暦�">${tabs.map(([k,icon,label,count])=>{
     const selected=tab===k;
     const badge=count?`<b aria-label="${k==='contracts'?'����梘�� ��� �㚦��':'��填�� ��� �橫��'}: ${count}">${count}</b>`:'';
     return `<button type="button" role="tab" id="club-tab-${k}" aria-controls="club-panel" aria-selected="${selected}" tabindex="${selected?0:-1}" class="${selected?'on':''}" data-act="clubTab" data-id="${k}">${ico(icon,'club-tab-icon')}<span>${label}</span>${badge}</button>`;
   }).join('')}</div>
   <div id="club-panel" role="tabpanel" aria-labelledby="club-tab-${tab}">
     ${tab==='xi'?`<section class="pnl pitchwrap">${pitch}</section>`:''}
     <section class="pnl">${body}</section>
   </div></div>`}
/* ---------- ����⢘ manager ---------- */
function mgrStats(uid){const h=(S.mgrHist||[]).filter(x=>x.user_id===uid);let w=0,d=0,l=0,gf=0,ga=0,big=null;
  for(const m of S.allMatches.filter(m=>m.status==='final'&&!m.sim)){for(const x of h){const id=sid(x.club_id);if(m.home!==id&&m.away!==id)continue;const t0=Date.parse(x.started_at),t1=x.ended_at?Date.parse(x.ended_at):Infinity,tu=m.up?Date.parse(m.up):Date.now();if(tu<t0||tu>t1)continue;
    const f=m.home===id?m.hs:m.as,a=m.home===id?m.as:m.hs;gf+=f;ga+=a;f>a?w++:f<a?l++:d++;if(f>a&&(!big||f-a>big.d))big={d:f-a,m,f,a,id}}}
  return {w,d,l,gf,ga,n:w+d+l,big}}
function mgrCard(uid){const p=S.prof?.[uid]||{},st=mgrStats(uid),mt=S.all.find(t=>t.manager===uid),b=badges(uid),titles=(S.archive||[]).filter(a=>a.manager_id===uid&&a.position===1).length;
  const pct=st.n?Math.round(st.w/st.n*100):0,ss=mt?seasonStats(mt.id):null;
  const recSign=mt?(mt.roster||[]).slice().sort((a,b)=>b.paid-a.paid)[0]:null;
  return `<div class="box mgrcard" style="--tc:${esc(mt?.color||'#456')}"><div class="bh">Manager<small>${p.platform?PLAT[p.platform]:''}</small></div>
   <div class="mc-top">${avatar(uid,86)}<div><h2>${esc(S.names[uid]||'Manager')}</h2>${mt?`<button class="clubchip" data-act="tinfo" data-id="${esc(mt.id)}">${crest(mt,26)}<span>${esc(mt.name)}</span></button>`:''}
    <div class="small" style="margin-top:6px">${p.efootball_name?`?? eFootball: <b>${esc(p.efootball_name)}</b>`:''}${p.contact?` � ?? ${esc(p.contact)}`:''}</div></div></div>
   <div class="mc-stats"><div><b>${st.n}</b><span>��餜�</span></div><div><b>${st.w}-${st.d}-${st.l}</b><span>�-�-�</span></div><div><b>${pct}%</b><span>�塜�</span></div><div><b>${st.gf}:${st.ga}</b><span>����</span></div><div><b>${titles}</b><span>�嫢��</span></div></div>
   ${bar(pct,100,'ok')}
   <div class="hl"><div class="small muted" style="margin:10px 0 6px">Highlights</div>
    ${st.big?`<div class="hli">? �����竜�� �塞: <button class="lnk" data-act="mcard" data-id="${st.big.m.id}">${st.big.f}-${st.big.a} vs ${tname(st.big.m.home===st.big.id?st.big.m.away:st.big.m.home)}</button></div>`:''}
    ${recSign?`<div class="hli">?? �����櫜�� ���������: ${plink(recSign.pid)} � ${exactMoney(recSign.paid)}</div>`:''}
    ${ss&&ss.pos?`<div class="hli">?? �騘 ${ss.pos}� �⩞ �� ${ss.s.pts} �. �� ${ss.played} ��餜�</div>`:''}
    ${!st.big&&!recSign?'<p class="small muted">�� highlights ��᭦���� �� ���� ��髦�� ��餜�.</p>':''}</div>
   <div class="badges">${b.map(([i,l])=>`<span class="badge">${i} ${l}</span>`).join('')}</div>
   ${careerHTML(uid).replace('<div class="badges">','<div class="badges" hidden>')}
   ${uid===S.me?'<div class="row" style="justify-content:flex-end;margin-top:10px"><button class="ghost" data-act="profile">���������� �����</button></div>':''}</div>`}

/* ---------- boot ---------- */
let rt=null;const reload=event=>{if(event?.table==='players')priceCache=null;clearTimeout(rt);rt=setTimeout(loadAll,400)};
async function boot(){
  if(!sb){render();return}
  let channel=null;
  function sessionChanged(session){
    const id=session?.user?.id||null;
    if(id===S.me&&id)return;
    if(channel){sb.removeChannel(channel);channel=null}
    if(!$('#ov').hidden)closeM();
    $('#mb').replaceChildren();
    S.me=id;
    priceCache=null;
    S.owner=false;
    S.loaded=false;
    S.loadFailed=false;
    render();
    if(id){
      loadAll();
      channel=sb.channel('efel').on('postgres_changes',{event:'*',schema:'public'},reload).subscribe();
    }
  }
  const {data:{session}}=await sb.auth.getSession();
  sessionChanged(session);
  sb.auth.onAuthStateChange((event,current)=>setTimeout(()=>sessionChanged(current),0));
  setInterval(()=>{if(!document.hidden&&S.me)loadAll()},90000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.me)loadAll()});
}
/* ================= v4 UI (mockups Billy 26/11): header, ������, ���������, � ��ᛘ ��� ================= */
const IC={
  document:'<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 3h13l6 6v20H7z" fill="#244766"/><path d="M20 3v7h6M11 14h11M11 18h9M11 22h5"/></svg>',
  managerOff:'<svg viewBox="0 0 32 32"><circle cx="13" cy="8" r="5" fill="#efd7ac"/><path d="M2 28v-4a11 11 0 0 1 22 0v4" fill="#aac3d6"/><path d="m10 17 3 2 3-2-2 4 1 5-2 2-2-2 1-5z" fill="#14253a"/><circle cx="25" cy="23" r="7" fill="#ac2c45"/><path d="m22 20 6 6m0-6-6 6" stroke="#fff" stroke-width="2"/></svg>',
  fans:'<svg viewBox="0 0 32 32"><g fill="currentColor"><circle cx="16" cy="10" r="4"/><circle cx="6" cy="12" r="3"/><circle cx="26" cy="12" r="3"/><path d="M9 27v-4a7 7 0 0 1 14 0v4zM1 25v-4a5 5 0 0 1 8-4 10 10 0 0 0-2 8zm24 0a10 10 0 0 0-2-8 5 5 0 0 1 8 4v4z"/></g></svg>',
  pitch:'<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="3" width="24" height="26" rx="2"/><path d="M4 16h24M10 3v5h12V3M10 29v-5h12v5"/><circle cx="16" cy="16" r="4"/></svg>',
  mail:'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 4h20v16H2zm2 2 8 6 8-6zm16 2-8 6-8-6v10h16z"/></svg>',
  user:'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 12c5 0 9 3 9 7v1H3v-1c0-4 4-7 9-7z"/></svg>',
  bell:'<svg viewBox="0 0 24 24"><path d="M12 22a2.5 2.5 0 0 0 2.4-2h-4.8a2.5 2.5 0 0 0 2.4 2zm7-6V11a7 7 0 0 0-5.5-6.8V3a1.5 1.5 0 0 0-3 0v1.2A7 7 0 0 0 5 11v5l-2 2v1h18v-1z"/></svg>',
  cal:'<svg viewBox="0 0 24 24"><path d="M7 2h2v2h6V2h2v2h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2zM5 10v10h14V10zm2 2h3v3H7zm5 0h3v3h-3z"/></svg>',
  clip:'<svg viewBox="0 0 24 24"><path d="M9 2h6a1 1 0 0 1 1 1v1h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2V3a1 1 0 0 1 1-1zm1 2v2h4V4zM7 10v2h2v-2zm4 0v2h6v-2zm-4 4v2h2v-2zm4 0v2h6v-2z"/></svg>',
  target:'<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 10 10h-2a8 8 0 1 1-8-8zm0 4a6 6 0 1 0 6 6h-2a4 4 0 1 1-4-4zm0 4a2 2 0 1 0 2 2l7-7V2h-2v1.6z"/></svg>',
  chart:'<svg viewBox="0 0 24 24"><path d="M3 20h4V12H3zm7 0h4V8h-4zm7 0h4V3h-4z"/></svg>',
  lock:'<svg viewBox="0 0 24 24"><path d="M12 2a5 5 0 0 1 5 5v3h1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h1V7a5 5 0 0 1 5-5zm0 2a3 3 0 0 0-3 3v3h6V7a3 3 0 0 0-3-3zm0 9a2 2 0 0 0-1 3.7V19h2v-2.3A2 2 0 0 0 12 13z"/></svg>',
  unlock:'<svg viewBox="0 0 24 24"><path d="M12 2a5 5 0 0 1 5 5h-2a3 3 0 0 0-6 0v3h9a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h1V7a5 5 0 0 1 5-5zm0 11a2 2 0 0 0-1 3.7V19h2v-2.3A2 2 0 0 0 12 13z"/></svg>',
  search:'<svg viewBox="0 0 24 24"><path d="M10 3a7 7 0 0 1 5.6 11.2l5.1 5.1-1.4 1.4-5.1-5.1A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/></svg>',
  filter:'<svg viewBox="0 0 24 24"><path d="M3 6h10v2H3zm14 0h4v2h-4zm-3-2h2v6h-2zM3 16h4v2H3zm8 0h10v2H11zm-3-2h2v6H8z"/></svg>',
  star:'<svg viewBox="0 0 24 24"><path d="m12 2 3 6.6 7.2.7-5.4 4.8 1.6 7.1L12 17.5l-6.4 3.7 1.6-7.1L1.8 9.3 9 8.6z"/></svg>',
  chev:'<svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7-1.4-1.4 5.6-5.6-5.6-5.6z"/></svg>',
  swap:'<svg viewBox="0 0 24 24"><path d="M7 7h11l-3-3 1.4-1.4L21.8 8l-5.4 5.4L15 12l3-3H7zm10 10H6l3 3-1.4 1.4L2.2 16l5.4-5.4L9 12l-3 3h11z"/></svg>',
  news:'<svg viewBox="0 0 24 24"><path d="M4 4h13v15a1 1 0 0 0 2 0V8h2v11a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V4zm3 3v4h7V7zm0 6v2h7v-2zm0 4v2h7v-2z"/></svg>',
  shirt:'<svg viewBox="0 0 24 24"><path d="M8 3 3 6v4h3v11h12V10h3V6l-5-3c-.5 1.5-2 2.5-4 2.5S8.5 4.5 8 3z"/></svg>',
  coins:'<svg viewBox="0 0 24 24"><path d="M9 3c3.9 0 7 1.3 7 3s-3.1 3-7 3-7-1.3-7-3 3.1-3 7-3zM2 8.5C3.4 9.8 6 10.5 9 10.5s5.6-.7 7-2V10c0 1.7-3.1 3-7 3s-7-1.3-7-3zm0 4c1.4 1.3 4 2 7 2s5.6-.7 7-2V14c0 1.7-3.1 3-7 3s-7-1.3-7-3zM18 9.1c2.4.4 4 1.3 4 2.4 0 1.4-2.4 2.5-5.6 2.9.4-.4.6-.9.6-1.4V9zm-1 6.3c2.9-.3 5-1.4 5-2.6v2.7c0 1.5-2.6 2.7-6 3 .6-.5 1-1 1-1.6z"/></svg>',
  wave:'<svg viewBox="0 0 24 24"><path d="M3 18 9 12l4 4 8-9v4h2V4h-7v2h4l-7 7.9-4-4-7.4 7.5z"/></svg>'
};
const ico=(k,c)=>`<span class="ic ${c||''}" aria-hidden="true">${IC[k]||''}</span>`;
const goTo=(a,inner,cls)=>a.startsWith('#')?`<a class="${cls||''}" href="${a}">${inner}</a>`:`<button class="${cls||''}" ${a}>${inner}</button>`;

/* ---- ������櫞��� � ������壜��: t �嫢��, s ��櫠����, a ��⨚��� (#hash � data-act), row � ��㨞� ������ ---- */
function officeAlert(icon,title,detail,action,{count,club,warning=false}={}){
  const symbol=`<span class="office-symbol" aria-hidden="true">${club?crest(club,29):''}${ico(icon)}${count!=null?`<b class="symbol-count">${count}</b>`:''}${warning?'<i class="symbol-warning">!</i>':''}</span>`;
  const inside=`${symbol}<span class="alert-copy"><strong>${title}</strong><small>${detail}</small></span>${ico('chev')}`;
  return action.startsWith('#')?`<a class="office-alert" href="${action}">${inside}</a>`:`<button type="button" class="office-alert" ${action}>${inside}</button>`;
}
function myTodoItems(mt){const L=[],B='style="min-height:34px;padding:0 10px"';
  for(const r of mt.roster||[])if(r.activation==='pending')L.push({t:`��������垩� ��� ${esc(pl(r.pid).name)}`,s:r.deadline?'��������ੜ � '+fmtD(new Date(r.deadline)):'��������ੜ 櫠 ⮜�� ��� �ᨫ�',a:`data-act="pinfo" data-id="${esc(r.pid)}"`,
    row:`<div><span>${actChip(r)} ��������垩� ��� <b>${plink(r.pid)}</b> <button class="qm" data-act="help" data-id="activation" aria-label="�� �夘�">?</button>${r.deadline?' � '+fmtDT(r.deadline):''}</span><span class="row" style="gap:6px"><button ${B} data-act="actConfirm" data-id="${r.pid}">�� ��� �ᨫ�</button><button class="ghost" ${B} data-act="actUnable" data-id="${r.pid}">��� �����</button></span></div>`});
  const inc=S.offers.filter(o=>o.status==='open'&&o.turn===mt.id);
  if(inc.length)L.push({t:`${inc.length} ${inc.length>1?'����ᩜ�� �����⤦��':'��櫘�� �����⤜�'} ��ᤫ���`,s:'�������, ��樨��� � ������櫘��',a:'#transfers',
    row:officeAlert('mail','����ᩜ�� ���������',`${inc.length} �� ������� ��ᤫ����`,'#transfers',{count:inc.length})});
  for(const m of S.allMatches.filter(m=>m.status==='reported'&&(m.home===mt.id||m.away===mt.id)&&m.by!==mt.id))
    L.push({t:`��������ੜ �� ${m.hs}-${m.as}`,s:`${esc(team(m.home)?.name||'')} - ${esc(team(m.away)?.name||'')}`,a:`data-act="gomd" data-id="${m.id}"`,
      row:`<div><span>��������ੜ �� <b>${tname(m.home)} ${m.hs}-${m.as} ${tname(m.away)}</b></span><button ${B} data-act="confirm" data-id="${m.id}">�੫�</button></div>`});
  for(const m of S.allMatches.filter(m=>m.status!=='final'&&m.tprop&&!m.tagreed&&m.tpropBy!==mt.id&&(m.home===mt.id||m.away===mt.id)))
    L.push({t:`��櫘�� 騘� ��� ��� ${m.md}�`,s:`��� ${esc(team(m.tpropBy)?.name||'')} � ${m.slots.length} ${m.slots.length>1?'�������':'�������'}`,a:`data-act="gomd" data-id="${m.id}"`,
      row:officeAlert('cal',`��櫘�� 騘� � ${tname(m.tpropBy)}`,m.slots.map(x=>fmtDT(x)).join(' � '),`data-act="gomd" data-id="${m.id}"`)});
  const ends=(mt.roster||[]).filter(contractEnds);
  if(ends.length)L.push({t:`${ends.length} ${ends.length>1?'����梘�� �㚦��':'����梘�� �㚜�'}`,s:'�����ੜ ��填��',a:'data-act="clubGo" data-id="contracts"',
    row:officeAlert('document','�㥞 ���������',`${ends.length} ���� �����ਫ਼ ��� �⢦� ��� ����`,'data-act="clubGo" data-id="contracts"',{count:ends.length,warning:true})});
  for(const m of S.allMatches.filter(m=>m.status==='disputed'&&(m.home===mt.id||m.away===mt.id)))
    L.push({t:'������ ��� ����',s:`${esc(team(m.home)?.name||'')} - ${esc(team(m.away)?.name||'')}: ���驫� ����`,a:`data-act="gomd" data-id="${m.id}"`,
      row:`<div><span><span class="tag n">������</span> ${tname(m.home)} - ${tname(m.away)}: ���驫� ����</span><button class="ghost" ${B} data-act="gomd" data-id="${m.id}">ꤦ����</button></div>`});
  if(cfg().biddingOpen)L.push({t:`�稦� �������� ${cfg().round}`,s:`${myBids().length}/${cfg().bidsPerRound||8} ��������${cfg().deadline?' � � '+esc(cfg().deadline):''}`,a:'#market',
    row:officeAlert('coins',`��������� � �稦� ${cfg().round}`,`${myBids().length}/${cfg().bidsPerRound||8} ��������${cfg().deadline?' � � '+esc(cfg().deadline):''}`,'#market')});
  return L}
function myTodos(mt){return myTodoItems(mt).map(x=>x.row)}

/* ---- header ---- */
function renderHeader(){const mt=myTeam(),c=cfg();
  $('#topCrest').innerHTML=mt?crest(mt,46):'';
  $('#lname').textContent=mt?mt.name:'eFootball Evolution League';
  $('#lsub').textContent=mt?(S.names[S.me]||''):(S.me?'��� ⮜�� �碢��� ��棘':'');
  let ph=c.phase==='season'?`���� ${c.seasonNo||1}`:c.phase==='offseason'?'���� ����':c.biddingOpen?`�稦� ${c.round||1}`:'��婠�� ����';
  $('#phase').textContent=ph;$('#phase').classList.toggle('live',!!c.biddingOpen||!!c.windowOpen);
  $('#phase').title=c.windowOpen?'� ����������� �夘� �������':c.biddingOpen?'������� �稦� ��������':'';
  $('#hbar').hidden=!S.me;
  $('#authBtn').innerHTML=S.me?`<button class="hprof" data-act="profile" title="�� ����� ���">${avatar(S.me,40)}<span>�����</span></button>`:'';
  $('#gpchip').textContent=mt?euroLabel(S.fin?.free??mt.budget):'?';
  const n=mt?myTodoItems(mt).length:0;$('#bell').classList.toggle('on',n>0);$('#bell').setAttribute('aria-label',n?`�������㩜��: ${n}`:'�������㩜��');}

/* ---- ������ ---- */
function sumCard(mt){const S2=seasonStats(mt.id),B=boardTarget(mt.id),ppg=S2.played?(S2.s.pts/S2.played).toFixed(2):'?',ok=S2.pos&&S2.pos<=B.tgt;
  return `<section class="sum" style="--tc:${esc(mt.color||'#456')}"><div class="sum-l"><div class="stad" aria-hidden="true"></div><button class="sum-crest" data-act="tinfo" data-id="${esc(mt.id)}" aria-label="${esc(mt.name)}">${crest(mt,120)}</button></div>
   <div class="sum-r"><div class="lbl">${esc(mt.name)}</div>
    <div class="sum-k"><div class="skp"><b>${S2.pos||'?'}${S2.pos?'<sup>�</sup>':''}</b><span>�⩞</span></div><div><b>${S2.s.pts||0}</b><span>������</span></div><div><b>${S2.played}</b><span>��餜�</span></div><div><b>${ppg}</b><span>�/��</span></div></div>
    <div class="sum-p"><span>��榛�� ����</span><div class="sum-pr">${bar(S2.played,S2.total)}<b>${S2.played}/${S2.total}</b></div></div>
    <button class="goal ${ok?'ok':''}" data-act="goal">${ico('target')}<span>��殦� ���塞���: <b>${B.label}</b></span></button></div></section>`}
function formCard(mt){const f=(seasonStats(mt.id).s.form||[]).slice(-5);
  return `<section class="pnl"><div class="ph">${ico('wave')}<b>�樣�</b><small>(�������妠 5)</small></div><div class="frm">${f.length?f.map(x=>`<i class="fm ${x}" title="${x==='W'?'�塞':x==='D'?'�������':'쫫�'}">${x==='W'?'�':x==='D'?'�':'�'}</i>`).join(''):'<span class="small muted form-empty">���⤘� ��餘� ��棘.</span>'}</div></section>`}
function nextStepCard(mt){const L=myTodoItems(mt),x=L[0];let inner;
  if(x)inner=goTo(x.a,`${ico('clip')}<span class="ns-t"><b>${x.t}</b><small>${x.s}</small></span>${ico('chev','chv')}`,'ns-row');
  else{const nm=S.allMatches.filter(m=>m.status!=='final'&&(m.home===mt.id||m.away===mt.id)).sort((a,b)=>a.md-b.md)[0];
    inner=nm?goTo(`data-act="mcard" data-id="${nm.id}"`,`${ico('clip')}<span class="ns-t"><b> ���ᥜ�</b><small>���壘�� ��� ${nm.md}� �� ${esc(team(nm.home===mt.id?nm.away:nm.home)?.name||'')}</small></span>${ico('chev','chv')}`,'ns-row')
      :goTo('#market',`${ico('clip')}<span class="ns-t"><b> ���ᥜ�</b><small>�ᥜ ��婮��� ���� �����</small></span>${ico('chev','chv')}`,'ns-row')}
  return `<section class="pnl ns"><div class="ph">${ico('clip')}<b>�� ��棜�� �㣘 ���</b>${L.length>1?`<button class="lnk more" data-act="todos">+${L.length-1}</button>`:''}</div>${inner}</section>`}
function weekCard(mt){const wk=Date.now()-7*864e5,id=mt.id,ms=S.allMatches.filter(m=>m.status==='final'&&(m.home===id||m.away===id)&&m.up&&Date.parse(m.up)>=wk);
  let w=0,d=0,l=0,gf=0,ga=0,inc=0;for(const m of ms){const f=m.home===id?m.hs:m.as,a=m.home===id?m.as:m.hs;gf+=f;ga+=a;f>a?w++:f<a?l++:d++}
  for(const n of S.news)if(n.ts>=wk&&n.type==='result'&&n.pay&&n.pay[id])inc+=+n.pay[id];
  let mv=0;for(const n of S.news){if(n.ts<wk)continue;if(n.type==='transfer'){if(n.to===id)mv-=n.gp||0;if(n.from===id)mv+=n.gp||0}if(n.type==='buy'&&n.tid===id)mv-=n.price;if(n.type==='release'&&n.tid===id)mv+=n.refund;if(n.type==='renew'&&n.tid===id)mv-=n.cost;if(n.type==='round')for(const i of n.items)if(i[0]===id)mv-=i[2]}
  const net=inc+mv;
  return `<section class="pnl wkc action-tile"><div class="ph">${ico('chart','gold')}<b>� �����ᛘ ���</b><span class="more" aria-hidden="true">${ico('chev')}</span></div>
   <div class="wtiles"><div class="wt"><b>${ms.length}</b><span>��餜�</span></div><div class="wt"><b class="cW">${w}</b><span>�塜�</span></div><div class="wt"><b>${d}</b><span>������圪</span></div><div class="wt"><b class="cL">${l}</b><span>㫫��</span></div><div class="wt"><b>${gf}-${ga}</b><span>����</span></div><div class="wt"><b class="${net<0?'cL':'cW'}">${net<0?'?':'+'}${euroLabel(Math.abs(net))}</b><span>������ ⩦��</span></div></div><button type="button" class="tile-hit" data-act="week" aria-label="� �����ᛘ ��� � ������⨜���"></button></section>`}
function nextMatchCard(mt){const nm=S.allMatches.filter(m=>m.status!=='final'&&(m.home===mt.id||m.away===mt.id)).sort((a,b)=>a.md-b.md)[0];
  if(!nm)return `<section class="pnl nmc"><div class="ph">${ico('cal')}<b>��棜��� ��餘�</b></div><p class="small muted" style="text-align:center;margin:18px 0">� ���� ��� �������韞��.</p></section>`;
  const when=nm.tagreed?fmtDT(nm.tagreed):`${fmtD(mdDate(nm.md))} � 騘 ���� ������`;
  return `<section class="pnl nmc"><div class="ph">${ico('cal')}<b>��棜��� ��餘�</b></div>
   <div class="nm-l">${esc(leagueName(nm.league_id))} � ${nm.md}� ��ठ�����</div>${isLive(nm)?'<div class="livebadge">?? ��坜��� �騘</div>':derbyTag(nm)}
   <div class="nm-vs"><button class="nm-t" data-act="tinfo" data-id="${esc(nm.home)}">${crest(team(nm.home),54)}<span>${tname(nm.home)}</span></button><i>VS</i><button class="nm-t" data-act="tinfo" data-id="${esc(nm.away)}">${crest(team(nm.away),54)}<span>${tname(nm.away)}</span></button></div>
   <div class="nm-d">${ico('cal')}<span>${when}</span></div>
   <button class="pbtn" data-act="mcard" data-id="${nm.id}">����⢘ ��餘 ${ico('chev')}</button></section>`}
function xiCard(mt){return `<section class="pnl xic"><div class="ph">${ico('shirt','gold')}<b>�����ᛘ</b><a class="fmt" href="#club">${esc(getLU(mt).f)}</a></div>${lineup(mt)}</section>`}
const NTAG={renew:'�����ਫ਼',transfer:'���������',agreed:'���������',buy:'��桫���',release:'����⩣����',contract_end:'�㥞 �������妬',result:'����⢜���',round:'�稦� ��������',prizes:'맘���',note:'������ਫ਼'};
function newsMedia(n){const pid=n.pid,club=team(n.to||n.tid||n.home);
  if(pid){const p=pl(pid);return `<div class="nc-m pl" style="--tc:${esc(club?.color||'#1b3a6b')}"><div class="nc-crest">${club?crest(club,40):''}</div><div class="nc-face">${faceImg(p,118)}</div><div class="nc-ovr"><b>${p.ovr}</b><span>${esc(p.pos)}</span></div></div>`}
  if(n.type==='result')return `<div class="nc-m rs"><div>${crest(team(n.home),46)}</div><b>${n.hs}<i>-</i>${n.as}</b><div>${crest(team(n.away),46)}</div></div>`;
  return `<div class="nc-m gx"><img src="logo.jpg" alt=""></div>`}
function newsCard(){const hum=id=>id&&team(id)&&!team(id).is_auto,
  L=S.news.filter(n=>n.type==='note'||n.type==='round'||n.type==='prizes'||hum(n.tid)||hum(n.from)||hum(n.to)||hum(n.home)).slice(0,6);
  return `<section class="pnl ncc"><div class="ph">${ico('news','gold')}<b>�� ��� �嚡��</b><a class="lnk more" href="#paper" aria-label="������囘">${ico('chev')}</a></div>
   ${L.length?`<div class="ncar" id="ncar">${L.map(n=>{const x=newsLine(n);return `<article class="nc">${newsMedia(n)}<div class="nc-b"><span class="nc-tag">${NTAG[n.type]||'��'}</span><div class="nc-h">${x.h}</div><div class="nc-s">${n.type==='round'?'':x.b}</div><small>${ago(n.ts)}</small></div></article>`}).join('')}</div>
   <div class="ndots">${L.map((_,i)=>`<button class="${i?'':'on'}" data-act="ncar" data-id="${i}" aria-label="�� ${i+1}"></button>`).join('')}</div>`:'<p class="small muted">�� ��高 �� �����坦���� �礫���.</p>'}</section>`}
function vHome(){
  const hl=S.leagues.find(l=>l.kind==='human')?.id;if(S.lg!==hl){S.lg=hl;applyLeague()}
  const mt=myTeam(),st=standings();
  if(!mt)return `<section class="pnl"><div class="ph"><b>� ��ᛘ ���</b></div><p class="muted">��� ⮜�� �碢��� ��棘. ��ᢜ�� ⤘� ���矜�� ��� �� ����� ��� �嚡�.</p><a href="#teams"><button>��ᢜ�� �碢���</button></a></section>${newsCard()}`;
  const n=st.length,tb=st.map((s,i)=>`<tr class="${i===0?'z1':i>=n-1&&n>3?'zl':'zm'} ${s.id===mt.id?'me':''}"><td class="ps">${i<3&&s.p>0?`<img src="m${i+1}.jpg" alt="${i+1}">`:i+1}</td><td>${crest(team(s.id),20)}</td><td class="n">${tlink(s.id)}</td><td class="num muted">${s.p}</td><td class="num pts">${s.pts}</td></tr>`).join('');
  const rec=S.all.flatMap(t=>(t.roster||[]).map(r=>({t,r}))).sort((a,b)=>b.r.paid-a.r.paid).slice(0,3);
  const my=S.allMatches.filter(m=>m.home===mt.id||m.away===mt.id).sort((a,b)=>a.md-b.md),nx=my.find(m=>m.status!=='final');
  const recent=my.filter(m=>m.status==='final').slice(-2).reverse(),upcoming=my.filter(m=>m.status!=='final').slice(0,3);
  const highlighted=new Set([...recent,...upcoming].map(m=>m.id)),remaining=my.filter(m=>!highlighted.has(m.id));
  const matchCard=m=>{
    const final=m.status==='final',info=final?resultDate(m):{date:m.tagreed?new Date(m.tagreed):mdDate(m.md),label:m.tagreed?'����ञ�⤞ ⤘���':'��暨����'};
    const status=final?'������':m.status==='reported'?'���� ��������ਫ਼':m.status==='disputed'?'�� ������':m.tagreed?'�����㟞��':'��������';
    return `<button class="office-fixture ${nx&&m.id===nx.id?'next':''}" data-act="mcard" data-id="${esc(m.id)}">
      <span class="office-fixture-top"><span>${esc(m.md)}� ��ठ�����</span><span class="office-fixture-status ${final?'finished':''}">${status}</span></span>
      <span class="office-fixture-teams"><span class="office-fixture-side">${crest(team(m.home),30)}<b>${tname(m.home)}</b></span><strong class="office-fixture-score">${final?esc(m.hs)+'?'+esc(m.as):'vs'}</strong><span class="office-fixture-side away">${crest(team(m.away),30)}<b>${tname(m.away)}</b></span></span>
      <span class="office-fixture-date">${resultTime(info)}<span aria-hidden="true">?</span></span></button>`;
  };
  const group=(title,rows)=>rows.length?`<div class="office-fixture-group"><h3>${title}</h3><div class="office-fixture-grid">${rows.map(matchCard).join('')}</div></div>`:'';
  const cal=my.length?`<div class="office-schedule">${group('��棜��� ��餜�',upcoming)}${group('��橭��� ������⩣���',recent)}${remaining.length?`<details class="office-fixture-more"><summary>������� ��梦��� ���� <span>${remaining.length}</span></summary><div class="office-fixture-grid">${remaining.map(matchCard).join('')}</div></details>`:''}</div>`:'<p class="office-fixture-empty">��� ��ᨮ�� ��棞 ��暨���� ����.</p>';

  const ros=mt.roster||[],c={GK:0,DEF:0,MID:0,FWD:0};for(const r of ros)c[grp(pl(r.pid).pos)]++;
  return `<div class="home4">${sumCard(mt)}${roundResults()}
   <div class="pair">${formCard(mt)}${nextStepCard(mt)}</div>
   <div class="pair">${weekCard(mt)}${nextMatchCard(mt)}</div>
   <div class="pair">${xiCard(mt)}${newsCard()}</div>
   ${paperTeaser()}
   <div class="more4">${officeHTML(mt)}
    <section class="box budget-tile action-tile"><div class="bh">Budget<small>${ros.length}/${MAXR} ��填�� � <span class="tile-hint">��᢬�� ?</span></small></div><div class="big">${leagueMoney(mt.budget)}</div><div class="small muted" style="margin-top:8px">${Object.keys(QUOTA).map(g=>`${GNAME[g]} ${c[g]}/${QUOTA[g]}`).join(' � ')}</div><button type="button" class="tile-hit" aria-label="��᢬�� budget" data-act="gpinfo"></button></section>
    <section class="box"><div class="bh">${esc(leagueName(S.lg))}<small><a href="#table" style="color:#cfe0ff"></a></small></div>${n?`<table class="st"><thead><tr><th></th><th></th><th></th><th class="num" title="��餜�">��</th><th class="num" title="������">�</th></tr></thead><tbody>${tb}</tbody></table>`:''}</section>
    <section class="box"><div class="bh">���������-����</div>${rec.length?`<table class="st"><tbody>${rec.map((x,i)=>`<tr class="zm"><td class="ps">${i+1}</td><td>${crest(x.t,20)}</td><td class="n">${plink(x.r.pid)}</td><td class="num"><b>${exactMoney(x.r.paid)}</b></td></tr>`).join('')}</tbody></table>`:'<p class="muted small">���� ��������� ��棘.</p>'}</section>
    <section class="box cal"><div class="bh">��暨����<small>${esc(mt.name)}</small></div>${cal}</section></div>
   <div class="org"><img src="shield2.jpg" alt="" style="border-radius:6px"><img src="billy.jpg" alt="">eFootball Evolution League � ������ਫ਼: Billy the Professor</div></div>`}

/* ---- ��������� ---- */
if(!S.sf)S.sf={q:'',av:'free',sort:'ovr',pos:'',g:'',omin:'',omax:'',pmax:'',afford:false,adv:false,offset:0};
function scoutRows(f){const mt=myTeam(),q=searchName(f.q),SL=shortSet();
  const free=S.fin?.free??mt?.budget??Infinity,n=v=>v===''||v==null?null:+v,omin=n(f.omin),omax=n(f.omax),pmax=n(f.pmax);
  let rows=S.cat.filter(p=>{const o=ownerOf(p.id);if(p.marketAlternative&&!o&&!SL.has(p.id)&&!S.bids.some(b=>b.pid===p.id))return false;
    if(q&&!p.search.includes(q))return false;if(f.pos&&p.pos!==f.pos)return false;if(f.g&&grp(p.pos)!==f.g)return false;
    if(omin!=null&&(p.maxRating??p.ovr)<omin)return false;if(omax!=null&&(p.maxRating??p.ovr)>omax)return false;if(pmax!=null&&euros(p.price)>pmax*1e6)return false;
    if(f.av==='short'&&!SL.has(p.id))return false;if(f.av==='free'&&o)return false;if(f.av==='human'&&!(o&&!o.is_auto))return false;if(f.av==='auto'&&!(o&&o.is_auto))return false;if(f.av==='mine'&&!(o&&mt&&o.id===mt.id))return false;
    if(f.afford&&!o&&p.price>free)return false;return true});
  const so={ovr:(a,b)=>(b.maxRating??b.ovr)-(a.maxRating??a.ovr)||b.price-a.price,pdesc:(a,b)=>b.price-a.price||b.ovr-a.ovr,pasc:(a,b)=>a.price-b.price||b.ovr-a.ovr,value:(a,b)=>(b.ovr/b.price)-(a.ovr/a.price)||b.ovr-a.ovr,name:(a,b)=>a.name.localeCompare(b.name)}[f.sort];
  return so?rows.sort(so):rows}
function scoutAct(p){const mt=myTeam(),o=ownerOf(p.id),c=cfg(),draft=c.phase!=='season';
  if(!mt)return `<button class="pbtn sm" data-act="pinfo" data-id="${esc(p.id)}">�ᨫ� ${ico('chev')}</button>`;
  if(o&&o.id===mt.id)return '<span class="tag">���� ���</span>';
  if(o&&!draft)return `<button class="pbtn sm" data-act="offerM" data-id="${esc(p.id)}">��櫘�� ${ico('chev')}</button>`;
  if(!o&&draft&&c.biddingOpen)return `<button class="pbtn sm" data-act="gomkt" data-id="${esc(p.id)}">�������� ${ico('chev')}</button>`;
  if(!o&&!draft&&c.windowOpen)return `<button class="pbtn sm" data-act="buy" data-id="${esc(p.id)}">����� ${ico('chev')}</button>`;
  return `<button class="sbtn sm" data-act="pinfo" data-id="${esc(p.id)}" title="${!o&&!draft?'���矜���: ����᝜��� 櫘� ���奜� � �����������':''}">�ᨫ� ${ico('chev')}</button>`}
function ownTag(p){const o=ownerOf(p.id);return o?`<span class="own">${crest(o,16)} ${esc(o.abbr||o.name)}</span>`:'<span class="own fr">���矜���</span>'}
function scoutRow(p){return `<div class="srow">${starBtn(p.id)}<button class="cbtn sface" data-act="pinfo" data-id="${esc(p.id)}" aria-label="${esc(p.name)}">${faceImg(p,52)}</button>
  <div class="s-n"><button class="lnk nm" data-act="pinfo" data-id="${esc(p.id)}">${esc(p.name)}${dupTag(p.id)}</button><div class="s-m"><span class="posb ${grp(p.pos)}">${esc(p.pos)}</span><span class="ovrb"><small>${p.maxRating?'MAX':'OVR'}</small><b>${p.maxRating??p.ovr}</b></span></div>${ownTag(p)}</div>
  <div class="s-v"><div class="v1">${ico('coins')}<span><small>EFEL</small>${leagueMoney(p.price)}</span></div></div>
  <div class="s-a">${scoutAct(p)}</div></div>`}
function topTarget(rows){const mt=myTeam(),saved=shortSet();const eligible=rows.filter(p=>p.ovr&&!(mt&&ownerOf(p.id)?.id===mt.id));return eligible.filter(p=>saved.has(p.id)).sort((a,b)=>b.ovr-a.ovr)[0]||eligible[0]}
function vTransfers(){
  const mt=myTeam(),maxR=cfg().counterRounds||4,tab=S.trTab||'turn',open=cfg().windowOpen,W0=nextWindow(),f=S.sf;
  const mine=mt?S.offers.filter(o=>o.to===mt.id||o.from===mt.id):[];
  const L={turn:mine.filter(o=>o.status==='open'&&o.turn===mt.id),wait:mine.filter(o=>o.status==='open'&&o.turn!==mt.id),agreed:mine.filter(o=>o.status==='agreed'),mine:mine.filter(o=>!['open','agreed'].includes(o.status)).slice(0,24)};
  const Wm=worldMoves(),wf=S.trWorld||'all',Wv=Wm.filter(x=>wf==='all'||(wf==='human'?!team(x.to)?.is_auto:team(x.to)?.is_auto)).slice(0,40);
  const ws=(S.windows||[]).filter(w=>w.to>=isoD(new Date())),wn=open?(inWindow(isoD(new Date()))||ws[0]):ws[0];
  const wdate=wn?new Date((open?wn.to:wn.from)+'T12:00:00Z').toLocaleDateString('el-GR',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}):'?';
  const banner=`<section class="market-status">${ico(open?'unlock':'lock')}<div><b>${open?'������� �����������':'������� �����������'}</b>
    ${wn?`<small>${open?'���夜�':'���嚜�'} ${esc(wdate)}</small>`:''}
    ${open?'':'<small>�� �����圪 �����ਦ礫�� � ��������圪.</small>'}</div>
    ${helpBubble('���検� ���������',`<p>������ �� ���墜�� ��櫘�� �� �碢��� 梞 �� ����. �� ������� �����������, �� �����圪 �������餦���� ᣜ�� ��� �� ���矜��� ����ᝦ���� ��� ������ ����.</p><p>�ៜ ��櫘�� ⮜� �� ${maxR} �稦�� ��������ᩜ�. � ���� EFEL ������ ��� ��� ���� ��� �ᨫ�� �� GP (1 GP = 1.000 ?). ��� �����因 ����餜�� �ᤫ� �� 因� GP.</p>`,null,true)}</section>`;
  const actsFor=o=>{if(!mt||o.status!=='open')return '';const b=o.from===mt.id;
    if(o.turn===mt.id)return `<button data-act="accept" data-id="${o.id}">${open?'�������':'������� (���������)'}</button>${o.round<maxR?`<button class="ghost" data-act="counter" data-id="${o.id}"> ������櫘��</button>`:''}<button class="ghost" data-act="reject" data-id="${o.id}">${b?'��橬���':'��樨���'}</button>`;
    return `<button class="ghost" data-act="reject" data-id="${o.id}">${b?'��橬��� ��櫘���':'���ਫ਼'}</button>`};
  const empty={turn:'���� ��櫘�� ��� �����⤜� ��� ��ᤫ��� ���.',wait:'��� ⮜�� ������� ����ᩜ��. ���� ��填� ������� ��� �᫘ ?��櫘��?.',agreed:'���� ��������� ���� �� ������.',mine:'��� ��ᨮ�� �������� ��棘.'};
  let body;
  if(tab==='world')body=`<div class="fchips" style="margin:0 0 10px">${[['all','�'],['human','Managers'],['auto','���棘���']].map(([k,l])=>`<button class="fchip ${wf===k?'on':''}" data-act="trWorld" data-id="${k}">${l}</button>`).join('')}</div>${Wv.length?`<div class="ttiles">${Wv.map(tTile).join('')}</div>`:'<p class="empty">���� �夞�� ��棘.</p>'}`;
  else{const arr=L[tab]||[];body=arr.length?`<div class="deals">${arr.map(o=>dealCard(o,actsFor(o))).join('')}</div>`:`<p class="tempty">${empty[tab]}</p>`}
  const availability=[['free','�椦 ���矜���'],['all','�'],['human','�� managers'],['auto','�� ���棘����'],['mine','�� ����� ���'],['short','? ��殦� ���']];
  const scoutFilters=[
    availability.find(([key])=>key===f.av)?.[1],
    f.q.trim()&&`?${f.q.trim()}?`,f.g&&GNAME[f.g],f.pos,
    f.omin!==''&&`OVR � ${f.omin}`,f.omax!==''&&`OVR � ${f.omax}`,
    f.pmax!==''&&`��� � ${Number(f.pmax).toLocaleString('el-GR')} ����. ?`,
    f.afford&&'���� budget'
  ].filter(Boolean);
  const rows=scoutRows(f),offset=Math.min(f.offset||0,Math.max(0,Math.ceil(rows.length/30)-1)*30),shown=rows.slice(offset,offset+30),tt=offset?null:topTarget(shown),advOn=!!(f.g||f.omin||f.omax||f.pmax||f.afford),isTop=tt&&shortSet().has(tt.id);
  const top=tt?`<section class="toptg"><div class="tt-face" style="--tc:${esc(ownerOf(tt.id)?.color||'#1b3a6b')}">${faceImg(tt,96)}</div><div class="tt-b"><span class="ribbon">${ico('star')} ${isTop?'������妪 ��殦�':'������妪 ��� �婫�'}</span><button class="lnk tt-n" data-act="pinfo" data-id="${esc(tt.id)}">${esc(tt.name)}</button><div class="s-m"><span class="posb ${grp(tt.pos)}">${esc(tt.pos)}</span><span class="ovrb"><small>${tt.maxRating?'MAX':'OVR'}</small><b>${tt.maxRating??tt.ovr}</b></span>${ownTag(tt)}</div></div>
     <div class="tt-v"><div><small>EFEL</small>${leagueMoney(tt.price)}</div></div><div class="tt-a">${scoutAct(tt)}</div></section>`:'';
  const emptyScout=`<div class="market-empty" role="status"><b>��� ��⟞��� ��填��</b>
    <span>${f.av==='short'&&!shortSet().size?'�᫘ �� ? �� ⤘� ��填� ��� �� ��� �����⩜�� ����� ��殦�� ���.':'���壘�� ᢢ� ����㫞�� � ���ᨠ�� �� �墫��.'}</span>
    ${S.cat.length?`<button class="ghost" data-act="sreset" data-id="all">��������� �墫��</button>`:''}</div>`;
  const chip=(k,l)=>`<button class="sch ${f.av===k?'on':''}" data-act="sav" data-id="${k}">${l}</button>`;
  const sel=(id,opts,v)=>`<select id="${id}">${opts.map(([k,l])=>`<option value="${k}" ${v===k?'selected':''}>${l}</option>`).join('')}</select>`;
  const tabs=[
    ['turn','mail','��� ��ᤫ���',L.turn.length],['wait','cal','�� �������',L.wait.length],
    ['agreed','document','��������圪',L.agreed.length],['mine','clip','��������'],
    ['world','news','���㩜�� �嚡��']
  ];
  return `<div class="trf4"><h1 class="ptitle">${ico('swap','gold')}<span>���������</span></h1>${!mt?'<p class="note small">��ᢘ�� �碢��� ��� ��� <a href="#teams">��ᛜ�</a> ��� �� ��⢤��� ��� �� �⮜��� ����ᩜ��.</p>':''}${banner}
   <div class="seg transfer-views" role="group" aria-label="������� ���������">${tabs.map(([k,icon,label,count])=>`<button type="button" id="transfer-view-${k}" aria-pressed="${tab===k}" class="${tab===k?'on':''}" data-act="trTab" data-id="${k}">${ico(icon,'transfer-view-icon')}<span>${label}</span>${count==null?'':`<b>${count}</b>`}</button>`).join('')}</div>
   <div class="tbody">${body}</div>
   <button class="pbtn big" data-act="scout">+ �� ��櫘��</button>
   <details class="scout-drawer" ${S.scoutOpen?'open':''}><summary>����㫞�� ������${scoutFilters.length?`<span class="market-filter-summary">${scoutFilters.map(filter=>`<span>${esc(filter)}</span>`).join('')}</span>`:''}</summary><section class="pnl scout" id="scout"><div class="ph">${ico('target','gold')}<b>��殦� ����� / ��᦬�����</b></div>
    <div class="sfind"><label class="sq">${ico('search')}<input type="search" id="sq" placeholder="����㫞�� ��填� (椦��, �⩞?)" value="${esc(f.q)}" aria-label="����㫞�� ��填�"></label><button class="sbtn ${advOn?'dot':''} ${f.adv?'on':''}" data-act="sadv">${ico('filter')}<span>�墫��</span></button></div>
    ${f.adv?`<div class="sadv"><label>�餞${sel('sg',[['','�'],...Object.keys(GNAME).map(g=>[g,GNAME[g]])],f.g)}</label><label>OVR ���<input id="somin" type="number" min="40" max="99" value="${esc(f.omin)}"></label><label>OVR ��<input id="somax" type="number" min="40" max="99" value="${esc(f.omax)}"></label><label>��� EFEL �� (����. ?)<input id="spmax" type="number" min="0" step="0.1" value="${esc(f.pmax)}"></label>${mt?`<label class="chk"><input type="checkbox" id="saff" ${f.afford?'checked':''}> ��ᤜ ��� ����⩠�� budget ���</label>`:''}<button class="sbtn sm" data-act="sreset">���������</button></div>`:''}
    <div class="schips">${chip('all','�')}${chip('free','���矜���')}${chip('human','�� managers')}<button class="sch ${f.av==='short'?'on':''}" data-act="sav" data-id="short">${ico('star')} ��殦� ���</button></div>
    <div class="ssel"><label>��������櫞��${sel('sav',availability,f.av)}</label><label>�����棞��${sel('ssort',[['ovr','OVR '],['pdesc','��� '],['pasc','��� '],['value','��� ��� �� �����'],['name','��']],f.sort)}</label><label>�⩞${sel('spos',[['','� �� �⩜��'],...POSL.map(x=>[x,x])],f.pos)}</label></div></section>
   ${rows.length?`<p class="small muted scout-result-count" role="status">${rows.length.toLocaleString('el-GR')} ${rows.length===1?'��填��':'��填��'}${rows.length>shown.length?` � ${offset+1}?${offset+shown.length}`:''}</p>`:''}
   ${top}
   <div class="slist">${shown.length?shown.filter(p=>!tt||p.id!==tt.id).map(scoutRow).join(''):emptyScout}</div>
   ${pager(rows.length,offset,30,'spage')}</details>
   <div class="transfer-links"><button class="lnk" data-act="help" data-id="offers">��㟜�� ��� ����ᩜ��</button><a href="#market">���ᢦ��� ������ ?</a></div></div>`}

/* ---- � ��ᛘ ��� ---- */
function squadPitch(mt){if(!S.lu||S.lu.t!==mt.id){S.lu={...getLU(mt),t:mt.id,dirty:0};S.sel=null}
  const L=S.lu,sel=S.sel;return `<div class="pitch big club4">${FORM[L.f].map(([pos,x,y],i)=>{const id=L.xi[i],p=id?pl(id):null,bad=p&&grp(p.pos)!==grp(pos);
    return `<button class="slot ${p?'':'e'} ${bad?'bad':''} ${sel&&sel.k==='x'&&sel.i===i?'sel':''}" style="left:${x}%;top:${y}%" data-act="slot" data-id="${i}" ${p?`data-drag-pid="${esc(p.id)}" data-drag-name="${esc(p.name)}"`:''} aria-label="${pos}">${p?faceImg(p,52)+`<em>${p.ovr}</em>`:'<b>+</b>'}<span>${p?esc(p.name.split(' ').slice(-1)[0]):'����'}</span><i>${pos}${p&&p.pos!==pos?' � '+esc(p.pos):''}</i></button>`}).join('')}</div>`}
function squadBench(mt){const L=S.lu,sel=S.sel,inXI=new Set(L.xi.filter(Boolean));
  const bench=(mt.roster||[]).map(r=>pl(r.pid)).filter(p=>!inXI.has(p.id)).sort((a,b)=>['GK','DEF','MID','FWD'].indexOf(grp(a.pos))-['GK','DEF','MID','FWD'].indexOf(grp(b.pos))||b.ovr-a.ovr);
  return `<div class="row" style="margin-bottom:10px"><label class="small">���������� <select id="fsel" aria-label="����������">${Object.keys(FORM).map(f=>`<option ${f===L.f?'selected':''}>${f}</option>`).join('')}</select></label><button class="ghost" data-act="autoLU">���棘��</button><button data-act="saveLU" ${L.dirty?'':'disabled'}>����㡜���</button><span class="small muted">�.�. OVR ${xiAvg({...mt,lineup:{f:L.f,xi:L.xi}})}</span></div>
   ${L.dirty?'<p class="note small">뮜�� ������ ��� ��� �������竞���.</p>':''}
   <p class="small muted">�᫘ ⤘� ��填� ��� �㧜�� ��� ���� ⤘� ᢢ� ��� �� ���ᥦ�� �⩞, � �᫘ �⩞ ��� ���� �������ࣘ����. �桡��� ���嚨���� ����夜� ��填� ���� �⩞�.</p>
   <div class="small muted" style="margin:10px 0 6px">�������ࣘ����� ��� ���⨙�� � ${bench.length}</div>
   ${bench.length?`<div class="bn">${bench.map(p=>`<div class="row" style="gap:6px;flex-wrap:nowrap"><button class="${sel&&sel.k==='b'&&sel.pid===p.id?'sel':''}" style="flex:1" data-act="bench" data-id="${p.id}">${faceImg(p,30)}<span class="pos ${grp(p.pos)}">${esc(p.pos)}</span>${esc(p.name)}<span class="num">${p.ovr}</span>${actChip((mt.roster||[]).find(r=>r.pid===p.id))}</button><button class="ghost" style="min-height:42px;padding:0 10px" data-act="pinfo" data-id="${p.id}">�ᨫ�</button></div>`).join('')}</div>`:'<p class="muted">� �� ��填�� ��� �夘� ���� �����ᛘ.</p>'}`}
function clubInfo(mt){const ros=mt.roster||[],S2=seasonStats(mt.id),val=ros.reduce((a,r)=>a+pl(r.pid).price,0);
  return `<div class="clubhead" style="--tc:${esc(mt.color||'#456')}"><div class="ch-crest">${crest(mt,92)}</div><div class="ch-t"><div class="of-k">${esc(leagueName(mt.league_id))}</div><h1>${esc(mt.name)}</h1><div class="small">${mgrLine(mt.manager)}</div><div class="small" style="margin-top:6px">${S2.pos}� �⩞ � ${S2.s.pts||0} �. �� ${S2.played}/${S2.total} ��餜�</div></div>
    <div class="ch-k"><div><b>${ros.length}/${MAXR}</b><span>�橫��</span></div><div><b>${xiAvg(mt)||'?'}</b><span>�� �����ᛘ�</span></div><div><b>${euroLabel(mt.budget)}</b><span>budget</span></div><div><b>${euroLabel(val)}</b><span>��� EFEL</span></div></div></div>
   <div class="kv" style="margin-top:10px"><div>��� �橫�� ���� EFEL<b>${exactMoney(val)}</b></div><div>��飘 ����暦�<b><span style="display:inline-block;width:18px;height:18px;border-radius:4px;vertical-align:middle;background:${esc(mt.color||'#456')}"></span> ${esc(mt.color||'')}</b></div><div>������������<b>${esc(mt.abbr||'')}</b></div></div>`}

Object.assign(A,{
  goal(){const mt=myTeam();if(!mt)return;const S2=seasonStats(mt.id),B=boardTarget(mt.id),W=nextWindow(),ok=S2.pos&&S2.pos<=B.tgt;
    openM(`<div class="box"><div class="bh">��殦� ���塞���</div><div class="big" style="font-size:26px">${B.label}</div>${bar(Math.max(0,B.n-(S2.pos||B.n)+1),B.n-B.tgt+1,ok?'ok':'warn')}
     <p>${ok?'�婘� ���� ��殦� ?':`�騘 ${S2.pos}� � ����᝜��� ${S2.pos-B.tgt} �⩜�� ��棘`}</p><p class="small muted">� ��殦� ���夜� ��� �� �礘�� ��� �����ᛘ� ���: �夘� � ${B.r}� ��� ������ ��� ${B.n} ��� �嚡�.</p>
     <div class="kv"><div>��榛�� ����<b>${S2.played}/${S2.total} ��餜�</b></div><div>�����������<b>${W.open?'�������':'�������'}</b><small class="muted">${W.txt}</small></div></div></div>`)},
  todos(){const mt=myTeam();if(mt)openM(officeHTML(mt))},
  bell(){const mt=myTeam();if(!mt)return;const L=myTodoItems(mt),id=mt.id;
    const N=S.news.filter(n=>[n.tid,n.from,n.to,n.home,n.away].includes(id)).slice(0,6);
    openM(`<div class="box notification-detail"><div class="bh">�������㩜��<small>${L.length?L.length+(L.length>1?' ������櫞���':' ������櫞��'):' ���ᥜ�'}</small></div>
     ${L.length?`<div class="bl">${L.map(x=>goTo(x.a.startsWith('#')?x.a:x.a,`${ico('clip')}<span class="ns-t"><b>${x.t}</b><small>${x.s}</small></span>${ico('chev','chv')}`,'ns-row')).join('')}</div>`:'<p class="small muted">���� ������櫞�� ���� �� ������.</p>'}
     ${N.length?`<div class="small muted" style="margin:12px 0 4px">�������� ��� ��� �碢��� ���</div><ul class="feed">${N.map(n=>{const x=newsLine(n);return `<li><time>${ago(n.ts)}</time><div>${x.tag} <b>${x.h}</b></div></li>`}).join('')}</ul>`:''}
     <p class="small muted" style="margin-top:10px">�� �������㩜�� ��� ������ �� ������� �������� ��� �夘� ��棞 ����⩠���.</p></div>`)},
  gpinfo(){A.clubGo('finance')},
  week(){const mt=myTeam();if(mt)openM(weekly(mt))},
  clubGo(k){closeM();S.clubTab=k;if(location.hash!=='#club')location.hash='#club';else render(true);setTimeout(()=>$('.seg.club')?.scrollIntoView({behavior:'smooth',block:'start'}),60)},
  ncar(i,el){const c=$('#ncar');if(c)c.scrollTo({left:c.clientWidth*(+i),behavior:'smooth'})},
  offerM(pid){S.offerFor=pid;openM(`<div class="box"><div class="bh">�� ��櫘��</div>${pcardHTML(pid)}${offerBox()}</div>`)},
  gomkt(pid){S.mf.q=pl(pid).name;S.mf.av='free';location.hash='#market'},
  scout(){S.scoutOpen=true;const d=document.querySelector('.scout-drawer');if(d)d.open=true;const s=$('#scout');if(s){s.scrollIntoView({behavior:'smooth',block:'start'});setTimeout(()=>$('#sq')?.focus({preventScroll:true}),350)}},
  sadv(){S.sf.adv=!S.sf.adv;render(true)},
  sav(k){S.sf.av=k;S.sf.offset=0;render(true)},
  sreset(scope){const av=scope==='all'?'all':S.sf.av;S.sf={...S.sf,av,q:'',g:'',omin:'',omax:'',pmax:'',afford:false,pos:'',offset:0};render(true);if(scope==='all')$('#sq')?.focus()},
  spage(i){pageResults(S.sf,i,'#sq')},
  logout2(){closeM();A.logout()}
});
{const co=A.closeOffer;A.closeOffer=function(){if(!$('#ov').hidden&&$('#mb #offerBox'))closeM();return co.apply(this,arguments)}}
document.addEventListener('input',e=>{if(e.target.id==='sq'){S.sf.q=e.target.value;S.sf.offset=0;clearTimeout(S._sq);S._sq=setTimeout(()=>{render(true);const i=$('#sq');if(i){i.focus({preventScroll:true});i.setSelectionRange(i.value.length,i.value.length)}},250)}});
document.addEventListener('change',e=>{const M={sav:'av',ssort:'sort',spos:'pos',sg:'g',somin:'omin',somax:'omax',spmax:'pmax'};if(M[e.target.id]){S.sf[M[e.target.id]]=e.target.value;S.sf.offset=0;render(true)}if(e.target.id==='saff'){S.sf.afford=e.target.checked;render(true)}});
document.addEventListener('scroll',e=>{const c=e.target;if(c.id!=='ncar')return;const i=Math.round(c.scrollLeft/Math.max(1,c.clientWidth));c.parentElement.querySelectorAll('.ndots button').forEach((b,k)=>b.classList.toggle('on',k===i))},true);

/* ================= v5 (26/11 ��暜���): ��������垩�, �����ᡠ PES 6, �橫�� 25+5, �ᨫ�, �� �� �૦����圪, budget, ������, ����ᩜ�� ================= */
let SQT=25;
const ZC={GK:'#f2cf1d',DEF:'#2266e0',MID:'#1ea944',FWD:'#e2262f'};
const CONDA={active:['','#2fd05a','������'],pending:['?','#ff9a1f','�����⤜� ��������垩�'],unable:['','#a45cff','��� ��坜� � �ᨫ� �� ����⩠��'],locked:['','#a45cff','������⤦�']};
function condArrow(r){const c=CONDA[r?.activation||'active']||CONDA.active;return `<i class="cond" style="--cc:${c[1]}" title="${c[2]}">${c[0]}</i>`}
const MOVE={LB:[0,-9],RB:[0,-9],LMF:[0,-7],RMF:[0,-7],LWF:[5,-6],RWF:[-5,-6],CF:[0,-5],SS:[0,-6],AMF:[0,-6],CMF:[0,-5]};
function pitchStyle(){return LS.get('pitch_'+S.me,'pes')}
function rosterRow(mt,pid){return (mt?.roster||[]).find(r=>r.pid===pid)}
/* �����ᡠ �� ��� PES 6: ��᩠�� �� ��囜�, ��碜� ��� �餞, ���ᡠ� �夞���, 椦�� ��� ���ᡠ ���ᩫ���� */
function pesPitch(mt,edit){const L=edit?S.lu:getLU(mt),sel=S.sel;
  const lines=`<svg class="pes-lines" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true"><rect x="3" y="3" width="94" height="134"/><line x1="3" y1="70" x2="97" y2="70"/><circle cx="50" cy="70" r="11"/><circle cx="50" cy="70" r=".9" class="f"/><rect x="24" y="3" width="52" height="21"/><rect x="38" y="3" width="24" height="8"/><rect x="24" y="116" width="52" height="21"/><rect x="38" y="129" width="24" height="8"/><path d="M41 24a11 9 0 0 0 18 0M41 116a11 9 0 0 1 18 0"/></svg>`;
  const arrows=`<svg class="pes-arrows" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><marker id="pah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill="#fff4b0"/></marker></defs>${FORM[L.f].map(([pos,x,y],i)=>{const mv=MOVE[pos];if(!mv||!L.xi[i])return '';return `<line x1="${x}" y1="${y-5}" x2="${x+mv[0]}" y2="${y-5+mv[1]}" marker-end="url(#pah)"/>`}).join('')}</svg>`;
  const dots=FORM[L.f].map(([pos,x,y],i)=>{const id=L.xi[i],p=id?pl(id):null,z=grp(pos),bad=p&&grp(p.pos)!==z,r=p?rosterRow(mt,id):null;
    const inner=`<span class="pd" style="--zc:${ZC[z]}">${esc(pos)}</span><span class="pn">${p?`<b>${i+1}</b>${esc(p.name.split(' ').slice(-1)[0])}${condArrow(r)}`:'���� �⩞'}</span>${p?`<span class="po">${p.ovr}</span>`:''}`;
    const st=`left:${x}%;top:${y}%`;
    return edit?`<button class="pdot ${p?'':'e'} ${bad?'bad':''} ${sel&&sel.k==='x'&&sel.i===i?'sel':''}" style="${st}" data-act="slot" data-id="${i}" ${p?`data-drag-pid="${esc(p.id)}" data-drag-name="${esc(p.name)}"`:''} aria-label="${pos}${p?': '+esc(p.name):''}">${inner}</button>`
      :p?`<button class="pdot" style="${st}" data-act="pinfo" data-id="${esc(p.id)}" aria-label="${pos}: ${esc(p.name)}">${inner}</button>`:`<a class="pdot e" style="${st}" href="#club">${inner}</a>`}).join('');
  return `<div class="pes"><div class="pes-field">${lines}${arrows}${dots}</div></div>`}
function pesLegend(){return `<div class="pes-leg"><span><i style="background:${ZC.GK}"></i>GK</span><span><i style="background:${ZC.DEF}"></i>꣬��</span><span><i style="background:${ZC.MID}"></i>�⩞</span><span><i style="background:${ZC.FWD}"></i>��埜��</span><span>${condArrow({activation:'active'})} ������</span><span>${condArrow({activation:'pending'})} �������</span></div>`}
function pitchToggle(){const s=pitchStyle();return `<span class="ptog" role="group" aria-label="���ᤠ�� ���⛦�"><button class="${s==='pes'?'on':''}" data-act="pstyle" data-id="pes">PES</button><button class="${s==='faces'?'on':''}" data-act="pstyle" data-id="faces">���৘</button></span>`}
xiCard=function(mt){return `<section class="pnl xic"><div class="ph">${ico('shirt','gold')}<b>�����ᛘ</b><a class="fmt" href="#club">${esc(getLU(mt).f)}</a></div><div class="xiw">${pitchStyle()==='pes'?pesPitch(mt,false):lineup(mt)}${pitchToggle()}</div></section>`};
const squadPitch0=squadPitch;
squadPitch=function(mt){const html=squadPitch0(mt);if(!S.lu.bench)S.lu.bench=benchInit(mt);return pitchStyle()==='pes'?`${pesPitch(mt,true)}${pesLegend()}`:html};
let squadSaveTimer;
const squadSnapshot=L=>JSON.stringify([L.f,L.xi,L.bench||[]]);
function scheduleSquadSave(){const L=S.lu;if(!L||!L.dirty||L.saving)return;const snapshot=squadSnapshot(L);if(L.failedSnapshot===snapshot)return;
  clearTimeout(squadSaveTimer);squadSaveTimer=setTimeout(()=>saveSquad(L),900)}
async function saveSquad(L){if(!L||!L.dirty||L.saving||S.lu!==L)return;clearTimeout(squadSaveTimer);const snapshot=squadSnapshot(L),[f,xi,bench]=JSON.parse(snapshot);
  L.saving=true;L.saveError='';if(S.lu===L)render(true);
  try{await rpc('efel_save_squad',{p_f:f,p_xi:xi.map(npid),p_bench:bench.map(npid)});const team=S.all.find(t=>t.id===L.t);if(team)team.lineup={...team.lineup,f,xi,bench};L.failedSnapshot='';if(squadSnapshot(L)===snapshot)L.dirty=0;}
  catch(e){L.failedSnapshot=snapshot;L.saveError=e?.message||'���壘�� ����.';}
  finally{L.saving=false;if(S.lu===L){render(true);if(L.dirty&&squadSnapshot(L)!==L.failedSnapshot)scheduleSquadSave();}if(!L.dirty)loadAll()}}
addEventListener('beforeunload',e=>{if(S.lu&&(S.lu.dirty||S.lu.saving)){e.preventDefault();e.returnValue=''}});
let squadDrag=null,squadSuppressClick=false;
document.addEventListener('click',e=>{if(squadSuppressClick){e.preventDefault();e.stopImmediatePropagation()}},true);
function squadDragTarget(x,y){return document.elementFromPoint(x,y)?.closest('[data-act="slot"],[data-act="bench"]')||null}
function clearSquadDrag(){const d=squadDrag;squadDrag=null;if(!d)return;d.source?.classList.remove('squad-drag-source');d.target?.classList.remove('squad-drop-target');d.ghost?.remove();if(d.scrollFrame)cancelAnimationFrame(d.scrollFrame)}
function paintSquadDrag(d){if(!d.ghost)return;d.ghost.style.transform=`translate3d(${d.cx+12}px,${d.cy+12}px,0)`;const target=squadDragTarget(d.cx,d.cy);if(target!==d.target){d.target?.classList.remove('squad-drop-target');d.target=target;d.target?.classList.add('squad-drop-target')}}
function scrollSquadDrag(){const d=squadDrag;if(!d||!d.moved)return;const edge=70,dy=d.cy<edge?-12:d.cy>innerHeight-edge?12:0;if(dy){window.scrollBy(0,dy);paintSquadDrag(d)}d.scrollFrame=requestAnimationFrame(scrollSquadDrag)}
document.addEventListener('dragstart',e=>{if(e.target.closest('[data-drag-pid]'))e.preventDefault()});
document.addEventListener('pointerdown',e=>{const h=e.target.closest('[data-drag-pid]');if(!h||e.button!==0)return;clearSquadDrag();const row=h.closest('.sqr');squadDrag={id:e.pointerId,pid:h.dataset.dragPid,x:e.clientX,y:e.clientY,cx:e.clientX,cy:e.clientY,moved:false,source:row||h,name:h.dataset.dragName||row?.querySelector('.sqm')?.textContent||'��填��'}});
document.addEventListener('pointermove',e=>{const d=squadDrag;if(!d||e.pointerId!==d.id)return;d.cx=e.clientX;d.cy=e.clientY;if(!d.moved&&Math.hypot(d.cx-d.x,d.cy-d.y)>8){d.moved=true;document.documentElement.setPointerCapture(e.pointerId);d.source?.classList.add('squad-drag-source');d.ghost=document.createElement('div');d.ghost.className='squad-drag-ghost';d.ghost.textContent=d.name;document.body.appendChild(d.ghost);d.scrollFrame=requestAnimationFrame(scrollSquadDrag)}if(d.moved){e.preventDefault();paintSquadDrag(d)}});
document.addEventListener('pointerup',e=>{const d=squadDrag;if(!d||e.pointerId!==d.id)return;const target=d.moved?squadDragTarget(e.clientX,e.clientY):null,pid=d.pid;if(d.moved){squadSuppressClick=true;setTimeout(()=>{squadSuppressClick=false},0)}clearSquadDrag();if(!target)return;e.preventDefault();const act=target.dataset.act,id=target.dataset.id;S.sel=null;A.bench(pid);if(act==='slot')A.slot(id);else A.bench(id)});
document.addEventListener('pointercancel',clearSquadDrag);
/* �ᚡ�� 12 + ���⨙�� + ���� �⩜�� � ��� MAXR */
function benchInit(mt){const xi=new Set(S.lu.xi.filter(Boolean)),ids=(mt.roster||[]).map(r=>r.pid).filter(id=>!xi.has(id));
  const saved=(mt.lineup?.bench||[]).map(String).filter(id=>ids.includes(id));
  const rest=ids.filter(id=>!saved.includes(id)).sort((a,b)=>['GK','DEF','MID','FWD'].indexOf(grp(pl(a).pos))-['GK','DEF','MID','FWD'].indexOf(grp(pl(b).pos))||pl(b).ovr-pl(a).ovr);
  const order=[...saved,...rest];
  if(!saved.length){const pick=[],gk=order.find(id=>grp(pl(id).pos)==='GK');if(gk)pick.push(gk);for(const id of order.slice().sort((a,b)=>pl(b).ovr-pl(a).ovr))if(pick.length<12&&!pick.includes(id))pick.push(id);return pick}
  return order.slice(0,12)}
function benchSync(mt){const L=S.lu,xi=new Set(L.xi.filter(Boolean)),ids=new Set((mt.roster||[]).map(r=>r.pid));L.bench=(L.bench||[]).filter(id=>ids.has(id)&&!xi.has(id)).slice(0,12)}
function squadRow(mt,p,num,kind){const r=rosterRow(mt,p.id),z=grp(p.pos),sel=S.sel&&S.sel.k==='b'&&S.sel.pid===p.id;
  return `<div class="sqr ${sel?'sel':''}"><button class="squad-drag" data-drag-pid="${esc(p.id)}" aria-label="�稜 ��� ��填� ${esc(p.name)}" title="�稜 ��� ������ �⩞�">??</button><button class="sqb" data-act="bench" data-id="${esc(p.id)}"><span class="sqn" style="--zc:${ZC[z]}">${num}</span><span class="sqp">${esc(p.pos)}</span><span class="sqm">${esc(p.name)}</span><span class="sqo">${p.ovr}</span>${condArrow(r)}</button><button class="sbtn sm" data-act="pinfo" data-id="${esc(p.id)}" aria-label="�ᨫ� ${esc(p.name)}">�ᨫ�</button></div>`}
squadBench=function(mt){const L=S.lu;if(!L.bench)L.bench=benchInit(mt);benchSync(mt);
  const xi=L.xi.map((id,i)=>id?{p:pl(id),i}:null).filter(Boolean),inXI=new Set(L.xi.filter(Boolean)),bench=L.bench.map(pl);
  const res=(mt.roster||[]).map(r=>r.pid).filter(id=>!inXI.has(id)&&!L.bench.includes(id)).map(pl).sort((a,b)=>b.ovr-a.ovr);
  const n=(mt.roster||[]).length,empty=Math.max(0,MAXR-n);
  return `<div class="row" style="margin-bottom:10px"><label class="small">���������� <select id="fsel" aria-label="����������">${Object.keys(FORM).map(f=>`<option ${f===L.f?'selected':''}>${f}</option>`).join('')}</select></label><button class="ghost" data-act="autoLU">���棘��</button><button data-act="saveLU" ${L.dirty&&!L.saving?'':'disabled'}>����㡜��� �騘</button><span class="small muted">�.�. OVR ${xiAvg({...mt,lineup:{f:L.f,xi:L.xi}})}</span></div>
   <p class="note small" role="status">${L.saveError?'��� �������竞��: '+esc(L.saveError)+' � �᫘ ����㡜��� �騘 ��� �� �����ៜ��.':L.saving?'����㡜���?':L.dirty?'�� ������ �� ����������� ���棘��.':'��� ��ᨮ��� �������� ������.'}</p>
   <div class="lineup-guide"><span>�稜 � �᫘ ��� ������ �⩞�</span>${helpBubble('������ �⩞�',`
     <ul><li>�稜 ��� �� �㧜�� � ��ᩜ �� ?? ��� �婫�.</li>
     <li>�᫘ �⩞ ��� ��填� � �� ��填�� ��� �婫�.</li>
     <li>�桡��� ���嚨���� ����夜� ��填�� ���� �⩞�.</li></ul>`,null,true)}</div>
   <div class="sqh"><b>�������</b><span>${xi.length}/11</span></div><div class="sql">${xi.map(({p,i})=>squadRow(mt,p,i+1,'x')).join('')}</div>
   <div class="sqh"><b>�������ࣘ�����</b><span>${bench.length}/12</span></div><div class="sql">${bench.length?bench.map((p,k)=>squadRow(mt,p,12+k,'b')).join(''):'<p class="small muted">���⤘�.</p>'}</div>
   <div class="sqh"><b>���⨙��</b><span>${res.length}</span></div><div class="sql">${res.length?res.map(p=>squadRow(mt,p,'R','r')).join(''):'<p class="small muted">���� ���⨙�.</p>'}</div>
   ${empty?`<div class="sqh"><b>���� �⩜��</b><span>${empty}/${MAXR}</span></div>
   <a class="sqr empty" href="#transfers"><span class="sqn">+</span><span class="sqm">���� ��填�</span>${ico('chev','chv')}</a>`:''}
   <div class="sqfoot">${pesLegend()}<p class="small muted">�������� �橫�� ${SQT} ��填��, 樠� ${MAXR}: �� ${MAXR-SQT} �����⦤ �⩜�� �夘� ��� ������� ��� ��� �����禬� ��㣘��.</p></div>`};
Object.assign(A,{
  pstyle(k){LS.set('pitch_'+S.me,k);render(true)},
  slot(i){i=+i;const L=S.lu;if(!L)return;const s=S.sel;L.bench=L.bench||[];
    if(!s)S.sel={k:'x',i};else if(s.k==='x'){if(s.i!==i){const t=L.xi[i];L.xi[i]=L.xi[s.i];L.xi[s.i]=t;L.dirty=1}S.sel=null}
    else{const old=L.xi[i],j=L.bench.indexOf(s.pid);L.xi[i]=s.pid;if(j>=0){if(old)L.bench[j]=old;else L.bench.splice(j,1)}L.dirty=1;S.sel=null}render(true)},
  bench(pid){const L=S.lu;if(!L)return;const s=S.sel;L.bench=L.bench||[];
    if(s&&s.k==='x')return A.slot2(s.i,pid);
    const xiIndex=L.xi.indexOf(pid);if(xiIndex>=0){if(s&&s.k==='b')return A.slot2(xiIndex,s.pid);return A.slot(xiIndex)}
    if(s&&s.k==='b'&&s.pid!==pid){const a=L.bench.indexOf(s.pid),b=L.bench.indexOf(pid);
      if(a>=0&&b>=0){L.bench[a]=pid;L.bench[b]=s.pid}else if(a>=0)L.bench[a]=pid;else if(b>=0)L.bench[b]=s.pid;L.dirty=1;S.sel=null}
    else S.sel=s&&s.k==='b'&&s.pid===pid?null:{k:'b',pid};render(true)},
  slot2(i,pid){const L=S.lu,old=L.xi[i],j=L.bench.indexOf(pid),other=L.xi.indexOf(pid);S.sel=null;if(other===i){render(true);return}L.xi[i]=pid;if(other>=0)L.xi[other]=old;else if(j>=0){if(old)L.bench[j]=old;else L.bench.splice(j,1)}L.dirty=1;render(true)},
  async saveLU(){clearTimeout(squadSaveTimer);if(S.lu){S.lu.saveError='';S.lu.failedSnapshot='';await saveSquad(S.lu)}},
  autoLU(){const mt=myTeam(),L=S.lu;L.xi=autoXI({...mt,roster:(mt.roster||[]).filter(r=>r.activation==='active')},L.f);L.dirty=1;L.bench=benchInit(mt);S.sel=null;render(true)},
  /* ��������垩� */
  actConfirm(pid){const p=pl(pid);openM(`<div class="box"><div class="bh">��������垩� �ᨫ��</div>${pcardHTML(pid)}
    <label class="actchk"><span class="act-arrow" aria-hidden="true">?</span><input type="checkbox" id="actTerms"><span class="act-box" aria-hidden="true"></span><span class="act-txt">����� 櫠 �� ��� �ᨫ� <b>${esc(p.name)}</b> (standard) ���� ���������� ��� ��� eFootball.</span></label>
    <div class="row" style="justify-content:flex-end;gap:8px"><button class="ghost" data-act="actUnable" data-id="${esc(pid)}">��� ����� �� ��� ���</button><button class="pbtn" data-act="actDo" data-id="${esc(pid)}">��������垩�</button></div>
    <p class="small muted" style="margin-top:10px">�� ��� ������ �� �᨜�� ��� �ᨫ�, ��墜�� ᢢ�� ������ ��填� ��� �� �橫�� ���. ��� �����埜��� ���棘�� ����������᫞�.</p></div>`)},
  async actUnable(pid){closeM();await w(()=>rpc('efel_declare_unable',{p_player:npid(pid)}),'������᭞��. ��墜�� ᢢ�� ������ ��填� ��� �� �橫�� ���.')},
  /* budget */
  gpinfo(){openM(budgetHTML())},
  /* ������ */
  frNew(opp,day){const mt=myTeam();if(!mt)return;const opts=S.all.filter(t=>t.id!==mt.id&&t.manager&&!t.is_auto);
    if(!opts.length)return toast('��� ��ᨮ�� ᢢ�� �碢���� �� manager ��棘');
    const dt=k=>{const d=new Date(Date.now()+(k+1)*864e5);d.setHours(21,0,0,0);return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,16)};
    openM(`<div class="box"><div class="bh">�� ������</div><p class="small muted">�� ���������⤘ ������ ������ ��� ���� ���២���. ���眠 樠� ${cfg().frWeek??8} ������ ��� 7 ��⨜� ��� ${cfg().frPair??3} ��� ���姘��.</p>
     <label class="small">���姘���<select id="fr_opp">${opts.map(t=>`<option value="${esc(t.id)}" ${t.id===opp?'selected':''}>${esc(t.name)} � ${esc(S.names[t.manager]||'')}</option>`).join('')}</select></label>
     <div class="seg mini" style="margin:10px 0"><button class="on" data-act="frHome" data-id="1" id="fr_h1">뛨� ���</button><button data-act="frHome" data-id="0" id="fr_h0">뛨� �����ᢦ�</button></div>
     <label>�������棜�� 騘<input type="datetime-local" id="fr_t0" value="${typeof day==='string'?esc(day)+'T21:00':dt(0)}"></label>
     <label class="small">���ૠ�� �㤬�� (�����������)<input id="fr_note" maxlength="140" placeholder="�.�. ������ ��� �⦬ 4-3-3"></label>
     <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="ghost" data-act="closeM">ꡬ��</button><button class="pbtn" data-act="frSend">�������� ��橡�����</button></div></div>`);S.frHome=true},
  frHome(v){S.frHome=v==='1';$('#fr_h1')?.classList.toggle('on',S.frHome);$('#fr_h0')?.classList.toggle('on',!S.frHome)},
  async frSend(){const time=readFutureTime('fr_t0');if(!time)return;
    await submitCalendar(()=>rpc('efel_calendar_friendly',{p_opp:+$('#fr_opp').value,p_home:S.frHome!==false,p_time:time,p_note:$('#fr_note').value.trim()}),'� ��橡���� ��ᢟ���')},
  frSlots(id){openM(`<div class="box"><div class="bh">������櫘�� ��� �� ������</div><label>�� 騘<input type="datetime-local" id="fs_time"></label><button data-act="frSlotsDo" data-id="${esc(id)}">��������</button></div>`)},
  async frSlotsDo(id){const time=readFutureTime('fs_time');if(time)await submitCalendar(()=>rpc('efel_friendly_slots',{p_id:+id,p_times:[time]}),'� ������櫘�� ��ᢟ���')},
  async frPick(v){const [id,t]=v.split('|');await submitCalendar(()=>rpc('efel_friendly_accept',{p_id:+id,p_time:t}),'�� ������ ���婫���!')},
  async frCancel(id){await submitCalendar(()=>rpc('efel_friendly_cancel',{p_id:+id}),'�� ������ ����韞��')},
  async frReport(id){const hs=$('#fh_'+id)?.value,as=$('#fa_'+id)?.value;if(hs===''||as==='')return toast('������ੜ ��� �� �� ����');const file=$('#fp_'+id)?.files?.[0];
    await w(async()=>{await rpc('efel_friendly_report',{p_id:+id,p_hg:+hs,p_ag:+as});
      if(file&&file.size<=4e6){const path=`${S.me}/f${id}-${Date.now()}.${file.type.split('/')[1]||'jpg'}`;const {error}=await sb.storage.from('proofs').upload(path,file,{contentType:file.type});if(!error)await rpc('efel_friendly_proof',{p_id:+id,p_url:sb.storage.from('proofs').getPublicUrl(path).data.publicUrl})}},'��ᢟ��� ���� ���姘�� ��� ��������ਫ਼')},
  async frConfirm(id){await w(()=>rpc('efel_friendly_confirm',{p_id:+id}),'�� ������ ��������韞��, �� ⩦�� ��㡘�')},
  async frDispute(id){await w(()=>rpc('efel_friendly_dispute',{p_id:+id}),'������᭞�� � ������. ���驫� ���� �� �੫� ����')},
  async frAdmin(v){const [id,h,a]=v.split('|');await w(()=>rpc('efel_admin_friendly',{p_id:+id,p_hg:h===''?null:+h,p_ag:a===''?null:+a}),'������㟞��')},
  /* ����ᩜ�� */
  cpNew(v){const [k,id]=v.split('|');openM(`<div class="box"><div class="bh">뤩���� ��� ���ᙘ�� ����������</div>
    <div class="note small"><b>��� ����������� ����� � ⤩���� ��� �夜��� �����.</b> �ᢜ �礛���� �� ��������� ��� ��餘, live � screenshot (https). � ���姘��� ������ �� �����㩜� �� ���� ��� ������� ��� ������ ��夜� � ������ਫ਼.</div>
    <label class="small">�� ⚠��<textarea id="cp_r" rows="4" maxlength="2000" placeholder="�.�. � ���姘��� ⧘��� �� ������ smart assist �� 梦 �� ��竜�� ��宨��� (��� 46?)."></textarea></label>
    ${[0,1,2].map(i=>`<input id="cp_e${i}" type="url" inputmode="url" placeholder="https://? ${i?'(�����������)':'(������ૠ��)'}" style="margin-top:6px">`).join('')}
    <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="ghost" data-act="closeM">ꡬ��</button><button class="pbtn" data-act="cpSend" data-id="${esc(k)}|${esc(id)}">������� ⤩�����</button></div></div>`)},
  async cpSend(v){const [k,id]=v.split('|'),ev=[0,1,2].map(i=>$('#cp_e'+i)?.value.trim()).filter(Boolean),r=$('#cp_r').value;
    if(!ev.some(x=>/^https:\/\//.test(x)))return toast('����᝜��� ����ᮠ���� ⤘� �礛����� https �� �����������');closeM();
    await w(()=>rpc('efel_complaint_file',{p_match:k==='m'?+id:null,p_friendly:k==='f'?+id:null,p_reason:r,p_evidence:ev}),'� ⤩���� ������㟞��. � ������ਫ਼ �� ����ᩜ� �� �������')},
  cpDefend(id){openM(`<div class="box"><div class="bh">��ᤫ��� �� ⤩����</div><p class="small muted">�������婦� ��� ����� ��� �� ����������� (�.�. ��������� 槦� ��夜��� 櫠 �� smart assist 㫘� �������). ��ᤫ��� ��� ������� ��� ����ᤜ��� ��毞.</p>
    <label class="small">� ��ᤫ��� ���<textarea id="cd_t" rows="4" maxlength="2000"></textarea></label>${[0,1,2].map(i=>`<input id="cd_e${i}" type="url" placeholder="https://?" style="margin-top:6px">`).join('')}
    <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="ghost" data-act="closeM">ꡬ��</button><button class="pbtn" data-act="cpDefendDo" data-id="${id}">��������</button></div></div>`)},
  async cpDefendDo(id){const ev=[0,1,2].map(i=>$('#cd_e'+i)?.value.trim()).filter(Boolean);const t=$('#cd_t').value;closeM();await w(()=>rpc('efel_complaint_defend',{p_id:+id,p_text:t,p_evidence:ev}),'� ��ᤫ��� ��� ������㟞��')},
  async cpWithdraw(id){await w(()=>rpc('efel_complaint_withdraw',{p_id:+id}),'� ⤩���� ����稟���')},
  cpDecide(v){const [id,up]=v.split('|');openM(`<div class="box"><div class="bh">${up==='1'?'����� ⤩����':'��樨��� ⤩�����'}</div><label class="small">������暞�� (��夜��� ����� �� ����暦��)<textarea id="cx_t" rows="3"></textarea></label><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="ghost" data-act="closeM">ꡬ��</button><button class="pbtn" data-act="cpDecideDo" data-id="${id}|${up}">��������</button></div></div>`)},
  async cpDecideDo(v){const [id,up]=v.split('|'),t=$('#cx_t').value;closeM();await w(()=>rpc('efel_admin_complaint',{p_id:+id,p_upheld:up==='1',p_note:t}),'� ��歘�� ������㟞��')}
});
/* ������垩� ��������垩��  ���嚜� �������嘤 ��� ��������垩� */
{const base=myTodoItems;myTodoItems=function(mt){const L=base(mt).map(x=>x.a&&x.a.startsWith('data-act="pinfo"')&&/^��������垩�/.test(x.t)?{...x,a:x.a.replace('data-act="pinfo"','data-act="actConfirm"')}:x);
  const id=mt.id;
  for(const f of S.friendlies||[]){if(f.home!==id&&f.away!==id)continue;const op=team(f.home===id?f.away:f.home)?.name||'';
    if(f.status==='proposed'&&f.proposed_by!==id)L.push({t:`��橡���� ��� ������`,s:`��� ${esc(op)} � ��ᢜ�� 騘`,a:'#matches',row:`<div><span>� ${esc(op)} �� ��������� �� ������</span><a href="#matches"><button class="ghost" style="min-height:34px;padding:0 10px">��ᤫ���</button></a></div>`});
    if(f.status==='reported'&&f.reported_by!==id)L.push({t:`��������ੜ �� ������ ${f.hg}-${f.ag}`,s:`${esc(team(f.home)?.name||'')} - ${esc(team(f.away)?.name||'')}`,a:'#matches',row:`<div><span>��������ੜ �� ������ <b>${tname(f.home)} ${f.hg}-${f.ag} ${tname(f.away)}</b></span><button style="min-height:34px;padding:0 10px" data-act="frConfirm" data-id="${f.id}">�੫�</button></div>`})}
  for(const k of S.complaints||[])if(k.status==='open'&&k.against_club===id&&!k.defended_at)L.unshift({t:'뤩���� �����妤 ���',s:'��ᤫ��� �� �����������',a:'#matches',row:`<div><span><span class="tag n">뤩����</span> ��� ${tname(k.by_club)}: ��ᤫ��� �� �����������</span><button class="ghost" style="min-height:34px;padding:0 10px" data-act="cpDefend" data-id="${k.id}">��ᤫ���</button></div>`});
  return L}}
/* ������� ��填�: ������� ��������垩�� 櫘� �����⤜� */
{const base=playerHTML;playerHTML=function(pid){let h=base(pid);const mt=myTeam(),r=mt&&rosterRow(mt,pid);
  if(r&&r.activation==='pending')h=h.replace('<div class="kv">',`<div class="actcta"><div><b>� �ᨫ� �����⤜� ��������垩�</b><span>${r.deadline?'�������� � '+fmtDT(r.deadline):'��������ੜ 櫠 ��� ⮜�� ��� eFootball'}</span></div><button class="pbtn" data-act="actConfirm" data-id="${esc(pid)}">��������垩� ${ico('chev')}</button><button class="sbtn sm" data-act="actUnable" data-id="${esc(pid)}">��� �����</button></div><div class="kv">`);
  return h}}
/* ---- �ᨫ� ��填� v5 ---- */
efelCard=function(pid,w){const p=pl(pid),o=ownerOf(pid),tk=tierKey(p.price),T=TIERS.find(t=>t[0]===tk),sc=(w||180)/180,d=DET[p.name+'|'+p.ovr];
  const nm=p.name.split(' '),last=nm.length>1?nm.slice(-1)[0]:p.name,first=nm.length>1?nm.slice(0,-1).join(' '):'';
  const bestStat=d?.st?.length?d.st.reduce((best,item)=>item[1]>best[1]?item:best):null;
  const zone={GK:'�⨣�',DEF:'꣬��',MID:'�⩞',FWD:'��埜��'}[grp(p.pos)]||'';
  const footballInfo=bestStat?`<span><b>${esc(bestStat[1])}</b>${esc((SN[bestStat[0]]||bestStat[0]).slice(0,9))}</span>`:`<span><b>${zone}</b>�餞</span>`;
  const foot=`<span class="card-fee"><b>${euroLabel(p.price)}</b>��� EFEL</span>${footballInfo}`;
  return `<div class="ecard e5 t-${tk} ${p.ovr>=88?'holo':''}" style="--s:${sc}"><div class="e5-in"><i class="e5-foil" aria-hidden="true"></i><i class="e5-glow" aria-hidden="true"></i>
   <div class="e5-l"><b class="e5-ovr" title="${p.maxRating?'MAX OVR':'������ OVR'}">${p.maxRating??p.ovr}</b>${p.maxRating?'<small>MAX</small>':''}<span class="e5-pos">${esc(p.pos)}</span><span class="e5-crest">${o?crest(o,Math.round(22*sc)):''}</span></div>
   <span class="e5-mark">EF<b>E</b>L</span>
   <div class="e5-face ${playerPortrait(p)?'is-photo':p.img||p.variantFace?'is-art':'is-fallback'}">${faceImg(p,Math.round(128*sc))}</div>
   <div class="e5-name">${first?`<small>${esc(first)}</small>`:''}<b>${esc(last)}</b></div>
   <div class="e5-tier"><span>${T[1]}</span></div>
   <div class="e5-foot">${foot}</div><i class="e5-shine" aria-hidden="true"></i></div></div>`};
/* ---- �� �� �૦����� �椫�� ---- */
const NBG={transfer:'transfers',agreed:'transfers',buy:'transfers',release:'transfers',renew:'transfers',contract_end:'club',result:'matches',friendly:'home',round:'market',prizes:'paper',note:'paper'};
{const base=newsMedia;newsMedia=function(n){const h=base(n),bg=NBG[n.type]||'paper';return `<div class="nc-photo" style="background-image:url(assets/ui/${bg}.webp)">${h}</div>`}}
NTAG.friendly='������';
{const base=newsLine;newsLine=function(n){if(n.type!=='friendly')return base(n);const p=n.pay||{};return {tag:'<span class="tag">������</span>',h:`${tname(n.home)} ${n.hg}-${n.ag} ${tname(n.away)}`,b:(p.h||p.a)?`멦�� �������: ${esc(team(n.home)?.abbr||'')} +${exactMoney(p.h||0)} � ${esc(team(n.away)?.abbr||'')} +${exactMoney(p.a||0)}`:'��� ⩦�� (⮜� ����������� �� 樠� ��� �����ᛘ�)'}}}
/* ---- budget ---- */
function budgetHTML(){const mt=myTeam();if(!mt)return '';const f=S.fin||{},c=cfg(),ros=mt.roster||[],id=mt.id;
  const val=ros.reduce((a,r)=>a+pl(r.pid).price,0),paid=ros.reduce((a,r)=>a+(+r.paid||0),0);
  const rem=S.allMatches.filter(m=>m.status!=='final'&&(m.home===id||m.away===id)),remH=rem.filter(m=>m.home===id).length;
  const pz=c.prizes||[],gate=remH*(c.homeGate||0),winMax=rem.length*(c.winBonus||0),pMin=pz.length?Math.min(...pz):0,pMax=pz.length?Math.max(...pz):0;
  const st=standings(mt.league_id),pos=st.findIndex(s=>s.id===id)+1,pNow=pos&&pz[pos-1]||0;
  const weeks=Math.max(0,Math.ceil(rem.length*(c.mdEvery||3)/7)),frMax=weeks*(c.frWeek??8)*((c.frFee??1500)+(c.frWin??500));
  const ends=ros.filter(contractEnds),renew=ends.reduce((a,r)=>a+Math.ceil(pl(r.pid).price*(c.renewPct||30)/100/1000)*1000,0);
  const top=ros.map(r=>pl(r.pid)).sort((a,b)=>b.price-a.price)[0];
  const minT=gate+pMin,maxT=gate+winMax+pMax;
  const line=(l,v,s)=>`<div class="bl-row"><span>${l}${s?`<small>${s}</small>`:''}</span><b>${v}</b></div>`;
  return `<div class="box bud"><div class="bh">Budget ��� ��� ����暦�<small>${esc(mt.name)}</small></div>
   <div class="bud-hero"><div><span>���矜��</span>${leagueMoney(f.free??mt.budget)}</div><div><span>�������� ��� ����暦�</span>${leagueMoney((+mt.budget)+val)}<small>budget + ��� �橫��</small></div></div>
   <p class="exchange-note">�� ��������� ��� �嚡�� ������坦���� �� ����. �� �������� ���ᝦ�� ��� 1.000 ?. � ������ ���� �ៜ �ᨫ�� �夘� � ���� ��� �� GP ��� 1.000 ?.</p>
   <h4>������棜�� ⩦�� ��梦���� ����</h4>
   <div class="bud-range"><b>${exactMoney(minT)}</b><i></i><b>${exactMoney(maxT)}</b></div><p class="small muted" style="text-align:center;margin:2px 0 8px">��ᮠ��� (���� �塞, �������� �⩞) � �⚠��� (梜� �塜�, 1� �⩞)</p>
   ${line('멦�� ⛨��',exactMoney(gate),`${remH} ��餜� ���� ⛨� ? ${exactMoney(c.homeGate||0)}`)}
   ${line('��椦�� ����',`0 ? ${exactMoney(winMax)}`,`${rem.length} ��餜� ? ${exactMoney(c.winBonus||0)} ��� �塞 (������� ${exactMoney(c.drawBonus||0)})`)}
   ${line('맘��� �⩞�',`${exactMoney(pMin)} ? ${exactMoney(pMax)}`,pos?`�㣜�� ${pos}�: ${exactMoney(pNow)}`:'')}
   ${line('������ (�����⦤)',`�� ${exactMoney(frMax)}`,`�� ${c.frWeek??8} �����⤘ ������ ��� �����ᛘ`)}
   <h4>�橫��</h4>
   ${line('��� �橫�� ���� EFEL',exactMoney(val),`${ros.length} ��填�� � �⩞ ��� ${exactMoney(ros.length?Math.round(val/ros.length/1000)*1000:0)}`)}
   ${line('�橫�� ��桫����',exactMoney(paid),val>=paid?`������� +${exactMoney(val-paid)}`:`��� ��� �� �橫�� ?${exactMoney(paid-val)}`)}
   ${top?line('��� ������ ��填��',esc(top.name),exactMoney(top.price)):''}
   ${line('�⩜��',`${ros.length}/${MAXR}`,`�������� �橫�� ${SQT} � ${Math.max(0,MAXR-ros.length)} ����`)}
   <div class="context-heading"><h4>�����穜��</h4>${helpBubble('�����穜�� ��� ��柜��','<p>�� ���� ��� ����� �������� ��� �� �����棜��� ����ᩜ�� �����禬� ��㣘�� 橦 �������� � �夘� �������ञ�⤜�.</p><p>�� ��柜�� ����� '+exactMoney(MINP)+' ��� �ៜ ���� �⩞ � ���� '+(cfg().reserveTo||SQT)+' ��填��, 驫� �� ������ �� �������驜�� �� �橫��.</p>',null,true)}</div>
   ${line('�� ����ᩜ�� ��� ��������',exactMoney((f.in_offers||0)+(f.in_bids||0)))}
   ${line('��柜�� �橫��',exactMoney(f.reserve||0),`${exactMoney(MINP)} ��� �ៜ ���� �⩞ � ���� ${cfg().reserveTo||SQT}`)}
   ${line('�����驜�� ��� ⨮�����',exactMoney(renew),ends.length?`${ends.length} ����梘�� �㚦��`:'���⤘ ����梘�� ��� �㚜�')}
   <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="sbtn" data-act="clubGo" data-id="finance">��������� ���������� ${ico('chev')}</button></div></div>`}
/* ---- ������ ��� ����ᩜ�� ��� ���囘 ��餜� ---- */
function friendlyRow(f,mt){const id=mt?.id,mine=id&&(f.home===id||f.away===id),me=id;let act='';
  const sc=f.hg!=null?`<b>${f.hg} - ${f.ag}</b>`:'<span class="muted">vs</span>';
  if(mine){
    if(f.status==='proposed'&&f.proposed_by!==me)act=`${(f.slots||[]).map(x=>`<button data-act="frPick" data-id="${f.id}|${esc(x)}">${fmtDT(x)} ?</button>`).join('')}<button class="ghost" data-act="frSlots" data-id="${f.id}">ꢢ�� 騜�</button><button class="ghost" data-act="frCancel" data-id="${f.id}"></button>`;
    else if(f.status==='proposed')act=`<span class="small muted">��櫜���� ${(f.slots||[]).map(x=>fmtDT(x)).join(' / ')} � �����⤜�� ��ᤫ���</span><button class="ghost" data-act="frCancel" data-id="${f.id}">���ਫ਼</button>`;
    else if(f.status==='scheduled'||f.status==='disputed')act=`${f.status==='disputed'?'<span class="tag n">������</span> ':''}<span class="small"><b>${fmtDT(f.time_agreed)}</b></span>${stepper('fh_'+f.id,'���� ������箦�')}<span class="sep">-</span>${stepper('fa_'+f.id,'���� ��������磜���')}<label class="proofbtn"><input type="file" id="fp_${f.id}" accept="image/png,image/jpeg,image/webp" hidden><span>?? Screenshot</span></label><button data-act="frReport" data-id="${f.id}">��ਫ਼ ����</button>${f.status==='scheduled'?`<button class="ghost" data-act="frCancel" data-id="${f.id}">���ਫ਼</button>`:''}`;
    else if(f.status==='reported')act=f.reported_by!==me?`<span class="small muted">�� ��ੜ � ${tname(f.reported_by)}. �夘� �੫�;</span><button data-act="frConfirm" data-id="${f.id}">��������ਫ਼</button><button class="ghost" data-act="frDispute" data-id="${f.id}">�៦�</button>`:'<span class="small muted">�����⤜� ��������ਫ਼ ��� ��� ���姘��</span>';
    else if(f.status==='final'){const p=f.paid||{},my=f.home===me?p.h:p.a;act=`<span class="small">${my?`멦�� <b>+${exactMoney(my)}</b>`:'��� ⩦�� (樠� �����ᛘ�)'}</span>`}
    if(['scheduled','reported','final','disputed'].includes(f.status))act+=`<button class="ghost" data-act="cpNew" data-id="f|${f.id}" title="뤩���� ��� ���ᙘ�� ����������">뤩����</button>`}
  if(S.owner&&['reported','disputed','scheduled'].includes(f.status))act+=`<button class="ghost" data-act="frAdmin" data-id="${f.id}|${f.hg??0}|${f.ag??0}">�����ਫ਼ (admin)</button><button class="ghost" data-act="frAdmin" data-id="${f.id}||">���ਫ਼ (admin)</button>`;
  if(f.proof_url&&httpsURL(f.proof_url))act+=`<a class="small" href="${esc(httpsURL(f.proof_url))}" target="_blank" rel="noopener">??</a>`;
  const lab={proposed:'��橡����',scheduled:'������⤦',reported:'���� ���� ��������ਫ਼',final:'�������韞��',declined:'�����孟���',cancelled:'����韞��',disputed:'������'}[f.status];
  return `<div class="match fr"><div class="h">${tlink(f.home)} ${tdot(f.home)}</div><div class="score">${sc}</div><div class="a">${tdot(f.away)}${tlink(f.away)}</div><div class="mact"><span class="tag">${lab}</span>${f.note?`<span class="small muted">?${esc(f.note)}?</span>`:''}${act}</div></div>`}
function friendliesHTML(){const mt=myTeam(),c=cfg(),L=(S.friendlies||[]).filter(f=>!['declined','cancelled'].includes(f.status)||(mt&&(f.home===mt.id||f.away===mt.id)&&Date.now()-Date.parse(f.updated_at)<3*864e5));
  const mine=mt?L.filter(f=>f.home===mt.id||f.away===mt.id):[],other=L.filter(f=>!mine.includes(f)&&f.status==='final').slice(0,6);
  return `<section class="pnl frs"><div class="ph">${ico('cal','gold')}<b>������</b>${mt?`<button class="pbtn sm" style="margin-left:auto" data-act="frNew">+ �� ������</button>`:''}</div>
   <div class="friendly-help">${helpBubble('�� ���������� �� ������;',`<p class="small muted">�����婫� ������ �� 槦��� manager �⢜��. � � ���姘��� ��������驜� �� ����, ��娤��� ��� �� �� <b>${exactMoney(c.frFee??1500)}</b> ��� � ������ <b>+${exactMoney(c.frWin??500)}</b> (������� +${exactMoney(Math.floor((c.frWin??500)/2))} � ���⤘�). ����餦���� �� ${c.frWeek??8} ������ ��� �碢��� ��� ${c.frPair??3} ��� ����ᨠ �ៜ 7 �⨜�. �� ������ ��� ������ ��� ���������.</p>`)}</div>
   ${mt?friendlyProgress(mt):''}
   ${mine.length?frList(mine,mt):'<p class="tempty">��� ⮜�� ������. �᫘ ?+ �� ������?.</p>'}
   ${other.length?`<div class="small muted" style="margin:10px 0 4px">�������� ������ ��� �嚡��</div>${other.map(f=>friendlyRow(f,mt)).join('')}`:''}</section>`}
function complaintsHTML(){const mt=myTeam(),L=S.complaints||[];if(!L.length&&!S.owner)return '';
  const st={open:'��� ��⫘��',upheld:'�����',rejected:'�����孟���',withdrawn:'����稟���'};
  const links=a=>(a||[]).map((u,i)=>httpsURL(u)?`<a href="${esc(httpsURL(u))}" target="_blank" rel="noopener">������� ${i+1} ?</a>`:'').join(' � ');
  return `<section class="pnl cps"><div class="ph">${ico('target','gold')}<b>����ᩜ��</b><button class="lnk more" data-act="help" data-id="complaints">���椘�</button></div>
   ${L.length?L.map(k=>{const what=k.match_id?(()=>{const m=S.allMatches.find(x=>x.id===k.match_id);return m?`${m.md}� � ${tname(m.home)} - ${tname(m.away)}`:'��餘�'})():'������';
    let act='';if(k.status==='open'){if(mt&&k.against_club===mt.id)act+=`<button class="pbtn sm" data-act="cpDefend" data-id="${k.id}">${k.defended_at?'�� ��ᤫ���':'��ᤫ��� �� �����������'}</button>`;if(mt&&k.by_club===mt.id)act+=`<button class="ghost" data-act="cpWithdraw" data-id="${k.id}">��橬���</button>`;if(S.owner)act+=`<button data-act="cpDecide" data-id="${k.id}|1">�����</button><button class="ghost" data-act="cpDecide" data-id="${k.id}|0">��樨���</button>`}
    return `<article class="cp s-${k.status}"><div class="cp-h"><b>${what}</b><span class="tag">${st[k.status]}</span></div><p class="small">${tname(k.by_club)} ���� ${tname(k.against_club)}: ${esc(k.reason)}</p><p class="small">�����������: ${links(k.evidence)||'?'}</p>
     ${k.defended_at?`<p class="small"><b>��ᤫ���:</b> ${esc(k.defence||'')} ${links(k.defence_evidence)?'� '+links(k.defence_evidence):'<span class="muted">(��� �����������)</span>'}</p>`:k.status==='open'?'<p class="small muted">� ���姘��� ��� ⮜� �����㩜� ��棘.</p>':''}
     ${k.decision?`<p class="small"><b>��歘��:</b> ${esc(k.decision)}</p>`:''}<div class="row" style="gap:6px">${act}</div></article>`}).join(''):'<p class="small muted">���� ⤩����.</p>'}</section>`}
{const base=vMatches;vMatches=function(){let h=base().replace('<h2>��餜�</h2>','<h2>��餜�<button class="lnk tofr" data-act="toFr">������ </button></h2>');return h+friendliesHTML()+complaintsHTML()}}
A.toFr=()=>$('.frs')?.scrollIntoView({behavior:'smooth',block:'start'});
/* ����⢘ ��餘: ���椠�� 騘, ��ੜ ����, ⤩���� */
{const base=matchHTML;matchHTML=function(id){let h=base(id);const m=S.allMatches.find(x=>x.id===id),mt=myTeam();if(!m||!mt||(m.home!==mt.id&&m.away!==mt.id))return h;
  const plan=m.status==='final'?'':`<div class="mplan"><div class="ph">${ico('cal','gold')}<b>���椠�� ��� ��餘</b></div><ol class="small"><li>�����㩫� 騘: ${m.tagreed?`<b>${fmtDT(m.tagreed)}</b> ?`:'���墜 �� 騘 � ����⥦� ��� ��櫘�� ��� �����ᢦ�.'}</li><li>��奫� ��� eFootball (������ ��餘� �� ��� ���姘��) �� �� �橫�� ��� EFEL.</li><li>뤘� ��� ���� �� ���餜� �� ���� �� screenshot� � ᢢ�� �� ��������餜�.</li></ol><div class="row" style="gap:6px">${timeUI(m,mt)}<button class="pbtn sm" data-act="gomd" data-id="${m.id}">��ਫ਼ ���� ${ico('chev')}</button></div></div>`;
  const cp=['final','reported','disputed'].includes(m.status)&&!m.sim?`<div class="row" style="justify-content:flex-end;margin-top:8px"><button class="ghost" data-act="cpNew" data-id="m|${m.id}">뤩���� ��� ���ᙘ�� ����������</button></div>`:'';
  return h.replace(/<\/div>\s*$/,plan+cp+'</div>')}}

{const base=mapNews;mapNews=function(n){if(n.type!=='friendly')return base(n);const p=n.payload||{};return {type:'friendly',ts:Date.parse(n.ts),league:sid(n.league_id),home:sid(p.home),away:sid(p.away),hg:p.hg,ag:p.ag,pay:p.pay}}}
async function loadExtras(user){if(!sb)return;
  const own=myTeam();
  const [fr,cp,relations,pending]=await Promise.all([sb.from('friendlies').select('*').order('id',{ascending:false}).limit(200),sb.from('complaints').select('*').order('id',{ascending:false}).limit(100),sb.from('efel_friendly_relationships').select('*'),own?sb.from('friendlies').select('*').or(`home.eq.${+own.id},away.eq.${+own.id}`).in('status',['scheduled','proposed','reported','disputed']):{data:[]}]);
  if(S.me!==user)return;
  S.relationships=relations.error?null:relations.data;
  S.friendlies=[...new Map([...(fr.data||[]),...(pending.data||[])].map(row=>[row.id,row])).values()].map(f=>({...f,home:sid(f.home),away:sid(f.away),proposed_by:sid(f.proposed_by),reported_by:sid(f.reported_by)}));
  S.complaints=(cp.data||[]).map(k=>({...k,by_club:sid(k.by_club),against_club:sid(k.against_club),match_id:sid(k.match_id)}))}
{const base=A.help;A.help=function(k,el){if(k!=='complaints')return base.call(this,k,el);openM(`<div class="box"><div class="bh">����ᩜ�� ��� �����������</div>${RULE_COMPLAINTS}</div>`)}}
const RULE_COMPLAINTS=`<ul><li>��� �ᤜ� ⤩���� ��� ���ᙘ�� ���������� (�.�. ��㩞 smart assist � ����㧦�� ���晦���) <b>���墜� �� �������奜� ���� ���������� ��� �� �����</b>: ��������� ��餘, live link, screenshot.</li><li>� ������ਫ਼ ����᝜� �� �������. �� � ��婞 �⨤�� ��� �ᨦ� ��� ��������磜��� ��� ���夦� <b>��� ⮜� ����� ��� �� �����奜� �� ���埜��</b> (�.�. ��������� 槦� ��夜��� 櫠 ��㡜 ���� ��餘 �� �� smart assist �������), � ��歘�� ���夜� ��� ��� ��填� ��� ⡘�� ��� ⤩����.</li><li>�������圪 ��� �������婜�� �椦 �� �� ���竞�� ��� �暦� ��� <b>��� ����ᤦ���� ��毞</b>, �ᩜ� ��૦�梢��. ���墜�� �� �����嫜 �� �����������嫜 ��� ����� ��� �� ����������� �������: ����᫜ ��������� � screenshot ��� ���� ��餜� ���.</li><li>� ⤩���� ����ᢢ���� ��� ��� ����⢘ ��� ��餘 � ��� ������� (?뤩����?), �� ����ᮠ���� ⤘� �礛���� https. � ��������磜��� ������ ��� �� ���囘 ��餜�. ������ ��歘�� ⮜� � ������ਫ਼.</li></ul>`;

/* ================= v6 (26/11): ���������, ���驜��, �夞��� ��� ������ ================= */
const appsOf=pid=>S.apps?.[pid]||{starts:0,bench:0,fr:0,frb:0};
{const base=loadExtras;loadExtras=async function(user){await base(user);if(!sb||S.me!==user)return;
  const sn=cfg().seasonNo||1;
  const [ap,sa]=await Promise.all([sb.from('efel_player_apps').select('player_id,club_id,starts,bench,fr_starts,fr_bench').eq('season_no',sn),sb.from('sanctions').select('*').order('id',{ascending:false}).limit(100)]);
  if(S.me!==user)return;const M={};
  for(const r of ap.data||[]){const k=spid(r.player_id),x=M[k]||(M[k]={starts:0,bench:0,fr:0,frb:0});x.starts+=+r.starts;x.bench+=+r.bench;x.fr+=+r.fr_starts;x.frb+=+r.fr_bench}
  S.apps=M;S.sanctions=(sa.data||[]).map(s=>({...s,club_id:sid(s.club_id)}))}}
/* ������� ��填�: ��������� */
{const base=playerHTML;playerHTML=function(pid){const h=base(pid),a=appsOf(pid);
  return h.replace('<div class="kv">',`<div class="apps-row"><div><b>${a.starts}</b><span>������</span></div><div><b>${a.bench}</b><span>�ᚡ��</span></div><div><b>${a.fr}</b><span>������</span></div><div><b>${a.starts+a.bench+a.fr+a.frb}</b><span>�礦��</span></div><small>��������� ���� ${cfg().seasonNo||1} ���� EFEL</small></div><div class="kv">`)}}
/* �婫� �橫��: ��������� �姢� ��� OVR */
{const base=squadRow;squadRow=function(mt,p,num,kind){const a=appsOf(p.id);return base(mt,p,num,kind).replace('<span class="sqo">',`<span class="sqa" title="��������� � ������">${a.starts}</span><span class="sqo">`)}}
function clubStats(mt){const ros=(mt.roster||[]).map(r=>({p:pl(r.pid),a:appsOf(r.pid)})).sort((x,y)=>y.a.starts-x.a.starts||y.a.bench-x.a.bench||y.p.ovr-x.p.ovr);
  return `<p class="small muted">�� ��������� ������᭦���� ���棘�� �� ��� <b>���������⤞ �����ᛘ ��� ��� �ᚡ�</b> �� ������ ��� ��������餜��� �ៜ ��餘� � ������. ����㡜�� ��� �����ᛘ ���� ��奜��.</p>
   <div class="stt"><table class="st"><thead><tr><th></th><th>��填��</th><th class="num" title="������ �� ��餘 �嚡��">�</th><th class="num" title="���� �ᚡ� �� ��餘 �嚡��">�</th><th class="num" title="������ (������)">�</th><th class="num">��.</th></tr></thead><tbody>
   ${ros.map(({p,a})=>`<tr class="zm"><td><span class="pos ${grp(p.pos)}">${esc(p.pos)}</span></td><td class="n">${plink(p.id)}</td><td class="num"><b>${a.starts}</b></td><td class="num">${a.bench}</td><td class="num">${a.fr}</td><td class="num">${a.starts+a.bench+a.fr+a.frb}</td></tr>`).join('')}</tbody></table></div>`}
/* ���驜�� */
const SKIND={warning:'���������垩�',fine:'��橫���',expel:'����ᡨ���� ��� �� �嚡�',ban:'����ᡨ���� ��� �椠��� ����������'};
Object.assign(A,{
  cpDecide(v){const [id,up]=v.split('|'),k=(S.complaints||[]).find(x=>String(x.id)===id);
    openM(`<div class="box"><div class="bh">${up==='1'?'����� ⤩����':'��樨��� ⤩�����'}</div>
     <label class="small">������暞�� (�� ��⧦�� ��� �� �� �碢����)<textarea id="cx_t" rows="3"></textarea></label>
     ${up==='1'&&k?`<div class="small" style="margin-top:10px"><b>��ਫ਼ ���� ${tname(k.against_club)}</b></div><div class="sanc">${[['none','���� (�椦 ��歘��)'],['warning','���������垩�'],['fine','��������� ��橫���'],['expel','����ᡨ���� ��� �� �嚡�'],['ban','����ᡨ���� ��� �椠��� ����������']].map(([k2,l],i)=>`<label><input type="radio" name="cx_k" value="${k2}" ${i?'':'checked'}> ${l}</label>`).join('')}</div><label class="small">���� �����壦� (?)${euroInput('cx_a',0)}</label><p class="small muted">� ����ᡨ���� ��㤜� ��� �碢��� ��� manager. � ���������� �����坜� ��� ���������� �� ����ᙜ� �碢��� �� 梜� ��� ��棜��� �������驜�� (������嫘� �椦 ��� �� ������ਫ਼). �� ���驜�� ��夦���� ��� �� ��� �嚡��.</p>`:''}
     <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="ghost" data-act="closeM">ꡬ��</button><button class="pbtn" data-act="cpDecideDo" data-id="${id}|${up}">��������</button></div></div>`)},
  async cpDecideDo(v){const [id,up]=v.split('|'),t=$('#cx_t').value,kind=document.querySelector('input[name=cx_k]:checked')?.value||'none',amt=kind==='fine'?readEuros('cx_a'):0,k=(S.complaints||[]).find(x=>String(x.id)===id);
    if(amt===null)return;if(kind==='fine'&&!amt)return toast('�ᢜ ���� �����壦�');
    if((kind==='expel'||kind==='ban')&&!confirm(`${SKIND[kind]} ��� ��� manager ��� ${team(k.against_club)?.name||''}. �嚦���;`))return;
    closeM();await w(async()=>{await rpc('efel_admin_complaint',{p_id:+id,p_upheld:up==='1',p_note:t});if(up==='1'&&kind!=='none')await rpc('efel_admin_sanction',{p_club:+k.against_club,p_kind:kind,p_amount:amt/EUR_PER_UNIT,p_note:t,p_complaint:+id})},'� ��歘�� ������㟞��')},
  async frCfg(){const fee=readEuros('fc_fee'),win=readEuros('fc_win');if(fee===null||win===null)return;const g=id=>Math.max(0,Math.round(+$('#'+id).value||0));await w(async()=>{for(const [k,id] of [['friendly_fee','fc_fee'],['friendly_win','fc_win'],['friendly_week_max','fc_wk'],['friendly_pair_week_max','fc_pair']])await rpc('efel_set_config',{p_key:k,p_value:id==='fc_fee'?fee/EUR_PER_UNIT:id==='fc_win'?win/EUR_PER_UNIT:g(id)})},'�� ����婜�� �� ������ �������竞���')},
  async unban(uid){await w(()=>rpc('efel_admin_unban',{p_user:uid}),'� ���������� �����⟞��')}
});
{const base=complaintsHTML;complaintsHTML=function(){let h=base();const L=S.sanctions||[];if(!L.length)return h;
  const list=`<div class="small muted" style="margin:10px 0 4px">���驜��</div>${L.slice(0,12).map(s=>`<div class="sanc-row"><span class="tag n">${SKIND[s.kind]}</span> ${tname(s.club_id)}${s.amount?` � ?${exactMoney(s.amount)}`:''}<span class="small muted"> � ${new Date(s.created_at).toLocaleDateString('el-GR')}</span>${s.note?`<div class="small">${esc(s.note)}</div>`:''}${S.owner&&s.kind==='ban'&&s.user_id?`<button class="ghost" style="min-height:32px" data-act="unban" data-id="${esc(s.user_id)}">���娜�� �����������</button>`:''}</div>`).join('')}`;
  return h?h.replace(/<\/section>\s*$/,list+'</section>'):`<section class="pnl cps"><div class="ph"><b>���驜��</b></div>${list}</section>`}}
{const base=mapNews;mapNews=function(n){if(n.type!=='sanction')return base(n);const p=n.payload||{};return {type:'sanction',ts:Date.parse(n.ts),tid:sid(p.club),kind:p.kind,amount:p.amount}}}
{const base=newsLine;newsLine=function(n){if(n.type!=='sanction')return base(n);return {tag:'<span class="tag n">��ਫ਼</span>',h:`${SKIND[n.kind]||'��ਫ਼'}: ${tname(n.tid)}${n.amount?` (?${exactMoney(n.amount)})`:''}`,b:'��歘�� ��� ������ਫ਼� ���� ��� ⤩���� �� �����������.'}}}
NTAG.sanction='��ਫ਼';NBG.sanction='paper';
/* ������: �橘 �����⤘ ��� �⤦�� ���� ��� �����ᛘ */
function frLeft(mt){
  if(!mt)return 0;
  const used=(S.relationships||[]).reduce((sum,r)=>sum+(String(r.club_a)===mt.id?r.paid_a_week:String(r.club_b)===mt.id?r.paid_b_week:0),0);
  return Math.max(0,(cfg().frWeek??8)-used);
}
{const base=friendliesHTML;friendliesHTML=function(){let h=base();const mt=myTeam(),c=cfg();if(!mt)return h;
  const left=frLeft(mt),max=(c.frFee??1500)+(c.frWin??500),opp=S.all.filter(t=>t.id!==mt.id&&t.manager&&!t.is_auto);
  const bar=`<div class="frbonus"><div><b>${left?`��� �⤦�� ${left} �����⤘ ������ ���� ��� �����ᛘ`:'������ੜ� �� �����⤘ ������ ��� �����ᛘ�'}</b><span>${left?`�� +${exactMoney(left*max)} ��� ��� �碢��� ���`:'������ �� ��奜�� �� ᢢ�, ��� ⩦��. �� �����⤘ �� �嚜� �⨜�.'}</span></div></div>
   ${opp.length?`<div class="frquick">${opp.map(t=>`<button class="frq" data-act="frNew" data-id="${esc(t.id)}">${crest(t,26)}<span>${esc(t.name)}</span><small>${esc(S.names[t.manager]||'')}</small></button>`).join('')}</div>`:''}`;
  return h.replace('<div class="friendly-help">',bar+'<div class="friendly-help">')}}
/* ?�� ��棜�� �㣘 ���?: 櫘� ��� �������� �姦��, ��櫘�� ��� ������ */
{const base=nextStepCard;nextStepCard=function(mt){if(myTodoItems(mt).length)return base(mt);const left=frLeft(mt),opp=S.all.some(t=>t.id!==mt.id&&t.manager&&!t.is_auto);
  if(!left||!opp)return base(mt);const c=cfg();
  return `<section class="pnl ns"><div class="ph">${ico('clip')}<b>�� ��棜�� �㣘 ���</b></div>${goTo('#matches',`${ico('clip')}<span class="ns-t"><b>��奜 ⤘ ������</b><small>�� +${exactMoney((c.frFee??1500)+(c.frWin??500))} ��� ��� �碢��� ���</small></span>${ico('chev','chv')}`,'ns-row')}</section>`}}
/* �����娠��: ���� ��� 樠� ������ */
{const base=vAdmin;vAdmin=function(){const c=cfg();return base()+`<section class="card"><h2>������: ⩦�� ��� 樠�</h2><p class="small muted">�� ������ ����餦���� 櫘� � ���姘��� ��������驜� �� ����. ꢢ��� �� ���� 槦�� �⢜��� ���禬� ��� �� ��棜�� ������.</p>
  <div class="fgrid"><label class="small">��������� (? �� �ៜ �碢���)${euroInput('fc_fee',c.frFee??1500)}</label><label class="small">��椦�� �塞� (?, ���� �� �������)${euroInput('fc_win',c.frWin??500)}</label><label class="small">�����⤘ ������ ��� �碢��� / 7 �⨜�<input id="fc_wk" type="number" min="0" max="14" value="${c.frWeek??2}"></label><label class="small">�����⤘ ��� ����ᨠ / 7 �⨜�<input id="fc_pair" type="number" min="0" max="7" value="${c.frPair??1}"></label></div>
  <div class="row" style="justify-content:flex-end;margin-top:10px"><button data-act="frCfg">����㡜���</button></div></section>`}}
/* ================= v7 (26/11 ��᛬): ���� �� ����������� ���� ================= */
const isOverdue=m=>m.status!=='final'&&Date.now()>mdDate(m.md).getTime()+(cfg().reportDays||4)*DAYMS;
/* ����� ��棘�� ���� ���ᢦ��: �⩞ ��� OVR �姢� ��� 椦�� */
function dupTag(pid){if(!S._dup||S._dupN!==S.cat.length){const by={};for(const p of S.cat)(by[p.name]=by[p.name]||[]).push(p);S._dup={};
  for(const k in by)if(by[k].length>1){const L=by[k].sort((a,b)=>b.ovr-a.ovr||a.id.localeCompare(b.id)),seen={};for(const p of L){const kk=p.pos+p.ovr;seen[kk]=(seen[kk]||0)+1;S._dup[p.id]=`${p.pos} ${p.ovr}${seen[kk]>1?' � �ᨫ� '+seen[kk]:''}`}}S._dupN=S.cat.length}
  const t=S._dup[pid];return t?` <small class="dupt">(${esc(t)})</small>`:''}
/* ����� ��������: �� �� �夜� �� ��� ����婜�� 梜� */
function bidSim(mt,mb){const bad=new Set();if(!mt||!mb.length)return {bad,html:''};let bud=mt.budget,n=(mt.roster||[]).length;const rt=cfg().reserveTo||SQT;
  for(const b of [...mb].sort((a,c)=>c.amt-a.amt)){const need=Math.max(0,rt-n-1)*MINP;if(bud-b.amt<need){bad.add(b.pid);continue}bud-=b.amt;n++}
  return {bad,html:`<div class="bidsim ${bad.size?'warn':'ok'}">${bad.size?'?':'?'} �� ����婜�� ${bad.size?'橜� ��ᤜ':'梜�'}: �⤜�� �� <b>${exactMoney(bud)}</b> ��� <b>${n}</b> ��填��.${bad.size?` <b>${bad.size} ${bad.size>1?'�������� ��� �� ����㩦��':'�������� ��� �� ����㩜�'}</b>, ����� ��⧜� �� �⤦�� ${exactMoney(MINP)} ��� �ៜ ���� �⩞ � ���� ${rt}. ���ੜ ���� � ��ᢜ ��.`:''}</div>`}}
/* ������: ������ ��� �� 5 �������� */
function frList(mine,mt){const act=mine.filter(f=>!['final','declined','cancelled'].includes(f.status)),done=mine.filter(f=>!act.includes(f)).sort((a,b)=>Date.parse(b.updated_at||0)-Date.parse(a.updated_at||0)),k=S.frAll?done.length:5;
  return act.map(f=>friendlyRow(f,mt)).join('')+(done.length?`<div class="small muted" style="margin:10px 0 4px">��������⤘ (${done.length})</div>`:'')+done.slice(0,k).map(f=>friendlyRow(f,mt)).join('')+(done.length>5?`<button class="ghost" data-act="frAll">${S.frAll?'���櫜��':' �� ������ ('+done.length+')'}</button>`:'')}
A.frAll=()=>{S.frAll=!S.frAll;render(true)};
/* header: �� ���矜�� GP �� ����⫘ */
{const base=renderHeader;renderHeader=function(){base();const mt=myTeam(),el=$('#gpchip');if(el&&mt){el.innerHTML=`<small class="gpl">���矜��</small>${euroLabel(S.fin?.free??mt.budget)}`;el.parentElement.title='����⩠�� ��㣘��: �,�� �⤜� ���� ��� ��������, ����ᩜ�� ��� ��柜�� �橫��. �᫘ ��� ��᢬��.'}}}
/* ����᢬�� �稦�: 殠 ��� ᛜ�� �稦 */
{const base=momentsCheck;momentsCheck=function(){const r=S.news.find(n=>n.type==='round');if(r&&!(r.items||[]).length&&!(r.rej||[]).length&&r.ts>LS.get('seenRound_'+S.me,0))LS.set('seenRound_'+S.me,r.ts);return base()}}
/* �餜� �橫�� �� ��⩞ �� �� ��ᮠ��� */
function zoneShort(mt){const mz=cfg().minZone;if(!mz||!mt)return [];const c={GK:0,DEF:0,MID:0,FWD:0};for(const r of mt.roster||[])c[grp(pl(r.pid).pos)]++;
  for(const o of S.offers.filter(o=>o.status==='agreed')){if(o.to===mt.id)c[grp(pl(o.pid).pos)]--;if(o.from===mt.id)c[grp(pl(o.pid).pos)]++}
  return Object.keys(mz).filter(g=>c[g]<mz[g]).map(g=>({g,have:c[g],need:mz[g]}))}
/* ?�� ��棜�� �㣘 ���?: ����柜����, �������驜��, ��������圪, �����ᛘ, ��ᮠ��� �橫�� */
{const base=myTodoItems;myTodoItems=function(mt){const L=base(mt),B='style="min-height:34px;padding:0 10px"',c=cfg();
  for(const m of S.allMatches.filter(m=>(m.home===mt.id||m.away===mt.id)&&m.status!=='final'&&isOverdue(m))){const opp=m.home===mt.id?m.away:m.home;
    L.unshift({t:`����柜����: ${m.md}� ��ठ�����`,s:`�� ${esc(team(opp)?.name||'')} � � �������� 㫘� ${fmtD(new Date(mdDate(m.md).getTime()+(c.reportDays||4)*DAYMS))}`,a:`data-act="gomd" data-id="${m.id}"`,
      row:officeAlert('cal','����柜���� ��餘�',`${tname(opp)} � ��ਫ਼ ����`,`data-act="gomd" data-id="${m.id}"`,{warning:true})})}
  {const m=S.allMatches.filter(m=>(m.home===mt.id||m.away===mt.id)&&m.status!=='final').sort((a,b)=>a.md-b.md).find(m=>{const o=team(m.home===mt.id?m.away:m.home);return o&&!o.is_auto&&!o.manager});
   if(m){const opp=m.home===mt.id?m.away:m.home,d=new Date(mdDate(m.md).getTime()+((c.forfeitDays||3)+1)*DAYMS);
    L.push({t:`� ���姘��� ��� ${m.md}�� ��� ⮜� manager`,s:`�� ��� ������ � ${fmtD(d)}, ${c.forfeitMode==='walkover'?'������ਫ਼ 3-0 ��� ���':'� ��餘� ��������餜��� ��� �� �橫��'}`,a:`data-act="gomd" data-id="${m.id}"`,
      row:officeAlert('managerOff',tname(opp),`��� manager � ${c.forfeitMode==='walkover'?'������ਫ਼':'��������ਫ਼'} ��� ${fmtD(d)}`,`data-act="gomd" data-id="${m.id}"`,{club:team(opp)})})}}
  const out=S.offers.filter(o=>o.status==='agreed'&&o.to===mt.id);
  if(out.length){const w=nextWindow();L.push({t:`${out.length} ${out.length>1?'��填�� ��皦��':'��填�� ��皜�'} ��� ᤦ���� ��� �����������`,s:`${out.slice(0,3).map(o=>esc(pl(o.pid).name)).join(', ')}${out.length>3?'?':''}${w&&!w.open?' � '+w.txt:''}`,a:'#transfers',
    row:officeAlert('swap','��������圪',`����騞�� ��� ᤦ���� � ${out.map(o=>esc(pl(o.pid).name)).join(', ')}`,'#transfers',{count:out.length})})}
  for(const z of zoneShort(mt))L.push({t:`�嚦� ${GNAME[z.g].toLowerCase()}: ${z.have}/${z.need}`,s:'�� ��ᮠ��� �橫�� �����᨜� ��㩜�� �� ���� �� �餞',a:'#transfers',
    row:officeAlert('shirt',GNAME[z.g],`${z.have} ��� ${z.need} ������磜���� � ��㩜�� �� �������`,'#transfers',{warning:true})});
  if(c.phase==='season'&&!(mt.lineup?.xi||[]).filter(Boolean).length&&(mt.roster||[]).length>=11)L.push({t:'����㡜��� ��� �����ᛘ ���',s:'�� ��������� ������ ��� ��� ���������⤞ �����ᛘ',a:'#squad',
    row:officeAlert('pitch','�����ᛘ','����㡜��� ���������� ��� ��� ���������','#squad')});
  return L}}
/* �⢦� ����: �����槞�� ��� ������ */
function seasonRecap(mt){const c=cfg(),sn=(c.seasonNo||1)-1;if(!mt||sn<1)return '';if(c.phase!=='offseason'&&S.allMatches.some(m=>m.status==='final'&&(m.home===mt.id||m.away===mt.id)))return '';
  const A=(S.archive||[]).filter(a=>a.season_no===sn);if(!A.length)return '';const me=A.find(a=>sid(a.club_id)===mt.id);const lg=me?sid(me.league_id):S.leagues.find(l=>l.kind==='human')?.id;
  const T=A.filter(a=>sid(a.league_id)===lg).sort((a,b)=>a.position-b.position),ch=T[0];
  const medal=i=>i<3?`<img src="m${i+1}.jpg" alt="${i+1}" width="22" height="22">`:`<b>${i+1}</b>`;
  return `<section class="pnl recap"><div class="ph">${ico('star','gold')}<b>���� ${sn}: ������ ����������</b></div>
   <div class="rc-top">${ch?`<div class="rc-ch">${crest(team(sid(ch.club_id)),64)}<div><small>��૘��㫨�� ${esc(leagueName(lg))}</small><b>${tname(sid(ch.club_id))}</b><span>${ch.points} ������ � ${ch.w}-${ch.d}-${ch.l}</span></div></div>`:''}
   ${me?`<div class="rc-me"><small>${esc(mt.name)}</small><b>${me.position===1?'?? ��૘�����!':me.position+'� �⩞'}</b><span>${me.points} � � ${me.w}� ${me.d}� ${me.l}� � ���� ${me.gf}-${me.ga}</span><span>맘��� �⩞� <b>${exactMoney(me.prize)}</b></span></div>`:''}</div>
   <table class="rc-t"><tbody>${T.map((a,i)=>`<tr class="${sid(a.club_id)===mt.id?'me':''}"><td>${medal(i)}</td><td>${crest(team(sid(a.club_id)),18)} ${tname(sid(a.club_id))}</td><td class="num">${a.w}-${a.d}-${a.l}</td><td class="num">${a.gf-a.ga>0?'+':''}${a.gf-a.ga}</td><td class="num pts">${a.points}</td><td class="num small">${exactMoney(a.prize)}</td></tr>`).join('')}</tbody></table>
   <p class="small muted">${c.phase==='offseason'?'� �� ���� ������ �梠� �� ��㩜� � ������ਫ਼. 뢜��� �� ����梘�� ��� �㚦��.':''}</p></section>`}
{const base=vHome;vHome=function(){const h=base(),r=seasonRecap(myTeam());return r?r+h:h}}

let monthAvailability=null;
async function markCalendarAvailability(){
  const grid=$('.calg');
  if(!grid||!S.me)return;
  const cells=[...grid.querySelectorAll('[data-act=calendarDay]')];
  if(!cells.length)return;
  const key=S.me+'|'+cells[0].dataset.id;
  const rangeStart=new Date(cells[0].dataset.id+'T00:00:00');
  const rangeEnd=new Date(cells.at(-1).dataset.id+'T00:00:00');
  rangeEnd.setDate(rangeEnd.getDate()+1);
  if(!monthAvailability||monthAvailability.key!==key||monthAvailability.until<Date.now()){
    monthAvailability={key,until:Date.now()+30000,load:sb.from('manager_availability').select('starts_at,ends_at')
      .lt('starts_at',rangeEnd.toISOString()).gt('ends_at',rangeStart.toISOString())};
    monthAvailability.load=Promise.resolve(monthAvailability.load);
  }
  const {data,error}=await monthAvailability.load.catch(()=>({error:true}));
  if(error||!grid.isConnected)return;
  for(const cell of cells){
    const start=new Date(cell.dataset.id+'T00:00:00'),end=new Date(start);
    end.setDate(end.getDate()+1);
    if(data.some(r=>Date.parse(r.starts_at)<end&&Date.parse(r.ends_at)>start)&&!cell.querySelector('.cal-availability')){
      cell.insertAdjacentHTML('beforeend','<small class="cal-availability" aria-label="����⤞ ��������櫞��">? <span>����⩠���</span></small>');
      cell.setAttribute('aria-label',cell.getAttribute('aria-label')+' � ��������櫞��');
    }
  }
}
function localDay(value){
  const d=new Date(value);
  return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
function readFutureTime(id){
  const field=document.getElementById(id), stamp=Date.parse(field.value);
  if(!Number.isFinite(stamp)||stamp<=Date.now()){toast('��ᢜ�� ���������� ��⨘ ��� 騘');field.focus();return null}
  return new Date(stamp).toISOString();
}
async function submitCalendar(save,notice){
  const panel=$('#mb').firstElementChild;
  try{
    await save();
    if(panel===$('#mb').firstElementChild&&!$('#ov').hidden)closeM();
    toast(notice);
    await loadAll();
  }catch(error){toast(error.message||'� �������� ��⫬��. ���壘�� ����.')}
}
function leagueTimeForm(id,date){
  const match=S.allMatches.find(m=>m.id===id),mt=myTeam();
  if(!mt||!match||match.status!=='open'||![match.home,match.away].includes(mt.id))return;
  const opp=team(match.home===mt.id?match.away:match.home);
  openM(`<div class="box planner"><div class="bh">��櫘�� 騘�<small>${esc(opp?.name||'')} � ${match.md}� ��ठ�����</small></div>
    <label>��⨘ ��� 騘<input type="datetime-local" id="league-time" value="${date?esc(date)+'T21:00':''}"></label>
    <label>���ૠ�� �㤬�� (�����������)<input id="league-note" maxlength="500"></label>
    <button data-act="sendSlots" data-id="${esc(id)}">�������� ��櫘���</button></div>`);
}
function calendarBookings(day,mt){
  if(!mt)return [];
  const entries=[];
  function append(record,time,friendly,agreed){
    if(!time||localDay(time)!==day)return;
    entries.push({record,time,friendly,agreed});
  }
  for(const m of S.allMatches){
    if(m.status==='final'||![m.home,m.away].includes(mt.id))continue;
    for(const time of m.tagreed?[m.tagreed]:m.slots||[])append(m,time,false,!!m.tagreed);
  }
  for(const f of S.friendlies||[]){
    if(!['scheduled','proposed'].includes(f.status)||![f.home,f.away].includes(mt.id))continue;
    for(const time of f.time_agreed?[f.time_agreed]:f.slots||[])append(f,time,true,!!f.time_agreed);
  }
  return entries.sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
}
let bubbleSequence=0;
function helpBubble(label,body,trigger,iconOnly=false){
  const id='office-help-'+(++bubbleSequence);
  return `<button class="${trigger?'fan-trigger':'help-trigger'}${iconOnly?' day-help icon-help':''}" type="button" popovertarget="${id}" aria-label="${label}">${iconOnly?'?':trigger||label+' ?'}</button>
    <aside id="${id}" class="office-bubble" popover="auto" aria-label="${label}"><header><b>${label}</b><button type="button" popovertarget="${id}" popovertargetaction="hide" aria-label="���婠�� ����㚞���">?</button></header>${body}</aside>`;
}
function friendlyProgress(mt){
  if(!Array.isArray(S.relationships))return '<p class="small">�� ������� ���២� ��� �夘� ����⩠��.</p>';
  const pairs=S.relationships.filter(r=>[String(r.club_a),String(r.club_b)].includes(mt.id));
  const total=pairs.reduce((n,r)=>n+r.played,0),next=10*(1+Math.floor(total/10));
  const variety=pairs.length>=5?'��������� ��� �嚡��':pairs.length>=3?'�������� ��坦����':'';
  const rows=pairs.sort((a,b)=>b.played-a.played).map(r=>{
    const opponent=String(r.club_a)===mt.id?r.club_b:r.club_a;
    const badge=r.played>=30?'�����������⤦� �碢����':r.played>=10?'������ �ࣘ���':r.played>=5?'��騠��� �碢����':'';
    return `<li>${tname(String(opponent))} � ${r.played} ������${badge?' � '+badge:''}</li>`;
  });
  const trigger=`${ico('fans')}<strong>�墘����</strong><b>${total}</b><span class="fan-meter" aria-hidden="true"><i style="width:${100*total/next}%"></i></span><span aria-hidden="true">?</span>`;
  const body=`<p>�ៜ ���������⤦ ������ �����⫝̸� ⤘� �墘���, ��棞 ��� ���� �� 樠� ������.</p>
    <p><b>${total} �墘���� � ${pairs.length} ������������ ���姘���</b>${variety?' � '+variety:''}</p>
    ${rows.length?'<ul>'+rows.join('')+'</ul>':''}<p>��⩜�� ������ ��� 5, 10 ��� 30 ������. �����婜�� ����� 3 ��� 5 ������������ �����ᢦ��.</p>`;
  return `<div class="supporter-panel">${helpBubble('�墘���� � '+total,body,trigger)}</div>`;
}
async function calendarDay(day){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return;
  const mt=myTeam(), future=day>=localDay(Date.now()),md=S.matches.find(m=>isoD(mdDate(m.md))===day)?.md;
  const matches=mt?S.allMatches.filter(m=>m.status==='open'&&[m.home,m.away].includes(mt.id)):[];
  const bookings=calendarBookings(day,mt);
  const entries=bookings.map(({record,time,friendly,agreed})=>{
    const opponent=record.home===mt.id?record.away:record.home,club=team(opponent);
    const clock=new Date(time).toLocaleTimeString('el-GR',{hour:'2-digit',minute:'2-digit'});
    return `<article class="day-booking">${crest(club,38)}<div class="day-booking-main"><strong>${tname(opponent)}</strong><span>${friendly?'������':'���២���'} � ${esc(clock)}</span></div><div class="day-booking-end"><span class="day-status ${agreed?'confirmed':''}">${agreed?'�����㟞��':'��櫘��'}</span><button class="ghost" data-act="${friendly?'friendlyDetail':'mcard'}" data-id="${esc(record.id)}">�������</button></div></article>`;
  }).join('');
  const availabilityHelp=helpBubble('��������櫞���','<p>��ੜ �櫜 ������ �� ��奜��. �� ᢢ�� managers ��⧦�� �� ��ᩫ��� ��� ������ �� ��� ���墦�� ��橡���� ��� ������.</p>',null,true);
  openM(`<div class="box planner calendar-day-dialog"><div class="bh">${fmtD(new Date(day+'T12:00:00Z'))}</div>
    <section class="day-section"><div class="day-heading"><div><span class="day-kicker">�� ��������� ���</span><h3>��餜� ��⨘�</h3></div><span class="day-count">${bookings.length}</span></div>
      <div class="day-bookings">${entries||'<p class="day-empty">��� ⮜�� ��餜� � ����ᩜ�� ��� ���� ��� ��⨘.</p>'}</div>
      ${md?`<button class="ghost day-schedule" data-act="calday" data-id="${md}">��暨���� ${md}�� ��ठ�����</button>`:''}</section>
    ${mt&&future?`<section class="day-section day-actions"><div class="day-heading"><div><span class="day-kicker">����� ����</span><h3>���椠�� �����因</h3></div></div>
      <button class="day-primary" data-act="calendarFriendly" data-id="${day}"><span aria-hidden="true">+</span> �� ������</button>
      ${matches.length?`<details class="day-disclosure"><summary>��櫜��� 騘 ��� ��餘 ��૘��㣘���</summary><div class="day-disclosure-content"><label>������� ��餘�<select id="calendar-match">${matches.map(m=>`<option value="${m.id}">${m.md}� � ${tname(m.home===mt.id?m.away:m.home)}</option>`).join('')}</select></label><button class="ghost" data-act="calendarLeague" data-id="${day}">������� 騘�</button></div></details>`:''}</section>`:''}
    <section class="day-section"><div class="day-heading"><div><span class="day-kicker">���� ��������</span><h3>��������櫞���</h3></div>${availabilityHelp}</div><div id="availability-list" aria-live="polite" class="day-availability">�樫ਫ਼?</div>
    ${mt&&future?`<details class="day-disclosure day-own-availability"><summary>��ੜ �櫜 �婘� ����⩠���</summary><div class="day-disclosure-content"><div class="availability-times"><label>���<input type="time" id="available-from" value="20:00"></label><label>��<input type="time" id="available-to" value="22:00"></label></div><button class="ghost" data-act="addAvailability" data-id="${day}">��ਫ਼ ��������櫞���</button></div></details>`:''}</section></div>`);
  const list=$('#availability-list'),start=new Date(day+'T00:00:00'),end=new Date(start);
  end.setDate(end.getDate()+1);
  try{
    const {data,error}=await sb.from('manager_availability').select('id,manager_id,club_id,starts_at,ends_at')
      .lt('starts_at',end.toISOString()).gt('ends_at',start.toISOString()).order('starts_at');
    if(error)throw error;
    if(!list.isConnected)return;
    list.innerHTML=data.map(row=>{
      const club=team(String(row.club_id)),own=row.manager_id===S.me;
      const time=value=>new Date(value).toLocaleTimeString('el-GR',{hour:'2-digit',minute:'2-digit'});
      return `<article class="day-available">${crest(club,34)}<div class="day-available-main"><strong>${tname(String(row.club_id))}${own?' � ���':''}</strong><span>${esc(fmtDT(row.starts_at))} ? ${esc(localDay(row.starts_at)===localDay(row.ends_at)?time(row.ends_at):fmtDT(row.ends_at))}</span></div>
      ${own?`<button class="ghost" data-act="removeAvailability" data-id="${row.id}|${day}">���娜��</button>`:mt&&future?`<button class="ghost" data-act="calendarFriendly" data-id="${day}|${row.club_id}|${esc(row.starts_at)}">��橡����</button>`:''}</article>`;
    }).join('')||'<p class="day-empty">���⤘� ����⩠��� ��棞.</p>';
  }catch(error){list.textContent=error.message||'� �樫ਫ਼ ��⫬��.'}
}
async function inbox(){
  openM('<div class="box planner manager-messages"><div class="bh">���磘�� managers</div><div id="manager-contacts">�樫ਫ਼?</div></div>');
  const target=$('#manager-contacts'),mt=myTeam();
  try{
    const {data,error}=await sb.from('manager_messages').select('sender,recipient,body').order('id',{ascending:false}).limit(100);
    if(error)throw error;
    const contacts=new Map();
    for(const m of data){const other=m.sender===S.me?m.recipient:m.sender;if(!contacts.has(other))contacts.set(other,m.body)}
    if(mt)for(const club of S.all)if(club.manager&&club.manager!==S.me&&!contacts.has(club.manager))contacts.set(club.manager,'');
    target.innerHTML=[...contacts].map(([id,last])=>`<p><button class="ghost" data-act="thread" data-id="${esc(id)}">${esc(S.names[id]||'Manager')}</button> ${esc(last.slice(0,70))}</p>`).join('')||'���� ���㫞�� ���� �� ����.';
  }catch(error){target.textContent=error.message||'� �樫ਫ਼ ��⫬��.'}
}
async function thread(id){
  if(!/^[a-f0-9-]{36}$/i.test(id))return;
  openM(`<div class="box planner manager-messages"><div class="bh">${esc(S.names[id]||'Manager')}<small>���ૠ�� ��������</small></div><div id="conversation" aria-live="polite">�樫ਫ਼?</div>
    <button class="ghost" data-act="refreshThread" data-id="${id}">�����ਫ਼</button>
    ${myTeam()&&S.all.some(t=>t.manager===id)?`<label>�㤬��<textarea id="message-body" maxlength="1000"></textarea></label><button data-act="sendMessage" data-id="${id}">��������</button>`:''}
    <button class="ghost" data-act="inbox">� �� �������圪</button></div>`);
  await refreshThread(id);
}
async function refreshThread(id){
  if(!/^[a-f0-9-]{36}$/i.test(id))return;
  const target=$('#conversation');
  if(!target)return;
  try{
    const {data,error}=await sb.from('manager_messages').select('sender,body,created_at').or(`sender.eq.${id},recipient.eq.${id}`).order('id',{ascending:false}).limit(50);
    if(error)throw error;
    target.innerHTML=data.reverse().map(m=>`<p><small>${m.sender===S.me?'���':esc(S.names[id]||'Manager')} � ${fmtDT(m.created_at)}</small><br>${esc(m.body)}</p>`).join('')||'���墜 �� ��髦 �㤬��.';
    target.scrollTop=target.scrollHeight;
  }catch(error){target.textContent=error.message||'� �樫ਫ਼ ��⫬��.'}
}
Object.assign(A,{
  calendarDay,inbox,thread,refreshThread,
  calendarFriendly(v){const [day,opp,time]=v.split('|');A.frNew(opp,day);const input=$('#fr_t0');if(input&&time&&Date.parse(time)>Date.now()){const d=new Date(time);input.value=new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}},
  calendarLeague(day){leagueTimeForm($('#calendar-match').value,day)},
  friendlyDetail(id){const f=S.friendlies.find(x=>String(x.id)===id);if(f)openM(`<div class="box"><div class="bh">������</div>${friendlyRow(f,myTeam())}</div>`)},
  async addAvailability(day){
    const start=new Date(day+'T'+$('#available-from').value),end=new Date(day+'T'+$('#available-to').value);
    if(!(start>Date.now()&&end>start))return toast('��ᢜ�� ���������� ��ᩫ��� �⩘ ���� ��⨘');
    const panel=$('#availability-list');
    const {error}=await sb.from('manager_availability').insert({club_id:+myTeam().id,starts_at:start.toISOString(),ends_at:end.toISOString()});
    if(error)return toast(error.code==='23505'?'�� ��ᩫ��� ��ᨮ�� 㛞':error.message);
    monthAvailability=null;render(true);
    if(panel.isConnected&&!$('#ov').hidden)await calendarDay(day);
  },
  async removeAvailability(value){
    const [id,day]=value.split('|'),panel=$('#availability-list');
    const {error}=await sb.from('manager_availability').delete().eq('id',+id);
    if(error)return toast(error.message);
    monthAvailability=null;render(true);
    if(panel.isConnected&&!$('#ov').hidden)await calendarDay(day);
  },
  async sendMessage(id){
    const field=$('#message-body'),body=field.value.trim();if(!body)return toast('��ᯜ ⤘ �㤬��');
    const {error}=await sb.from('manager_messages').insert({recipient:id,body});
    if(error)return toast(error.message);
    if(field.isConnected){field.value='';await refreshThread(id)}
  }
});

A.economyLab=function(){
  if(!S.owner)return;
  const matchdays=Math.max(1,...S.allMatches.map(m=>m.md));
  const weeks=Math.min(20,Math.max(1,Math.ceil(matchdays*(cfg().mdEvery||3)/7)));
  openM(`<div class="box planner"><div class="bh">��������ਫ਼ �� ����<small>��晢��� ���� ���� � �� ��������� ��� �嚡�� �夦���� �� ����</small></div>
    <p>������ ����� 28 ����. ?. �� ����⢦ ����᝜� 23 ��填�� �� 500 ���. ? ��� �� ���⨜� 77 MAX �� 6 ����. ?. ��㩠�� ����� 60 ���. ? ��� 450 ���. ? ���婫����.</p>
    <label>������ �⩞ �ៜ ����<select id="model-place">${Array.from({length:8},(_,i)=>`<option value="${i+1}">${i+1}�</option>`).join('')}</select></label>
    <label>�����⤘ ������ ��� �����ᛘ<input type="number" min="0" max="8" value="6" id="model-weekly"></label>
    <label>�����ᛜ� ��� ����<input type="number" min="1" max="20" value="${weeks}" id="model-weeks"></label>
    <label>����� 82 MAX ��� �⢦� ��� ��髞� ����<select id="model-upgrades"><option>0</option><option>1</option><option>2</option></select></label>
    <small>�ៜ ����� 82 MAX ����坜� 35 ����. ? ��� ����������� ������ ��填� �� ��㩠� ����� 2 ����. ? ��� �� �� �ᨫ�. ����⫦��� �������� �壞�� �颞���.</small>
    <button data-act="modelForecast">����������</button><div id="model-output" aria-live="polite"></div></div>`);
  A.modelForecast();
};
A.modelForecast=function(){
  const value=id=>{const el=document.getElementById(id);return el.value===''?NaN:Number(el.value)};
  const number=n=>new Intl.NumberFormat('el-GR',{maximumFractionDigits:2}).format(n/1000000)+' ����. ?';
  const output=$('#model-output');
  try{
    const model=projectClubEconomy({place:value('model-place'),weekly:value('model-weekly'),weeks:value('model-weeks'),upgrades:value('model-upgrades')});
    output.innerHTML=`<p>��㩠� ⩦�� <b>${number(model.income)}</b> ��� ������ਫ਼ ��૘��㣘��� (28 ����. ?), �⩞ ��� ������ (1 ����. ? �� ���⤘).</p>
      ${model.seasons.map(s=>`<p><b>�⢦� ${s.season}�� ����</b> � ����� ${number(s.cash)} � ������暠� ��棜��� ���� ${number(s.payroll)}.
      ${!s.upgradeFunded?'�� ����� ��� ���秫�� ��� �������⤜� ����� ��� ���� ������.':s.affordable?'���秫��� �� ��������� ������妬 ��填� ��� ���� ������.':'����⤦�� '+number(model.target+s.payroll-s.cash)+' ��� ������� ��填� ��� ������.'}</p>`).join('')}
      <small>��殦� 200 ����. ? ��� ����� ��� 6 ����. ? �����. �� ����⢦ ��������餜� �� ����� �⮨� ��� ��������. ��� �����⫝̸� �⨛� ��� ��㩜��.</small>`;
  }catch(error){output.textContent='뢜��� �� 樠� �� �����.'}
};

boot();
}


