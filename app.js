
{
const GROUP={GK:'GK',CB:'DEF',LB:'DEF',RB:'DEF',DMF:'MID',CMF:'MID',AMF:'MID',LMF:'MID',RMF:'MID',LWF:'FWD',RWF:'FWD',SS:'FWD',CF:'FWD'};
const GNAME={GK:'Τερματοφύλακες',DEF:'Αμυντικοί',MID:'Μέσοι',FWD:'Επιθετικοί'};
const QUOTA={GK:4,DEF:10,MID:10,FWD:8},MINP=5000;let MAXR=30;
const CLUBS=[['Real Madrid','RMA','#d6a72a'],['Barcelona','BAR','#a50044'],['Manchester City','MCI','#6cabdd'],['Bayern München','BAY','#0066b2'],['Liverpool','LIV','#c8102e'],['Arsenal','ARS','#ef0107'],['Paris Saint-Germain','PSG','#004170'],['Inter','INT','#111111'],['Juventus','JUV','#333333'],['Chelsea','CHE','#034694']];
const ECON={budget:500000,winBonus:18000,drawBonus:6000,prizes:[120000,90000,70000,55000,45000,35000,30000,25000]};
function priceByRank(r,T){T=T||8;const tiers=[[2*T,130000,90000],[7*T,70000,40000],[17*T,35000,15000],[27*T,12000,6000]];let lo=0;
  for(const [hi,a,b] of tiers){if(r<hi){const f=(r-lo)/Math.max(1,hi-lo-1);return Math.round((a-(a-b)*f)/1000)*1000}lo=hi}return MINP}
const tierOf=p=>p>=90000?['Αστέρας','#c99a12']:p>=40000?['Κορυφαίος','#123c86']:p>=15000?['Βασικός','#1f9d55']:['Ρόστερ','#8a96a8'];
const tierTag=pr=>{const [l,c]=tierOf(pr);return `<span class="tag" style="background:${c};color:#fff">${l}</span>`};
const COLORS=['#e1262d','#2f6fd6','#f2c230','#1d8a4e','#8e44ad','#f07c1e','#17a2b8','#222f3e','#c0392b','#16a085'];
const S={all:[],allMatches:[],leagues:[],lg:null,prices:{},archive:[],fin:null,cfg:null,teams:[],cat:[],cmap:{},matches:[],offers:[],news:[],bids:[],me:null,owner:false,names:{},md:1,mf:{q:'',g:'',av:'free',pos:'',tier:'',pmin:'',pmax:'',omin:'',omax:'',sort:'pdesc',afford:false,view:'list',offset:0},offerFor:null,loaded:false};

let installPrompt=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});
addEventListener('appinstalled',()=>{installPrompt=null});
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Συνομιλία: μήνυμα που είναι ΜΟΝΟ ένα https URL εικόνας από γνωστή υπηρεσία GIF φαίνεται ως εικόνα· όλα τα άλλα ως κείμενο.
const CHAT_IMG_HOSTS=/(^|\.)(klipy\.com|giphy\.com|tenor\.com|imgur\.com)$/i;
const chatImgUrl=s=>{const t=String(s??'').trim();if(!/^https:\/\/[^\s<>"']+$/i.test(t))return null;try{const u=new URL(t);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&CHAT_IMG_HOSTS.test(u.hostname)&&/\.(gif|png|jpe?g|webp)$/i.test(u.pathname)?u.href:null}catch(e){return null}};
const chatBody=s=>{const u=chatImgUrl(s);return u?`<a class="chat-img" href="${esc(u)}" target="_blank" rel="noopener noreferrer"><img src="${esc(u)}" alt="GIF" loading="lazy" decoding="async" referrerpolicy="no-referrer"></a>`:esc(s)};
function httpsURL(value){try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:null}catch{return null}}
const euroNumber=new Intl.NumberFormat('el-GR',{maximumFractionDigits:2});
// Keep historical balances stable when the admin changes the card pricing ratio.
const EUR_PER_UNIT=1000;
const euros=units=>Number(units)*EUR_PER_UNIT;
const exactMoney=units=>euroNumber.format(euros(units))+' €';
const validEuros=value=>Number.isSafeInteger(value)&&value>=0&&value<=2147483647*EUR_PER_UNIT&&value%EUR_PER_UNIT===0;
function euroInput(id,units,minUnits=0){
  return `<input id="${esc(id)}" class="euro-input" type="number" inputmode="numeric" min="${euros(minUnits)}" max="${euros(2147483647)}" step="${EUR_PER_UNIT}" value="${euros(units)}" required aria-label="Ποσό σε ευρώ" title="Ποσό σε ευρώ, ανά 1.000 €">`;
}
function readEuros(id){
  /* efel-prod266: αν είναι ανοιχτό παράθυρο, μετρά το δικό του πεδίο και όχι ομώνυμο πεδίο της σελίδας από πίσω */
  const input=document.querySelector('#ov:not([hidden]) #'+CSS.escape(id))||document.getElementById(id),value=input.valueAsNumber;
  if(!validEuros(value)||value<Number(input.min)){
    input.setCustomValidity(value<Number(input.min)?'Ελάχιστο ποσό '+euroNumber.format(Number(input.min))+' €.':'Πληκτρολόγησε ποσό σε ευρώ, σε βήματα των 1.000 €.');
    input.reportValidity();return null;
  }
  return value;
}
function euroLabel(amount){
  const value=euros(amount), magnitude=Math.abs(value);
  if(!Number.isFinite(value))return '—';
  if(magnitude>=1e9)return euroNumber.format(value/1e9)+' δισ. €';
  if(magnitude>=1e6)return euroNumber.format(value/1e6)+' εκατ. €';
  return euroNumber.format(value)+' €';
}
function leagueMoney(amount){
  return `<span class="league-money" title="${euroNumber.format(euros(amount))} €"><strong>${euroLabel(amount)}</strong></span>`;
}

const grp=p=>GROUP[p]||'MID';
const team=id=>S.all.find(t=>t.id===id);
/* 06/12 (Claude): «Προβολή ως σύλλογος». Ο διαχειριστής διαλέγει σύλλογο (μπάρα στην κορυφή κάθε σελίδας εκτός της Διαχείρισης)
   και η σελίδα στήνεται όπως τη βλέπει ο manager του. Μόνο ανάγνωση: κάθε εγγραφή κόβεται στο sb (βλ. «Προβολή ως σύλλογος: φρουρός»). */
const vaSel=()=>S.owner&&S.viewAs?S.all.find(t=>String(t.id)===String(S.viewAs))||null:null;
const vaClub=()=>route()!=='admin'?vaSel():null;
const myTeam=()=>vaClub()||(S.me?S.all.find(t=>t.manager&&t.manager===S.me):null);
// efel-prod100: ειδική περίοδος αγορών για νέο manager εκτός μεταγραφικής (72 ώρες, ως τους 18 παίκτες)
const lateUntil=()=>{const t=S.fin?.late_until?Date.parse(S.fin.late_until):0;return t>Date.now()?t:0};
const buyOpen=()=>!!cfg().windowOpen||!!lateUntil();
let rosterOwners=new Map();
const ownerOf=pid=>rosterOwners.get(pid)||null;
const releaseRound=()=>S.pace?.stage==='round'&&!!S.pace.last&&!!cfg().biddingOpen;
const searchName=name=>name.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const tname=id=>esc(team(id)?.name||'—');

// Curated media keyed by catalogue and club IDs.
let MEDIA={players:{},clubs:{}};
let EFHUB_IDS=new Set();
const STANDARD_CARD_DISPLAY=Object.freeze({
  "s16881705": {
    "base": 72,
    "cardId": "104489"
  },
  "s16902345": {
    "base": 67,
    "cardId": "125129"
  },
  "s16902369": {
    "base": 66,
    "cardId": "125153"
  },
  "s16902628": {
    "base": 67,
    "cardId": "125412"
  },
  "s16906975": {
    "base": 70,
    "cardId": "129759"
  },
  "s16913000": {
    "base": 69,
    "cardId": "135784"
  },
  "s16914315": {
    "base": 67,
    "cardId": "137099"
  },
  "s16921220": {
    "base": 65,
    "cardId": "144004"
  },
  "s16931967": {
    "base": 63,
    "cardId": "154751"
  },
  "s16933484": {
    "base": 63,
    "cardId": "156268"
  },
  "s16935726": {
    "base": 66,
    "cardId": "158510"
  },
  "s16937510": {
    "base": 71,
    "cardId": "160294"
  },
  "s16951752": {
    "base": 59,
    "cardId": "174536"
  },
  "s16954904": {
    "base": 61,
    "cardId": "177688"
  },
  "s16959042": {
    "base": 59,
    "cardId": "181826"
  },
  "s16959075": {
    "base": 59,
    "cardId": "181859"
  },
  "s16959077": {
    "base": 60,
    "cardId": "181861"
  },
  "s16959079": {
    "base": 60,
    "cardId": "181863"
  },
  "s16959126": {
    "base": 59,
    "cardId": "181910"
  },
  "s16961898": {
    "base": 67,
    "cardId": "184682"
  },
  "s16962377": {
    "base": 63,
    "cardId": "185161"
  },
  "s16963359": {
    "base": 60,
    "cardId": "186143"
  },
  "s50347619": {
    "base": 70,
    "cardId": "15971"
  },
  "s50348145": {
    "base": 69,
    "cardId": "16497"
  },
  "s50374711": {
    "base": 78,
    "cardId": "43063"
  },
  "s50390151": {
    "base": 75,
    "cardId": "58503"
  },
  "s50390157": {
    "base": 69,
    "cardId": "58509"
  },
  "s50391237": {
    "base": 70,
    "cardId": "59589"
  },
  "s50434740": {
    "base": 71,
    "cardId": "103092"
  },
  "s50437598": {
    "base": 76,
    "cardId": "105950"
  },
  "s50437649": {
    "base": 70,
    "cardId": "106001"
  },
  "s50447093": {
    "base": 69,
    "cardId": "115445"
  },
  "s50447307": {
    "base": 75,
    "cardId": "115659"
  },
  "s50447942": {
    "base": 75,
    "cardId": "116294"
  },
  "s50451412": {
    "base": 69,
    "cardId": "119764"
  },
  "s50454102": {
    "base": 69,
    "cardId": "122454"
  },
  "s50454108": {
    "base": 79,
    "cardId": "122460"
  },
  "s50454110": {
    "base": 70,
    "cardId": "122462"
  },
  "s50456530": {
    "base": 70,
    "cardId": "124882"
  },
  "s50458073": {
    "base": 77,
    "cardId": "126425"
  },
  "s50461425": {
    "base": 69,
    "cardId": "129777"
  },
  "s50462896": {
    "base": 68,
    "cardId": "131248"
  },
  "s50468233": {
    "base": 67,
    "cardId": "136585"
  },
  "s50477230": {
    "base": 68,
    "cardId": "145582"
  },
  "s50483438": {
    "base": 68,
    "cardId": "151790"
  },
  "s50490961": {
    "base": 71,
    "cardId": "159313"
  },
  "s50498033": {
    "base": 69,
    "cardId": "166385"
  },
  "s83925017": {
    "base": 71,
    "cardId": "38937"
  },
  "s83928886": {
    "base": 72,
    "cardId": "42806"
  },
  "s83933866": {
    "base": 75,
    "cardId": "47786"
  },
  "s83943203": {
    "base": 80,
    "cardId": "57123"
  },
  "s83943209": {
    "base": 70,
    "cardId": "57129"
  },
  "s83987484": {
    "base": 66,
    "cardId": "101404"
  },
  "s83988419": {
    "base": 71,
    "cardId": "102339"
  },
  "s83988467": {
    "base": 69,
    "cardId": "102387"
  },
  "s83989395": {
    "base": 70,
    "cardId": "103315"
  },
  "s83990391": {
    "base": 72,
    "cardId": "104311"
  },
  "s83990951": {
    "base": 70,
    "cardId": "104871"
  },
  "s83992853": {
    "base": 74,
    "cardId": "106773"
  },
  "s83993307": {
    "base": 72,
    "cardId": "107227"
  },
  "s83993692": {
    "base": 74,
    "cardId": "107612"
  },
  "s83994123": {
    "base": 74,
    "cardId": "108043"
  },
  "s83995431": {
    "base": 74,
    "cardId": "109351"
  },
  "s83996637": {
    "base": 76,
    "cardId": "110557"
  },
  "s83996775": {
    "base": 76,
    "cardId": "110695"
  },
  "s83998298": {
    "base": 76,
    "cardId": "112218"
  },
  "s83998665": {
    "base": 70,
    "cardId": "112585"
  },
  "s84000079": {
    "base": 75,
    "cardId": "113999"
  },
  "s84000936": {
    "base": 72,
    "cardId": "114856"
  },
  "s84000956": {
    "base": 75,
    "cardId": "114876"
  },
  "s84002130": {
    "base": 71,
    "cardId": "116050"
  },
  "s84004189": {
    "base": 69,
    "cardId": "118109"
  },
  "s84004361": {
    "base": 72,
    "cardId": "118281"
  },
  "s84004862": {
    "base": 70,
    "cardId": "118782"
  },
  "s84005631": {
    "base": 70,
    "cardId": "119551"
  },
  "s84005774": {
    "base": 72,
    "cardId": "119694"
  },
  "s84005806": {
    "base": 71,
    "cardId": "119726"
  },
  "s84005969": {
    "base": 75,
    "cardId": "119889"
  },
  "s84007118": {
    "base": 68,
    "cardId": "121038"
  },
  "s84008413": {
    "base": 79,
    "cardId": "122333"
  },
  "s84009345": {
    "base": 73,
    "cardId": "123265"
  },
  "s84013269": {
    "base": 74,
    "cardId": "127189"
  },
  "s84016807": {
    "base": 72,
    "cardId": "130727"
  },
  "s84017176": {
    "base": 69,
    "cardId": "131096"
  },
  "s84017278": {
    "base": 72,
    "cardId": "131198"
  },
  "s84017822": {
    "base": 72,
    "cardId": "131742"
  },
  "s84019657": {
    "base": 71,
    "cardId": "133577"
  },
  "s84021653": {
    "base": 70,
    "cardId": "135573"
  },
  "s84022033": {
    "base": 71,
    "cardId": "135953"
  },
  "s84024757": {
    "base": 73,
    "cardId": "138677"
  },
  "s84026148": {
    "base": 67,
    "cardId": "140068"
  },
  "s84026729": {
    "base": 75,
    "cardId": "140649"
  },
  "s84026922": {
    "base": 75,
    "cardId": "140842"
  },
  "s84026950": {
    "base": 77,
    "cardId": "140870"
  },
  "s84027626": {
    "base": 69,
    "cardId": "141546"
  },
  "s84027649": {
    "base": 75,
    "cardId": "141569"
  },
  "s84029983": {
    "base": 71,
    "cardId": "143903"
  },
  "s84033116": {
    "base": 70,
    "cardId": "147036"
  },
  "s84039547": {
    "base": 77,
    "cardId": "153467"
  },
  "s84043095": {
    "base": 76,
    "cardId": "157015"
  },
  "s84045758": {
    "base": 68,
    "cardId": "159678"
  },
  "s84047281": {
    "base": 67,
    "cardId": "161201"
  },
  "s84059786": {
    "base": 66,
    "cardId": "173706"
  },
  "s84059791": {
    "base": 67,
    "cardId": "173711"
  },
  "s84065517": {
    "base": 63,
    "cardId": "179437"
  },
  "s84065645": {
    "base": 69,
    "cardId": "179565"
  }
});
const CATALOGUE_ALIASES=Object.freeze({
  "s16917842": "s140626",
  "s16922034": "s50476466",
  "s16922309": "s50476741",
  "s16940147": "s50494579",
  "s16940156": "s50494588",
  "s16946582": "s169366",
  "s16961803": "s184587",
  "s50388754": "s16834322",
  "s50437816": "s16883384",
  "s50461414": "s16906982",
  "s50472589": "s16918157",
  "s50477148": "s16922716",
  "s50478014": "s146366",
  "s50499082": "s167434",
  "s50499131": "s16944699",
  "s83926403": "s40323",
  "s83989250": "s103170",
  "s84011914": "s125834",
  "s84019554": "s133474",
  "s84030920": "s144840"
});
function mediaPath(entry){const path=entry?.path;if(typeof path!=='string')return null;
  if(["https://www.ogcnice-assets.com/images/articles/unes/2026/01/Mandza-joie.jpg","https://www.zerozero.pt/img/planteis/new/39/71/11543971_taichi_fukui_20240803102458.png","https://english.ajax.nl/media/5lzlsc01/a-ouazane2526.png"].includes(path))return path;
  if(/^assets\/(players|clubs)\/[a-zA-Z0-9_-]+\.(webp|png|jpg|svg)$/.test(path))return path;
  return /^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/[A-Za-z0-9_.%(),'-]+\?width=[1-9][0-9]{1,3}$/.test(path)?path:null}
function mediaCredits(entry){if(!entry?.author||!entry?.source||!entry?.license)return '';let source,license;try{source=new URL(entry.source);license=new URL(entry.license)}catch{return ''}if(source.protocol!=='https:'||source.hostname!=='commons.wikimedia.org'||license.protocol!=='https:'||license.hostname!=='creativecommons.org')return '';return `<details class="media-credit"><summary>Πηγή φωτογραφίας</summary><small>Φωτογραφία: ${esc(entry.author)} · <a href="${esc(source.href)}" target="_blank" rel="noopener noreferrer">Πηγή</a> · <a href="${esc(license.href)}" target="_blank" rel="noopener noreferrer">Άδεια χρήσης</a> · ${esc(entry.changes||'Εικόνα από τη Wikimedia Commons.')}</small></details>`}
function playerPortrait(p){const discovery=MEDIA.players?.[p.id];if(discovery?.name===p.name&&(discovery.discovery||discovery.author==='Φωτογραφία από τον διοργανωτή')){const photo=mediaPath(discovery);if(photo)return photo}const standard=STANDARD_CARD_DISPLAY[p.id];if(standard)return 'https://efimg.com/efootballhub22/images/player_cards/'+standard.cardId+'_l.png';if(p.img||p.variantFace)return null;const entry=MEDIA.players?.[p.id];/* φωτογραφία τρίτων μόνο όταν η κάρτα του eFootball δείχνει σιλουέτα (silhouette) ή «γενικό» τρισδιάστατο πρόσωπο που σημείωσε ο διοργανωτής (model3d)· αλλιώς το πρόσωπο της κάρτας */if(entry?.name===p.name&&(entry.silhouette||entry.model3d))return mediaPath(entry);return EFHUB_IDS.has(p.id)?'https://efimg.com/efootballhub22/images/player_cards/'+p.id.slice(1)+'_l.png':null}
function clubPortrait(t){const entry=MEDIA.clubs?.[t.id];if(entry?.name!==t.name)return null;const url=entry.crestUrl;if(typeof url==='string'&&/^https:\/\/raw\.githubusercontent\.com\/luukhopman\/football-logos\/(?:master|[0-9a-f]{40})\/logos\/[A-Za-z0-9_%.-]+\/[A-Za-z0-9_%.-]+\.png$/.test(url))return url;return mediaPath(entry)}
/* Εικόνες που έχουν ήδη φορτώσει μία φορά: στο επόμενο σχέδιο της σελίδας μπαίνουν αμέσως, χωρίς την εφεδρική από κάτω (αυτή η εναλλαγή έκανε το τρεμόπαιγμα) */
const IMG_OK=window.__efelImgOk=window.__efelImgOk||new Set();
function mediaImage(path,alt,cls,w,h,fallback,backup=''){const ok=IMG_OK.has(path);return `<span class="media-wrap${path.startsWith('https://efimg.com/efootballhub22/images/player_cards/')?' efhub-crop':''}" style="width:${w}px;height:${h}px"><span class="media-fallback"${ok?' hidden':''}>${ok?'':fallback}</span><img class="${cls}" src="${esc(path)}" alt="${esc(alt)}" width="${w}" height="${h}" referrerpolicy="no-referrer" loading="${ok?'eager':'lazy'}" decoding="${ok?'sync':'async'}" data-ready="${ok}" data-backup="${esc(backup)}" onload="this.previousElementSibling.hidden=true;this.dataset.ready='true';if(this.dataset.backup!==''||!this.parentElement.dataset.swapped)window.__efelImgOk.add(this.getAttribute('src'))" onerror="if(this.dataset.backup){const u=this.dataset.backup;this.dataset.backup='';this.parentElement.dataset.swapped='1';this.parentElement.classList.add('efhub-crop');this.src=u}else{this.remove()}"></span>`}

function crest(t,s=40,skipMedia=false){if(!t)return '';const path=skipMedia?null:(/^assets\/crests\/[a-z0-9-]+\/[a-z0-9-]+\.(png|svg|webp)$/.test(t.crestFile||'')?t.crestFile:clubPortrait(t));if(path)return mediaImage(path,t.name,'club-media'+(path.startsWith('assets/crests/')?' cat-crest':''),s,Math.round(s*1.15),crest(t,s,true));const c=/^#[0-9a-f]{6}$/i.test(t.color||'')?t.color:'#888',k=(t.order||0)%5,id='cp'+esc(t.id);
  const ini=esc(t.abbr||(t.name||'?').split(/\s+/).filter(Boolean).map(w=>w[0]).join('').slice(0,3).toUpperCase());
  const P=['<path d="M8 0h5v46H8zM18 0h5v46h-5zM28 0h5v46h-5z" fill="rgba(255,255,255,.85)"/>','<path d="M-4 30 30-4h12L2 40z" fill="rgba(255,255,255,.85)"/>','<rect x="20" width="20" height="46" fill="rgba(255,255,255,.85)"/>','<path d="M0 14 20 26 40 14v9L20 35 0 23z" fill="rgba(255,255,255,.85)"/>','<circle cx="20" cy="22" r="11" fill="none" stroke="rgba(255,255,255,.85)" stroke-width="3"/>'][k];
  return `<svg class="cr" width="${s}" height="${Math.round(s*1.15)}" viewBox="0 0 40 46" aria-hidden="true"><defs><clipPath id="${id}"><path d="M20 2 37 7v15c0 11-7 18-17 22C10 40 3 33 3 22V7z"/></clipPath></defs><g clip-path="url(#${id})"><rect width="40" height="46" fill="${c}"/>${P}</g><path d="M20 2 37 7v15c0 11-7 18-17 22C10 40 3 33 3 22V7z" fill="none" stroke="#fff" stroke-width="2"/><path d="M20 2 37 7v15c0 11-7 18-17 22C10 40 3 33 3 22V7z" fill="none" stroke="rgba(0,0,0,.35)" stroke-width=".8"/><text x="20" y="26.5" text-anchor="middle" font-family="Fira Sans Condensed,sans-serif" font-weight="800" font-size="${ini.length>2?10:12}" fill="#fff" stroke="rgba(0,0,0,.55)" stroke-width="2.2" paint-order="stroke">${ini}</text></svg>`}
const tdot=id=>crest(team(id),18);
const tlink=id=>team(id)?`<button class="lnk" data-act="tinfo" data-id="${esc(id)}">${tname(id)}</button>`:'—';
const pl=pid=>S.cmap[pid]||{id:pid,name:'Άγνωστος',pos:'CMF',ovr:0,price:MINP};
const ago=ts=>{const d=(Date.now()-ts)/6e4;return d<1?'τώρα':d<60?Math.floor(d)+'′':d<1440?Math.floor(d/60)+' ώρ.':new Date(ts).toLocaleDateString('el-GR',{day:'numeric',month:'short'})};
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),3200)}
const cfg=()=>S.cfg||{};
let DET={},cataloguePromise=null,supportingMediaStarted=false;
/* 05/12 (Claude): «Πρωτότυπη κάρτα eFootball» σε κάθε παίκτη — sprite αν υπάρχει, αλλιώς η κάρτα του efHUB. Αν η εικόνα δεν φορτώσει, η ενότητα κρύβεται. */
function origCardHTML(p){const sprite=p.img&&!STANDARD_CARD_DISPLAY[p.id]?cardImg(p,180,'original-card'):'';
  const st=STANDARD_CARD_DISPLAY[p.id],id=st?st.cardId:(EFHUB_IDS.has(p.id)?String(p.id).slice(1):null);
  if(!id)return sprite?`<details class="original-art"><summary>Πρωτότυπη κάρτα eFootball</summary>${sprite}</details>`:'';
  /* προτεραιότητα στην κάρτα του efHUB· αν δεν φορτώσει, δείχνει τη δική μας (sprite) ή κρύβεται */
  const fail=sprite?"const w=this.parentNode;w.nextElementSibling.hidden=false;w.remove()":"this.closest('details')?.remove()";
  return `<details class="original-art"><summary>Πρωτότυπη κάρτα eFootball</summary><span class="orig-wrap"><img class="original-card" src="https://efimg.com/efootballhub22/images/player_cards/${esc(id)}_l.png" alt="Πρωτότυπη κάρτα eFootball: ${esc(p.name)}" width="180" style="height:auto;max-width:100%" referrerpolicy="no-referrer" loading="lazy" decoding="async" onerror="${fail}"><span class="orig-ovr" aria-label="OVR ${p.efhubBase??p.ovr}, ${esc(p.pos)}"><b>${p.efhubBase??p.ovr}</b><small>${esc(p.pos)}</small></span><span class="orig-name">${esc(p.name)}</span></span>${sprite?`<span class="orig-fallback" hidden>${sprite}</span>`:''}</details>`}
function cardImg(p,w,cls){if(STANDARD_CARD_DISPLAY[p.id]||!p.img)return faceImg(p,w);const k=p.img-1,s=Math.floor(k/100),i=k%100;return `<span class="${cls}" style="display:inline-block;width:${w}px;height:${Math.round(w*170/120)}px;background:url(sp/${s}.webp) ${(i%10)*100/9}% ${Math.floor(i/10)*100/9}%/1000% 1000% no-repeat"></span>`}
const TIERS=[['star','Αστέρας',90000,1e9,'#c99a12'],['top','Κορυφαίος',40000,89999,'#2b6fd6'],['core','Βασικός',15000,39999,'#1f9d55'],['squad','Ρόστερ',5001,14999,'#7d8aa0'],['base','Βασική τιμή',0,5000,'#4b5870']];
const tierKey=pr=>(TIERS.find(t=>pr>=t[2]&&pr<=t[3])||TIERS[4])[0];
function faceImg(p,sz,skipMedia=false){const path=skipMedia?null:playerPortrait(p);if(path){const standard=STANDARD_CARD_DISPLAY[p.id],id=standard?.cardId??(EFHUB_IDS.has(p.id)?p.id.slice(1):null),original=id!=null&&/^\d+$/.test(String(id))?'https://efimg.com/efootballhub22/images/player_cards/'+id+'_l.png':'';return mediaImage(path,p.name,'eface player-media',sz,sz,faceImg(p,sz,true),original!==path?original:'')}const face=p.img||p.variantFace;if(!face){return `<img class="eface" src="assets/players/efel-placeholder.webp" alt="" width="${sz}" height="${sz}" style="width:${sz}px;height:${sz}px;object-fit:cover" loading="lazy" decoding="async">`}const k=face-1,s=Math.floor(k/100),i=k%100,c=i%10,r=Math.floor(i/10),f=sz/64;
  return `<span class="eface" style="width:${sz}px;height:${sz}px;background:url(sp/${s}.webp) ${-(c*120+47)*f}px ${-(r*170+15)*f}px/${1200*f}px ${1700*f}px no-repeat"></span>`}
function efelCard(pid,w){const p=pl(pid),o=ownerOf(pid),tk=tierKey(p.price),T=TIERS.find(t=>t[0]===tk),sc=(w||180)/180;
  const nm=p.name.split(' '),last=nm.length>1?nm.slice(-1)[0]:p.name,first=nm.length>1?nm.slice(0,-1).join(' '):'';
  const lg=o&&isLegend(pid,o.id);
  return `<div class="ecard t-${tk}${lg?' legend':''}" style="--s:${sc}"><div class="ec-in">${lg?'<div class="ec-legend">CLUB LEGEND</div>':''}
   <div class="ec-top"><div class="ec-ovr ec-pos-only"><small>${esc(p.pos)}</small></div><div class="ec-logo">EF<b>E</b>L</div></div>
   <div class="ec-face ${p.img?'original':''}">${p.img?cardImg(p,Math.round(85*sc),'original-card'):faceImg(p,Math.round(104*sc))}</div>
   <div class="ec-name">${first?`<small>${esc(first)}</small>`:''}${esc(last)}</div>
   <div class="ec-tier">${T[1]}</div>
   <div class="ec-foot"><span>${o?crest(o,Math.round(26*sc)):'Ελεύθερος'}</span><b>${euroLabel(p.price)}</b></div>
  </div></div>`}
async function fetchJson(path){
  const response=await fetch(path);
  if(!response.ok)throw new Error('Η λήψη απέτυχε ('+response.status+')');
  return response.json();
}
function loadCatalogue(){
  if(!cataloguePromise){
    cataloguePromise=Promise.all([fetchJson('standard.json'),fetchJson('assets/verified-ratings.json?v=efel-prod30').catch(()=>({})),fetchJson('assets/efhub-base-ovr.json?v=efel-prod370').catch(()=>({}))]).then(([data,ratings,efhub])=>{
      S.cat=data.map(([id,name,pos,ovr,img])=>({id,name,search:searchName(name),pos,ovr,img,price:MINP}));
      // The low 24 bits identify the footballer. Require an exact name match as well.
      const identity=p=>Number(p.id.slice(1))%16777216+'|'+p.name;
      const groups=new Map();
      for(const player of S.cat){
        const correction=efhub[player.id];
        const standard=STANDARD_CARD_DISPLAY[player.id];
        if(standard)player.efhubBase=standard.base;
        else if(correction?.[0]===player.ovr&&Number.isInteger(correction[1]))player.efhubBase=correction[1];
        const ref=ratings[player.id];
        if(!standard&&ref?.base===player.ovr&&Number.isInteger(ref.max)&&ref.max>=player.ovr&&(httpsURL(ref.source)||(player.img>0&&player.img===ref.artworkIndex))){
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
    fetchJson('assets/media.json?v=efel-prod370').then(data=>{MEDIA=data;if(S.loaded)render()}).catch(()=>{});
    fetchJson('assets/efhub-card-ids.json?v=efel-prod370').then(ids=>{EFHUB_IDS=new Set(ids.filter(id=>/^s[0-9]+$/.test(id)));if(S.loaded)render()}).catch(()=>{});
    fetchJson('details.json').then(data=>{DET=data||{}}).catch(()=>{});loadPX();
  }
  return cataloguePromise;
}
let modalTrigger;
// Πίσω στο κινητό: κάθε ανοιχτό παράθυρο έχει δική του εγγραφή στο ιστορικό, ώστε το «πίσω» να το κλείνει
// και να μένεις στην ίδια σελίδα (efel-prod85).
let modalHist=false,popSkip=false,popNav=null,modalDepth=0;const mStack=[];
/* efel-prod319 (Billy 13/12): το παράθυρο που κρατάμε για το «←» αποθηκευόταν με το κουμπί που μόλις πατήθηκε ακόμα απενεργοποιημένο (όσο τρέχει η ενέργεια)· στην επιστροφή έμενε «πατημένο». Το στιγμιότυπο τα επαναφέρει. */
function mbSnapshot(){const c=$('#mb').cloneNode(true);c.querySelectorAll('[data-busy]').forEach(b=>{b.disabled=false;b.removeAttribute('disabled');b.removeAttribute('data-busy')});return c.innerHTML}
function openM(html,opt){
  const overlay=$('#ov');const replace=!overlay.hidden&&(opt?.replace||S.modalReplace||$('#mb').innerHTML===html);S.modalReplace=false;
  if(replace){const m=overlay.querySelector('.mdl'),y=m?.scrollTop||0;$('#mb').innerHTML=html;if(m)m.scrollTop=y;return}
  // Γραμμική λογική (efel-prod88): παράθυρο μέσα από παράθυρο = νέο επίπεδο· το «πίσω» γυρίζει στο προηγούμενο, το × κλείνει όλα.
  if(overlay.hidden){modalTrigger=document.activeElement;mStack.length=0;modalDepth=0}
  else if($('#mb').innerHTML)mStack.push({html:mbSnapshot(),scroll:overlay.querySelector('.mdl')?.scrollTop||0});
  try{history.pushState({efelModal:modalDepth+1},'',location.href);modalDepth++;modalHist=true}catch{}
  $('#mb').innerHTML=html;
  overlay.hidden=false;
  $('#view').inert=true;
  $('.top').inert=true;
  overlay.querySelector('.mx').focus();
}
function closeM(opt){
  const wasOpen=!$('#ov').hidden;
  if(modalHist&&!opt?.fromPop&&!opt?.keepHist&&modalDepth>0){const d=modalDepth;modalHist=false;modalDepth=0;popSkip=true;history.go(-d)}
  else if(opt?.fromPop||opt?.keepHist){modalHist=false;modalDepth=0}
  mStack.length=0;
  if(!wasOpen&&!opt?.fromPop)return;
  $('#ov').hidden=true;
  $('#view').inert=false;
  $('.top').inert=false;
  S.pend=null;
  if(modalTrigger?.isConnected)modalTrigger.focus({preventScroll:true});
  modalTrigger=null;
}
addEventListener('popstate',()=>{
  if(popSkip){popSkip=false;if(popNav){const h=popNav;popNav=null;goHash(h)}return}
  const pop=document.querySelector('[popover]:popover-open');if(pop){popoverHist=false;try{pop.hidePopover()}catch{}}
  if(!$('#ov').hidden){
    if(mStack.length){const prev=mStack.pop();modalDepth=Math.max(0,modalDepth-1);$('#mb').innerHTML=prev.html;$('#mb').querySelectorAll('[data-busy]').forEach(b=>{b.disabled=false;b.removeAttribute('data-busy')});const m=$('#ov .mdl');if(m)m.scrollTop=prev.scroll;$('#ov .mx')?.focus();return}
    closeM({fromPop:true});return}
  if(history.state?.efelRoot==='base'){const now=Date.now();
    if(now-exitTry<2000){exitTry=0;history.back();return}
    exitTry=now;toast('Πάτα ξανά «πίσω» για έξοδο από την εφαρμογή');try{history.pushState({efelRoot:'guard'},'',location.href)}catch{}}
});
// Τα αναδυόμενα βοήθειας (popover) κλείνουν κι αυτά με το «πίσω».
let popoverHist=false;
document.addEventListener('toggle',e=>{const t=e.target;if(!(t instanceof HTMLElement)||!t.hasAttribute('popover'))return;
  if(e.newState==='open'){if(!popoverHist&&!modalHist){try{history.pushState({efelPopover:1},'',location.href);popoverHist=true}catch{}}}
  else if(popoverHist){popoverHist=false;if(history.state?.efelPopover){popSkip=true;history.back()}}},true);
// Σύνδεσμος σελίδας μέσα σε παράθυρο: κλείνει πρώτα το παράθυρο (χωρίς διπλή εγγραφή στο ιστορικό) και μετά μεταβαίνει.
document.addEventListener('click',e=>{const a=e.target.closest?.('#ov a[href^="#"]');if(!a||e.defaultPrevented||e.ctrlKey||e.metaKey)return;
  const h=a.getAttribute('href');if(!h||h==='#')return;e.preventDefault();closeM();goHash(h)},true);
// Μετάβαση σε σελίδα· αν κλείνει ακόμα παράθυρο (history.back σε εξέλιξη), περιμένει να ολοκληρωθεί.
function goHash(h){if(popSkip){popNav=h;return}if(location.hash===h){render(true);runAfterRender();return}appNav(h)}
// Ιστορικό σαν εφαρμογή (efel-prod88): η Αρχική είναι η ρίζα. Αρχική → σελίδα = νέα εγγραφή,
// σελίδα → σελίδα = αντικατάσταση, σελίδα → Αρχική = πίσω. Άρα το «πίσω» από οπουδήποτε φέρνει στην Αρχική,
// και στην Αρχική δύο γρήγορα «πίσω» βγάζουν από την εφαρμογή.
const HOME='#home';let exitTry=0;
function curRoute(){return location.hash||HOME}
function appNav(h){const cur=curRoute();
  if(h===HOME){if(history.state?.efelPage){history.back()}else{location.replace(location.href.split('#')[0]+HOME)}return}
  if(cur===HOME&&history.state?.efelRoot==='guard'){location.hash=h;return}
  location.replace(location.href.split('#')[0]+h)}
function initAppHistory(){try{const base=location.href.split('#')[0];const start=curRoute();
  history.replaceState({efelRoot:'base'},'',base+HOME);history.pushState({efelRoot:'guard'},'',base+HOME);
  if(start!==HOME)history.pushState({efelPage:1},'',base+start)}catch{}}
initAppHistory();
// Κάθε σύνδεσμος σελίδας (#…) περνά από την appNav.
document.addEventListener('click',e=>{const a=e.target.closest?.('a[href^="#"]');if(!a||a.closest('#ov')||e.defaultPrevented||e.button||e.ctrlKey||e.metaKey||e.shiftKey)return;
  const h=a.getAttribute('href');if(!h||h==='#'||h.length<2)return;e.preventDefault();goHash(h)});
function runAfterRender(){const f=S._afterRender;S._afterRender=null;if(f)requestAnimationFrame(()=>requestAnimationFrame(f))}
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
function valuePair(p,pay){const known=Number.isSafeInteger(p.gp)&&p.gp>0;
  return `<div class="vals vals-compact"><div class="v-efel"><span>Στη λίγκα</span><b>${exactMoney(pay)}</b></div><div class="v-efb"><span>Στο παιχνίδι</span><b>${known?p.gp.toLocaleString('el-GR')+' GP':'Μη διαθέσιμη τιμή GP'}</b></div></div>`}
function ask(o){S.pend=o.run;S.askAt=Date.now();const p=pl(o.pid);const amount=n=>n!=null&&Number.isFinite(Number(n))?exactMoney(n):'—';
  openM(`<div class="box transaction-confirm"><div class="bh">${o.title}</div>${pcardHTML(o.pid)}${o.pay!=null&&Number.isFinite(Number(o.pay))?valuePair(p,Number(o.pay)):''}<p style="margin:0">${o.note||''}</p>
  <div class="flow"><div><span>${o.label||'Budget'} τώρα</span><b>${amount(o.before)}</b></div><div class="ar">→</div><div><span>Μετά</span><b class="${o.before!=null&&o.after!=null&&o.after<o.before?'neg':''}">${amount(o.after)}</b></div></div>
  <div class="row" style="justify-content:flex-end"><button class="ghost" data-act="closeM">Άκυρο</button><button class="${o.warn?'warn':''}" data-act="go">${o.ok}</button></div></div>`)}
const SN={speed:'Speed',acceleration:'Acceleration',finishing:'Finishing',lowPass:'Low Pass',dribbling:'Dribbling',physicalContact:'Physical Contact',defensiveAwareness:'Defensive Awareness',stamina:'Stamina',gkAwareness:'GK Awareness',gkCatching:'GK Catching',gkParrying:'GK Parrying',gkReflexes:'GK Reflexes',gkReach:'GK Reach',jump:'Jump'};
const plink=pid=>`<button class="lnk" data-act="pinfo" data-id="${esc(pid)}">${esc(pl(pid).name)}${dupTag(pid)}</button>`;
function pcardHTML(pid){const p=pl(pid),d=DET[p.name+'|'+p.ovr],o=ownerOf(pid);
  return `<div class="pcard">${efelCard(pid,130)}<div class="o"><small>${esc(p.pos)}</small></div><h3>${esc(p.name)}</h3><div class="s">${d?esc(d.ps)+' · ':''}${o?esc(o.name):'Ελεύθερος'}${academyTag(p)}${legendTags(pid)}</div><div class="s">Αξία EFEL ${leagueMoney(p.price)}</div>${formLine(pid)}</div>`}
function playerHTML(pid){const p=pl(pid),d=DET[p.name+'|'+p.ovr],o=ownerOf(pid),mt=myTeam(),r=o&&(o.roster||[]).find(x=>x.pid===pid);
  const season=cfg().phase==='season'&&buyOpen();let act='';
  const sg=sagaOf(pid);
  const clauseBox=(()=>{if(!o||o.is_auto||!o.manager||!r)return '';const c=cfg(),last=r.cu!=null&&r.cu<=(c.seasonNo||1),amt=p.price*(last?c.clauseLast:c.clauseMult),open=(c.seasonNo||1)>=c.clauseFrom,can=open&&mt&&o.id!==mt.id&&['season','offseason'].includes(c.phase)&&!(S.legends||[]).some(l=>spid(l.player_id)===pid&&sid(l.club_id)===o.id);
    return `<div class="clause-box"><span>Ρήτρα αποδέσμευσης <b>${exactMoney(amt)}</b> <small class="muted">(${last?c.clauseLast:c.clauseMult}× αξία${last?' · τελευταίο έτος':''})</small></span>${can?`<button class="ghost sm" data-act="clause" data-id="${esc(pid)}">Πλήρωσε τη ρήτρα</button>`:`<small class="muted">${open?'':'Από τη '+c.clauseFrom+'η σεζόν'}</small>`}</div>`})();
  act=clauseBox;
  if(sg)act+=`<div class="saga-row"><div class="saga-b"><b>🗞️ Συμφωνία σε εξέλιξη</b><small>${sg.status==='deciding'?'Ο πωλητής διαλέγει':sagaWhen(sg)}${sg.leader?' · πρώτη η '+tname(sg.leader):''}</small></div><div class="saga-a">${sagaLine(sg).match(/<div class="saga-a">([\s\S]*)<\/div><\/div>$/)?.[1]||''}</div></div>`;
  else if(mt&&!o&&cfg().biddingOpen)act+=acqBtn(pid);
  else if(mt&&season&&!o)act+=`<button data-act="buy" data-id="${esc(pid)}">Αγορά · ${exactMoney(freePrice(p))}</button>${midPremPct()?helpQ('midprem'):''}`;
  else if(mt&&['season','offseason'].includes(cfg().phase)&&o&&o.id!==mt.id)act+=`<button data-act="offer" data-id="${esc(pid)}">Πρόταση στην ${esc(o.name)}</button>`;

  const mine=!!(mt&&o&&o.id===mt.id&&r);
  const renewalCost=n=>Math.ceil(p.price*(cfg().renewPct||30)/100*n/1000)*1000;
  const contractPanel=mine?`<section class="player-contract" aria-label="Διαχείριση συμβολαίου"><div class="context-heading"><h3>Συμβόλαιο</h3>${helpBubble('Βοήθεια συμβολαίου','<p>Η ανανέωση ανοίγει στην τελευταία σεζόν του συμβολαίου. Διάλεξε διάρκεια και δες το ακριβές κόστος πριν επιβεβαιώσεις.</p><p>Η αποδέσμευση γίνεται όταν είναι ανοιχτή η μεταγραφική και ελέγχεται αν το ρόστερ διατηρεί τις απαιτούμενες θέσεις.</p>',null,true)}</div><p>${r.cu!=null?`Έως το τέλος της σεζόν <b>${esc(r.cu)}</b>${contractEnds(r)?' · λήγει φέτος':''}`:'Η λήξη δεν είναι διαθέσιμη.'}</p>
    ${contractEnds(r)?`<div class="player-contract-actions"><button data-act="renew" data-id="${esc(pid)}|1">Ανανέωση 1 σεζόν · ${exactMoney(renewalCost(1))}</button><button class="ghost" data-act="renew" data-id="${esc(pid)}|2">Ανανέωση 2 σεζόν · ${exactMoney(renewalCost(2))}</button></div>`:'<p class="small muted">Η ανανέωση ανοίγει στην τελευταία σεζόν του συμβολαίου.</p>'}
    ${cfg().windowOpen||releaseRound()?`<button class="ghost" data-act="release" data-id="${esc(pid)}">Αποδέσμευση παίκτη</button>${releaseRound()&&!cfg().windowOpen?'<p class="small muted">Τελευταίος γύρος προσφορών: μπορείς να αποδεσμεύσεις παίκτες και να κάνεις προσφορές για άλλους, μέσα στα ίδια όρια.</p>':''}`:`<p class="small muted">Η αποδέσμευση είναι διαθέσιμη στον τελευταίο γύρο προσφορών και όταν ανοίξει η μεταγραφική (${windowText()}).</p>`}</section>`:'';
  return `<div class="box player-detail"><div class="bh">Στοιχεία παίκτη</div>${pcardHTML(pid)}${origCardHTML(p)}${playerPortrait(p)?mediaCredits(MEDIA.players?.[p.id]):''}${valueBox(p)}${contractPanel}
  <div class="kv"><div>Ομάδα<b>${o?tlink(o.id)+(o.is_auto?' (αυτόματη)':''):'Ελεύθερος'}</b></div>${pxNatRow(pid)}${r&&r.activation!=='active'?`<div>Κατάσταση<b>${actLabel(r)}</b></div>`:''}${r?`<div>Κόστος απόκτησης<b>${exactMoney(r.paid)}</b></div><div>Συμβόλαιο<b>ως σεζόν ${r.cu??'—'}${contractEnds(r)?' · λήγει':''}</b></div>`:''}${d?`<div>Ύψος<b>${esc(d.h)} cm</b></div><div>Πόδι<b>${esc(d.f)}</b></div><div>Ηλικία<b>${d.a}</b></div><div>Weak foot<b>${esc(d.wf)}</b></div><div>Form<b>${esc(d.fm)}</b></div>`:''}</div>
  ${d?'':pxSkillsRow(pid)}
  ${d?d.st.map(([k,v])=>`<div class="sbar"><span>${SN[k]||k}</span><div class="bar"><i style="width:${Math.min(100,v)}%;background:${v>=85?'var(--ok)':v>=75?'var(--sky)':'#9aa7b8'}"></i></div><b>${v}</b></div>`).join('')+`<div class="sks">${d.sk.map(s=>`<span>${esc(s)}</span>`).join('')}</div>`:'<p class="muted small">Δεν υπάρχουν αναλυτικά στοιχεία για αυτόν τον παίκτη.</p>'}
  <div class="row" style="margin-top:12px"><button class="ghost" data-act="pstats" data-id="${esc(pid)}">📊 Στατιστικά</button>${starBtn(pid,true)}<button class="ghost" data-act="cmp" data-id="${esc(pid)}">${S.cmpA===pid?'Ακύρωση σύγκρισης':S.cmpA?'Σύγκριση με '+esc(pl(S.cmpA).name):'⇄ Σύγκριση'}</button>${o?`<button class="ghost" data-act="tinfo" data-id="${esc(o.id)}">${crest(o,18)} ${esc(o.name)}</button>`:''}</div><div class="row" style="margin-top:12px;justify-content:space-between"><a href="https://www.google.com/search?q=${encodeURIComponent('site:efootbase.com '+p.name)}" target="_blank" rel="noopener">Αναζήτηση στο eFootBase μέσω Google ↗</a>${act}</div></div>`}
const FORM={'4-4-2':[['GK',50,90],['LB',16,70],['CB',38,74],['CB',61,74],['RB',83,70],['LMF',16,39],['CMF',38,48],['CMF',61,48],['RMF',83,39],['CF',38,16],['CF',61,16]],
 '4-3-3':[['GK',50,90],['LB',16,70],['CB',38,74],['CB',61,74],['RB',83,70],['CMF',27,50],['DMF',50,56],['CMF',72,50],['LWF',20,20],['CF',50,16],['RWF',80,20]],
 '4-3-2-1':[['GK',50,90],['LB',16,70],['CB',38,74],['CB',61,74],['RB',83,70],['CMF',27,50],['DMF',50,56],['CMF',72,50],['AMF',36,32],['AMF',64,32],['CF',50,16]],
 '4-3-1-2':[['GK',50,90],['LB',16,70],['CB',38,74],['CB',61,74],['RB',83,70],['CMF',27,50],['DMF',50,56],['CMF',72,50],['AMF',50,34],['CF',38,16],['CF',61,16]],
 '4-2-3-1':[['GK',50,90],['LB',16,70],['CB',38,74],['CB',61,74],['RB',83,70],['DMF',38,54],['DMF',61,54],['LMF',16,38],['AMF',50,36],['RMF',83,38],['CF',50,16]],
 '4-2-1-3':[['GK',50,90],['LB',16,70],['CB',38,74],['CB',61,74],['RB',83,70],['DMF',38,54],['DMF',61,54],['AMF',50,36],['LWF',20,20],['CF',50,16],['RWF',80,20]],
 '4-1-4-1':[['GK',50,90],['LB',16,70],['CB',38,74],['CB',61,74],['RB',83,70],['DMF',50,56],['LMF',16,38],['CMF',38,38],['CMF',61,38],['RMF',83,38],['CF',50,16]],
 '4-1-2-3':[['GK',50,90],['LB',16,70],['CB',38,74],['CB',61,74],['RB',83,70],['DMF',50,56],['AMF',35,34],['AMF',65,34],['LWF',20,20],['CF',50,16],['RWF',80,20]],
 '3-4-3':[['GK',50,90],['CB',25,70],['CB',50,70],['CB',74,70],['LMF',16,45],['CMF',38,50],['CMF',61,50],['RMF',83,45],['LWF',20,20],['CF',50,16],['RWF',80,20]],
 '3-2-4-1':[['GK',50,90],['CB',25,70],['CB',50,70],['CB',74,70],['DMF',38,52],['DMF',61,52],['LMF',14,38],['AMF',36,32],['AMF',64,32],['RMF',85,38],['CF',50,16]],
 '3-2-3-2':[['GK',50,90],['CB',25,70],['CB',50,70],['CB',74,70],['DMF',38,52],['DMF',61,52],['LMF',14,38],['AMF',50,32],['RMF',85,38],['CF',38,16],['CF',61,16]],
 '3-1-4-2':[['GK',50,90],['CB',25,70],['CB',50,70],['CB',74,70],['DMF',50,50],['LMF',16,38],['CMF',38,36],['CMF',61,36],['RMF',83,38],['CF',38,16],['CF',61,16]],
 '5-3-2':[['GK',50,90],['LB',12,66],['CB',30,70],['CB',50,70],['CB',69,70],['RB',87,66],['CMF',27,45],['DMF',50,50],['CMF',72,45],['CF',38,16],['CF',61,16]],
 '5-2-2-1':[['GK',50,90],['LB',12,66],['CB',30,70],['CB',50,70],['CB',69,70],['RB',87,66],['DMF',38,50],['DMF',61,50],['LMF',20,34],['RMF',80,34],['CF',50,16]],
 '5-2-1-2':[['GK',50,90],['LB',12,66],['CB',30,70],['CB',50,70],['CB',69,70],['RB',87,66],['DMF',38,50],['DMF',61,50],['AMF',50,34],['CF',38,16],['CF',61,16]],
 '3-5-2':[['GK',50,90],['CB',26,74],['CB',50,77],['CB',74,74],['LMF',10,46],['DMF',34,56],['AMF',50,38],['DMF',66,56],['RMF',90,46],['CF',38,17],['CF',62,17]]};
/* efel-prod257 (Billy 8/12): οι 15 σχηματισμοί του eFootball (θέσεις από τα screenshots του παιχνιδιού)· το 3-5-2 μένει μόνο για παλιές ενδεκάδες.
   Κάθε θέση της ενδεκάδας αλλάζει μέσα στην ίδια γραμμή (π.χ. LB → CB), όπως στο Position Settings του παιχνιδιού· αποθηκεύεται στο lineup.pos. */
const FORM_GAME=['4-4-2','4-3-3','4-3-2-1','4-3-1-2','4-2-3-1','4-2-1-3','4-1-4-1','4-1-2-3','3-4-3','3-2-4-1','3-2-3-2','3-1-4-2','5-3-2','5-2-2-1','5-2-1-2'];
const POS_LINE={GK:['GK'],DEF:['LB','CB','RB'],MID:['LMF','DMF','CMF','AMF','RMF'],FWD:['LWF','SS','CF','RWF']};
const slotPos=(L,i)=>{const b=FORM[L?.f]?.[i]?.[0];const o=L?.pos?.[i];return o&&b&&POS_LINE[grp(b)].includes(o)?o:b};
const cleanPos=(f,pos)=>{if(!Array.isArray(pos)||!FORM[f])return null;const a=FORM[f].map(([b],i)=>{const o=pos[i];return o&&o!==b&&POS_LINE[grp(b)].includes(o)?o:null});return a.some(Boolean)?a:null};
function autoXI(t,f){const ros=(t?.roster||[]).map(r=>pl(r.pid)).sort((a,b)=>b.ovr-a.ovr),used=new Set(),slots=FORM[f]||FORM['4-4-2'],xi=Array(11).fill(null);
  for(const pass of [0,1,2])slots.forEach(([pos],i)=>{if(xi[i])return;const c=ros.find(p=>!used.has(p.id)&&(pass===0?p.pos===pos:pass===1?grp(p.pos)===grp(pos):grp(p.pos)!=='GK'||pos==='GK'));if(c){xi[i]=c.id;used.add(c.id)}});return xi}
function getLU(t){if(!t)return {f:'4-4-2',xi:Array(11).fill(null)};const ids=new Set((t.roster||[]).map(r=>r.pid));
  if(t.lineup&&FORM[t.lineup.f]){const xi=(t.lineup.xi||[]).slice(0,11).map(x=>ids.has(x)?x:null);while(xi.length<11)xi.push(null);return {f:t.lineup.f,xi,pos:cleanPos(t.lineup.f,t.lineup.pos)}}return {f:'4-4-2',xi:autoXI(t,'4-4-2')}}
function xiAvg(t){const x=getLU(t).xi.filter(Boolean).map(id=>pl(id).ovr);return x.length?Math.round(x.reduce((a,b)=>a+b,0)/x.length):0}
function matchHTML(id){const m=S.allMatches.find(x=>x.id===id);if(!m)return '';const st=standings(m.league_id),pos=k=>st.findIndex(s=>s.id===k),H=st[pos(m.home)]||{},A2=st[pos(m.away)]||{};
  const fin=m.status==='final',h2h=S.allMatches.filter(x=>x.id!==m.id&&x.status==='final'&&((x.home===m.home&&x.away===m.away)||(x.home===m.away&&x.away===m.home)));
  const dots=f=>(f||[]).slice(-5).map(r=>`<span class="dot ${r}"></span>`).join('')||'<span class="muted">—</span>';
  const row=(lab,a,b,hiA)=>`<tr><td class="${hiA===1?'hi':''}"><b>${a}</b></td><td>${lab}</td><td class="${hiA===2?'hi':''}"><b>${b}</b></td></tr>`;
  const cmpN=(a,b,low)=>a===b?0:(low?a<b:a>b)?1:2;
  const ha=xiAvg(team(m.home)),aa=xiAvg(team(m.away));
  const mid=fin?`<div class="score" style="font-size:34px">${m.hs} - ${m.as}</div>`:`<div class="x">VS</div>`;
  const mt=myTeam(),mine=mt&&(m.home===mt.id||m.away===mt.id),opM=mine?team(m.home===mt.id?m.away:m.home)?.manager:null,opP=opM?S.prof?.[opM]||{}:null;
  return `<div class="box match-detail"><div class="bh">${esc(leagueName(m.league_id))} · ${m.md}η<small>${fin?(m.sim?'Προσομοίωση':'Τελικό αποτέλεσμα'):m.status==='reported'?'Περιμένει επιβεβαίωση':m.status==='disputed'?'Υπό διαφωνία':m.tagreed?'Ώρα: '+fmtDT(m.tagreed):'Δεν έχει παιχτεί'}</small></div>
  ${derbyTag(m)}${isLive(m)?'<div class="livebadge">🔴 Παίζεται τώρα</div>':''}<div class="vs"><div class="t">${crest(team(m.home),58)}${tlink(m.home)}</div>${mid}<div class="t">${crest(team(m.away),58)}${tlink(m.away)}</div></div>${scorersLine(m)}${liveBox('m',m.id,fin,mine)}${mine&&(m.status==='reported'||fin)&&!m.sim&&((S.scorOK&&!scorersOf(m.id,mt.id).length&&+(m.home===mt.id?m.hs:m.as)>0)||(S.stmtsOK&&!stmtFor(m.id,mt.id)))?`<div class="row" style="justify-content:center"><button class="ghost sm" data-act="postMatch" data-id="${m.id}">Σκόρερ & δηλώσεις</button></div>`:''}
  <div class="match-managers" aria-label="Προπονητές αγώνα">${[m.home,m.away].map((id,i)=>{
    const club=team(id),uid=club?.manager;
    return `<div class="match-manager"><small>${i?'Φιλοξενούμενος':'Γηπεδούχος'}</small>${uid?mgrLine(uid):`<span>${club?.is_auto?'Αυτόματος σύλλογος':'Χωρίς manager'}</span>`}</div>`;
  }).join('')}</div>
  <div class="row tc-row" style="gap:8px;justify-content:center;margin:6px 0 8px">${[m.home,m.away].map(id=>(team(id)?.roster||[]).length?`<button class="ghost sm" data-act="teamCheck" data-id="${esc(id)}">Έλεγχος ομάδας · ${esc(team(id).abbr||tname(id))}</button>`:'').join('')}</div>
  ${fin?`<p style="text-align:center;margin:4px 0 8px;font-weight:700">${m.hs>m.as?tname(m.home)+' νίκησε':m.hs<m.as?tname(m.away)+' νίκησε':'Ισοπαλία'}</p>`:''}
  ${opM?`<div class="note small" style="margin:6px 0">Αντίπαλος: ${mgrLine(opM)}${opP.efootball_name?` · eFootball: <b>${esc(opP.efootball_name)}</b>`:''}${opP.contact?` · ${esc(opP.contact)}`:''}</div>`:''}
  <table class="cmp"><tbody>
  ${row('Θέση',(pos(m.home)+1)+'η',(pos(m.away)+1)+'η',cmpN(pos(m.home),pos(m.away),1))}
  ${row('Βαθμοί',H.pts??0,A2.pts??0,cmpN(H.pts||0,A2.pts||0))}
  <tr><td>${dots(H.form)}</td><td>Φόρμα (5 τελ.)</td><td>${dots(A2.form)}</td></tr>
  ${row('Γκολ υπέρ',H.gf??0,A2.gf??0,cmpN(H.gf||0,A2.gf||0))}
  ${row('Γκολ κατά',H.ga??0,A2.ga??0,cmpN(H.ga||0,A2.ga||0,1))}
  ${row('Μ.Ο. OVR ενδεκάδας',ha||'—',aa||'—',cmpN(ha,aa))}
  ${row('Budget',exactMoney(team(m.home)?.budget),exactMoney(team(m.away)?.budget),0)}
  </tbody></table>
  <p class="small muted" style="margin:10px 0 0">${h2h.length?'Προηγούμενες αναμετρήσεις: '+h2h.map(x=>`<button class="lnk" data-act="mcard" data-id="${x.id}">${tname(x.home)} ${x.hs}-${x.as} ${tname(x.away)} (${x.md}η)</button>`).join(' · '):'Πρώτη αναμέτρηση των δύο ομάδων στη σεζόν.'}</p>
  ${m.proof?`<p class="small" style="margin:8px 0 0">📷 <a href="${esc(m.proof)}" target="_blank" rel="noopener">Screenshot τελικού σκορ</a></p>`:''}${fin?`<div class="row" style="justify-content:center;margin-top:10px"><button class="ghost" data-act="shareRes" data-id="${m.id}">📤 Κοινοποίηση αποτελέσματος</button></div>`:''}
  ${!fin&&(mine||(S.owner&&!team(m.home)?.is_auto))?`<div class="row" style="justify-content:flex-end;margin-top:10px"><button data-act="gomd" data-id="${m.id}">${m.status==='reported'?'Επιβεβαίωση σκορ':'Δήλωση σκορ'}</button></div>`:''}</div>`}
function resultDate(m){
  const final=S.news.find(n=>n.type==='result'&&n.match===m.id&&n.hs===m.hs&&n.as===m.as);
  const candidates=[[m.sim?null:m.tagreed,'Συμφωνημένη έναρξη'],[final?.ts,'Οριστικοποίηση'],[m.up,'Ενημέρωση σκορ']];
  for(const [value,label] of candidates){
    const date=value&&new Date(value);
    if(date&&Number.isFinite(date.getTime()))return {date,label};
  }
  return {date:null,label:'Χωρίς καταγεγραμμένη ημερομηνία'};
}
function resultTime(info){
  if(!info.date)return '<small>Χωρίς ημερομηνία</small>';
  const day=info.date.toLocaleDateString('el-GR',{day:'numeric',month:'short',year:'numeric'});
  const clock=info.label==='Συμφωνημένη έναρξη'?' · '+info.date.toLocaleTimeString('el-GR',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}):'';
  return `<time datetime="${info.date.toISOString()}" title="${info.label}">${day}${clock}<small>${info.label}</small></time>`;
}
function clubResult(m,id,info){
  const diff=(m.hs-m.as)*(m.home===id?1:-1),scoreClass=diff>0?'W':diff<0?'L':'D';
  const side=tid=>`<span class="result-side">${crest(team(tid),26)}<span>${tname(tid)}</span></span>`;
  return `<button type="button" class="club-result" data-act="mcard" data-id="${esc(m.id)}">
    ${resultTime(info)}<span class="result-teams">${side(m.home)}<b class="score-chip ${scoreClass}">${m.hs}–${m.as}</b>${side(m.away)}</span></button>`;
}
/* prod100: αίτημα για σύλλογο (θεατής) */
function reqBlock(t){const mt=myTeam();return !t.is_auto&&!t.manager&&S.me&&!mt?(S.myReq?.status==='pending'?(S.myReq.club===t.id?`<span class="tag n">Το αίτημά σου είναι σε αναμονή</span> <button class="ghost" data-act="reqCancel">Ακύρωση αιτήματος</button>`:'<span class="small muted">Έχεις αίτημα για άλλον σύλλογο.</span>'):S.owner?`<button data-act="claim" data-id="${t.id}">Ανάλαβε αυτή την ομάδα</button>`:`<button data-act="pickTeam">Διάλεξε πρωτάθλημα και ομάδα</button>`):''}
function teamHTML(id){const t=team(id);if(!t)return '';const st=standings(t.league_id),i=st.findIndex(s=>s.id===id),s=st[i]||{};
  const ms=S.allMatches.filter(m=>m.status==='final'&&(m.home===id||m.away===id)).map(m=>({m,info:resultDate(m)})).sort((a,b)=>(b.info.date?.getTime()||0)-(a.info.date?.getTime()||0)||b.m.md-a.m.md);
  const nxt=S.allMatches.filter(m=>m.status!=='final'&&(m.home===id||m.away===id)).sort((a,b)=>a.md-b.md)[0];
  const val=(t.roster||[]).reduce((a,r)=>a+pl(r.pid).price,0);
  const tr=S.news.filter(n=>(n.type==='round'&&n.items.some(x=>x[0]===id))||((n.type==='buy'||n.type==='release')&&n.tid===id)||(n.type==='transfer'&&(n.from===id||n.to===id))).slice(0,8);
  const trl=tr.map(n=>{if(n.type==='round')return n.items.filter(x=>x[0]===id).map(x=>`<div><span>Γύρος ${n.round}: ${plink(x[1])}</span><span class="muted">${exactMoney(x[2])}</span></div>`).join('');
    if(n.type==='buy')return `<div><span>${n.academy?'Ανακάλυψη':'Αγορά'}: ${plink(n.pid)}</span><span class="muted">${exactMoney(n.price)}</span></div>`;if(n.type==='release')return `<div><span>Αποδέσμευση: ${plink(n.pid)}</span><span class="muted">+${exactMoney(n.refund)}</span></div>`;
    return n.to===id?`<div><span>Από ${tname(n.from)}: ${plink(n.pid)}</span><span class="muted">${exactMoney(n.gp)}</span></div>`:`<div><span>Σε ${tname(n.to)}: ${plink(n.pid)}</span><span class="muted">+${exactMoney(n.gp)}</span></div>`}).join('');
  const top=(t.roster||[]).map(r=>pl(r.pid)).sort((a,b)=>b.price-a.price||(b.efhubBase??b.ovr)-(a.efhubBase??a.ovr)||a.name.localeCompare(b.name)).slice(0,5);
  return `<div class="box tbox" style="--tc:${esc(t.color||'#456')}"><div class="bh">Καρτέλα ομάδας<small>${t.is_auto?'Αυτόματος σύλλογος':t.manager?'Manager: '+esc(S.names[t.manager]||'—'):'Ψάχνει manager'}</small></div>
  <div class="row" style="gap:14px;margin-bottom:10px">${crest(t,64)}<div><h3 style="font-size:26px">${esc(t.name)}</h3>${t.manager?`<div class="small" style="margin:2px 0">${mgrLine(t.manager)}${S.prof?.[t.manager]?.contact?` · ${esc(S.prof[t.manager].contact)}`:''}</div>`:''}<div class="muted small">${esc(leagueName(t.league_id))}${i>=0?' · '+(i+1)+'η θέση · '+(s.pts||0)+' βαθμοί':''}</div><div style="margin-top:4px">${(s.form||[]).slice(-5).map(f=>`<span class="dot ${f}"></span>`).join('')}</div></div></div>
  <div class="kv"><div>Ρεκόρ<b>${s.w||0}Ν ${s.d||0}Ι ${s.l||0}Η</b></div><div>Γκολ<b>${s.gf||0} - ${s.ga||0}</b></div><div>Budget<b>${exactMoney(t.budget)}</b></div><div>Αξία ρόστερ<b>${exactMoney(val)}</b></div><div>Έπαθλα σεζόν<b>${exactMoney(t.earned||0)}</b></div><div>Μ.Ο. OVR ενδεκάδας<b>${xiAvg(t)||'—'}</b></div></div>
  ${!t.is_auto?friendlyProgress(t):''}
  <div class="req-in-card">${reqBlock(t)}</div>
  ${myTeam()&&t.manager&&t.manager!==S.me?`<button class="ghost" data-act="thread" data-id="${esc(t.manager)}">Μήνυμα στον manager</button>`:''}
  ${(t.roster||[]).length?`<button class="ghost" data-act="teamCheck" data-id="${esc(t.id)}">Έλεγχος ομάδας</button>`:''}
  ${top.length?`<h4 class="club-heading">Πιο ακριβοί παίκτες</h4><div class="top-values">${top.map(p=>`<button class="value-player" data-act="pinfo" data-id="${esc(p.id)}"><span class="pos ${grp(p.pos)}">${esc(p.pos)}</span><strong>${esc(p.name)}</strong><span title="${exactMoney(p.price)}">${euroLabel(p.price)}</span></button>`).join('')}</div>`:''}
  <h4 class="club-heading">Αποτελέσματα</h4>${ms.length?`<div class="club-results">${ms.map(({m,info})=>clubResult(m,id,info)).join('')}</div>`:'<p class="small muted">Κανένας αγώνας ακόμα.</p>'}
  ${nxt?`<p class="small muted">Επόμενος αγώνας · ${nxt.tagreed?fmtDT(nxt.tagreed):'Αναμονή ώρας'} · ${tlink(nxt.home===id?nxt.away:nxt.home)} <button class="ghost" data-act="mcard" data-id="${nxt.id}">Καρτέλα αγώνα</button></p>`:''}
  ${trl?`<div class="small muted" style="margin:12px 0 4px">Μεταγραφές</div><div class="ros">${trl}</div>`:''}${clubHistory(id)}${t.manager?careerHTML(t.manager):''}</div>`}
const DAYMS=864e5;
const isoD=d=>d.toISOString().slice(0,10);
const seasonStart=()=>new Date((cfg().seasonStart||'2026-12-01')+'T12:00:00Z');
const mdDate=md=>{const d=S.sched?.md_dates?.[md];if(d)return new Date(d+'T12:00:00Z');return new Date(seasonStart().getTime()+(md-1)*(cfg().mdEvery||3)*DAYMS)};
const simToday=()=>new Date();
const fmtD=d=>d.toLocaleDateString('el-GR',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
function vCalendar(){const mt=myTeam(),mds=[...new Set(S.matches.map(m=>m.md))].sort((a,b)=>a-b),byDate={};
  for(const md of mds)byDate[isoD(mdDate(md))]=md;
  const today=localDay(simToday());
  if(!S.calM){const d=simToday();S.calM=new Date(Date.UTC(d.getFullYear(),d.getMonth(),1,12))}
  const m0=S.calM,first=new Date(m0),lead=(first.getUTCDay()+6)%7,start=new Date(first.getTime()-lead*DAYMS);
  let cells='';for(let i=0;i<42;i++){const d=new Date(start.getTime()+i*DAYMS),k=isoD(d),md=byDate[k],out=d.getUTCMonth()!==m0.getUTCMonth();
    if(i>=35&&out&&i%7===0)break;
    const wn=inWindow(k);let inner=`<b class="d">${d.getUTCDate()}</b>${wn?'<span class="wtag" aria-hidden="true">⇄</span>':''}`;
    if(md){const ms=S.matches.filter(m=>m.md===md),done=ms.filter(m=>m.status==='final').length,my=mt&&ms.find(m=>m.home===mt.id||m.away===mt.id);
      inner+=`<span class="mdl2">${md}η<span class="lw"> αγωνιστική</span></span>`;
      if(my){const hm=my.home===mt.id,op=hm?my.away:my.home;let r='';if(my.status==='final'){const f=hm?my.hs:my.as,a=hm?my.as:my.hs;r=`<span class="res ${f>a?'W':f<a?'L':'D'}">${f}-${a}</span>`}
        inner+=`<span class="op">${crest(team(op),18)}<span>${hm?'vs':'@'} ${esc(team(op)?.abbr||'')}</span>${r}</span>`}
      inner+=`<span class="pl">${done}/${ms.length} αγώνες</span>`}
    const booked=calendarBookings(k,mt);
    if(booked.length)inner+=`<small class="cal-booked">● ${booked.length}</small>`;
    cells+=`<button class="cday ${md?'md':''} ${wn?'win':''} ${out?'out':''} ${k===today?'today':''}" aria-label="${fmtD(d)}${wn?', μεταγραφική περίοδος':''}" data-act="calendarDay" data-id="${k}">${inner}</button>`}
  queueMicrotask(markCalendarAvailability);
  const mn=m0.toLocaleDateString('el-GR',{month:'long',year:'numeric',timeZone:'UTC'});
  const nextMd=mds.filter(md=>S.matches.some(m=>m.md===md&&m.status!=='final')).slice(0,5);
  const wl=(S.windows||[]).filter(x=>x.to>=today).map(x=>`<div class="wrow"><span><b>Μεταγραφική · ${esc(x.label)}</b>${x.state==='planned'&&!S.sched?.mid?.half1_done?'<br><small class="muted">ή νωρίτερα, αν παιχτούν όλοι οι αγώνες του 1ου μισού</small>':''}</span><span>${winRange(x)}</span></div>`).join('');
  const ev=wl+nextMd.map(md=>{const my=mt&&S.matches.find(m=>m.md===md&&(m.home===mt.id||m.away===mt.id));return `<div><span><b>${md}η</b> · ${fmtD(mdDate(md))}</span><span>${my?`${my.home===mt.id?'vs':'@'} ${tname(my.home===mt.id?my.away:my.home)}`:'<span class="muted">—</span>'}</span></div>`}).join('');
  const sim=leagueBar()+(S.owner?`<details class="home-fold calendar-tools" data-panel-key="calendar-tools"><summary><b>Εργαλεία διοργάνωσης</b></summary><div class="calendar-tools-content"><section class="card"><h2>Χρόνος της λίγκας</h2><div class="simbar"><span class="day">${fmtD(new Date())}</span><button class="ghost" data-act="tick">Έλεγχος τώρα</button></div><p class="small muted" style="margin:8px 0 0">Ο server τρέχει μόνος του κάθε 15 λεπτά με την πραγματική ημερομηνία: παίζει τους αγώνες των αυτόματων λιγκών όταν φτάσει η μέρα τους, κάνει κινήσεις αγοράς, λήγει προτάσεις και προθεσμίες.</p></section>
  <section class="card"><h2>Προσομοίωση (δοκιμές)</h2><div class="simbar"><label class="small"><input type="checkbox" id="simHuman" ${S.simHuman!==false?'checked':''}> Και η ανθρώπινη λίγκα</label>
   <button data-act="sim" data-id="1">Επόμενη αγωνιστική ▶</button><button class="ghost" data-act="sim" data-id="3">+3</button><button class="ghost" data-act="sim" data-id="half" data-confirm="1">Ως τη μέση</button><button class="ghost" data-act="sim" data-id="30" data-confirm="1">Ως το τέλος</button></div>
   <p class="small muted" style="margin:8px 0 0">Παίζει αμέσως τις επόμενες αγωνιστικές, χωρίς να περιμένει ημερομηνίες, και οι αυτόματοι σύλλογοι κάνουν κινήσεις αγοράς σε κάθε βήμα. Τα αποτελέσματα σημειώνονται «Προσομοίωση». Πριν την κανονική έναρξη, τα σβήνεις όλα από τη Διαχείριση με «Μηδενισμός αποτελεσμάτων».</p></section></div></details>`:'');
  return `${sim}<div class="calwrap">
  <section class="card"><h2><span>Ημερολόγιο σεζόν</span><span class="row" style="gap:6px"><button class="ghost" style="min-height:34px;padding:0 10px" aria-label="Προηγούμενος μήνας" data-act="calNav" data-id="-1">‹</button><span style="font:700 15px Fira Sans;color:#cfe3ff;text-transform:capitalize;min-width:130px;text-align:center">${mn}</span><button class="ghost" style="min-height:34px;padding:0 10px" aria-label="Επόμενος μήνας" data-act="calNav" data-id="1">›</button></span></h2>
   <div class="calg">${['Δε','Τρ','Τε','Πε','Πα','Σα','Κυ'].map(x=>`<div class="wd">${x}</div>`).join('')}${cells}</div><p class="small muted" style="margin:10px 0 0"><span aria-hidden="true" style="color:#f5c542;font-size:1.15em">⇄</span> Μεταγραφική περίοδος</p></section>
  <div class="cal-side">${whoPlaysShell()}<section class="card"><h2>Επόμενα</h2><button class="ghost" data-act="inbox">Μηνύματα managers</button>${ev?`<p class="small muted">Οι ημερομηνίες των αγωνιστικών είναι προτεινόμενες: παίζετε όποτε συμφωνήσετε μέσα στο μισό της σεζόν.</p><div class="evl">${ev}</div>`:'<p class="muted">Η σεζόν ολοκληρώθηκε.</p>'}
   <p class="small muted" style="margin-top:10px">Αγωνιστική κάθε ${cfg().mdEvery||3} μέρες από ${fmtD(seasonStart())}. Οι αγώνες της ανθρώπινης λίγκας παίζονται σε όποια σειρά θέλετε.</p></section></div></div>`}
/* ---------- Supabase ---------- */
const SBC=window.EFEL_CONFIG||{};
const sb=(window.supabase&&SBC.url)?window.supabase.createClient(SBC.url,SBC.key):null;
const sid=n=>n==null?null:String(n);
const spid=n=>n==null?null:'s'+n;
const npid=p=>p==null?null:+String(p).slice(1);
async function rpc(fn,args){const {data,error}=await sb.rpc(fn,args||{});
  /* efel-prod260 (Billy 9/12): κάθε ενέργεια που αποτυγχάνει καταγράφεται (efel_client_error) για τον καθημερινό έλεγχο υγείας */
  if(error){if(fn!=='efel_client_error'&&S.me)try{Promise.resolve(sb.rpc('efel_client_error',{p_fn:fn,p_msg:String(error.message||error.code||'').slice(0,400),p_page:String(location.hash||'').slice(0,60)})).catch(()=>{})}catch(e){}throw error}return data}
async function uploadProof(file,tag){if(!file)return null;if(!/^image\/(png|jpeg|webp)$/.test(file.type))throw Error('Το screenshot πρέπει να είναι εικόνα PNG, JPG ή WEBP.');if(file.size>4e6)throw Error('Η εικόνα ξεπερνά τα 4MB: κάνε crop ή στείλε μικρότερη.');
  const path=`${S.me}/${tag}-${Date.now()}.${file.type.split('/')[1]||'jpg'}`;const {error}=await sb.storage.from('proofs').upload(path,file,{contentType:file.type});if(error)throw Error('Το ανέβασμα της εικόνας απέτυχε: '+error.message);
  return sb.storage.from('proofs').getPublicUrl(path).data.publicUrl}
async function w(fn,ok){try{await fn();if(ok)toast(ok);await loadAll();return true}catch(e){toast((e?.message||'Κάτι πήγε στραβά, δοκίμασε ξανά.').replace(/([\d.]+) GP\b/g,(_,n)=>exactMoney(Number(n.replaceAll('.','')))).replaceAll('τα GP','τα διαθέσιμα χρήματα').replaceAll('Βάλε GP','Βάλε ποσό'))}}
function mapNews(n){const p=n.payload||{},ts=Date.parse(n.ts),b={type:n.type,ts,league:sid(n.league_id),scope:n.scope||'league'};
  if(n.type==='relegation')return {...b,down:sid(p.down),up:sid(p.up),manager:p.manager,season:p.season};
  if(n.type==='clause')return {...b,pid:spid(p.player),from:sid(p.from),to:sid(p.to),gp:p.gp,now:p.now};
  if(n.type==='front')return {...b,tid:sid(p.club),text:p.text,user:p.user};
  if(n.type==='rumor')return {...b,pid:spid(p.player),to:sid(p.club),rival:sid(p.rival),from:sid(p.from),stage:p.stage||'approach'};
  if(n.type==='round')return {...b,round:p.round,items:(p.items||[]).map(i=>[sid(i[0]),spid(i[1]),i[2],i[3]]),rej:(p.rejected||[]).map(i=>[spid(i[0]),i[1],i[2]])};
  if(n.type==='result')return {...b,match:sid(p.match),home:sid(p.home),away:sid(p.away),hs:p.hg,as:p.ag,md:p.md,pay:p.pay};
  if(n.type==='transfer')return {...b,pid:spid(p.player),from:sid(p.from),to:sid(p.to),gp:p.gp,swap:spid(p.swap)};
  if(n.type==='agreed')return {...b,pid:spid(p.player),from:sid(p.from),to:sid(p.to),gp:p.gp,swap:spid(p.swap)};
  if(n.type==='buy')return {...b,tid:sid(p.club),pid:spid(p.player),price:p.price,academy:!!p.academy};
  if(n.type==='release')return {...b,tid:sid(p.club),pid:spid(p.player),refund:p.refund};
  if(n.type==='manager')return {...b,type:'note',text:p.event==='joined'?`Η ${team(sid(p.club))?.name||'ομάδα'} απέκτησε νέο manager.`:`Η ${team(sid(p.club))?.name||'ομάδα'} ψάχνει manager.`};
  if(n.type==='window')return {...b,type:'note',text:p.open===false?'Έκλεισε η μεταγραφική περίοδος.':'Άνοιξε η μεταγραφική περίοδος!'};
  if(n.type==='renew')return {...b,type:'renew',tid:sid(p.club),pid:spid(p.player),cost:p.cost,until:p.until};
  if(n.type==='contract_end')return {...b,type:'contract_end',tid:sid(p.club),pid:spid(p.player)};
  if(n.type==='round_open')return {...b,type:'note',text:`Άνοιξε ο ${p.round}ος γύρος κρυφών προσφορών${p.closes_at?' · κλείνει '+fmtDT(p.closes_at):''}.`};
  if(n.type==='best_xi')return {...b,type:'note',text:`⭐ Βγήκε η ${p.kind==='half'?'Ομάδα του Α΄ γύρου':'Ομάδα της Σεζόν'} (σεζόν ${p.season}). Δες την ενδεκάδα από την Αρχική ή το Hall of Fame.`};
  if(n.type==='kickoff')return {...b,type:'note',text:`Η σεζόν ${p.season} ξεκίνησε με ${p.transfers} μεταγραφές στο χτίσιμο. Η μεταγραφική μένει ανοιχτή ως ${fmtDT(p.window_until)} και η 1η αγωνιστική παίζεται από σήμερα.`};
  if(n.type==='season_end')return {...b,type:'note',text:`Τέλος σεζόν ${p.season}: πρωταθλήτρια η ${team(sid(p.champion))?.name||'—'} (${leagueName(sid(p.league))}).`};
  return {...b,type:'note',text:p.text||'',by:p.by||null,user:p.user||null}}
const fmtDT=t=>new Date(t).toLocaleString('el-GR',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const leagueName=id=>S.leagues.find(l=>l.id===id)?.name||(S.guestLg?.has(id)?'Φιλικά διοργάνωσης':'');
function applyLeague(){const lg=S.lg||S.leagues.find(l=>l.kind==='human')?.id;S.lg=lg;
  S.teams=S.all.filter(t=>t.league_id===lg);S.matches=S.allMatches.filter(m=>m.league_id===lg)}
let loading=null, priceCache=null;
async function loadPrices(user,configRows){
  const pricingConfig=configRows.filter(row=>['efel_ratio','efb_gp','min_price'].includes(row.key));
  const key=JSON.stringify(pricingConfig);
  if(priceCache?.user===user&&priceCache.key===key&&Date.now()-priceCache.time<120000)
    return {data:priceCache.data,error:null};
  const batch=1000;
  const query=(start,count)=>sb.from('players').select('id,price,gp,discovered_by',count?{count:'exact'}:undefined)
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
  const [cf,lg,cl,cm,pf,ro,ma,of,ne,br,bi,pr,ar,,sr]=await Promise.all([configReady,q('leagues').order('sort'),q('clubs').order('id'),
    sb.from('club_managers').select('*'),sb.from('profiles').select('id,display_name,is_admin,avatar_url,efootball_name,platform,contact,last_seen,stream_url,stream_url2'),q('roster'),
    configReady.then(({data,error})=>error?{error}:q('matches').eq('season_no',Number(data.find(r=>r.key==='season_no')?.value)||1).order('md')),sb.from('offers').select('*').order('created_at',{ascending:false}).limit(300),
    Promise.all([sb.from('news').select('*').neq('scope','world').order('ts',{ascending:false}).limit(80),sb.from('news').select('*').eq('scope','world').order('ts',{ascending:false}).limit(60)]).then(([a,b])=>a.error?a:{data:[...(a.data||[]),...(b.data||[])].sort((x,y)=>Date.parse(y.ts)-Date.parse(x.ts))}),sb.from('bid_rounds').select('*').order('id',{ascending:false}).limit(5),
    q('bids'),configReady.then(({data,error})=>error?{error}:loadPrices(user,data)),sb.from('season_archive').select('*'),catalogue,sb.from('scout_requests').select('*').order('id',{ascending:false}).limit(100)]);
  if(S.me!==user)return;
  const err=[cf,lg,cl,ma,ro,pr].find(x=>x.error);if(err){S.loadFailed=true;render();toast('Σφάλμα φόρτωσης: '+err.error.message);return}
  S.loadFailed=false;S.scoutReq=sr&&!sr.error?sr.data||[]:[];
  const C={};for(const r of cf.data)C[r.key]=r.value;S.C=C;
  S.ytch=C.yt_channels&&typeof C.yt_channels==='object'?C.yt_channels:{};S.paperFront=C.paper_front&&typeof C.paper_front==='object'?C.paper_front:null;S.paperBriefs=C.paper_briefs&&typeof C.paper_briefs==='object'?C.paper_briefs:null;S.paperArchive=Array.isArray(C.paper_archive)?C.paper_archive.filter(e=>e&&e.front&&e.front.head):[];
  const seasonNo=+C.season_no||1;
  const rd=(br.data||[])[0];const openR=rd&&rd.status==='open'?rd:null;
  S.cfg={name:'eFootball Evolution League',budget:+C.budget,winBonus:+C.win_bonus,drawBonus:+C.draw_bonus,prizes:C.prizes,
    bidsPerRound:+C.bids_per_round,sagaOn:C.saga_enabled!==false&&C.saga_enabled!=null,formMax:+C.form_max_pct||25,badgeFormPct:+C.badge_form_pct||15,sagaClaim:+C.saga_step_claim||35,sagaDefend:+C.saga_step_defend||15,preLead:+C.pre_close_lead_min||30,promotedBudget:+C.promoted_budget||200000,clauseMult:+C.clause_mult||3,clauseLast:+C.clause_mult_last||2,clauseFrom:+C.clause_from_season||2,phase:C.phase,kickoff:C.kickoff||null,windowOpen:!!C.window_open,biddingOpen:!!openR,round:openR?openR.no:(rd?rd.no+1:1),
    roundClosesAt:openR?.closes_at,deadline:openR?.closes_at?fmtDT(openR.closes_at):'',seasonStart:C.season_start,mdEvery:+C.md_every_days,
    seasonNo,transferMin:+C.transfer_min_pct||0,transferMax:+C.transfer_max_pct||0,swapPct:+C.swap_value_pct||100,activationHours:+C.activation_hours,coverMax:+C.cover_max_ovr,minOvr:Number(C.catalog_min_ovr??70),academyMax:Number(C.academy_season_max??5),academyPct:Number(C.academy_price_pct??70),scoutAutoHours:Number(C.scout_auto_hours??0)||0,catalog:'standard',windowAuto:!!C.window_auto,contractSeasons:+C.contract_seasons||2,renewPct:+C.renew_pct||30,counterRounds:+C.counter_rounds||4,windowMid:+C.window_mid_after_md||9,pace:C.pace||{},paceOn:C.pace_enabled!==false,windowDays:+C.window_days||7,efb:C.efb_gp||{},ratio:+C.efel_ratio||3,homeGate:+C.home_gate||0,frFee:Number(C.friendly_fee??1500),frWin:Number(C.friendly_win??500),frWeek:Number(C.friendly_half_max??7),frPair:Number(C.friendly_pair_half_max??1),squadMin:Number(C.match_squad_min??0),buildMax:Number(C.build_max_roster??0),midWin:C.mid_window||null,emList:C.emergency_list||null,emAutoHours:Number(C.emergency_auto_hours??0),reserveTo:+C.reserve_to||+C.squad_target||25,minZone:C.min_zone||null,reportDays:Number(C.report_days??0),forfeitDays:+C.forfeit_days||3,npcPay:+C.npc_pay_pct||120,npcCool:+C.npc_cooldown_days||21,npcWeek:+C.npc_offers_week||2,forfeitMode:C.forfeit_mode||'sim',fanBase:Number(C.fan_gate_base??0),fanPer10:Number(C.fan_gate_per10??0),fanMax:Number(C.fan_gate_max??0),boardBonus:Number(C.board_bonus??0),goldenBall:Number(C.golden_ball_bonus??25000),mostPlayed:Number(C.most_played_bonus??15000),liveMatch:Number(C.live_match_bonus??2000),liveFriendly:Number(C.live_friendly_bonus??1000)};
  MAXR=+C.max_roster||30;SQT=+C.squad_target||25;if(C.quota)Object.assign(QUOTA,C.quota);
  try{S.windows=await rpc('efel_window_dates')}catch(e){S.windows=[]}
  try{S.sched=await rpc('efel_schedule')}catch(e){S.sched=null}
  if(S.me!==user)return;
  S.prof={};for(const p of pf.data||[]){S.names[p.id]=p.display_name;S.prof[p.id]=p}
  S.owner=!!(pf.data||[]).find(p=>p.id===S.me)?.is_admin;
  if(S.owner)Promise.resolve(sb.from('paper_editions').select('*').in('status',['draft','writing','failed']).order('id',{ascending:false}).limit(5)).then(r=>{const d=r&&!r.error?r.data||[]:[];if(JSON.stringify(d)!==JSON.stringify(S.paperDrafts||[])){S.paperDrafts=d;if(/^#(paper|admin)/.test(location.hash))render()}}).catch(()=>{});else S.paperDrafts=[];
  /* efel-prod349 (Billy 18/12, βάση 117): η λίγκα «guest» κρατάει μόνο τον σύλλογο της διοργάνωσης για φιλικά· δεν φαίνεται ως λίγκα */
  S.guestLg=new Set((lg.data||[]).filter(l=>l.kind==='guest').map(l=>sid(l.id)));
  S.leagues=(lg.data||[]).filter(l=>l.kind!=='guest').map(l=>({id:sid(l.id),name:l.name,kind:l.kind}));
  const mg={};S.mgrHist=cm.data||[];for(const m of S.mgrHist)if(!m.ended_at)mg[m.club_id]=m.user_id;
  S.audit=[];if(S.owner){try{S.audit=(await sb.from('audit').select('*').order('ts',{ascending:false}).limit(40)).data||[]}catch(e){}}
  if(S.me!==user)return;
  const ros={};for(const r of ro.data||[])(ros[r.club_id]=ros[r.club_id]||[]).push({pid:spid(r.player_id),paid:r.paid,activation:r.activation,deadline:r.activation_deadline,via:r.via,at:Date.parse(r.acquired_at),cu:r.contract_until});
  S.all=(cl.data||[]).map(c=>({id:sid(c.id),name:c.name,abbr:c.abbr,color:c.color,crestFile:c.crest||null,slug:c.catalogue_slug||null,budget:+c.budget,earned:+c.earned,is_auto:c.is_auto,status:c.status,
    league_id:sid(c.league_id),guest:S.guestLg.has(sid(c.league_id)),order:c.id,manager:mg[c.id]||null,roster:ros[c.id]||[],shortSince:c.squad_short_since||null,
    lineup:c.lineup?{f:c.lineup.f,xi:(c.lineup.xi||[]).map(x=>x?spid(x):null),bench:(c.lineup.bench||[]).map(x=>spid(x)),pos:Array.isArray(c.lineup.pos)?c.lineup.pos:null}:null}));/* efel-prod363: κρατάμε και τις θέσεις (pos), αλλιώς χάνονταν μετά από κάθε φόρτωση */
  rosterOwners=new Map(S.all.flatMap(t=>t.roster.map(r=>[r.pid,t])));
  S.allMatches=(ma.data||[]).filter(m=>m.season_no===seasonNo).map(m=>({id:sid(m.id),league_id:sid(m.league_id),md:m.md,home:sid(m.home),away:sid(m.away),
    hs:m.hg,as:m.ag,status:m.status,by:sid(m.reported_by),tprop:m.time_proposed,tpropBy:sid(m.time_proposed_by),tagreed:m.time_agreed,sim:m.simulated,up:m.updated_at,proof:httpsURL(m.proof_url),slots:m.time_slots||(m.time_proposed?[m.time_proposed]:[]),decided:m.decided}));
  S.offers=(of.data||[]).map(o=>({id:sid(o.id),from:sid(o.from_club),to:sid(o.to_club),pid:spid(o.player_id),gp:o.gp,swap:spid(o.swap_player),
    status:o.status==='accepted'?'done':o.status,note:o.note,expires:o.expires_at,ts:Date.parse(o.decided_at||o.created_at),turn:sid(o.turn??o.to_club),round:o.round||1,hist:o.history||[]}));
  {const lc=(br.data||[]).find(r=>r.status==='closed');S.lastRes=lc?(bi.data||[]).filter(b=>b.round_id===lc.id&&b.result&&sid(b.club_id)===S.all.find(t=>t.manager===S.me)?.id).map(b=>({pid:spid(b.player_id),amt:b.amount,result:b.result,reason:b.reason,round:lc.id,no:lc.no})).sort((a,b)=>({won:0,rejected:1,lost:2,invalid:3}[a.result]-{won:0,rejected:1,lost:2,invalid:3}[b.result])):[];if(lc&&lc.closed_at&&Date.now()-Date.parse(lc.closed_at)>10*864e5)S.lastRes=[]}
  S.bids=(bi.data||[]).filter(b=>openR&&b.round_id===openR.id).map(b=>({id:sid(b.id),round:openR.no,tid:sid(b.club_id),pid:spid(b.player_id),amt:b.amount}));
  S.bidStats=null;if(S.owner&&openR){try{S.bidStats=await rpc('efel_round_bid_stats')}catch(e){S.bidStats=null}}
  S.prices={};S.gamePrices={};S.disc={};for(const p of pr.data||[]){S.prices['s'+p.id]=p.price;S.gamePrices['s'+p.id]=p.gp??null;if(p.discovered_by!=null)S.disc['s'+p.id]=String(p.discovered_by);}
  S.archive=ar.data||[];
  {const mt0=S.all.find(t=>t.manager===S.me),ids=new Set(S.offers.filter(o=>o.status==='open'&&mt0&&o.turn===mt0.id).map(o=>o.id));if(S._turn&&[...ids].some(x=>!S._turn.has(x)))setTimeout(()=>toast('Νέα πρόταση ή αντιπρόταση σε περιμένει στις Μεταγραφές'),300);S._turn=ids}
  applyLeague();
  S.news=(ne.data||[]).map(mapNews);
  const mt=vaSel()||myTeam();S.fin=null;
  if(mt){try{S.fin=await rpc('efel_finance',{c:+mt.id})}catch(e){}}
  S.pace=null;if(user){try{S.pace=await rpc('efel_pace_status')}catch(e){}
    /* efel-prod364 (Billy 24/12): χριστουγεννιάτικο δώρο (βάση 122) */
    try{S.gift=await rpc('efel_gift_status')}catch(e){S.gift=null}
    try{S.pita=await rpc('efel_pita_status')}catch(e){S.pita=null}
    try{S.mbad=(await rpc('efel_manager_badges'))||[]}catch(e){S.mbad=[]}
    try{const {data}=await sb.from('notifications').select('id,kind,title,body,url,ref,created_at,read_at').order('id',{ascending:false}).limit(30);S.notes=data||[]}catch(e){}
    rpc('efel_seen').catch(()=>{})
    try{const {data}=await sb.from('club_requests').select('id,user_id,club_id,note,status,reason,created_at,pick').order('id',{ascending:false}).limit(40);
      const R=(data||[]).map(r=>({...r,club:sid(r.club_id)}));S.myReq=R.find(r=>r.user_id===user)||null;S.reqs=R.filter(r=>r.status==='pending')}catch(e){S.myReq=null;S.reqs=[]}
    loadStatements();loadHonours();loadLevels();loadSagas();loadRelegation();
    try{const {data}=await sb.from('live_streams').select('*').order('id',{ascending:false}).limit(400);S.lives=data||[]}catch(e){}
    try{const r=await sb.from('highlights').select('*').order('id',{ascending:false}).limit(200);S.hls=r&&!r.error?r.data||[]:[]}catch(e){S.hls=[]}
    try{const r=await sb.from('best_xi').select('*').order('season_no',{ascending:false}).limit(200);S.bxi=r&&!r.error?r.data||[]:[]}catch(e){S.bxi=[]}
    try{const {data}=await sb.from('feedback').select('id,user_id,club_id,body,page,status,admin_note,created_at').order('id',{ascending:false}).limit(60);S.fb=data||[]}catch(e){S.fb=[]}}
  if(S.me!==user)return;
  try{await loadExtras(user)}catch(e){}
  if(S.me!==user)return;
  pickCat();S.loaded=true;render();setTimeout(()=>{if(S.me!==user)return;if(!LS.get('onb_'+S.me,0)&&!myTeam()){LS.set('onb_'+S.me,1);onboarding(0)}else momentsCheck()},700)})();try{await loading}catch(error){if(S.me===user){S.loadFailed=true;render();toast(error.message||'Η λίγκα δεν φόρτωσε.')}}finally{loading=null;if(S.me&&S.me!==user)loadAll()}}
function pickCat(){for(const player of S.cat){player.price=S.prices[player.id]||MINP;player.gp=S.gamePrices?.[player.id]??null;player.disc=S.disc?.[player.id]||null;}}

/* ---------- βοηθητικά νέου backend ---------- */
const isAutoLg=()=>S.leagues.find(l=>l.id===S.lg)?.kind==='auto';
function leagueBar(){if(S.leagues.length<2)return '';return `<div class="lgbar" role="group" aria-label="Επιλογή λίγκας">${S.leagues.map(l=>`<button class="${l.id===S.lg?'':'ghost'}" aria-pressed="${l.id===S.lg}" data-act="league" data-id="${l.id}">${esc(l.name)}${l.kind==='auto'?' <small>αυτόματη</small>':''}</button>`).join('')}</div>`}
function actLabel(r){if(!r)return '';if(r.activation==='pending')return 'Αναμονή ενεργοποίησης'+(r.deadline?' ως '+fmtDT(r.deadline):'');if(r.activation==='unable')return 'Κάρτα μη διαθέσιμη · δεν μπορεί να παίξει';if(r.activation==='locked')return 'Κλειδωμένη ως το επόμενο παράθυρο';if(r.activation==='waiting')return 'Ανακάλυψη · παίζει όταν ανοίξει η μεταγραφική';return 'Ενεργός'}
function actChip(r){if(!r||r.activation==='active'||!r.activation)return '';const c={pending:'#c99a12',unable:'#c0392b',locked:'#6b7a90',waiting:'#7a4fd0'}[r.activation];return `<span class="tag" style="background:${c};color:#fff" title="${esc(actLabel(r))}">${{pending:'Αναμονή',unable:'Μη διαθέσιμος',locked:'Κλειδωμένος',waiting:'Περιμένει παράθυρο'}[r.activation]}</span>`}
function timeUI(m,mt){if(m.status!=='open')return '';if(m.tagreed)return `<span class="small"><b>Ώρα:</b> ${fmtDT(m.tagreed)}</span>`;
  const mine=m.tpropBy===mt.id;let h='';
  if(m.tprop&&!mine)h+=`<span class="small">Ο αντίπαλος μπορεί:</span>${m.slots.map(x=>`<button data-act="pickSlot" data-id="${m.id}|${esc(x)}">${fmtDT(x)} ✓</button>`).join('')}<button class="ghost" data-act="slotEdit" data-id="${m.id}">Πρότεινε άλλη ώρα</button>`;
  else if(m.tprop)h+=`<span class="small muted">Πρότεινες ${m.slots.map(x=>fmtDT(x)).join(' / ')} · περιμένεις απάντηση</span><button class="ghost" data-act="slotEdit" data-id="${m.id}">Αλλαγή</button>`;
  else h+=`<button class="ghost" data-act="slotEdit" data-id="${m.id}">Πρότεινε ώρα</button>`;
  return h}
/* prod123: πάνω λίστα = μόνο ό,τι χρειάζεται εσένα (όχι όλο το πρόγραμμα, που είναι από κάτω).
   Το κουμπί πάει στη σωστή αγωνιστική, κυλά στον αγώνα και τον φωτίζει. */
/* prod140: ενιαία κατάσταση αγώνα για Αρχική, Αγώνες, ειδοποιήσεις και βοηθό (σημειώσεις ChatGPT 2/12).
   Ακολουθεί τους κανόνες του server: σκορ δηλώνεται μόνο απέναντι σε σύλλογο με manager, εκπρόθεσμοι κρίνονται μόνο στη σεζόν. */
const MS_RANK={confirm:1,dispute:2,time:3,overdue:4,agreed:5,open:6,waitScore:7,waitTime:8,league:9,pre:10};
function mState(m,mt){const hm=m.home===mt.id,op=hm?m.away:m.home,o=team(op),c=cfg(),opn=esc(o?.name||'—');
  if(m.status==='final')return {k:'done',op};
  if(c.phase!=='season')return {k:'pre',op,lab:c.phase==='offseason'?'Η σεζόν έχει τελειώσει':'Ξεκινά με τη σεζόν',act:0};
  if(!o||!o.manager){const d=new Date(mdDate(m.md).getTime()+((c.forfeitDays||3)+1)*DAYMS);
    return {k:'league',op,lab:`${opn}: χωρίς manager · τον κρίνει η λίγκα${Date.now()<d.getTime()?' από '+fmtD(d):''}`,who:'Διοργάνωση',act:0}}
  const od=isOverdue(m);
  if(m.status==='reported'&&m.by!==mt.id)return {k:'confirm',op,lab:'Επιβεβαίωσε το σκορ',btn:'Επιβεβαίωσε σκορ',act:1,od};
  if(m.status==='disputed')return {k:'dispute',op,lab:'Διαφωνία στο σκορ · δηλώστε ξανά',btn:'Δήλωσε ξανά',act:1};
  if(m.status==='reported')return {k:'waitScore',op,lab:`Περιμένει επιβεβαίωση από ${opn}`,who:opn,act:0,od};
  if(m.tprop&&m.tpropBy&&m.tpropBy!==mt.id&&!m.tagreed)return {k:'time',op,lab:'Απάντησε στην πρόταση ώρας',btn:'Απάντησε στην ώρα',act:1,od};
  if(od)return {k:'overdue',op,lab:'Πέρασε η προθεσμία · δήλωσε σκορ πριν κριθεί αυτόματα',btn:'Δήλωσε σκορ',act:1,od};
  if(m.tagreed)return {k:'agreed',op,lab:`Κλεισμένος · ${fmtDT(m.tagreed)}`,btn:'Καρτέλα αγώνα',act:1};
  if(m.tprop&&m.tpropBy===mt.id)return {k:'waitTime',op,lab:`Περιμένει απάντηση για την ώρα από ${opn}`,who:opn,act:0};
  return {k:'open',op,lab:'Διαθέσιμος · κλείσε ώρα ή δήλωσε σκορ',btn:'Κλείσε ώρα',act:1}}
function myMatchesRanked(mt){if(!mt)return [];return S.allMatches.filter(m=>m.status!=='final'&&(m.home===mt.id||m.away===mt.id)).map(m=>({m,s:mState(m,mt)}))
  .sort((a,b)=>MS_RANK[a.s.k]-MS_RANK[b.s.k]||(a.s.k==='agreed'?Date.parse(a.m.tagreed)-Date.parse(b.m.tagreed):0)||a.m.md-b.m.md)}
function oppPick(mt){const ids=[...new Set(S.allMatches.filter(m=>m.status!=='final'&&(m.home===mt.id||m.away===mt.id)).map(m=>m.home===mt.id?m.away:m.home))]
    .sort((a,b)=>(team(a)?.name||'').localeCompare(team(b)?.name||''));if(!ids.length)return '';
  return `<label class="small opp-sel">Αγώνες με <select id="mOpp"><option value="">Όλους</option>${ids.map(i=>`<option value="${esc(i)}" ${S.mOpp===i?'selected':''}>${tname(i)}</option>`).join('')}</select></label>`}
document.addEventListener('change',e=>{if(e.target.id!=='mOpp')return;S.mOpp=e.target.value||null;const mt=myTeam();
  if(S.mOpp&&mt){const m=myMatchesRanked(mt).map(x=>x.m).find(m=>m.home===S.mOpp||m.away===S.mOpp);if(m){S.md=m.md;S._afterRender=()=>{$('#needYou')?.scrollIntoView({behavior:'smooth',block:'start'})}}}
  render(true)});
function myPending(){const mt=myTeam();let R=myMatchesRanked(mt);
  if(S.mOpp){R=R.filter(x=>x.s.op===S.mOpp);if(!R.length)return '<p class="small muted">Κανένας εκκρεμής αγώνας με αυτόν τον σύλλογο.</p>';
    return `<div class="pending-matches">${R.map(pendRow).join('')}</div><p class="small muted" style="margin:6px 0 0">Παρακάτω ανοίγει η αγωνιστική του πρώτου αγώνα.</p>`}
  if(!R.length)return '<p class="small muted">Κανένας εκκρεμής αγώνας.</p>';
  if(R[0].s.k==='pre')return `<p class="small muted">${esc(R[0].s.lab)}. Οι αγώνες ανοίγουν όταν η διοργάνωση ξεκινήσει τη σεζόν.</p>`;
  const urgent=R.filter(x=>['confirm','dispute','time','overdue'].includes(x.s.k)),rest=R.filter(x=>!urgent.includes(x)&&x.s.k!=='pre'),
    avail=rest.filter(x=>x.s.k==='agreed'||x.s.k==='open'),wait=rest.filter(x=>x.s.k==='waitScore'||x.s.k==='waitTime'),lg=rest.filter(x=>x.s.k==='league');
  const L=[...urgent,...avail.slice(0,Math.max(1,5-urgent.length)),...wait.slice(0,3),...lg.slice(0,2)];
  const more=avail.length-Math.max(1,5-urgent.length);
  return `<div class="pending-matches">${L.map(pendRow).join('')}</div>${more>0?`<p class="small muted" style="margin:6px 0 0">Και άλλοι ${more} διαθέσιμοι αγώνες στο πρόγραμμα παρακάτω: παίξε όποιον θέλεις.</p>`:''}`}
function pendRow({m,s}){const mt=myTeam(),hm=m.home===mt.id;
    return `<div class="pending-match ms-${s.k}">${crest(team(s.op),36)}<div class="pending-info"><span class="tag">${m.md}η · ${hm?'vs':'@'}</span> ${tlink(s.op)}${m.status==='reported'?' <b class="pending-score">'+m.hs+'-'+m.as+'</b>':''}<small>${s.lab}</small></div><button class="${['confirm','dispute','time','overdue'].includes(s.k)?'':'ghost'}" data-act="gomd" data-id="${m.id}">${s.act?esc(s.btn):'Δες τον'}</button></div>`}
function avatar(uid,sz){const h=avatar0(uid,sz),n=lvl(uid),c=n>=8?'g':n>=5?'s':n>=2?'b':'';return c?`<span class="lvf lvf-${c}" title="Level ${n}">${h}</span>`:h}
function avatar0(uid,sz){sz=sz||28;const p=S.prof?.[uid],n=p?.display_name||S.names[uid]||'?';const ini=esc(n.split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase());
  const placeholder=`<span class="av avi" style="width:${sz}px;height:${sz}px;font-size:${Math.round(sz*.4)}px">${ini}</span>`;
  const url=httpsURL(p?.avatar_url);
  return url?mediaImage(url,'','av',sz,sz,placeholder):placeholder;
}
const PLAT={console:'Κονσόλα',mobile:'Κινητό'};
function mgrLine(uid){if(!uid)return '';const p=S.prof?.[uid]||{};return `<button class="lnk mgrl" data-act="mgr" data-id="${esc(uid)}">${avatar(uid,22)} ${esc(S.names[uid]||'Manager')}</button>${p.platform?` <span class="tag">${PLAT[p.platform]||esc(p.platform)}</span>`:''}`}
function inWindow(k){for(const w of S.windows||[])if(k>=w.from&&k<=w.to)return w;return null}
function windowText(){const t=isoD(new Date()),ws=(S.windows||[]).filter(w=>w.to>=t);if(cfg().windowOpen){const w=inWindow(t);return w?`Ανοιχτή ως ${w.ts&&w.to_ts?fmtDT(w.to_ts):fmtD(new Date(w.to+'T12:00:00Z'))}`:'Ανοιχτή'}
  return ws.length?`Ανοίγει ${fmtD(new Date(ws[0].from+'T12:00:00Z'))}`:'Κλειστή'}
const contractEnds=r=>r&&r.cu!=null&&r.cu<=(cfg().seasonNo||1);
const contractChip=r=>contractEnds(r)?'<span class="tag n" title="Το συμβόλαιο λήγει στο τέλος της σεζόν">Λήγει</span>':'';
/* Γραφείο manager: εκκρεμότητες και οικονομική εικόνα */
function officeHTML(mt){const f=S.fin||{},todo=myTodos(mt);
  const fin=`<div class="kv" style="margin-top:6px;grid-template-columns:1fr 1fr"><div>Ελεύθερα<b>${exactMoney(f.free??mt.budget)}</b></div><div>Σε προσφορές<b>${exactMoney(f.in_bids||0)}</b></div><div>Σε προτάσεις<b>${exactMoney(f.in_offers||0)}</b></div>${f.in_sagas?`<div>Σε συμφωνίες σε εξέλιξη<b>${exactMoney(f.in_sagas)}</b></div>`:''}<div>Απόθεμα ρόστερ <button class="qm" data-act="help" data-id="reserve" aria-label="Τι είναι">?</button><b>${exactMoney(f.reserve||0)}</b></div></div><p class="small muted" style="margin:6px 0 0">Το απόθεμα κρατά ${exactMoney(MINP)} για κάθε κενή θέση ως τους ${cfg().reserveTo||SQT}.</p>`;
  return `<section class="box"><div class="bh">Γραφείο manager<small>${todo.length?todo.length+(todo.length>1?' εκκρεμότητες':' εκκρεμότητα'):'Όλα εντάξει'}</small></div>${todo.length?`<div class="ros todo">${todo.join('')}</div>`:'<p class="small muted">Καμία εκκρεμότητα αυτή τη στιγμή.</p>'}${fin}</section>`}
/* Αρχείο σεζόν */
function archiveHTML(){if(!S.archive.length)return '';const g={};for(const a of S.archive){const k=a.season_no+'|'+a.league_id;(g[k]=g[k]||[]).push(a)}
  return `<section class="card"><h2>Αρχείο συλλόγων</h2>${Object.entries(g).sort((a,b)=>b[0].localeCompare(a[0],undefined,{numeric:true})).map(([k,rows])=>{rows.sort((a,b)=>a.position-b.position);const [sn,lg]=k.split('|');
   return `<details><summary><b>Σεζόν ${sn}</b> · ${esc(leagueName(lg))} · πρωταθλήτρια ${tname(sid(rows[0].club_id))}</summary><div class="ros">${rows.map(a=>`<div><span>${a.position}. ${tname(sid(a.club_id))}${a.manager_id&&S.names[a.manager_id]?' <span class="muted small">('+esc(S.names[a.manager_id])+')</span>':''}</span><span class="muted">${a.points} β. · ${a.w}-${a.d}-${a.l} · ${a.gf}:${a.ga}${a.prize?' · +'+exactMoney(a.prize):''}</span></div>`).join('')}</div></details>`}).join('')}</section>`}
/* prod111: προβλήματα που έστειλαν οι managers μέσω του βοηθού */
const FB_ST={open:'Νέο',seen:'Το είδα',fixed:'Διορθώθηκε',wontfix:'Δεν αλλάζει'};
function adminFeedback(){const L=S.fb||[],open=L.filter(f=>f.status==='open'||f.status==='seen');if(!L.length)return '';
  const row=f=>`<div class="req-row"><div><b>${esc(S.names[f.user_id]||'Manager')}</b>${f.club_id?' · '+tlink(sid(f.club_id)):''} · <span class="muted small">${ago(Date.parse(f.created_at))}${f.page?' · '+esc(f.page):''}</span> <span class="tag n">${FB_ST[f.status]||f.status}</span><p class="small">«${esc(f.body)}»</p>${f.admin_note?`<p class="small muted">Σημείωση: ${esc(f.admin_note)}</p>`:''}</div>
   ${f.status==='open'||f.status==='seen'?`<div class="row">${f.status==='open'?`<button class="ghost" data-act="fbSet" data-id="${f.id}|seen">Το είδα</button>`:''}<input id="fb_note_${f.id}" maxlength="300" placeholder="Σημείωση προς τον manager (προαιρετικά)"><button data-act="fbSet" data-id="${f.id}|fixed">Διορθώθηκε</button><button class="ghost" data-act="fbSet" data-id="${f.id}|wontfix">Δεν αλλάζει</button></div>`:''}</div>`;
  return `<section class="card"><h2>Προβλήματα από managers <span class="tag n">${open.length}</span></h2>${open.length?open.map(row).join(''):'<p class="small muted">Κανένα ανοιχτό πρόβλημα.</p>'}${L.length>open.length?`<details><summary class="small">Κλεισμένα (${L.length-open.length})</summary>${L.filter(f=>!open.includes(f)).slice(0,20).map(row).join('')}</details>`:''}</section>`}
function adminIdentity(){const autos=S.all.filter(t=>t.is_auto).length;
  return `<section class="card"><h2>Ομάδες και σήματα</h2><p class="small muted">Οι νέοι managers διαλέγουν Πρωτάθλημα → Ομάδα. Οι αυτόματοι σύλλογοι (${autos}) μπορούν να πάρουν τυχαία ονόματα και σήματα από όσες ομάδες δεν διαλέχτηκαν. Κάνε το όταν έχουν διαλέξει όλοι οι managers.</p>
   <div class="row"><button class="ghost" data-act="autoIdentities">Τυχαία ταυτότητα στους αυτόματους</button>${myTeam()?`<button class="ghost" data-act="pickTeam" data-id="${esc(myTeam().id)}">Σήμα για τη ${esc(myTeam().name)}</button>`:''}</div></section>`}
function adminLives(){const L=(S.lives||[]).slice(0,15);if(!L.length)return '';
  return `<details class="card"><summary><b>Live μεταδόσεις (έλεγχος)</b> <span class="tag n">${L.length}</span></summary><p class="small muted">Πριμ μπαίνει όταν ο αγώνας γίνει τελικός. Αν μια μετάδοση δεν έγινε, άνοιξε το κανάλι (βίντεο της ημέρας) και χρησιμοποίησε τις κυρώσεις.</p>${L.map(x=>`<div class="req-row"><div>${tlink(sid(x.club_id))} · ${x.match_id?'αγώνας':x.cup_leg_id?'Κύπελλο':'φιλικό'} · <span class="muted small">${esc(fmtDT(x.started_at))}</span></div><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.url.replace(/^https:\/\//,'').slice(0,40))}</a></div>`).join('')}</details>`}
function adminRequests(){const R=S.reqs||[];if(!R.length)return '';
  return `<section class="card"><h2>Αιτήματα για ομάδες <span class="tag n">${R.length}</span></h2>${R.map(r=>`<div class="req-row"><div><b>${esc(S.names[r.user_id]||'Χρήστης')}</b> ζητά την ${r.pick?`<img class="pick-mini" src="${esc(r.pick.crest)}" alt="" width="20" height="20"> <b>${esc(r.pick.name)}</b> (στη θέση ${tlink(r.club)})`:tlink(r.club)} · <span class="muted small">${ago(Date.parse(r.created_at))}</span>${r.note?`<p class="small">«${esc(r.note)}»</p>`:''}${S.prof?.[r.user_id]?.efootball_name?`<p class="small muted">eFootball: ${esc(S.prof[r.user_id].efootball_name)}${S.prof[r.user_id].platform?' · '+esc(S.prof[r.user_id].platform):''}</p>`:''}</div>
   <div class="row"><button data-act="reqDecide" data-id="${r.id}|1">Έγκριση</button><input id="rq_reason_${r.id}" maxlength="300" placeholder="Λόγος απόρριψης (προαιρετικά)"><button class="ghost" data-act="reqDecide" data-id="${r.id}|0">Απόρριψη</button></div></div>`).join('')}</section>`}
const ADMIN_GUIDE=()=>{const st=(t,l)=>`<details class="adm-guide"><summary><b>${t}</b></summary><ol class="small">${l.map(x=>`<li>${x}</li>`).join('')}</ol></details>`;
  return `<section class="card"><h2>Οδηγίες διαχείρισης</h2><p class="small muted">Τα βήματα με τη σειρά που γίνονται. Τα κουμπιά που αναφέρονται είναι πιο κάτω σε αυτή τη σελίδα.</p>
  ${st('1. Έναρξη από το μηδέν (πρώτη φορά)',[
   '«Μηδενισμός λίγκας» στην ενότητα Χρόνος και σεζόν. Γράψε ΜΗΔΕΝΙΣΜΟΣ. Κρατιέται αντίγραφο ασφαλείας, η φάση γίνεται «Χτίσιμο ομάδων».',
   'Στις Ρυθμίσεις όρισε <b>Έναρξη σεζόν</b> (ημερομηνία πρεμιέρας) και <b>Αγωνιστική κάθε</b> (μέρες). Αποθήκευση.',
   'Οι managers κάνουν αίτημα για σύλλογο από τη σελίδα Ομάδες· εγκρίνεις ή απορρίπτεις στην κορυφή αυτής της σελίδας (έρχεται και ειδοποίηση). Έλεγξε ότι οι 8 έχουν σύλλογο.',
   'Γύροι κρυφών προσφορών: βάλε λήξη (συνήθως 24 ώρες) και «Άνοιγμα γύρου». Ο γύρος κλείνει μόνος του· μετά ανοίγεις τον επόμενο. Συνήθως 4 γύροι.',
   'Όταν όλοι έχουν τουλάχιστον το κανονικό ρόστερ, κλείσε τους γύρους. Αν θες, άνοιξε για λίγο τη μεταγραφική για ελεύθερους.',
   'Νωρίτερη έναρξη: αν είναι τσεκαρισμένο το «Ρυθμός λίγκας με ομοφωνία» και πατήσουν όλοι οι managers «Είμαι έτοιμος για χτίσιμο ομάδας», ο 1ος γύρος ανοίγει μόνος του (24 ώρες) και η Έναρξη σεζόν γίνεται σήμερα + 5 μέρες. Εσύ συνεχίζεις από τον 2ο γύρο.',
   'Στις Ρυθμίσεις, Φάση = <b>Πρωτάθλημα</b>, Αποθήκευση. Οι άδειοι αυτόματοι σύλλογοι γεμίζουν αμέσως και βγαίνει είδηση. Έλεγξε στο Πρωτοσέλιδο ότι έγινε.'])}
  ${st('2. Στη διάρκεια της σεζόν',[
   'Ο χρόνος τρέχει μόνος του κάθε 15 λεπτά: αγώνες αυτόματων, λήξεις προθεσμιών, ενεργοποιήσεις. Το «Τρέξε τον χρόνο τώρα» το κάνει αμέσως.',
   'Αγώνες: 4 μέρες μετά την ημερομηνία κρίνονται αυτόματα (δηλωμένο σκορ επικυρώνεται· πρόταση ώρας χωρίς απάντηση = 3-0· αλλιώς προσομοίωση). Σε σένα έρχονται μόνο τα αμφισβητούμενα σκορ και οι ενστάσεις.',
   'Νέος manager στη μέση της σεζόν: έχει αυτόματα 72 ώρες να αγοράσει ελεύθερους ως τους 18 παίκτες. Δεν χρειάζεται να κάνεις κάτι.',
   'Ανακοινώσεις από την ενότητα Ανακοίνωση, στο τέλος της σελίδας. Φτάνουν σε όλους και ως ειδοποίηση στο κινητό. Μηνύματα της Συνομιλίας σβήνεις με το × δίπλα τους.'])}
  ${st('3. Μεταγραφική περίοδος',[
   'Άνοιγμα: τσέκαρε «Μεταγραφική περίοδος ανοιχτή» στις Ρυθμίσεις, Αποθήκευση. Ανακοίνωσε πότε κλείνει.',
   'Όσο είναι ανοιχτή: αγορές ελεύθερων στη βασική τιμή, προτάσεις μεταξύ managers (50%–200% της αξίας), πωλήσεις σε αυτόματους.',
   'Κλείσιμο: ξε-τσέκαρε και Αποθήκευση.'])}
  ${st('4. Λήξη σεζόν και νέα σεζόν',[
   'Περίμενε να γίνουν οριστικοί όλοι οι αγώνες (ο αριθμός εκκρεμοτήτων φαίνεται στο Χρόνος και σεζόν).',
   '«Κλείσιμο σεζόν»: κρατά τη βαθμολογία στο αρχείο, πληρώνει τα έπαθλα θέσης, λήγουν τα συμβόλαια που τελείωσαν, η φάση γίνεται «Εκτός σεζόν».',
   'Άνοιξε τη μεταγραφική (βήμα 3) για όσο θες.',
   'Όρισε νέα <b>Έναρξη σεζόν</b> στις Ρυθμίσεις και Αποθήκευση.',
   '«Πρόγραμμα νέας σεζόν» (φαίνεται μόνο εκτός σεζόν).',
   'Κλείσε τη μεταγραφική και βάλε Φάση = Πρωτάθλημα.'])}
  ${st('5. Ρυθμός λίγκας με ομοφωνία',[
   'Ενεργός όταν είναι τσεκαρισμένο το «Ρυθμός λίγκας με ομοφωνία» στις Ρυθμίσεις.',
   'Οι managers βλέπουν «Προχώρα στη μεταγραφική» όταν παίξουν όλους τους αγώνες ως τη μεταγραφική, και «Ολοκλήρωσα μεταγραφές» μέσα στη μεταγραφική. Στο X/8 όλων γίνεται αυτόματα: άνοιγμα μεσοπεριόδου, συνέχεια πρωταθλήματος, κλείσιμο σεζόν με έπαθλα, νέα σεζόν με πρόγραμμα από σήμερα.',
   'Δεν χρειάζεται να κάνεις τίποτα. Αν κάποιος δεν πατήσει, ισχύουν οι ημερομηνίες και τα βήματα 2–4 όπως πάντα.',
   'Μπορείς πάντα να παρέμβεις χειροκίνητα (μεταγραφική, κλείσιμο σεζόν, πρόγραμμα). Η ψηφοφορία προσαρμόζεται στη νέα κατάσταση και τα παλιά πατήματα σβήνουν.'])}
  ${st('6. Μηδενισμοί',[
   '<b>Μηδενισμός αποτελεσμάτων</b>: σβήνει τα αποτελέσματα των αγώνων· ρόστερ και managers μένουν. Για δοκιμές.',
   '<b>Μηδενισμός λίγκας</b>: τα πάντα από την αρχή (ρόστερ, αγώνες, προτάσεις, managers). Κρατιέται αντίγραφο, αλλά δεν αναιρείται από τη σελίδα.'])}
  </section>`};
function vAdmin(){
  if(!S.owner)return '<section class="card empty">Μόνο για τη διοργάνωση.</section>';
  const c=cfg(),human=S.all.filter(t=>!t.is_auto&&!t.guest),pend=S.allMatches.filter(m=>m.status!=='final').length;
  const dl=new Date(Date.now()+2*DAYMS);dl.setMinutes(0,0,0);const dlv=new Date(dl.getTime()-dl.getTimezoneOffset()*6e4).toISOString().slice(0,16);
  return adminFeedback()+adminRequests()+adminIdentity()+adminLives()+ADMIN_GUIDE()+adminDash()+`<section class="card"><h2>Οικονομία τριών σεζόν</h2><button class="ghost" data-act="economyLab">Προσομοίωση σε ευρώ</button></section><section class="card"><h2>Ρυθμίσεις</h2><div class="row">
   <label class="small">Αρχικό budget (€)<br>${euroInput('a_budget',c.budget)}</label>
   <label class="small">Ευρώ ανά νίκη<br>${euroInput('a_wb',c.winBonus)}</label>
   <label class="small">Ευρώ ανά ισοπαλία<br>${euroInput('a_db',c.drawBonus)}</label>
   <label class="small">Έπαθλα θέσης σε € (με κόμμα)<br><input id="a_pz" value="${esc((c.prizes||[]).map(euros).join(', '))}" style="min-width:260px"></label>
   <label class="small">Προσφορές ανά γύρο<br><input id="a_bpr" type="number" min="1" max="25" value="${c.bidsPerRound}" style="width:100px"></label>
   <label class="small">Έναρξη σεζόν<br><input id="a_ss" type="date" value="${esc(c.seasonStart)}"></label>
   <label class="small">Αγωνιστική κάθε (μέρες)<br><input id="a_me" type="number" min="1" max="14" value="${c.mdEvery}" style="width:90px"></label>
   <label class="small">Φάση<br><select id="a_phase"><option value="draft" ${c.phase==='draft'?'selected':''}>Χτίσιμο ομάδων</option><option value="season" ${c.phase==='season'?'selected':''}>Πρωτάθλημα</option><option value="offseason" ${c.phase==='offseason'?'selected':''}>Εκτός σεζόν</option></select></label>
  </div><div class="row" style="margin-top:12px"><label><input type="checkbox" id="a_wo" ${c.windowOpen?'checked':''}> Μεταγραφική περίοδος ανοιχτή</label><label><input type="checkbox" id="a_pace" ${c.paceOn?'checked':''}> Ρυθμός λίγκας με ομοφωνία των managers</label></div>
  <button style="margin-top:12px" data-act="saveCfg">Αποθήκευση</button>
  <p class="small muted">Οι αλλαγές γράφονται στο αρχείο ενεργειών της διοργάνωσης.</p></section>

  <section class="card"><h2>Γύροι κρυφών προσφορών</h2>${c.biddingOpen?`<p><b>Γύρος ${c.round} ανοιχτός</b> · κλείνει ${esc(c.deadline)} · ${S.bidStats?S.bidStats.n:S.bids.length} προσφορές από ${S.bidStats?S.bidStats.clubs:new Set(S.bids.map(b=>b.tid)).size} συλλόγους. Κλείνει μόνος του στην ώρα του.</p><button data-act="resolve" data-confirm="1">Κλείσιμο τώρα</button>`:`<div class="row"><label class="small">Λήξη γύρου ${c.round}<br><input id="a_rc" type="datetime-local" value="${dlv}"></label><button data-act="openRound">Άνοιγμα γύρου</button></div>`}
   <p class="small muted">Στο κλείσιμο κάθε παίκτης πάει στην υψηλότερη προσφορά· σε ισοπαλία σε όποιον έχει ξοδέψει λιγότερα, μετά σε όποιον πρόσφερε πρώτος.</p></section>

  <section class="card"><h2>Χρόνος και σεζόν</h2><p>Σεζόν ${c.seasonNo} · ${pend} αγώνες σε εκκρεμότητα σε όλες τις λίγκες.</p><div class="row"><button data-act="tick">Τρέξε τον χρόνο τώρα</button><button class="warn" data-act="endSeason" data-confirm="1">Κλείσιμο σεζόν (αρχείο + έπαθλα)</button><button class="warn" data-act="resetResults" data-confirm="1">Μηδενισμός αποτελεσμάτων</button><button class="warn" data-act="resetLeague" data-confirm="1">Μηδενισμός λίγκας</button>${c.phase==='offseason'?'<button data-act="newSeason" data-confirm="1">Πρόγραμμα νέας σεζόν</button>':''}</div>
   <p class="small muted">Το κλείσιμο σεζόν κρατά τη βαθμολογία κάθε λίγκας στο αρχείο, πληρώνει τα έπαθλα θέσης και ανεβάζει τον αριθμό σεζόν.</p></section>

  <section class="card"><h2>Σύλλογοι ανθρώπινης λίγκας</h2>${human.map(t=>`<div class="row" style="border-top:1px solid var(--line);padding:10px 0"><input type="color" id="tc_${t.id}" value="${esc(t.color)}" style="width:54px;padding:4px" aria-label="Χρώμα"><input id="tn_${t.id}" value="${esc(t.name)}" aria-label="Όνομα"><input id="ta_${t.id}" value="${esc(t.abbr||'')}" maxlength="4" style="width:70px" aria-label="Συντομογραφία"><span class="small muted">${t.manager?esc(S.names[t.manager]||'Manager'):'ψάχνει manager'}</span><button class="ghost" data-act="saveTeam" data-id="${t.id}">Αποθήκευση</button>${t.manager?`<button class="ghost" data-act="freeTeam" data-id="${t.id}" data-confirm="1">Αφαίρεση manager</button>`:''}</div>`).join('')}</section>

  <section class="card"><h2>Αξίες παικτών και έσοδα έδρας</h2><p class="small muted">Οι τιμές είναι οι τιμές των Standard καρτών σε GP (efootballdb, 29/11/2026), με 1 GP = 1.000 € και κατώτατη τιμή 5 εκατ. €.</p><div class="row"><label class="small">Έσοδα έδρας ανά αγώνα (€)<br>${euroInput('a_hg',c.homeGate||0)}</label></div><button style="margin-top:10px" data-act="saveGate">Αποθήκευση εσόδων έδρας</button></section>
  ${adminHealthHTML()}
  ${adminScoutHTML()}
  <section class="card"><h2>Ανακοίνωση</h2><textarea id="a_note" placeholder="Γράψε μια ανακοίνωση για το πρωτοσέλιδο" style="min-height:80px"></textarea><div class="row" style="gap:8px;margin-top:8px;align-items:center;flex-wrap:wrap"><label class="small">Υπογραφή <select id="a_by"><option value="efel">EFEL</option><option value="admin">Το όνομά μου (Διοργανωτής)</option></select></label><button data-act="note">Δημοσίευση</button></div></section>`+auditHTML();
}
function standings(lg){lg=lg||S.lg;const T={};for(const t of S.all.filter(t=>t.league_id===lg))T[t.id]={id:t.id,p:0,w:0,d:0,l:0,gf:0,ga:0,pts:0,form:[]};
  for(const m of S.allMatches.filter(m=>m.league_id===lg&&m.status==='final').sort((a,b)=>a.md-b.md)){const h=T[m.home],a=T[m.away];if(!h||!a)continue;
    h.p++;a.p++;h.gf+=m.hs;h.ga+=m.as;a.gf+=m.as;a.ga+=m.hs;
    if(m.hs>m.as){h.w++;a.l++;h.pts+=3;h.form.push('W');a.form.push('L')}else if(m.hs<m.as){a.w++;h.l++;a.pts+=3;h.form.push('L');a.form.push('W')}else{h.d++;a.d++;h.pts++;a.pts++;h.form.push('D');a.form.push('D')}}
  return Object.values(T).sort((x,y)=>y.pts-x.pts||(y.gf-y.ga)-(x.gf-x.ga)||y.gf-x.gf||tname(x.id).localeCompare(tname(y.id)))}

function vRules(){const c=cfg(),B=c.budget||ECON.budget,T=S.all.length||24,pz=c.prizes||ECON.prizes,sec=(t,b)=>`<section class="card"><h2>${t}</h2>${b}</section>`;
  return `<div class="rules" style="display:grid;gap:14px;max-width:900px"><div class="rsearch"><input type="search" id="rq" placeholder="🔎 Αναζήτηση στον κανονισμό (π.χ. συμβόλαιο, αντιπρόταση)" aria-label="Αναζήτηση στον κανονισμό"></div>
  ${sec('1. Ομάδες και μάνατζερ',`<ul><li><b>Θεατής:</b> όποιος συνδέεται χωρίς σύλλογο βλέπει όλη τη λίγκα αλλά δεν παίρνει μέρος. Για σύλλογο κάνει <b>αίτημα</b> από τη σελίδα Ομάδες και η διοργάνωση το εγκρίνει ή το απορρίπτει.</li><li>8 ομάδες στην ανθρώπινη λίγκα, μία ανά μάνατζερ. Κάθε μάνατζερ αναλαμβάνει την ομάδα του από τη σελίδα Ομάδες.</li><li>Όλοι ξεκινούν με <b>${exactMoney(B)}</b> budget λίγκας και άδειο ρόστερ.</li><li>Κάθε παίκτης ανήκει σε <b>μία μόνο ομάδα</b>. Για να τον πάρεις από άλλον, του κάνεις πρόταση.</li></ul>`)}
  ${sec('2. Ρόστερ',`<ul>${c.squadMin?`<li><b>Για αγώνα πρωταθλήματος</b> χρειάζεσαι τουλάχιστον <b>${c.squadMin} παίκτες</b> (11 βασικοί και 12 αναπληρωματικοί)${c.minZone?`, με τουλάχιστον ${Object.keys(c.minZone).map(g=>`${c.minZone[g]} ${GNAME[g]?.toLowerCase()}`).join(', ')}`:''}. Αλλιώς δεν δηλώνεις ούτε επιβεβαιώνεις σκορ πρωταθλήματος μέχρι να συμπληρώσεις. Τα φιλικά δεν έχουν όριο παικτών.</li>`:''}<li>Στο χτίσιμο της ομάδας έως <b>${c.buildMax||SQT} παίκτες</b> και μέσα στη σεζόν έως <b>${MAXR}</b>, ώστε να μένουν θέσεις για αντικαταστάσεις. Όρια ανά θέση: ${Object.keys(QUOTA).map(g=>`${GNAME[g]} ${QUOTA[g]}`).join(' · ')}${QUOTA.GK<=2?' (οι καλοί τερματοφύλακες είναι λίγοι, ώστε να βρει κάθε σύλλογος)':''}.</li><li><b>Δεσμευμένο υπόλοιπο:</b> δεν μπορείς να ξοδέψεις τόσα που να μη σου μένουν ${exactMoney(MINP)} για κάθε κενή θέση ως τους ${cfg().reserveTo||SQT} παίκτες. Οι θέσεις από ${(cfg().reserveTo||SQT)+1} ως ${MAXR} δεν δεσμεύουν χρήματα.</li>${cfg().minZone?`<li><b>Ελάχιστο ρόστερ:</b> ο σύλλογος κρατά πάντα τουλάχιστον ${Object.keys(cfg().minZone).map(g=>`${cfg().minZone[g]} ${GNAME[g]?.toLowerCase()}`).join(', ')}. Πώληση, ανταλλαγή ή αποδέσμευση που σε αφήνει κάτω από αυτά δεν γίνεται, ούτε ως προσυμφωνία.</li>`:''}<li>Στους αγώνες χρησιμοποιείς <b>μόνο</b> παίκτες του ρόστερ σου, και πρέπει να τους έχεις αγοράσει και στο eFootball.</li>${c.emList?`<li><b>Λίστα έκτακτης ανάγκης:</b> οι πιο χαμηλές κάρτες του καταλόγου (${Object.keys(c.emList).map(g=>`${c.emList[g]} ${GNAME[g]?.toLowerCase()}`).join(', ')}). Αγοράζονται κανονικά. Αν η μεταγραφική είναι κλειστή και η αποστολή σου δεν είναι πλήρης, η λίστα εμφανίζεται στην Αγορά και παίρνεις παίκτη στην κατώτατη τιμή (${exactMoney(MINP)}), πρώτα στη θέση που σου λείπει.${c.emAutoHours?` Αν δεν συμπληρώσεις μέσα σε ${c.emAutoHours} ώρες από την ειδοποίηση, οι παίκτες μπαίνουν <b>αυτόματα</b>.`:''} Αν δεν σου φτάνουν τα χρήματα, ο παίκτης μπαίνει <b>δανεικός</b> χωρίς χρέωση: δεν πουλιέται ούτε αποδεσμεύεται και φεύγει μόνος του όταν ανοίξει η μεταγραφική, χωρίς χρήματα για σένα.</li>`:''}</ul>`)}
  ${sec('3. Χτίσιμο ομάδων: κρυφές προσφορές',`<ul><li>Το χτίσιμο γίνεται σε γύρους. Σε κάθε γύρο κάνεις έως <b>${c.bidsPerRound||8} κρυφές προσφορές</b> και κανείς δεν βλέπει τι έδωσες.</li><li>Η ελάχιστη προσφορά είναι η βασική τιμή του παίκτη.</li><li>Στο κλείσιμο του γύρου ο παίκτης πάει σε <b>όποιον έδωσε τα περισσότερα</b>. Σε ισοπαλία τον παίρνει όποιος έχει ξοδέψει λιγότερα σε παίκτες ως εκείνη την κατακύρωση. Αν έχουν ξοδέψει και τα ίδια, ο παίκτης <b>απορρίπτει τις προτάσεις</b> και μένει ελεύθερος.</li><li>Οι παίκτες κατακυρώνονται με σειρά από τη μεγαλύτερη προσφορά προς τη μικρότερη. Μετά το κλείσιμο βλέπεις για κάθε προσφορά σου γιατί κέρδισες ή έχασες.</li><li>Τα χρήματα χρεώνονται μόνο αν κερδίσεις τον παίκτη.</li></ul>`)}
  ${sec('4. Αξία παικτών',`<ul><li>Η <b>τιμή EFEL</b> είναι η τρέχουσα βασική τιμή στη λίγκα, σε ευρώ. Οι προσφορές μπορεί να διαφέρουν από αυτή.</li><li>Η βασική τιμή κάθε κάρτας είναι η τιμή της Standard κάρτας σε GP στο παιχνίδι, με 1 GP = 1.000 € (π.χ. 450.000 GP = 450 εκατ. €). Καμία κάρτα δεν κοστίζει λιγότερο από 5 εκατ. €.</li><li>Όταν αποκτάς παίκτη, αγοράζεις την ίδια κάρτα στο eFootball με τα δικά σου GP. Όσα κι αν δώσεις στη λίγκα, στο παιχνίδι πληρώνεις πάντα την ίδια τιμή GP. <button class="lnk" data-act="help" data-id="tiers">Περισσότερα</button></li></ul>`)}
  ${sec('5. Αγώνες',`<ul><li><b>Διπλός γύρος σε δύο μισά:</b> ${c.windowMid||7} αγωνιστικές σε ${(c.windowMid||7)*(c.mdEvery||2)} μέρες, η μεταγραφική μεσοπεριόδου, και οι υπόλοιπες με τον ίδιο ρυθμό. Οι ημερομηνίες του Ημερολογίου είναι <b>προτεινόμενες</b>: παίζετε όποτε συμφωνήσετε μέσα στο μισό.</li><li>Ο αγώνας παίζεται στο eFootball. Ο ένας δηλώνει το σκορ στην εφαρμογή και ο αντίπαλος το <b>επιβεβαιώνει</b>. Αν διαφωνεί, πατά «Λάθος» και το σκορ δηλώνεται ξανά.</li><li><b>Screenshot υποχρεωτικό:</b> αγώνας και φιλικό δηλώνονται μόνο μαζί με screenshot του τελικού σκορ («📷» δίπλα στη δήλωση). Ο αντίπαλος το βλέπει πριν επιβεβαιώσει. Τελική απόφαση σε διαφωνία έχει η διοργάνωση.</li><li><b>1ο και 2ο μισό:</b> οι αγώνες του 1ου μισού δηλώνονται ως το άνοιγμα της μεταγραφικής μεσοπεριόδου· όσους δεν δηλώθηκαν ως τότε τους κρίνει η διοργάνωση, κατά περίπτωση. Οι αγώνες του 2ου μισού δηλώνονται αφού κλείσει η μεταγραφική. Σκορ που δηλώθηκε πριν το άνοιγμα επιβεβαιώνεται κανονικά.</li><li><b>Φιλικά:</b> κανονίζονται από τη σελίδα Αγώνες με όποιον manager θέλετε. Με επιβεβαιωμένο σκορ παίρνετε και οι δύο ${exactMoney(c.frFee??1500)} και ο νικητής +${exactMoney(c.frWin??500)} (έως ${c.frWeek??7} πληρωμένα φιλικά ανά σύλλογο και ${c.frPair??1} ανά ζευγάρι σε κάθε μισό της σεζόν). Δεν μετρούν στη βαθμολογία.</li><li>Βαθμοί: νίκη 3, ισοπαλία 1. Ισοβαθμία: διαφορά τερμάτων, μετά γκολ υπέρ.</li>${c.reportDays>0?`<li><b>Προθεσμία:</b> το σκορ δηλώνεται ως ${c.reportDays} μέρες μετά την ημερομηνία της αγωνιστικής. Μετά την προθεσμία ο αγώνας κρίνεται αυτόματα: αν έχει δηλωθεί σκορ, επικυρώνεται· αν ο ένας πρότεινε ώρα και ο άλλος δεν απάντησε, 3-0 υπέρ αυτού που πρότεινε· αλλιώς προσομοίωση από τα ρόστερ. Τα αμφισβητούμενα σκορ τα κρίνει η διοργάνωση.</li>`:`<li><b>Χωρίς προθεσμίες:</b> κανένας αγώνας ανάμεσα σε managers δεν κρίνεται αυτόματα. Τα αμφισβητούμενα σκορ και όσοι αγώνες μείνουν απαίχτοι κρίνονται από τη διοργάνωση.</li>`}<li><b>Σύλλογος χωρίς manager:</b> αν ο ένας σύλλογος δεν έχει manager ${c.forfeitDays||3} μέρες μετά την ημερομηνία, ${c.forfeitMode==='walkover'?'ο αγώνας κατακυρώνεται 3-0 υπέρ του συλλόγου που έχει':'ο αγώνας προσομοιώνεται από τη δύναμη των δύο ρόστερ'} (αν ο σύλλογος με manager έχει ήδη δηλώσει σκορ, μετράει αυτό).</li></ul>`)}
  ${sec('6. Έπαθλα',`<ul><li>Νίκη <b>+${exactMoney(c.winBonus??ECON.winBonus)}</b>, ισοπαλία <b>+${exactMoney(c.drawBonus??ECON.drawBonus)}</b>, αμέσως μόλις επιβεβαιωθεί το σκορ.</li><li><b>Έσοδα έδρας:</b> ο γηπεδούχος παίρνει επιπλέον <b>+${exactMoney(c.homeGate||0)}</b> από εισιτήρια σε κάθε αγώνα, ό,τι κι αν γίνει.</li><li>Τελική θέση: ${pz.map((v,i)=>`${i+1}η ${exactMoney(v)}`).join(' · ')}.</li>${c.boardBonus?`<li><b>Πριμ στόχου διοίκησης:</b> όποιος σύλλογος με manager τερματίσει εντός του στόχου του (βγαίνει από τη δύναμη του ρόστερ) παίρνει <b>+${exactMoney(c.boardBonus)}</b> στο κλείσιμο της σεζόν.</li>`:''}${c.fanMax?`<li><b>Εισιτήρια και φανέλες:</b> κάθε επιβεβαιωμένο φιλικό, πληρωμένο ή όχι, φέρνει ${exactMoney(c.fanBase)} + ${exactMoney(c.fanPer10)} ανά 10 φιλάθλους, έως ${exactMoney(c.fanMax)} σε κάθε σύλλογο.</li>`:''}</ul>`)}
  ${sec('7. Μεταγραφές',`<ul><li><b>Ανταλλαγές:</b> ο παίκτης που δίνεις σε ανταλλαγή μετρά στο ${cfg().swapPct<100?cfg().swapPct:70}% της αξίας του. Για παίκτη ίδιας αξίας συμπληρώνεις τη διαφορά με χρήματα. Ο παίκτης που παίρνεις κρατά τη λήξη συμβολαίου του παίκτη που έδωσες: η ανταλλαγή δεν δίνει καινούργιο συμβόλαιο.</li><li><b>Προτάσεις σε αυτόματους συλλόγους:</b> ως 3 ανοιχτές ταυτόχρονα. Αν ο σύλλογος απορρίψει πρόταση για έναν παίκτη, τον ξαναζητάς μετά από 3 μέρες.</li><li><b>Ρήτρα αποδέσμευσης</b> (από τη 2η σεζόν): κάθε παίκτης συλλόγου manager έχει ρήτρα 3× την αξία του (2× στο τελευταίο έτος συμβολαίου). Όποιος την πληρώσει τον παίρνει χωρίς παζάρι: αμέσως με ανοιχτή μεταγραφική, αλλιώς στο άνοιγμα. Μία ρήτρα ανά σύλλογο ανά παράθυρο· όχι για παίκτη που ήρθε στο τρέχον ή στο προηγούμενο παράθυρο, ούτε για club legend.</li><li><b>Πρόταση σε άλλον manager:</b> όταν ο πωλητής τη δεχτεί, η συμφωνία κλείνει (με κλειστή μεταγραφική ως προσυμφωνία). Όσο είναι ανοιχτή, άλλοι managers κάνουν δική τους πρόταση και διαλέγει ο πωλητής.</li><li><b>Ελεύθερος σε 24 ώρες:</b> μέσα στη σεζόν η αγορά ελεύθερου κλείνει σε 24 ώρες· αν μπει κι άλλος σύλλογος, σε 48. Γίνεται με διεκδίκηση από άλλους managers (+35%) και ανώνυμα άρθρα του Φαμπρίτσιο Ρουφιάνο: ποιος αγοράζει φαίνεται μόνο στο κλείσιμο. <button class="lnk" data-act="help" data-id="saga">Αναλυτικά</button></li><li>Όσο η μεταγραφική περίοδος είναι ανοιχτή, αγοράζεις ελεύθερους στη βασική τους τιμή.</li><li>Για παίκτη άλλης ομάδας στέλνεις <b>πρόταση</b> με χρήματα, ανταλλαγή ή και τα δύο. Ο κάτοχος τη δέχεται ή την απορρίπτει.</li><li><b>Αποδέσμευση:</b> παίρνεις πίσω το 50% από όσα πλήρωσες. Γίνεται όταν είναι ανοιχτή η μεταγραφική και στον τελευταίο (4ο) γύρο προσφορών του χτισίματος, για να διορθώσεις την ομάδα σου.</li>${c.transferMin?`<li><b>Όρια μεταξύ managers:</b> κάθε πρόταση (χρήματα + αξία παίκτη ανταλλαγής) είναι από ${c.transferMin}% έως ${c.transferMax}% της αξίας EFEL του παίκτη. Με αυτόματους συλλόγους ισχύουν οι δικοί τους κανόνες.</li>`:''}<li><b>Νέος manager εκτός μεταγραφικής:</b> αν αναλάβεις σύλλογο όσο η μεταγραφική είναι κλειστή, έχεις 72 ώρες να αγοράσεις ελεύθερους στη βασική τιμή, ως τους ${cfg().reserveTo||18} παίκτες.</li><li>Κάρτες χωρίς τιμή GP δεν διατίθενται στη λίγκα μέχρι να οριστεί η τιμή τους.</li></ul>`)}
  ${sec('Ανακαλύψεις (scouting)',`<ul>${academyRules()}</ul>`)}
  ${sec('8. Ενεργοποίηση κάρτας',`<ul><li>Κάθε απόκτηση ξεκινά σε <b>αναμονή ενεργοποίησης</b>. Έχεις <b>${c.activationHours||72} ώρες</b> από την ολοκλήρωση να δηλώσεις ότι έχεις την κάρτα στο eFootball.</li><li>Η μεταγραφή είναι οριστική: τα χρήματα και τα ανταλλάγματα <b>δεν επιστρέφονται</b> αν δεν αποκτήσεις την κάρτα.</li><li>Αν δεν έχεις ενεργοποιήσει τον παίκτη, δεν μπορείς να τον βάλεις στην ενδεκάδα. Επίλεξε άλλον ενεργό παίκτη από το ρόστερ σου· δεν προστίθεται αυτόματα αντικαταστάτης. Μετά την προθεσμία η ενεργοποίηση κλειδώνει μέχρι το επόμενο μεταγραφικό παράθυρο (αν κλειδώσει μέσα σε ανοιχτή μεταγραφική, ξεκλειδώνει στην επόμενη).</li><li>Ο παίκτης παραμένει στο ρόστερ σου. Όταν είναι κλειδωμένος, μπορείς να τον ενεργοποιήσεις στο επόμενο μεταγραφικό παράθυρο. Η πώληση ή αποδέσμευση ακολουθεί τους αντίστοιχους κανόνες.</li><li><b>Κάρτα χωρίς ενεργοποίηση δεν παίζει</b>, ούτε στην ενδεκάδα ούτε στον πάγκο. Αν υπάρχει στην αποστολή σου, η δήλωση και η επιβεβαίωση σκορ δεν περνούν μέχρι να την ενεργοποιήσεις ή να τη βγάλεις.</li></ul>`)}
  ${sec('Συμβόλαια και μεταγραφική περίοδος',`<ul><li>Κάθε νέα απόκτηση έρχεται με συμβόλαιο <b>${c.contractSeasons||2} σεζόν</b>. Τη λήξη τη βλέπεις στα στοιχεία κάθε παίκτη.</li><li>Στην τελευταία σεζόν του συμβολαίου μπορείς να τον <b>ανανεώσεις</b> για 1 ή 2 σεζόν, με κόστος ${c.renewPct||30}% της τιμής του ανά σεζόν.</li><li>Αν δεν ανανεωθεί, στο τέλος της σεζόν μένει <b>ελεύθερος</b> και τον διεκδικεί όποιος θέλει. Έτσι κανένας σταρ δεν μένει για πάντα σε μία ομάδα.</li><li>Η μεταγραφική περίοδος ανοίγει <b>μόνη της</b>: πριν την πρεμιέρα (${c.windowDays||1} ${(c.windowDays||1)===1?'μέρα':'μέρες'} για ελεύθερους, μετά τους γύρους του χτισίματος) και στη μέση της σεζόν, <b>${midWinText()}</b>. Η μεσοπερίοδος ανοίγει την πρώτη ${midWinDays()[0]} αφού κλείσει το 1ο μισό: όταν παιχτούν όλοι οι αγώνες managers των ${c.windowMid||7} πρώτων αγωνιστικών ή όταν φτάσει η ${(c.windowMid||7)*(c.mdEvery||2)}η μέρα, ό,τι έρθει πρώτο. Η ${(c.windowMid||7)+1}η αγωνιστική είναι η μέρα που κλείνει. Αν όλοι πατήσουν «Ολοκλήρωσα μεταγραφές», κλείνει νωρίτερα. Φαίνεται στο Ημερολόγιο.</li><li>Σε κάθε πρόταση μπορείς να κάνεις <b>αντιπρόταση</b>, και με ανθρώπους και με αυτόματους συλλόγους, έως ${c.counterRounds||4} γύρους. Προτάσεις στέλνεις <b>όλη τη σεζόν</b>. Με κλειστή μεταγραφική η συμφωνία γίνεται <b>προσυμφωνία</b> και ολοκληρώνεται αυτόματα με το άνοιγμα. Αγορές ελεύθερων και αποδεσμεύσεις γίνονται μόνο με ανοιχτή μεταγραφική.</li></ul>`)}
  ${sec('Ρυθμός λίγκας',`<ul><li>Οι ημερομηνίες του ημερολογίου είναι το <b>όριο</b>, όχι η αφετηρία: μπορείτε να παίξετε τους αγώνες σας νωρίτερα, όποτε συμφωνήσετε.</li><li>Όποιος έχει παίξει όλους τους αγώνες του ως τη μεταγραφική (μεσοπεριόδου ή τέλους σεζόν) βλέπει το κουμπί <b>«Προχώρα στη μεταγραφική»</b>. Όταν πατήσουν <b>όλοι</b> οι managers, η μεταγραφική ανοίγει αμέσως. Στο τέλος της σεζόν γίνονται πρώτα το αρχείο, τα έπαθλα και οι λήξεις συμβολαίων.</li><li>Μέσα στη μεταγραφική, όταν τελειώσεις πατάς <b>«Ολοκλήρωσα μεταγραφές»</b>. Ανοιχτή ή προσυμφωνημένη πρόταση σημαίνει ότι δεν ολοκλήρωσες. Όταν πατήσουν όλοι, η μεταγραφική κλείνει και η επόμενη αγωνιστική (ή η νέα σεζόν) ξεκινά την ίδια μέρα.</li><li>Πόσοι πάτησαν φαίνεται πάντα. Μπορείς να αναιρέσεις το πάτημά σου μέχρι να πατήσουν όλοι.</li><li>Τη στιγμή της αλλαγής, οι αγώνες των αυτόματων λιγκών και οι αγώνες με σύλλογο χωρίς manager κρίνονται με προσομοίωση από τα ρόστερ.</li><li>Αν δεν πατήσουν όλοι, ισχύουν απλώς οι ημερομηνίες. Κανείς δεν πιέζεται.</li></ul>`)}
  ${sec('9. Κόσμος EFEL',`<ul><li>Τρεις λίγκες: η <b>EFEL Premier</b> των managers και δύο αυτόματες (<b>EFEL Championship</b>, <b>Classic</b>) που παίζουν μόνες τους στις ημερομηνίες τους.</li><li><b>Υποβιβασμός:</b> η EFEL Championship είναι η δεύτερη κατηγορία της Premier. Στο τέλος κάθε σεζόν ο τελευταίος της Premier πέφτει και ο πρωταθλητής της Championship ανεβαίνει. Ο manager του τελευταίου μένει στην Premier και αναλαμβάνει τον σύλλογο που ανέβηκε, με το ρόστερ του και budget ${exactMoney(cfg().promotedBudget||200000)}· στην εκτός σεζόν παίρνει μαζί του έως 3 παίκτες του παλιού του ρόστερ στο 50% της αξίας τους. Οι κάρτες του νέου συλλόγου θέλουν ενεργοποίηση. Στην καριέρα του γράφεται υποβιβασμός και απόλυση.</li><li>Κάθε παίκτης ανήκει σε <b>έναν σύλλογο σε όλο τον κόσμο</b>. Οι αυτόματοι σύλλογοι αγοράζουν, πουλάνε και κάνουν προτάσεις με πραγματικό λόγο (τι θέση θέλουν να αναβαθμίσουν). Πληρώνουν έως ${c.npcPay||120}% της αξίας EFEL, δεν κάνουν πρόταση για παίκτη που απέκτησες πριν από λιγότερο από ${c.npcCool||21} μέρες και στέλνουν έως ${c.npcWeek||2} προτάσεις την εβδομάδα σε κάθε manager.</li><li>Αποτελέσματα αυτόματων λιγκών δεν μπαίνουν ποτέ στη βαθμολογία της ανθρώπινης.</li><li><b>Αποχωρεί ο manager, δεν διαλύεται η ομάδα:</b> ρόστερ, βαθμοί και χρήματα μένουν στον σύλλογο για τον επόμενο.</li></ul>`)}
  ${sec('Ενστάσεις και αποδεικτικά',RULE_COMPLAINTS)}
  ${sec('Επικοινωνία και ειδοποιήσεις',`<ul><li><b>Συνομιλία λίγκας:</b> όλοι οι managers σε ένα κανάλι, για να κανονίζετε αγώνες, φιλικά και ανταλλαγές. Φαίνεται ποιος είναι συνδεδεμένος και πότε μπήκε ο καθένας τελευταία φορά.</li><li><b>Ιδιωτικά μηνύματα</b> από τη σελίδα Ομάδες.</li><li><b>Ειδοποιήσεις</b> για προτάσεις, σκορ, ώρες αγώνων, φιλικά, μηνύματα, μεταγραφική και προθεσμίες ενεργοποίησης. Στο κινητό έρχονται και με κλειστή εφαρμογή, αν τις ενεργοποιήσεις από το καμπανάκι.</li><li>Στη συνομιλία ισχύουν οι κανόνες συμπεριφοράς της ενότητας 10. Η διοργάνωση μπορεί να σβήσει μηνύματα.</li></ul>`)}
  ${sec('10. Συμπεριφορά',`<ul><li>Παίζουμε τους αγώνες μας στην ώρα τους και ενημερώνουμε αν κάτι μας εμποδίζει.</li><li>Σεβασμός σε αντιπάλους και διοργάνωση. Η διοργάνωση μπορεί να διορθώσει αποτελέσματα ή να αφαιρέσει μάνατζερ που δεν συμμετέχει.</li></ul>`)}
  ${sec('11. Βραβεία σεζόν',`<ul><li><b>Χρυσή Μπάλα:</b> μετά από κάθε αγώνα μπορείς να δηλώσεις τους σκόρερ σου (προαιρετικά). Ο πρώτος σκόρερ της λίγκας στο τέλος της σεζόν παίρνει τη Χρυσή Μπάλα και ο σύλλογός του ${exactMoney(c.goldenBall||25000)}. Ισοβαθμία: το ποσό μοιράζεται.</li><li><b>Οι πιο δραστήριοι:</b> ο σύλλογος με τα περισσότερα ματς στη σεζόν (αγώνες πρωταθλήματος και φιλικά, πληρωμένα ή όχι) παίρνει ${exactMoney(c.mostPlayed||15000)}, badge, επιστροφή της συμμετοχής και δωρεάν είσοδο στο επόμενο τουρνουά. Ισοβαθμία: μοιράζεται.</li><li><b>Live:</b> αν ένας από τους δύο μεταδώσει τον αγώνα ζωντανά («Παίζω live» με το κανάλι του προφίλ), όταν ο αγώνας γίνει τελικός παίρνουν και οι δύο ${exactMoney(c.liveMatch||2000)} (φιλικό ${exactMoney(c.liveFriendly||1000)}, έως 3 φιλικά τη βδομάδα). Το link κρατιέται και η διοργάνωση μπορεί να ελέγξει το βίντεο.</li><li><b>Club legend:</b> όποιος μείνει 3 σεζόν στον ίδιο σύλλογο ή πάρει τη Χρυσή Μπάλα. Η κάρτα του αποκτά ειδική εμφάνιση και μπαίνει στο Hall of Fame.</li></ul>`)}
  ${sec('12. Levels manager',`<p>Κάθε δραστηριότητα δίνει XP (αγώνες, φιλικά, μεταγραφές, live, scouting, δηλώσεις, ρυθμός λίγκας, βοηθός), με όρια ανά βδομάδα ώστε να μη γίνεται «φάρμα». Τα levels ξεκλειδώνουν διευκολύνσεις και εμφάνιση, όχι χρήματα για αγορές.</p><ul>${Object.entries(LV_PERK).map(([k,v])=>`<li><b>Level ${k}</b> (${LV_T[k-1].toLocaleString('el-GR')} XP): ${v}</li>`).join('')}</ul><button class="lnk" data-act="help" data-id="levels">Αναλυτικά τα XP</button>`)}
  </div>`}
/* ---------- render ---------- */
function route(){return (location.hash||'#home').slice(1)}
function render(force){
  if(route().startsWith('msg:')){const u=route().slice(4);history.replaceState(null,'','#home');if(/^[0-9a-f-]{36}$/.test(u)&&S.me)setTimeout(()=>dmOpen(u),300)}
  scheduleSquadSave();
  const ae=document.activeElement;
  if(!force&&ae&&/INPUT|TEXTAREA|SELECT/.test(ae.tagName)&&$('#view').contains(ae)){S.dirty=true;return}
  S.dirty=false;
  // Preserve the live disclosure state even before the deferred toggle event fires.
  const scoutDrawer=$('#view .scout-drawer'),marketFilters=$('#view .market-filters');
  if(scoutDrawer)S.scoutOpen=scoutDrawer.open;
  if(marketFilters&&S.mf)S.mf.filters=marketFilters.open;
  const r=route();
  $('#view').dataset.route=r;
  for(const a of document.querySelectorAll('#nav a')){const current=a.hash==='#'+r||(a.hash==='#calendar'&&r==='matches')||(a.hash==='#market'&&r==='transfers');a.classList.toggle('on',current);if(current)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
  $('#navAdmin').hidden=!S.owner;
  const mt=myTeam();renderHeader();try{astSync()}catch{}
  document.documentElement.style.setProperty('--accent',mt&&/^#[0-9a-f]{6}$/i.test(mt.color||'')?mt.color:'#f6b81c');
  const incomingOfferCount=mt?S.offers.filter(o=>o.status==='open'&&o.turn===mt.id).length:0;
  const marketLink=document.querySelector('#nav a[href="#market"]');
  if(marketLink){
    if(incomingOfferCount)marketLink.dataset.badge=incomingOfferCount;
    else delete marketLink.dataset.badge;
  }
  const today=isoD(new Date()),windowToday=inWindow(today);
  /* efel-prod278 (Billy 10/12: «γίνεται ένας χαμός και χωρίς τάξη»): μία τακτική γραμμή. Ένας αγώνας = μία σειρά με αποσιωπητικά·
     δύο και πάνω = μία σύνοψη που ανοίγει λίστα (A.liveList). Μετάδοση μετρά ως live για 3 ώρες από την έναρξή της. */
  const LN=liveNowItems(),notices=[];
  if(LN.length===1){const x=LN[0];notices.push(`<button type="button" class="ln-btn${x.on?' on':''}" data-act="liveNow" data-id="${esc(x.id)}"><span class="ln-dot">${x.on?'🔴 LIVE':'Τώρα'}</span><span class="ln-tx">${x.cup?'Κύπελλο · ':x.fr?'Φιλικό · ':''}${esc(x.h)} – ${esc(x.a)}</span><span class="ln-go">›</span></button>`)}
  else if(LN.length>1){const n=LN.filter(x=>x.on).length;notices.push(`<button type="button" class="ln-btn${n?' on':''}" data-act="liveList"><span class="ln-dot">${n?'🔴 LIVE':'Τώρα'}</span><span class="ln-tx">${LN.length} αγώνες τώρα${n?` · ${n} live`:''}</span><span class="ln-go">Δες ›</span></button>`)}
  if(cfg().windowOpen&&windowToday?.to===today)notices.unshift('<span class="ln-note">Η μεταγραφική κλείνει σήμερα</span>');
  const noticeBar=$('#tick');
  if(noticeBar){
    noticeBar.innerHTML=notices.join('');
    if(noticeBar.classList.contains('league-notices'))noticeBar.hidden=!S.me||!notices.length;
  }
  if(!sb){$('#view').innerHTML='<div class="card empty">Λείπουν οι ρυθμίσεις σύνδεσης (config.js).</div>';return}
  document.body.classList.toggle('sign-in',!S.me);
  if(!S.me){$('#view').innerHTML=`<section class="signin"><div class="signin-content"><h2>eFootball<br>Evolution League</h2><p>Ανάλαβε σύλλογο, χτίσε το ρόστερ σου και παίξε στο πρωτάθλημα της EFEL.</p><button data-act="login">Σύνδεση με Google</button></div></section>`;return}
  if(!S.loaded){$('#view').innerHTML=S.loadFailed?'<section class="card empty state-error" role="alert"><p>Η λίγκα δεν φόρτωσε.</p><button data-act="retryLoad">Δοκίμασε ξανά</button></section>':'<div class="card empty state-loading" role="status">Φόρτωση λίγκας…</div>';return}
  if(r==='admin'&&!S.owner){$('#view').innerHTML='<section class="card empty">Η διαχείριση είναι διαθέσιμη στους διοργανωτές.</section>';return}
  if(!S.all.length){$('#view').innerHTML=S.owner?`<div class="card"><h2>Ας στήσουμε τον κόσμο της EFEL</h2><p class="muted">Δημιουργεί 3 λίγκες (1 ανθρώπινη, 2 αυτόματες), 24 συλλόγους, ρόστερ για τους αυτόματους και πρόγραμμα. Θέλει πρώτα να έχει φορτωθεί ο κατάλογος παικτών.</p><button data-act="setupWorld">Δημιουργία κόσμου</button></div>`:'<div class="card empty">Η λίγκα δεν έχει στηθεί ακόμα.</div>';return}
  const pages={club:vClub,paper:vPaper,more:vMore,fame:vFame,rules:vRules,calendar:vCalendar,squad:()=>{S.clubTab='xi';return vClub()},home:vHome,table:vTable,matches:vMatches,market:vMarket,teams:vTeams,transfers:vTransfers,admin:vAdmin};
  const hub = r==='calendar'||r==='matches'
    ? sectionNav(r,'match-hub','Αγώνες',[
      ['calendar','cal','Ημερολόγιο'],['matches','pitch','Αγώνες & φιλικά']
    ])
    : r==='market'||r==='transfers'
      ? sectionNav(r,'market-hub','Αγορά',[
        ['market','search','Παίκτες'],['transfers','swap','Μεταγραφές',incomingOfferCount]
      ])
      : '';
  if((isSpectator()||(S.owner&&S.all.length&&!myTeam()))&&['club','squad','transfers'].includes(r)){$('#view').innerHTML=hub+spectatorCard();return}
  const view=$('#view');
  const openPanels=new Set([...view.querySelectorAll('details[data-panel-key][open]')].map(d=>d.dataset.panelKey));
  view.innerHTML=hub+(Object.hasOwn(pages,r)?pages[r]:vHome)();
  for(const panel of view.querySelectorAll('details[data-panel-key]')){
    if(openPanels.has(panel.dataset.panelKey))panel.open=true;
  }
}

function sectionNav(current,kind,title,items){
  const links=items.map(([route,icon,label,count])=>{
    const badge=count?`<b class="hub-count" aria-hidden="true">${count}</b>`:'';
    const name=count?` aria-label="${esc(label)} · ${count} ${count===1?'πρόταση':'προτάσεις'} για απάντηση"`:'';
    return `<a href="#${route}"${current===route?' aria-current="page"':''}${name}>${ico(icon,'hub-icon')}<span>${esc(label)}</span>${badge}</a>`;
  }).join('');
  return `<section class="section-hub ${kind}"><h1>${title}</h1><nav aria-label="Προβολή ενότητας · ${title}">${links}</nav></section>`;
}

function tableHTML(full){
  const st=standings();if(!st.length)return '<p class="muted">Δεν υπάρχουν ομάδες ακόμα.</p>';
  return `${full?'<p class="standings-scroll-hint">Σύρε τον πίνακα για όλα τα στατιστικά ↔</p>':''}<div class="${full?'scroll standings-scroll':''}" ${full?'role="region" aria-label="Πίνακας βαθμολογίας, κύλιση οριζόντια" tabindex="0"':''}><table class="${full?'ft':''}"><thead><tr><th>#</th><th>Ομάδα</th><th class="num">Αγ</th>${full?'<th class="num">Ν</th><th class="num">Ι</th><th class="num">Η</th><th class="num">Γκολ</th>':''}<th class="num">ΔΓ</th><th class="num">Β</th>${full?'<th class="num" title="Βαθμοί ανά αγώνα">Β/Αγ</th><th>Φόρμα</th>':''}</tr></thead><tbody>${st.map((s,i)=>`<tr><td>${i+1}</td><td><span class="standings-team">${tdot(s.id)}${tlink(s.id)}</span></td><td class="num">${s.p}</td>${full?`<td class="num">${s.w}</td><td class="num">${s.d}</td><td class="num">${s.l}</td><td class="num">${s.gf}-${s.ga}</td>`:''}<td class="num">${s.gf-s.ga>0?'+':''}${s.gf-s.ga}</td><td class="num pts">${s.pts}${full?'':`<small class="ppg">/${s.p}</small>`}</td>${full?`<td class="num"><b>${s.p?(s.pts/s.p).toFixed(2):'—'}</b><div class="mbar"><i style="width:${s.p?s.pts/s.p/3*100:0}%"></i></div></td><td>${s.form.slice(-5).map(f=>`<span class="dot ${f}" title="${f==='W'?'Νίκη':f==='D'?'Ισοπαλία':'Ήττα'}"></span>`).join('')}</td>`:''}</tr>`).join('')}</tbody></table></div>`;
}

function newsLine(n){const P=plink,T=tlink;
  if(n.type==='relegation')return {tag:'<span class="tag n">Υποβιβασμός</span>',h:`Η ${T(n.down)} έπεσε στην Championship, η ${T(n.up)} ανεβαίνει στην Premier`,b:n.manager?`Ο manager της ${T(n.down)} απολύθηκε και αναλαμβάνει την ${T(n.up)}.`:''};
  if(n.type==='clause')return {tag:'<span class="tag t">Ρήτρα</span>',h:`Η ${T(n.to)} έσπασε τη ρήτρα του <b>${P(n.pid)}</b>`,b:`${exactMoney(n.gp)} στην ${T(n.from)} · ${n.now?'μεταγραφή τώρα':'έρχεται στο άνοιγμα της μεταγραφικής'}`};
  if(n.type==='front')return {tag:'<span class="tag t">Πρωτοσέλιδο</span>',h:`«${esc(n.text||'')}» · ${T(n.tid)}`,b:''};
  if(n.type==='rumor'){const R=!n.to&&n.stage!=='done'?{approach:`Ένας σύλλογος της λίγκας προσέγγισε τον <b>${P(n.pid)}</b>, σύμφωνα με τον Φαμπρίτσιο Ρουφιάνο. Το όνομα κρατιέται μυστικό`,rival:`Και δεύτερος σύλλογος στο κόλπο για τον <b>${P(n.pid)}</b>! Ο Ρουφιάνο μιλά για μάχη, χωρίς ονόματα`,raise:`Ανεβαίνει η προσφορά για τον <b>${P(n.pid)}</b>, γράφει ο Ρουφιάνο`}:{approach:`Εκπρόσωποι της ${T(n.to)} προσέγγισαν τον <b>${P(n.pid)}</b>, σύμφωνα με τον Φαμπρίτσιο Ρουφιάνο`,rival:`Και η ${T(n.rival)} στο κόλπο για τον <b>${P(n.pid)}</b>! Ο Ρουφιάνο μιλά για μάχη με την ${T(n.to)}`,raise:`Η ${T(n.to)} ανεβάζει την προσφορά για τον <b>${P(n.pid)}</b>, γράφει ο Ρουφιάνο`,done:`Here we go! Ο <b>${P(n.pid)}</b> στην ${T(n.to)}, επιβεβαιώνει ο Ρουφιάνο`};
    return {tag:'<span class="tag n">Φήμη</span>',h:R[n.stage]||R.approach,b:''}}
  if(n.type==='round')return {tag:'<span class="tag t">Γύρος</span>',h:`Γύρος ${n.round}: ${n.items.length} μεταγραφές${n.rej?.length?` · ${n.rej.length} παίκτες απέρριψαν`:''}`,b:n.items.slice(0,12).map(i=>`${tdot(i[0])}${T(i[0])} → <b>${P(i[1])}</b> ${exactMoney(i[2])}${i[3]>1?` <span class="muted small">(${i[3]} προσφορές)</span>`:''}`).join('<br>')+(n.items.length>12?`<br><span class="muted">και άλλες ${n.items.length-12}</span>`:'')};
  if(n.type==='result')return {tag:'<span class="tag r">Αποτέλεσμα</span>',h:`${T(n.home)} ${n.hs}-${n.as} ${T(n.away)}`,b:`${n.md}η αγωνιστική`+(n.pay?Object.entries(n.pay).map(([t,v])=>` · ${tname(t)} +${exactMoney(v)}`).join(''):'')};
  if(n.type==='prizes')return {tag:'<span class="tag t">Έπαθλα</span>',h:`Απονομή επάθλων: πρωταθλήτρια η ${T(n.items[0]?.[0])}`,b:n.items.map(i=>`${i[2]}. ${T(i[0])} +${exactMoney(i[1])}`).join('<br>')};
  if(n.type==='transfer')return {tag:'<span class="tag t">Μεταγραφή</span>',h:`${P(n.pid)} από ${T(n.from)} σε ${T(n.to)}`,b:[n.gp?exactMoney(n.gp):'',n.swap?`ανταλλαγή με ${P(n.swap)}`:''].filter(Boolean).join(' + ')+(S.disc?.[n.pid]&&String(S.disc[n.pid])===String(n.from)?` <span class="muted small">· ανακάλυψη της ${T(n.from)}</span>`:'')};
  if(n.type==='agreed')return {tag:'<span class="tag t">Προσυμφωνία</span>',h:`${P(n.pid)}: συμφωνία ${T(n.from)} και ${T(n.to)}`,b:[n.gp?exactMoney(n.gp):'',n.swap?`ανταλλαγή με ${P(n.swap)}`:''].filter(Boolean).join(' + ')+' · ολοκληρώνεται με το άνοιγμα της μεταγραφικής'};
  if(n.type==='buy'&&n.academy)return {tag:'<span class="tag t">Ανακάλυψη</span>',h:`Ο ${P(n.pid)} έρχεται από το εξωτερικό στη ${T(n.tid)}, που τον ανακάλυψε`,b:exactMoney(n.price)};
  if(n.type==='buy')return {tag:'<span class="tag t">Αγορά</span>',h:`${T(n.tid)} αγόρασε τον ${P(n.pid)}`,b:exactMoney(n.price)+' από τους ελεύθερους'};
  if(n.type==='renew')return {tag:'<span class="tag t">Ανανέωση</span>',h:`${T(n.tid)}: ανανέωση για τον ${P(n.pid)}`,b:`ως τη σεζόν ${n.until} · ${exactMoney(n.cost)}`};
  if(n.type==='contract_end')return {tag:'<span class="tag n">Λήξη συμβολαίου</span>',h:`Ο ${P(n.pid)} έμεινε ελεύθερος`,b:`Έληξε το συμβόλαιό του με την ${T(n.tid)}. Μπορεί να τον διεκδικήσει όποιος θέλει.`};
  if(n.type==='release')return {tag:'<span class="tag">Αποδέσμευση</span>',h:`${T(n.tid)} αποδέσμευσε τον ${P(n.pid)}`,b:'Επιστροφή '+exactMoney(n.refund)};
  return {tag:'<span class="tag n">Ανακοίνωση</span>',h:esc(n.text),b:n.by==='admin'?`— ${esc(S.names[n.user]||'Διοργανωτής')} · Διοργανωτής`:n.by==='efel'?'— EFEL':''};
}
function lineup(mt){const L=getLU(mt),slots=FORM[L.f];
  return `<div class="pitch faces">${slots.map(([pos0,x,y],i)=>{const pos=slotPos(L,i);const p=L.xi[i]?pl(L.xi[i]):null;return p?`<button class="pf" style="left:${x}%;top:${y}%" data-act="pinfo" data-id="${esc(p.id)}" title="${esc(p.name)} · ${esc(p.pos)} ${p.efhubBase??p.ovr}">${faceImg(p,40)}<b>${p.efhubBase??p.ovr}</b><span>${esc(p.name.split(' ').slice(-1)[0])}</span></button>`:`<a class="pf e" href="#squad" style="left:${x}%;top:${y}%" aria-label="Κενή θέση ${pos}"><i>+</i><span>${pos}</span></a>`}).join('')}</div>`}
/* prod115: Hall of Fame — πρωταθλητές, Χρυσές Μπάλες, πιο δραστήριοι, club legends (🎨 ChatGPT: ειδικός σχεδιασμός) */
function vFame(){const hl=S.leagues.find(l=>l.kind==='human')?.id,champs=(S.archive||[]).filter(a=>a.position===1&&String(a.league_id)===String(hl)).sort((a,b)=>b.season_no-a.season_no);
  const A=k=>(S.awards||[]).filter(a=>a.kind===k),L=(S.legends||[]).slice().sort((a,b)=>b.season_no-a.season_no);
  const sec=(t,body,empty)=>`<section class="card fame-sec"><h2>${t}</h2>${body||`<p class="small muted">${empty}</p>`}</section>`;
  return `<section class="card fame-head"><h2>Hall of Fame</h2><p class="small muted">Οι πρωταθλητές, οι σκόρερ και οι θρύλοι της EFEL. Γράφεται μόνο από όσα έγιναν στο γήπεδο.</p></section>
   ${sec('🏆 Πρωταθλητές',champs.map(a=>`<div class="fame-row">${crest(team(sid(a.club_id)),34)}<div><b>Σεζόν ${a.season_no}</b> · ${tlink(sid(a.club_id))}<small>${a.manager_id&&S.names[a.manager_id]?esc(S.names[a.manager_id])+' · ':''}${a.points} βαθμοί</small></div></div>`).join(''),'Η πρώτη σεζόν δεν έχει τελειώσει ακόμα.')}
   ${sec('⚽ Χρυσές Μπάλες',A('golden_ball').map(a=>`<div class="fame-row">${efelCard(spid(a.player_id),70)}<div><b>Σεζόν ${a.season_no}</b> · ${esc(pl(spid(a.player_id)).name)}<small>${tlink(sid(a.club_id))} · ${a.value} γκολ</small></div></div>`).join(''),'Κανένας νικητής ακόμα. Δηλώστε τους σκόρερ μετά από κάθε αγώνα.')}
   ${sec('🔥 Οι πιο δραστήριοι',A('most_played').map(a=>`<div class="fame-row">${crest(team(sid(a.club_id)),34)}<div><b>Σεζόν ${a.season_no}</b> · ${a.manager_id?esc(S.names[a.manager_id]||'Manager'):tlink(sid(a.club_id))}<small>${tlink(sid(a.club_id))} · ${a.value} ματς</small></div></div>`).join(''),'Θα βραβευτεί όποιος παίξει τα περισσότερα ματς (αγώνες και φιλικά) στη σεζόν.')}
   ${sec('⬇️ Υποβιβασμοί',S.news.filter(n=>n.type==='relegation').map(n=>`<div class="fame-row">${crest(team(n.down),34)}<div><b>Σεζόν ${n.season}</b> · ${tlink(n.down)}<small>${n.manager?esc(S.names[n.manager]||'Manager')+' · απόλυση · ':''}ανέβηκε η ${tname(n.up)}</small></div></div>`).join(''),'Κανένας υποβιβασμός ακόμα.')}
   ${sec('🎖️ Θρύλοι της EFEL (level 10)',Object.entries(S.levels||{}).filter(([u,v])=>v.level>=10&&!isAdm(u)).map(([u,v])=>`<div class="fame-row">${avatar(u,34)}<div><b>${esc(S.names[u]||'Manager')}</b><small>${v.xp.toLocaleString('el-GR')} XP</small></div></div>`).join(''),'Κανένας manager δεν έχει φτάσει ακόμα στο level 10.')}
   ${sec('📈 Levels managers',Object.entries(S.levels||{}).filter(([u])=>!isAdm(u)).sort((a,b)=>b[1].xp-a[1].xp).slice(0,10).map(([u,v],i)=>`<div class="fame-row">${avatar(u,34)}<div><b>${i+1}. ${esc(S.names[u]||'Manager')}</b><small>Level ${v.level} · ${v.xp.toLocaleString('el-GR')} XP</small></div></div>`).join(''),'Τα XP μαζεύονται από αγώνες, φιλικά, μεταγραφές και κάθε δραστηριότητα στη λίγκα.')}
   ${sec('⭐ Club legends',L.length?`<div class="fame-legends">${L.map(l=>`<div class="fame-legend">${efelCard(spid(l.player_id),110)}<small>${tlink(sid(l.club_id))} · ${l.reason==='golden_ball'?'Χρυσή Μπάλα':'3 σεζόν'} (${l.season_no})</small></div>`).join('')}</div>`:'','Legend γίνεται όποιος μείνει 3 σεζόν στον ίδιο σύλλογο ή πάρει τη Χρυσή Μπάλα.')}`}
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
  // prod111: «Περισσότερα» = μόνο ό,τι δεν υπάρχει στην κάτω μπάρα (Αρχική, Η ομάδα μου, Αγώνες, Αγορά)
  return `<section class="card menu-directory"><h2>Περισσότερα</h2>${group('Λίγκα',[link('paper','Ειδήσεις της λίγκας'),link('table','Κατάταξη πρωταθλημάτων'),link('teams','Σύλλογοι και προπονητές'),'<a class="morebtn" href="#fame">'+IC.star+'<span>Hall of Fame</span><small>Πρωταθλητές, Χρυσές Μπάλες, θρύλοι</small></a>',link('rules','Κανόνες διοργάνωσης')])}
    ${group('Ο σύλλογός μου',[
      myTeam()?'<button class="morebtn" data-act="gpinfo">'+IC.coins+'<span>Οικονομικά</span><small>Έσοδα και δεσμεύσεις</small></button>':'',
      '<button class="morebtn" data-act="inbox">'+IC.mail+'<span>Μηνύματα</span><small>Συνομιλίες προπονητών</small></button>',
      `<button class="morebtn" data-act="mgr" data-id="${esc(S.me)}">${avatar(S.me,24)}<span>Καρτέλα προπονητή</span></button>`,
      S.me?'<button class="morebtn" data-act="fbNew">'+IC.mail+'<span>Αναφορά προβλήματος</span><small>Πηγαίνει κατευθείαν στη διοργάνωση</small></button>':'',
      link('admin','Εργαλεία διαχειριστή')])}
    <details class="menu-settings"><summary>Ρυθμίσεις λογαριασμού</summary><div class="moregrid">${[
      `<button class="morebtn" data-act="profile">${IC.user}<span>Επεξεργασία προφίλ</span></button>`,
      '<button class="morebtn" data-act="installInfo">'+IC.chev+'<span>Εγκατάσταση EFEL</span><small>Προσθήκη στην αρχική οθόνη</small></button>',
      '<button class="morebtn" data-act="logout">'+IC.chev+'<span>Αποσύνδεση</span></button>',
      myTeam()?`<button class="morebtn danger" data-act="leaveAsk">${IC.user}<span>Αποχώρηση από τη ${esc(myTeam().name)}</span><small>Γίνεσαι θεατής· ο σύλλογος μένει στη λίγκα</small></button>`:''].join('')}</div></details></section>`;
}
function vTable(){return leagueBar()+`<section class="card"><h2>Βαθμολογία</h2><div class="small muted" style="margin-bottom:10px">Νίκη 3, ισοπαλία 1. Ισοβαθμία: διαφορά τερμάτων, μετά γκολ υπέρ. Μετράνε μόνο επιβεβαιωμένα αποτελέσματα.${isAutoLg()?' Οι αγώνες αυτής της λίγκας προσομοιώνονται και δεν αναμειγνύονται με την ανθρώπινη.':''}</div>${tableHTML(true)}</section>`+archiveHTML()}

function vMatches(){
  if(!S.matches.length)return leagueBar()+`<section class="card empty">${cfg().phase==='offseason'?'Η σεζόν ολοκληρώθηκε. Το πρόγραμμα της νέας σεζόν βγαίνει μόλις την ξεκινήσει η διοργάνωση.':'Το πρόγραμμα δεν έχει βγει ακόμα. Θα το βγάλει ο διαχειριστής όταν κλείσει το χτίσιμο των ομάδων.'}</section>`;
  const mds=[...new Set(S.matches.map(m=>m.md))].sort((a,b)=>a-b);
  if(!mds.includes(S.md))S.md=(S.matches.filter(m=>m.status!=='final').sort((a,b)=>a.md-b.md)[0]||{md:mds[0]}).md;
  const mt=myTeam();
  const list=S.matches.filter(m=>m.md===S.md).map(m=>{
    const mineSide=mt&&(m.home===mt.id||m.away===mt.id);
    let sc='–',act='';
    if(m.status==='final')sc=`${m.hs} - ${m.as}`;
    else if(m.status==='reported'){sc=`${m.hs} - ${m.as}`;
      if(mineSide&&m.by!==mt.id)act=`<span class="small muted">Το δήλωσε η ${tname(m.by)}. Είναι σωστό;</span><button data-act="confirm" data-id="${m.id}">Επιβεβαίωση</button><button class="ghost" data-act="dispute" data-id="${m.id}">Λάθος</button>`;
      else act=`<span class="small muted">Περιμένει επιβεβαίωση από τον αντίπαλο</span>${mineSide&&m.by===mt.id?`<button class="ghost" data-act="editScore" data-id="${m.id}">Διόρθωση σκορ</button>`:''}`;
      if(S.owner)act+=`<button class="ghost" data-act="confirm" data-id="${m.id}">Επικύρωση (admin)</button>`;}
    if(m.status==='disputed')act=`<span class="tag n">Υπό διαφωνία</span> `;
    const msk=mineSide&&m.status!=='final'?mState(m,mt).k:'',noMgr=msk==='league'||msk==='pre';
    const hb=m.status!=='final'?halfBlock(m):null;
    if(noMgr&&!S.owner)act+=msk==='pre'?`<span class="tag">Ξεκινά με τη σεζόν</span>`:hb?.h===1?`<span class="tag n" title="${esc(hb.txt)}">Τον κρίνει η διοργάνωση</span>`:`<span class="tag n" title="Σκορ δηλώνεται μόνο με σύλλογο που έχει manager">Χωρίς manager · τον κρίνει η λίγκα</span>`;
    if(mineSide&&!noMgr&&hb?.h===2&&!S.owner)act+=`<span class="tag" title="${esc(hb.txt)}">2ο μισό · σκορ μετά τη μεταγραφική</span>`;
    if((m.status==='open'||m.status==='disputed')&&((mineSide&&!noMgr&&!halfBlock(m))||(S.owner&&!isAutoLg()))){sc=`${stepper('hs_'+m.id,'Γκολ γηπεδούχου')}<span class="sep">-</span>${stepper('as_'+m.id,'Γκολ φιλοξενούμενου')}`;act+=`<label class="proofbtn" title="Screenshot τελικού σκορ"><input type="file" id="pr_${m.id}" accept="image/png,image/jpeg,image/webp" hidden><span>📷 Screenshot <b>*</b></span></label><button data-act="report" data-id="${m.id}">Δήλωση σκορ</button>`}
    if(mineSide&&!noMgr&&(m.status==='open'||m.status==='disputed')&&squadWarn(mt))act=`<p class="sq-warn" role="alert">${squadWarn(mt)} <a href="#market">Άνοιξε την Αγορά</a></p>`+act;
    if(mineSide&&!noMgr&&m.status!=='final')act+=timeUI(m,mt);
    /* efel-prod283 (Billy 11/12): το «Παίζω live» υπήρχε μόνο μέσα στην Καρτέλα του αγώνα πρωταθλήματος και δεν το έβρισκε κανείς. Μπαίνει και στην κάρτα, όπως στα φιλικά. */
    if(!noMgr&&m.status!=='final'&&!m.sim)act+=liveBox('m',m.id,false,mineSide);
    if(m.sim&&m.status==='final')act+='<span class="small muted">Προσομοίωση</span>';
    if(m.decided)act+=`<span class="tag n" title="${m.decided.startsWith('overdue')||m.decided==='auto_confirm'?'Αποφασίστηκε μετά την προθεσμία δήλωσης':'Ο ένας σύλλογος δεν είχε manager'}">${({sim:'Προσομοίωση (χωρίς manager)',auto_confirm:'Επικύρωση μετά την προθεσμία',overdue_sim:'Προσομοίωση (εκπρόθεσμος)',overdue_walkover:'Κατακύρωση (δεν απάντησε)'})[m.decided]||'Κατακύρωση'}</span>`;
    if(m.status!=='final'&&!isAutoLg()&&isOverdue(m))act+=`<span class="tag n" title="Πέρασε η προθεσμία δήλωσης σκορ">Εκπρόθεσμος</span>`;
    if(m.status==='final'&&!m.sim)act+=`<button class="ghost" data-act="shareRes" data-id="${m.id}" title="Κοινοποίηση">📤</button>`;
    if(m.proof)act+=`<a class="small" href="${esc(m.proof)}" target="_blank" rel="noopener">📷</a>`;
    if(S.owner&&m.status==='final'&&!m.sim)act=`<button class="ghost" data-act="reopen" data-id="${m.id}">Άνοιγμα ξανά</button>`;
    return `${derbyTag(m)}<div class="match ${isLive(m)?'live':''}" id="mrow_${esc(m.id)}"><div class="h">${tlink(m.home)} ${crest(team(m.home),42)}</div><div class="score">${sc}</div><div class="a">${crest(team(m.away),42)}${tlink(m.away)}</div><div class="mact">${act}<button class="ghost" data-act="mcard" data-id="${m.id}">Καρτέλα</button></div></div>`}).join('');
  return leagueBar()+(S.pace?.stage?.startsWith('play')?paceCard():'')+`<section class="card"><h2>Αγώνες <button class="lnk" data-act="help" data-id="score" style="font-size:14px">Πώς δηλώνω σκορ</button></h2><div class="opp-pick"><p class="small"><b>Μπορείς να παίξεις οποιονδήποτε διαθέσιμο αγώνα, χωρίς υποχρεωτική σειρά αγωνιστικών.</b></p>${mt&&!isAutoLg()?oppPick(mt):''}</div><p class="small muted">Συμφωνήστε ώρα, παίξτε στο eFootball, ένας δηλώνει το σκορ και ο αντίπαλος το επιβεβαιώνει. Κρατήστε screenshot του τελικού σκορ.</p>${mt&&!isAutoLg()?`<div class="panel" id="needYou"><b>${S.mOpp&&team(S.mOpp)?'Αγώνες με '+tname(S.mOpp):'Χρειάζονται εσένα'}</b>${myPending()}</div>`:''}<div class="mds">${mds.map(d=>`<button class="${d===S.md?'':'ghost'}" data-act="md" data-md="${d}">${d}η<small>${fmtShort(mdDate(d))}</small></button>`).join('')}</div>${list}</section>`;
}

function myBids(){const mt=myTeam();return mt?S.bids.filter(b=>b.round===cfg().round&&b.tid===mt.id):[]}
const POSL=["GK", "CB", "LB", "RB", "DMF", "CMF", "AMF", "LMF", "RMF", "LWF", "RWF", "SS", "CF"];
function pager(total,offset,size,action){
  if(total<=size)return '';
  const L=Math.floor((total-1)/size)*size;
  return `<div class="pager" aria-label="Σελιδοποίηση"><button class="ghost pg-edge" data-act="${action}" data-id="0" ${offset?'':'disabled'} aria-label="Πρώτη σελίδα" title="Πρώτη σελίδα">«</button><button class="ghost" data-act="${action}" data-id="${offset-size}" ${offset?'':'disabled'}>Προηγούμενη</button><span aria-live="polite">${offset+1}–${Math.min(total,offset+size)} / ${total.toLocaleString('el-GR')}</span><button class="ghost" data-act="${action}" data-id="${offset+size}" ${offset+size<total?'':'disabled'}>Επόμενη</button><button class="ghost pg-edge" data-act="${action}" data-id="${L}" ${offset<L?'':'disabled'} aria-label="Τελευταία σελίδα" title="Τελευταία σελίδα">»</button></div>`;
}
function pageResults(filter,offset,selector){
  filter.offset=Math.max(0,Number(offset)||0);
  render(true);
  $(selector)?.scrollIntoView({block:'center'});
  $(selector)?.focus({preventScroll:true});
}
/* prod141: ένα κουμπί απόκτησης για κάρτα παίκτη και λίστα παρακολούθησης (Billy 2/12) */
function acqBtn(pid,cls){const mt=myTeam(),p=pl(pid),o=ownerOf(pid),c=cfg();if(!mt||(o&&o.id===mt.id))return '';
  if(!o){if(c.biddingOpen){const ex=myBids().find(b=>b.pid===pid);return `<button class="${cls||''}" data-act="bidAsk" data-id="${esc(pid)}">${ex?'Αλλαγή προσφοράς':'Προσφορά'}</button>`}
    if(c.phase==='season'&&buyOpen()&&Number(p.gp)>0)return `<button class="${cls||''}" data-act="buy" data-id="${esc(pid)}">Αγορά</button>`;return ''}
  if(['season','offseason'].includes(c.phase))return `<button class="${cls||''} ghost" data-act="offer" data-id="${esc(pid)}">Πρόταση</button>`;return ''}
function mktCan(bidMode,open,draft){if(!myTeam())return 'Βλέπεις ως θεατής.';
  if(bidMode)return open?'Τώρα: κρυφή προσφορά σε ελεύθερους παίκτες.':draft?'Τώρα: δεν τρέχει γύρος. Βάλε παίκτες στη λίστα παρακολούθησης· ο επόμενος γύρος ανοίγει από τη διοργάνωση.':'Τώρα: πρόταση σε σύλλογο.';
  if(open)return 'Τώρα: αγορά ελεύθερων στη βασική τιμή και πρόταση σε σύλλογο.';
  return 'Τώρα: πρόταση σε σύλλογο. Αν συμφωνήσετε, γίνεται προσυμφωνία και ο παίκτης έρχεται στο άνοιγμα της μεταγραφικής.'}
function vMarket(){
  const mt=myTeam(),draft=cfg().phase!=='season',bidMode=draft||!!cfg().biddingOpen,open=bidMode?!!cfg().biddingOpen:buyOpen();
  const f=S.mf,q=searchName(f.q);

  const free=S.fin?.free??mt?.budget??Infinity,n=v=>v===''||v==null?null:+v;
  const pmin=n(f.pmin),pmax=n(f.pmax),omin=n(f.omin),omax=n(f.omax);
  const advancedFilters=[
    f.g&&GNAME[f.g],f.pos,
    pmin!=null&&`Τιμή ≥ ${pmin.toLocaleString('el-GR')} εκατ. €`,
    pmax!=null&&`Τιμή ≤ ${pmax.toLocaleString('el-GR')} εκατ. €`,
    omin!=null&&`OVR ≥ ${omin}`,omax!=null&&`OVR ≤ ${omax}`,f.nat,...(f.skills||[])
  ].filter(Boolean);
  const PXD=loadPX(),hasPX=Object.keys(PXD).length>0;
  const SL=shortSet();let rows=S.cat.filter(p=>{const o=ownerOf(p.id);
    if(!o&&!p.disc&&p.ovr<(cfg().minOvr||0)&&!SL.has(p.id)&&!S.bids.some(b=>b.pid===p.id))return false;
    if(!o&&!p.disc&&!(Number(p.gp)>0))return false;
    if((CATALOGUE_ALIASES[p.id]||p.marketAlternative)&&!o&&!SL.has(p.id)&&!S.bids.some(b=>b.pid===p.id))return false;
    if(q&&!p.search.includes(q))return false;
    if(f.g&&grp(p.pos)!==f.g)return false;if(f.pos&&p.pos!==f.pos)return false;
    if(f.tier&&tierKey(p.price)!==f.tier)return false;
    if(pmin!=null&&euros(p.price)<pmin*1e6)return false;if(pmax!=null&&euros(p.price)>pmax*1e6)return false;
    if(omin!=null&&(p.efhubBase??p.ovr)<omin)return false;if(omax!=null&&(p.efhubBase??p.ovr)>omax)return false;
    if(f.nat&&PXD[p.id]?.n!==f.nat)return false;if(f.skills?.length&&!f.skills.every(k=>PXD[p.id]?.s?.includes(k)))return false;
    if(f.av==='short'&&!SL.has(p.id))return false;if(f.av==='free'&&o)return false;if(f.av==='human'&&!(o&&!o.is_auto))return false;if(f.av==='auto'&&!(o&&o.is_auto))return false;if(f.av==='mine'&&!(o&&mt&&o.id===mt.id))return false;
    if(f.afford&&!o&&p.price>free)return false;return true});
  const so={ovr:(a,b)=>(b.efhubBase??b.ovr)-(a.efhubBase??a.ovr)||b.price-a.price,pdesc:(a,b)=>b.price-a.price||b.ovr-a.ovr,pasc:(a,b)=>a.price-b.price||b.ovr-a.ovr,value:(a,b)=>(b.ovr/b.price)-(a.ovr/a.price)||b.ovr-a.ovr,name:(a,b)=>a.name.localeCompare(b.name)}[f.sort]||null;
  if(so)rows=rows.sort(so);
  const offset=Math.min(f.offset||0,Math.max(0,Math.ceil(rows.length/60)-1)*60);
  const shown=rows.slice(offset,offset+60);
  const mb=myBids(),committed=mb.reduce((s,b)=>s+b.amt,0);
  const status=bidMode
    ? (open?`Γύρος ${cfg().round} ανοιχτός`:'Κλειστός γύρος προσφορών')
    : (open?(!cfg().windowOpen&&lateUntil()?'Ειδική περίοδος νέου manager':'Ανοιχτή μεταγραφική'):'Κλειστή μεταγραφική');
  const detail=bidMode?(open&&cfg().deadline?`Κλείνει ${cfg().deadline}`:''):(!cfg().windowOpen&&lateUntil()?`Αγορές ελεύθερων ως ${fmtDT(lateUntil())}, έως ${cfg().reserveTo||18} παίκτες`:windowText());
  const rules=bidMode
    ? `<p>Η προσφορά σου παραμένει κρυφή. Μπορείς να κάνεις έως ${cfg().bidsPerRound||8} προσφορές ανά γύρο. Κερδίζει η υψηλότερη έγκυρη προσφορά.</p><p>Σε ισοπαλία προηγείται όποιος έχει ξοδέψει λιγότερα. Αν έχουν ξοδέψει τα ίδια, ο παίκτης απορρίπτει. Χρεώνεσαι μόνο αν αποκτήσεις τον παίκτη. Οι προσφορές και το απόθεμα επηρεάζουν το διαθέσιμο budget.</p>`
    : '<p>Όσο η μεταγραφική είναι ανοιχτή, αγοράζεις ελεύθερους στη βασική τιμή. Για παίκτη άλλου συλλόγου μπορείς να στείλεις πρόταση όλη τη σεζόν. Αν συμφωνήσετε με κλειστή μεταγραφική, καταχωρείται προσυμφωνία.</p>';
  const head=`<div class="market-status">${ico(open?'unlock':'lock')}<div><b>${status}</b>${detail&&!['Ανοιχτή','Κλειστή'].includes(detail)?`<small>${esc(detail)}</small>`:''}
    <small class="mk-can">${mktCan(bidMode,open,draft)}</small>${bidMode&&!draft?`<small>Μεταγραφική: ${esc(windowText())}</small>`:''}</div>
    ${helpBubble(bidMode?'Κρυφές προσφορές':'Πώς λειτουργεί η μεταγραφική',rules,null,true)}</div>`;
  const bsim=bidSim(mt,mb),bidsBox=bidMode&&mt?`<div class="panel"><b>Οι προσφορές σου στον γύρο ${cfg().round} (${mb.length}/${bidLimit()})</b><div class="kv bid-money"><div>Budget συλλόγου<b>${exactMoney(mt.budget)}</b></div><div>Σε αυτές τις προσφορές<b>${exactMoney(committed)}</b></div><div>Απόθεμα ρόστερ <button class="qm" data-act="help" data-id="reserve" aria-label="Τι είναι">?</button><b>${exactMoney(S.fin?.reserve||0)}</b></div><div>Διαθέσιμα για νέα προσφορά<b>${exactMoney(S.fin?.free??mt.budget)}</b></div></div><p class="small muted" style="margin:4px 0">Χρεώνεσαι μόνο για όσους κερδίσεις, στο κλείσιμο του γύρου.</p>${mb.length?bsim.html:''}${mb.length?mb.map(b=>`<div class="row" style="justify-content:space-between"><span><span class="pos ${grp(pl(b.pid).pos)}">${esc(pl(b.pid).pos)}</span> ${esc(pl(b.pid).name)} · <b>${exactMoney(b.amt)}</b>${bsim.bad.has(b.pid)?' <span class="tag n" title="Αν κερδίσεις όλες τις μεγαλύτερες, αυτή δεν θα μετρήσει λόγω αποθέματος">⚠ κινδυνεύει</span>':''}</span>${open?`<button class="ghost" data-act="unbid" data-id="${b.id}">Ακύρωση</button>`:''}</div>`).join(''):'<span class="muted small">Καμία προσφορά ακόμα.</span>'}</div>`:'';
  const rowsH=f.view==='cards'?'':shown.map(p=>{const o=ownerOf(p.id),mine=mt&&o&&o.id===mt.id;let a='';
    if(mt&&open){
      if(bidMode&&!o){const ex=mb.find(b=>b.pid===p.id);a=`${euroInput('bid_'+p.id,ex?ex.amt:p.price,p.price)}<button data-act="bid" data-id="${p.id}">${ex?'Αλλαγή':'Προσφορά'}</button>`}
      else if(!bidMode&&!o)a=`<button data-act="buy" data-id="${p.id}">Αγορά</button>`;
      }
    if(mt&&!draft&&o&&!mine)a+=`<button class="ghost" data-act="offer" data-id="${p.id}">Πρόταση</button>`;
    return `<tr><td><span class="pos ${grp(p.pos)}">${esc(p.pos)}</span></td><td>${starBtn(p.id)}${cardImg(p,26,'thumb')}${plink(p.id)}</td><td class="num">${p.efhubBase??p.ovr}</td><td class="num">${leagueMoney(p.price)} ${tierTag(p.price)}</td><td>${o?`${tdot(o.id)}${tname(o.id)}`:'<span class="muted">Ελεύθερος</span>'}</td><td><div class="row">${a}</div></td></tr>`}).join('');
  return (S.pace?.stage&&!S.pace.stage.startsWith('play')?paceCard():'')+`<section class="card"><div class="context-heading market-help-heading"><h2>Αγορά παικτών<button class="hbtn" data-act="help" data-id="tiers">? Τιμές</button><button class="hbtn" data-act="help" data-id="window">? Μεταγραφική</button></h2></div>${head}${bidsBox}${shortPanel()}
  <div class="filters">
   <div class="msearch-row"><input type="search" id="fq" enterkeyhint="search" placeholder="Όνομα παίκτη" value="${esc(f.q)}" aria-label="Όνομα παίκτη"><button data-act="fsearch" class="msearch${S.mfPending?' pending':''}">Αναζήτηση</button></div>
   <div class="fchips">${[['','Όλες οι κατηγορίες'],...TIERS.map(t=>[t[0],t[1]])].map(([k,l])=>`<button class="fchip ${f.tier===k?'on':''} ${k?'t-'+k:''}" data-act="ftier" data-id="${k}">${l}</button>`).join('')}</div>
   <details class="market-filters" ${f.filters?'open':''}>
    <summary>Φίλτρα θέσης, τιμής και OVR${advancedFilters.length?`<span class="market-filter-summary">${advancedFilters.map(filter=>`<span>${esc(filter)}</span>`).join('')}</span>`:''}</summary>
   <div class="fgrid">
    <label>Ζώνη<select id="fg"><option value="">Όλες</option>${Object.keys(GNAME).map(g=>`<option value="${g}" ${f.g===g?'selected':''}>${GNAME[g]}</option>`).join('')}</select></label>
    <label>Θέση<select id="fpos"><option value="">Όλες</option>${POSL.map(x=>`<option ${f.pos===x?'selected':''}>${x}</option>`).join('')}</select></label>
    <label>Τιμή από (εκατ. €)<input id="fpmin" type="number" min="0" step="0.1" value="${esc(f.pmin)}" placeholder="π.χ. 20"></label>
    <label>έως (εκατ. €)<input id="fpmax" type="number" min="0" step="0.1" value="${esc(f.pmax)}" placeholder="π.χ. 80"></label>
    <label>OVR από<input id="fomin" type="number" min="40" max="99" value="${esc(f.omin)}" placeholder="π.χ. 75"></label>
    <label>έως<input id="fomax" type="number" min="40" max="99" value="${esc(f.omax)}"></label>
    ${hasPX?`<label>Εθνικότητα<select id="fnat"><option value="">Όλες</option>${pxNations().map(x=>`<option value="${esc(x)}" ${f.nat===x?'selected':''}>${esc(x)}</option>`).join('')}</select></label>`:''}
   </div>
   ${hasPX&&pxSkills().length?`<div class="fskills"><div class="small"><b>Skills</b> · διάλεξε ένα ή περισσότερα· βγαίνουν παίκτες που τα έχουν όλα${(f.skills||[]).length?` · <button class="lnk" data-act="fskill" data-id="">καθαρισμός</button>`:''}</div><div class="fchips">${pxSkills().map(k=>`<button class="fchip ${(f.skills||[]).includes(k)?'on':''}" aria-pressed="${(f.skills||[]).includes(k)}" data-act="fskill" data-id="${esc(k)}">${esc(k)}</button>`).join('')}</div><p class="small muted" style="margin:4px 0 0">Εθνικότητα και skills προέρχονται από το pesdb και μπορεί να έχουν λάθη. Έλεγξε την κάρτα στο παιχνίδι πριν κάνεις προσφορά.</p></div>`:''}
   </details>
   <div class="fgrid market-sort">
    <label>Διαθεσιμότητα<select id="fav">${[['free','Μόνο ελεύθεροι'],['all','Όλοι'],['short','★ Λίστα παρακολούθησης'],['human','Σε managers'],['auto','Σε αυτόματους συλλόγους'],['mine','Οι δικοί μου']].map(([v,l])=>`<option value="${v}" ${f.av===v?'selected':''}>${l}</option>`).join('')}</select></label>
    <label>Ταξινόμηση<select id="fsort">${[['ovr','OVR ↓'],['pdesc','Τιμή ↓'],['pasc','Τιμή ↑'],['value','Αξία για τα λεφτά'],['name','Όνομα']].map(([v,l])=>`<option value="${v}" ${f.sort===v?'selected':''}>${l}</option>`).join('')}</select></label>
   </div>
   <div class="row" style="justify-content:space-between">${mt?`<label class="small"><input type="checkbox" id="faff" ${f.afford?'checked':''}> Μόνο όσοι χωράνε στο διαθέσιμο budget μου (${exactMoney(free)})</label>`:'<span></span>'}
    <span class="row" style="gap:6px"><button class="ghost sm ${f.view==='list'?'on':''}" aria-pressed="${f.view==='list'}" data-act="fview" data-id="list">Λίστα</button><button class="ghost sm ${f.view==='cards'?'on':''}" aria-pressed="${f.view==='cards'}" data-act="fview" data-id="cards">Κάρτες</button><button class="ghost sm" data-act="freset">Καθαρισμός</button><button class="sm msearch${S.mfPending?' pending':''}" data-act="fsearch">Αναζήτηση</button></span></div>
  </div>
  <div id="mres"></div>${S.cat.length?`${pager(rows.length,offset,60,'fpage')}<p class="small muted">${rows.length.toLocaleString('el-GR')} παίκτες${rows.length>shown.length?` · βλέπεις ${offset+1}–${offset+shown.length}`:''}. Οι προσφορές καταχωρίζονται σε ευρώ, ανά 1.000 €. 1 GP = 1.000 €.</p>${!rows.length?'<div class="market-empty" role="status"><b>Δεν βρέθηκαν παίκτες</b><span>Δοκίμασε διαφορετική αναζήτηση ή καθάρισε τα φίλτρα.</span><button class="ghost" data-act="freset">Καθαρισμός φίλτρων</button></div>':f.view==='cards'?`<div class="cgrid">${shown.map(p=>`<div class="cwrap"><button class="cbtn" data-act="pinfo" data-id="${esc(p.id)}" aria-label="${esc(p.name)}">${efelCard(p.id,150)}</button>${starBtn(p.id)}</div>`).join('')}</div>`:`<table class="mk"><thead><tr><th>Θέση</th><th>Παίκτης</th><th class="num">OVR</th><th class="num">Αξία EFEL</th><th>Ομάδα</th><th></th></tr></thead><tbody>${rowsH}</tbody></table>`}${pager(rows.length,offset,60,'fpage').replace('class="pager"','class="pager pager-bottom"')}`:'<p class="empty">Ο κατάλογος είναι άδειος.</p>'}</section>`;
}
/* efel-prod266 (Πέτρος, 10/12): η φόρμα πρότασης ζει μόνο μέσα στο παράθυρο (offerM). Παλιά ζωγραφιζόταν και μέσα στην Αγορά όσο το S.offerFor ήταν
   γεμάτο: σε κάθε ζωντανή ενημέρωση εμφανιζόταν δεύτερη φόρμα πίσω από το παράθυρο με τα ίδια id, και η «Αποστολή» διάβαζε εκείνη (αξία παίκτη, χωρίς ανταλλαγή). */
function offerBox(){
  const p=pl(S.offerFor),o=ownerOf(p.id),mt=myTeam();if(!o||!mt)return '';
  return `<div class="panel" id="offerBox"><b>Πρόταση στην ${esc(o.name)} για τον ${esc(p.name)}</b>
  ${o.is_auto?`<p class="small npc-ask">Η ${esc(o.name)} ζητά τουλάχιστον <b>${exactMoney(npcAsk(p.id))}</b> (${npcAskPct(p.ovr)}% για OVR ${esc(p.ovr)}) ${helpQ('npcask')}</p>`:''}<label class="small">Προσφορά (€)<br>${euroInput('ogp',o.is_auto?npcAsk(p.id):p.price)}<output class="gp-preview" for="ogp">${euroLabel(o.is_auto?npcAsk(p.id):p.price)}</output></label>
  ${!o.is_auto&&cfg().transferMin?`<p class="small muted">Μεταξύ managers η πρόταση (χρήματα + παίκτης ανταλλαγής${cfg().swapPct<100?` στο ${cfg().swapPct}% της αξίας του`:''}) είναι από ${exactMoney(Math.ceil(p.price*cfg().transferMin/100))} έως ${exactMoney(Math.floor(p.price*cfg().transferMax/100))} (${cfg().transferMin}–${cfg().transferMax}% της αξίας).</p>`:''}
  <label class="small">Και παίκτη σε ανταλλαγή (προαιρετικά)<br><select id="oswap"><option value="">Κανένας</option>${(mt.roster||[]).map(r=>`<option value="${r.pid}">${esc(pl(r.pid).pos)} · ${esc(pl(r.pid).name)}${cfg().swapPct<100?` · μετρά ${exactMoney(Math.floor(pl(r.pid).price*cfg().swapPct/100))}`:''}</option>`).join('')}</select></label>${cfg().swapPct<100?`<p class="small muted" style="margin:4px 0 0">Ο παίκτης που δίνεις σε ανταλλαγή μετρά στο <b>${cfg().swapPct}%</b> της αξίας του. Τη διαφορά τη συμπληρώνεις με χρήματα.</p>`:''}
  <div class="row"><button data-act="sendOffer">Αποστολή πρότασης</button><button class="ghost" data-act="closeOffer">Άκυρο</button></div></div>`;
}

function vTeams(){
  if(!S.teams.length)return leagueBar()+'<section class="card empty">Δεν έχουν δημιουργηθεί ομάδες ακόμα.</section>';
  const mt=myTeam(),table=standings();
  return leagueBar()+`<section class="team-directory-intro"><h1>Ομάδες</h1></section><div class="teams">${[...S.teams].sort((a,b)=>a.order-b.order).map(t=>{const ros=t.roster||[],rank=table.findIndex(row=>row.id===t.id),record=table[rank];
    const by={GK:[],DEF:[],MID:[],FWD:[]};for(const r of ros)by[grp(pl(r.pid).pos)].push(r);
    const mgr=t.is_auto?'<span class="tag">Αυτόματος σύλλογος</span>':t.manager?mgrLine(t.manager):'<span class="tag t">Ψάχνει manager</span>';
    return `<section class="card tcard ${mt&&mt.id===t.id?'is-mine':''}" style="--c:${esc(t.color)}"><h2><span>${crest(t,56)} ${esc(t.name)}</span><button class="ghost" style="min-height:32px;padding:0 10px;font-size:13px" data-act="tinfo" data-id="${t.id}">Προφίλ →</button></h2><div class="team-manager">${mt&&mt.id===t.id?'<span class="team-mine">Η ομάδα σου</span>':''}${t.is_auto?'':t.manager?'<span>Προπονητής</span>':''}${mgr}</div>
    <div class="team-record"><div><b>${rank>=0?rank+1:'—'}</b><span>Θέση</span></div><div><b>${record?.pts??'—'}</b><span>Βαθμοί</span></div><div><b>${ros.length}/${MAXR}</b><span>Παίκτες</span></div></div>
    <div class="team-budget"><span>Budget</span><b>${exactMoney(t.budget)}</b></div>
    ${reqBlock(t)}
    ${ros.length?`<details><summary>Δες ρόστερ <span>${ros.length} ${ros.length===1?'παίκτης':'παίκτες'}</span></summary>${mt&&mt.id===t.id?`<p class="small muted" style="margin:6px 0">Πάτα έναν παίκτη για συμβόλαιο, ανανέωση ή αποδέσμευση. ${cfg().windowOpen?'Η μεταγραφική είναι ανοιχτή.':'Αποδεσμεύσεις γίνονται μόνο με ανοιχτή μεταγραφική ('+windowText()+').'}</p>`:''}<div class="ros">${Object.keys(by).map(g=>by[g].length?`<div class="team-roster-zone">${GNAME[g]} <span>${by[g].length}</span></div>`+by[g].sort((a,b)=>pl(b.pid).ovr-pl(a.pid).ovr).map(r=>`<div class="team-roster-player"><span>${faceImg(pl(r.pid),32)} <span class="pos ${g}">${esc(pl(r.pid).pos)}</span> ${plink(r.pid)} <span class="muted">${pl(r.pid).ovr}</span> ${mt&&mt.id===t.id?actChip(r)+contractChip(r):''}</span><span class="row" style="gap:6px"><span class="muted num" title="Τιμή απόκτησης">Απόκτηση ${exactMoney(r.paid)}</span></span></div>`).join(''):'').join('')}</div></details>`:''}
    </section>`}).join('')}</div>`;
}

function offerValid(o){const tgt=ownerOf(o.pid);if(!tgt||tgt.id!==o.to)return false;if(o.swap){const s=ownerOf(o.swap);if(!s||s.id!==o.from)return false}return true}
function offerTerms(o){return [o.gp?exactMoney(o.gp):'',o.swap?esc(pl(o.swap).name)+' (ανταλλαγή)':''].filter(Boolean).join(' + ')||'0 €'}
const left=ts=>{const h=(Date.parse(ts)-Date.now())/36e5;return h<=0?'λήγει τώρα':h<1?'λήγει σε '+Math.max(1,Math.round(h*60))+'′':h<48?'λήγει σε '+Math.round(h)+' ώρες':'λήγει '+fmtDT(ts)};
const clubChip=id=>{const t=team(id);return t?`<button class="clubchip" data-act="tinfo" data-id="${esc(id)}" title="${esc(t.name)}">${crest(t,30)}<span>${esc(t.name)}</span>${t.is_auto?'<small>αυτόματος</small>':''}</button>`:'—'};
function offerThread(o){const mt=myTeam(),h=o.hist||[];if(h.length<2)return '';
  return `<div class="chat">${h.map((x,i)=>{const by=sid(x.by),me=mt&&by===mt.id;return `<div class="bub ${me?'me':''}">${crest(team(by),18)}<div><b>${[x.gp?exactMoney(x.gp):'',x.swap?esc(pl(spid(x.swap)).name):''].filter(Boolean).join(' + ')||'—'}</b>${i===0?' <span class="muted">πρώτη πρόταση</span>':''}${x.note?`<div>${esc(x.note)}</div>`:''}<small>${me?'Εσύ':esc(team(by)?.abbr||'')} · ${ago(Date.parse(x.ts))}</small></div></div>`}).join('')}</div>`}
const DEALST={turn:['Σε περιμένει','t'],wait:['Περιμένεις απάντηση','w'],agreed:['Προσυμφωνία','a'],done:['Ολοκληρώθηκε','d'],rejected:['Απορρίφθηκε','x'],expired:['Έληξε','x'],invalid:['Ακυρώθηκε','x'],cancelled:['Αποσύρθηκε','x']};
function dealCard(o,acts){const mt=myTeam(),p=pl(o.pid),st=o.status==='open'?(mt&&o.turn===mt.id?'turn':'wait'):o.status,[lab,cls]=DEALST[st]||[o.status,'x'],maxR=cfg().counterRounds||4;
  const buyer=mt&&o.from===mt.id,seller=mt&&o.to===mt.id;
  const who=buyer?`Θέλεις τον ${plink(o.pid)} της ${tlink(o.to)}`:seller?`Η ${tlink(o.from)} θέλει τον ${plink(o.pid)} σου`:`Η ${tlink(o.from)} θέλει τον ${plink(o.pid)} της ${tlink(o.to)}`;
  return `<article class="deal s-${cls}" id="deal-${o.id}"><button class="dl-card cbtn" data-act="pinfo" data-id="${esc(o.pid)}" aria-label="${esc(p.name)}">${efelCard(o.pid,108)}</button>
   <div class="dl-body"><div class="dl-top"><span class="ribbon r-${cls}">${lab}</span>${o.status==='open'&&o.round>=maxR?`<span class="tag tag-final">Τελική πρόταση</span>`:o.status==='open'&&o.round>1?`<span class="tag">Γύρος ${o.round}/${maxR}</span>`:''}${o.status==='open'&&o.expires?`<span class="small muted">⏳ ${left(o.expires)}</span>`:''}${o.status!=='open'?`<span class="small muted">${ago(o.ts)}</span>`:''}</div>
    <div class="dl-who">${who}</div>${o.status==='open'&&o.round>=maxR?`<div class="final-note">${mt&&o.turn===mt.id?'Τελική πρόταση: δεν γίνεται άλλη αντιπρόταση. Δέξου ή απόρριψε.':'Τελευταίος γύρος: ο άλλος σύλλογος μόνο δέχεται ή απορρίπτει.'}</div>`:''}
    <div class="dl-route">${clubChip(o.to)}<span class="dl-arrow" aria-hidden="true">➜</span>${clubChip(o.from)}</div>
    <div class="dl-fee"><span class="fee">${o.gp?leagueMoney(o.gp):'Ανταλλαγή'}</span>${o.swap?`<span class="swap">+ ${faceImg(pl(o.swap),26)} ${plink(o.swap)} <small>${pl(o.swap).ovr} · ανταλλαγή</small></span>`:''}<span class="small muted">βασική τιμή ${exactMoney(p.price)}</span></div>
    ${o.note&&(o.hist||[]).length<2?`<div class="quote">«${esc(o.note)}»</div>`:''}
    ${o.status==='agreed'?`<div class="note small">Συμφωνήσατε. Η μεταγραφή ολοκληρώνεται αυτόματα με το άνοιγμα της μεταγραφικής (${windowText()}). Τα χρήματα του αγοραστή μένουν δεσμευμένα ως τότε.</div>${preCancelBox(o)}`:''}${offerUndoBox(o)}
    ${offerThread(o)}
    ${acts?`<div class="row dl-acts">${acts}</div>`:''}</div></article>`}
function tTile(x){const p=pl(x.pid);return `<div class="ttile"><button class="cbtn" data-act="pinfo" data-id="${esc(x.pid)}" aria-label="${esc(p.name)}">${faceDisc(p,46)}</button><div class="tt-b"><div>${plink(x.pid)} <span class="muted small">${esc(p.pos)} · ${p.efhubBase??p.ovr}</span></div>
  <div class="tt-r">${x.from?`<button class="lnk" data-act="tinfo" data-id="${esc(x.from)}" title="${esc(team(x.from)?.name||'')}">${crest(team(x.from),20)}</button>`:'<span class="tag">Ελεύθερος</span>'}<span class="dl-arrow">➜</span><button class="lnk" data-act="tinfo" data-id="${esc(x.to)}">${crest(team(x.to),20)} ${tname(x.to)}</button></div></div>
  <div class="tt-f"><b>${x.v?exactMoney(x.v):'Ανταλλαγή'}</b><small>${x.lab} · ${ago(x.ts)}</small></div></div>`}
function worldMoves(){const out=[];for(const n of S.news){
  if(n.type==='transfer')out.push({pid:n.pid,from:n.from,to:n.to,v:n.gp,ts:n.ts,lab:n.swap?'Ανταλλαγή':'Μεταγραφή'});
  else if(n.type==='agreed')out.push({pid:n.pid,from:n.from,to:n.to,v:n.gp,ts:n.ts,lab:'Προσυμφωνία'});
  else if(n.type==='buy')out.push({pid:n.pid,from:null,to:n.tid,v:n.price,ts:n.ts,lab:n.academy?'Ανακάλυψη':'Αγορά ελεύθερου'});
  else if(n.type==='round')for(const i of n.items)out.push({pid:i[1],from:null,to:i[0],v:i[2],ts:n.ts,lab:'Γύρος '+n.round})}
  return out}
/* ---------- actions (όλες περνούν από τον server) ---------- */
const TERMS='<p class="small" style="margin:8px 0 0;color:#ffd766">Η μεταγραφή είναι οριστική. Τα χρήματα και τα ανταλλάγματα δεν επιστρέφονται αν δεν μπορείς να αποκτήσεις την κάρτα στο eFootball.</p>';
const A={
  async login(){const {error}=await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}});if(error)toast(error.message)},
  async logout(){await sb.auth.signOut();location.reload()},
  async pickTeam(v){S.pickFor=v&&S.owner?v:null;if(!S.pickFor&&!freeSlots().length)return toast('Δεν υπάρχει ελεύθερη θέση αυτή τη στιγμή');openM(await pickTeamHTML())},
  async pickLeague(l){S.pickLg=l;openM(await pickTeamHTML())},
  async pickClub(slug){const c=(await loadClubCat()).find(x=>x.slug===slug);if(!c)return;const fc=S.pickFor?team(S.pickFor):null;
    openM(`<div class="box team-picker"><div class="bh">${esc(c.name)}<small>${esc(c.league)}</small></div><div class="pick-confirm"><img src="${esc(c.file)}" alt="" width="96" height="96"><div>${fc?`<p>Η <b>${esc(fc.name)}</b> θα γίνει <b>${esc(c.name)}</b> (όνομα, χρώμα, σήμα).</p>`:S.owner?`<p>Αναλαμβάνεις αμέσως την <b>${esc(c.name)}</b>.</p>`:`<p>Η ομάδα σου στην EFEL θα είναι η <b>${esc(c.name)}</b>, αν εγκρίνει η διοργάνωση.</p><label class="small">Λίγα λόγια για σένα (προαιρετικά)<input id="pk_note" maxlength="300" placeholder="π.χ. παίζω PS5, κάθε βράδυ μετά τις 21:00"></label>`}</div></div>
     <div class="row" style="justify-content:flex-end"><button class="ghost" data-act="pickTeam" data-id="${esc(S.pickFor||'')}">‹ Πίσω</button><button data-act="pickSend" data-id="${esc(slug)}">${fc?'Εφαρμογή':S.owner?'Ανάλαβε την ομάδα':'Στείλε αίτημα'}</button></div></div>`)},
  async pickSend(slug){const c=(await loadClubCat()).find(x=>x.slug===slug);if(!c)return;const pick=catPick(c),note=($('#pk_note')?.value||'').trim()||null;closeM();
    if(S.pickFor){const id=+String(S.pickFor).replace(/^s/,'');S.pickFor=null;return w(()=>rpc('efel_admin_identities',{p_items:[{club:id,pick}]}),'Η ταυτότητα άλλαξε')}
    const slot=freeSlots().sort((a,b)=>(!!a.slug-!!b.slug)||String(a.id).localeCompare(String(b.id),undefined,{numeric:true}))[0];if(!slot)return toast('Δεν υπάρχει ελεύθερη θέση αυτή τη στιγμή');
    await w(async()=>{const r=await rpc('efel_request_club_pick',{p_club:+String(slot.id).replace(/^s/,''),p_note:note,p_pick:pick});if(r!=='assigned')toast('Το αίτημα στάλθηκε στη διοργάνωση. Θα ειδοποιηθείς για την απάντηση.')},S.owner?'Ανέλαβες την '+c.name:'')},
  async autoIdentities(){const cat=await loadClubCat(),autos=S.all.filter(t=>t.is_auto),free=cat.filter(c=>!catHuman(c)&&!(S.reqs||[]).some(r=>r.pick?.slug===c.slug));
    if(free.length<autos.length)return toast('Δεν φτάνουν οι ελεύθερες ομάδες του καταλόγου');
    const sh=free.slice().sort(()=>Math.random()-.5),items=autos.map((t,i)=>({club:+String(t.id).replace(/^s/,''),pick:catPick(sh[i])}));
    await w(()=>rpc('efel_admin_identities',{p_items:items}),`${items.length} αυτόματοι σύλλογοι πήραν νέα ονόματα και σήματα`)},
  async claim(id){const note=($('#rq_note_'+id)?.value||'').trim();await w(async()=>{const r=await rpc('efel_request_club',{p_club:+id,p_note:note||null});if(r!=='assigned')toast('Το αίτημα στάλθηκε στη διοργάνωση. Θα ειδοποιηθείς για την απάντηση.')},S.owner?'Ανέλαβες τον σύλλογο':'')},
  async reqCancel(){await w(()=>rpc('efel_request_cancel'),'Το αίτημα ακυρώθηκε')},
  fbNew(){S.hubTab='ast';LS.set('hub','ast');astOpen();setTimeout(()=>{const q=$('#ast_q');if(q){q.value='Πρόβλημα: ';q.focus()}},80)},
  async fbSet(v){const [id,st]=String(v).split('|');const note=($('#fb_note_'+id)?.value||'').trim()||null;await w(()=>rpc('efel_admin_feedback',{p_id:+id,p_status:st,p_note:note}),st==='fixed'?'Σημειώθηκε· ο manager ειδοποιήθηκε':'Σημειώθηκε')},
  async reqDecide(v){const [id,ok]=String(v).split('|');const reason=ok==='1'?null:($('#rq_reason_'+id)?.value||'').trim()||null;await w(()=>rpc('efel_admin_request',{p_id:+id,p_ok:ok==='1',p_reason:reason}),ok==='1'?'Εγκρίθηκε: ο σύλλογος δόθηκε':'Απορρίφθηκε')},
  bidAsk(pid){const p=pl(pid),ex=myBids().find(b=>b.pid===pid),f=S.fin||{};
    openM(`<div class="box"><div class="bh">Κρυφή προσφορά · γύρος ${cfg().round}</div>${pcardHTML(pid)}<p class="small">Ελάχιστη προσφορά <b>${exactMoney(p.price)}</b>. Διαθέσιμα τώρα <b>${exactMoney((f.free??myTeam().budget)+(ex?ex.amt:0))}</b>${cfg().deadline?' · ο γύρος κλείνει '+esc(cfg().deadline):''}${String(cfg().deadline||'').endsWith('.')?'':'.'}</p>
      <div class="row" style="gap:8px;align-items:end">${euroInput('bid_'+pid,ex?ex.amt:p.price,p.price)}<button data-act="bid" data-id="${esc(pid)}">${ex?'Αλλαγή':'Προσφορά'}</button></div></div>`)},
  bid(pid){const mt=myTeam(),p=pl(pid),eur=readEuros('bid_'+pid);
    if(eur===null)return;const amt=eur/EUR_PER_UNIT;
    if(amt<p.price)return toast('Η ελάχιστη προσφορά είναι '+exactMoney(p.price));
    const f=S.fin||{};const other=(f.in_bids||0)-((myBids().find(b=>b.pid===pid)||{}).amt||0);
    ask({title:'Κρυφή προσφορά',pid,pay:amt,label:'Διαθέσιμα χρήματα',before:(f.free??mt.budget)+((myBids().find(b=>b.pid===pid)||{}).amt||0),after:(f.free??mt.budget)+((myBids().find(b=>b.pid===pid)||{}).amt||0)-amt,
      note:`Προσφέρεις <b>${exactMoney(amt)}</b>. Χρεώνεται μόνο αν κερδίσεις τον παίκτη στο κλείσιμο του γύρου${cfg().deadline?' ('+esc(cfg().deadline)+')':''}.${TERMS}`,ok:'Καταχώρηση προσφοράς',
      run:async()=>{if(await w(()=>rpc('efel_place_bid_eur',{p_player:npid(pid),p_eur:eur})))toastAct('Η προσφορά καταχωρήθηκε κρυφά','Αναίρεση',()=>w(()=>rpc('efel_cancel_bid',{p_player:npid(pid)}),'Η προσφορά αναιρέθηκε'))}})},
  async unbid(id){const b=S.bids.find(x=>x.id===id);if(b)await w(()=>rpc('efel_cancel_bid',{p_player:npid(b.pid)}),'Η προσφορά ακυρώθηκε')},
  buy(pid){const p=pl(pid),f=S.fin,valid=n=>n!=null&&Number.isFinite(Number(n));
    const before=valid(f?.free)?Number(f.free):null,complete=f&&[f.free,f.reserve,f.reserve_to,f.roster].every(valid);
    const slots=complete?Math.max(0,Number(f.reserve_to)-Number(f.roster)):0;
    const released=complete&&slots?Math.max(0,Number(f.reserve))/slots:0;
    const fp=freePrice(p),pp=midPremPct(),after=complete?before-fp+released:null;
    ask({title:'Αγορά παίκτη',pid,pay:fp,label:'Διαθέσιμα χρήματα',before,after,
      note:`Τιμή <b>${exactMoney(fp)}</b>${pp?` (κατάλογος ${exactMoney(p.price)} + ${pp}% προσαύξηση μεσοπεριόδου ${helpQ('midprem')})`:''}. ${pp&&giftUnused('nopremium')?`<span class="gift-chk" style="display:block;margin:8px 0">🎁 <b>Χριστουγεννιάτικο δώρο:</b> είναι η πρώτη σου αγορά με προσαύξηση, οπότε τα ${exactMoney(fp-p.price)} της προσαύξησης επιστρέφουν στο ταμείο σου μόλις κλείσει η συμφωνία υπέρ σου.</span>`:''}${complete?'Το υπόλοιπο μετά είναι ενδεικτικό.':'Η προεπισκόπηση του υπολοίπου μετά την αγορά δεν είναι διαθέσιμη.'} ${sagaOn()&&!lateUntil()?(preDealsAt()?(Date.now()<preDealsAt()?`<b>Η αγορά κλείνει ${fmtDT(preDealsAt())}</b>, μαζί με όλες τις συμφωνίες της μεταγραφικής της έναρξης. Ως τότε άλλοι managers μπορούν να διεκδικήσουν τον παίκτη με +${cfg().sagaClaim||35}%, και τα χρήματα μένουν δεσμευμένα. `:'<b>Η αγορά γίνεται αμέσως</b>: είμαστε στα τελευταία λεπτά της μεταγραφικής. '):`<b>Η αγορά κλείνει σε 24 ώρες</b>, αν δεν τον διεκδικήσει άλλος σύλλογος. Ως τότε άλλοι managers μπορούν να τον διεκδικήσουν με +${cfg().sagaClaim||35}%· τότε η συμφωνία πάει ως τις 48 ώρες και τον παίρνει η υψηλότερη προσφορά. Τα χρήματα μένουν δεσμευμένα ως το κλείσιμο. `):''}Ο παίκτης μπαίνει στο ρόστερ σου σε «αναμονή ενεργοποίησης»: έχεις ${cfg().activationHours||72} ώρες να επιβεβαιώσεις ότι έχεις την κάρτα στο eFootball.${TERMS}`,ok:sagaOn()&&!lateUntil()?'Ξεκίνα τη συμφωνία':'Επιβεβαίωση αγοράς',
      run:async()=>{if(await w(()=>rpc('efel_buy_free',{p_player:npid(pid)}),sagaOn()&&!lateUntil()&&!(preDealsAt()&&Date.now()>=preDealsAt())?(preDealsAt()?'Ξεκίνησε η συμφωνία: κλείνει '+fmtDT(preDealsAt())+', αν δεν μπει άλλος στη μάχη':'Ξεκίνησε η συμφωνία: κλείνει σε 24 ώρες, αν δεν μπει άλλος στη μάχη'):'Ο '+p.name+' είναι δικός σου')){await loadSagas();
        /* efel-prod348: αναίρεση χωρίς ποινή στα πρώτα 10 λεπτά (βάση 116) */
        const x=(S.sagas||[]).find(y=>y.pid===pid&&y.my_kind==='lead'&&y.status==='open');
        if(x)toastAct('Ξεκίνησε η αγορά του '+p.name,'Αναίρεση',async()=>{if(await w(()=>rpc('efel_saga_cancel_lead',{p_saga:+x.id}),'Η αγορά αναιρέθηκε χωρίς ποινή'))loadSagas()})}}})},
  release(pid){const mt=myTeam(),r=(mt.roster||[]).find(x=>x.pid===pid);if(!r)return;const refund=Math.floor(r.paid/2000)*1000,gift=giftUnused('release');S.giftUse=!!gift;S.giftAlt=[mt.budget+refund,mt.budget+r.paid];
    ask({title:'Αποδέσμευση παίκτη',pid,before:mt.budget,after:mt.budget+(gift?r.paid:refund),note:`${gift?`<label class="gift-chk"><input type="checkbox" id="giftUse" checked><span><b>🎁 Χριστουγεννιάτικο δώρο:</b> επιστροφή 100% (${exactMoney(r.paid)}) αντί για το μισό. Ξετσέκαρε αν θες να το κρατήσεις για άλλον παίκτη.</span></label>`:''}Παίρνεις πίσω ${gift?'όλα':'το μισό από'} τα ${exactMoney(r.paid)} που πλήρωσες και ο παίκτης γίνεται ελεύθερος.${(()=>{const g=grp(pl(pid).pos),need=(cfg().minZone||{})[g]||0,have=(mt.roster||[]).filter(x=>grp(pl(x.pid).pos)===g).length;return need&&have-1<need?` <b>Μένεις με ${have-1} ${GNAME[g].toLowerCase()}, κάτω από το ελάχιστο των ${need}.</b> Κάλυψε τη θέση ως το τέλος της μεταγραφικής της έναρξης, αλλιώς μπαίνει παίκτης έκτακτης ανάγκης.`:''})()}`,ok:'Αποδέσμευση',warn:1,
      run:()=>{const use=gift&&S.giftUse;return w(()=>rpc('efel_release',use?{p_player:npid(pid),p_gift:true}:{p_player:npid(pid)}),use?'Αποδεσμεύτηκε με το δώρο: επιστροφή 100%':'Αποδεσμεύτηκε')}})},
  offer(pid){A.offerM(pid)},
  ftier(k){S.mf.tier=k||'';S.mf.offset=0;render(true)},
  fskill(k){const a=new Set(S.mf.skills||[]);if(!k)a.clear();else if(a.has(k))a.delete(k);else a.add(k);S.mf.skills=[...a];S.mf.offset=0;render(true)},
  fview(v){S.mf.view=v;render(true)},
  retryLoad(){return loadAll()},
  /* prod125: η σελίδα αλλάζει χωρίς να σε πετάει στην αναζήτηση· από την κάτω μπάρα πας στην αρχή των αποτελεσμάτων */
  fpage(i,el){const bottom=!!el?.closest('.pager-bottom');S.mf.offset=Math.max(0,Number(i)||0);render(true);if(bottom)$('#mres')?.scrollIntoView({block:'start'})},
  fsearch(){const q=$('#fq');if(q)S.mf.q=q.value;S.mf.offset=0;S.mfPending=false;render(true);$('#fq')?.blur();$('#mres')?.scrollIntoView({block:'start',behavior:'smooth'})},
  freset(){S.mf={...S.mf,nat:'',skills:[],q:'',g:'',pos:'',tier:'',pmin:'',pmax:'',omin:'',omax:'',av:'free',sort:'pdesc',afford:false,offset:0};S.mfPending=false;render(true)},
  closeOffer(){S.offerFor=null;render(true)},
  sendOffer(){const mt=myTeam(),pid=S.offerFor,o=ownerOf(pid),eur=readEuros('ogp'),swap=(document.querySelector('#ov:not([hidden]) #oswap')||$('#oswap')).value||null;
    if(!o||eur===null)return;const g=eur/EUR_PER_UNIT;if(!g&&!swap)return toast('Βάλε ποσό ή παίκτη σε ανταλλαγή');
    ask({title:'Πρόταση μεταγραφής',pid,pay:g,before:mt.budget,after:mt.budget-g,label:'Budget αν τη δεχτούν',
      note:`Στέλνεις στην ${esc(o.name)}: <b>${[g?exactMoney(g):'',swap?esc(pl(swap).name):''].filter(Boolean).join(' + ')}</b>. Τα χρήματα δεσμεύονται όσο η πρόταση είναι ανοιχτή και λήγει σε 72 ώρες.${cfg().windowOpen?'':' Η μεταγραφική είναι κλειστή: αν συμφωνήσετε, η μεταγραφή ολοκληρώνεται με το άνοιγμά της.'}${TERMS}`,ok:'Αποστολή πρότασης',
      run:()=>w(async()=>{await rpc('efel_make_offer_eur',{p_player:npid(pid),p_eur:eur,p_swap:npid(swap)});S.offerFor=null},'Η πρόταση στάλθηκε')})},
  counter(id){const o=S.offers.find(x=>x.id===id);if(!o)return;const mt=myTeam(),buyer=o.from===mt.id,B=team(o.from);
    openM(`<div class="box"><div class="bh">Αντιπρόταση</div>${pcardHTML(o.pid)}<p class="small">Τώρα: <b>${offerTerms(o)}</b>${buyer?'':` από την ${tname(o.from)}`}. Γύρος ${o.round}/${cfg().counterRounds||4}.</p>${o.round+1>=(cfg().counterRounds||4)?`<p class="final-note">Είναι η τελευταία σου αντιπρόταση: μετά ο άλλος σύλλογος μόνο δέχεται ή απορρίπτει.</p>`:''}
     <label class="small">Αντιπρόταση (€)<br>${euroInput('cgp',o.gp)}<output class="gp-preview" for="cgp">${euroLabel(o.gp)}</output></label>
     <label class="small">Παίκτης ανταλλαγής από ${buyer?'σένα':'την '+esc(B.name)} (προαιρετικά)<br><select id="cswap"><option value="">Κανένας</option>${(B.roster||[]).map(r=>pl(r.pid)).sort((a,b)=>b.ovr-a.ovr).map(p=>`<option value="${p.id}" ${o.swap===p.id?'selected':''}>${esc(p.pos)} · ${esc(p.name)} · ${p.efhubBase??p.ovr}</option>`).join('')}</select></label>
     <label class="small">Μήνυμα (προαιρετικά)<br><input id="cnote" maxlength="200" placeholder="${buyer?'π.χ. Τελευταία μου πρόταση':'π.χ. Τον θέλω για βασικό, ζητάω λίγο παραπάνω'}"></label>
     <p class="final-note">${(buyer?team(o.to):B)?.is_auto?'Οι αυτόματοι σύλλογοι δεν διαβάζουν το μήνυμα. ':''}Το ποσό που ζητάς γράψ' το πάνω, στο πεδίο «Αντιπρόταση (€)».</p>
     <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="ghost" data-act="closeM">Άκυρο</button><button data-act="sendCounter" data-id="${id}">Αποστολή αντιπρότασης</button></div></div>`)},
  async sendCounter(id){const eur=readEuros('cgp'),sw=$('#cswap').value||null,nt=$('#cnote').value;if(eur===null)return;if(!eur&&!sw)return toast('Βάλε ποσό ή παίκτη σε ανταλλαγή');
    /* efel-prod370 (Billy 1/1): ποσό μόνο στο μήνυμα και ίδιο στο πεδίο = ο αυτόματος το έβλεπε ως αποδοχή. Ίδιοι όροι δεν στέλνονται (βάση 126). */
    const co=S.offers.find(x=>String(x.id)===String(id));if(co&&eur===euros(co.gp)&&String(sw||'')===String(co.swap||''))return toast('Το ποσό είναι ίδιο με την πρόταση που έχεις. Άλλαξέ το στο πεδίο του ποσού ή, αν συμφωνείς, πάτα «Αποδοχή».');
    closeM();
    await w(()=>rpc('efel_counter_offer_eur',{p_offer:+id,p_eur:eur,p_swap:npid(sw),p_note:nt}),'Η αντιπρόταση στάλθηκε')},
  slotEdit(id){leagueTimeForm(id)},
  async sendSlots(id){const time=readFutureTime('league-time');if(!time)return;
    await submitCalendar(()=>rpc('efel_calendar_propose',{p_match:+id,p_time:time,p_note:$('#league-note').value.trim()}),'Η πρόταση στάλθηκε')},
  async pickSlot(v){const [id,t]=v.split('|');await submitCalendar(()=>rpc('efel_pick_slot',{p_match:+id,p_time:t}),'Η ώρα συμφωνήθηκε!')},
  renew(v){const [pid,n]=v.split('|'),p=pl(pid),one=Math.ceil(p.price*(cfg().renewPct||30)/100/1000)*1000,cost=Math.ceil(p.price*(cfg().renewPct||30)/100*(+n)/1000)*1000,mt=myTeam(),f=S.fin||{},gift=giftUnused('renew'),gcost=Math.max(0,cost-one),b0=f.free??mt.budget;S.giftUse=!!gift;S.giftAlt=[b0-cost,b0-gcost];
    ask({title:'Ανανέωση συμβολαίου',pid,before:b0,after:b0-(gift?gcost:cost),label:'Διαθέσιμα χρήματα',note:`${gift?`<label class="gift-chk"><input type="checkbox" id="giftUse" checked><span><b>🎁 Χριστουγεννιάτικο δώρο:</b> η πρώτη σεζόν της ανανέωσης δωρεάν (γλιτώνεις ${exactMoney(one)}). Ξετσέκαρε αν θες να το κρατήσεις για άλλον παίκτη.</span></label>`:''}Ανανεώνεις τον <b>${esc(p.name)}</b> για ${n} ${+n>1?'σεζόν':'σεζόν'} με κόστος <b>${exactMoney(cost)}</b>${gift?` (με το δώρο <b>${exactMoney(gcost)}</b>)`:''}.`,ok:'Ανανέωση',
      run:()=>{const use=gift&&S.giftUse;return w(()=>rpc('efel_renew',use?{p_player:npid(pid),p_seasons:+n,p_gift:true}:{p_player:npid(pid),p_seasons:+n}),use?'Το συμβόλαιο ανανεώθηκε με το δώρο':'Το συμβόλαιο ανανεώθηκε')}})},
  profile(){const p=S.prof?.[S.me]||{};openM(`<div class="box"><div class="bh">Το προφίλ μου</div>
    <div class="row" style="gap:14px;align-items:center;margin-bottom:10px">${avatar(S.me,72)}<div><label class="ghost-file"><input type="file" id="avf" accept="image/png,image/jpeg,image/webp" hidden><span class="btnlike">Ανέβασε φωτογραφία</span></label><div class="small muted" style="margin-top:6px">Αν δεν ανεβάσεις, μένει η φωτογραφία του Google σου.</div></div></div>
    <label class="small">Όνομα που βλέπουν οι άλλοι<br><input id="pf_n" maxlength="40" value="${esc(p.display_name||'')}"></label>
    <label class="small">Όνομα στο eFootball<br><input id="pf_e" maxlength="40" value="${esc(p.efootball_name||'')}"></label>
    <label class="small">Πλατφόρμα<br><select id="pf_p"><option value="">—</option><option value="console" ${p.platform==='console'?'selected':''}>Κονσόλα</option><option value="mobile" ${p.platform==='mobile'?'selected':''}>Κινητό</option></select></label>
    <label class="small">Επικοινωνία (ορατή στα μέλη της λίγκας)<br><input id="pf_c" maxlength="80" value="${esc(p.contact||'')}" placeholder="π.χ. Discord: billy#1234"></label>
    <label class="small">Κανάλι για live (προαιρετικά)<br><input id="pf_s" type="url" inputmode="url" maxlength="300" value="${esc(p.stream_url||'')}" placeholder="https://www.twitch.tv/… ή YouTube"></label>
    <label class="small" style="display:block;margin-top:8px">Δεύτερο κανάλι (προαιρετικά)<br><input id="pf_s2" type="url" inputmode="url" maxlength="300" value="${esc(p.stream_url2||'')}" placeholder="π.χ. Twitch για φιλικά, YouTube για πρωτάθλημα"></label>
    <p class="small muted">Με το κανάλι σου πατάς «Παίζω live» στον αγώνα (αν έχεις δύο, διαλέγεις εκείνη τη στιγμή)· αν ένας από τους δύο μεταδώσει, παίρνετε και οι δύο πριμ ${exactMoney(cfg().liveMatch||2000)} (φιλικό ${exactMoney(cfg().liveFriendly||1000)}).</p>
    <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="ghost" data-act="logout2" style="margin-right:auto">Έξοδος</button><button class="ghost" data-act="closeM">Άκυρο</button><button data-act="saveProfile">Αποθήκευση</button></div></div>`)},
  async saveProfile(){const v=id=>$(id)?.value||'';const a=[v('#pf_n'),v('#pf_e'),v('#pf_p'),v('#pf_c')];closeM();
    const su=($('#pf_s')?.value||'').trim(),old=S.prof?.[S.me]?.stream_url||'',su2=($('#pf_s2')?.value||'').trim(),old2=S.prof?.[S.me]?.stream_url2||'';
    await w(async()=>{await rpc('efel_update_profile',{p_name:a[0],p_efname:a[1],p_platform:a[2],p_contact:a[3],p_avatar:null});if(su!==old)await rpc('efel_set_stream',{p_url:su});if(su2!==old2)await rpc('efel_set_stream2',{p_url:su2})},'Το προφίλ αποθηκεύτηκε')},
  /* efel-prod289 (Billy 11/12): δύο κανάλια στο προφίλ. Όποιος έχει δύο διαλέγει όταν πατά «Παίζω live»· με ένα δεν αλλάζει τίποτα. */
  async goLive(v){const [k,id,pick]=String(v).split('|'),P=S.prof?.[S.me]||{},u1=P.stream_url||'',u2=P.stream_url2||'';if(!u1&&!u2){toast('Βάλε πρώτα το link του καναλιού σου στο προφίλ');return A.profile()}
    if(u1&&u2&&!pick){const nm=u=>{try{const h=new URL(u).hostname.replace(/^www\.|^m\./,'');return (/twitch/.test(h)?'Twitch':/youtu/.test(h)?'YouTube':/kick/.test(h)?'Kick':/facebook|fb\.gg/.test(h)?'Facebook':h)}catch{return 'Κανάλι'}},sh=u=>{try{const y=new URL(u);return y.hostname.replace(/^www\.|^m\./,'')+y.pathname.replace(/\/$/,'')}catch{return u}};
      return openM(`<div class="box"><div class="bh">🔴 Παίζω live<small>Διάλεξε κανάλι</small></div><p class="small muted">Έχεις δύο κανάλια στο προφίλ σου. Από ποιο μεταδίδεις αυτόν τον αγώνα;</p>
       <div class="live-pick">${[[u1,1],[u2,2]].map(([u,n])=>`<button type="button" data-act="goLive" data-id="${esc(k+'|'+id+'|'+n)}"><b>${esc(nm(u))}</b><small>${esc(sh(u))}</small></button>`).join('')}</div>
       <div class="row" style="justify-content:flex-end"><button class="ghost" data-act="closeM">Άκυρο</button></div></div>`)}
    const n=+String(id).replace(/^s/,''),which=pick==='2'||(!u1&&u2)?2:1;if(pick)closeM();
    await w(()=>k==='c'?rpc('efel_go_live_cup',{p_leg:n,p_which:which}):rpc('efel_go_live2',{p_match:k==='f'?null:n,p_friendly:k==='f'?n:null,p_which:which}),'🔴 Είσαι live· οι υπόλοιποι το βλέπουν στον αγώνα')},
  watch(v){const [k,id,c]=String(v).split('|'),x=liveOf(k,id).find(y=>String(y.club_id)===String(c));if(!x)return;const e=liveEmbed(x.url);
    openM(`<div class="box live-view"><div class="bh">🔴 Live · ${esc(tname(sid(x.club_id)))}<small>από ${esc(fmtDT(x.started_at))}</small></div>${e?`<div class="live-frame"><iframe src="${esc(e)}" allow="autoplay; fullscreen" allowfullscreen title="Live μετάδοση"></iframe></div>`:'<p class="small muted">Αυτό το κανάλι δεν παίζει μέσα στην εφαρμογή.</p>'}<div class="row" style="justify-content:flex-end"><a class="btnlike" href="${esc(x.url)}" target="_blank" rel="noopener">Άνοιγμα στο κανάλι</a><button class="ghost" data-act="closeM">Κλείσιμο</button></div></div>`)},
  accept(id){const of=S.offers.find(o=>o.id===id);if(!of)return;const mt=myTeam();if(of.from===mt.id){const f=S.fin||{};
    return ask({title:'Αποδοχή όρων',pid:of.pid,pay:of.gp,label:'Budget',before:mt.budget,after:mt.budget-of.gp,note:`Αγοράζεις τον <b>${esc(pl(of.pid).name)}</b> από την ${tname(of.to)} για <b>${offerTerms(of)}</b>.${TERMS}`,ok:'Αποδοχή',
      run:()=>w(()=>rpc('efel_respond_offer',{p_offer:+id,p_accept:true,p_terms:true}),cfg().windowOpen?'Η μεταγραφή ολοκληρώθηκε!':'Προσυμφωνία! Ολοκληρώνεται με το άνοιγμα της μεταγραφικής')})}
    const T=team(of.to);
    ask({title:'Αποδοχή πρότασης',pid:of.pid,before:T.budget,after:T.budget+of.gp,note:`Δίνεις τον <b>${esc(pl(of.pid).name)}</b> στην ${tname(of.from)} και παίρνεις <b>${[of.gp?exactMoney(of.gp):'',of.swap?esc(pl(of.swap).name):''].filter(Boolean).join(' + ')}</b>.${of.swap?TERMS:''}`,ok:'Αποδοχή',
      run:()=>w(()=>rpc('efel_respond_offer',{p_offer:+id,p_accept:true,p_terms:true}),cfg().windowOpen?'Η μεταγραφή ολοκληρώθηκε!':'Προσυμφωνία! Ολοκληρώνεται με το άνοιγμα της μεταγραφικής')})},
  async reject(id){const o=S.offers.find(x=>x.id===id);await w(()=>rpc('efel_respond_offer',{p_offer:+id,p_accept:false,p_terms:false}),o&&o.from===myTeam()?.id?'Η πρόταση αποσύρθηκε':'Απορρίφθηκε')},
  async cancel(id){await w(()=>rpc('efel_cancel_offer',{p_offer:+id}),'Αποσύρθηκε')},
  /* efel-prod348 (Billy 18/12): το «ναι» δεν πιάνει πάτημα στα πρώτα 0,7″ (διπλό πάτημα / λάθος πάτημα) */
  async go(){if(Date.now()-(S.askAt||0)<700)return;const f=S.pend;S.pend=null;closeM();if(f)await f()},
  closeM(){closeM();if(kickoffPending())setTimeout(momentsCheck,350)},
  kickoff(){showKickoff()},
  kickNext(){const b=document.querySelector('.box.kickoff');if(b)b.dataset.step=Math.min(4,(+b.dataset.step||1)+1)},
  kickGo(){closeM();goHash('#matches');render(true)},
  pinfo(pid){openM(playerHTML(pid))},
  tinfo(id){openM(teamHTML(id))},
  mcard(id){openM(matchHTML(id))},
  gomd(id){const m=S.allMatches.find(x=>x.id===id);closeM();S.mtab='league';if(m){S.lg=m.league_id;applyLeague();S.md=m.md}goHash('#matches');render(true);
    setTimeout(()=>{const r=document.getElementById('mrow_'+id);if(!r)return;r.scrollIntoView({behavior:'smooth',block:'center'});r.classList.remove('flash');void r.offsetWidth;r.classList.add('flash');setTimeout(()=>r.classList.remove('flash'),2200)},80)},
  league(id){S.lg=id;applyLeague();S.md=null;S.calM=null;render(true)},
  slot(i){i=+i;const L=S.lu;if(!L)return;const s=S.sel;
    if(!s)S.sel={k:'x',i};else if(s.k==='x'){if(s.i!==i){const t=L.xi[i];L.xi[i]=L.xi[s.i];L.xi[s.i]=t;L.dirty=1}S.sel=null}else{L.xi[i]=s.pid;L.dirty=1;S.sel=null}render(true)},
  bench(pid){const L=S.lu;if(!L)return;const s=S.sel;
    if(s&&s.k==='x'){L.xi[s.i]=pid;L.dirty=1;S.sel=null}else S.sel=s&&s.k==='b'&&s.pid===pid?null:{k:'b',pid};render(true)},
  autoLU(){const mt=myTeam();S.lu={f:S.lu.f,xi:autoXI(mt,S.lu.f),dirty:1,t:mt.id};S.sel=null;render(true)},
  async saveLU(){const L=S.lu;await w(async()=>{await rpc('efel_save_lineup',{p_f:L.f,p_xi:L.xi.map(npid)});L.dirty=0},'Η ενδεκάδα αποθηκεύτηκε')},
  md(_,el){S.md=+el.dataset.md;render(true)},
  async report(id){const hs=$('#hs_'+id).value,as=$('#as_'+id).value;if(hs===''||as==='')return toast('Συμπλήρωσε και τα δύο σκορ');
    const m=S.allMatches.find(x=>x.id===id),mt=myTeam(),mine=mt&&(m.home===mt.id||m.away===mt.id),file=$('#pr_'+id)?.files?.[0];
    if(S.owner&&(!mine||halfBlock(m)?.h===1))return w(()=>rpc('efel_admin_set_score',{p_match:+id,p_hg:+hs,p_ag:+as}),'Καταχωρήθηκε');
    if(mine&&squadWarn(mt))return toast(squadWarnText(mt));
    if(!file&&!m.proof)return toast('Ανέβασε πρώτα το screenshot του τελικού σκορ (📷). Χωρίς αυτό η δήλωση δεν γίνεται δεκτή.');
    if(await w(async()=>{const proof=await uploadProof(file,'m'+id);await rpc('efel_report_score',{p_match:+id,p_hg:+hs,p_ag:+as,p_proof:proof})},'Το σκορ και το screenshot στάλθηκαν στον αντίπαλο'))stmtAsk(id)},
  editScore(id){const m=S.allMatches.find(x=>x.id===id);if(!m)return;
    openM(`<div class="box"><div class="bh">Διόρθωση σκορ · ${m.md}η αγωνιστική</div><p class="small">Δήλωσες <b>${tname(m.home)} ${m.hs}-${m.as} ${tname(m.away)}</b>. Διορθώνεις όσο ο αντίπαλος δεν το έχει επιβεβαιώσει· ειδοποιείται για το νέο σκορ.</p>
      <div class="match edit-score"><div class="h">${tname(m.home)}</div><div class="score">${stepper('ehs_'+id,'Γκολ γηπεδούχου')}<span class="sep">-</span>${stepper('eas_'+id,'Γκολ φιλοξενούμενου')}</div><div class="a">${tname(m.away)}</div></div>
      <label class="proofbtn" title="Νέο screenshot (προαιρετικά)"><input type="file" id="pr_e${id}" accept="image/png,image/jpeg,image/webp" hidden><span>📷 Νέο screenshot (προαιρετικά)</span></label>
      <div class="row" style="justify-content:flex-end;margin-top:10px"><button data-act="editScoreGo" data-id="${id}">Αποθήκευση</button></div></div>`);
    $('#ehs_'+id).value=m.hs;$('#eas_'+id).value=m.as},
  async editScoreGo(id){const hs=$('#ehs_'+id)?.value,as=$('#eas_'+id)?.value;if(hs===''||as==='')return toast('Συμπλήρωσε και τα δύο σκορ');const file=$('#pr_e'+id)?.files?.[0];
    if(await w(async()=>{const proof=await uploadProof(file,'m'+id);await rpc('efel_edit_score',{p_match:+id,p_hg:+hs,p_ag:+as,p_proof:proof})},'Το σκορ διορθώθηκε· ο αντίπαλος ειδοποιήθηκε'))closeM()},
  stp(v){const [id,d]=v.split('|'),i=$('#'+id);if(!i)return;i.value=Math.max(0,Math.min(30,(+i.value||0)+(+d)))},
  star(pid){const s=shortSet();if(s.has(pid))s.delete(pid);else s.add(pid);LS.set('short_'+S.me,[...s]);const on=s.has(pid);toast(on?'★ Στη λίστα παρακολούθησης':'Βγήκε από τη λίστα');const button=$('#mb .player-detail [data-act=star]');if(button&&button.dataset.id===pid)updateStarButton(button,on);render(true)},
  cmp(pid){if(S.cmpA===pid){S.cmpA=null;openM(playerHTML(pid));return}if(S.cmpA&&S.cmpA!==pid){const a=S.cmpA;S.cmpA=null;openM(compareHTML(a,pid));return}S.cmpA=pid;closeM();toast('Άνοιξε έναν δεύτερο παίκτη και πάτα «Σύγκριση»')},
  goOffer(id){closeM();S.trTab='turn';S._afterRender=()=>{const el=id&&id!=='turn'?$('#deal-'+id):null;if(el){el.scrollIntoView({behavior:'smooth',block:'center'});el.classList.add('deal-focus');setTimeout(()=>el.classList.remove('deal-focus'),2200)}else $('#transfer-view-turn')?.focus({preventScroll:true})};goHash('#transfers')},
  trTab(k){S.trTab=k;render(true);$(`#transfer-view-${k}`)?.focus({preventScroll:true})},trWorld(k){S.trWorld=k;render(true)},
  help(k){const c=cfg(),H={
    saga:['Αγορά ελεύθερου: 24 ή 48 ώρες',`<ul><li><b>Παίκτης άλλου manager:</b> όταν ο πωλητής δεχτεί μια πρόταση (με χρήματα ή ανταλλαγή), η συμφωνία <b>κλείνει</b>. Με ανοιχτή μεταγραφική ο παίκτης αλλάζει σύλλογο αμέσως, με κλειστή γίνεται προσυμφωνία. Όσο η πρόταση είναι ανοιχτή, κάθε άλλος manager μπορεί να κάνει τη δική του πρόταση στον πωλητή, και διαλέγει ο πωλητής. Αν θες να μαζέψεις προσφορές, βγάλε τον παίκτη στη λίστα πώλησης.</li><li><b>Ελεύθερος παίκτης:</b> μέσα στη σεζόν η αγορά δεν κλείνει αμέσως. Γίνεται <b>συμφωνία σε εξέλιξη</b>. Αν στις <b>24 ώρες</b> δεν έχει μπει άλλος σύλλογος, κλείνει τότε και ο παίκτης έρχεται. Αν έχει μπει, η συμφωνία πάει ως τις <b>48 ώρες</b>.</li><li>Ο Φαμπρίτσιο Ρουφιάνο γράφει ότι <b>ένας σύλλογος</b> προσέγγισε τον παίκτη, χωρίς όνομα και χωρίς ποσό. Ποιος αγοράζει και ποιος διεκδικεί φαίνεται μόνο όταν κλείσει η συμφωνία (Here we go).</li><li><b>Ώρες 0–24:</b> κάθε άλλος manager μπορεί να μπει με <b>διεκδίκηση</b>, τουλάχιστον <b>+${c.sagaClaim||35}%</b> πάνω από την τρέχουσα προσφορά. Έως 3 ενεργές διεκδικήσεις ανά σύλλογο, και έως ${+(S.C||{}).saga_claims_window_max||2} νέες διεκδικήσεις σε κάθε μεταγραφική.</li><li><b>Ώρες 24–48 (μόνο αν υπάρχει διεκδίκηση):</b> όποιος δεν είναι πρώτος ανεβάζει <b>μία φορά</b>. Ο πρώτος αγοραστής αμύνεται με <b>+${c.sagaDefend||15}%</b>, ο διεκδικητής επιμένει με <b>+${c.sagaClaim||35}%</b>. Νέες διεκδικήσεις δεν γίνονται.</li><li><b>Στις 48 ώρες</b> τον παίρνει η υψηλότερη έγκυρη προσφορά.</li><li>Τα χρήματα μένουν δεσμευμένα ως το κλείσιμο. Όποιος χάσει τα παίρνει πίσω.</li><li><b>Ακύρωση από τον αγοραστή:</b> όσο η συμφωνία είναι ανοιχτή, ο πρώτος αγοραστής ελεύθερου ακυρώνει με ποινή <b>${+(S.C||{}).saga_cancel_pct||15}%</b> της προσφοράς του. Αν έχουν διεκδικήσει άλλοι, η συμφωνία συνεχίζει χωρίς αυτόν. Στα πρώτα <b>${+(S.C||{}).saga_cancel_free_min||10} λεπτά</b> η ακύρωση είναι χωρίς ποινή.</li><li><b>Δεν χωράει;</b> Αν στο κλείσιμο ο πρώτος αγοραστής δεν χωράει στο ρόστερ (όριο ή θέση γεμάτη), έχει <b>${+(S.C||{}).saga_space_hours||6} ώρες</b> να κάνει χώρο με πώληση ή αποδέσμευση, και η αγορά ολοκληρώνεται μόνη της.</li><li><b>Στη 24ωρη μεταγραφική της έναρξης</b> όλα γίνονται πιο γρήγορα: κάθε συμφωνία κλείνει μισή ώρα πριν κλείσει η μεταγραφική, όλες μαζί. Διεκδίκηση γίνεται στο πρώτο μισό του χρόνου που απομένει, με τα ίδια ποσοστά. Το δεύτερο μισό μένει για να ανεβάσει όποιος δεν είναι πρώτος, μία φορά. Κερδίζει η υψηλότερη προσφορά. Στο τελευταίο μισάωρο η αγορά γίνεται αμέσως. Παίκτες και συμφωνίες σε εξέλιξη μαζί δεν ξεπερνούν τους ${c.buildMax||25}.</li><li>Η ειδική περίοδος νέου manager και οι γύροι κρυφών προσφορών μένουν όπως είναι.</li></ul>`],
    levels:['Levels manager',`<p>Κάθε δραστηριότητα στη λίγκα δίνει XP. Τις 14 πρώτες μέρες ενός νέου manager τα XP μετράνε διπλά.</p><table class="lv-t"><tr><th>Ενέργεια</th><th>XP</th></tr>${LV_XP.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table><table class="lv-t"><tr><th>Level</th><th>XP</th><th>Όφελος</th></tr>${LV_T.slice(1).map((x,i)=>`<tr><td>${i+2}</td><td>${x.toLocaleString('el-GR')}</td><td>${LV_PERK[i+2]}</td></tr>`).join('')}</table><p class="small muted">Τα οφέλη δεν δίνουν χρήματα για αγορές: ένας νέος manager αγοράζει τους ίδιους παίκτες με έναν βετεράνο.</p>`],
    score:['Πώς δηλώνω σκορ','<ul><li>Παίξτε τον αγώνα στο eFootball, όποτε συμφωνήσετε (και νωρίτερα από την ημερομηνία).</li><li>Βγάλε <b>screenshot του τελικού σκορ</b>. Χωρίς αυτό η δήλωση δεν γίνεται δεκτή.</li><li>Πάτα 📷, διάλεξε την εικόνα, βάλε το σκορ και «Δήλωση σκορ».</li><li>Ο αντίπαλος βλέπει το screenshot και πατά «Σωστό» ή «Λάθος». Με «Λάθος» το σκορ δηλώνεται ξανά.</li><li>Κάρτα χωρίς ενεργοποίηση δεν παίζει: βγάλ’ την από την ομάδα πριν δηλώσεις.</li>'+(c.reportDays>0?'<li>Προθεσμία: '+c.reportDays+' μέρες μετά την ημερομηνία της αγωνιστικής. Μετά κρίνεται αυτόματα.</li>':'<li>Χωρίς προθεσμία: η ημερομηνία είναι προτεινόμενη. Οι αγώνες του 1ου μισού δηλώνονται ως το άνοιγμα της μεταγραφικής μεσοπεριόδου, του 2ου μισού αφού κλείσει.</li>')+(c.squadMin?'<li>Χρειάζεσαι τουλάχιστον '+c.squadMin+' παίκτες στο ρόστερ, αλλιώς η δήλωση και η επιβεβαίωση δεν περνούν.</li>':'')+'</ul>'],
    friendly:['Φιλικά','<ul><li>Πατάς «+ Νέο φιλικό», διαλέγεις αντίπαλο και προτείνεις ώρες.</li><li>Ο αντίπαλος διαλέγει μία· το φιλικό κλείνει.</li><li>Μετά την ώρα του, δηλώνεις σκορ <b>με screenshot</b> και ο αντίπαλος επιβεβαιώνει.</li><li>Με επιβεβαιωμένο σκορ παίρνετε και οι δύο έσοδα, και ο νικητής μπόνους. Δεν μετρούν στη βαθμολογία.</li><li>Πληρώνονται έως '+(c.frWeek??7)+' φιλικά σε κάθε μισό της σεζόν και '+(c.frPair??1)+' με τον ίδιο αντίπαλο.</li></ul>'],
    pace:['Ρυθμός λίγκας','<ul><li>Στους γύρους κρυφών προσφορών, όταν τελειώσεις πατάς «Ολοκλήρωσα τις προσφορές μου». Αν πατήσουν <b>όλοι</b>, ο γύρος κλείνει αμέσως και ανοίγει αυτόματα ο επόμενος (24 ώρες). Μέχρι να κλείσει, μπορείς να αλλάζεις προσφορές. Μόλις κλείσει ο 4ος γύρος, η σεζόν ξεκινά αμέσως: η 1η αγωνιστική παίζεται από εκείνη τη μέρα και η μεταγραφική μένει ανοιχτή 24 ώρες.</li><li>Οι ημερομηνίες είναι προτεινόμενες. Παίζετε όποτε συμφωνήσετε μέσα στο μισό της σεζόν.</li><li>Η μεταγραφική μεσοπεριόδου ανοίγει <b>μόνη της</b> ('+midWinText()+'), την πρώτη '+midWinDays()[0]+' αφού παιχτούν όλοι οι αγώνες του 1ου μισού ή τελειώσουν οι μέρες του.</li><li>Μέσα στη μεταγραφική, όταν τελειώσεις, πατάς «Ολοκλήρωσα μεταγραφές». Ανοιχτή πρόταση σημαίνει ότι δεν ολοκλήρωσες. Αν πατήσουν <b>όλοι</b>, κλείνει αμέσως και η επόμενη αγωνιστική είναι σήμερα.</li><li>Στο τέλος της σεζόν, όταν παίξεις όλους τους αγώνες σου, πατάς «Προχώρα στη μεταγραφική». Όταν πατήσουν όλοι, η σεζόν κλείνει αμέσως.</li><li>Μπορείς να αναιρέσεις το πάτημα μέχρι να πατήσουν όλοι.</li></ul>'],
    window:['Μεταγραφική περίοδος','<ul><li>Με <b>ανοιχτή</b> μεταγραφική: αγοράζεις ελεύθερους στη βασική τιμή και οι προτάσεις μεταξύ managers ολοκληρώνονται αμέσως.</li><li>Με <b>κλειστή</b>: οι συμφωνίες γίνονται προσυμφωνίες και ολοκληρώνονται στο επόμενο άνοιγμα.</li><li>Πρόταση σε άλλον manager: από '+(c.transferMin||50)+'% έως '+(c.transferMax||200)+'% της αξίας του παίκτη.</li><li>Κάθε νέα κάρτα θέλει ενεργοποίηση μέσα σε '+(c.activationHours||72)+' ώρες.</li><li>Νέος manager στη μέση της σεζόν: έχει 72 ώρες να συμπληρώσει ρόστερ με ελεύθερους.</li></ul>'],
    talk:['Συνομιλία και ειδοποιήσεις','<ul><li>Το στρογγυλό κουμπί κάτω δεξιά ανοίγει τη <b>Συνομιλία</b> (όλοι οι managers) και τον <b>Βοηθό</b>.</li><li>Στη Συνομιλία βλέπεις ποιος είναι συνδεδεμένος τώρα (πράσινη κουκκίδα) και πότε μπήκε τελευταία φορά ο καθένας.</li><li>Για ιδιωτικό μήνυμα: σελίδα Ομάδες → manager → Μήνυμα.</li><li>Το καμπανάκι πάνω δεξιά δείχνει εκκρεμότητες και ειδοποιήσεις. Από εκεί ενεργοποιείς ειδοποιήσεις στο κινητό, που έρχονται και με κλειστή εφαρμογή.</li><li>Στο iPhone χρειάζεται πρώτα «Κοινή χρήση → Προσθήκη στην οθόνη Αφετηρίας».</li></ul>'],
    offers:['Πώς λειτουργούν οι προτάσεις','<ul><li>Στέλνεις πρόταση με χρήματα, παίκτη σε ανταλλαγή ή και τα δύο. Ο παίκτης που δίνεις σε ανταλλαγή μετρά στο 70% της αξίας του και ο παίκτης που παίρνεις κρατά τη λήξη συμβολαίου του.</li><li>Προς αυτόματους συλλόγους έχεις ως 3 ανοιχτές προτάσεις μαζί· μετά από απόρριψη, τον ίδιο παίκτη τον ξαναζητάς σε 3 μέρες.</li><li>Ο άλλος σύλλογος δέχεται, απορρίπτει ή κάνει <b>αντιπρόταση</b>. Τη σειρά τη βλέπεις στο «Σε περιμένουν» / «Σε αναμονή».</li><li>Με ανοιχτή μεταγραφική η συμφωνία ολοκληρώνεται αμέσως. Με κλειστή γίνεται <b>προσυμφωνία</b> και ολοκληρώνεται μόνη της με το άνοιγμα.</li><li>Οι αυτόματοι σύλλογοι απαντούν μέσα σε 15 λεπτά: ζητούν περίπου 15% πάνω από την αξία, και ως αγοραστές ανεβαίνουν έως 30%.</li></ul>'],
    tiers:['Αξία παίκτη','<p>Η τιμή EFEL είναι η τρέχουσα βασική αξία της λίγκας σε ευρώ. Οι προσφορές μπορεί να είναι διαφορετικές.</p><p>Η βασική τιμή είναι η τιμή της Standard κάρτας σε GP, με 1 GP = 1.000 €. Οι προσφορές ξεκινούν από αυτή και μπορεί να είναι υψηλότερες. Στο παιχνίδι πληρώνεις πάντα τα ίδια GP.</p>'],
    reserve:['Απόθεμα ρόστερ','<p>Η λίγκα κρατά '+exactMoney(MINP)+' για κάθε κενή θέση ως τους '+(cfg().reserveTo||SQT)+' παίκτες, ώστε κανείς να μη μείνει χωρίς να μπορεί να κλείσει ρόστερ. Όσο γεμίζεις το ρόστερ, το απόθεμα μικραίνει.</p>'],
    activation:['Ενεργοποίηση κάρτας','<p>Μετά από κάθε απόκτηση δηλώνεις μέσα σε '+(cfg().activationHours||72)+' ώρες ότι έχεις την κάρτα στο eFootball. Μέχρι να ενεργοποιηθεί δεν μπορεί να παίξει· διάλεξε άλλον ενεργό παίκτη από το ρόστερ σου. Δεν προστίθεται αυτόματα αντικαταστάτης.</p>']}[k];if(!H)return;
    openM(`<div class="box help-detail"><div class="bh">${H[0]}</div>${H[1]}<div class="row" style="justify-content:flex-end"><button data-act="closeM">Κατάλαβα</button></div></div>`)},
  shareRes(id){shareResult(id)},shareSign(pid){shareSign(pid)},
  onbGo(k){onboarding(k)},onbEnd(){closeM()},
  rq(){},mgr(uid){openM(mgrCard(uid))},clubTab(k){S.clubTab=k;render(true);$(`#club-tab-${k}`)?.focus({preventScroll:true})},
  async confirm(id){if(await w(()=>rpc('efel_confirm_score',{p_match:+id}),'Το αποτέλεσμα μπήκε στη βαθμολογία'))stmtAsk(id)},
  async stmtSend(v){const [id,goals]=String(v).split('|');const t=$('#stmt_'+id),txt=(t?.value||'').trim(),picks=[];
    for(let i=0;i<(+goals||0);i++){const x=$(`#sc_${id}_${i}`)?.value;if(x)picks.push(x)}
    if(!picks.length&&txt.length<3)return toast('Διάλεξε σκόρερ ή γράψε δήλωση, αλλιώς πάτα «Όχι τώρα»');
    try{if(picks.length){const c={};for(const x of picks)c[x]=(c[x]||0)+1;await rpc('efel_match_scorers',{p_match:+id,p_items:Object.entries(c).map(([p,g])=>({player:+String(p).replace(/^s/,''),goals:g}))})}
      if(txt.length>=3)await rpc('efel_match_statement',{p_match:+id,p_body:txt});
      closeM();toast(picks.length&&txt?'Σκόρερ και δήλωση καταχωρήθηκαν':picks.length?'Οι σκόρερ καταχωρήθηκαν':'Η δήλωση πήγε στην εφημερίδα');await Promise.all([loadStatements(),loadHonours()]);render(true)}
    catch(e){toast(e?.message||'Δεν στάλθηκε')}},
  postMatch(id){stmtAsk(id)},
  async dispute(id){await w(()=>rpc('efel_dispute_score',{p_match:+id}),'Σημειώθηκε διαφωνία. Δηλώστε ξανά το σωστό σκορ.')},
  async reopen(id){await w(()=>rpc('efel_admin_reopen',{p_match:+id}),'Ο αγώνας άνοιξε ξανά και τα χρήματα αφαιρέθηκαν')},
  async proposeTime(id){const v=$('#tp_'+id)?.value;if(!v)return toast('Διάλεξε μέρα και ώρα');await w(()=>rpc('efel_propose_time',{p_match:+id,p_time:new Date(v).toISOString()}),'Η πρόταση ώρας στάλθηκε')},
  async acceptTime(id){await w(()=>rpc('efel_accept_time',{p_match:+id}),'Η ώρα συμφωνήθηκε')},
  actConfirm(pid){const p=pl(pid);openM(`<div class="box"><div class="bh">Ενεργοποίηση κάρτας</div>${pcardHTML(pid)}
    <label class="row" style="align-items:flex-start;gap:10px;margin:10px 0"><input type="checkbox" id="actTerms" style="min-height:auto;margin-top:4px"><span>Δηλώνω ότι έχω την κάρτα <b>${esc(p.name)}</b> (standard) στον λογαριασμό μου στο eFootball.</span></label>
    <div class="row" style="justify-content:flex-end"><button class="ghost" data-act="closeM">Άκυρο</button><button data-act="actDo" data-id="${esc(pid)}">Ενεργοποίηση</button></div></div>`)},
  async actDo(pid){if(!$('#actTerms')?.checked)return toast('Τσέκαρε τη δήλωση');closeM();await w(()=>rpc('efel_confirm_activation',{p_player:npid(pid),p_terms:true}),'Ο παίκτης ενεργοποιήθηκε')},
  async actUnable(pid){await w(()=>rpc('efel_declare_unable',{p_player:npid(pid)}),'Καταγράφηκε. Επίλεξε άλλον ενεργό παίκτη από το ρόστερ σου.')},
  leaveAsk(){const mt=myTeam();if(!mt)return;const o=(S.offers||[]).filter(x=>x.status==='open'&&x.from===mt.id).length;
    openM(`<div class="box"><div class="bh">Αποχώρηση από τη ${esc(mt.name)}<small>Δεν αναιρείται από εσένα</small></div>
     <ul class="small"><li>Γίνεσαι <b>θεατής</b>: βλέπεις τη λίγκα, αλλά δεν παίζεις και δεν κάνεις μεταγραφές.</li><li>Ο σύλλογος μένει με το ρόστερ και τα χρήματά του και περιμένει νέο manager.</li>${o?`<li>Ακυρώνονται ${o} ${o>1?'ανοιχτές προτάσεις σου':'ανοιχτή πρότασή σου'}.</li>`:''}<li>Για να ξαναμπείς χρειάζεται νέο αίτημα και έγκριση από τη διοργάνωση.</li></ul>
     <label class="small">Γράψε <b>ΑΠΟΧΩΡΗΣΗ</b> για επιβεβαίωση<input id="leave_ok" autocomplete="off"></label>
     <div class="row" style="justify-content:flex-end"><button class="ghost" data-act="closeM">Άκυρο</button><button class="danger" data-act="leaveClub">Αποχώρηση</button></div></div>`)},
  async leaveClub(){const mt=myTeam();if(!mt)return;if(($('#leave_ok')?.value||'').trim().normalize('NFD').replace(/\p{M}/gu,'').toUpperCase()!=='ΑΠΟΧΩΡΗΣΗ')return toast('Γράψε ΑΠΟΧΩΡΗΣΗ για επιβεβαίωση');closeM();await w(()=>rpc('efel_end_manager',{p_club:+mt.id,p_reason:'Αποχώρηση'}),'Αποχώρησες. Ο σύλλογος συνεχίζει και περιμένει νέο manager.')},
  calNav(d){const m=S.calM||new Date();S.calM=new Date(Date.UTC(m.getUTCFullYear(),m.getUTCMonth()+(+d),1,12));render(true)},
  calday(md){md=+md;const ms=S.matches.filter(m=>m.md===md);openM(`<div class="box"><div class="bh">${md}η αγωνιστική<small>${fmtD(mdDate(md))}</small></div>${ms.map(m=>`<div class="match"><div class="h">${tlink(m.home)} ${tdot(m.home)}</div><div class="score">${m.status==='final'||m.status==='reported'?`${m.hs} - ${m.as}`:'–'}</div><div class="a">${tdot(m.away)}${tlink(m.away)}</div><div class="mact">${m.status==='reported'?'<span class="small muted">Περιμένει επιβεβαίωση</span>':''}<button class="ghost" data-act="mcard" data-id="${m.id}">Καρτέλα</button></div></div>`).join('')}</div>`)},
  /* διοργάνωση */
  async setupWorld(){await w(()=>rpc('efel_setup_world'),'Ο κόσμος δημιουργήθηκε: 3 λίγκες, 24 σύλλογοι')},
  async saveCfg(){
    const amounts=['a_budget','a_wb','a_db'].map(readEuros);
    if(amounts.includes(null))return;
    const prizes=$('#a_pz').value.trim().split(/[,\s]+/).filter(Boolean).map(Number);
    if(!prizes.every(validEuros))return toast('Κάθε έπαθλο πρέπει να είναι πολλαπλάσιο των 1.000 €.');
    const set=(k,v)=>rpc('efel_set_config',{p_key:k,p_value:v});await w(async()=>{
      await set('budget',amounts[0]/EUR_PER_UNIT);await set('win_bonus',amounts[1]/EUR_PER_UNIT);await set('draw_bonus',amounts[2]/EUR_PER_UNIT);
      await set('prizes',prizes.map(v=>v/EUR_PER_UNIT));await set('bids_per_round',+$('#a_bpr').value);
      await set('season_start',$('#a_ss').value);await set('md_every_days',+$('#a_me').value);await set('phase',$('#a_phase').value);
      if(!!cfg().windowOpen!==$('#a_wo').checked)await set('window_open',$('#a_wo').checked);
      if(!!cfg().paceOn!==$('#a_pace').checked)await set('pace_enabled',$('#a_pace').checked)},'Αποθηκεύτηκε')},
  async openRound(){const v=$('#a_rc').value;if(!v)return toast('Βάλε ημερομηνία λήξης');await w(()=>rpc('efel_open_round',{p_closes:new Date(v).toISOString()}),'Ο γύρος άνοιξε')},
  async resolve(){await w(async()=>{const n=await rpc('efel_close_round');toast(`Ο γύρος έκλεισε: ${n} μεταγραφές`)})},
  async sim(n){const hum=$('#simHuman')?.checked!==false;S.simHuman=hum;let k=+n;if(n==='half'){const open=S.allMatches.filter(m=>m.status!=='final').map(m=>m.md),done=Math.min(...(open.length?open:[1]))-1,tot=Math.max(...S.allMatches.map(m=>m.md));k=Math.max(1,Math.ceil(tot/2)-done)}
    await w(async()=>{const r=await rpc('efel_admin_sim',{p_mds:k,p_human:hum});toast(`Παίχτηκαν ${r.simulated} αγώνες · ${r.market} κινήσεις αγοράς`)})},
  async scoutSend(){const link=($('#scLink')?.value||'').trim(),file=$('#scFile')?.files?.[0],note=($('#scNote')?.value||'').trim();S.discOpen=true;
    if(!file)return toast('Χρειάζεται screenshot της κάρτας από το παιχνίδι, να φαίνονται τιμή και rating.');if(link&&!/^https:\/\//i.test(link))return toast('Το link πρέπει να ξεκινά με https://');
    if(file&&(file.size>4e6||!/^image\/(png|jpeg|webp)$/.test(file.type)))return toast('Η εικόνα πρέπει να είναι PNG, JPG ή WEBP έως 4 MB.');
    await w(async()=>{let proof=null;if(file){const path=`${S.me}/scout-${Date.now()}.${file.type.split('/')[1]||'jpg'}`;const {error}=await sb.storage.from('proofs').upload(path,file,{contentType:file.type});if(error)throw error;proof=sb.storage.from('proofs').getPublicUrl(path).data.publicUrl}
      await rpc('efel_scout_request',{p_link:link||null,p_proof:proof,p_note:note||null})},'Το αίτημα στάλθηκε στη διοργάνωση')},
  async scoutWithdraw(id){S.discOpen=true;await w(()=>rpc('efel_scout_withdraw',{p_id:+id}),'Το αίτημα αποσύρθηκε')},
  async scoutApprove(id){const raw=($('#scPid_'+id)?.value||'').trim().replace(/^s/i,'');if(!/^\d+$/.test(raw))return toast('Γράψε το ID της κάρτας.');
    /* efel-prod351: οι τιμές/ανακαλύψεις κρατιούνται 2′ στη μνήμη· μετά την έγκριση ξαναφορτώνονται για να φανεί αμέσως το φόντο ανακάλυψης */
    await w(async()=>{await rpc('efel_admin_scout_decide',{p_id:+id,p_approve:true,p_player:Number(raw),p_note:($('#scDn_'+id)?.value||'').trim()||null});priceCache=null},'Εγκρίθηκε · μπήκε στον σύλλογο ως ανακάλυψη')},
  async scoutReject(id){await w(()=>rpc('efel_admin_scout_decide',{p_id:+id,p_approve:false,p_player:null,p_note:($('#scDn_'+id)?.value||'').trim()||null}),'Το αίτημα απορρίφθηκε')},
  async resetLeague(){let v;try{v=await rpc('efel_admin_reset_preview')}catch(e){return toast(e?.message||'Κάτι πήγε στραβά, δοκίμασε ξανά.')}
    const L=[['roster','παίκτες σε ρόστερ'],['matches','αγώνες (ξαναφτιάχνεται νέο πρόγραμμα)'],['offers','προτάσεις'],['bids','κρυφές προσφορές'],['rounds','γύροι προσφορών'],['friendlies','φιλικά'],['appearances','συμμετοχές'],['complaints','ενστάσεις'],['sanctions','κυρώσεις'],['archive','εγγραφές αρχείου σεζόν'],['news','ειδήσεις'],['availability','διαθεσιμότητες managers'],['scouting','αιτήματα scouting (και οι ανακαλύψεις)'],['managers','managers σε συλλόγους (αποδεσμεύονται)']];
    openM(`<div class="box"><div class="bh">Μηδενισμός λίγκας</div><p><b>Δεν αναιρείται από τη σελίδα.</b> Πριν σβηστεί οτιδήποτε, η βάση κρατά αντίγραφο ασφαλείας.</p>
    <p class="small">Θα σβηστούν:</p><ul class="small">${L.map(([k,t])=>`<li><b>${Number(v?.[k]||0).toLocaleString('el-GR')}</b> ${t}</li>`).join('')}</ul>
    <p class="small">Όλοι οι σύλλογοι ξεκινούν με ${exactMoney(v?.budget||0)}, η σεζόν γυρίζει στο 1, η φάση γίνεται «Χτίσιμο ομάδων» και η μεταγραφική κλείνει. Μένουν λογαριασμοί, προφίλ, ρυθμίσεις, κατάλογος παικτών, μηνύματα και ιστορικό ενεργειών.</p>
    <label class="small">Για επιβεβαίωση γράψε <b>ΜΗΔΕΝΙΣΜΟΣ</b><br><input id="resetConfirm" autocomplete="off" spellcheck="false"></label>
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="ghost" data-act="closeM">Άκυρο</button><button class="warn" data-act="resetLeagueGo">Μηδενισμός</button></div></div>`)},
  async resetLeagueGo(){const t=($('#resetConfirm')?.value||'').trim();if(t!=='ΜΗΔΕΝΙΣΜΟΣ')return toast('Γράψε ακριβώς: ΜΗΔΕΝΙΣΜΟΣ');
    closeM();await w(async()=>{const r=await rpc('efel_admin_reset_league',{p_confirm:t});toast(`Η λίγκα μηδενίστηκε · αντίγραφο ${r?.backup||''}`)})},
  async resetResults(){await w(async()=>{const n=await rpc('efel_admin_reset_results');toast(`Μηδενίστηκαν ${n} αγώνες`)})},
  async tick(){await w(async()=>{const r=await rpc('efel_admin_tick');toast(`Προσομοιώθηκαν ${r.simulated} αγώνες · ${r.market} κινήσεις αγοράς · ${r.expired} έληξαν · ${r.locked} κλειδώθηκαν`)})},
  async endSeason(){await w(()=>rpc('efel_end_season'),'Η σεζόν έκλεισε: αρχείο και έπαθλα')},
  async newSeason(){await w(()=>rpc('efel_new_season_fixtures'),'Βγήκε το πρόγραμμα της νέας σεζόν')},
  async saveTeam(id){await w(()=>rpc('efel_admin_club',{p_club:+id,p_name:$('#tn_'+id).value.trim(),p_abbr:$('#ta_'+id).value.trim(),p_color:$('#tc_'+id).value}),'Αποθηκεύτηκε')},
  async freeTeam(id){await w(()=>rpc('efel_end_manager',{p_club:+id,p_reason:'Απόφαση διοργάνωσης'}),'Ο σύλλογος ψάχνει manager')},
  async saveGate(){const gate=readEuros('a_hg');if(gate===null)return;await w(async()=>{await rpc('efel_set_config',{p_key:'home_gate',p_value:gate/EUR_PER_UNIT})},'Τα έσοδα έδρας αποθηκεύτηκαν')},
  paceGo(){const h=paceCard();if(!h)return goHash('#home');openM(`<div class="box pace-box"><div class="bh">Ρυθμός λίγκας</div>${h}</div>`)},
  async paceAdmin(id){const [c,on]=String(id).split(':');await w(async()=>{S.pace=await rpc('efel_admin_pace_vote',{p_club:+c,p_on:on==='1'})},on==='1'?'Σημειώθηκε εκ μέρους του συλλόγου':'Το πάτημα του συλλόγου αναιρέθηκε')},
  async paceVote(on){const inM=!!$('#mb .pace-box');await w(async()=>{S.pace=await rpc('efel_pace_vote',{p_on:on==='1'})},on==='1'?(S.pace?.stage==='round'?'Καταγράφηκε: ολοκλήρωσες τις προσφορές σου':'Καταγράφηκε: είσαι έτοιμος'):'Το πάτημα αναιρέθηκε');if(inM&&$('#mb .pace-box'))$('#mb .pace-box').innerHTML=`<div class="bh">Ρυθμός λίγκας</div>${paceCard()}`},
  async note(){const t=$('#a_note').value.trim();if(!t)return;await w(()=>rpc('efel_admin_note',{p_text:t,p_by:$('#a_by')?.value||'efel'}),'Δημοσιεύτηκε')}
};

document.addEventListener('click',async e=>{if(e.target.id==='ov'){closeM();return}
  const el=e.target.closest('[data-act]');if(!el||el.disabled)return;
  if(el.dataset.confirm&&!el.dataset.armed){el.dataset.armed='1';const t=el.textContent;el.textContent='Πάτα ξανά για επιβεβαίωση';setTimeout(()=>{if(el.isConnected){el.textContent=t;delete el.dataset.armed}},3500);return}
  if(!Object.hasOwn(A,el.dataset.act))return;
  const action=A[el.dataset.act];
  const keepFocus=el.matches('.star-detail[data-act="star"]')&&el===document.activeElement;
  el.disabled=true;el.dataset.busy='1';
  try{await action(el.dataset.id,el)}
  finally{
    el.disabled=false;delete el.dataset.busy;
    if(keepFocus&&el.isConnected&&document.activeElement===document.body)el.focus({preventScroll:true});
  }
});
document.addEventListener('input',e=>{if(e.target.matches('.euro-input'))e.target.setCustomValidity('');if(['ogp','cgp'].includes(e.target.id)){
  const preview=e.target.parentElement.querySelector('output');if(preview)preview.textContent=e.target.value===''?'':validEuros(e.target.valueAsNumber)?euroLabel(e.target.valueAsNumber/EUR_PER_UNIT):'Βήμα ποσού 1.000 €';
  return}if(e.target.id==='rq'){const q=e.target.value.trim().toLowerCase();for(const c of document.querySelectorAll('.rules section.card')){const hit=!q||c.textContent.toLowerCase().includes(q);c.hidden=!hit;for(const li of c.querySelectorAll('li'))li.classList.toggle('hit',!!q&&li.textContent.toLowerCase().includes(q))}return}if(e.target.id==='fq'){S.mf.q=e.target.value;S.mf.offset=0;mfPend()}});
function mfPend(){S.mfPending=true;document.querySelectorAll('.msearch').forEach(b=>b.classList.add('pending'))}
addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target?.id==='fq'){e.preventDefault();A.fsearch()}});
document.addEventListener('change',e=>{const t=e.target;if(/^(pr|fp)_/.test(t.id||'')&&t.closest('.proofbtn')){const f=t.files?.[0],sp=t.closest('.proofbtn').querySelector('span');t.closest('.proofbtn').classList.toggle('ok',!!f);if(sp)sp.innerHTML=f?'📷 ✓ Έτοιμο':'📷 Screenshot <b>*</b>'}});
document.addEventListener('change',e=>{if(e.target.id==='simHuman')S.simHuman=e.target.checked;if(e.target.id==='avf'){const f=e.target.files[0];if(!f)return;if(f.size>2e6)return toast('Η φωτογραφία πρέπει να είναι έως 2MB');const P=S.prof?.[S.me]||{},path=`${S.me}/avatar-${Date.now()}.${f.type.split('/')[1]||'jpg'}`;toast('Ανέβασμα…');
    sb.storage.from('avatars').upload(path,f,{upsert:true,contentType:f.type}).then(({error})=>{if(error)return toast('Δεν ανέβηκε: '+error.message);const url=sb.storage.from('avatars').getPublicUrl(path).data.publicUrl;closeM();
      w(()=>rpc('efel_update_profile',{p_name:'',p_efname:P.efootball_name||'',p_platform:P.platform||'',p_contact:P.contact||'',p_avatar:url}),'Η φωτογραφία σου ανέβηκε')})}if(e.target.id==='fsel'&&S.lu){S.lu.pos=null;S.lu.f=e.target.value;S.lu.dirty=1;S.sel=null;render(true)}{const M={fnat:'nat',fg:'g',fpos:'pos',fpmin:'pmin',fpmax:'pmax',fomin:'omin',fomax:'omax',fsort:'sort',fav:'av'};if(M[e.target.id]){S.mf[M[e.target.id]]=e.target.value;S.mf.offset=0;mfPend()}if(e.target.id==='faff'){S.mf.afford=e.target.checked;mfPend()}}});
document.addEventListener('toggle',event=>{if(!event.target.isConnected)return;if(event.target.matches('.market-filters'))S.mf.filters=event.target.open;if(event.target.matches('.scout-drawer'))S.scoutOpen=event.target.open},true);
document.addEventListener('focusout',()=>setTimeout(()=>{if(S.dirty)render()},0));
addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('.office-bubble:popover-open')&&!$('#ov').hidden)closeM()});
addEventListener('hashchange',()=>{if(curRoute()!==HOME&&!history.state){try{history.replaceState({efelPage:1},'',location.href)}catch{}}if(S.lu&&!S.lu.dirty&&!S.lu.saving)S.lu=null;S.sel=null;closeM({keepHist:true});S.offerFor=S._keep||null;S._keep=null;render(true);scrollTo(0,0);routeEnter();runAfterRender()});
function routeEnter(){const v=$('#view');if(!v||matchMedia('(prefers-reduced-motion: reduce)').matches)return;v.classList.remove('route-enter');void v.offsetWidth;v.classList.add('route-enter')}
$('#view')?.addEventListener('animationend',e=>{if(e.target.id==='view')e.target.classList.remove('route-enter')});
/* ================= ΕΜΠΕΙΡΙΑ: εφημερίδα, στιγμές, shortlist, ιστορία ================= */
const LS={get(k,d){try{const v=localStorage.getItem('efel_'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('efel_'+k,JSON.stringify(v))}catch(e){}}};
function toastAct(m,label,fn){const t=$('#toast');t.innerHTML=`<span>${esc(m)}</span> <button class="ghost sm" id="toastBtn">${esc(label)}</button>`;t.classList.add('on');clearTimeout(tt);
  $('#toastBtn').onclick=()=>{t.classList.remove('on');fn()};tt=setTimeout(()=>t.classList.remove('on'),10000)}
const fmtShort=d=>d.toLocaleDateString('el-GR',{weekday:'short',day:'numeric',month:'numeric',timeZone:'UTC'});
/* efel-prod285 (Billy 11/12 01:06): ίδιος κανόνας παντού με τη γραμμή «Παίζεται τώρα». Αγώνας με δηλωμένο σκορ δεν είναι live·
   μετάδοση μετρά 30 λεπτά από την έναρξή της, κλεισμένη ώρα από 5 λεπτά πριν έως 30 μετά. */
const liveFresh=(kind,id)=>liveOf(kind,id).filter(x=>Date.now()-Date.parse(x.started_at)<30*6e4);
const isLive=m=>m.status==='open'&&(liveFresh('m',m.id).length>0||!!m.tagreed&&Date.now()>Date.parse(m.tagreed)-5*6e4&&Date.now()<Date.parse(m.tagreed)+30*6e4);

/* ---------- shortlist και σύγκριση ---------- */
const shortSet=()=>new Set(LS.get('short_'+S.me,[]));
const starText=on=>on?'Αφαίρεση από παρακολούθηση':'Παρακολούθηση παίκτη';
const starBtn=(pid,detail=false)=>{const on=shortSet().has(pid),label=starText(on);return `<button type="button" class="star ${detail?'star-detail':''} ${on?'on':''}" data-act="star" data-id="${esc(pid)}" title="${label}" aria-label="${label}" aria-pressed="${on}">${on?'★':'☆'}${detail?' '+label:''}</button>`};
function updateStarButton(button,on){const label=starText(on);button.classList.toggle('on',on);button.setAttribute('aria-pressed',String(on));button.setAttribute('aria-label',label);button.title=label;button.textContent=(on?'★':'☆')+(button.classList.contains('star-detail')?' '+label:'')}

function shortPanel(){const ids=[...shortSet()];if(!ids.length)return '';const mt=myTeam(),f=S.fin;
  const ps=ids.map(pl),freeP=ps.filter(p=>!ownerOf(p.id)),cost=freeP.reduce((a,p)=>a+p.price,0);
  const rosterCount=mt?(mt.roster||[]).length:0,availableSlots=Math.max(0,MAXR-rosterCount),fits=freeP.length<=availableSlots;
  const valid=x=>x!==null&&x!==undefined&&Number.isFinite(Number(x));
  const hasFinance=f&&[f.free,f.reserve,f.reserve_to,f.roster,f.in_bids].every(valid);
  let estimate='';
  if(mt&&freeP.length&&!fits)estimate=`<span class="short-warning">Δεν χωρούν όλοι: διαθέσιμες θέσεις ${availableSlots}.</span>`;
  else if(mt&&freeP.length&&hasFinance&&Number(f.in_bids)>0)estimate='<span>Το διαθέσιμο μετά τις αγορές δεν υπολογίζεται όσο υπάρχουν ανοιχτές κρυφές προσφορές.</span>';
  else if(mt&&freeP.length&&hasFinance){
    const reserve=Math.max(0,Number(f.reserve)),reservedSlots=Math.max(0,Number(f.reserve_to)-Number(f.roster));
    const released=reservedSlots?Math.min(reserve,freeP.length*(reserve/reservedSlots)):0;
    const after=Number(f.free)-cost+released;
    estimate=`<span>Ενδεικτικά διαθέσιμα μετά: <b class="${after<0?'neg':''}">${exactMoney(after)}</b>.</span>`;
  }else if(mt&&freeP.length)estimate='<span>Το διαθέσιμο μετά τις αγορές δεν είναι διαθέσιμο αυτή τη στιγμή.</span>';
  return `<div class="panel short"><b>★ Λίστα παρακολούθησης (${ids.length})</b><div class="shortl">${ps.map(p=>{const o=ownerOf(p.id);return `<span class="schip">${cardImg(p,18,'thumb')}${plink(p.id)} <span class="muted">${p.efhubBase??p.ovr} · ${exactMoney(p.price)}${o?' · '+esc(o.abbr||o.name):''}</span>${acqBtn(p.id,'sm schip-act')}<button class="x" data-act="star" data-id="${esc(p.id)}" aria-label="Αφαίρεση">×</button></span>`}).join('')}</div>
   ${mt?`<div class="short-plan small"><b>Σχεδιασμός λίστας</b><span>Ελεύθεροι παίκτες: ${freeP.length} · σύνολο βασικών τιμών: <b>${exactMoney(cost)}</b>.</span><span>Διαθέσιμες θέσεις στο ρόστερ: ${availableSlots} από ${MAXR}.</span>${estimate}<span class="muted">Οι τελικές τιμές και οι περιορισμοί θέσης ελέγχονται κατά την απόκτηση.</span></div>`:''}</div>`}

function compareHTML(a,b){const P=[pl(a),pl(b)],D=P.map(p=>DET[p.name+'|'+p.ovr]),O=P.map(p=>ownerOf(p.id)),R=P.map((p,i)=>O[i]&&(O[i].roster||[]).find(r=>r.pid===p.id));
  const row=(lab,va,vb,num)=>{const hi=num&&va!=null&&vb!=null&&Number.isFinite(Number(va))&&Number.isFinite(Number(vb))&&Number(va)!==Number(vb)?(Number(va)>Number(vb)?0:1):-1;return `<tr><td class="${hi===0?'hi':''}"><b>${va??'—'}</b></td><td>${lab}</td><td class="${hi===1?'hi':''}"><b>${vb??'—'}</b></td></tr>`};
  const keys=[...new Set([...(D[0]?.st||[]).map(x=>x[0]),...(D[1]?.st||[]).map(x=>x[0])])],st=(d,k)=>(d?.st||[]).find(x=>x[0]===k)?.[1];
  return `<div class="box"><div class="bh">Σύγκριση</div><div class="cmpcards">${efelCard(a,140)}${efelCard(b,140)}</div><table class="cmp"><tbody>
   ${row('OVR',P[0].efhubBase??P[0].ovr,P[1].efhubBase??P[1].ovr,1)}${row('Θέση',esc(P[0].pos),esc(P[1].pos))}${row('Τιμή',exactMoney(P[0].price),exactMoney(P[1].price))}
   ${row('Ομάδα',O[0]?esc(O[0].name):'Ελεύθερος',O[1]?esc(O[1].name):'Ελεύθερος')}${row('Συμβόλαιο ως',R[0]?.cu??'—',R[1]?.cu??'—')}
   ${D[0]||D[1]?row('Ηλικία',D[0]?.a,D[1]?.a)+row('Ύψος',D[0]?.h,D[1]?.h,1)+row('Πόδι',esc(D[0]?.f||'—'),esc(D[1]?.f||'—')):''}
   ${keys.map(k=>row(SN[k]||k,st(D[0],k),st(D[1],k),1)).join('')}</tbody></table>
   ${!D[0]&&!D[1]?'<p class="small muted">Δεν υπάρχουν αναλυτικά στατιστικά για αυτούς τους παίκτες.</p>':''}</div>`}

/* ---------- ιστορικό συλλόγου και καριέρα manager ---------- */
function clubHistory(id){const t=team(id);const arc=(S.archive||[]).filter(a=>sid(a.club_id)===id).sort((a,b)=>a.season_no-b.season_no);
  const titles=arc.filter(a=>a.position===1);const fin=S.allMatches.filter(m=>m.status==='final'&&(m.home===id||m.away===id));
  let big=null;for(const m of fin){const f=m.home===id?m.hs:m.as,a=m.home===id?m.as:m.hs;if(f>a&&(!big||f-a>big.d||(f-a===big.d&&f>big.f)))big={d:f-a,f,a,m}}
  const rec=(t?.roster||[]).slice().sort((a,b)=>b.paid-a.paid)[0];
  return `<div class="small muted" style="margin:12px 0 4px">Βιτρίνα και ιστορία</div><div class="trophies">${titles.length?titles.map(a=>`<span class="trophy" title="Πρωταθλήτρια σεζόν ${a.season_no}">🏆<small>${a.season_no}</small></span>`).join(''):'<span class="small muted">Κανένας τίτλος ακόμα. Η πρώτη σεζόν γράφεται τώρα.</span>'}</div>
   <div class="kv">${arc.length?`<div>Σεζόν<b>${arc.map(a=>a.season_no+': '+a.position+'η').join(' · ')}</b></div>`:''}${big?`<div>Μεγαλύτερη νίκη<b>${big.f}-${big.a} vs ${tname(big.m.home===id?big.m.away:big.m.home)}</b></div>`:''}${rec?`<div>Μεταγραφή-ρεκόρ<b>${esc(pl(rec.pid).name)} · ${exactMoney(rec.paid)}</b></div>`:''}</div>`}
function badges(uid){const out=[],mt=S.all.find(t=>t.manager===uid);if(!mt)return out;
  const fin=S.allMatches.filter(m=>m.status==='final'&&(m.home===mt.id||m.away===mt.id)).sort((a,b)=>a.md-b.md);
  const res=fin.map(m=>{const f=m.home===mt.id?m.hs:m.as,a=m.home===mt.id?m.as:m.hs;return f>a?'W':f<a?'L':'D'});
  let run=0,best=0,wrun=0,wbest=0;for(const r of res){run=r==='L'?0:run+1;best=Math.max(best,run);wrun=r==='W'?wrun+1:0;wbest=Math.max(wbest,wrun)}
  if(res.includes('W'))out.push(['⚽','Πρώτη νίκη']);if(best>=5)out.push(['🛡️','5 αήττητα']);if(wbest>=3)out.push(['🔥','3 νίκες σερί']);
  if(fin.some(m=>(m.home===mt.id?m.hs:m.as)>=4))out.push(['🎯','4άρα']);if(fin.length>=10)out.push(['📅','10 αγώνες']);
  const allPaid=S.all.flatMap(t=>(t.roster||[]).map(r=>({t,r}))).sort((a,b)=>b.r.paid-a.r.paid)[0];if(allPaid&&allPaid.t.id===mt.id)out.push(['💰','Μεταγραφή-ρεκόρ']);
  const t=(S.archive||[]).filter(a=>a.manager_id===uid&&a.position===1).length;if(t)out.push(['🏆',t+(t>1?' τίτλοι':' τίτλος')]);
  return out}
/* efel-prod257 (Billy 8/12): η καριέρα μετρά από την πραγματική έναρξη της λίγκας (5/12)· οι αναθέσεις της δοκιμαστικής περιόδου δεν φαίνονται */
const CAREER_FROM=Date.parse('2026-12-05T12:00:00Z');
function careerHTML(uid){const h=(S.mgrHist||[]).filter(x=>x.user_id===uid&&Date.parse(x.started_at)>=CAREER_FROM).sort((a,b)=>Date.parse(a.started_at)-Date.parse(b.started_at)),b=badges(uid);
  return `<div class="small muted" style="margin:10px 0 4px">Καριέρα</div><div class="ros">${h.map(x=>`<div><span>${crest(team(sid(x.club_id)),16)} ${tname(sid(x.club_id))}</span><span class="muted small">από ${new Date(x.started_at).toLocaleDateString('el-GR')}${x.ended_at?' ως '+new Date(x.ended_at).toLocaleDateString('el-GR'):' · σήμερα'}${x.end_reason==='relegated'?' · <b class="cL">υποβιβασμός · απόλυση</b>':''}</span></div>`).join('')||'<div class="muted small">—</div>'}</div>
   <div class="badges">${b.map(([i,l])=>`<span class="badge">${i} ${l}</span>`).join('')||'<span class="small muted">Οι διακρίσεις κερδίζονται στο γήπεδο.</span>'}</div>`}

/* ---------- εφημερίδα EFEL ---------- */
/* prod97: σενάρια άρθρων (docs/paper_scenarios.md). Ανεστραμμένη πυραμίδα: αποτέλεσμα και σημασία πρώτα, μετά πλαίσιο, μετά τι ακολουθεί. */
const PAPER_WELCOME={kicker:'Φύλλο 0',head:'Καλώς ορίσατε στην EFEL',
  body:['Κύριοι, καλώς ορίσατε στην EFEL: την πρώτη, μοναδική και ρομαντική εμπειρία Master League στο eFootball, που κρατά αναλλοίωτους όσο γίνεται περισσότερους από τους πυλώνες της.',
   'Η EFEL δεν είναι μια λίγκα. Δεν είναι ακόμα ένα πρωτάθλημα. Είναι η στοχευμένη ανασκαφή όλων εκείνων των συναισθημάτων που μας έκαναν να αγαπήσουμε το παιχνίδι: ο ενθουσιασμός και το δέσιμο με παίκτες που κανείς άλλος δεν ξέρει ότι υπάρχουν στη βάση δεδομένων, η ισορροπία ενός ποδοσφαίρου χωρίς τα φανταχτερά skills του σύγχρονου eFootball.',
   'Δεν πήρατε μέρος σε ακόμα ένα πρωταθληματάκι. Στην EFEL δεν είσαι απλώς παίκτης: είσαι ιδιοκτήτης, προπονητής και ποδοσφαιριστής μαζί. Καλείσαι να διαχειριστείς τον προϋπολογισμό σου, να χτίσεις μια δυνατή ομάδα, να ψάξεις για διαμάντια και να τα φέρεις από το εξωτερικό, να χτίσεις σχέσεις με τους άλλους συλλόγους και να φτάσεις ως την κατάκτηση του πρωταθλήματος.',
   'Ξεχάστε όσα ξέρατε για τις συμβατικές λίγκες του Messenger και του Discord. Η EFEL είναι αυτόνομη, ζωντανή και γεμάτη εκπλήξεις, έτοιμες να τις ανακαλύψει όποιος ψάξει.']};
const PAPER={pick(a,seed){return a[Math.abs(seed|0)%a.length]},
  // ποια ιστορία είναι η μεγάλη της αγωνιστικής
  kind(m,ctx){const d=Math.abs(m.hs-m.as),W=m.hs>=m.as?m.home:m.away,L=W===m.home?m.away:m.home;
    if(m.hs===m.as)return m.hs>=3?'goalfest_draw':m.hs===0?'stalemate':'draw';
    if(xiAvg(team(L))-xiAvg(team(W))>=3)return 'upset';
    if(ctx.posBefore(W)<=3&&ctx.posBefore(L)<=3)return 'top_clash';
    if(d>=3)return 'thrashing';return 'narrow'},
  heads:{
    thrashing:[(W,L,ws,ls)=>`Περίπατος! Η ${W} διέλυσε την ${L} με ${ws}-${ls}`,(W,L,ws,ls)=>`${ws} γκολ, καμία συζήτηση: η ${W} ισοπέδωσε την ${L}`,(W,L,ws,ls)=>`Σαρωτική ${W}, «βαρύ» ${ws}-${ls} στην ${L}`],
    narrow:[(W,L,ws,ls)=>`Η ${W} λύγισε την ${L} (${ws}-${ls})`,(W,L,ws,ls)=>`Στο νήμα η ${W}: ${ws}-${ls} επί της ${L}`,(W,L,ws,ls)=>`Τρίποντο χαρακτήρα για την ${W} απέναντι στην ${L}`],
    upset:[(W,L,ws,ls)=>`ΣΟΚ! Η ${W} «πάγωσε» την ${L} με ${ws}-${ls}`,(W,L,ws,ls)=>`Ο Δαβίδ νίκησε τον Γολιάθ: ${W} – ${L} ${ws}-${ls}`,(W,L,ws,ls)=>`Κανείς δεν το περίμενε: η ${W} λύγισε τη φαβορί ${L}`],
    top_clash:[(W,L,ws,ls)=>`Η ${W} κέρδισε το ντέρμπι κορυφής (${ws}-${ls})`,(W,L,ws,ls)=>`Μάχη για την κορυφή: η ${W} πήρε το πάνω χέρι απέναντι στην ${L}`],
    draw:[(H,A,a,b)=>`Μοιρασιά στο ${H} – ${A} (${a}-${b})`,(H,A,a,b)=>`Κανείς δεν βγήκε κερδισμένος: ${H} – ${A} ${a}-${b}`],
    goalfest_draw:[(H,A,a,b)=>`Θρίλερ ${a}-${b} ανάμεσα σε ${H} και ${A}`,(H,A,a,b)=>`Πάρτι γκολ χωρίς νικητή: ${H} – ${A} ${a}-${b}`],
    stalemate:[(H,A)=>`Λευκή ισοπαλία στο ${H} – ${A}`,(H,A)=>`Μπετόν και στις δύο εστίες: ${H} – ${A} 0-0`]},
  kickers:{thrashing:'Ρεπορτάζ',narrow:'Ρεπορτάζ',upset:'Η έκπληξη της αγωνιστικής',top_clash:'Ντέρμπι κορυφής',draw:'Ρεπορτάζ',goalfest_draw:'Θρίλερ',stalemate:'Ρεπορτάζ'},
  article(m,hl,md,st){const pos=id=>st.findIndex(x=>x.id===id)+1;
    const before=standingsBefore(hl,md),posBefore=id=>before.findIndex(x=>x.id===id)+1||9,k=PAPER.kind(m,{posBefore});
    const W=m.hs>=m.as?m.home:m.away,L=W===m.home?m.away:m.home,ws=Math.max(m.hs,m.as),ls=Math.min(m.hs,m.as),draw=m.hs===m.as;
    const H=PAPER.pick(PAPER.heads[k],m.id*7+md);
    const head=draw?H(tlink(m.home),tlink(m.away),m.hs,m.as):H(tlink(W),tlink(L),ws,ls);
    const P=[];
    // 1. lead: αποτέλεσμα και σημασία
    if(draw)P.push(`Με ${m.hs}-${m.as} έληξε το ${tlink(m.home)} – ${tlink(m.away)} στην ${md}η αγωνιστική. Η ${tlink(m.home)} είναι ${pos(m.home)}η και η ${tlink(m.away)} ${pos(m.away)}η στη βαθμολογία.`);
    else{const up=md>1?posBefore(W)-pos(W):0;P.push(`Με ${ws}-${ls} επικράτησε η ${tlink(W)} της ${tlink(L)} στην ${md}η αγωνιστική${md===1?` και ξεκίνησε τη σεζόν ${pos(W)===1?'από την κορυφή':`στην ${pos(W)}η θέση`}`:up>0?` και ανέβηκε ${up} ${up>1?'θέσεις':'θέση'}, στην ${pos(W)}η`:pos(W)===1?' και κρατά την κορυφή':`, και βρίσκεται ${pos(W)}η`}.`)}
    // 2. πλαίσιο: δυνάμεις και φόρμα
    const fx=id=>st.find(x=>x.id===id)?.form||[],run=(f,c)=>{let n=0;for(const r of f.slice().reverse()){if(c(r))n++;else break}return n};
    if(k==='upset')P.push(`Στα χαρτιά η ${tlink(L)} ήταν φαβορί, με ενδεκάδα ${xiAvg(team(L))} μονάδων απέναντι σε ${xiAvg(team(W))}. Στο γήπεδο όμως η ${tlink(W)} ήταν καλύτερη εκεί που μετράει.`);
    else if(!draw){const n=run(fx(W),r=>r==='W');if(n>=2)P.push(`Είναι η ${n}η συνεχόμενη νίκη της ${tlink(W)}, που δείχνει να έχει βρει ρυθμό.`);
      const nl=run(fx(L),r=>r==='L');if(nl>=2)P.push(`Για την ${tlink(L)} είναι η ${nl}η σερί ήττα: ο manager της έχει δουλειά στο Γραφείο.`)}
    // 3. τι ακολουθεί
    const nxt=S.allMatches.find(x=>x.league_id===hl&&x.md===md+1&&(x.home===(draw?m.home:W)||x.away===(draw?m.home:W)));
    if(nxt){const me=draw?m.home:W,op=nxt.home===me?nxt.away:nxt.home;P.push(`Επόμενη υποχρέωση για την ${tlink(me)}: ${nxt.home===me?'υποδέχεται':'επισκέπτεται'} την ${tlink(op)} στην ${md+1}η αγωνιστική.`)}
    return {kicker:PAPER.kickers[k],head,body:P,crests:draw?[m.home,m.away]:[W,L]}},
  topSignings(n){return S.all.filter(t=>S.leagues.find(l=>l.id===t.league_id)?.kind==='human').flatMap(t=>(t.roster||[]).map(r=>({t,r}))).filter(x=>x.r.paid>0).sort((a,b)=>b.r.paid-a.r.paid).slice(0,n)},
  signingsBox(n=5){const L=PAPER.topSignings(n);if(!L.length)return '';
    return `<div class="psign"><h4>${L.length>1?`Οι ${L.length} ακριβότερες μεταγραφές`:'Η ακριβότερη μεταγραφή'}</h4><ol>${L.map(({t,r},i)=>`<li><span class="pnum">${i+1}</span>${cardImg(pl(r.pid),34,'thumb')}<span class="pinfo"><b>${esc(pl(r.pid).name)}</b><small>${crest(t,16)} ${tlink(t.id)}</small></span><b class="pval">${exactMoney(r.paid)}</b></li>`).join('')}</ol></div>`}};
function standingsBefore(lg,md){const keep=S.allMatches;try{S.allMatches=keep.filter(m=>!(m.league_id===lg&&m.md>=md));return standings(lg)}finally{S.allMatches=keep}}
/* prod189 (Billy 7/12): πρωτοσέλιδο της διοργάνωσης από config.paper_front = {from, until, kicker, head, body[], club, photo}.
   Φαίνεται από το from ως το until και μπαίνει στη θέση του κύριου άρθρου· όλα τα άλλα της εφημερίδας μένουν αυτόματα. */
function paperFront(){const f=S.paperFront;if(!f||!f.head)return null;const n=Date.now();
  if(f.from&&n<Date.parse(f.from))return null;if(f.until&&n>=Date.parse(f.until))return null;return f}
function paperFrontHTML(f){const t=f.club!=null?team(sid(f.club)):null,ph=/^[a-z0-9-]+\.webp$/.test(f.photo||'')?f.photo:'transfers.webp';
  return `${paperFlashHTML(f.flash)}<img class="paper-photo" src="assets/ui/${ph}" alt="Φωτογραφία πρωτοσέλιδου"><div class="pkicker">${esc(f.kicker||'Αποκλειστικό')}</div><div class="pheadrow">${t?crest(t,46):''}<h1 class="headline">${esc(f.head)}</h1>${t?crest(t,46):''}</div>${paperBy(f)}<div class="particle">${(Array.isArray(f.body)?f.body:[]).map((x,i)=>`<p${i?'':' class="lead"'}>${esc(x)}</p>`).join('')}</div>${paperSecond(f.second)}${paperSecond(f.third)}`}
/* efel-prod286 (Billy 10/12): ημερήσιο φύλλο με δύο υπογραφές. front.by/role = ποιος γράφει το πρώτο κομμάτι, front.second = το δεύτερο κομμάτι
   {by, role, kicker, head, body[]}, front.daily = η μέρα που καλύπτει το φύλλο. Τα παλιά φύλλα δεν έχουν αυτά τα πεδία και δείχνουν όπως πριν. */
/* efel-prod363 (Billy 22/12): μεγαλύτερα γράμματα στην εφημερίδα και κουμπιά Α−/Α+ (μένει η επιλογή), ώστε να διαβάζεται χωρίς zoom με τα δάχτυλα */
function paperZ(){if(S.pz==null){let v=1.1;try{v=+localStorage.getItem('efel_pz')||1.1}catch(e){}S.pz=Math.min(1.6,Math.max(.9,v))}return S.pz}
function paperZoomHTML(){return `<div class="pzoom" role="group" aria-label="Μέγεθος γραμμάτων"><button type="button" data-act="paperZoom" data-id="-1" aria-label="Μικρότερα γράμματα">Α−</button><button type="button" data-act="paperZoom" data-id="1" aria-label="Μεγαλύτερα γράμματα">Α+</button></div>`}
function paperBy(f){if(!f||!f.by)return '';return `<div class="pbyline"><b>${esc(f.by)}</b>${f.role?`<span>${esc(f.role)}</span>`:''}${f.daily?`<small>Καλύπτει: ${esc(f.daily)}</small>`:''}</div>`}
function paperSecond(s){if(!s||!s.head||!Array.isArray(s.body)||!s.body.length)return '';
  /* efel-prod367 (Billy 30/12): τρίτος συντάκτης, ο Χριστόφορος Παπακαμπίχτης με τη στήλη «Στο μπιχτό» (col:'mpixto') · front.third = τρίτο κομμάτι */
  const mp=s.col==='mpixto';
  return `<div class="psecond${mp?' pmpixto':''}">${mp?'<div class="mp-mast" aria-label="Στήλη Στο μπιχτό"><span>Στο μπιχτό</span><small>του Χριστόφορου Παπακαμπίχτη</small></div>':''}<div class="pkicker">${esc(s.kicker||s.role||'')}</div><h2 class="headline h2">${esc(s.head)}</h2>${mp?'':paperBy(s)}<div class="particle">${s.body.map((x,i)=>`<p${i?'':' class="lead"'}>${esc(x)}</p>`).join('')}</div></div>`}
/* efel-prod257 (Billy 8/12): «έκτακτο» πάνω στο πρωτοσέλιδο (paper_front.flash = {kicker, head, text}) χωρίς να χάνεται το άρθρο,
   και αρχείο με τα προηγούμενα φύλλα (config.paper_archive = [{no, date, front, briefs}]). */
function paperFlashHTML(x){if(!x||!x.head)return '';return `<div class="pflash"><span class="pflash-k">${esc(x.kicker||'Έκτακτο')}</span><b>${esc(x.head)}</b>${x.text?`<p>${esc(x.text)}</p>`:''}</div>`}
function paperArchiveHTML(){const L=(S.paperArchive||[]).slice().sort((a,b)=>(b.no||0)-(a.no||0));if(!L.length)return '';
  return `<div class="parchive"><h4>Προηγούμενα φύλλα</h4>${L.map(e=>`<button class="parch-item" data-act="paperOld" data-id="${esc(String(e.no))}"><span>Τεύχος ${esc(String(e.no))} · ${e.date?esc(fmtD(new Date(e.date))):''}</span><b>${esc(e.front.head)}</b></button>`).join('')}</div>`}
A.paperOld=function(no){const e=(S.paperArchive||[]).find(x=>String(x.no)===String(no));if(!e)return;
  openM(`<div class="box paper-old"><div class="bh">Τεύχος ${esc(String(e.no))}${e.date?' · '+esc(fmtD(new Date(e.date))):''}</div><section class="card paper"><div class="mast">Η ΕΦΗΜΕΡΙΔΑ ΤΗΣ EFEL</div>${paperFrontHTML(e.front)}${e.briefs&&Array.isArray(e.briefs.items)?paperBriefsHTML(e.briefs):''}</section></div>`)};
/* prod205 (Billy 7/12): «ένα-ένα τα νέα των συλλόγων» από config.paper_briefs = {head, kicker, items:[{club, head, text}]}.
   Όσο ισχύει το πρωτοσέλιδο (paper_front), μπαίνει κάτω από αυτό στη θέση του καλωσορίσματος. */
function paperBriefs(){const b=S.paperBriefs;if(!b||!Array.isArray(b.items)||!b.items.length||!paperFront())return null;return b}
function paperBriefsHTML(b){return `<div class="pbriefs-wrap"><div class="pbriefs-k">${esc(b.kicker||'Η αγορά σε 8 στήλες')}</div><h2 class="pbriefs-h">${esc(b.head||'Ένας-ένας οι σύλλογοι')}</h2><div class="pbriefs">${b.items.map(it=>{const t=it.club!=null?team(sid(it.club)):null;
  return `<article class="pbrief">${t?`<div class="pbrief-club">${crest(t,26)}<span>${esc(t.name)}</span></div>`:''}<h3>${esc(it.head||'')}</h3><p>${esc(it.text||'')}</p></article>`}).join('')}</div></div>`}
function paperWelcome(hl){const md1=S.allMatches.filter(m=>m.league_id===hl&&m.md===1);
  return `<section style="--pz:${paperZ()}" class="card paper"><a class="pclose" href="#home" aria-label="Κλείσιμο εφημερίδας">✕ Κλείσιμο</a>${paperZoomHTML()}<div class="mast">Η ΕΦΗΜΕΡΙΔΑ ΤΗΣ EFEL</div><div class="edition">${PAPER_WELCOME.kicker}${md1.length?' · Πρεμιέρα '+fmtD(mdDate(1)):''}</div>
  ${(()=>{const f=paperFront();return f?paperFrontHTML(f):`<img class="paper-photo" src="assets/ui/paper.webp" alt="Αίθουσα Τύπου με κάμερα"><div class="pkicker">Αποκλειστικό</div><h1 class="headline">${PAPER_WELCOME.head}</h1>`})()}
  <div class="pcrests">${S.all.filter(t=>t.league_id===hl).map(t=>crest(t,34)).join('')}</div>
  ${paperBriefs()?paperBriefsHTML(paperBriefs()):''}
  <div class="pcols pwel${paperBriefs()?' solo':''}">${paperBriefs()?'':`<div class="particle">${paperFront()?`<h4>${PAPER_WELCOME.head}</h4>`:''}${PAPER_WELCOME.body.map((x,i)=>`<p${i||paperFront()?'':' class="lead"'}>${esc(x)}</p>`).join('')}</div>`}
   <div>${PAPER.signingsBox(5)}${md1.length?`<h4>Η πρώτη αγωνιστική</h4>${md1.map(m=>`<div class="pres">${crest(team(m.home),18)} ${tlink(m.home)} <b>–</b> ${tlink(m.away)} ${crest(team(m.away),18)}</div>`).join('')}`:''}</div></div>
  ${paperArchiveHTML()}<p class="small muted">Το επόμενο φύλλο κυκλοφορεί με το πρώτο αποτέλεσμα.</p></section>`}
// prod113→prod143: δηλώσεις των προπονητών· μπαίνουν μόνο όσες γράφουν οι ίδιοι
const PRESS_AUTO={w:['«Πήραμε αυτό που ήρθαμε να πάρουμε. Συνεχίζουμε.»','«Σημαντική νίκη, αλλά έχουμε ακόμα δουλειά.»','«Συγχαρητήρια στα παιδιά, έπαιξαν σαν ομάδα.»'],
  l:['«Δεν ήταν η μέρα μας. Κοιτάμε τον επόμενο αγώνα.»','«Θα δούμε τι φταίξαμε και θα επιστρέψουμε.»','«Συγχαρητήρια στον αντίπαλο. Εμείς έχουμε δουλειά.»'],
  d:['«Δίκαιο αποτέλεσμα, σεβόμαστε τον αντίπαλο.»','«Ένας βαθμός είναι ένας βαθμός. Πάμε παρακάτω.»']};
// prod143 (Billy 2/12): δηλώσεις μόνο όταν τις γράφουν οι ίδιοι οι managers· καμία αυτόματη
function pressQuotes(m){if(!m)return '';const q=c=>{const s=stmtFor(m.id,c);if(!s)return '';
  return `<p class="pquote">«${esc(s.body.replace(/^[«"]|[»"]$/g,''))}» <small>— ο προπονητής της ${tlink(c)}</small></p>`};
  return q(m.home)+q(m.away)}
function vPaper(){const hl=S.leagues.find(l=>l.kind==='human')?.id;if(!hl)return '<section class="card empty">Δεν υπάρχει λίγκα ακόμα.</section>';
  const ms=S.allMatches.filter(m=>m.league_id===hl&&m.status==='final');if(!ms.length)return paperWelcome(hl);
  const md=Math.max(...ms.map(m=>m.md)),cur=ms.filter(m=>m.md===md),st=standings(hl),pos=id=>st.findIndex(s=>s.id===id)+1;
  const big=cur.slice().sort((a,b)=>Math.abs(b.hs-b.as)-Math.abs(a.hs-a.as)||(b.hs+b.as)-(a.hs+a.as))[0];
  const W=big.hs>=big.as?big.home:big.away,L=W===big.home?big.away:big.home,ws=Math.max(big.hs,big.as),ls=Math.min(big.hs,big.as);
  const head=big.hs===big.as?`Θρίλερ ${big.hs}-${big.as} ανάμεσα σε ${tlink(big.home)} και ${tlink(big.away)}`:ws-ls>=3?`Η ${tlink(W)} διέλυσε την ${tlink(L)} με ${ws}-${ls}`:`Η ${tlink(W)} λύγισε την ${tlink(L)} (${ws}-${ls})`;
  const lead=st[0],gap=st[1]?lead.pts-st[1].pts:0;
  const streak=st.map(s=>{let n=0;for(const f of s.form.slice().reverse()){if(f==='W')n++;else break}let u=0;for(const f of s.form.slice().reverse()){if(f!=='L')u++;else break}return {id:s.id,n,u}});
  const hot=streak.slice().sort((a,b)=>b.n-a.n)[0],unb=streak.slice().sort((a,b)=>b.u-a.u)[0];
  const ups=S.allMatches.filter(m=>m.league_id===hl&&m.status==='final'&&m.md>=md-1&&m.hs!==m.as).map(m=>{const w=m.hs>m.as?m.home:m.away,l=w===m.home?m.away:m.home;return {m,w,l,d:xiAvg(team(l))-xiAvg(team(w))}}).filter(x=>x.d>=3).sort((a,b)=>b.d-a.d)[0];
  const wk=Date.now()-7*864e5,tr=[];for(const n of S.news){if(n.ts<wk)continue;if(n.type==='transfer')tr.push({pid:n.pid,to:n.to,v:n.gp||0});if(n.type==='buy')tr.push({pid:n.pid,to:n.tid,v:n.price});if(n.type==='round')for(const i of n.items)tr.push({pid:i[1],to:i[0],v:i[2]})}
  const topTr=tr.sort((a,b)=>b.v-a.v)[0];
  const goals=cur.reduce((a,m)=>a+m.hs+m.as,0),att=st.slice().sort((a,b)=>b.gf-a.gf)[0],def=st.slice().sort((a,b)=>a.ga-b.ga)[0];
  const others=S.leagues.filter(l=>l.kind==='auto').map(l=>{const s=standings(l.id)[0];return s?`<li><b>${esc(l.name)}:</b> πρώτη η ${tlink(s.id)} με ${s.pts} βαθμούς</li>`:''}).join('');
  return `<section style="--pz:${paperZ()}" class="card paper"><a class="pclose" href="#home" aria-label="Κλείσιμο εφημερίδας">✕ Κλείσιμο</a>${paperZoomHTML()}<div class="mast">Η ΕΦΗΜΕΡΙΔΑ ΤΗΣ EFEL</div><div class="edition">Φύλλο ${md} · ${fmtD(mdDate(md))} · ${md}η αγωνιστική EFEL Premier</div>
  ${(()=>{const f=paperFront();if(f)return paperFrontHTML(f);const a=PAPER.article(big,hl,md,st);return `<img class="paper-photo" src="assets/ui/matches.webp" alt="Φωτισμένο γήπεδο από την πλάγια γραμμή"><div class="pkicker">${a.kicker}</div><div class="pheadrow">${crest(team(a.crests[0]),46)}<h1 class="headline">${a.head}</h1>${crest(team(a.crests[1]),46)}</div><div class="particle">${a.body.map((x,i)=>`<p${i?'':' class="lead"'}>${x}</p>`).join('')}${pressQuotes(big)}</div>`})()}${paperBriefs()?paperBriefsHTML(paperBriefs()):''}<p class="lead psum">${lead?`Στην κορυφή η ${tlink(lead.id)} με ${lead.pts} βαθμούς${gap?`, ${gap} μπροστά από τη ${tlink(st[1].id)}`:', ισόβαθμη με τη '+tlink(st[1]?.id)}.`:''}</p>
  <div class="pcols">
   <div><h4>Αποτελέσματα ${md}ης</h4>${cur.map(m=>`<div class="pres">${tlink(m.home)} <b>${m.hs}-${m.as}</b> ${tlink(m.away)}</div>${scorersLine(m)}`).join('')}<p class="small muted">${goals} γκολ στην αγωνιστική.</p></div>
   <div><h4>Σε φόρμα</h4>${hot&&hot.n>=2?`<p>🔥 Η <b>${tlink(hot.id)}</b> μετράει ${hot.n} συνεχόμενες νίκες.</p>`:''}${unb&&unb.u>=3?`<p>🛡️ Η <b>${tlink(unb.id)}</b> έχει να χάσει ${unb.u} αγώνες.</p>`:''}${ups?`<p>😮 <b>Έκπληξη:</b> η ${tlink(ups.w)} νίκησε την ${tlink(ups.l)}, που στα χαρτιά έχει ${ups.d} μονάδες πιο δυνατή ενδεκάδα.</p>`:''}${(S.top||[]).length?`<h4>Κούρσα Χρυσής Μπάλας</h4>${S.top.slice(0,3).map((x,i)=>`<p>${['🥇','🥈','🥉'][i]} <b>${esc(pl(spid(x.player_id)).name)}</b> (${tlink(sid(x.club_id))}) · ${x.goals} γκολ</p>`).join('')}`:''}<p>⚔️ Καλύτερη επίθεση: <b>${tlink(att.id)}</b> (${att.gf}). Καλύτερη άμυνα: <b>${tlink(def.id)}</b> (${def.ga}).</p>${(()=>{const cs={};for(const m of ms){if(m.as===0)cs[m.home]=(cs[m.home]||0)+1;if(m.hs===0)cs[m.away]=(cs[m.away]||0)+1}const top=Object.entries(cs).sort((a,b)=>b[1]-a[1])[0];return top?`<p>🧤 Clean sheets: <b>${tlink(sid(top[0]))}</b> με ${top[1]} ${top[1]>1?'αγώνες':'αγώνα'} χωρίς γκολ παθητικό.</p>`:''})()}</div>
   <div>${PAPER.signingsBox(5)}<h4>Αγορά</h4>${topTr?`<p>💰 Μεταγραφή της εβδομάδας: ο <b>${esc(pl(topTr.pid).name)}</b> στην ${tlink(topTr.to)} για ${exactMoney(topTr.v)}.</p>`:'<p class="muted">Ήσυχη εβδομάδα στην αγορά.</p>'}<p class="small">Μεταγραφική: ${windowText()}.</p><h4>Στις άλλες λίγκες</h4><ul>${others}</ul></div>
  </div>${paperArchiveHTML()}<p class="small muted">Η εφημερίδα γράφεται αυτόματα μόνο από πραγματικά αποτελέσματα και κινήσεις της λίγκας.</p></section>`}

/* prod144 (Billy 2/12): δεύτερο φύλλο «Παρασκήνιο» με τα λιγότερο σημαντικά νέα */
function paperTabs(k){return `<div class="seg paper-tabs" role="tablist"><button type="button" role="tab" aria-selected="${k===1}" class="${k===1?'on':''}" data-act="paperSheet" data-id="1">Φύλλο 1 · Πρωτοσέλιδο</button><button type="button" role="tab" aria-selected="${k===2}" class="${k===2?'on':''}" data-act="paperSheet" data-id="2">Φύλλο 2 · Παρασκήνιο</button></div>`}
A.paperSheet=k=>{S.paperSheet=+k||1;render(true);scrollTo(0,0)};
A.paperZoom=d=>{S.pz=Math.round(Math.min(1.6,Math.max(.9,paperZ()+(+d>0?.1:-.1)))*100)/100;try{localStorage.setItem('efel_pz',String(S.pz))}catch(e){}document.querySelectorAll('#view .paper').forEach(e=>e.style.setProperty('--pz',S.pz))};
function vPaper2(){const hl=S.leagues.find(l=>l.kind==='human')?.id,wk=Date.now()-7*864e5,hum=id=>{const t=team(id);return t&&!t.is_auto};
  const rum=S.news.filter(n=>n.type==='rumor'&&n.ts>=wk).slice(0,6);
  const fr=(S.friendlies||[]).filter(f=>f.status==='final'&&Date.parse(f.updated_at||f.created_at||0)>=wk).sort((a,b)=>Date.parse(b.updated_at||0)-Date.parse(a.updated_at||0)).slice(0,8);
  const auto=S.leagues.filter(l=>l.kind!=='human').map(l=>{const ms=S.allMatches.filter(m=>m.league_id===l.id&&m.status==='final');if(!ms.length)return '';const md=Math.max(...ms.map(m=>m.md)),st=standings(l.id);
    return `<h4>${esc(l.name)} · ${md}η</h4>${ms.filter(m=>m.md===md).map(m=>`<div class="pres">${tlink(m.home)} <b>${m.hs}-${m.as}</b> ${tlink(m.away)}</div>`).join('')}${st[0]?`<p class="small muted">Πρώτη η ${tlink(st[0].id)} με ${st[0].pts} βαθμούς.</p>`:''}`}).join('');
  const quotes=(S.stmts||[]).filter(x=>Date.parse(x.created_at||0)>=wk).slice(0,6).map(x=>{const m=S.allMatches.find(y=>String(y.id)===String(x.match_id));
    return `<p class="pquote">«${esc(String(x.body).replace(/^[«"]|[»"]$/g,''))}» <small>— ο προπονητής της ${tlink(sid(x.club_id))}${m?` μετά το ${tname(m.home)} ${m.hs}-${m.as} ${tname(m.away)}`:''}</small></p>`}).join('');
  const lost=S.all.filter(t=>hum(t.id)&&t.manager).map(t=>{const ls=S.prof?.[t.manager]?.last_seen;return {t,d:ls?Math.floor((Date.now()-Date.parse(ls))/864e5):null}}).filter(x=>x.d!=null&&x.d>=2).sort((a,b)=>b.d-a.d).slice(0,4);
  const next=hl?S.allMatches.filter(m=>m.league_id===hl&&m.status!=='final'&&m.tagreed&&Date.parse(m.tagreed)>=Date.now()-3*36e5).sort((a,b)=>Date.parse(a.tagreed)-Date.parse(b.tagreed)).slice(0,6):[];
  const sec=(h,b)=>b?`<div><h4>${h}</h4>${b}</div>`:'';
  const body=[sec('Ο Φαμπρίτσιο Ρουφιάνο αποκαλύπτει',rum.map(n=>`<p>🗞️ ${newsLine(n).h}</p>`).join('')),
    sec('Φιλικά της εβδομάδας',fr.map(f=>`<div class="pres">${tlink(f.home)} <b>${f.hg}-${f.ag}</b> ${tlink(f.away)}</div>`).join('')),
    sec('Είπαν',quotes),sec('Στις άλλες λίγκες',auto),
    sec('Ποιος χάθηκε;',lost.map(x=>`<p>👀 Ο manager της ${tlink(x.t.id)} έχει να φανεί ${x.d} μέρες.</p>`).join('')),
    sec('Κλεισμένα ραντεβού',next.map(m=>`<div class="pres">${tlink(m.home)} – ${tlink(m.away)} <small class="muted">${fmtDT(m.tagreed)}</small></div>`).join(''))].filter(Boolean);
  return `<section style="--pz:${paperZ()}" class="card paper paper2"><a class="pclose" href="#home" aria-label="Κλείσιμο εφημερίδας">✕ Κλείσιμο</a>${paperZoomHTML()}<div class="mast">Η ΕΦΗΜΕΡΙΔΑ ΤΗΣ EFEL</div><div class="edition">Φύλλο 2 · Παρασκήνιο · ${fmtD(new Date())}</div>${paperTabs(2)}
   ${body.length?`<div class="pcols">${body.join('')}</div>`:'<p class="muted">Ήσυχη εβδομάδα στα παρασκήνια. Το φύλλο γεμίζει με φιλικά, δηλώσεις, φήμες μεταγραφών και αποτελέσματα των άλλων λιγκών.</p>'}
   <p class="small muted">Και αυτό το φύλλο γράφεται μόνο από πραγματικές κινήσεις της λίγκας.</p></section>`}
{const base=vPaper;vPaper=function(){if(S.paperSheet===2)return vPaper2();const h=base();
  const fr=S.news.find(n=>n.type==='front'&&n.ts>=Date.now()-48*36e5),mine=lvl(S.me)>=9&&myTeam()&&!S.news.some(n=>n.type==='front'&&n.user===S.me&&n.ts>=Date.now()-120*864e5);
  const top=(fr?`<div class="pfront">${crest(team(fr.tid),40)}<div><small>Αποκλειστικό · ${tname(fr.tid)}</small><h2>${esc(fr.text)}</h2></div></div>`:'')+(mine?`<p class="small"><button class="ghost sm" data-act="myFront">✍️ Το δικό μου πρωτοσέλιδο (level 9)</button></p>`:'');
  return h.replace(/(<div class="edition">[^<]*<\/div>)/,'$1'+paperTabs(1)+top)}}
A.myFront=()=>openM(`<div class="box"><div class="bh">Το δικό σου πρωτοσέλιδο</div><p class="small">Μία φορά τη σεζόν γράφεις εσύ τον τίτλο της εφημερίδας. Μένει στην κορυφή για 48 ώρες.</p><input id="mf_t" maxlength="90" placeholder="π.χ. Η Real δεν σταματά πουθενά"><div class="row" style="justify-content:flex-end;margin-top:10px"><button data-act="myFrontGo">Δημοσίευση</button></div></div>`);
A.myFrontGo=async()=>{const t=($('#mf_t')?.value||'').trim();if(await w(()=>rpc('efel_my_front',{p_text:t}),'Το πρωτοσέλιδο δημοσιεύτηκε'))closeM()};
/* ---------- στιγμές: αποκάλυψη γύρου και υπογραφή ---------- */
function showReveal(n){LS.set('seenRound_'+S.me,n.ts);const it=n.items.slice(0,16);
  openM(`<div class="box reveal"><div class="bh">Κλείσιμο γύρου ${n.round}<small>${n.items.length} μεταγραφές</small></div><p class="small muted">Οι φάκελοι ανοίγουν…</p><div class="rlist">${it.map((i,k)=>`<div class="ritem" style="animation-delay:${k*0.9}s">${cardImg(pl(i[1]),26,'thumb')}<span>Ο <b>${esc(pl(i[1]).name)}</b> πάει στη…</span><b class="rto" style="animation-delay:${k*0.9+0.6}s">${crest(team(i[0]),18)} ${tname(i[0])} <span class="muted small">${exactMoney(i[2])}${i[3]>1?' · '+i[3]+' προσφορές':''}</span></b></div>`).join('')}</div>
  ${n.items.length>16?`<p class="small muted">και άλλες ${n.items.length-16} στα Νέα.</p>`:''}<div class="row" style="justify-content:flex-end"><button data-act="closeM">Κλείσιμο</button></div></div>`)}
function confetti(){return `<div class="confetti">${Array.from({length:28},(_,i)=>`<i style="left:${(i*37)%100}%;animation-delay:${(i%7)*0.12}s;background:${['#f5c542','#2b8fe8','#e1262d','#1f9d55','#fff'][i%5]}"></i>`).join('')}</div>`}
function showSigning(pid){const mt=myTeam();openM(`<div class="box signing">${confetti()}<div class="bh">Νέα μεταγραφή!</div><div class="flip">${efelCard(pid,180)}</div>
  <h2 class="welcome">Καλώς ήρθες στη ${esc(mt?.name||'')}, ${esc(pl(pid).name)}!</h2><p class="small muted" style="text-align:center">Μην ξεχάσεις να ενεργοποιήσεις την κάρτα από το Γραφείο μέσα σε ${cfg().activationHours||72} ώρες.</p>
  <div class="row" style="justify-content:center"><button data-act="shareSign" data-id="${esc(pid)}">Κοινοποίηση</button><button class="ghost" data-act="closeM">Συνέχεια</button></div></div>`)}
/* Έναρξη σεζόν: παρουσίαση με τη σύνοψη του χτισίματος (config.kickoff), μία φορά σε κάθε χρήστη */
function kickoffLive(){const k=cfg().kickoff;return !!k&&cfg().phase==='season'&&+k.season===(cfg().seasonNo||1)&&Date.now()-Date.parse(k.at)<7*864e5}
function kickoffPending(){return kickoffLive()&&Date.parse(cfg().kickoff.at)>LS.get('seenKick_'+S.me,0)}
/* Billy 11/12: η κάρτα στην αρχική μένει 24 ώρες (ήταν 7 μέρες). Η παρουσίαση της έναρξης μένει 7 μέρες, για όποιον δεν έχει μπει ακόμα. */
function kickoffBanner(){if(!kickoffLive()||Date.now()-Date.parse(cfg().kickoff.at)>=864e5)return '';const k=cfg().kickoff,open=cfg().windowOpen&&Date.parse(k.window_until)>Date.now();
  return `<section class="pnl kick-banner"><div><b>Η σεζόν ${esc(k.season)} ξεκίνησε!</b><span class="small">${open?`Μεταγραφική ανοιχτή ως ${fmtDT(k.window_until)} · η 1η αγωνιστική παίζεται`:'Η 1η αγωνιστική παίζεται'}</span></div><button class="ghost" data-act="kickoff">Σύνοψη χτισίματος</button></section>`}
function showKickoff(){const k=cfg().kickoff;if(!k)return;LS.set('seenKick_'+S.me,Date.now());
  const T=k.totals||{},mt=myTeam(),nm=id=>esc(pl(spid(id)).name||'—'),cl=(k.clubs||[]).map(c=>({...c,t:team(sid(c.club))})).filter(c=>c.t).sort((a,b)=>(b.avg||0)-(a.avg||0));
  const top=(k.top||[])[0],b=k.battle,d=k.discovery,open=Date.parse(k.window_until)>Date.now();
  const stat=(v,l)=>`<div class="kstat"><b>${v}</b><span>${l}</span></div>`;
  const m1=mt?(S.allMatches||[]).find(m=>m.md===1&&(m.home===mt.id||m.away===mt.id)):null,opp=m1?team(m1.home===mt.id?m1.away:m1.home):null;
  const s1=`<div class="ks s1"><div class="kk">Τέλος χτισίματος · Σεζόν ${esc(k.season)}</div><h2>Οι ομάδες είναι έτοιμες</h2>
    <div class="kcrests">${cl.map(c=>crest(c.t,40)).join('')}</div>
    <div class="kstats">${stat(T.transfers||0,'μεταγραφές')}${stat(euroLabel(T.spent||0),'ξοδεύτηκαν')}${stat(T.bids||0,'κρυφές προσφορές')}${stat(T.rounds||0,'γύροι')}${T.disc?stat(T.disc,'ανακαλύψεις'):''}</div></div>`;
  const s2=`<div class="ks s2"><div class="kk">Τα μεγάλα ονόματα</div>${top?`<div class="khero">${efelCard(spid(top[0]),150)}<div><h3>Η ακριβότερη μεταγραφή</h3><p><b>${nm(top[0])}</b> στην ${tname(sid(top[1]))} για <b>${euroLabel(top[2])}</b>.</p>${(k.top||[]).slice(1).map(x=>`<p class="small muted">${nm(x[0])} · ${tname(sid(x[1]))} · ${euroLabel(x[2])}</p>`).join('')}</div></div>`:''}
    ${b&&b.player?`<div class="kfact"><h3>Η μεγαλύτερη μάχη</h3><p>${b.n} σύλλογοι ήθελαν τον <b>${nm(b.player)}</b> στον ${b.round}ο γύρο. Τον πήρε η ${tname(sid(b.club))} με ${euroLabel(b.amount)}${b.second?` (η επόμενη προσφορά ήταν ${euroLabel(b.second)})`:''}.</p></div>`:''}
    ${d?`<div class="kfact"><h3>Η ανακάλυψη</h3><p>Ο <b>${nm(d[0])}</b> είναι η καλύτερη ανακάλυψη scouting: τον βρήκε η ${tname(sid(d[1]))} και πλήρωσε ${euroLabel(d[2])}.</p></div>`:''}</div>`;
  const s3=`<div class="ks s3"><div class="kk">Οι ${cl.length} ομάδες</div><h3>Ποιος έχτισε τι</h3><div class="ktable">${cl.map((c,i)=>`<div class="krow${mt&&c.t.id===mt.id?' me':''}"><span class="kpos">${i+1}</span>${crest(c.t,26)}<span class="kname"><b>${esc(c.t.name)}</b><small>Αστέρι: ${nm(c.star)}</small></span><span class="knum"><b>${c.avg??'—'}</b><small>ενδεκάδα</small></span><span class="knum"><b>${c.n}</b><small>παίκτες</small></span><span class="knum kmoney"><b>${euroLabel(c.spent)}</b><small>ξόδεψε</small></span></div>`).join('')}</div><p class="small muted">Κατάταξη με τον μέσο όρο OVR των 11 καλύτερων κάθε ομάδας.</p></div>`;
  const s4=`<div class="ks s4">${confetti()}<div class="kk">Σεζόν ${esc(k.season)}</div><h2 class="kbig">Η σεζόν ξεκινά!</h2>
    <p class="klead">Η 1η αγωνιστική παίζεται από σήμερα. Οι ημερομηνίες όλων των αγωνιστικών είναι στο πρόγραμμα.</p>
    ${opp?`<div class="kmatch">${crest(mt,44)}<span><small>Η πρεμιέρα σου</small><b>${esc(team(m1.home).name)} – ${esc(team(m1.away).name)}</b></span>${crest(opp,44)}</div>`:''}
    <p class="small">${open?`Η μεταγραφική είναι ανοιχτή για 24 ώρες, ως <b>${fmtDT(k.window_until)}</b>: ελεύθεροι στη βασική τους τιμή, προτάσεις μεταξύ managers και αποδεσμεύσεις.`:'Η μεταγραφική της έναρξης έκλεισε. Η επόμενη είναι στη μεσοπερίοδο.'}</p></div>`;
  openM(`<div class="box kickoff" data-step="1">${s1}${s2}${s3}${s4}
    <div class="knav"><span class="kdots"><i></i><i></i><i></i><i></i></span><button class="knext" data-act="kickNext">Συνέχεια</button><button class="kgo" data-act="kickGo">${mt?'Οι αγώνες μου':'Πρόγραμμα αγώνων'}</button><button class="ghost kclose" data-act="closeM">Κλείσιμο</button></div></div>`)}
function momentsCheck(){const mt=myTeam();if(!$('#ov').hidden)return;if(!mt){if(kickoffPending())showKickoff();return}
  const ids=new Set((mt.roster||[]).map(r=>r.pid));if(S._myRos&&S._myRosClub===mt.id){const nw=[...ids].filter(x=>!S._myRos.has(x));S._myRos=ids;if(nw.length){showSigning(nw[0]);return}}else{S._myRosClub=mt.id;S._myRos=ids}
  const r=S.news.find(n=>n.type==='round');if(r&&r.ts>LS.get('seenRound_'+S.me,0)&&Date.now()-r.ts<3*864e5){showReveal(r);return}
  if(kickoffPending())showKickoff()}

/* ---------- εικόνες για κοινοποίηση ---------- */
async function shareCanvas(cv,name,text){const blob=await new Promise(r=>cv.toBlob(r,'image/png'));const file=new File([blob],name,{type:'image/png'});
  if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],text});return}catch(e){}}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();toast('Η εικόνα κατέβηκε')}
function canvasBase(){const cv=document.createElement('canvas');cv.width=cv.height=1080;const x=cv.getContext('2d');const g=x.createLinearGradient(0,0,0,1080);g.addColorStop(0,'#132a55');g.addColorStop(1,'#050b18');x.fillStyle=g;x.fillRect(0,0,1080,1080);
  x.strokeStyle='rgba(255,255,255,.05)';x.lineWidth=40;for(let i=-1080;i<2160;i+=110){x.beginPath();x.moveTo(i,0);x.lineTo(i+700,1080);x.stroke()}
  x.fillStyle='#f5c542';x.font='italic 900 64px "Fira Sans Condensed",sans-serif';x.textAlign='center';x.fillText('EFEL',540,110);x.fillStyle='#cfe0ff';x.font='600 28px "Fira Sans",sans-serif';x.fillText('eFootball Evolution League',540,150);return [cv,x]}
function clubDisc(x,t,cx,cy,r){x.fillStyle=t?.color||'#456';x.beginPath();x.arc(cx,cy,r,0,7);x.fill();x.lineWidth=8;x.strokeStyle='#fff';x.stroke();x.fillStyle='#fff';x.font=`900 ${r*0.62}px "Fira Sans Condensed",sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillText(t?.abbr||'?',cx,cy+4);x.textBaseline='alphabetic'}
async function shareResult(id){const m=S.allMatches.find(x=>x.id===id);if(!m)return;const [cv,x]=canvasBase(),H=team(m.home),Aw=team(m.away),st=standings(m.league_id),p=k=>st.findIndex(s=>s.id===k)+1;
  x.fillStyle='#fff';x.font='700 34px "Fira Sans",sans-serif';x.fillText(`${leagueName(m.league_id)} · ${m.md}η αγωνιστική`,540,260);
  clubDisc(x,H,290,520,150);clubDisc(x,Aw,790,520,150);x.fillStyle='#f5c542';x.font='900 190px "Fira Sans Condensed",sans-serif';x.textAlign='center';x.fillText(`${m.hs}-${m.as}`,540,590);
  x.fillStyle='#fff';x.font='800 46px "Fira Sans Condensed",sans-serif';x.fillText(H?.name||'',290,740);x.fillText(Aw?.name||'',790,740);
  x.fillStyle='#9fb3d1';x.font='600 30px "Fira Sans",sans-serif';x.fillText(`${p(m.home)}η θέση`,290,790);x.fillText(`${p(m.away)}η θέση`,790,790);
  x.fillStyle='#cfe0ff';x.font='600 30px "Fira Sans",sans-serif';x.fillText(m.hs===m.as?'Ισοπαλία':(m.hs>m.as?H:Aw)?.name+' νίκησε',540,920);
  await shareCanvas(cv,`efel-${m.md}-${H?.abbr}-${Aw?.abbr}.png`,`${H?.name} ${m.hs}-${m.as} ${Aw?.name} · EFEL`)}
async function shareSign(pid){const p=pl(pid),mt=myTeam(),[cv,x]=canvasBase();x.fillStyle='#fff';x.font='800 40px "Fira Sans Condensed",sans-serif';x.fillText('ΝΕΑ ΜΕΤΑΓΡΑΦΗ',540,250);
  if(p.img){const im=new Image();im.src=`sp/${Math.floor((p.img-1)/100)}.webp`;await new Promise(r=>{im.onload=r;im.onerror=r});const k=(p.img-1)%100,c=k%10,rw=Math.floor(k/10);
    x.save();x.beginPath();x.arc(540,500,180,0,7);x.clip();x.drawImage(im,c*120+47,rw*170+15,64,64,360,320,360,360);x.restore()}else{clubDisc(x,{color:'#284a86',abbr:p.name.split(' ').map(w=>w[0]).join('').slice(0,2)},540,500,180)}
  x.lineWidth=10;x.strokeStyle='#f5c542';x.beginPath();x.arc(540,500,185,0,7);x.stroke();
  x.fillStyle='#f5c542';x.font='900 120px "Fira Sans Condensed",sans-serif';x.fillText(p.ovr,200,420);x.font='800 40px "Fira Sans Condensed",sans-serif';x.fillText(p.pos,200,470);
  x.fillStyle='#fff';x.font='900 72px "Fira Sans Condensed",sans-serif';x.fillText(p.name.toUpperCase(),540,780);x.fillStyle='#cfe0ff';x.font='700 40px "Fira Sans",sans-serif';x.fillText(`Καλώς ήρθες στη ${mt?.name||''}!`,540,850);
  clubDisc(x,mt,540,960,60);await shareCanvas(cv,`efel-${p.name.replace(/\s+/g,'-')}.png`,`${p.name} στη ${mt?.name} · EFEL`)}

/* ---------- οδηγός πρώτης εισόδου ---------- */
const ONB=[['Καλώς ήρθες στην EFEL!','Μια ζωντανή λίγκα σαν το παλιό Master League. Αναλαμβάνεις σύλλογο, χτίζεις ρόστερ 25 παικτών με budget, παίζεις τους αγώνες σου στο eFootball και δηλώνεις το σκορ εδώ.'],
  ['Η αγορά','Ελεύθερους παίκτες τους παίρνεις με κρυφές προσφορές στους γύρους ή στη βασική τιμή όταν είναι ανοιχτή η μεταγραφική. Παίκτη άλλου τον ζητάς με πρόταση, και μπορείς να κάνεις αντιπρόταση. Κάθε παίκτης ανήκει σε έναν μόνο σύλλογο.'],
  ['Οι αγώνες','Από το ημερολόγιο δηλώνεις διαθεσιμότητα και προτείνεις ώρα αγώνα ή φιλικού. Παίζετε στο eFootball, ένας δηλώνει το σκορ και ο άλλος το επιβεβαιώνει. Νίκες και θέσεις φέρνουν έσοδα.'],
  ['Έτοιμος;','Μέχρι να πάρεις ομάδα είσαι θεατής: βλέπεις όλη τη λίγκα. Διάλεξε έναν ελεύθερο σύλλογο από τις Ομάδες και κάνε αίτημα· η διοργάνωση το εγκρίνει και σε ειδοποιεί. Συμπλήρωσε και το προφίλ σου (πλατφόρμα και πώς σε βρίσκουν).']];
function onboarding(k){k=+k||0;const [t,b]=ONB[k];openM(`<div class="box onb"><div class="bh">${t}<small>${k+1}/${ONB.length}</small></div><p>${b}</p><div class="dots">${ONB.map((_,i)=>`<i class="${i===k?'on':''}"></i>`).join('')}</div>
  <div class="row" style="justify-content:space-between"><button class="ghost" data-act="onbEnd">Παράλειψη</button>${k<ONB.length-1?`<button data-act="onbGo" data-id="${k+1}">Επόμενο →</button>`:`<a href="#teams"><button data-act="onbEnd">Διάλεξε σύλλογο</button></a>`}</div></div>`)}

/* ---------- πίνακας ελέγχου διοργάνωσης ---------- */
function adminDash(){const hl=S.leagues.find(l=>l.kind==='human')?.id,today=Date.now();
  const H=S.allMatches.filter(m=>m.league_id===hl&&m.status!=='final');
  const dis=H.filter(m=>m.status==='disputed'),stale=H.filter(m=>m.status==='reported'&&m.up&&today-Date.parse(m.up)>48*36e5),late=H.filter(m=>m.status!=='disputed'&&isOverdue(m));
  const free=S.all.filter(t=>!t.is_auto&&!t.guest&&!t.manager),acts=S.all.filter(t=>!t.is_auto).flatMap(t=>(t.roster||[]).filter(r=>r.activation==='pending'&&r.deadline&&Date.parse(r.deadline)-today<24*36e5).map(r=>({t,r})));
  const tile=(n,l,list)=>`<div class="tile ${n?'warn':''}"><b>${n}</b><span>${l}</span>${list?`<div class="small">${list}</div>`:''}</div>`;
  const ml=a=>a.slice(0,4).map(m=>`<button class="lnk" data-act="mcard" data-id="${m.id}">${m.md}η ${esc(team(m.home)?.abbr||'')}-${esc(team(m.away)?.abbr||'')}</button>`).join(' ');
  return `<section class="card"><h2>Πίνακας ελέγχου</h2><div class="tiles">${tile(dis.length,'Διαφωνίες σκορ',ml(dis))}${tile(stale.length,'Δηλωμένα σκορ >48 ώρες χωρίς επιβεβαίωση',ml(stale))}${tile(late.length,'Αγώνες που καθυστερούν >7 μέρες',ml(late))}${tile(acts.length,'Ενεργοποιήσεις που λήγουν σε 24 ώρες',acts.slice(0,4).map(x=>esc(x.t.abbr)+': '+esc(pl(x.r.pid).name)).join(', '))}${tile(free.length,'Σύλλογοι χωρίς manager',free.map(t=>esc(t.abbr)).join(' · '))}${tile(S.offers.filter(o=>o.status==='open').length,'Ανοιχτές προτάσεις σε όλο τον κόσμο')}</div></section>`}
function auditHTML(){if(!S.audit?.length)return '';const L={offer:'Πρόταση',counter:'Αντιπρόταση',offer_accepted:'Αποδοχή πρότασης',offer_rejected:'Απόρριψη πρότασης',release:'Αποδέσμευση',renew:'Ανανέωση',admin_reset_league:'Μηδενισμός λίγκας',scout_request:'Αίτημα scouting',scout_decide:'Απόφαση scouting',academy_sign:'Ανακάλυψη παίκτη',admin_sim:'Προσομοίωση',admin_reset_results:'Μηδενισμός',admin_reopen:'Άνοιγμα αγώνα',admin_club:'Αλλαγή συλλόγου',end_manager:'Αποχώρηση manager',end_season:'Κλείσιμο σεζόν',set_config:'Ρύθμιση'};
  return `<section class="card"><h2>Αρχείο ενεργειών</h2><div class="ros">${S.audit.map(a=>`<div><span>${L[a.action]||esc(a.action)} <span class="muted small">${esc(S.names[a.actor]||'σύστημα')}</span></span><span class="muted small">${ago(Date.parse(a.ts))}</span></div>`).join('')}</div></section>`}

Object.assign(A,{
  installInfo(){const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
    const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    const instructions=installed?'<p>Το EFEL είναι ήδη ανοιχτό ως εφαρμογή.</p>':ios?'<p>Στο Safari πάτησε <b>Κοινή χρήση</b> και μετά <b>Προσθήκη στην οθόνη Αφετηρίας</b>.</p>':'<p>Άνοιξε το μενού του browser και επίλεξε <b>Εγκατάσταση εφαρμογής</b> ή <b>Προσθήκη στην αρχική οθόνη</b>. Η ονομασία μπορεί να διαφέρει ανά συσκευή.</p>';
    openM(`<div class="box install-detail"><div class="bh">Εγκατάσταση EFEL</div>${instructions}${!installed&&installPrompt?'<button data-act="installNow">Εγκατάσταση</button>':''}<p class="small muted">Οι ειδοποιήσεις όταν η εφαρμογή είναι κλειστή δεν είναι ακόμη διαθέσιμες.</p></div>`)},
  async installNow(){const prompt=installPrompt;if(!prompt)return;installPrompt=null;try{await prompt.prompt();await prompt.userChoice}catch(e){toast('Δοκίμασε από το μενού του browser.')}closeM()}
});
/* ---------- PWA ---------- */
if('serviceWorker' in navigator&&location.protocol==='https:')addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));

function stepper(id,lab){return `<span class="stp"><button class="ghost" data-act="stp" data-id="${id}|-1" aria-label="Μείον">−</button><input id="${id}" inputmode="numeric" type="number" min="0" max="30" value="0" aria-label="${lab}"><button class="ghost" data-act="stp" data-id="${id}|1" aria-label="Συν">+</button></span>`}
function derbyTag(m){if(!m)return '';const st=standings(m.league_id),pa=st.findIndex(s=>s.id===m.home),pb=st.findIndex(s=>s.id===m.away);
  if(m.status!=='final'&&st[0]?.p>0&&pa>=0&&pb>=0&&pa<3&&pb<3)return '<div class="derby">🔥 Μάχη κορυφής</div>';
  if(S.allMatches.some(x=>x.id!==m.id&&x.status==='final'&&x.home===m.away&&x.away===m.home&&x.league_id===m.league_id&&x.md<m.md))return '<div class="derby re">↩ Ρεβάνς</div>';return ''}
function paperTeaser(){const hl=S.leagues.find(l=>l.kind==='human')?.id,ms=S.allMatches.filter(m=>m.league_id===hl&&m.status==='final'),pf=paperFront();
  if(pf)return `<a class="pteaser" href="#paper"><span class="pt-m">Η ΕΦΗΜΕΡΙΔΑ ΤΗΣ EFEL · ${esc(pf.kicker||'Πρωτοσέλιδο')}</span><b>${esc(pf.head)}</b><span class="pt-go">Διάβασε το φύλλο →</span></a>`;
  if(!ms.length)return '';
  const md=Math.max(...ms.map(m=>m.md)),big=ms.filter(m=>m.md===md).sort((a,b)=>Math.abs(b.hs-b.as)-Math.abs(a.hs-a.as)||(b.hs+b.as)-(a.hs+a.as))[0],W=big.hs>=big.as?big.home:big.away,L=W===big.home?big.away:big.home;
  return `<a class="pteaser" href="#paper"><span class="pt-m">Η ΕΦΗΜΕΡΙΔΑ ΤΗΣ EFEL · Φύλλο ${md}</span><b>${big.hs===big.as?`Θρίλερ ${big.hs}-${big.as}: ${tname(big.home)} - ${tname(big.away)}`:`${tname(W)} ${Math.max(big.hs,big.as)}-${Math.min(big.hs,big.as)} ${tname(L)}`}</b><span class="pt-go">Διάβασε το φύλλο →</span></a>`}

/* ================= v3: αξίες, Η ομάδα μου, γραφείο, manager ================= */
const bar=(v,max,cls)=>`<div class="pbar ${cls||''}"><i style="width:${max?Math.max(2,Math.min(100,v/max*100)):0}%"></i></div>`;
function valueBox(p){
  const known=Number.isSafeInteger(p.gp)&&p.gp>0;
  const gamePrice=known?p.gp.toLocaleString('el-GR')+' GP':'Μη διαθέσιμη τιμή GP';
  const note=known?'Η προσφορά στη λίγκα μπορεί να είναι μεγαλύτερη. Η τιμή GP είναι ξεχωριστή.':'Η κατώτατη τιμή της λίγκας είναι 5.000.000 €. Δεν υπάρχει καταγραμμένη τιμή GP στο παιχνίδι.';
  return `<div class="vals"><div class="v-efel"><span>Στη λίγκα (βασική τιμή)</span><b>${exactMoney(p.price)}</b></div><div class="v-efb"><span>Στο παιχνίδι (Standard)</span><b>${gamePrice}</b><small>${note}</small></div></div>`;
}
function seasonStats(id){const lg=team(id)?.league_id,all=S.allMatches.filter(m=>m.league_id===lg&&(m.home===id||m.away===id)),fin=all.filter(m=>m.status==='final').sort((a,b)=>a.md-b.md);
  const st=standings(lg),pos=st.findIndex(s=>s.id===id)+1,s=st[pos-1]||{};return {all,fin,st,pos,s,total:all.length,played:fin.length}}
function top11Avg(t){const x=(t.roster||[]).map(r=>pl(r.pid).ovr).sort((a,b)=>b-a).slice(0,11);return x.length?x.reduce((a,b)=>a+b,0)/x.length:0}
function boardTarget(id){const t=team(id),lg=t?.league_id,ranks=S.all.filter(x=>x.league_id===lg).map(x=>({id:x.id,a:top11Avg(x)})).sort((a,b)=>b.a-a.a||(+a.id)-(+b.id)),r=ranks.findIndex(x=>x.id===id)+1,n=ranks.length;
  const tgt=r<=1?1:r<=3?3:r<=Math.ceil(n/2)?Math.ceil(n/2):n-1;return {r,n,tgt,label:tgt===1?'Κατάκτηση τίτλου':tgt===n-1?'Να μη βγει τελευταία':`Θέση ${tgt} ή καλύτερα`}}
function nextWindow(){const t=isoD(new Date()),w=inWindow(t);if(cfg().windowOpen&&w){const left=Math.round((Date.parse(w.to+'T23:59:00Z')-Date.now())/864e5);return {open:true,txt:`Ανοιχτή · κλείνει σε ${Math.max(0,left)} ${left===1?'μέρα':'μέρες'}`,pct:100-left/(cfg().windowDays||7)*100,w}}
  const nx=(S.windows||[]).filter(x=>x.from>t).sort((a,b)=>a.from.localeCompare(b.from))[0];if(!nx)return {open:false,txt:'Δεν έχει οριστεί',pct:0};
  const d=Math.ceil((Date.parse(nx.from+'T00:00:00Z')-Date.now())/864e5);return {open:false,txt:`${nx.label||'Ανοίγει'} ${fmtD(new Date(nx.from+'T12:00:00Z'))} · σε ${d} ${d===1?'μέρα':'μέρες'}`,pct:Math.max(3,100-d/30*100),d,w:nx}}
function weekly(mt){const wk=Date.now()-7*864e5,id=mt.id,ms=S.allMatches.filter(m=>m.status==='final'&&(m.home===id||m.away===id)&&m.up&&Date.parse(m.up)>=wk).sort((a,b)=>a.md-b.md);
  let w=0,d=0,l=0,gf=0,ga=0,inc=0;for(const m of ms){const f=m.home===id?m.hs:m.as,a=m.home===id?m.as:m.hs;gf+=f;ga+=a;f>a?w++:f<a?l++:d++}
  for(const n of S.news)if(n.ts>=wk&&n.type==='result'&&n.pay&&n.pay[id])inc+=+n.pay[id];
  const ins=[],outs=[];for(const n of S.news){if(n.ts<wk)continue;if(n.type==='transfer'){if(n.to===id)ins.push([n.pid,-n.gp]);if(n.from===id)outs.push([n.pid,n.gp])}if(n.type==='buy'&&n.tid===id)ins.push([n.pid,-n.price]);if(n.type==='release'&&n.tid===id)outs.push([n.pid,n.refund]);if(n.type==='round')for(const i of n.items)if(i[0]===id)ins.push([i[1],-i[2]])}
  const renewals=S.news.filter(n=>n.ts>=wk&&n.type==='renew'&&n.tid===id).reduce((sum,n)=>sum+n.cost,0);
  const net=inc+[...ins,...outs].reduce((a,x)=>a+x[1],0)-renewals;
  return `<section class="box weekly"><div class="bh">Η εβδομάδα σου<small>τελευταίες 7 μέρες</small></div>
   <div class="wk"><div><b>${ms.length}</b><span>αγώνες</span></div><div><b class="W">${w}</b><span>νίκες</span></div><div><b class="D">${d}</b><span>ισοπαλίες</span></div><div><b class="L">${l}</b><span>ήττες</span></div><div><b>${gf}-${ga}</b><span>γκολ</span></div><div><b class="${net<0?'neg':'up'}">${net<0?'−':'+'}${euroLabel(Math.abs(net))}</b><span>καθαρά έσοδα</span></div></div>
   ${ms.length?`<div class="club-results">${ms.map(m=>clubResult(m,id,resultDate(m))).join('')}</div>`:'<p class="small muted">Κανένας αγώνας αυτή την εβδομάδα.</p>'}
   ${ins.length||outs.length?`<div class="small" style="margin-top:6px">${ins.map(x=>`<span class="tag in">⬇ ${plink(x[0])}</span>`).join(' ')} ${outs.map(x=>`<span class="tag out">⬆ ${plink(x[0])}</span>`).join(' ')}</div>`:''}
   <p class="small muted" style="margin:6px 0 0">Έσοδα από αγώνες: +${exactMoney(inc)}</p></section>`}
function officeHero(mt){const S2=seasonStats(mt.id),B=boardTarget(mt.id),W=nextWindow(),f=S2.s.form||[],uid=mt.manager;
  const onTrack=S2.pos&&S2.pos<=B.tgt,ppg=S2.played?(S2.s.pts/S2.played).toFixed(2):'—';
  return `<section class="office" style="--tc:${esc(mt.color||'#456')}">
   <div class="of-id"><div class="of-crest">${crest(mt,78)}</div><div><div class="of-k">Γραφείο manager</div><h1>${esc(mt.name)}</h1>
     <button class="mgrbtn" data-act="mgr" data-id="${esc(uid)}">${avatar(uid,26)} ${esc(S.names[uid]||'')}<small>Το προφίλ μου ›</small></button>
     <div class="of-pos"><b>${S2.pos||'—'}η</b> θέση · <b>${S2.s.pts||0}</b> βαθμοί σε <b>${S2.played}</b> αγώνες · ${ppg} β/αγ</div></div></div>
   <div class="of-grid">
    <div class="of-c"><span>Πρόοδος σεζόν</span><b>${S2.played}/${S2.total} αγώνες</b>${bar(S2.played,S2.total)}<small>${S2.total-S2.played} απομένουν</small></div>
    <div class="of-c ${onTrack?'ok':'warn'}"><span>Στόχος διοίκησης</span><b>${B.label}</b>${bar(Math.max(0,B.n-(S2.pos||B.n)+1),B.n-B.tgt+1,onTrack?'ok':'warn')}<small>${onTrack?'Είσαι εντός στόχου ✓':`Τώρα ${S2.pos}η · χρειάζεσαι ${S2.pos-B.tgt} θέσεις ακόμα`}<br>Ρόστερ ${B.r}ο πιο δυνατό από ${B.n}${cfg().boardBonus?` · πριμ ${exactMoney(cfg().boardBonus)}`:''}</small></div>
    <div class="of-c"><span>Φόρμα</span><b class="formrow">${f.slice(-5).map(x=>`<i class="fm ${x}">${x==='W'?'Ν':x==='D'?'Ι':'Η'}</i>`).join('')||'<span class="muted">—</span>'}</b><small>τελευταίοι 5 αγώνες</small></div>
    <div class="of-c ${W.open?'ok':''}"><span>Μεταγραφική περίοδος</span><b>${W.open?'🟢 Ανοιχτή':'🔒 Κλειστή'}</b>${bar(W.pct,100,W.open?'ok':'')}<small>${W.txt}</small></div>
   </div></section>`}
function roundResults(){const r=S.lastRes;if(!r||!r.length)return '';
  const W=r.filter(b=>b.result==='won').length;
  return `<details class="home-fold rres" data-panel-key="round-${esc(r[0].round)}">
    <summary><span>${ico('coins')}<b>Αποτελέσματα γύρου ${r[0].no||''}</b></span><span class="home-fold-meta">${W}/${r.length} κερδισμένες</span></summary>
   <div class="rr">${r.map(b=>{const p=pl(b.pid),L={won:['Κέρδισες','ok'],lost:['Έχασες','x'],rejected:['Απέρριψε','r'],invalid:['Άκυρη','r']}[b.result]||['—',''];
     return `<div class="rrow r-${L[1]}">${faceDisc(p,40)}<div class="rr-b"><div>${plink(b.pid)} <span class="muted small">${esc(p.pos)} ${p.efhubBase??p.ovr}</span> · <b>${exactMoney(b.amt)}</b> <span class="rchip ${L[1]}">${L[0]}</span></div><div class="small">${esc(b.reason||'')}</div></div>${b.result==='won'?rrAct(b.pid):''}</div>`}).join('')}</div></details>`}
function rrAct(pid){const mt=myTeam(),r=mt&&(mt.roster||[]).find(x=>x.pid===pid);if(!r)return '';
  if(r.activation==='pending')return `<div class="rr-act"><button class="sm" data-act="actConfirm" data-id="${esc(pid)}">Έχω την κάρτα</button><button class="ghost sm" data-act="actUnable" data-id="${esc(pid)}">Δεν μπορώ</button></div>`;
  if(r.activation==='waiting')return `<div class="rr-act"><span class="tag n">Παίζει όταν ανοίξει η μεταγραφική</span></div>`;
  if(r.activation==='locked'||r.activation==='unable')return `<div class="rr-act"><span class="tag n">Χωρίς ενεργοποίηση</span></div>`;
  return `<div class="rr-act"><span class="tag ok">✓ Ενεργή</span></div>`}

/* ---------- Η ομάδα μου ---------- */
function vClub(){const mt=myTeam();if(!mt)return `<section class="card emptyst"><div class="eico">🏟️</div><h2 style="all:unset;font:800 20px 'Fira Sans Condensed'">Δεν έχεις σύλλογο ακόμα</h2><p>Διάλεξε έναν ελεύθερο σύλλογο και κάνε αίτημα· η διοργάνωση το εγκρίνει.</p><a href="#teams"><button>Ομάδες</button></a></section>`;
  const tab=S.clubTab||'xi',ros=mt.roster||[],f=S.fin||{},S2=seasonStats(mt.id);
  const val=ros.reduce((a,r)=>a+pl(r.pid).price,0),paid=ros.reduce((a,r)=>a+(r.paid||0),0);
  const tabs=[
    ['xi','pitch','Ενδεκάδα'],['roster','shirt','Ρόστερ',ros.length],
    ['contracts','document','Συμβόλαια',ros.filter(contractEnds).length],
    ['finance','coins','Οικονομικά'],['history','clip','Ιστορικό'],
    ['stats','chart','Στατιστικά'],['info','user','Στοιχεία']
  ];
  const pitch=tab==='xi'?squadPitch(mt):'';
  const formation=S.lu?.t===mt.id?S.lu.f:getLU(mt).f;
  let body='';
  if(tab==='xi')body=squadBench(mt);else if(tab==='info')body=clubInfo(mt);else if(tab==='stats')body=clubStats(mt);
  else if(tab==='roster'){const by={GK:[],DEF:[],MID:[],FWD:[]};for(const r of ros)by[grp(pl(r.pid).pos)].push(r);
    body=Object.keys(by).map(g=>`<div class="zone"><div class="zh"><b>${GNAME[g]}</b><span>${by[g].length}/${QUOTA[g]}</span>${bar(by[g].length,QUOTA[g],by[g].length>=QUOTA[g]?'full':'')}</div>
     ${by[g].length?`<div class="rlist2">${by[g].sort((a,b)=>pl(b.pid).ovr-pl(a.pid).ovr).map(r=>{const p=pl(r.pid);return `<div class="prow">
       <button class="cbtn" data-act="pinfo" data-id="${esc(r.pid)}" aria-label="${esc(p.name)}">${faceDisc(p,42)}</button>
       <div class="pr-n">${plink(r.pid)}<div class="small"><span class="pos ${g}">${esc(p.pos)}</span> <b>${p.efhubBase??p.ovr}</b> ${actChip(r)}${contractChip(r)} <span class="muted">συμβόλαιο ως σεζόν ${r.cu??'—'}</span></div></div>
       <div class="pr-v"><span title="Αξία στην EFEL">EFEL <b>${euroLabel(p.price)}</b></span><span class="muted" title="Τι πλήρωσες">πλήρ. ${euroLabel(r.paid||0)}</span></div>
       </div>`}).join('')}</div>`:'<p class="small muted">Κανένας παίκτης σε αυτή τη ζώνη.</p>'}</div>`).join('')+`<div class="row" style="margin-top:10px"><a href="#squad"><button>Ενδεκάδα</button></a><a href="#market"><button class="ghost">Αγορά</button></a></div>`}
  else if(tab==='contracts'){
    const seasons=cfg().contractSeasons||2,rate=cfg().renewPct||30;
    const contracts=ros.slice().sort((a,b)=>(a.cu??99)-(b.cu??99)||pl(b.pid).ovr-pl(a.pid).ovr);
    const help=helpBubble('Κανόνες συμβολαίων',`<p>Κάθε νέα απόκτηση έχει συμβόλαιο ${seasons} σεζόν. Στην τελευταία σεζόν μπορείς να ανανεώσεις με ${rate}% της αξίας EFEL ανά σεζόν. Χωρίς ανανέωση ο παίκτης μένει ελεύθερος στο τέλος της σεζόν.</p>`,null,true);
    body=`<div class="context-heading contract-list-heading"><h3>Συμβόλαια παικτών</h3>${help}</div>
      ${contracts.length?`<ul class="ct contract-list">${contracts.map(r=>{
        const player=pl(r.pid),expiring=contractEnds(r);
        const cost=Math.ceil(player.price*rate/100/1000)*1000;
        return `<li><button class="contract-row ${expiring?'expires':''}" data-act="pinfo" data-id="${esc(r.pid)}">
          <span class="contract-identity">${faceDisc(player,32)}<strong>${esc(player.name)}</strong></span>
          <span class="contract-term"><small>Λήξη</small><b>${r.cu==null?'—':'Σεζόν '+esc(r.cu)}${expiring?' · φέτος':''}</b></span>
          <span class="contract-price"><small>Ανανέωση / σεζόν</small><b>${exactMoney(cost)}</b></span>
          ${ico('chev','contract-next')}
        </button></li>`;
      }).join('')}</ul>`:'<p class="small muted">Δεν υπάρχουν συμβόλαια παικτών.</p>'}`;
  }
  else if(tab==='finance'){const inc=S.news.filter(n=>n.type==='result'&&n.pay&&n.pay[mt.id]).map(n=>({t:`${n.md}η · ${tname(n.home)} ${n.hs}-${n.as} ${tname(n.away)}`,v:+n.pay[mt.id],ts:n.ts}));
    const tx=[];for(const n of S.news){if(n.type==='transfer'){if(n.to===mt.id)tx.push({t:`Αγορά ${esc(pl(n.pid).name)} από ${tname(n.from)}`,v:-n.gp,ts:n.ts});if(n.from===mt.id)tx.push({t:`Πώληση ${esc(pl(n.pid).name)} στην ${tname(n.to)}`,v:n.gp,ts:n.ts})}
      if(n.type==='buy'&&n.tid===mt.id)tx.push({t:n.academy?`Ανακάλυψη: ${esc(pl(n.pid).name)}`:`Αγορά ${esc(pl(n.pid).name)} (ελεύθερος)`,v:-n.price,ts:n.ts});if(n.type==='release'&&n.tid===mt.id)tx.push({t:`Αποδέσμευση ${esc(pl(n.pid).name)}`,v:n.refund,ts:n.ts});if(n.type==='renew'&&n.tid===mt.id)tx.push({t:`Ανανέωση ${esc(pl(n.pid).name)}`,v:-n.cost,ts:n.ts});
      if(n.type==='round')for(const i of n.items)if(i[0]===mt.id)tx.push({t:`Γύρος ${n.round}: ${esc(pl(i[1]).name)}`,v:-i[2],ts:n.ts})}
    const all=[...inc,...tx].sort((a,b)=>b.ts-a.ts).slice(0,30),bud=cfg().budget||500000;
    body=`<div class="kv"><div>Budget τώρα<b>${exactMoney(mt.budget)}</b></div><div>Ελεύθερα για κινήσεις<b>${exactMoney(f.free??mt.budget)}</b></div><div>Δεσμευμένα σε προτάσεις<b>${exactMoney(f.in_offers||0)}</b></div>${f.in_sagas?`<div>Σε συμφωνίες σε εξέλιξη<b>${exactMoney(f.in_sagas)}</b></div>`:''}<div>Απόθεμα ρόστερ <button class="qm" data-act="help" data-id="reserve">?</button><b>${exactMoney(f.reserve||0)}</b></div><div>Έσοδα σεζόν<b>${exactMoney(mt.earned||0)}</b></div><div>Ξοδεμένα σε παίκτες<b>${exactMoney(paid)}</b></div></div>
     <div class="small muted" style="margin:4px 0">Budget από την αρχική χρηματοδότηση (${exactMoney(bud)})</div>${bar(mt.budget,bud)}
     <div class="kv" style="margin-top:10px"><div>Αξία ρόστερ στην EFEL<b>${exactMoney(val)}</b></div></div>
     <h3 class="h3">Κινήσεις</h3>${all.length?`<div class="ros">${all.map(x=>`<div><span>${x.t} <span class="muted small">${ago(x.ts)}</span></span><b class="${x.v<0?'neg':'up'}">${x.v<0?'−':'+'}${exactMoney(Math.abs(x.v))}</b></div>`).join('')}</div>`:'<p class="small muted">Καμία κίνηση ακόμα.</p>'}
     <p class="small muted">Έσοδα αγώνα: νίκη +${exactMoney(cfg().winBonus)}, ισοπαλία +${exactMoney(cfg().drawBonus)}, και ο γηπεδούχος +${exactMoney(cfg().homeGate||0)} από εισιτήρια.</p>`}
  else{const ms=S2.fin;body=clubHistory(mt.id)+careerHTML(mt.manager)+`<div class="small muted" style="margin:12px 0 4px">Αποτελέσματα σεζόν</div>${ms.length?`<div class="wkm">${ms.map(m=>{const hm=m.home===mt.id,f2=hm?m.hs:m.as,a=hm?m.as:m.hs;return `<button class="chipm ${f2>a?'W':f2<a?'L':'D'}" data-act="mcard" data-id="${m.id}">${m.md}η ${crest(team(hm?m.away:m.home),16)} ${f2}-${a}</button>`}).join('')}</div>`:'<p class="small muted">Κανένας αγώνας ακόμα.</p>'}`}
  return `<div class="club4"><h1 class="ptitle">${ico('shirt','gold')}<span>Η ομάδα μου</span><button class="fmt" data-act="clubGo" data-id="xi">${esc(formation)}</button></h1>
   <div class="seg club" role="tablist" aria-label="Ενότητες συλλόγου">${tabs.map(([k,icon,label,count])=>{
     const selected=tab===k;
     const badge=count?`<b aria-label="${k==='contracts'?'Συμβόλαια που λήγουν':'Παίκτες στο ρόστερ'}: ${count}">${count}</b>`:'';
     return `<button type="button" role="tab" id="club-tab-${k}" aria-controls="club-panel" aria-selected="${selected}" tabindex="${selected?0:-1}" class="${selected?'on':''}" data-act="clubTab" data-id="${k}">${ico(icon,'club-tab-icon')}<span>${label}</span>${badge}</button>`;
   }).join('')}</div>
   <div id="club-panel" role="tabpanel" aria-labelledby="club-tab-${tab}">
     ${tab==='xi'?`<section class="pnl pitchwrap${squadTargetPid()?' picking':''}">${squadTargetHint()}${pitch}</section>`:''}
     <section class="pnl">${body}</section>
   </div></div>`}
/* ---------- καρτέλα manager ---------- */
function mgrStats(uid){const h=(S.mgrHist||[]).filter(x=>x.user_id===uid&&Date.parse(x.started_at)>=CAREER_FROM);let w=0,d=0,l=0,gf=0,ga=0,big=null;
  for(const m of S.allMatches.filter(m=>m.status==='final'&&!m.sim)){for(const x of h){const id=sid(x.club_id);if(m.home!==id&&m.away!==id)continue;const t0=Date.parse(x.started_at),t1=x.ended_at?Date.parse(x.ended_at):Infinity,tu=m.up?Date.parse(m.up):Date.now();if(tu<t0||tu>t1)continue;
    const f=m.home===id?m.hs:m.as,a=m.home===id?m.as:m.hs;gf+=f;ga+=a;f>a?w++:f<a?l++:d++;if(f>a&&(!big||f-a>big.d))big={d:f-a,m,f,a,id}}}
  return {w,d,l,gf,ga,n:w+d+l,big}}
function mgrCard(uid){const p=S.prof?.[uid]||{},st=mgrStats(uid),mt=S.all.find(t=>t.manager===uid),b=badges(uid),titles=(S.archive||[]).filter(a=>a.manager_id===uid&&a.position===1).length;
  const pct=st.n?Math.round(st.w/st.n*100):0,ss=mt?seasonStats(mt.id):null;
  const recSign=mt?(mt.roster||[]).slice().sort((a,b)=>b.paid-a.paid)[0]:null;
  return `<div class="box mgrcard" style="--tc:${esc(mt?.color||'#456')}"><div class="bh">Manager<small>${p.platform?PLAT[p.platform]:''}</small>${uid===S.me?`<button type="button" class="mc-gear" data-act="profile" aria-label="Επεξεργασία προφίλ" title="Επεξεργασία προφίλ">${IC.gear}</button>`:''}</div>
   <div class="mc-top">${avatar(uid,86)}<div><h2>${esc(S.names[uid]||'Manager')}</h2>${mt?`<button class="clubchip" data-act="tinfo" data-id="${esc(mt.id)}">${crest(mt,26)}<span>${esc(mt.name)}</span></button>`:''}
    <div class="small" style="margin-top:6px">${p.efootball_name?`🎮 eFootball: <b>${esc(p.efootball_name)}</b>`:''}${p.contact?` · 💬 ${esc(p.contact)}`:''}</div></div></div>
   ${lvBox(uid)}
   <div class="mc-stats"><div><b>${st.n}</b><span>αγώνες</span></div><div><b>${st.w}-${st.d}-${st.l}</b><span>Ν-Ι-Η</span></div><div><b>${pct}%</b><span>νίκες</span></div><div><b>${st.gf}:${st.ga}</b><span>γκολ</span></div><div><b>${titles}</b><span>τίτλοι</span></div></div>
   ${bar(pct,100,'ok')}
   <div class="hl"><div class="small muted" style="margin:10px 0 6px">Highlights</div>
    ${st.big?`<div class="hli">⚽ Μεγαλύτερη νίκη: <button class="lnk" data-act="mcard" data-id="${st.big.m.id}">${st.big.f}-${st.big.a} vs ${tname(st.big.m.home===st.big.id?st.big.m.away:st.big.m.home)}</button></div>`:''}
    ${recSign?`<div class="hli">💰 Ακριβότερη μεταγραφή: ${plink(recSign.pid)} · ${exactMoney(recSign.paid)}</div>`:''}
    ${ss&&ss.pos?`<div class="hli">📊 Τώρα ${ss.pos}η θέση με ${ss.s.pts} β. σε ${ss.played} αγώνες</div>`:''}
    ${!st.big&&!recSign?'<p class="small muted">Τα highlights γράφονται με τους πρώτους αγώνες.</p>':''}</div>
   <div class="badges">${b.map(([i,l])=>`<span class="badge">${i} ${l}</span>`).join('')}</div>
   ${careerHTML(uid).replace('<div class="badges">','<div class="badges" hidden>')}
</div>`}

/* ---------- boot ---------- */
let rt=null;const reload=event=>{
  if(event?.table==='league_chat'){chatIncoming(event.new&&Object.keys(event.new).length?event.new:event.old);return}
  if(event?.table==='notifications'){const n=event.new;if(n?.kind==='message'&&S.dm&&n.url==='#msg:'+S.dm&&astShown()&&S.hubTab==='chat')dmLoad(S.dm).then(()=>astOpen(true));if(n&&n.id&&!S.notes.some(x=>x.id===n.id)){S.notes.unshift(n);updateBell();if(document.visibilityState==='visible')toastAct(n.title,'Άνοιγμα',()=>goHash('#n:'+n.id))}else if(n?.id){S.notes=S.notes.map(x=>x.id===n.id?n:x);updateBell()}return}
  if(event?.table==='players')priceCache=null;clearTimeout(rt);rt=setTimeout(loadAll,400)};
/* prod97: ποιος είναι συνδεδεμένος */
let presence=null;function presenceStart(){if(!sb||!S.me||presence)return;presence=sb.channel('efel-presence',{config:{presence:{key:S.me}}});
  presence.on('presence',{event:'sync'},()=>{S.online=new Set(Object.keys(presence.presenceState()));if(astShown()&&S.hubTab==='chat')astOpen(true)})
    .subscribe(st=>{if(st==='SUBSCRIBED')presence.track({at:Date.now()}).catch(()=>{})})}
function presenceStop(){if(presence){sb.removeChannel(presence);presence=null;S.online=new Set()}}
async function boot(){
  if(!sb){render();return}
  let channel=null;
  function sessionChanged(session){
    const id=session?.user?.id||null;
    if(id===S.me&&id)return;
    if(channel){sb.removeChannel(channel);channel=null}presenceStop();S.chat={list:[],loaded:false,busy:false};S.notes=[];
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
      channel=sb.channel('efel').on('postgres_changes',{event:'*',schema:'public'},reload).subscribe();presenceStart();chatLoad();
    }
  }
  const {data:{session}}=await sb.auth.getSession();
  sessionChanged(session);
  sb.auth.onAuthStateChange((event,current)=>setTimeout(()=>sessionChanged(current),0));
  setInterval(()=>{if(!document.hidden&&S.me)loadAll()},90000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.me)loadAll()});
}
/* ================= v4 UI (mockups Billy 26/11): header, Γραφείο, Μεταγραφές, Η ομάδα μου ================= */
const IC={
  gear:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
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

/* ---- εκκρεμότητες ως αντικείμενα: t τίτλος, s υπότιτλος, a ενέργεια (#hash ή data-act), row η πλήρης γραμμή ---- */
function officeAlert(icon,title,detail,action,{count,club,warning=false}={}){
  const symbol=`<span class="office-symbol" aria-hidden="true">${club?crest(club,29):''}${ico(icon)}${count!=null?`<b class="symbol-count">${count}</b>`:''}${warning?'<i class="symbol-warning">!</i>':''}</span>`;
  const inside=`${symbol}<span class="alert-copy"><strong>${title}</strong><small>${detail}</small></span>${ico('chev')}`;
  return action.startsWith('#')?`<a class="office-alert" href="${action}">${inside}</a>`:`<button type="button" class="office-alert" ${action}>${inside}</button>`;
}
function myTodoItems(mt){const L=[],B='style="min-height:34px;padding:0 10px"';if(mt?.guest)return L;
  if(S.pace?.stage&&!S.pace.my_voted&&!S.pace.my_why&&(S.pace.clubs||[]).some(c=>sid(c.club)===mt.id))L.push({t:S.pace.label,s:S.pace.stage==='round'?`${S.pace.votes}/${S.pace.need} ολοκλήρωσαν · ${myBids().length}/${bidLimit()} προσφορές σου`:`${S.pace.votes}/${S.pace.need} managers έτοιμοι · ρυθμός λίγκας`,a:'data-act="paceGo"'});
  for(const r of mt.roster||[])if(r.activation==='pending')L.push({t:`Ενεργοποίησε τον ${esc(pl(r.pid).name)}`,s:r.deadline?'Επιβεβαίωσε ως '+fmtD(new Date(r.deadline)):'Επιβεβαίωσε ότι έχεις την κάρτα',a:`data-act="pinfo" data-id="${esc(r.pid)}"`,
    row:`<div><span>${actChip(r)} Ενεργοποίησε τον <b>${plink(r.pid)}</b> <button class="qm" data-act="help" data-id="activation" aria-label="Τι είναι">?</button>${r.deadline?' ως '+fmtDT(r.deadline):''}</span><span class="row" style="gap:6px"><button ${B} data-act="actConfirm" data-id="${r.pid}">Έχω την κάρτα</button><button class="ghost" ${B} data-act="actUnable" data-id="${r.pid}">Δεν μπορώ</button></span></div>`});
  const inc=S.offers.filter(o=>o.status==='open'&&o.turn===mt.id);
  if(inc.length){
    for(const [i,o] of inc.entries())L.push({t:`Πρόταση για τον ${esc(pl(o.pid).name)}`,s:`${o.from===mt.id?'Αντιπρόταση από':'Από'} ${esc(team(o.from===mt.id?o.to:o.from)?.name||'')} · περιμένει απάντηση`,a:`data-act="goOffer" data-id="${o.id}"`,
      row:i?null:officeAlert('mail','Προτάσεις μεταγραφής',`${inc.length} σε αναμονή απάντησης`,inc.length===1?`data-act="goOffer" data-id="${o.id}"`:'data-act="goOffer" data-id="turn"',{count:inc.length})});
  }
  for(const m of S.allMatches.filter(m=>m.status==='reported'&&(m.home===mt.id||m.away===mt.id)&&m.by!==mt.id))
    L.push({t:`Επιβεβαίωσε το ${m.hs}-${m.as}`,s:`${esc(team(m.home)?.name||'')} - ${esc(team(m.away)?.name||'')}`,a:`data-act="gomd" data-id="${m.id}"`,
      row:`<div><span>Επιβεβαίωσε το <b>${tname(m.home)} ${m.hs}-${m.as} ${tname(m.away)}</b></span><button ${B} data-act="confirm" data-id="${m.id}">Σωστό</button></div>`});
  for(const m of S.allMatches.filter(m=>m.status!=='final'&&m.tprop&&!m.tagreed&&m.tpropBy!==mt.id&&(m.home===mt.id||m.away===mt.id)))
    L.push({t:`Πρόταση ώρας για την ${m.md}η`,s:`Από ${esc(team(m.tpropBy)?.name||'')} · ${m.slots.length} ${m.slots.length>1?'επιλογές':'επιλογή'}`,a:`data-act="gomd" data-id="${m.id}"`,
      row:officeAlert('cal',`Πρόταση ώρας · ${tname(m.tpropBy)}`,m.slots.map(x=>fmtDT(x)).join(' ή '),`data-act="gomd" data-id="${m.id}"`)});
  const ends=(mt.roster||[]).filter(contractEnds);
  for(const [i,r] of ends.entries())L.push({t:`Λήγει το συμβόλαιο του ${esc(pl(r.pid).name)}`,s:'Άνοιξε την κάρτα για ανανέωση',a:`data-act="pinfo" data-id="${esc(r.pid)}"`,
    row:i?null:officeAlert('document','Λήξη συμβολαίων',`${ends.length} προς ανανέωση στο τέλος της σεζόν`,ends.length===1?`data-act="pinfo" data-id="${esc(r.pid)}"`:'data-act="clubGo" data-id="contracts"',{count:ends.length,warning:true})});
  for(const m of S.allMatches.filter(m=>m.status==='disputed'&&(m.home===mt.id||m.away===mt.id)))
    L.push({t:'Διαφωνία στο σκορ',s:`${esc(team(m.home)?.name||'')} - ${esc(team(m.away)?.name||'')}: δηλώστε ξανά`,a:`data-act="gomd" data-id="${m.id}"`,
      row:`<div><span><span class="tag n">Διαφωνία</span> ${tname(m.home)} - ${tname(m.away)}: δηλώστε ξανά</span><button class="ghost" ${B} data-act="gomd" data-id="${m.id}">Άνοιγμα</button></div>`});
  if(cfg().biddingOpen)L.push({t:`Γύρος προσφορών ${cfg().round}`,s:`${myBids().length}/${bidLimit()} προσφορές${cfg().deadline?' · ως '+esc(cfg().deadline):''}`,a:'#market',
    row:officeAlert('coins',`Δημοπρασία · γύρος ${cfg().round}`,`${myBids().length}/${bidLimit()} προσφορές${cfg().deadline?' · ως '+esc(cfg().deadline):''}`,'#market')});
  return L}
function myTodos(mt){return myTodoItems(mt).map(x=>x.row).filter(Boolean)}

/* ---- header ---- */
function renderHeader(){const mt=myTeam(),c=cfg();
  $('#topCrest').innerHTML=mt?crest(mt,46):'';
  $('#lname').textContent=mt?mt.name:'eFootball Evolution League';
  $('#lsub').textContent=mt?(S.names[S.me]||''):S.owner?'Διοργάνωση':(S.me?'Θεατής':'Θεατής · χωρίς σύνδεση');
  let ph=c.phase==='season'?`Σεζόν ${c.seasonNo||1}`:c.phase==='offseason'?'Εκτός σεζόν':c.biddingOpen?`Γύρος ${c.round||1}`:'Χτίσιμο ομάδων';
  $('#phase').textContent=ph;$('#phase').classList.toggle('live',!!c.biddingOpen||!!c.windowOpen);
  $('#phase').title=c.windowOpen?'Η μεταγραφική είναι ανοιχτή':c.biddingOpen?'Ανοιχτός γύρος προσφορών':'';
  $('#hbar').hidden=!S.me;
  $('#authBtn').innerHTML=S.me?`<button class="hprof" data-act="mgr" data-id="${esc(S.me)}" title="Η καρτέλα μου">${avatar(S.me,40)}<span>Προφίλ</span></button>`:'';
  $('#gpchip').textContent=mt?euroLabel(S.fin?.free??mt.budget):'—';
  updateBell();}
/* prod115: σκόρερ, Χρυσή Μπάλα, πιο δραστήριοι, club legends, Hall of Fame */
S.mscor=[];S.top=[];S.awards=[];S.legends=[];S.lives=[];S.form=[];
/* prod116: live μετάδοση — «Παίζω live», σήμα LIVE, προβολή μέσα στην εφαρμογή */
/* efel-prod323 (Billy 14/12): ίδιος αγώνας με δύο μεταδόσεις = μία καταχώριση· μπροστά το YouTube */
const isYT=u=>/(^|\.)(youtube\.com|youtu\.be)$/i.test((()=>{try{return new URL(u).hostname}catch{return ''}})());
function livePrimary(L){return [...L].sort((a,b)=>(isYT(b.video_url||'')-isYT(a.video_url||''))||(isYT(b.url)-isYT(a.url))||(!!b.video_url-!!a.video_url)||Date.parse(a.started_at)-Date.parse(b.started_at))[0]||null}
/* efel-prod368 (Billy 30/12): live και στο Κύπελλο. Είδη μετάδοσης: m = πρωτάθλημα, f = φιλικό, c = αγώνας Κυπέλλου (live_streams.cup_leg_id, βάση 125) */
function liveGroups(){const G=new Map();for(const x of S.lives||[]){const k=x.cup_leg_id!=null?'c'+x.cup_leg_id:x.friendly_id!=null?'f'+x.friendly_id:x.match_id!=null?'m'+x.match_id:'x'+x.id;if(!G.has(k))G.set(k,[]);G.get(k).push(x)}
  return [...G.values()].map(L=>({x:livePrimary(L),L})).sort((a,b)=>Math.max(...b.L.map(y=>Date.parse(y.started_at)))-Math.max(...a.L.map(y=>Date.parse(y.started_at))))}
const liveCh=u=>{try{const y=new URL(u);return y.hostname.replace(/^www\.|^m\./,'')+y.pathname.replace(/\/$/,'')}catch{return ''}};
const liveSrc=u=>isYT(u)?'YouTube':/twitch\.tv/i.test(u)?'Twitch':/kick\.com/i.test(u)?'Kick':'Κανάλι';
function liveOf(kind,id){return (S.lives||[]).filter(x=>String(kind==='c'?x.cup_leg_id:kind==='f'?x.friendly_id:x.match_id)===String(id).replace(/^s/,''))}
function liveEmbed(url){try{const u=new URL(url),h=u.hostname.replace(/^www\.|^m\./,''),parts=u.pathname.split('/').filter(Boolean),host=location.hostname||'localhost';
  if(h==='twitch.tv'&&parts[0])return `https://player.twitch.tv/?channel=${encodeURIComponent(parts[0])}&parent=${encodeURIComponent(host)}&autoplay=true`;
  if(h==='kick.com'&&parts[0])return `https://player.kick.com/${encodeURIComponent(parts[0])}`;
  if(h==='youtu.be'&&parts[0])return `https://www.youtube.com/embed/${encodeURIComponent(parts[0])}?autoplay=1`;
  if(h==='youtube.com'){const v=u.searchParams.get('v')||(parts[0]==='live'||parts[0]==='embed'?parts[1]:null);if(v)return `https://www.youtube.com/embed/${encodeURIComponent(v)}?autoplay=1`;
    /* efel-prod281 (Billy 11/12): link καναλιού YouTube. Το @όνομα δεν παίζει ενσωματωμένο· θέλει τον κωδικό καναλιού (UC…), που τον κρατά
       η ρύθμιση config.yt_channels {όνομα: κωδικός}. Με τον κωδικό, το YouTube δείχνει ό,τι μεταδίδει ζωντανά το κανάλι εκείνη τη στιγμή. */
    const ch=parts[0]==='channel'&&/^UC[\w-]{22}$/.test(parts[1]||'')?parts[1]:parts[0]?.[0]==='@'?(S.ytch||{})[decodeURIComponent(parts[0]).slice(1).toLowerCase()]:null;
    if(ch&&/^UC[\w-]{22}$/.test(ch))return `https://www.youtube.com/embed/live_stream?channel=${encodeURIComponent(ch)}&autoplay=1`}}catch(e){}return null}
function liveBox(kind,id,fin,mine){const A0=liveOf(kind,id),L=liveFresh(kind,id);let h='';
  if(L.length&&!fin)h+=`<div class="live-row"><span class="livebadge">🔴 LIVE</span>${L.map(x=>`<button data-act="watch" data-id="${esc(kind+'|'+id+'|'+x.club_id)}">Παρακολούθησε ζωντανά · ${esc(tname(sid(x.club_id)))}</button>`).join('')}</div>`;
  if(mine&&!fin&&!A0.some(x=>String(x.club_id)===String(myTeam()?.id).replace(/^s/,'')))h+=`<div class="live-row"><button class="ghost sm" data-act="goLive" data-id="${esc(kind+'|'+id)}">🔴 Παίζω live</button></div>`;
  return h}
async function loadHonours(){if(!sb)return;
  try{const {data,error}=await sb.from('match_scorers').select('match_id,club_id,player_id,goals').limit(2000);S.scorOK=!error;if(!error)S.mscor=data||[]}catch(e){S.scorOK=false}
  try{S.top=(await rpc('efel_top_scorers'))||[]}catch(e){S.top=[]}
  try{S.form=(await rpc('efel_form_all'))||[]}catch(e){S.form=[]}
  try{S.badges=(await rpc('efel_player_badges'))||[]}catch(e){S.badges=[]}
  try{const {data}=await sb.from('season_awards').select('season_no,kind,club_id,player_id,manager_id,value,amount').order('season_no',{ascending:false});S.awards=data||[]}catch(e){}
  try{const {data}=await sb.from('club_legends').select('player_id,club_id,reason,season_no');S.legends=data||[]}catch(e){}}
/* Φόρμα παικτών (53_player_form.sql): βασικός και σκόρερ στους τελευταίους αγώνες πρωταθλήματος· οι αυτόματοι πληρώνουν παραπάνω */
function formOf(pid){const id=String(pid).replace(/^s/,'');return (S.form||[]).find(f=>String(f.player_id)===id&&f.pct>0)||null}
function formWhy(f){return `${f.starts} συμμετοχές στους ${f.played} τελευταίους αγώνες πρωταθλήματος${f.goals?`, ${f.goals} γκολ`:''}${f.cs?`, ${f.cs} clean sheet${f.cs>1?'s':''}`:''}${f.wins?`, ${f.wins} νίκ${f.wins>1?'ες':'η'} ως βασικός`:''}`}
function formTag(pid){const f=formOf(pid);return f?` <span class="tag form-tag" title="Φόρμα +${f.pct}%: ${esc(formWhy(f))}">🔥 Φόρμα +${f.pct}%</span>`:''}
function formDot(pid){const f=formOf(pid);return f?` <i class="form-dot" title="Φόρμα +${f.pct}%">🔥+${f.pct}%</i>`:''}
function formLine(pid){const f=formOf(pid),o=ownerOf(pid);if(!f&&(!o||o.is_auto))return '';const c=cfg(),mx=+c.formMax||25,hot=+c.badgeFormPct||15,v=f?Math.min(f.pct,mx):0;
  /* μπάρα φόρμας (efel-prod257): γεμίζει ως το ταβάνι, με σημάδι εκεί που ο παίκτης παίρνει το φόντο «Σε φόρμα» */
  /* ορατή μόνο η μπάρα· η εξήγηση ανοίγει πατώντας πάνω της (Billy 19:44) */
  return `<details class="form-bar${v>=hot?' hot':''}"><summary aria-label="Φόρμα +${v}% από ${mx}%. Πάτα για εξήγηση">
    <div class="fb-h"><span>${v>=hot?'🔥 ':''}Φόρμα</span><b>+${v}%</b></div>
    <div class="fb-t"><i style="width:${(v/mx*100).toFixed(1)}%"></i><em style="left:${(hot/mx*100).toFixed(1)}%"></em></div></summary>
    <small class="fb-s">${f?`${esc(formWhy(f))}.`:'Καμία φόρμα ακόμα.'} Μετρούν οι 5 τελευταίοι αγώνες πρωταθλήματος, με τουλάχιστον 3 συμμετοχές ή 3 γκολ. Συμμετοχή είναι ο βασικός ή η είσοδος από τον πάγκο με γκολ: +1% ανά συμμετοχή, +4% ανά γκολ, clean sheets για τερματοφύλακα και άμυνα, νίκες για άμυνα και μέσους. Ταβάνι +${mx}%· από +${hot}% (το σημάδι) ο παίκτης παίρνει φόντο «Σε φόρμα».${f?` Οι αυτόματοι πληρώνουν έως ${v}% παραπάνω.`:''}</small></details>`}
function isLegend(pid,cid){const id=String(pid).replace(/^s/,'');return (S.legends||[]).some(l=>String(l.player_id)===id&&String(l.club_id)===String(cid).replace(/^s/,''))}
function legendTags(pid){const id=String(pid).replace(/^s/,'');const L=(S.legends||[]).filter(l=>String(l.player_id)===id),G=(S.awards||[]).filter(a=>a.kind==='golden_ball'&&String(a.player_id)===id);
  return L.map(l=>` <span class="tag legend-tag">Club legend · ${esc(tname(sid(l.club_id)))}</span>`).join('')+G.map(a=>` <span class="tag gb-tag">Χρυσή Μπάλα ${a.season_no}</span>`).join('')}
function scorersOf(mid,cid){return (S.mscor||[]).filter(x=>String(x.match_id)===String(mid)&&(cid==null||String(x.club_id)===String(cid).replace(/^s/,'')))}
function scorersLine(m){const L=(S.mscor||[]).filter(x=>String(x.match_id)===String(m.id));if(!L.length)return '';
  const side=c=>L.filter(x=>String(x.club_id)===String(c).replace(/^s/,'')).map(x=>`${esc(pl(spid(x.player_id)).name)}${x.goals>1?' ×'+x.goals:''}`).join(', ');
  return `<div class="match-scorers small"><span>⚽ ${side(m.home)||'—'}</span><span>${side(m.away)||'—'} ⚽</span></div>`}
/* prod113: δηλώσεις προπονητή (προαιρετικές) για την εφημερίδα */
S.stmts=[];
/* prod145 (Billy 2/12): levels manager */
const LV_T=[0,100,250,450,700,1000,1400,1900,2500,3200];
const LV_PERK={2:'Χάλκινο περίγραμμα στο προφίλ',3:'+1 κρυφή προσφορά ανά γύρο',4:'+1 πληρωμένο φιλικό σε κάθε μισό της σεζόν',5:'Ασημένιο περίγραμμα · +1 ανοιχτό αίτημα scouting',6:'Αναφορά αντιπάλου πριν από τον αγώνα',7:'Ο Στελάκης δεν έρχεται ποτέ, ο Μάκης είναι πάντα παρών',8:'Χρυσό περίγραμμα · +5% στα εισιτήρια φιλικών',9:'Δικό σου πρωτοσέλιδο μία φορά τη σεζόν',10:'Σήμα «Θρύλος της EFEL» στο Hall of Fame'};
const LV_XP=[['Αγώνας πρωταθλήματος που επιβεβαιώθηκε','30 (+10 νίκη)'],['Φιλικό που επιβεβαιώθηκε','10 · έως 5 τη βδομάδα'],['Επιβεβαίωση σκορ μέσα σε 24 ώρες','5'],['Live μετάδοση αγώνα','15 · έως 3 τη βδομάδα'],['Μεταγραφή που ολοκληρώθηκε','10'],['Ανακάλυψη παίκτη (scouting)','20'],['Δήλωση ή σκόρερ μετά τον αγώνα','3 · μία φορά ανά αγώνα'],['Ψήφος στον ρυθμό λίγκας','5'],['Χρήση του βοηθού','1 · έως 5 τη μέρα']];
S.levels={};
/* 05/12 (Claude): ο διοργανωτής (is_admin) δεν έχει XP/levels — προφίλ «Διοργανωτής», εκτός πινάκων levels */
const isAdm=uid=>!!S.prof?.[uid]?.is_admin;
function lvOf(uid){if(isAdm(uid))return {xp:0,level:1,admin:true};return S.levels?.[uid]||{xp:0,level:1}}
function lvl(uid){return lvOf(uid).level||1}
function bidLimit(){return (cfg().bidsPerRound||8)+(lvl(S.me)>=3?1:0)}
async function loadLevels(){if(!sb)return;try{const {data,error}=await sb.rpc('efel_levels');if(error)return;const m={};for(const r of data||[])m[r.user_id]={xp:r.xp,level:r.level};S.levels=m;if(S.loaded)render(true)}catch(e){}}
function lvBox(uid){if(isAdm(uid))return `<div class="lv-box lv-admin"><div class="lv-head"><b>Διοργανωτής</b><span>χωρίς levels και XP</span></div><small class="muted">Διαχειρίζεται τη λίγκα: εγκρίνει managers, ανοίγει γύρους προσφορών, κρίνει αγώνες και ενστάσεις.</small></div>`;
  const L=lvOf(uid),n=L.level||1,lo=LV_T[n-1],hi=LV_T[n]??null,pct=hi?Math.round((L.xp-lo)/(hi-lo)*100):100;
  return `<div class="lv-box lv-${n>=8?'g':n>=5?'s':n>=2?'b':'n'}"><div class="lv-head"><b>Level ${n}</b><span>${(L.xp||0).toLocaleString('el-GR')} XP${hi?` · ${(hi-L.xp).toLocaleString('el-GR')} ως το level ${n+1}`:' · ανώτατο'}</span><button class="qm" data-act="help" data-id="levels" aria-label="Πώς ανεβαίνω">?</button></div>${bar(pct,100,'ok')}
   ${hi?`<small class="muted">Επόμενο: ${esc(LV_PERK[n+1])}</small>`:''}</div>`}
S.relMoves=[];
async function loadRelegation(){if(!sb||!S.me)return;try{const {data}=await sb.from('relegation_moves').select('*').eq('user_id',S.me).gt('picks_left',0).order('id',{ascending:false}).limit(1);S.relMoves=data||[];if(S.loaded)render(true)}catch(e){}}
function relegationPanel(){const m=(S.relMoves||[])[0];if(!m||cfg().phase!=='offseason')return '';const from=sid(m.from_club),old=team(from),pct=50;
  const L=(old?.roster||[]).map(r=>pl(r.pid)).sort((a,b)=>b.price-a.price).slice(0,25);
  return `<section class="pnl relpick"><div class="ph">${ico('swap','gold')}<b>Πάρε μαζί σου από την ${tname(from)}</b><small class="muted">${m.picks_left} ακόμα</small></div><p class="small">Μέχρι να ξεκινήσει η νέα σεζόν, φέρνεις έως ${m.picks_left} παίκτες του παλιού σου ρόστερ πληρώνοντας το ${pct}% της αξίας τους.</p>
   ${L.map(p=>`<div class="saga-row">${faceDisc(p,36)}<div class="saga-b"><div>${plink(p.id)} <small class="muted">${esc(p.pos)}</small></div><small>${exactMoney(Math.ceil(p.price*pct/100))}</small></div><div class="saga-a"><button class="sm" data-act="relPick" data-id="${esc(p.id)}">Φέρ' τον</button></div></div>`).join('')||'<p class="small muted">Το παλιό ρόστερ είναι άδειο.</p>'}</section>`}
A.relPick=async pid=>{if(await w(()=>rpc('efel_relegation_pick',{p_player:npid(pid)}),'Ο '+pl(pid).name+' έρχεται μαζί σου'))loadRelegation()};
async function loadStatements(){if(!sb)return;try{const {data,error}=await sb.from('match_statements').select('match_id,club_id,body,created_at').order('id',{ascending:false}).limit(200);S.stmtsOK=!error;if(!error)S.stmts=data||[]}catch(e){S.stmtsOK=false}}
function stmtFor(mid,cid){return (S.stmts||[]).find(x=>String(x.match_id)===String(mid)&&String(x.club_id)===String(cid))}
function stmtAsk(id){const m=S.allMatches.find(x=>String(x.id)===String(id)),mt=myTeam();if(!m||!mt||![m.home,m.away].includes(mt.id))return;
  const home=m.home===mt.id,goals=Math.min(10,+(home?m.hs:m.as)||0),doneS=!S.stmtsOK||!!stmtFor(m.id,mt.id),prev=scorersOf(m.id,mt.id),doneG=!S.scorOK||!goals||prev.length>0;
  if(doneS&&doneG)return;
  const R=(mt.roster||[]).map(r=>pl(r.pid)).sort((a,b)=>({FWD:0,MID:1,DEF:2,GK:3}[grp(a.pos)]-{FWD:0,MID:1,DEF:2,GK:3}[grp(b.pos)])||b.ovr-a.ovr);
  const flat=prev.flatMap(x=>Array(x.goals).fill(spid(x.player_id)));
  const sel=i=>`<label class="small">${i+1}ο γκολ<select id="sc_${m.id}_${i}"><option value="">—</option>${R.map(p=>`<option value="${esc(p.id)}" ${flat[i]===p.id?'selected':''}>${esc(p.name)} · ${esc(p.pos)}</option>`).join('')}</select></label>`;
  openM(`<div class="box post-match"><div class="bh">Μετά τον αγώνα<small>${esc(tname(m.home))} ${m.hs??''}-${m.as??''} ${esc(tname(m.away))}</small></div>
   ${!doneG?`<h4>Ποιοι σκόραραν; <small class="muted">(προαιρετικό)</small></h4><p class="small muted">Τα γκολ γράφονται στους παίκτες σου και μετράνε για τη Χρυσή Μπάλα όταν το σκορ γίνει τελικό.</p><div class="fgrid">${Array.from({length:goals},(_,i)=>sel(i)).join('')}</div>`:''}
   ${!doneS?`<h4>Δηλώσεις στον Τύπο <small class="muted">(προαιρετικό)</small></h4><p class="small muted">Ό,τι πεις μπαίνει στην εφημερίδα· αν δεν μιλήσεις, δεν γράφεται δήλωση.</p><textarea id="stmt_${m.id}" maxlength="280" rows="3" placeholder="π.χ. Δίκαιο αποτέλεσμα, τα παιδιά έδωσαν τα πάντα."></textarea>`:''}
   <div class="row" style="justify-content:flex-end"><button class="ghost" data-act="closeM">Όχι τώρα</button><button data-act="stmtSend" data-id="${m.id}|${goals}">Αποθήκευση</button></div></div>`)}
const NOTE_MGR=new Set(['friendly','offer','match','message','live']);
function noteTarget(n){const mt=myTeam(),u=n.url&&n.url.startsWith('#')?n.url:'#home';if(!mt||n.kind!=='friendly')return u;
  const inv=(S.friendlies||[]).filter(f=>f.status==='proposed'&&f.proposed_by!==mt.id&&(f.home===mt.id||f.away===mt.id)).sort((a,b)=>Date.parse(b.created_at||0)-Date.parse(a.created_at||0))[0];
  if(/Πρόσκληση/.test(n.title||'')&&inv)return `data-act="frGo" data-id="${inv.id}"`;return u}
function bellSum(t,u){const a=[];if(u)a.push(u+(u>1?' νέες':' νέα'));if(t)a.push(t+(t>1?' εκκρεμότητες':' εκκρεμότητα'));return a.length?a.join(' · '):'Όλα εντάξει'}
function updateBell(){const mt=myTeam(),b=$('#bell');if(!b)return;const n=(mt?myTodoItems(mt).length:0)+(S.notes||[]).filter(x=>!x.read_at).length;
  b.classList.toggle('on',n>0);b.setAttribute('aria-label',n?`Ειδοποιήσεις: ${n}`:'Ειδοποιήσεις');const em=b.querySelector('em');if(em){em.textContent=n?(n>9?'9+':n):'';em.className=n?'hub-badge':''}}
/* prod97: push στο κινητό */
const pushOK=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent),standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
async function pushSub(){if(!pushOK())return null;const r=await Promise.race([navigator.serviceWorker.ready,new Promise(ok=>setTimeout(()=>ok(null),3000))]);return r?r.pushManager.getSubscription():null}
function b64u(s){const p='='.repeat((4-s.length%4)%4),b=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(b,c=>c.charCodeAt(0))}
async function pushBox(){const el=$('#pushbox');if(!el)return;let h='';
  if(!pushOK())h=isIOS()&&!standalone()?'Στο iPhone: πάτα <b>Κοινή χρήση → Προσθήκη στην οθόνη Αφετηρίας</b>, άνοιξε την EFEL από το εικονίδιο και έλα ξανά εδώ.':'Ο browser δεν υποστηρίζει ειδοποιήσεις. Δοκίμασε Chrome, Edge ή Firefox.';
  else if(Notification.permission==='denied')h='Οι ειδοποιήσεις είναι μπλοκαρισμένες για την EFEL. Άνοιξέ τες από τις ρυθμίσεις του browser (εικονίδιο λουκέτου δίπλα στη διεύθυνση).';
  else{const sub=await pushSub().catch(()=>null);h=sub?'<span class="tag g">Ενεργές σε αυτή τη συσκευή</span> <button class="ghost sm" data-act="pushOff">Απενεργοποίηση</button>':'<button class="pbtn sm" data-act="pushOn">Ενεργοποίηση ειδοποιήσεων</button> <small class="muted">Προτάσεις, σκορ, ώρες αγώνων, μηνύματα.</small>'}
  el.innerHTML=h}

/* ---- Γραφείο ---- */
function sumCard(mt){
  const season=seasonStats(mt.id),target=boardTarget(mt.id),form=(season.s.form||[]).slice(-5);
  const free=S.fin?.free??mt.budget, onTrack=season.pos&&season.pos<=target.tgt;
  return `<section class="home-club">
   <div class="home-club-head"><button class="home-club-crest" data-act="tinfo" data-id="${esc(mt.id)}" aria-label="${esc(mt.name)}">${crest(mt,44)}</button>
     <div><h2>${esc(mt.name)}</h2><a href="#table">${esc(leagueName(mt.league_id))}</a></div>
     <div class="home-form" aria-label="Φόρμα τελευταίων πέντε αγώνων">${form.map(x=>`<i class="fm ${x}" title="${x==='W'?'Νίκη':x==='D'?'Ισοπαλία':'Ήττα'}">${x==='W'?'Ν':x==='D'?'Ι':'Η'}</i>`).join('')}</div>
   </div>
   <div class="home-club-stats"><div><b>${season.pos?season.pos+'η':'—'}</b><span>Θέση</span></div>
     <div><b>${season.s.pts||0}</b><span>Βαθμοί</span></div>
     <button data-act="gpinfo"><b>${euroLabel(free)}</b><span>Διαθέσιμο budget</span></button></div>
   <div class="home-club-foot"><span>Σεζόν <b>${season.played}/${season.total}</b></span>${markBar(season.played,season.total,midMark(season.total),'Μεταγραφική μεσοπεριόδου')}
     <button class="home-goal ${onTrack?'ok':''}" data-act="goal" title="Στόχος διοίκησης">${ico('target')} <span>${target.label}</span></button></div>
   ${frSeasonFoot(mt)}
  </section>`;
}
/* prod96: ρυθμός λίγκας με ομοφωνία */
function paceCard(){const P=S.pace,mt=myTeam(),adm=!!S.owner;if(!P||!P.stage)return '';const inLg=!!mt&&(P.clubs||[]).some(c=>sid(c.club)===mt.id);if(!inLg&&!adm)return '';
  const play=P.stage.startsWith('play'),clubs=P.clubs||[],last=!P.my_voted&&!P.my_why&&P.votes===P.need-1;
  const chips=clubs.map(c=>{const on=c.voted&&c.ready,t=team(sid(c.club)),tt=`${esc(t?.name||'')}: ${on?'πάτησε':c.ready?'δεν πάτησε ακόμα':esc(c.why)}`;
    return adm?`<button type="button" class="pace-club ${on?'on':''}" data-act="paceAdmin" data-id="${esc(c.club)}:${on?0:1}" title="${tt} · πάτα για ${on?'αναίρεση':'σημείωση'} εκ μέρους του" aria-label="${tt}">${crest(t,26)}${on?'<i aria-hidden="true">✓</i>':''}</button>`
      :`<span class="pace-club ${on?'on':''}" title="${tt}">${crest(t,26)}${on?'<i aria-hidden="true">✓</i>':''}</span>`}).join('');
  const admNote=adm?`<p class="small pace-adm"><b>Διαχείριση:</b> ${(()=>{const no=clubs.filter(c=>!(c.voted&&c.ready)).map(c=>esc(team(sid(c.club))?.name||''));return no.length?`λείπουν ${no.join(', ')}.`:'πάτησαν όλοι.'})()} Πάτα ένα σήμα για να σημειώσεις ή να αναιρέσεις το πάτημα εκ μέρους του συλλόγου.</p>`:'';
  const dm=d=>String(d||'').slice(8,10)+'/'+String(d||'').slice(5,7);
  const rnd=P.stage==='round',ord=n=>`${n}ος`;
  const what=rnd
    ?`Όταν πατήσουν και οι ${P.need}, ο ${ord(P.round)} γύρος κλείνει αμέσως${P.last?' και η σεζόν ξεκινά την ίδια στιγμή: 1η αγωνιστική και μεταγραφική 24 ωρών':` και ανοίγει αυτόματα ο ${ord(P.round+1)} για ${P.round_hours||24} ώρες`}. Μέχρι να κλείσει, μπορείς να αλλάξεις προσφορές ή να αναιρέσεις το πάτημα.${P.last?' <b>Διορθωτικός γύρος:</b> μπορείς να αποδεσμεύσεις παίκτες από την καρτέλα τους (παίρνεις πίσω το 50%) και να κάνεις προσφορές για άλλους, μέσα στο όριο των 25.':''}`
    :P.stage==='build'
    ?`Όταν πατήσουν και οι ${P.need}, ο 1ος γύρος κρυφών προσφορών ανοίγει αμέσως για ${P.round_hours||24} ώρες και η πρεμιέρα έρχεται νωρίτερα: ${dm(P.new_start)} αντί για ${dm(P.season_start)}, με όλο το πρόγραμμα μαζί. Θέση χωρίς manager μετρά ως «όχι ακόμα».`
    :P.stage==='play1'
    ?`Όταν όλοι παίξουν τους αγώνες του 1ου μισού (ως την ${esc(P.end_md)}η αγωνιστική) και πατήσουν, η μεταγραφική μεσοπεριόδου ανοίγει αμέσως για 60 ώρες και μετά συνεχίζει το 2ο μισό. Μετράνε οι αγώνες με αντίπαλο manager.`
    :play
    ?'Όταν όλοι παίξουν τους αγώνες της σεζόν και πατήσουν, η σεζόν κλείνει (αρχείο, έπαθλα) και η μεταγραφική ανοίγει αμέσως.'
    :`Όταν πατήσουν όλοι, η μεταγραφική κλείνει και ${P.stage==='pre'?'η πρεμιέρα':P.stage==='mid'?'η επόμενη αγωνιστική':'η νέα σεζόν'} ξεκινά σήμερα. Ανοιχτή πρόταση σημαίνει ότι δεν ολοκλήρωσες.`;
  const btn=!inLg?'':P.my_voted&&!P.my_why
    ?`<button class="ghost" data-act="paceVote" data-id="0">✓ Πάτησες · Αναίρεση</button>`
    :P.my_why?`<button disabled>${esc(P.label)}</button><small class="muted">${esc(P.my_why)}</small>`
    :`<button data-act="paceVote" data-id="1" ${last?'data-confirm="1"':''}>${esc(P.label)}</button>${last?'<small class="muted">Είσαι ο τελευταίος: με το πάτημα γίνεται αμέσως η αλλαγή.</small>':''}`;
  if(rnd)return `<section class="pnl pace pace-round"><div class="ph">${ico('coins','gold')}<b>Γύρος προσφορών ${esc(P.round)}</b><button class="lnk" data-act="help" data-id="pace" aria-label="Βοήθεια">?</button><span class="pace-count" aria-label="${P.votes} από ${P.need} ολοκλήρωσαν">${P.votes}/${P.need}</span></div>
   ${btn?`<div class="pace-act">${btn}</div>`:''}<p class="small">${inLg?`<b>${myBids().length}/${bidLimit()}</b> προσφορές σου. `:''}${what} Αν δεν πατήσουν όλοι, κλείνει κανονικά${cfg().deadline?' '+esc(cfg().deadline).replace(/\.$/,''):''}.</p><div class="pace-clubs">${chips}</div>${admNote}</section>`;
  return `<section class="pnl pace"><div class="ph">${ico(play?'clip':'unlock','gold')}<b>Ρυθμός λίγκας</b><button class="lnk" data-act="help" data-id="pace" aria-label="Βοήθεια για τον ρυθμό λίγκας">?</button><span class="pace-count" aria-label="${P.votes} από ${P.need} πάτησαν">${P.votes}/${P.need}</span></div>
   <div class="pace-clubs">${chips}</div><p class="small">${what} Αν δεν πατήσουν όλοι, ισχύουν οι ημερομηνίες του ημερολογίου.</p>${btn?`<div class="pace-act">${btn}</div>`:''}${admNote}</section>`}
function nextStepCard(mt){const L=myTodoItems(mt),x=L[0];let inner;
  if(x)inner=goTo(x.a,`${ico('clip')}<span class="ns-t"><b>${x.t}</b><small>${x.s}</small></span><span class="home-cta">Δες την εκκρεμότητα</span>`,'ns-row');
  else{const top=myMatchesRanked(mt).find(x=>x.s.act),nm=top?.m;
    inner=nm?goTo(`data-act="gomd" data-id="${nm.id}"`,`${ico('clip')}<span class="ns-t"><b>${esc(top.s.k==='agreed'?'Ο επόμενος αγώνας σου':'Έχεις διαθέσιμο αγώνα')}</b><small>${esc(team(top.s.op)?.name||'')} · ${top.s.lab}</small></span><span class="home-cta">${esc(top.s.btn)}</span>`,'ns-row')
      :goTo('#market',`${ico('clip')}<span class="ns-t"><b>Όλα εντάξει</b><small>Μπορείς να δεις τους διαθέσιμους παίκτες.</small></span><span class="home-cta">Δες την Αγορά</span>`,'ns-row')}
  return `<section class="pnl ns"><div class="ph">${ico('clip')}<b>Το επόμενο βήμα σου</b>${L.length>1?`<button class="lnk more" data-act="todos">Όλες <span>${L.length}</span></button>`:''}</div>${inner}</section>`}
function weekCard(mt){const wk=Date.now()-7*864e5,id=mt.id,ms=S.allMatches.filter(m=>m.status==='final'&&(m.home===id||m.away===id)&&m.up&&Date.parse(m.up)>=wk);
  let w=0,d=0,l=0,gf=0,ga=0,inc=0;for(const m of ms){const f=m.home===id?m.hs:m.as,a=m.home===id?m.as:m.hs;gf+=f;ga+=a;f>a?w++:f<a?l++:d++}
  for(const n of S.news)if(n.ts>=wk&&n.type==='result'&&n.pay&&n.pay[id])inc+=+n.pay[id];
  let mv=0;for(const n of S.news){if(n.ts<wk)continue;if(n.type==='transfer'){if(n.to===id)mv-=n.gp||0;if(n.from===id)mv+=n.gp||0}if(n.type==='buy'&&n.tid===id)mv-=n.price;if(n.type==='release'&&n.tid===id)mv+=n.refund;if(n.type==='renew'&&n.tid===id)mv-=n.cost;if(n.type==='round')for(const i of n.items)if(i[0]===id)mv-=i[2]}
  const net=inc+mv;
  return `<section class="pnl wkc action-tile"><div class="ph">${ico('chart','gold')}<b>Η εβδομάδα σου</b><span class="more" aria-hidden="true">${ico('chev')}</span></div>
   <div class="wtiles"><div class="wt"><b>${ms.length}</b><span>αγώνες</span></div><div class="wt"><b class="cW">${w}</b><span>νίκες</span></div><div class="wt"><b>${d}</b><span>ισοπαλίες</span></div><div class="wt"><b class="cL">${l}</b><span>ήττες</span></div><div class="wt"><b>${gf}-${ga}</b><span>γκολ</span></div><div class="wt"><b class="${net<0?'cL':'cW'}">${net<0?'−':'+'}${euroLabel(Math.abs(net))}</b><span>καθαρά έσοδα</span></div></div><button type="button" class="tile-hit" data-act="week" aria-label="Η εβδομάδα σου · λεπτομέρειες"></button></section>`}
function nextMatchCard(mt){const R=myMatchesRanked(mt),top=R[0],nm=top?.m;
  if(!nm)return `<section class="pnl nmc"><div class="ph">${ico('cal')}<b>Επόμενος αγώνας</b></div><p class="small muted" style="text-align:center;margin:18px 0">${cfg().phase==='season'?'Έπαιξες όλους τους αγώνες σου.':'Δεν υπάρχει πρόγραμμα ακόμα.'}</p></section>`;
  const s=top.s,avail=R.filter(x=>x.s.k==='open'||x.s.k==='agreed').length,
    title=s.k==='pre'?'Πρώτος αγώνας':s.act&&s.k!=='agreed'&&s.k!=='open'?'Αγώνας που θέλει εσένα':s.k==='agreed'?'Επόμενος αγώνας':s.act?'Διαθέσιμος αγώνας':'Εκκρεμής αγώνας',
    when=s.k==='pre'?`${esc(s.lab)} · ${fmtD(mdDate(nm.md))}`:s.lab;
  return `<section class="pnl nmc ms-${s.k}"><div class="ph">${ico('cal')}<b>${title}</b>${avail>1&&s.k!=='pre'?`<a class="lnk more" href="#matches">${avail} διαθέσιμοι</a>`:''}</div>
   <div class="nm-l">${esc(leagueName(nm.league_id))} · ${nm.md}η αγωνιστική</div>${isLive(nm)?'<div class="livebadge">🔴 Παίζεται τώρα</div>':derbyTag(nm)}
   <div class="nm-vs"><button class="nm-t" data-act="tinfo" data-id="${esc(nm.home)}">${crest(team(nm.home),54)}<span>${tname(nm.home)}</span></button><i>${nm.status==='reported'?nm.hs+'-'+nm.as:'VS'}</i><button class="nm-t" data-act="tinfo" data-id="${esc(nm.away)}">${crest(team(nm.away),54)}<span>${tname(nm.away)}</span></button></div>
   <div class="nm-d">${ico('cal')}<span>${when}</span></div>
   <button class="pbtn" data-act="gomd" data-id="${nm.id}">${esc(s.act?s.btn:'Καρτέλα αγώνα')} ${ico('chev')}</button></section>`}
function xiCard(mt){return `<section class="pnl xic"><div class="ph">${ico('shirt','gold')}<b>Ενδεκάδα</b><a class="fmt" href="#club">${esc(getLU(mt).f)}</a></div>${lineup(mt)}</section>`}
const NTAG={renew:'Ανανέωση',transfer:'Μεταγραφή',agreed:'Προσυμφωνία',buy:'Απόκτηση',release:'Αποδέσμευση',contract_end:'Λήξη συμβολαίου',result:'Αποτέλεσμα',round:'Γύρος προσφορών',prizes:'Έπαθλα',note:'Ανακοίνωση'};
function newsMedia(n){const pid=n.pid,club=team(n.to||n.tid||n.home);
  if(pid){const p=pl(pid);return `<div class="nc-m pl" style="--tc:${esc(club?.color||'#1b3a6b')}"><div class="nc-crest">${club?crest(club,40):''}</div><div class="nc-fd">${faceDisc(p,118)}${natFlagImg(loadPX()[pid]?.n,'nc-flag')}</div><div class="nc-ovr"><b>${p.efhubBase??p.ovr}</b><span>${esc(p.pos)}</span></div></div>`}
  if(n.type==='result'||n.type==='friendly'||n.type==='cup'){const k=n.type==='friendly'?['fr','🤝','Φιλικό']:n.type==='cup'||n.cup?['cup','🏆','Κύπελλο']:['lg','⚽','Πρωτάθλημα'],h=n.hs??n.hg??'',a=n.as??n.ag??'',side=id=>{const t=team(id);return `<div class="rs-t">${t?crest(t,64):''}<span>${esc(t?.short||t?.name||'')}</span></div>`};
    return `<div class="nc-m rs rs-${k[0]}"><span class="rs-k"><i aria-hidden="true">${k[1]}</i>${k[2]}</span>${side(n.home)}<b>${h}<i>-</i>${a}</b>${side(n.away)}</div>`}
  return `<div class="nc-m gx"><img src="logo.jpg" alt=""></div>`}
function newsCard(){const hum=id=>id&&team(id)&&!team(id).is_auto,
  L=S.news.filter(n=>n.type==='note'||n.type==='round'||n.type==='prizes'||hum(n.tid)||hum(n.from)||hum(n.to)||hum(n.home)).slice(0,6);
  return `<section class="pnl ncc"><div class="ph">${ico('news','gold')}<b>Νέα της λίγκας</b><a class="lnk more" href="#paper" aria-label="Εφημερίδα">${ico('chev')}</a></div>
   ${L.length?`<div class="ncar" id="ncar">${L.map(n=>{const x=newsLine(n);return `<article class="nc"${storyAble(n)?` data-act="story" data-id="${S.news.indexOf(n)}" role="button" tabindex="0" title="Πάτα για την ιστορία"`:''}>${newsMedia(n)}<div class="nc-b"><span class="nc-tag">${NTAG[n.type]||'Νέα'}</span><div class="nc-h">${x.h}</div><div class="nc-s">${n.type==='round'?'':x.b}</div><small>${ago(n.ts)}</small></div></article>`}).join('')}</div>
   <div class="ndots">${L.map((_,i)=>`<button class="${i?'':'on'}" data-act="ncar" data-id="${i}" aria-label="Νέο ${i+1}"></button>`).join('')}</div>`:'<p class="small muted">Τα πρώτα νέα εμφανίζονται σύντομα.</p>'}</section>`}
/* prod100: λειτουργία θεατή — όποιος δεν έχει σύλλογο βλέπει τη λίγκα, δεν παίρνει μέρος, ως να εγκριθεί το αίτημά του */
/* prod122: Πρωτάθλημα → Ομάδα από τον κατάλογο σημάτων (assets/crests/clubs.json) */
let CLUBCAT=null;
async function loadClubCat(){if(CLUBCAT)return CLUBCAT;try{CLUBCAT=await fetchJson('assets/crests/clubs.json?v=efel-prod370')}catch(e){CLUBCAT=[]}return CLUBCAT}
const catAbbr=n=>{const w=String(n).normalize('NFD').replace(/\p{M}/gu,'').toUpperCase().replace(/[^A-Z0-9 ]/g,' ').split(/\s+/).filter(x=>x&&!['FC','CF','AC','SC','SV','SS','AFC','SSC','US','RC','CD','UD','RCD','VFL','VFB','TSG','FK','NFC'].includes(x));
  return (w.length>=3?w.map(x=>x[0]).join('').slice(0,3):(w.sort((a,b)=>b.length-a.length)[0]||'CLB').slice(0,3))||'CLB'};
const catPick=c=>({slug:c.slug,name:c.name,abbr:/^[A-Z0-9]{2,4}$/.test(c.abbr||'')?c.abbr:catAbbr(c.name),color:/^#[0-9a-f]{6}$/i.test(c.color||'')?c.color:'#888888',crest:c.file});
const CAT_ALIAS={'bayern munchen':'bayern munich','inter':'inter milan','atletico madrid':'atletico de madrid','olympiacos':'olympiacos piraeus','paok':'paok thessaloniki','aek':'aek athens','napoli':'napoli','borussia dortmund':'borussia dortmund','milan':'milan','tottenham':'tottenham hotspur'};
const catName=x=>{const k=String(x||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w&&!['fc','cf','afc','ac','acf','sc','ssc','ss','us','cd','ud','rcd','fk','nfc','bc','cfc'].includes(w)).join(' ');return CAT_ALIAS[k]||k};
const catHuman=c=>S.all.some(t=>!t.is_auto&&(t.slug===c.slug||catName(t.name)===catName(c.name)));
function catTaken(c){return S.all.some(t=>!t.is_auto&&t.slug===c.slug)||catHuman(c)||(S.reqs||[]).some(r=>r.pick?.slug===c.slug&&r.user_id!==S.me)}
async function pickTeamHTML(){const cat=await loadClubCat(),L=[...new Set(cat.map(c=>c.league))],lg=L.includes(S.pickLg)?S.pickLg:L[0];S.pickLg=lg;
  const forClub=S.pickFor?team(S.pickFor):null;
  return `<div class="box team-picker"><div class="bh">${forClub?'Ταυτότητα για '+esc(forClub.name):'Διάλεξε την ομάδα σου'}<small>${forClub?'Διαχείριση':'Πρωτάθλημα → Ομάδα'}</small></div>
   <div class="seg pick-leagues" role="tablist">${L.map(l=>`<button type="button" role="tab" aria-selected="${l===lg}" class="${l===lg?'on':''}" data-act="pickLeague" data-id="${esc(l)}">${esc(l)}</button>`).join('')}</div>
   <div class="pick-grid">${cat.filter(c=>c.league===lg).map(c=>{const tk=catTaken(c)&&!(forClub&&forClub.slug===c.slug);return `<button type="button" class="pick-team${tk?' taken':''}" ${tk?'disabled':''} data-act="pickClub" data-id="${esc(c.slug)}"><img src="${esc(c.file)}" alt="" width="56" height="56" loading="lazy"><span>${esc(c.name)}</span>${tk?'<small>πιασμένη</small>':''}</button>`}).join('')}</div></div>`}
function freeSlots(){return S.all.filter(t=>!t.is_auto&&!t.manager&&S.leagues.find(l=>l.id===t.league_id)?.kind==='human')}
function spectatorCard(){const R=S.myReq,free=S.all.filter(t=>!t.is_auto&&!t.manager&&S.leagues.find(l=>l.id===t.league_id)?.kind==='human');
  /* 05/12 (Claude): ο διοργανωτής χωρίς ομάδα δεν είναι θεατής */
  if(S.me&&S.owner&&!myTeam())return `<section class="pnl spectator admin-home"><div class="ph"><span class="spec-eye" aria-hidden="true">🛡</span><b>Διοργανωτής</b></div><p>Είσαι στη λίγκα ως <b>διοργανωτής</b>: βλέπεις τα πάντα, γράφεις στη συνομιλία και στα ιδιωτικά, και βγάζεις ανακοινώσεις από τη Διαχείριση.</p><div class="row" style="gap:8px;flex-wrap:wrap"><a href="#admin"><button type="button">Διαχείριση</button></a>${R?.status==='pending'?'<span class="small muted">Το αίτημά σου για ομάδα περιμένει έγκριση.</span>':free.length?'<button type="button" class="ghost" data-act="pickTeam">Ανάλαβε κι εσύ ομάδα</button>':''}</div></section>`;
  let body;
  if(!S.me)body=`<p>Βλέπεις την EFEL ως <b>θεατής</b>: βαθμολογία, αγώνες, εφημερίδα, ομάδες και αγορά. Για να πάρεις ομάδα, συνδέσου και κάνε αίτημα.</p>`;
  else if(R?.status==='pending')body=`<p>Το αίτημά σου για την <b>${R.pick?`<img class="pick-mini" src="${esc(R.pick.crest)}" alt="" width="20" height="20"> ${esc(R.pick.name)}`:tlink(R.club)}</b> περιμένει απάντηση από τη διοργάνωση. Θα ειδοποιηθείς μόλις εγκριθεί.</p><button class="ghost" data-act="reqCancel">Ακύρωση αιτήματος</button>`;
  else body=`${R?.status==='rejected'?`<p class="small"><span class="tag n">Το προηγούμενο αίτημα δεν εγκρίθηκε</span> ${esc(R.reason||'')}</p>`:''}<p>Είσαι <b>θεατής</b>: βλέπεις όλη τη λίγκα, αλλά δεν αγοράζεις, δεν παίζεις και δεν συμμετέχεις στη συνομιλία. Διάλεξε πρωτάθλημα και ομάδα και κάνε αίτημα· η διοργάνωση το εγκρίνει.</p>${free.length?`<button data-act="pickTeam">Διάλεξε την ομάδα σου</button> <span class="small muted">${free.length} ${free.length>1?'ελεύθερες θέσεις':'ελεύθερη θέση'} στη λίγκα</span>`:'<p class="small muted">Δεν υπάρχει ελεύθερη θέση αυτή τη στιγμή.</p>'}`;
  return `<section class="pnl spectator"><div class="ph"><span class="spec-eye" aria-hidden="true">👁</span><b>Λειτουργία θεατή</b></div>${body}</section>`}
function vSpectator(st){const hl=S.leagues.find(l=>l.kind==='human')?.id,fin=S.allMatches.filter(m=>m.league_id===hl&&m.status==='final'),md=fin.length?Math.max(...fin.map(m=>m.md)):0;
  const next=S.allMatches.filter(m=>m.league_id===hl&&m.status!=='final').sort((a,b)=>a.md-b.md),nmd=next[0]?.md;
  const tb=st.map((s,i)=>`<tr><td class="ps">${i+1}</td><td>${crest(team(s.id),20)}</td><td class="n">${tlink(s.id)}</td><td class="num muted">${s.p}</td><td class="num pts">${s.pts}</td></tr>`).join('');
  return `<div class="home4 spectator-home">${kickoffBanner()}${winClockHTML()}${S.owner?paceCard():''}${spectatorCard()}
   <section class="pnl"><div class="ph"><b>Βαθμολογία</b><a class="small" href="#table" style="margin-left:auto">Όλη</a></div><table class="mini"><tbody>${tb}</tbody></table></section>
   <section class="pnl"><div class="ph"><b>${md?`Αποτελέσματα ${md}ης`:'Πρώτη αγωνιστική'}</b></div>${(md?fin.filter(m=>m.md===md):next.filter(m=>m.md===nmd)).map(m=>`<div class="pres pres2">${crest(team(m.home),18)}${tlinkS(m.home)}<b>${m.status==='final'?m.hs+'-'+m.as:'–'}</b>${tlinkS(m.away)}${crest(team(m.away),18)}</div>`).join('')||'<p class="muted small">Δεν υπάρχει πρόγραμμα ακόμα.</p>'}</section>
   <section class="pnl"><div class="ph"><b>Η εφημερίδα</b></div><p class="small">${md?'Το τελευταίο φύλλο με τον μεγάλο αγώνα της αγωνιστικής.':'Το Φύλλο 0: καλώς ορίσατε στην EFEL.'}</p><a href="#paper"><button class="ghost">Διάβασε την εφημερίδα</button></a></section>
   ${newsCard()}</div>`}
const isSpectator=()=>!!S.all.length&&!myTeam()&&!S.owner;
function vHome(){
  const hl=S.leagues.find(l=>l.kind==='human')?.id;if(S.lg!==hl){S.lg=hl;applyLeague()}
  const mt=myTeam(),st=standings();
  if(!mt)return vSpectator(st);
  const n=st.length,tb=st.map((s,i)=>`<tr class="${i===0?'z1':i>=n-1&&n>3?'zl':'zm'} ${s.id===mt.id?'me':''}"><td class="ps">${i<3&&s.p>0?`<img src="m${i+1}.jpg" alt="${i+1}">`:i+1}</td><td>${crest(team(s.id),20)}</td><td class="n">${tlink(s.id)}</td><td class="num muted">${s.p}</td><td class="num pts">${s.pts}</td></tr>`).join('');
  const rec=S.all.flatMap(t=>(t.roster||[]).map(r=>({t,r}))).sort((a,b)=>b.r.paid-a.r.paid).slice(0,3);
  const my=S.allMatches.filter(m=>m.home===mt.id||m.away===mt.id).sort((a,b)=>a.md-b.md),nx=my.find(m=>m.status!=='final');
  const recent=my.filter(m=>m.status==='final').slice(-2).reverse(),upcoming=my.filter(m=>m.status!=='final').slice(0,3);
  const highlighted=new Set([...recent,...upcoming].map(m=>m.id)),remaining=my.filter(m=>!highlighted.has(m.id));
  const matchCard=m=>{
    const final=m.status==='final',info=final?resultDate(m):{date:m.tagreed?new Date(m.tagreed):mdDate(m.md),label:m.tagreed?'Συμφωνημένη έναρξη':'Πρόγραμμα'};
    const status=final?'Τελικό':m.status==='reported'?'Προς επιβεβαίωση':m.status==='disputed'?'Σε διαφωνία':m.tagreed?'Συμφωνήθηκε':'Εκκρεμεί';
    return `<button class="office-fixture ${nx&&m.id===nx.id?'next':''}" data-act="mcard" data-id="${esc(m.id)}">
      <span class="office-fixture-top"><span>${esc(m.md)}η αγωνιστική</span><span class="office-fixture-status ${final?'finished':''}">${status}</span></span>
      <span class="office-fixture-teams"><span class="office-fixture-side">${crest(team(m.home),30)}<b>${tname(m.home)}</b></span><strong class="office-fixture-score">${final?esc(m.hs)+'–'+esc(m.as):'vs'}</strong><span class="office-fixture-side away">${crest(team(m.away),30)}<b>${tname(m.away)}</b></span></span>
      <span class="office-fixture-date">${resultTime(info)}<span aria-hidden="true">›</span></span></button>`;
  };
  const group=(title,rows)=>rows.length?`<div class="office-fixture-group"><h3>${title}</h3><div class="office-fixture-grid">${rows.map(matchCard).join('')}</div></div>`:'';
  const cal=my.length?`<div class="office-schedule">${group('Αγώνες σε εκκρεμότητα',upcoming)}${group('Πρόσφατα αποτελέσματα',recent)}${remaining.length?`<details class="office-fixture-more"><summary>Προβολή υπόλοιπων αγώνων <span>${remaining.length}</span></summary><div class="office-fixture-grid">${remaining.map(matchCard).join('')}</div></details>`:''}</div>`:'<p class="office-fixture-empty">Δεν υπάρχει ακόμη πρόγραμμα αγώνων.</p>';

  const ros=mt.roster||[],c={GK:0,DEF:0,MID:0,FWD:0};for(const r of ros)c[grp(pl(r.pid).pos)]++;
  return `<div class="home4 manager-home">
   ${kickoffBanner()}${giftCard()}${winClockHTML()}${S.pace?.stage==='round'?paceCard():''}${relegationPanel()}<div class="home-front">${nextStepCard(mt)}${sumCard(mt)}</div>
   ${S.pace?.stage==='round'?'':paceCard()}
   <div class="pair home-matchday">${nextMatchCard(mt)}${weekCard(mt)}</div>
   ${roundResults()}
   ${paperTeaser()}
   <div class="pair home-secondary">${xiCard(mt)}${newsCard()}</div>
   <details class="home-fold home-office" data-panel-key="manager-office">
    <summary><span>${ico('clip')}<b>Αναλυτικά στοιχεία συλλόγου</b></span></summary>
   <div class="more4">${officeHTML(mt)}
    <section class="box budget-tile action-tile"><div class="bh">Budget<small>${ros.length}/${MAXR} παίκτες · <span class="tile-hint">Ανάλυση ›</span></small></div><div class="big">${leagueMoney(mt.budget)}</div><div class="small muted" style="margin-top:8px">${Object.keys(QUOTA).map(g=>`${GNAME[g]} ${c[g]}/${QUOTA[g]}`).join(' · ')}</div><button type="button" class="tile-hit" aria-label="Ανάλυση budget" data-act="gpinfo"></button></section>
    <section class="box"><div class="bh">${esc(leagueName(S.lg))}<small><a href="#table" style="color:#cfe0ff">Όλη</a></small></div>${n?`<table class="st"><thead><tr><th></th><th></th><th></th><th class="num" title="Αγώνες">Αγ</th><th class="num" title="Βαθμοί">Β</th></tr></thead><tbody>${tb}</tbody></table>`:''}</section>
    <section class="box"><div class="bh">Μεταγραφές-ρεκόρ</div>${rec.length?`<table class="st"><tbody>${rec.map((x,i)=>`<tr class="zm"><td class="ps">${i+1}</td><td>${crest(x.t,20)}</td><td class="n">${plink(x.r.pid)}</td><td class="num"><b>${exactMoney(x.r.paid)}</b></td></tr>`).join('')}</tbody></table>`:'<p class="muted small">Καμία μεταγραφή ακόμα.</p>'}</section>
    <section class="box cal"><div class="bh">Πρόγραμμα<small>${esc(mt.name)}</small></div>${cal}</section></div></details>
   <div class="org"><img src="shield2.jpg" alt="" style="border-radius:6px"><img src="billy.jpg" alt="">eFootball Evolution League · Διοργάνωση: Billy the Professor</div></div>`}

/* ---- Μεταγραφές ---- */
if(!S.sf)S.sf={q:'',av:'free',sort:'pdesc',pos:'',g:'',omin:'',omax:'',pmax:'',afford:false,adv:false,offset:0};
function scoutRows(f){const mt=myTeam(),q=searchName(f.q),SL=shortSet();
  const free=S.fin?.free??mt?.budget??Infinity,n=v=>v===''||v==null?null:+v,omin=n(f.omin),omax=n(f.omax),pmax=n(f.pmax);
  let rows=S.cat.filter(p=>{const o=ownerOf(p.id);if(!o&&!p.disc&&p.ovr<(cfg().minOvr||0)&&!SL.has(p.id)&&!S.bids.some(b=>b.pid===p.id))return false;if(!o&&!p.disc&&!(Number(p.gp)>0))return false;if((CATALOGUE_ALIASES[p.id]||p.marketAlternative)&&!o&&!SL.has(p.id)&&!S.bids.some(b=>b.pid===p.id))return false;
    if(q&&!p.search.includes(q))return false;if(f.pos&&p.pos!==f.pos)return false;if(f.g&&grp(p.pos)!==f.g)return false;
    if(omin!=null&&(p.efhubBase??p.ovr)<omin)return false;if(omax!=null&&(p.efhubBase??p.ovr)>omax)return false;if(pmax!=null&&euros(p.price)>pmax*1e6)return false;
    if(f.av==='short'&&!SL.has(p.id))return false;if(f.av==='free'&&o)return false;if(f.av==='human'&&!(o&&!o.is_auto))return false;if(f.av==='auto'&&!(o&&o.is_auto))return false;if(f.av==='mine'&&!(o&&mt&&o.id===mt.id))return false;
    if(f.afford&&!o&&p.price>free)return false;return true});
  const so={ovr:(a,b)=>(b.efhubBase??b.ovr)-(a.efhubBase??a.ovr)||b.price-a.price,pdesc:(a,b)=>b.price-a.price||b.ovr-a.ovr,pasc:(a,b)=>a.price-b.price||b.ovr-a.ovr,value:(a,b)=>(b.ovr/b.price)-(a.ovr/a.price)||b.ovr-a.ovr,name:(a,b)=>a.name.localeCompare(b.name)}[f.sort];
  return so?rows.sort(so):rows}
function scoutAct(p){const mt=myTeam(),o=ownerOf(p.id),c=cfg(),draft=c.phase!=='season',offersOK=['season','offseason'].includes(c.phase);
  if(!mt)return `<button class="pbtn sm" data-act="pinfo" data-id="${esc(p.id)}">Κάρτα ${ico('chev')}</button>`;
  if(o&&o.id===mt.id)return '<span class="tag">Δικός σου</span>';
  if(o&&offersOK)return `<button class="pbtn sm" data-act="offerM" data-id="${esc(p.id)}">Πρόταση ${ico('chev')}</button>`;
  if(!o&&c.biddingOpen)return `<button class="pbtn sm" data-act="gomkt" data-id="${esc(p.id)}">Προσφορά ${ico('chev')}</button>`;
  if(!o&&!draft&&buyOpen()&&!c.biddingOpen)return `<button class="pbtn sm" data-act="buy" data-id="${esc(p.id)}">Αγορά ${ico('chev')}</button>`;
  return `<button class="sbtn sm" data-act="pinfo" data-id="${esc(p.id)}" title="${!o&&!draft?'Ελεύθερος: αγοράζεται όταν ανοίξει η μεταγραφική':''}">Κάρτα ${ico('chev')}</button>`}
function ownTag(p){const o=ownerOf(p.id);return o?`<span class="own">${crest(o,16)} ${esc(o.abbr||o.name)}</span>`:'<span class="own fr">Ελεύθερος</span>'}
function scoutRow(p){return `<div class="srow">${starBtn(p.id)}<button class="cbtn sface" data-act="pinfo" data-id="${esc(p.id)}" aria-label="${esc(p.name)}">${faceDisc(p,52)}</button>
  <div class="s-n"><button class="lnk nm" data-act="pinfo" data-id="${esc(p.id)}">${esc(p.name)}${dupTag(p.id)}</button>${academyTag(p)}${formTag(p.id)}<div class="s-m"><span class="posb ${grp(p.pos)}">${esc(p.pos)}</span><span class="ovrb"><small>OVR</small><b>${p.efhubBase??p.ovr}</b></span></div>${ownTag(p)}</div>
  <div class="s-v"><div class="v1">${ico('coins')}<span><small>EFEL</small>${leagueMoney(p.price)}</span></div></div>
  <div class="s-a">${scoutAct(p)}</div></div>`}
function topTarget(rows){const mt=myTeam(),saved=shortSet();const eligible=rows.filter(p=>p.ovr&&!(mt&&ownerOf(p.id)?.id===mt.id));return eligible.filter(p=>saved.has(p.id)).sort((a,b)=>b.ovr-a.ovr)[0]||eligible[0]}
/* prod146 (Billy 2/12): μεταγραφή σε 48 ώρες με τον Φαμπρίτσιο Ρουφιάνο */
S.sagas=[];S.sagaBids={};
const sagaOn=()=>cfg().sagaOn!==false&&['season','offseason'].includes(cfg().phase);
async function loadSagas(){if(!sb||!S.me)return;try{const {data,error}=await sb.rpc('efel_saga_view');if(error)return;S.sagas=(data||[]).map(x=>({...x,pid:spid(x.player_id),seller:sid(x.seller_club),leader:sid(x.leader_club)}));
  const mine=S.sagas.filter(x=>x.seller&&x.seller===myTeam()?.id&&x.status==='deciding').map(x=>x.id);
  if(mine.length){const r=await sb.from('saga_bids').select('saga_id,club_id,amount,status').in('saga_id',mine);S.sagaBids={};for(const b of r.data||[])(S.sagaBids[b.saga_id]=S.sagaBids[b.saga_id]||[]).push({...b,club:sid(b.club_id)})}
  if(S.loaded)render(true)}catch(e){}}
function sagaOf(pid){return (S.sagas||[]).find(x=>x.pid===pid&&['open','deciding'].includes(x.status))}
function sagaLeft(t){const ms=Date.parse(t)-Date.now();if(ms<=0)return 'τώρα';const h=Math.floor(ms/36e5),m=Math.floor(ms%36e5/6e4);return h?`${h} ώρ. ${m}′`:`${m}′`}
/* «Γρήγορος Ρουφιάνο»: στη 24ωρη μεταγραφική της έναρξης οι συμφωνίες κλείνουν λίγο πριν το τέλος της, με τα ίδια ποσοστά */
/* efel-prod363: πότε κλείνει μια συμφωνία· με έναν ενδιαφερόμενο στο τέλος του 24ώρου, μετά τη λήξη «σε λίγα λεπτά» (επόμενος έλεγχος) */
function sagaWhen(x){const end=(x.bidders||0)>1?x.closes_at:(Date.parse(x.rival_until)<Date.parse(x.closes_at)?x.rival_until:x.closes_at);return Date.parse(end)>Date.now()?'Κλείνει σε '+sagaLeft(end):'Ολοκληρώνεται σε λίγα λεπτά'}
function sagaFast(x){return Date.parse(x.closes_at)-Date.parse(x.started_at)<40*36e5}
/* Ο πρώτος αγοραστής αμύνεται με +15%, κάθε άλλος διεκδικεί ή επιμένει με +35% */
function sagaPct(x){return x&&x.my_kind==='lead'?(cfg().sagaDefend||15):(cfg().sagaClaim||35)}
function preDealsAt(){const w=(S.windows||[]).find(x=>x.ts&&x.from_ts&&x.to_ts&&Date.parse(x.from_ts)<=Date.now()&&Date.parse(x.to_ts)>Date.now());return w&&cfg().phase==='season'?Date.parse(w.to_ts)-(cfg().preLead||30)*6e4:0}
function sagaStep(x){return Math.ceil((x.top_amount||0)*(100+sagaPct(x))/100)}
function sagaLine(x){const mt=myTeam(),me=mt?.id,p=pl(x.pid),seller=x.seller?'από '+tlink(x.seller):'ελεύθερος',rival=Date.parse(x.rival_until)>Date.now();
  let act='',st='';
  if(x.status==='deciding'){st=`Ο πωλητής διαλέγει · ${sagaLeft(x.decide_until)}`;
    if(me&&x.seller===me)act=(S.sagaBids[x.id]||[]).filter(b=>b.status==='active').sort((a,b)=>b.amount-a.amount).map(b=>`<button class="sm" data-act="sagaChoose" data-id="${x.id}|${b.club}">${esc(team(b.club)?.abbr||team(b.club)?.name||'')} · ${exactMoney(b.amount)}</button>`).join('');}
  else{/* efel-prod346: με έναν ενδιαφερόμενο κλείνει στο τέλος του 24ώρου (βάση 111) */
    /* efel-prod363 (Billy 19/12): μετά τη λήξη και ως τον επόμενο έλεγχο (κάθε 15′) δεν δείχνουμε λάθος χρόνο */
    const soon='ολοκληρώνεται σε λίγα λεπτά',closed=Date.parse(x.closes_at)<=Date.now();
    st=x.bidders>1?(closed?`Μάχη ${x.bidders} συλλόγων · ${soon}`:`Μάχη ${x.bidders} συλλόγων · κλείνει σε ${sagaLeft(x.closes_at)}${rival?` · διεκδικήσεις ως ${sagaLeft(x.rival_until)}`:''}`)
      :(rival?`Ένας ενδιαφερόμενος · κλείνει σε ${sagaLeft(x.rival_until)}, αν δεν μπει άλλος`:`Ένας ενδιαφερόμενος · ${soon}`);
    /* efel-prod348 (βάση 116): ο πρώτος δεν χωράει στο κλείσιμο και έχει χρόνο να κάνει χώρο */
    if(x.space_until&&Date.parse(x.space_until)>Date.now())st=`Δεν χωράει ακόμα στο ρόστερ · ${x.leader===me?'κάνε χώρο':'περιμένει χώρο'} ως ${sagaLeft(x.space_until)}`;
    if(me&&x.seller!==me){const inn=x.my_status==='active',lead=x.leader===me;
      if(inn&&lead)act=`<span class="tag ok">Είσαι πρώτος · ${exactMoney(x.my_amount)}</span>`;
      else if(inn&&!x.my_raised)act=`<button class="sm" data-act="sagaBid" data-id="${x.id}">Ανέβασε (μία φορά)</button>`;
      else if(inn)act=`<span class="tag n">Έχεις ανεβάσει · ${exactMoney(x.my_amount)}</span>`;
      else if(!x.my_status&&rival)act=`<button class="sm" data-act="sagaBid" data-id="${x.id}">Διεκδίκηση</button>`;
      if(inn&&x.my_kind==='rival')act+=`<button class="ghost sm" data-act="sagaOut" data-id="${x.id}">Απόσυρση</button>`;
      /* efel-prod345 (Billy 17/12): ο αγοραστής ελεύθερου ακυρώνει με ποινή (βάση 114) */
      if(inn&&x.my_kind==='lead'&&!x.seller&&x.status==='open')act+=`<button class="ghost sm" data-act="sagaCancel" data-id="${x.id}">Ακύρωση αγοράς</button>`}}
  return `<div class="saga-row ms-${x.status}">${faceDisc(p,40)}<div class="saga-b"><div>${plink(x.pid)} <small class="muted">${esc(p.pos)} · ${seller}</small></div><small>${st}${x.leader?` · πρώτη η ${tname(x.leader)}`:''}${x.top_amount&&x.my_status?` · ${exactMoney(x.top_amount)}`:''}</small></div><div class="saga-a">${act}</div></div>`}
function sagasHTML(){const L=(S.sagas||[]).filter(x=>['open','deciding'].includes(x.status));if(!L.length)return '';
  return `<section class="panel sagas"><b>🗞️ Συμφωνίες σε εξέλιξη <button class="qm" data-act="help" data-id="saga" aria-label="Πώς λειτουργεί">?</button></b>${L.map(sagaLine).join('')}</section>`}
Object.assign(A,{
  sagaBid(id){const x=S.sagas.find(y=>String(y.id)===String(id));if(!x)return;const need=sagaStep(x),f=S.fin||{};
    openM(`<div class="box"><div class="bh">${x.my_status?'Ανέβασμα προσφοράς':'Διεκδίκηση'} · ${esc(pl(x.pid).name)}</div>${pcardHTML(x.pid)}<p class="small">Ελάχιστο <b>${exactMoney(need)}</b> (+${sagaPct(x)}%). Τα χρήματα δεσμεύονται ως το κλείσιμο. Διαθέσιμα <b>${exactMoney((f.free??0)+(x.my_amount||0))}</b>.${x.my_status?' Ανεβάζεις μόνο μία φορά.':''}</p>
      <div class="row" style="gap:8px;align-items:end">${euroInput('saga_'+x.id,need,need)}<button data-act="sagaBidGo" data-id="${x.id}">${x.my_status?'Ανέβασε':'Διεκδίκησε'}</button></div></div>`)},
  async sagaBidGo(id){const eur=readEuros('saga_'+id);if(eur===null)return;if(await w(()=>rpc('efel_saga_bid',{p_saga:+id,p_amount:Math.round(eur/EUR_PER_UNIT)}),'Η προσφορά σου μπήκε· ο Ρουφιάνο το έμαθε ήδη')){closeM();loadSagas()}},
  clause(pid){const p=pl(pid),o=ownerOf(pid),r=(o?.roster||[]).find(x=>x.pid===pid),c=cfg(),last=r&&r.cu!=null&&r.cu<=(c.seasonNo||1),amt=p.price*(last?c.clauseLast:c.clauseMult),f=S.fin||{};
    ask({title:'Ρήτρα αποδέσμευσης',pid,pay:amt,label:'Διαθέσιμα χρήματα',before:f.free??null,after:f.free!=null?f.free-amt:null,note:`Πληρώνεις τη ρήτρα του <b>${esc(p.name)}</b>: <b>${exactMoney(amt)}</b> στην ${tname(o.id)}. Χωρίς παζάρι και χωρίς 48ωρο: ${c.windowOpen?'ο παίκτης έρχεται <b>τώρα</b>.':'τα χρήματα δεσμεύονται τώρα και ο παίκτης έρχεται <b>στο άνοιγμα της μεταγραφικής</b>.'} Μία ρήτρα ανά παράθυρο.${TERMS}`,ok:'Πλήρωσε τη ρήτρα',
      run:()=>w(()=>rpc('efel_pay_clause',{p_player:npid(pid)}),c.windowOpen?'Έσπασες τη ρήτρα! Ο '+p.name+' είναι δικός σου':'Έσπασες τη ρήτρα! Έρχεται στο άνοιγμα της μεταγραφικής')})},
  sagaCancel(id){const x=S.sagas.find(y=>String(y.id)===String(id));if(!x)return;const pct=+(S.C||{}).saga_cancel_pct||15,fm=+(S.C||{}).saga_cancel_free_min||10,
      freeTill=x.my_at?Date.parse(x.my_at)+fm*6e4:0,free=freeTill>Date.now()+15e3,fee=free?0:Math.round((x.my_amount||0)*pct/100/100)*100,f=S.fin||{};
    ask({title:'Ακύρωση αγοράς',pid:x.pid,pay:fee,label:'Διαθέσιμα χρήματα',before:f.free??null,after:f.free!=null?f.free+(x.my_amount||0)-fee:null,warn:!free,
      note:free?`Ακυρώνεις την αγορά του <b>${esc(pl(x.pid).name)}</b> <b>χωρίς ποινή</b>: είσαι μέσα στα πρώτα ${fm} λεπτά (ως τις ${new Date(freeTill).toLocaleTimeString('el-GR',{hour:'2-digit',minute:'2-digit'})}). Όλα τα δεσμευμένα χρήματα ελευθερώνονται.`
        :`Ακυρώνεις την αγορά του <b>${esc(pl(x.pid).name)}</b>. Πληρώνεις ποινή <b>${pct}%</b> της προσφοράς σου: <b>${exactMoney(fee)}</b>. Τα υπόλοιπα δεσμευμένα χρήματα ελευθερώνονται. Αν έχουν διεκδικήσει άλλοι, η συμφωνία συνεχίζει χωρίς εσένα. Δεν αναιρείται.`,ok:free?'Ακύρωσε χωρίς ποινή':'Ακύρωσε με ποινή '+exactMoney(fee),
      run:async()=>{const r=await w(()=>rpc('efel_saga_cancel_lead',{p_saga:+id}),'Η αγορά ακυρώθηκε');if(r)loadSagas();return r}})},
  async sagaOut(id){if(await w(()=>rpc('efel_saga_withdraw',{p_saga:+id}),'Αποσύρθηκες'))loadSagas()},
  async sagaChoose(v){const [id,c]=String(v).split('|');if(await w(()=>rpc('efel_saga_choose',{p_saga:+id,p_club:+c}),'Η μεταγραφή κλείνει'))loadSagas()}});
function vTransfers(){
  const mt=myTeam(),maxR=cfg().counterRounds||4,tab=S.trTab||'turn',open=cfg().windowOpen,W0=nextWindow(),f=S.sf;
  const mine=mt?S.offers.filter(o=>o.to===mt.id||o.from===mt.id):[];
  const L={turn:mine.filter(o=>o.status==='open'&&o.turn===mt.id),wait:mine.filter(o=>o.status==='open'&&o.turn!==mt.id),agreed:mine.filter(o=>o.status==='agreed'),mine:mine.filter(o=>!['open','agreed'].includes(o.status)).slice(0,24)};
  const Wm=worldMoves(),wf=S.trWorld||'all',Wv=Wm.filter(x=>wf==='all'||(wf==='human'?!team(x.to)?.is_auto:team(x.to)?.is_auto)).slice(0,40);
  const ws=(S.windows||[]).filter(w=>w.to>=isoD(new Date())),wn=open?(inWindow(isoD(new Date()))||ws[0]):ws[0];
  const wdate=wn?(wn.from_ts&&wn.label==='Μεσοπερίοδος'?fmtAth(open?wn.to_ts:wn.from_ts):new Date((open?wn.to:wn.from)+'T12:00:00Z').toLocaleDateString('el-GR',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})):'—';
  const banner=`<section class="market-status">${ico(open?'unlock':'lock')}<div><b>${open?'Ανοιχτή μεταγραφική':'Κλειστή μεταγραφική'}</b>
    ${wn?`<small>${open?'Κλείνει':'Ανοίγει'} ${esc(wdate)}</small>`:''}
    ${open?'':'<small>Οι συμφωνίες καταχωρούνται ως προσυμφωνίες.</small>'}</div>
    ${helpBubble('Κανόνες μεταγραφών',`<p>Μπορείς να στείλεις πρόταση σε σύλλογο όλη τη σεζόν και στο διάστημα μετά τη λήξη της. Με ανοιχτή μεταγραφική, οι συμφωνίες ολοκληρώνονται άμεσα και οι ελεύθεροι αγοράζονται στη βασική τιμή.</p><p>Κάθε πρόταση έχει έως ${maxR} γύρους αντιπροτάσεων. Η τιμή EFEL ξεκινά από την τιμή της κάρτας σε GP (1 GP = 1.000 €). Στο παιχνίδι πληρώνεις πάντα τα ίδια GP.</p>`,null,true)}</section>`;
  const actsFor=o=>{if(!mt||o.status!=='open')return '';const b=o.from===mt.id;
    if(o.turn===mt.id)return `<button data-act="accept" data-id="${o.id}">${open?'Αποδοχή':'Αποδοχή (προσυμφωνία)'}</button>${o.round<maxR?`<button class="ghost" data-act="counter" data-id="${o.id}">↔ Αντιπρόταση</button>`:''}<button class="ghost" data-act="reject" data-id="${o.id}">${b?'Απόσυρση':'Απόρριψη'}</button>`;
    return `<button class="ghost" data-act="reject" data-id="${o.id}">${b?'Απόσυρση πρότασης':'Ακύρωση'}</button>`};
  const empty={turn:'Καμία πρόταση δεν περιμένει την απάντησή σου.',wait:'Δεν έχεις ανοιχτές προτάσεις. Βρες παίκτη παρακάτω και πάτα «Πρόταση».',agreed:'Καμία προσυμφωνία αυτή τη στιγμή.',mine:'Δεν υπάρχει ιστορικό ακόμα.'};
  let body;
  if(tab==='world')body=`<div class="fchips" style="margin:0 0 10px">${[['all','Όλες'],['human','Managers'],['auto','Αυτόματοι']].map(([k,l])=>`<button class="fchip ${wf===k?'on':''}" data-act="trWorld" data-id="${k}">${l}</button>`).join('')}</div>${Wv.length?`<div class="ttiles">${Wv.map(tTile).join('')}</div>`:'<p class="empty">Καμία κίνηση ακόμα.</p>'}`;
  else{const arr=L[tab]||[];body=arr.length?`<div class="deals">${arr.map(o=>dealCard(o,actsFor(o))).join('')}</div>`:`<p class="tempty">${empty[tab]}</p>`}
  const availability=[['free','Μόνο ελεύθεροι'],['all','Όλοι'],['human','Σε managers'],['auto','Σε αυτόματους'],['mine','Οι δικοί μου'],['short','★ Στόχοι μου']];
  const scoutFilters=[
    availability.find(([key])=>key===f.av)?.[1],
    f.q.trim()&&`«${f.q.trim()}»`,f.g&&GNAME[f.g],f.pos,
    f.omin!==''&&`OVR ≥ ${f.omin}`,f.omax!==''&&`OVR ≤ ${f.omax}`,
    f.pmax!==''&&`Αξία ≤ ${Number(f.pmax).toLocaleString('el-GR')} εκατ. €`,
    f.afford&&'Εντός budget'
  ].filter(Boolean);
  const rows=scoutRows(f),offset=Math.min(f.offset||0,Math.max(0,Math.ceil(rows.length/30)-1)*30),shown=rows.slice(offset,offset+30),tt=offset?null:topTarget(shown),advOn=!!(f.g||f.omin||f.omax||f.pmax||f.afford),isTop=tt&&shortSet().has(tt.id);
  const top=tt?`<section class="toptg"><div class="tt-face" style="--tc:${esc(ownerOf(tt.id)?.color||'#1b3a6b')}">${faceImg(tt,96)}</div><div class="tt-b"><span class="ribbon">${ico('star')} ${isTop?'Κορυφαίος στόχος':'Κορυφαίος στη λίστα'}</span><button class="lnk tt-n" data-act="pinfo" data-id="${esc(tt.id)}">${esc(tt.name)}</button><div class="s-m"><span class="posb ${grp(tt.pos)}">${esc(tt.pos)}</span><span class="ovrb"><small>OVR</small><b>${tt.efhubBase??tt.ovr}</b></span>${ownTag(tt)}</div></div>
     <div class="tt-v"><div><small>EFEL</small>${leagueMoney(tt.price)}</div></div><div class="tt-a">${scoutAct(tt)}</div></section>`:'';
  const emptyScout=`<div class="market-empty" role="status"><b>Δεν βρέθηκαν παίκτες</b>
    <span>${f.av==='short'&&!shortSet().size?'Πάτα το ☆ σε έναν παίκτη για να τον προσθέσεις στους στόχους σου.':'Δοκίμασε άλλη αναζήτηση ή καθάρισε τα φίλτρα.'}</span>
    ${S.cat.length?`<button class="ghost" data-act="sreset" data-id="all">Καθαρισμός φίλτρων</button>`:''}</div>`;
  const chip=(k,l)=>`<button class="sch ${f.av===k?'on':''}" data-act="sav" data-id="${k}">${l}</button>`;
  const sel=(id,opts,v)=>`<select id="${id}">${opts.map(([k,l])=>`<option value="${k}" ${v===k?'selected':''}>${l}</option>`).join('')}</select>`;
  const tabs=[
    ['turn','mail','Για απάντηση',L.turn.length],['wait','cal','Σε αναμονή',L.wait.length],
    ['agreed','document','Προσυμφωνίες',L.agreed.length],['mine','clip','Ιστορικό'],
    ['world','news','Κινήσεις λίγκας']
  ];
  return `<div class="trf4"><h1 class="ptitle">${ico('swap','gold')}<span>Μεταγραφές</span></h1>${!mt?'<p class="note small">Ανάλαβε σύλλογο από τις <a href="#teams">Ομάδες</a> για να στέλνεις και να δέχεσαι προτάσεις.</p>':''}${banner}${winClockHTML()}${sagasHTML()}
   <div class="seg transfer-views" role="group" aria-label="Προβολές μεταγραφών">${tabs.map(([k,icon,label,count])=>`<button type="button" id="transfer-view-${k}" aria-pressed="${tab===k}" class="${tab===k?'on':''}" data-act="trTab" data-id="${k}">${ico(icon,'transfer-view-icon')}<span>${label}</span>${count==null?'':`<b>${count}</b>`}</button>`).join('')}</div>
   <div class="tbody">${body}</div>
   <button class="pbtn big" data-act="scout">+ Νέα πρόταση</button>
   <details class="scout-drawer" ${S.scoutOpen?'open':''}><summary>Αναζήτηση παικτών${scoutFilters.length?`<span class="market-filter-summary">${scoutFilters.map(filter=>`<span>${esc(filter)}</span>`).join('')}</span>`:''}</summary><section class="pnl scout" id="scout"><div class="ph">${ico('target','gold')}<b>Στόχοι αγοράς / Σκάουτινγκ</b></div>
    <div class="sfind"><label class="sq">${ico('search')}<input type="search" id="sq" placeholder="Αναζήτηση παίκτη (όνομα, θέση…)" value="${esc(f.q)}" aria-label="Αναζήτηση παίκτη"></label><button class="sbtn ${advOn?'dot':''} ${f.adv?'on':''}" data-act="sadv">${ico('filter')}<span>Φίλτρα</span></button></div>
    ${f.adv?`<div class="sadv"><label>Ζώνη${sel('sg',[['','Όλες'],...Object.keys(GNAME).map(g=>[g,GNAME[g]])],f.g)}</label><label>OVR από<input id="somin" type="number" min="40" max="99" value="${esc(f.omin)}"></label><label>OVR έως<input id="somax" type="number" min="40" max="99" value="${esc(f.omax)}"></label><label>Αξία EFEL έως (εκατ. €)<input id="spmax" type="number" min="0" step="0.1" value="${esc(f.pmax)}"></label>${mt?`<label class="chk"><input type="checkbox" id="saff" ${f.afford?'checked':''}> Χωράνε στο διαθέσιμο budget μου</label>`:''}<button class="sbtn sm" data-act="sreset">Καθαρισμός</button></div>`:''}
    <div class="schips">${chip('all','Όλοι')}${chip('free','Ελεύθεροι')}${chip('human','Σε managers')}<button class="sch ${f.av==='short'?'on':''}" data-act="sav" data-id="short">${ico('star')} Στόχοι μου</button></div>
    <div class="ssel"><label>Διαθεσιμότητα${sel('sav',availability,f.av)}</label><label>Ταξινόμηση${sel('ssort',[['ovr','OVR ↓'],['pdesc','Αξία ↓'],['pasc','Αξία ↑'],['value','Αξία για τα λεφτά'],['name','Όνομα']],f.sort)}</label><label>Θέση${sel('spos',[['','Όλες οι θέσεις'],...POSL.map(x=>[x,x])],f.pos)}</label></div></section>
   ${rows.length?`<p class="small muted scout-result-count" role="status">${rows.length.toLocaleString('el-GR')} ${rows.length===1?'παίκτης':'παίκτες'}${rows.length>shown.length?` · ${offset+1}–${offset+shown.length}`:''}</p>`:''}
   ${top}
   <div class="slist">${shown.length?shown.filter(p=>!tt||p.id!==tt.id).map(scoutRow).join(''):emptyScout}</div>
   ${pager(rows.length,offset,30,'spage')}</details>
   ${scoutReqHTML()}
   <div class="transfer-links"><button class="lnk" data-act="help" data-id="offers">Βοήθεια για προτάσεις</button><a href="#market">Κατάλογος παικτών ›</a></div></div>`}

/* ---- Scouting: ανακαλύψεις (efel-prod85, prod187, prod188) ---- */
const SCOUT_ST={pending:['Σε αναμονή','#ff9a1f'],approved:['Εγκρίθηκε','#2fd05a'],rejected:['Απορρίφθηκε','#e5484d'],withdrawn:['Αποσύρθηκε','#8a96a8']};
/* efel-prod187 (Billy 7/12): η έγκριση φέρνει τον παίκτη στον σύλλογο (βάση: 46_academy.sql)· prod188: ονομάζεται «Ανακάλυψη», παίκτης από το εξωτερικό */
const academyCost=price=>Math.round(price*cfg().academyPct/100);
const academyTag=p=>p.disc?` <span class="discovery-badge" title="Παίκτης από το εξωτερικό που ανακάλυψε η ${esc(tname(p.disc))}">Ανακάλυψη · ${esc(tname(p.disc))}</span>`:'';
const academyUsed=id=>(S.scoutReq||[]).filter(r=>String(r.club_id)===String(id)&&r.status==='approved'&&(r.season_no??cfg().seasonNo)===cfg().seasonNo).length;
function academyRules(){const c=cfg();return `<li>Ανακαλύψεις στέλνεις <b>όλη τη σεζόν</b>. Αν εγκριθεί με κλειστή μεταγραφική, ο παίκτης μπαίνει στο ρόστερ αλλά <b>παίζει όταν ανοίξει η μεταγραφική</b>: τότε τον ενεργοποιείς.</li><li>Βρίσκεις ελεύθερη κάρτα <b>κάτω από ${c.minOvr||70} OVR</b> (δεν φαίνονται στην Αγορά) και στέλνεις <b>screenshot από το παιχνίδι</b> (Μεταγραφές), όπου να φαίνονται τιμή και rating. Το link του pesdb είναι προαιρετικό: βοηθά να βρεθεί πιο γρήγορα η κάρτα, αλλά δεν αρκεί μόνο του, γιατί το pesdb έχει και κάρτες που δεν υπάρχουν στο παιχνίδι.</li><li>${c.scoutAutoHours>0?`Αν η κάρτα περνά τους ελέγχους, το αίτημα <b>εγκρίνεται μόνο του σε ${c.scoutAutoHours} ώρες</b> (ή νωρίτερα από τη διοργάνωση) και`:'Αν την εγκρίνει η διοργάνωση,'} ο παίκτης <b>μπαίνει κατευθείαν στο ρόστερ σου</b> ως ανακάλυψη (παίκτης από το εξωτερικό), όποτε κι αν είναι, χωρίς διεκδίκηση από άλλους. Στην κάρτα του φαίνεται το σήμα «Ανακάλυψη».</li><li>Πληρώνεις το <b>${c.academyPct}% της αξίας του</b>, τη στιγμή της έγκρισης.</li><li>Έως <b>${c.academyMax} ανακαλύψεις</b> ανά σύλλογο κάθε σεζόν. Ισχύουν τα όρια ρόστερ και η ενεργοποίηση κάρτας.</li><li>Αν ο παίκτης παίζει βασικός, στην επόμενη μεταγραφική μπορεί να έρθει πρόταση για αυτόν από άλλο σύλλογο, όπως για κάθε παίκτη.</li>`}
/* ίδιος κανόνας με την efel_scout_link_player της βάσης */
const scoutLinkId=l=>(String(l||'').match(/^https:\/\/(?:www\.)?pesdb\.net\/efootball\/players\/[^/?#]*?-?(\d{1,15})(?:[/?#].*)?$/)||String(l||'').match(/^https:\/\/(?:www\.)?pesdb\.net\/efootball\/?\?(?:.*&)?id=(\d{1,15})(?:&.*)?$/)||[])[1]||'';
function academyPreview(id){if(!/^\d+$/.test(id||''))return '';const p=(S.cat||[]).find(x=>x.id==='s'+id);
  if(!p)return '<span class="muted">Δεν βρέθηκε κάρτα με αυτό το ID στον κατάλογο.</span>';
  const price=S.prices?.[p.id]??p.price;return `<b>${esc(p.name)}</b> · ${esc(p.pos)} · ${p.ovr} OVR · αξία ${exactMoney(price)} · ως ανακάλυψη <b>${exactMoney(academyCost(price))}</b>`}
function scoutReqHTML(){const mt=myTeam();if(!mt)return '';const all=(S.scoutReq||[]).filter(r=>String(r.club_id)===String(mt.id)),mine=all.slice(0,10),open=all.filter(r=>r.status==='pending').length,c={...cfg(),academyMax:cfg().academyMax+giftScoutBonus()},min=c.minOvr||70,used=academyUsed(mt.id),left=c.academyMax-used-open;
  const st=r=>{const [l]=SCOUT_ST[r.status]||[r.status];return `<span class="discovery-status is-${esc(r.status)}">${l}</span>`};
  const help=helpBubble('Ανακαλύψεις',`<ul>${academyRules()}</ul>`,null,true);
  return `<details class="scout-drawer discovery-drawer" ${S.discOpen?'open':''}><summary>Ανακαλύψεις<span class="market-filter-summary"><span>κάτω από ${min} OVR</span><span>${used}/${c.academyMax} τη σεζόν${giftScoutBonus()?' 🎁':''}</span>${open?`<span>${open} σε αναμονή</span>`:''}</span></summary>
  <div class="discovery-panel"><div class="context-heading"><h3>Πρότεινε παίκτη</h3>${help}</div>
  <p class="small muted" style="margin:0">Στείλε screenshot της κάρτας από τις Μεταγραφές του παιχνιδιού, με τιμή και rating. Με την έγκριση ο παίκτης μπαίνει στο ρόστερ σου και χρεώνεσαι το ${c.academyPct}% της αξίας του.</p>
  ${left>0&&open<3?`<div class="fgrid discovery-form"><label>Screenshot από το παιχνίδι (υποχρεωτικό)<input id="scFile" type="file" accept="image/png,image/jpeg,image/webp" required></label>
  <label>Link pesdb.net (προαιρετικά)<input id="scLink" type="url" inputmode="url" placeholder="https://…" maxlength="500"></label>
  <label class="discovery-note">Σημείωση (προαιρετικά)<input id="scNote" maxlength="300" placeholder="Όνομα, θέση, έκδοση κάρτας"></label></div>
  <p class="small" id="scPrev" aria-live="polite" style="margin:0"></p>
  <div class="row discovery-actions"><button data-act="scoutSend">Αποστολή αιτήματος</button></div>`:left>0?'<p class="small muted">Έχεις 3 ανοιχτά αιτήματα. Περίμενε απάντηση ή απόσυρε ένα.</p>':`<p class="small muted">Έφτασες το όριο των ${c.academyMax} ανακαλύψεων για τη σεζόν${open?' (μετράνε και τα αιτήματα σε αναμονή)':''}.</p>`}
  ${mine.length?`<div class="context-heading"><h3>Τα αιτήματά σου</h3></div><div class="discovery-list">${mine.map(r=>`<div class="discovery-item">${st(r)}<span class="discovery-what">${r.player_id?`<button class="lnk" data-act="pinfo" data-id="s${r.player_id}">${esc(pl('s'+r.player_id).name)}</button>${r.cost!=null?` <small>${exactMoney(r.cost)}</small>`:''}`:esc(r.note||r.link||'Screenshot')}${r.decision_note?`<small>${esc(r.decision_note)}</small>`:''}${r.status==='pending'&&r.auto_note&&!r.hold?`<small>${esc(r.auto_note)}</small>`:''}</span><span class="small muted">${ago(Date.parse(r.created_at))}</span>${r.status==='pending'?`<button class="ghost" data-act="scoutWithdraw" data-id="${r.id}">Απόσυρση</button>`:''}</div>`).join('')}</div>`:''}
  </div></details>`}
/* efel-prod260 (Billy 9/12): αυτόματη έγκριση ανακαλύψεων. Αίτημα που περνά τους ελέγχους εγκρίνεται μόνο του μετά από config.scout_auto_hours ώρες,
   εκτός αν η διοργάνωση το απορρίψει ή το κρατήσει. Αν κάτι το εμποδίζει (π.χ. ελεύθερα χρήματα), το auto_note λέει τι, και ξαναδοκιμάζεται. */
function adminHealthHTML(){return `<section class="card"><h2>Έλεγχος υγείας</h2><p class="small muted">Τρέχει μόνος του κάθε πρωί και σου στέλνει ειδοποίηση μόνο αν βρει κάτι: κολλημένο γύρο, ενέργειες που απέτυχαν, ενδεκάδες με κενά, αιτήματα που περιμένουν.</p><div class="row"><button class="ghost" data-act="health">Έλεγχος τώρα</button></div><div id="healthOut" class="small" aria-live="polite" style="margin-top:8px"></div></section>`}
A.health=async function(){const o=$('#healthOut');try{const a=await rpc('efel_admin_health')||[];if(o)o.innerHTML=a.length?`<ul>${a.map(x=>`<li>${esc(x.t)}</li>`).join('')}</ul>`:'<p>Όλα καλά: δεν βρέθηκε τίποτα.</p>'}catch(e){toast(e?.message||'Ο έλεγχος δεν έτρεξε.')}};
function scoutAutoLine(r){const h=cfg().scoutAutoHours;if(!(h>0))return '';
  const t=r.hold?'Το κρατάς εσύ: δεν εγκρίνεται αυτόματα.':r.auto_note?`Δεν εγκρίθηκε αυτόματα: ${esc(r.auto_note)}`:r.player_id?`Εγκρίνεται αυτόματα ${esc(fmtDT(new Date(Date.parse(r.created_at)+h*36e5).toISOString()))}, αν δεν το απορρίψεις.`:'Δεν αναγνωρίστηκε κάρτα από το link: περιμένει εσένα.';
  return `<p class="small muted" style="margin:0 0 6px">${t}</p>`}
A.scoutHold=async function(id){const r=(S.scoutReq||[]).find(x=>String(x.id)===String(id));if(!r)return;await w(()=>rpc('efel_admin_scout_hold',{p_id:+id,p_on:!r.hold}),r.hold?'Το αίτημα συνεχίζει αυτόματα':'Το αίτημα μένει σε αναμονή')};
function adminScoutHTML(){const pend=(S.scoutReq||[]).filter(r=>r.status==='pending'),c=cfg();
  return `<section class="card"><h2>Scouting · αιτήματα ανακάλυψης (${pend.length})</h2>${pend.length?pend.map(r=>{const pid=String(r.player_id||scoutLinkId(r.link)||'');return `<div style="border-top:1px solid var(--line);padding:10px 0">
   <p class="small" style="margin:0 0 6px"><b>${esc(tname(String(r.club_id)))}</b> · ${academyUsed(r.club_id)}/${c.academyMax} τη σεζόν · ${esc(fmtDT(r.created_at))}${r.note?` · ${esc(r.note)}`:''}</p>
   <p class="small" style="margin:0 0 6px;overflow-wrap:anywhere">${r.link&&/^https:\/\//.test(r.link)?`<a href="${esc(r.link)}" target="_blank" rel="noopener noreferrer">${esc(r.link)}</a>`:''}${r.proof_url&&/^https:\/\//.test(r.proof_url)?` <a href="${esc(r.proof_url)}" target="_blank" rel="noopener noreferrer">Screenshot</a>`:''}</p>
   <p class="small" id="scAdm_${r.id}" aria-live="polite" style="margin:0 0 6px">${academyPreview(pid)}</p>
   ${scoutAutoLine(r)}
   <div class="row" style="gap:6px;flex-wrap:wrap"><input id="scPid_${r.id}" data-scpid="${r.id}" inputmode="numeric" value="${esc(pid)}" placeholder="ID κάρτας στον κατάλογο" aria-label="ID κάρτας" style="max-width:190px"><input id="scDn_${r.id}" placeholder="Σημείωση προς τον manager" maxlength="300" style="flex:1;min-width:160px">
   <button data-act="scoutApprove" data-id="${r.id}">Έγκριση</button><button class="warn" data-act="scoutReject" data-id="${r.id}">Απόρριψη</button>${c.scoutAutoHours>0?`<button class="ghost" data-act="scoutHold" data-id="${r.id}">${r.hold?'Συνέχισε αυτόματα':'Κράτα το'}</button>`:''}</div></div>`}).join(''):'<p class="small muted">Κανένα αίτημα σε αναμονή.</p>'}
   <p class="small muted">Με την έγκριση ο παίκτης μπαίνει αμέσως στον σύλλογο και χρεώνεται το ${c.academyPct}% της αξίας του. Αν η αξία δεν είναι σωστή, διόρθωσέ την πριν εγκρίνεις.${c.scoutAutoHours>0?` Όσα αιτήματα περνούν τους ελέγχους εγκρίνονται μόνα τους μετά από ${c.scoutAutoHours} ώρες· με το «Κράτα το» ένα αίτημα περιμένει εσένα.`:''}</p></section>`}
document.addEventListener('input',e=>{const t=e.target;if(t?.id==='scLink'){const o=$('#scPrev');if(o)o.innerHTML=academyPreview(scoutLinkId(t.value.trim()))}
  else if(t?.dataset?.scpid){const o=$('#scAdm_'+t.dataset.scpid);if(o)o.innerHTML=academyPreview(t.value.trim().replace(/^s/i,''))}});

/* ---- Η ομάδα μου ---- */
function squadPitch(mt){if(!S.lu||S.lu.t!==mt.id){S.lu={...getLU(mt),t:mt.id,dirty:0};S.sel=null}
  const L=S.lu,sel=S.sel;return `<div class="pitch big club4">${FORM[L.f].map(([pos0,x,y],i)=>{const pos=slotPos(L,i);const id=L.xi[i],p=id?pl(id):null,bad=p&&grp(p.pos)!==grp(pos);
    return `<button class="slot ${p?'':'e'} ${bad?'bad':''} ${sel&&sel.k==='x'&&sel.i===i?'sel':''}" style="left:${x}%;top:${y}%" data-act="slot" data-id="${i}" ${p?`data-drag-pid="${esc(p.id)}" data-drag-name="${esc(p.name)}"`:''} aria-label="${pos}">${p?faceImg(p,52)+`<em>${p.efhubBase??p.ovr}</em>`:'<b>+</b>'}<span>${p?esc(p.name.split(' ').slice(-1)[0]):'Κενό'}</span><i>${pos}${p&&p.pos!==pos?' · '+esc(p.pos):''}</i></button>`}).join('')}</div>`}
function squadBench(mt){const L=S.lu,sel=S.sel,inXI=new Set(L.xi.filter(Boolean));
  const bench=(mt.roster||[]).map(r=>pl(r.pid)).filter(p=>!inXI.has(p.id)).sort((a,b)=>['GK','DEF','MID','FWD'].indexOf(grp(a.pos))-['GK','DEF','MID','FWD'].indexOf(grp(b.pos))||b.ovr-a.ovr);
  return `<div class="row" style="margin-bottom:10px"><label class="small">Σχηματισμός <select id="fsel" aria-label="Σχηματισμός">${Object.keys(FORM).map(f=>`<option ${f===L.f?'selected':''}>${f}</option>`).join('')}</select></label><button class="ghost" data-act="autoLU">Αυτόματη</button><button data-act="saveLU" ${L.dirty?'':'disabled'}>Αποθήκευση</button><span class="small muted">Μ.Ο. OVR ${xiAvg({...mt,lineup:{f:L.f,xi:L.xi}})}</span></div>
   ${L.dirty?'<p class="note small">Έχεις αλλαγές που δεν αποθηκεύτηκαν.</p>':''}
   <p class="small muted">Πάτα έναν παίκτη στο γήπεδο και μετά έναν άλλο για να αλλάξουν θέση, ή πάτα θέση και μετά αναπληρωματικό. Κόκκινο περίγραμμα σημαίνει παίκτη εκτός θέσης.</p>
   <div class="small muted" style="margin:10px 0 6px">Αναπληρωματικοί και ρεζέρβες · ${bench.length}</div>
   ${bench.length?`<div class="bn">${bench.map(p=>`<div class="row" style="gap:6px;flex-wrap:nowrap"><button class="${sel&&sel.k==='b'&&sel.pid===p.id?'sel':''}" style="flex:1" data-act="bench" data-id="${p.id}">${faceImg(p,30)}<span class="pos ${grp(p.pos)}">${esc(p.pos)}</span>${esc(p.name)}<span class="num">${p.efhubBase??p.ovr}</span>${actChip((mt.roster||[]).find(r=>r.pid===p.id))}</button><button class="ghost" style="min-height:42px;padding:0 10px" data-act="pinfo" data-id="${p.id}">Κάρτα</button></div>`).join('')}</div>`:'<p class="muted">Όλοι οι παίκτες σου είναι στην ενδεκάδα.</p>'}`}
function clubInfo(mt){const ros=mt.roster||[],S2=seasonStats(mt.id),val=ros.reduce((a,r)=>a+pl(r.pid).price,0);
  return `<div class="clubhead" style="--tc:${esc(mt.color||'#456')}"><div class="ch-crest">${crest(mt,92)}</div><div class="ch-t"><div class="of-k">${esc(leagueName(mt.league_id))}</div><h1>${esc(mt.name)}</h1><div class="small">${mgrLine(mt.manager)}</div><div class="small" style="margin-top:6px">${S2.pos}η θέση · ${S2.s.pts||0} β. σε ${S2.played}/${S2.total} αγώνες</div></div>
    <div class="ch-k"><div><b>${ros.length}/${MAXR}</b><span>ρόστερ</span></div><div><b>${xiAvg(mt)||'—'}</b><span>ΜΟ ενδεκάδας</span></div><div><b>${euroLabel(mt.budget)}</b><span>budget</span></div><div><b>${euroLabel(val)}</b><span>αξία EFEL</span></div></div></div>
   <div class="kv" style="margin-top:10px"><div>Αξία ρόστερ στην EFEL<b>${exactMoney(val)}</b></div><div>Χρώμα συλλόγου<b><span style="display:inline-block;width:18px;height:18px;border-radius:4px;vertical-align:middle;background:${esc(mt.color||'#456')}"></span> ${esc(mt.color||'')}</b></div><div>Συντομογραφία<b>${esc(mt.abbr||'')}</b></div></div>`}

Object.assign(A,{
  goal(){const mt=myTeam();if(!mt)return;const S2=seasonStats(mt.id),B=boardTarget(mt.id),W=nextWindow(),ok=S2.pos&&S2.pos<=B.tgt;
    openM(`<div class="box"><div class="bh">Στόχος διοίκησης</div><div class="big" style="font-size:26px">${B.label}</div>${bar(Math.max(0,B.n-(S2.pos||B.n)+1),B.n-B.tgt+1,ok?'ok':'warn')}
     <p>${ok?'Είσαι εντός στόχου ✓':`Τώρα ${S2.pos}η · χρειάζεσαι ${S2.pos-B.tgt} θέσεις ακόμα`}</p><p class="small muted">Ο στόχος βγαίνει από τη δύναμη του ρόστερ σου (μέσος όρος των 11 καλύτερων): είναι το ${B.r}ο πιο δυνατό από ${B.n} στη λίγκα.</p>${cfg().boardBonus?`<p><b>Πριμ στόχου:</b> αν τερματίσεις ${B.tgt===1?'1η':'στην '+B.tgt+'η θέση ή καλύτερα'}, παίρνεις ${exactMoney(cfg().boardBonus)} στο τέλος της σεζόν, μαζί με το έπαθλο της θέσης.</p>`:''}
     <div class="kv"><div>Πρόοδος σεζόν<b>${S2.played}/${S2.total} αγώνες</b></div><div>Μεταγραφική<b>${W.open?'Ανοιχτή':'Κλειστή'}</b><small class="muted">${W.txt}</small></div></div></div>`)},
  todos(){const mt=myTeam();if(mt)openM(officeHTML(mt))},
  /* prod111: ειδοποιήσεις σε δύο καρτέλες — «Ομάδα & διοίκηση» και «Από managers» (φιλικά, μεταγραφές, αγώνες/ώρες, μηνύματα) */
  bell(tab){const mt=myTeam(),id=mt?.id,all=S.notes||[];
    const isMgr=n=>NOTE_MGR.has(n.kind),todoMgr=x=>/goOffer|gomd/.test(String(x.a));
    const TD=mt?myTodoItems(mt):[],T={team:TD.filter(x=>!todoMgr(x)),mgr:TD.filter(todoMgr)},G={team:all.filter(n=>!isMgr(n)),mgr:all.filter(isMgr)};
    const cnt=k=>T[k].length+G[k].filter(n=>!n.read_at).length;
    tab=tab==='mgr'||tab==='team'?tab:(!cnt('team')&&cnt('mgr')?'mgr':'team');S.bellTab=tab;
    const L=T[tab],list=G[tab],N=mt&&tab==='team'?S.news.filter(n=>[n.tid,n.from,n.to,n.home,n.away].includes(id)).slice(0,6):[];
    const tb=(k,l)=>`<button type="button" role="tab" aria-selected="${tab===k}" class="${tab===k?'on':''}" data-act="bell" data-id="${k}">${l}${cnt(k)?` <em class="hub-badge">${cnt(k)}</em>`:''}</button>`;
    openM(`<div class="box notification-detail"><div class="bh">Ειδοποιήσεις<small>${bellSum(TD.length,all.filter(n=>!n.read_at).length)}</small></div>
     <div class="seg notes-tabs" role="tablist">${tb('team','Ομάδα & διοίκηση')}${tb('mgr','Από managers')}</div>
     ${L.length?`<div class="small muted bl-h">Εκκρεμότητες</div><div class="bl">${L.map(x=>goTo(x.a,`${ico('clip')}<span class="ns-t"><b>${x.t}</b><small>${x.s}</small></span>${ico('chev','chv')}`,'ns-row')).join('')}</div>`:''}
     ${list.length?`<div class="small muted bl-h">Ειδοποιήσεις</div><div class="bl notes">${list.slice(0,15).map(n=>goTo('#n:'+n.id,`${ico('bell')}<span class="ns-t"><b>${esc(n.title)}</b><small>${esc(n.body||'')} · ${ago(Date.parse(n.created_at))}</small></span>${ico('chev','chv')}`,'ns-row'+(n.read_at?'':' unread'))).join('')}</div>`:''}
     ${!L.length&&!list.length?`<p class="small muted">${tab==='mgr'?'Τίποτα από άλλους managers: προσκλήσεις φιλικών, προτάσεις μεταγραφών, ώρες και σκορ αγώνων και μηνύματα έρχονται εδώ.':'Τίποτα για την ομάδα αυτή τη στιγμή.'}</p>`:''}
     ${N.length?`<div class="small muted" style="margin:12px 0 4px">Τελευταία για τον σύλλογό σου</div><ul class="feed">${N.map(n=>{const x=newsLine(n);return `<li${storyAble(n)?` data-act="story" data-id="${S.news.indexOf(n)}" role="button" tabindex="0" style="cursor:pointer"`:''}><time>${ago(n.ts)}</time><div>${x.tag} <b>${x.h}</b></div></li>`}).join('')}</ul>`:''}
     <div class="pushbox"><div class="small muted" style="margin:12px 0 4px">Στο κινητό, και με κλειστή εφαρμογή</div><div id="pushbox" class="small">…</div></div></div>`);
    pushBox();const ids=list.filter(n=>!n.read_at).map(n=>n.id);if(ids.length)Promise.all(ids.map(i=>rpc('efel_notifications_read',{p_id:i}))).then(()=>{const t=new Date().toISOString();S.notes=S.notes.map(n=>!n.read_at&&ids.includes(n.id)?{...n,read_at:t}:n);updateBell()}).catch(()=>{})},
  async pushOn(){try{if(!pushOK())return pushBox();const perm=await Notification.requestPermission();if(perm!=='granted'){pushBox();return toast('Δεν δόθηκε άδεια για ειδοποιήσεις')}
    const key=await rpc('efel_vapid_public');if(!key)return toast('Οι ειδοποιήσεις δεν έχουν ρυθμιστεί ακόμα στον server');
    const r=await navigator.serviceWorker.ready;let sub=await r.pushManager.getSubscription();if(!sub)sub=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(key)});
    const j=sub.toJSON();await rpc('efel_push_subscribe',{p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth,p_ua:navigator.userAgent.slice(0,200)});toast('Οι ειδοποιήσεις ενεργοποιήθηκαν');pushBox()}
    catch(e){toast(e?.message||'Δεν ενεργοποιήθηκαν');pushBox()}},
  async pushOff(){try{const sub=await pushSub();if(sub){await rpc('efel_push_unsubscribe',{p_endpoint:sub.endpoint}).catch(()=>{});await sub.unsubscribe()}toast('Οι ειδοποιήσεις απενεργοποιήθηκαν σε αυτή τη συσκευή')}catch(e){toast(e?.message||'Σφάλμα')}pushBox()},
  gpinfo(){A.clubGo('finance')},
  week(){const mt=myTeam();if(mt)openM(weekly(mt))},
  clubGo(k){closeM();S.clubTab=k;if(location.hash!=='#club')goHash('#club');else render(true);setTimeout(()=>$('.seg.club')?.scrollIntoView({behavior:'smooth',block:'start'}),60)},
  ncar(i,el){const c=$('#ncar');if(c)c.scrollTo({left:c.clientWidth*(+i),behavior:'smooth'})},
  offerM(pid){S.offerFor=pid;openM(`<div class="box"><div class="bh">Νέα πρόταση</div>${pcardHTML(pid)}${offerBox()}</div>`)},
  gomkt(pid){S.mf.q=pl(pid).name;S.mf.av='free';goHash('#market')},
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

/* ================= v5 (26/11 απόγευμα): ενεργοποίηση, γηπεδάκι PES 6, ρόστερ 25+5, κάρτα, νέα με φωτογραφίες, budget, φιλικά, ενστάσεις ================= */
let SQT=25;
const ZC={GK:'#f2cf1d',DEF:'#2266e0',MID:'#1ea944',FWD:'#e2262f'};
const CONDA={active:['→','#2fd05a','Ενεργός'],pending:['↘','#ff9a1f','Περιμένει ενεργοποίηση'],unable:['↓','#a45cff','Δεν παίζει · κάρτα μη διαθέσιμη'],locked:['↓','#a45cff','Κλειδωμένος'],waiting:['↓','#7a4fd0','Ανακάλυψη · παίζει όταν ανοίξει η μεταγραφική']};
function condArrow(r){const c=CONDA[r?.activation||'active']||CONDA.active;return `<i class="cond" style="--cc:${c[1]}" title="${c[2]}">${c[0]}</i>`}
const MOVE={LB:[0,-9],RB:[0,-9],LMF:[0,-7],RMF:[0,-7],LWF:[5,-6],RWF:[-5,-6],CF:[0,-5],SS:[0,-6],AMF:[0,-6],CMF:[0,-5]};
function pitchStyle(){return LS.get('pitch_'+S.me,'pes')}
function rosterRow(mt,pid){return (mt?.roster||[]).find(r=>r.pid===pid)}
/* γηπεδάκι όπως στο PES 6: πράσινο με λωρίδες, βούλες ανά ζώνη, βελάκια κίνησης, όνομα και βελάκι κατάστασης */
function pesPitch(mt,edit){const L=edit?S.lu:getLU(mt),sel=S.sel;
  const lines=`<svg class="pes-lines" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true"><rect x="3" y="3" width="94" height="134"/><line x1="3" y1="70" x2="97" y2="70"/><circle cx="50" cy="70" r="11"/><circle cx="50" cy="70" r=".9" class="f"/><rect x="24" y="3" width="52" height="21"/><rect x="38" y="3" width="24" height="8"/><rect x="24" y="116" width="52" height="21"/><rect x="38" y="129" width="24" height="8"/><path d="M41 24a11 9 0 0 0 18 0M41 116a11 9 0 0 1 18 0"/></svg>`;
  const arrows=`<svg class="pes-arrows" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><marker id="pah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill="#fff4b0"/></marker></defs>${FORM[L.f].map(([pos0,x,y],i)=>{const pos=slotPos(L,i);const mv=MOVE[pos];if(!mv||!L.xi[i])return '';return `<line x1="${x}" y1="${y-5}" x2="${x+mv[0]}" y2="${y-5+mv[1]}" marker-end="url(#pah)"/>`}).join('')}</svg>`;
  const dots=FORM[L.f].map(([pos0,x,y],i)=>{const pos=slotPos(L,i);const id=L.xi[i],p=id?pl(id):null,z=grp(pos),bad=p&&grp(p.pos)!==z,r=p?rosterRow(mt,id):null;
    const inner=`<span class="pd" style="--zc:${ZC[z]}">${esc(pos)}</span><span class="pn">${p?`<b>${i+1}</b>${esc(p.name.split(' ').slice(-1)[0])}${condArrow(r)}`:'Κενή θέση'}</span>${p?`<span class="po">${p.efhubBase??p.ovr}</span>`:''}`;
    const st=`left:${x}%;top:${y}%`;
    return edit?`<button class="pdot ${p?'':'e'} ${bad?'bad':''} ${sel&&sel.k==='x'&&sel.i===i?'sel':''}" style="${st}" data-act="slot" data-id="${i}" ${p?`data-drag-pid="${esc(p.id)}" data-drag-name="${esc(p.name)}"`:''} aria-label="${pos}${p?': '+esc(p.name):''}">${inner}</button>`
      :p?`<button class="pdot" style="${st}" data-act="pinfo" data-id="${esc(p.id)}" aria-label="${pos}: ${esc(p.name)}">${inner}</button>`:`<a class="pdot e" style="${st}" href="#club">${inner}</a>`}).join('');
  return `<div class="pes"><div class="pes-field">${lines}${arrows}${dots}</div></div>`}
function pesLegend(){return `<div class="pes-leg"><span><i style="background:${ZC.GK}"></i>GK</span><span><i style="background:${ZC.DEF}"></i>Άμυνα</span><span><i style="background:${ZC.MID}"></i>Μέση</span><span><i style="background:${ZC.FWD}"></i>Επίθεση</span><span>${condArrow({activation:'active'})} ενεργός</span><span>${condArrow({activation:'pending'})} αναμονή</span></div>`}
function pitchToggle(){const s=pitchStyle();return `<span class="ptog" role="group" aria-label="Εμφάνιση γηπέδου"><button class="${s==='pes'?'on':''}" data-act="pstyle" data-id="pes">PES</button><button class="${s==='faces'?'on':''}" data-act="pstyle" data-id="faces">Πρόσωπα</button></span>`}
xiCard=function(mt){return `<section class="pnl xic"><div class="ph">${ico('shirt','gold')}<b>Ενδεκάδα</b><a class="fmt" href="#club">${esc(getLU(mt).f)}</a></div><div class="xiw">${pitchStyle()==='pes'?pesPitch(mt,false):lineup(mt)}${pitchToggle()}</div></section>`};
const squadPitch0=squadPitch;
squadPitch=function(mt){const html=squadPitch0(mt);if(!S.lu.bench)S.lu.bench=benchInit(mt);return pitchStyle()==='pes'?`${pesPitch(mt,true)}${pesLegend()}`:html};
let squadSaveTimer;
const squadSnapshot=L=>JSON.stringify([L.f,L.xi,L.bench||[],cleanPos(L.f,L.pos)]);
function scheduleSquadSave(){const L=S.lu;if(!L||!L.dirty||L.saving)return;const snapshot=squadSnapshot(L);if(L.failedSnapshot===snapshot)return;
  clearTimeout(squadSaveTimer);squadSaveTimer=setTimeout(()=>saveSquad(L),900)}
async function saveSquad(L){if(!L||!L.dirty||L.saving||S.lu!==L)return;clearTimeout(squadSaveTimer);const snapshot=squadSnapshot(L),[f,xi,bench,pos]=JSON.parse(snapshot);
  L.saving=true;L.saveError='';if(S.lu===L)render(true);
  try{await rpc('efel_save_squad',{p_f:f,p_xi:xi.map(npid),p_bench:bench.map(npid),p_pos:pos});const team=S.all.find(t=>t.id===L.t);if(team)team.lineup={...team.lineup,f,xi,bench,pos};L.failedSnapshot='';if(squadSnapshot(L)===snapshot)L.dirty=0;}
  catch(e){L.failedSnapshot=snapshot;L.saveError=e?.message||'Δοκίμασε ξανά.';}
  finally{L.saving=false;if(S.lu===L){render(true);if(L.dirty&&squadSnapshot(L)!==L.failedSnapshot)scheduleSquadSave();}if(!L.dirty)loadAll()}}
addEventListener('beforeunload',e=>{if(S.lu&&(S.lu.dirty||S.lu.saving)){e.preventDefault();e.returnValue=''}});
let squadDrag=null,squadSuppressClick=false;
document.addEventListener('click',e=>{if(squadSuppressClick){e.preventDefault();e.stopImmediatePropagation()}},true);
function squadDragTarget(x,y){return document.elementFromPoint(x,y)?.closest('[data-act="slot"],[data-act="bench"]')||null}
function clearSquadDrag(){const d=squadDrag;squadDrag=null;if(!d)return;d.source?.classList.remove('squad-drag-source');d.target?.classList.remove('squad-drop-target');d.ghost?.remove();if(d.scrollFrame)cancelAnimationFrame(d.scrollFrame)}
function paintSquadDrag(d){if(!d.ghost)return;d.ghost.style.transform=d.touch?`translate3d(${d.cx-30}px,${d.cy-64}px,0)`:`translate3d(${d.cx+12}px,${d.cy+12}px,0)`;const target=squadDragTarget(d.cx,d.cy);if(target!==d.target){d.target?.classList.remove('squad-drop-target');d.target=target;d.target?.classList.add('squad-drop-target')}}
function scrollSquadDrag(){const d=squadDrag;if(!d||!d.moved)return;const edge=70,overPitch=d.touch&&(document.elementFromPoint(d.cx,d.cy)?.closest('.pitchwrap')||Math.hypot(d.cx-d.x,d.cy-d.y)<24),dy=d.cy<edge&&!overPitch?-12:d.cy>innerHeight-edge&&!(d.touch&&Math.hypot(d.cx-d.x,d.cy-d.y)<24)?12:0;if(dy){window.scrollBy(0,dy);paintSquadDrag(d)}d.scrollFrame=requestAnimationFrame(scrollSquadDrag)}
document.addEventListener('dragstart',e=>{if(e.target.closest('[data-drag-pid]'))e.preventDefault()});
document.addEventListener('pointerdown',e=>{const h=e.target.closest('[data-drag-pid]');if(!h||e.button!==0||e.pointerType==='touch')return;clearSquadDrag();const row=h.closest('.sqr');squadDrag={id:e.pointerId,pid:h.dataset.dragPid,x:e.clientX,y:e.clientY,cx:e.clientX,cy:e.clientY,moved:false,source:row||h,name:h.dataset.dragName||row?.querySelector('.sqm')?.textContent||'Παίκτης'}});
document.addEventListener('pointermove',e=>{const d=squadDrag;if(!d||e.pointerId!==d.id)return;d.cx=e.clientX;d.cy=e.clientY;if(!d.moved&&Math.hypot(d.cx-d.x,d.cy-d.y)>8){d.moved=true;document.documentElement.setPointerCapture(e.pointerId);d.source?.classList.add('squad-drag-source');d.ghost=document.createElement('div');d.ghost.className='squad-drag-ghost';d.ghost.textContent=d.name;document.body.appendChild(d.ghost);d.scrollFrame=requestAnimationFrame(scrollSquadDrag)}if(d.moved){e.preventDefault();paintSquadDrag(d)}});
document.addEventListener('pointerup',e=>{const d=squadDrag;if(!d||e.pointerId!==d.id)return;const target=d.moved?squadDragTarget(e.clientX,e.clientY):null,pid=d.pid;if(d.moved){squadSuppressClick=true;setTimeout(()=>{squadSuppressClick=false},0)}clearSquadDrag();if(!target)return;e.preventDefault();const act=target.dataset.act,id=target.dataset.id;S.sel=null;squadDropTouch(pid,act,id)});/* prod118: το σύρσιμο με ποντίκι κάνει την ίδια αλλαγή με την αφή (μετά το prod104 το απλό πάτημα ανοίγει κάρτα) */
document.addEventListener('pointercancel',()=>{if(squadDrag?.touch)return;clearSquadDrag()});
// efel-prod91 · σύρσιμο με αφή: κράτα πατημένο ~0,35 δλ (χωρίς να κινηθείς) και σύρε από/προς λίστα και γήπεδο.
// Κανονικό σύρσιμο του δαχτύλου κάνει scroll, απλό πάτημα κάνει επιλογή όπως στο prod90.
let squadTouch=null;
function squadTouchSrc(t){return t.closest?.('.club4 [data-drag-pid], .club4 .sqr .sqb[data-act="bench"]')||null}
function squadDropTouch(pid,act,id){const L=S.lu;if(!L||!id)return;S.sel=null;
  if(act==='slot')return A.slot2(+id,pid);if(id===pid)return render(true);
  const a=L.xi.indexOf(pid),b=L.xi.indexOf(id);
  if(a>=0)return A.slot2(a,id);if(b>=0)return A.slot2(b,pid);
  S.sel={k:'b',pid};return A.benchBase(id)}
function squadTouchEnd(e,drop){const t=squadTouch;squadTouch=null;if(!t)return;clearTimeout(t.timer);
  if(!t.on)return;const d=squadDrag;const target=drop&&d?squadDragTarget(d.cx,d.cy):null;
  squadSuppressClick=true;setTimeout(()=>{squadSuppressClick=false},350);clearSquadDrag();document.documentElement.classList.remove('squad-touch-drag');
  if(e.cancelable)e.preventDefault();if(target)squadDropTouch(t.pid,target.dataset.act,target.dataset.id)}
document.addEventListener('touchstart',e=>{if(e.touches.length!==1){squadTouchEnd(e,false);return}const h=squadTouchSrc(e.target);if(!h||!S.lu)return;
  const p=e.touches[0],pid=h.dataset.dragPid||h.dataset.id,row=h.closest('.sqr');squadTouchBind(e.target);
  squadTouch={x:p.clientX,y:p.clientY,pid,on:false,timer:setTimeout(()=>{const t=squadTouch;if(!t)return;t.on=true;clearSquadDrag();
    squadDrag={id:'touch',pid,x:t.x,y:t.y,cx:t.x,cy:t.y,moved:true,touch:true,source:row||h,name:h.dataset.dragName||row?.querySelector('.sqm')?.textContent||'Παίκτης'};
    const d=squadDrag;d.source.classList.add('squad-drag-source');d.ghost=document.createElement('div');d.ghost.className='squad-drag-ghost';d.ghost.textContent=d.name;document.body.appendChild(d.ghost);
    document.documentElement.classList.add('squad-touch-drag');paintSquadDrag(d);d.scrollFrame=requestAnimationFrame(scrollSquadDrag);try{navigator.vibrate?.(12)}catch{}},350)}},{passive:true});
function squadTouchMove(e){const t=squadTouch;if(!t)return;const p=e.touches[0];
  if(!t.on){if(Math.hypot(p.clientX-t.x,p.clientY-t.y)>8){clearTimeout(t.timer);squadTouch=null}return}
  if(e.cancelable)e.preventDefault();const d=squadDrag;if(!d)return;d.cx=p.clientX;d.cy=p.clientY;paintSquadDrag(d)}
// Οι ακροατές μπαίνουν στο ίδιο το στοιχείο που αγγίχτηκε: αν η σελίδα ξαναζωγραφιστεί (π.χ. αυτόματη αποθήκευση)
// το στοιχείο φεύγει από το DOM και τα touch events δεν φτάνουν πια στο document.
function squadTouchBind(el){const end=e=>{el.removeEventListener('touchmove',squadTouchMove);el.removeEventListener('touchend',end);el.removeEventListener('touchcancel',end);squadTouchEnd(e,e.type==='touchend')};
  el.addEventListener('touchmove',squadTouchMove,{passive:false});el.addEventListener('touchend',end,{passive:false});el.addEventListener('touchcancel',end)}
document.addEventListener('contextmenu',e=>{if(squadTouch||squadTouchSrc(e.target)&&matchMedia('(pointer: coarse)').matches)e.preventDefault()});
/* πάγκος 12 + ρεζέρβες + κενές θέσεις ως τις MAXR */

const slotBase=function(i){return A.slotBase(i)},benchBase=function(pid){return A.benchBase(pid)};
// Ενδεκάδα σε κινητό (efel-prod88): πατάς θέση → λίστα παικτών για αυτή τη θέση· πατάς παίκτη → λίστα θέσεων.
function squadPickerMode(){return matchMedia('(pointer: coarse), (max-width: 760px)').matches}
function squadTargetPid(){return squadPickerMode()&&S.sel&&S.sel.k==='b'&&S.lu?S.sel.pid:null}
function squadTargetHint(){const pid=squadTargetPid();if(!pid)return '';const p=pl(pid),xi=S.lu.xi.indexOf(pid);
  return `<div class="sq-target" role="status"><span>${xi>=0?'Νέα θέση για':'Πού μπαίνει ο'} <b>${esc(p.name)}</b> <small>${esc(p.pos)} · ${p.efhubBase??p.ovr}</small></span><button type="button" class="ghost sm" data-act="sqCancel">Άκυρο</button></div>`}
function squadRole(L,pid){const xi=L.xi.indexOf(pid);if(xi>=0)return {k:'x',lab:slotPos(L,xi)};if((L.bench||[]).includes(pid))return {k:'b',lab:'Αναπλ.'};return {k:'r',lab:'Ρεζέρβα'}}
function squadPickSlot(i){const mt=myTeam(),L=S.lu;if(!mt||!L)return;const pos=slotPos(L,i),cur=L.xi[i]?pl(L.xi[i]):null,z=grp(pos);
  const ros=(mt.roster||[]).map(r=>({p:pl(r.pid),r})).filter(({p})=>p.id!==L.xi[i]);
  const fit=p=>p.pos===pos?0:grp(p.pos)===z?1:2,ordK={b:0,r:1,x:2};
  ros.sort((a,b)=>fit(a.p)-fit(b.p)||ordK[squadRole(L,a.p.id).k]-ordK[squadRole(L,b.p.id).k]||b.p.ovr-a.p.ovr);
  const row=({p,r})=>{const ro=squadRole(L,p.id),f=fit(p);return `<button class="sq-pick ${f===2?'off':''}" data-act="sqPick" data-id="${i}|${esc(p.id)}">${faceImg(p,38)}<span class="sqp">${esc(p.pos)}</span><span class="sq-pick-n"><b>${esc(p.name)}</b><small>${ro.k==='x'?'Βασικός · '+esc(ro.lab):ro.lab}${f===2?' · εκτός θέσης':''}</small></span><span class="sq-pick-o">${p.efhubBase??p.ovr}</span>${actChip(r)}</button>`};
  const best=ros.filter(x=>fit(x.p)<2),rest=ros.filter(x=>fit(x.p)===2);
  openM(`<div class="box squad-picker"><div class="bh">Θέση ${esc(pos)}<small>${cur?'Τώρα: '+esc(cur.name)+' · '+cur.ovr:'Κενή θέση'}</small></div>
   ${best.length?`<div class="sq-pick-h">Για αυτή τη θέση</div><div class="sq-pick-l">${best.map(row).join('')}</div>`:''}
   ${rest.length?`<details class="day-disclosure sq-pick-more"${best.length?'':' open'}><summary>Άλλοι παίκτες (${rest.length})</summary><div class="sq-pick-l">${rest.map(row).join('')}</div></details>`:''}
   ${!ros.length?'<p class="small muted">Δεν υπάρχουν άλλοι παίκτες στο ρόστερ.</p>':''}</div>`)}
function squadPickFor(pid){const mt=myTeam(),L=S.lu;if(!mt||!L)return;const p=pl(pid),z=grp(p.pos);
  const slots=FORM[L.f].map((_,i)=>({pos:slotPos(L,i),i,cur:L.xi[i]?pl(L.xi[i]):null})).filter(x=>x.cur?.id!==pid)
    .sort((a,b)=>((a.pos===p.pos?0:grp(a.pos)===z?1:2)-(b.pos===p.pos?0:grp(b.pos)===z?1:2))||ZORD(a.pos)-ZORD(b.pos));
  openM(`<div class="box squad-picker"><div class="bh">${esc(p.name)}<small>${esc(p.pos)} · ${p.efhubBase??p.ovr} · διάλεξε θέση στην ενδεκάδα</small></div>
   <div class="sq-pick-l">${slots.map(x=>{const f=x.pos===p.pos?0:grp(x.pos)===z?1:2;return `<button class="sq-pick ${f===2?'off':''}" data-act="sqPick" data-id="${x.i}|${esc(pid)}"><span class="sqp">${esc(x.pos)}</span><span class="sq-pick-n"><b>${x.cur?esc(x.cur.name):'Κενή θέση'}</b><small>${x.cur?'βγαίνει · '+x.cur.ovr:'—'}${f===2?' · εκτός θέσης':''}</small></span></button>`}).join('')}</div>
   <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="ghost" data-act="pinfo" data-id="${esc(pid)}">Κάρτα παίκτη</button></div></div>`)}
// Σειρά λιστών: επίθεση πάνω, τερματοφύλακες κάτω (efel-prod88).
function ZORD(pos){return ['FWD','MID','DEF','GK'].indexOf(grp(pos))}
function benchInit(mt){const xi=new Set(S.lu.xi.filter(Boolean)),ids=(mt.roster||[]).map(r=>r.pid).filter(id=>!xi.has(id));
  const saved=(mt.lineup?.bench||[]).map(String).filter(id=>ids.includes(id));
  const rest=ids.filter(id=>!saved.includes(id)).sort((a,b)=>ZORD(pl(a).pos)-ZORD(pl(b).pos)||pl(b).ovr-pl(a).ovr);
  const order=[...saved,...rest];
  if(!saved.length){const pick=[],gk=order.find(id=>grp(pl(id).pos)==='GK');if(gk)pick.push(gk);for(const id of order.slice().sort((a,b)=>pl(b).ovr-pl(a).ovr))if(pick.length<12&&!pick.includes(id))pick.push(id);return pick}
  return order.slice(0,12)}
function benchSync(mt){const L=S.lu,xi=new Set(L.xi.filter(Boolean)),ids=new Set((mt.roster||[]).map(r=>r.pid));L.bench=(L.bench||[]).filter(id=>ids.has(id)&&!xi.has(id)).slice(0,12)}
function squadRow(mt,p,num,kind){const r=rosterRow(mt,p.id),z=grp(p.pos),sel=S.sel&&S.sel.k==='b'&&S.sel.pid===p.id;
  return `<div class="sqr ${sel?'sel':''}"><button class="squad-drag" data-drag-pid="${esc(p.id)}" aria-label="Σύρε τον παίκτη ${esc(p.name)}" title="Σύρε για αλλαγή θέσης">⋮⋮</button><button class="sqb" data-act="bench" data-id="${esc(p.id)}"><span class="sqface" style="--zc:${ZC[z]}">${faceDisc(p,38)}<b>${num}</b></span><span class="sqp">${esc(p.pos)}</span><span class="sqm">${esc(p.name)}${formDot(p.id)}</span><span class="sqo">${p.efhubBase??p.ovr}</span>${condArrow(r)}</button><button class="sbtn sm" data-act="pinfo" data-id="${esc(p.id)}" aria-label="Κάρτα ${esc(p.name)}">Κάρτα</button></div>`}
squadBench=function(mt){const L=S.lu;if(!L.bench)L.bench=benchInit(mt);benchSync(mt);
  const xi=L.xi.map((id,i)=>id?{p:pl(id),i}:null).filter(Boolean).sort((a,b)=>ZORD(FORM[L.f][a.i][0])-ZORD(FORM[L.f][b.i][0])||FORM[L.f][a.i][2]-FORM[L.f][b.i][2]||FORM[L.f][a.i][1]-FORM[L.f][b.i][1]),inXI=new Set(L.xi.filter(Boolean)),bench=L.bench.map(pl);
  const res=(mt.roster||[]).map(r=>r.pid).filter(id=>!inXI.has(id)&&!L.bench.includes(id)).map(pl).sort((a,b)=>ZORD(a.pos)-ZORD(b.pos)||b.ovr-a.ovr);
  const n=(mt.roster||[]).length,empty=Math.max(0,MAXR-n);
  return `<div class="row" style="margin-bottom:10px"><label class="small">Σχηματισμός <select id="fsel" aria-label="Σχηματισμός">${[...FORM_GAME,...(FORM_GAME.includes(L.f)?[]:[L.f])].map(f=>`<option ${f===L.f?'selected':''}>${f}</option>`).join('')}</select></label><button class="ghost" data-act="autoLU">Αυτόματη</button><button data-act="saveLU" ${L.dirty&&!L.saving?'':'disabled'}>Αποθήκευση τώρα</button><button class="ghost" data-act="teamCheck">Έλεγχος ομάδας</button><span class="small muted">Μ.Ο. OVR ${xiAvg({...mt,lineup:{f:L.f,xi:L.xi}})}</span></div>
   <p class="note small" role="status">${L.saveError?'Δεν αποθηκεύτηκε: '+esc(L.saveError)+' · Πάτα Αποθήκευση τώρα για νέα προσπάθεια.':L.saving?'Αποθήκευση…':L.dirty?'Οι αλλαγές θα αποθηκευτούν αυτόματα.':'Δεν υπάρχουν εκκρεμείς αλλαγές.'}</p>
   <div class="lineup-guide"><span>${squadPickerMode()?'Ταπ σε παίκτη: θέση, αλλαγή, κάρτα · κράτα πατημένο και σύρε: μετακίνηση':'Κλικ σε παίκτη: θέση, αλλαγή, κάρτα · σύρε: μετακίνηση'}</span>${helpBubble('Αλλαγή θέσης',`
     <ul><li>Οι βασικοί φαίνονται μόνο στο γήπεδο· η λίστα από κάτω έχει αναπληρωματικούς και ρεζέρβες.</li><li>Ένα ταπ σε παίκτη στο γήπεδο ανοίγει μενού: <b>θέση στην ενδεκάδα</b> (π.χ. το LB γίνεται CB, όπως θα τον έχεις στο ματς), αλλαγή παίκτη και κάρτα.</li><li>Στο κινητό: κράτα τον παίκτη πατημένο μια στιγμή και σύρε τον σε άλλη θέση ή στη λίστα. Πάτα κενή θέση για να διαλέξεις παίκτη, ή πάτα παίκτη στη λίστα και μετά τη θέση του στο γήπεδο.</li><li>Στον υπολογιστή: σύρε από το γήπεδο ή πιάσε το ⋮⋮ στη λίστα.</li>
     <li>Κόκκινο περίγραμμα σημαίνει παίκτης εκτός θέσης.</li></ul>`,null,true)}</div>
   <div class="sqh"><b>Αναπληρωματικοί</b><span>${bench.length}/12</span></div><div class="sql">${bench.length?bench.map((p,k)=>squadRow(mt,p,12+k,'b')).join(''):'<p class="small muted">Κανένας.</p>'}</div>
   <div class="sqh"><b>Ρεζέρβες</b><span>${res.length}</span></div><div class="sql">${res.length?res.map(p=>squadRow(mt,p,'R','r')).join(''):'<p class="small muted">Καμία ρεζέρβα.</p>'}</div>
   ${empty?`<div class="sqh"><b>Κενές θέσεις</b><span>${empty}/${MAXR}</span></div>
   <a class="sqr empty" href="#transfers"><span class="sqn">+</span><span class="sqm">Βρες παίκτη</span>${ico('chev','chv')}</a>`:''}
   <div class="sqfoot">${pesLegend()}<p class="small muted">Κανονικό ρόστερ ${SQT} παίκτες, όριο ${MAXR}: οι ${MAXR-SQT} επιπλέον θέσεις είναι για ευελιξία και δεν δεσμεύουν χρήματα.</p></div>`};
Object.assign(A,{
  pstyle(k){LS.set('pitch_'+S.me,k);render(true)},
  slotBase(i){i=+i;const L=S.lu;if(!L)return;const s=S.sel;L.bench=L.bench||[];
    if(!s)S.sel={k:'x',i};else if(s.k==='x'){if(s.i!==i){const t=L.xi[i];L.xi[i]=L.xi[s.i];L.xi[s.i]=t;L.dirty=1}S.sel=null}
    else{const old=L.xi[i],j=L.bench.indexOf(s.pid);L.xi[i]=s.pid;if(j>=0){if(old)L.bench[j]=old;else L.bench.splice(j,1)}L.dirty=1;S.sel=null}render(true)},
  benchBase(pid){const L=S.lu;if(!L)return;const s=S.sel;L.bench=L.bench||[];
    if(s&&s.k==='x')return A.slot2(s.i,pid);
    const xiIndex=L.xi.indexOf(pid);if(xiIndex>=0){if(s&&s.k==='b')return A.slot2(xiIndex,s.pid);return A.slot(xiIndex)}
    if(s&&s.k==='b'&&s.pid!==pid){const a=L.bench.indexOf(s.pid),b=L.bench.indexOf(pid);
      if(a>=0&&b>=0){L.bench[a]=pid;L.bench[b]=s.pid}else if(a>=0)L.bench[a]=pid;else if(b>=0)L.bench[b]=s.pid;L.dirty=1;S.sel=null}
    else S.sel=s&&s.k==='b'&&s.pid===pid?null:{k:'b',pid};render(true)},
  // efel-prod90 · κινητό: πάτημα παίκτη στη λίστα → επιλογή, μετά πάτημα θέσης στο «κολλημένο» γήπεδο
  slot(i){i=+i;{const pid=S.lu?.xi[i];if(pid&&!S.sel)return A.pinfo(pid)}/* prod104: ένα ταπ σε παίκτη του γηπέδου = κάρτα· παρατεταμένο/σύρσιμο = αλλαγή */if(squadPickerMode()){if(S.sel&&S.sel.k==='b')return A.slot2(i,S.sel.pid);if(!S.sel)return squadPickSlot(i)}return slotBase.call(this,i)},
  bench(pid){if(!squadPickerMode())return benchBase.call(this,pid);const L=S.lu,s=S.sel;if(!L)return;
    if(!s){S.sel={k:'b',pid};render(true);return}
    if(s.k==='b'&&s.pid===pid){S.sel=null;render(true);return}
    if(s.k==='b'){const a=L.xi.indexOf(s.pid);if(a>=0&&!L.xi.includes(pid))return A.slot2(a,pid)}
    return benchBase.call(this,pid)},
  sqCancel(){S.sel=null;render(true)},
  sqPick(v){const [i,pid]=String(v).split('|');closeM();S.sel=null;A.slot2(+i,pid)},
  slot2(i,pid){const L=S.lu,old=L.xi[i],j=L.bench.indexOf(pid),other=L.xi.indexOf(pid);S.sel=null;if(other===i){render(true);return}L.xi[i]=pid;if(other>=0)L.xi[other]=old;else if(j>=0){if(old)L.bench[j]=old;else L.bench.splice(j,1)}L.dirty=1;render(true)},
  async saveLU(){clearTimeout(squadSaveTimer);if(S.lu){S.lu.saveError='';S.lu.failedSnapshot='';await saveSquad(S.lu)}},
  autoLU(){const mt=myTeam(),L=S.lu;L.xi=autoXI({...mt,roster:(mt.roster||[]).filter(r=>r.activation==='active')},L.f);L.dirty=1;L.bench=benchInit(mt);S.sel=null;render(true)},
  /* ενεργοποίηση */
  actConfirm(pid){const p=pl(pid);openM(`<div class="box"><div class="bh">Ενεργοποίηση κάρτας</div>${pcardHTML(pid)}
    <label class="actchk"><span class="act-arrow" aria-hidden="true">➜</span><input type="checkbox" id="actTerms"><span class="act-box" aria-hidden="true"></span><span class="act-txt">Δηλώνω ότι έχω την κάρτα <b>${esc(p.name)}</b> (standard) στον λογαριασμό μου στο eFootball.</span></label>
    <div class="row" style="justify-content:flex-end;gap:8px"><button class="ghost" data-act="actUnable" data-id="${esc(pid)}">Δεν μπορώ να την πάρω</button><button class="pbtn" data-act="actDo" data-id="${esc(pid)}">Ενεργοποίηση</button></div>
    <p class="small muted" style="margin-top:10px">Αν δεν μπορείς να πάρεις την κάρτα, επίλεξε άλλον ενεργό παίκτη από το ρόστερ σου. Δεν προστίθεται αυτόματα αντικαταστάτης.</p></div>`)},
  async actUnable(pid){closeM();await w(()=>rpc('efel_declare_unable',{p_player:npid(pid)}),'Καταγράφηκε. Επίλεξε άλλον ενεργό παίκτη από το ρόστερ σου.')},
  /* budget */
  gpinfo(){openM(budgetHTML())},
  /* φιλικά */
  frNew(opp,day){const mt=myTeam();if(!mt)return;const opts=S.all.filter(t=>t.id!==mt.id&&t.manager&&!t.is_auto);
    if(!opts.length)return toast('Δεν υπάρχει άλλος σύλλογος με manager ακόμα');
    const dt=k=>{const d=new Date(Date.now()+(k+1)*864e5);d.setHours(21,0,0,0);return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,16)};
    openM(`<div class="box"><div class="bh">Νέο φιλικό</div><p class="small muted">Τα επιβεβαιωμένα φιλικά μετρούν για τους φιλάθλους. Πληρώνονται έως ${cfg().frWeek??7} φιλικά σε κάθε μισό της σεζόν και ${cfg().frPair??1} με τον ίδιο αντίπαλο.</p>
     <label class="small">Αντίπαλος<select id="fr_opp">${opts.map(t=>`<option value="${esc(t.id)}" ${t.id===opp?'selected':''}>${esc(t.name)} · ${esc(S.names[t.manager]||'')}</option>`).join('')}</select></label>
     <div class="seg mini" style="margin:10px 0"><button class="on" data-act="frHome" data-id="1" id="fr_h1">Έδρα μου</button><button data-act="frHome" data-id="0" id="fr_h0">Έδρα αντιπάλου</button></div>
     <label>Προτεινόμενη ώρα<input type="datetime-local" id="fr_t0" value="${typeof day==='string'?esc(day)+'T21:00':dt(0)}"></label>
     <label class="small">Ιδιωτικό μήνυμα (προαιρετικό)<input id="fr_note" maxlength="140" placeholder="π.χ. Δοκιμή του νέου 4-3-3"></label>
     <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="ghost" data-act="closeM">Άκυρο</button><button class="pbtn" data-act="frSend">Αποστολή πρόσκλησης</button></div></div>`);S.frHome=true},
  frHome(v){S.frHome=v==='1';$('#fr_h1')?.classList.toggle('on',S.frHome);$('#fr_h0')?.classList.toggle('on',!S.frHome)},
  async frSend(){const time=readFutureTime('fr_t0');if(!time)return;
    await submitCalendar(()=>rpc('efel_calendar_friendly',{p_opp:+$('#fr_opp').value,p_home:S.frHome!==false,p_time:time,p_note:$('#fr_note').value.trim()}),'Η πρόσκληση στάλθηκε')},
  frSlots(id){openM(`<div class="box"><div class="bh">Αντιπρόταση για το φιλικό</div><label>Νέα ώρα<input type="datetime-local" id="fs_time"></label><button data-act="frSlotsDo" data-id="${esc(id)}">Αποστολή</button></div>`)},
  async frSlotsDo(id){const time=readFutureTime('fs_time');if(time)await submitCalendar(()=>rpc('efel_friendly_slots',{p_id:+id,p_times:[time]}),'Η αντιπρόταση στάλθηκε')},
  frGo(id){S.mtab='friendly';const mt=myTeam(),f=(S.friendlies||[]).find(x=>String(x.id)===String(id));if(!f||!mt)return goHash('#matches');const op=f.home===mt.id?f.away:f.home;
    if(f.status!=='proposed')return openM(`<div class="box"><div class="bh">Φιλικό με ${tname(op)}</div>${friendlyRow(f,mt)}</div>`);
    openM(`<div class="box fr-invite"><div class="bh">Πρόσκληση για φιλικό<small>${tname(op)}</small></div>${f.note?`<p class="small">«${esc(f.note)}»</p>`:''}
      <p class="small">Πάτα μία από τις ώρες που πρότεινε για να κλείσει το φιλικό, ή στείλε άλλες ώρες.</p>
      <div class="fr-slots">${(f.slots||[]).map(x=>`<button data-act="frPick" data-id="${f.id}|${esc(x)}">${fmtDT(x)} ✓</button>`).join('')}</div>
      <div class="row" style="justify-content:space-between;margin-top:10px"><button class="ghost" data-act="frSlots" data-id="${f.id}">Άλλες ώρες</button><button class="ghost" data-act="frCancel" data-id="${f.id}">Απόρριψη</button></div></div>`)},
  async frPick(v){const [id,t]=v.split('|');await submitCalendar(()=>rpc('efel_friendly_accept',{p_id:+id,p_time:t}),'Το φιλικό κλείστηκε!')},
  async frCancel(id){await submitCalendar(()=>rpc('efel_friendly_cancel',{p_id:+id}),'Το φιλικό ακυρώθηκε')},
  async frReport(id){const hs=$('#fh_'+id)?.value,as=$('#fa_'+id)?.value;if(hs===''||as==='')return toast('Συμπλήρωσε και τα δύο σκορ');const file=$('#fp_'+id)?.files?.[0],f=S.friendlies.find(x=>String(x.id)===String(id));
    if(!file&&!f?.proof_url)return toast('Ανέβασε πρώτα το screenshot του τελικού σκορ (📷). Χωρίς αυτό η δήλωση δεν γίνεται δεκτή.');
    await w(async()=>{const proof=await uploadProof(file,'f'+id);await rpc('efel_friendly_report',{p_id:+id,p_hg:+hs,p_ag:+as,p_proof:proof})},'Το σκορ και το screenshot στάλθηκαν στον αντίπαλο')},
  async frConfirm(id){await w(()=>rpc('efel_friendly_confirm',{p_id:+id}),'Το φιλικό επιβεβαιώθηκε, τα έσοδα μπήκαν')},
  async frDispute(id){await w(()=>rpc('efel_friendly_dispute',{p_id:+id}),'Καταγράφηκε η διαφωνία. Δηλώστε ξανά το σωστό σκορ')},
  async frAdmin(v){const [id,h,a]=v.split('|');await w(()=>rpc('efel_admin_friendly',{p_id:+id,p_hg:h===''?null:+h,p_ag:a===''?null:+a}),'Καταχωρήθηκε')},
  /* ενστάσεις */
  cpNew(v){const [k,id]=v.split('|');openM(`<div class="box"><div class="bh">Ένσταση για παράβαση κανονισμού</div>
    <div class="note small"><b>Χωρίς αποδεικτικό υλικό η ένσταση δεν γίνεται δεκτή.</b> Βάλε σύνδεσμο σε καταγραφή του αγώνα, live ή screenshot (https). Ο αντίπαλος μπορεί να απαντήσει με δικά του στοιχεία και τελικά κρίνει η διοργάνωση.</div>
    <label class="small">Τι έγινε<textarea id="cp_r" rows="4" maxlength="2000" placeholder="π.χ. Ο αντίπαλος έπαιζε με ενεργό smart assist σε όλο το δεύτερο ημίχρονο (από 46′)."></textarea></label>
    ${[0,1,2].map(i=>`<input id="cp_e${i}" type="url" inputmode="url" placeholder="https://… ${i?'(προαιρετικό)':'(υποχρεωτικό)'}" style="margin-top:6px">`).join('')}
    <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="ghost" data-act="closeM">Άκυρο</button><button class="pbtn" data-act="cpSend" data-id="${esc(k)}|${esc(id)}">Υποβολή ένστασης</button></div></div>`)},
  async cpSend(v){const [k,id]=v.split('|'),ev=[0,1,2].map(i=>$('#cp_e'+i)?.value.trim()).filter(Boolean),r=$('#cp_r').value;
    if(!ev.some(x=>/^https:\/\//.test(x)))return toast('Χρειάζεται τουλάχιστον ένας σύνδεσμος https με αποδεικτικό');closeM();
    await w(()=>rpc('efel_complaint_file',{p_match:k==='m'?+id:null,p_friendly:k==='f'?+id:null,p_reason:r,p_evidence:ev}),'Η ένσταση καταχωρήθηκε. Η διοργάνωση θα εξετάσει τα στοιχεία')},
  cpDefend(id){openM(`<div class="box"><div class="bh">Απάντηση σε ένσταση</div><p class="small muted">Υπερασπίσου τον εαυτό σου με αποδεικτικά (π.χ. καταγραφή όπου φαίνεται ότι το smart assist ήταν κλειστό). Απάντηση χωρίς στοιχεία δεν λαμβάνεται υπόψη.</p>
    <label class="small">Η απάντησή σου<textarea id="cd_t" rows="4" maxlength="2000"></textarea></label>${[0,1,2].map(i=>`<input id="cd_e${i}" type="url" placeholder="https://…" style="margin-top:6px">`).join('')}
    <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="ghost" data-act="closeM">Άκυρο</button><button class="pbtn" data-act="cpDefendDo" data-id="${id}">Αποστολή</button></div></div>`)},
  async cpDefendDo(id){const ev=[0,1,2].map(i=>$('#cd_e'+i)?.value.trim()).filter(Boolean);const t=$('#cd_t').value;closeM();await w(()=>rpc('efel_complaint_defend',{p_id:+id,p_text:t,p_evidence:ev}),'Η απάντησή σου καταχωρήθηκε')},
  async cpWithdraw(id){await w(()=>rpc('efel_complaint_withdraw',{p_id:+id}),'Η ένσταση αποσύρθηκε')},
  cpDecide(v){const [id,up]=v.split('|');openM(`<div class="box"><div class="bh">${up==='1'?'Δεκτή ένσταση':'Απόρριψη ένστασης'}</div><label class="small">Αιτιολόγηση (φαίνεται στους δύο συλλόγους)<textarea id="cx_t" rows="3"></textarea></label><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="ghost" data-act="closeM">Άκυρο</button><button class="pbtn" data-act="cpDecideDo" data-id="${id}|${up}">Οριστικό</button></div></div>`)},
  async cpDecideDo(v){const [id,up]=v.split('|'),t=$('#cx_t').value;closeM();await w(()=>rpc('efel_admin_complaint',{p_id:+id,p_upheld:up==='1',p_note:t}),'Η απόφαση καταχωρήθηκε')}
});
/* ειδοποίηση ενεργοποίησης → ανοίγει κατευθείαν την ενεργοποίηση */
{const base=myTodoItems;myTodoItems=function(mt){const L=base(mt).map(x=>x.a&&x.a.startsWith('data-act="pinfo"')&&/^Ενεργοποίησε/.test(x.t)?{...x,a:x.a.replace('data-act="pinfo"','data-act="actConfirm"')}:x);
  const id=mt.id;
  for(const f of S.friendlies||[]){if(f.home!==id&&f.away!==id)continue;const op=team(f.home===id?f.away:f.home)?.name||'';
    if(f.status==='proposed'&&f.proposed_by!==id)L.push({t:`Πρόσκληση για φιλικό`,s:`Από ${esc(op)} · διάλεξε ώρα`,a:`data-act="frGo" data-id="${f.id}"`,row:`<div><span>Η ${esc(op)} σε προσκαλεί σε φιλικό</span><button class="ghost" style="min-height:34px;padding:0 10px" data-act="frGo" data-id="${f.id}">Κανόνισε ώρα</button></div>`});
    if(f.status==='reported'&&f.reported_by!==id)L.push({t:`Επιβεβαίωσε το φιλικό ${f.hg}-${f.ag}`,s:`${esc(team(f.home)?.name||'')} - ${esc(team(f.away)?.name||'')}`,a:'#matches',row:`<div><span>Επιβεβαίωσε το φιλικό <b>${tname(f.home)} ${f.hg}-${f.ag} ${tname(f.away)}</b></span><button style="min-height:34px;padding:0 10px" data-act="frConfirm" data-id="${f.id}">Σωστό</button></div>`})}
  for(const k of S.complaints||[])if(k.status==='open'&&k.against_club===id&&!k.defended_at)L.unshift({t:'Ένσταση εναντίον σου',s:'Απάντησε με αποδεικτικά',a:'#matches',row:`<div><span><span class="tag n">Ένσταση</span> από ${tname(k.by_club)}: απάντησε με αποδεικτικά</span><button class="ghost" style="min-height:34px;padding:0 10px" data-act="cpDefend" data-id="${k.id}">Απάντηση</button></div>`});
  return L}}
/* στοιχεία παίκτη: κουμπιά ενεργοποίησης όταν περιμένει */
{const base=playerHTML;playerHTML=function(pid){let h=base(pid);const mt=myTeam(),r=mt&&rosterRow(mt,pid);
  if(r&&r.activation==='pending')h=h.replace('<div class="kv">',`<div class="actcta"><div><b>Η κάρτα περιμένει ενεργοποίηση</b><span>${r.deadline?'Προθεσμία ως '+fmtDT(r.deadline):'Επιβεβαίωσε ότι την έχεις στο eFootball'}</span></div><button class="pbtn" data-act="actConfirm" data-id="${esc(pid)}">Ενεργοποίηση ${ico('chev')}</button><button class="sbtn sm" data-act="actUnable" data-id="${esc(pid)}">Δεν μπορώ</button></div><div class="kv">`);
  return h}}
/* ---- κάρτα παίκτη v5 ---- */
efelCard=function(pid,w){const p=pl(pid),o=ownerOf(pid),tk=tierKey(p.price),T=TIERS.find(t=>t[0]===tk),sc=(w||180)/180,d=DET[p.name+'|'+p.ovr];
  const nm=p.name.split(' '),last=nm.length>1?nm.slice(-1)[0]:p.name,first=nm.length>1?nm.slice(0,-1).join(' '):'';
  const lg=o&&isLegend(pid,o.id);
  const bestStat=d?.st?.length?d.st.reduce((best,item)=>item[1]>best[1]?item:best):null;
  const zone={GK:'Τέρμα',DEF:'Άμυνα',MID:'Μέση',FWD:'Επίθεση'}[grp(p.pos)]||'';
  const footballInfo=bestStat?`<span><b>${esc(bestStat[1])}</b>${esc((SN[bestStat[0]]||bestStat[0]).slice(0,9))}</span>`:`<span><b>${zone}</b>ζώνη</span>`;
  const foot=`<span class="card-fee"><b>${euroLabel(p.price)}</b>Αξία EFEL</span>${footballInfo}`;
  return `<div class="ecard e5 t-${tk} ${p.ovr>=88?'holo':''}${lg?' legend':''}" style="--s:${sc}"><div class="e5-in">${lg?'<div class="ec-legend">CLUB LEGEND</div>':''}<i class="e5-foil" aria-hidden="true"></i><i class="e5-glow" aria-hidden="true"></i>
   <div class="e5-l"><span class="e5-pos e5-pos-main">${esc(p.pos)}</span><span class="e5-crest">${o?crest(o,Math.round(30*sc)):''}</span></div>
   <span class="e5-mark">EF<b>E</b>L</span>
   <div class="e5-face ${playerPortrait(p)?'is-photo':p.img||p.variantFace?'is-art':'is-fallback'}">${faceImg(p,Math.round(128*sc))}</div>
   <div class="e5-name">${first?`<small>${esc(first)}</small>`:''}<b>${esc(last)}</b></div>
   <div class="e5-tier"><span>${T[1]}</span></div>
   <div class="e5-foot">${foot}</div><i class="e5-shine" aria-hidden="true"></i></div></div>`};
/* πρόσωπο κάρτας EFEL (07/12): μένει ό,τι έχει καλή ανάλυση (φωτογραφία ανακάλυψης, φωτογραφίες Wikimedia/τοπικές).
   Αλλάζει μόνο ό,τι θολώνει στον κύκλο: κομμάτι της κάρτας efHUB (240×340) ή το sprite (120×170).
   Στη θέση τους μπαίνει το πρόσωπο του παιχνιδιού 180×180 (PES Master)· εφεδρεία η προηγούμενη εικόνα. */
/* Φόντο προσώπου που κερδίζεται (63_form_cs_badges.sql, απόφαση Billy 9/12): ένα ανά παίκτη, με σειρά προτεραιότητας */
const FACE_BADGES=[['coin','Φλουρί 2027: η βασιλόπιτα της EFEL'],['xmas','Χριστούγεννα: το δώρο της διοργάνωσης'],['golden_ball','Χρυσή Μπάλα'],['boot','Πρώτος σκόρερ (Χρυσό Παπούτσι)'],['glove','Χρυσό Γάντι: τα περισσότερα clean sheets'],['wall','Τείχος: η καλύτερη άμυνα της λίγκας'],
  ['maestro','Μαέστρος: ο καλύτερος μέσος της σεζόν'],['transfer','Μεταγραφή της χρονιάς'],['legend','Club Legend'],['form','Σε φόρμα'],['disc','Ανακάλυψη']];
function faceBadge(p,o){const id=String(p.id).replace(/^s/,''),cid=o?String(o.id).replace(/^s/,''):null,mine=(S.badges||[]).filter(b=>String(b.player_id)===id&&(!cid||String(b.club_id)===cid)),has=k=>mine.some(b=>b.badge===k);
  const f=formOf(p.id),hot=has('streak')||(f&&f.pct>=(+cfg().badgeFormPct||15));
  /* efel-prod295 (Billy 11/12 14:28): όποιος έχει διάκριση και είναι και σε φόρμα κρατά το φόντο της διάκρισης με φωτιά γύρω γύρω (hot) */
  const ft=hot?(has('streak')?'Σε φόρμα: γκολ σε 3 συνεχόμενους αγώνες':`Σε φόρμα +${f.pct}%`):'';
  for(const [k,t] of FACE_BADGES){if(k==='form')continue;if(k==='legend'?!!(o&&isLegend(p.id,o.id)):k==='disc'?!!S.disc?.[p.id]:has(k))return {k,t:hot?`${t} · ${ft}`:t,hot}}
  return hot?{k:'form',t:ft,hot:false}:null}
/* πρόσωπο σε κύκλο, όπως στην κάρτα EFEL, με το φόντο του (λίστες: ρόστερ, συμβόλαια, συμφωνίες, αναζήτηση) */
function faceDisc(p,sz){const b=faceBadge(p,ownerOf(p.id));return `<span class="fdisc${b?' bgk-'+b.k+(b.hot?' hotfx':'')+(b.k2?' bg2-'+b.k2:''):''}" style="width:${sz}px;height:${sz}px"${b?` title="${esc(b.t)}"`:''}>${e5dFace(p,sz)}</span>`}
function e5dFace(p,sz){const path=playerPortrait(p),blurry=!path||path.startsWith('https://efimg.com/efootballhub22/images/player_cards/');
  const id=STANDARD_CARD_DISPLAY[p.id]?.cardId??(/^s\d+$/.test(p.id)?p.id.slice(1):null);
  if(!blurry||!id)return faceImg(p,sz);
  return mediaImage('https://www.pesmaster.com/efootball-2022/graphics/players/'+id+'_.png',p.name,'eface player-media e5d-gface',sz,sz,faceImg(p,sz,true),path||'')}
/* ---- κάρτες παικτών: το design του Billy (07/12). Βάση: assets/ui/discovery-card.webp (ανακάλυψη) και assets/ui/card-<κατηγορία>.webp ---- */
{const base=efelCard;efelCard=function(pid,w){const p=pl(pid);if(!p)return base(pid,w);
  const o=ownerOf(pid),disc=!!S.disc?.[p.id],lg=!!(o&&isLegend(pid,o.id)),key=disc?'disc':lg?'legend':tierKey(p.price);
  const sc=(w||180)/180,nm=p.name.split(' '),last=nm.length>1?nm.slice(-1)[0]:p.name,first=nm.length>1?nm.slice(0,-1).join(' '):'';
  const zone={GK:'Τέρμα',DEF:'Άμυνα',MID:'Μέση',FWD:'Επίθεση'}[grp(p.pos)]||'';
  const club=o||(disc?team(sid(S.disc[p.id])):null),lab=disc?'Ανακάλυψη':lg?'Club Legend':(TIERS.find(t=>t[0]===key)||[])[1]||'';
  return `<div class="ecard e5d k-${key}" style="--s:${sc}" aria-label="${esc(lab)}: ${esc(p.name)}"><div class="e5d-in">
   <span class="e5d-pos">${esc(p.pos)}</span>${club?`<span class="e5d-crest" title="${esc(club.name)}">${crest(club,Math.round(50*sc))}</span>`:''}${natFlag(pid)}
   ${(()=>{const b=faceBadge(p,o);return `<div class="e5d-face${b?' bgk-'+b.k+(b.hot?' hotfx':'')+(b.k2?' bg2-'+b.k2:''):''}"${b?` title="${esc(b.t)}"`:''}>${e5dFace(p,Math.round(121*sc))}</div>`})()}
   <div class="e5d-name">${first?`<small>${esc(first)}</small>`:''}<b>${esc(last)}</b></div>
   <b class="e5d-val">${euroLabel(p.price)}</b><b class="e5d-zone">${zone}</b></div></div>`}}
/* ---- νέα με φωτογραφία φόντου ---- */
const NBG={transfer:'transfers',agreed:'transfers',buy:'transfers',release:'transfers',renew:'transfers',contract_end:'club',result:'matches',friendly:'home',round:'market',prizes:'paper',note:'paper'};
{const base=newsMedia;newsMedia=function(n){const h=base(n),bg=NBG[n.type]||'paper';return `<div class="nc-photo" style="background-image:url(assets/ui/${bg}.webp)">${h}</div>`}}
NTAG.friendly='Φιλικό';
{const base=newsLine;newsLine=function(n){if(n.type!=='friendly')return base(n);const p=n.pay||{};return {tag:'<span class="tag">Φιλικό</span>',h:`${tname(n.home)} ${n.hg}-${n.ag} ${tname(n.away)}`,b:(p.h||p.a||p.fh||p.fa)?`Έσοδα φιλικού: ${esc(team(n.home)?.abbr||'')} +${exactMoney((p.h||0)+(p.fh||0))} · ${esc(team(n.away)?.abbr||'')} +${exactMoney((p.a||0)+(p.fa||0))}${(p.fh||p.fa)&&!(p.h||p.a)?' (εισιτήρια και φανέλες)':''}`:'Χωρίς έσοδα (έχει συμπληρωθεί το όριο της εβδομάδας)'}}}
/* ---- budget ---- */
function budgetHTML(){const mt=myTeam();if(!mt)return '';const f=S.fin||{},c=cfg(),ros=mt.roster||[],id=mt.id;
  const val=ros.reduce((a,r)=>a+pl(r.pid).price,0),paid=ros.reduce((a,r)=>a+(+r.paid||0),0);
  const rem=S.allMatches.filter(m=>m.status!=='final'&&(m.home===id||m.away===id)),remH=rem.filter(m=>m.home===id).length;
  const pz=c.prizes||[],gate=remH*(c.homeGate||0),winMax=rem.length*(c.winBonus||0),pMin=pz.length?Math.min(...pz):0,pMax=pz.length?Math.max(...pz):0;
  const st=standings(mt.league_id),pos=st.findIndex(s=>s.id===id)+1,pNow=pos&&pz[pos-1]||0;
  const frN=c.phase==='offseason'?0:frLeft(mt)+(frHalf()===1?(c.frWeek??7):0),frMax=frN*((c.frFee??1500)+(c.frWin??500));
  const ends=ros.filter(contractEnds),renew=ends.reduce((a,r)=>a+Math.ceil(pl(r.pid).price*(c.renewPct||30)/100/1000)*1000,0);
  const top=ros.map(r=>pl(r.pid)).sort((a,b)=>b.price-a.price)[0];
  const minT=gate+pMin,maxT=gate+winMax+pMax;
  const line=(l,v,s)=>`<div class="bl-row"><span>${l}${s?`<small>${s}</small>`:''}</span><b>${v}</b></div>`;
  return `<div class="box bud"><div class="bh">Budget και αξία συλλόγου<small>${esc(mt.name)}</small></div>
   <div class="bud-hero"><div><span>Ελεύθερα</span>${leagueMoney(f.free??mt.budget)}</div><div><span>Συνολική αξία συλλόγου</span>${leagueMoney((+mt.budget)+val)}<small>budget + αξία ρόστερ</small></div></div>
   <p class="exchange-note">Οι συναλλαγές της λίγκας καταχωρίζονται σε ευρώ. Οι προσφορές αλλάζουν ανά 1.000 €. Η βασική τιμή κάθε κάρτας είναι η τιμή της σε GP επί 1.000 €.</p>
   <h4>Αναμενόμενα έσοδα υπόλοιπης σεζόν</h4>
   <div class="bud-range"><b>${exactMoney(minT)}</b><i></i><b>${exactMoney(maxT)}</b></div><p class="small muted" style="text-align:center;margin:2px 0 8px">ελάχιστο (καμία νίκη, τελευταία θέση) · μέγιστο (όλες νίκες, 1η θέση)</p>
   ${line('Έσοδα έδρας',exactMoney(gate),`${remH} αγώνες στην έδρα × ${exactMoney(c.homeGate||0)}`)}
   ${line('Μπόνους νικών',`0 – ${exactMoney(winMax)}`,`${rem.length} αγώνες × ${exactMoney(c.winBonus||0)} ανά νίκη (ισοπαλία ${exactMoney(c.drawBonus||0)})`)}
   ${line('Έπαθλο θέσης',`${exactMoney(pMin)} – ${exactMoney(pMax)}`,pos?`σήμερα ${pos}η: ${exactMoney(pNow)}`:'')}
   ${line('Φιλικά (επιπλέον)',`έως ${exactMoney(frMax)}`,`έως ${frN} πληρωμένα φιλικά ακόμα αυτή τη σεζόν (${c.frWeek??7} σε κάθε μισό)`)}
   ${c.fanMax?line('Εισιτήρια και φανέλες',`${exactMoney(c.fanBase)} – ${exactMoney(c.fanMax)}`,'σε κάθε φιλικό, ανάλογα με τους φιλάθλους'):''}
   ${c.boardBonus?line('Πριμ στόχου διοίκησης',`0 / ${exactMoney(c.boardBonus)}`,(()=>{const B=boardTarget(id);return `στόχος: ${B.label} · σήμερα ${pos||'—'}η`})()):''}
   <h4>Ρόστερ</h4>
   ${line('Αξία ρόστερ στην EFEL',exactMoney(val),`${ros.length} παίκτες · μέση αξία ${exactMoney(ros.length?Math.round(val/ros.length/1000)*1000:0)}`)}
   ${line('Κόστος απόκτησης',exactMoney(paid),val>=paid?`υπεραξία +${exactMoney(val-paid)}`:`κάτω από το κόστος −${exactMoney(paid-val)}`)}
   ${top?line('Πιο ακριβός παίκτης',esc(top.name),exactMoney(top.price)):''}
   ${line('Θέσεις',`${ros.length}/${MAXR}`,`κανονικό ρόστερ ${SQT} · ${Math.max(0,MAXR-ros.length)} κενές`)}
   <div class="context-heading"><h4>Δεσμεύσεις</h4>${helpBubble('Δεσμεύσεις και απόθεμα','<p>Οι δικές σου κρυφές προσφορές και οι εξερχόμενες προτάσεις δεσμεύουν χρήματα όσο εκκρεμούν ή είναι προσυμφωνημένες.</p><p>Το απόθεμα κρατά '+exactMoney(MINP)+' για κάθε κενή θέση ως τους '+(cfg().reserveTo||SQT)+' παίκτες, ώστε να μπορείς να συμπληρώσεις το ρόστερ.</p>',null,true)}</div>
   ${line('Σε προτάσεις και προσφορές',exactMoney((f.in_offers||0)+(f.in_bids||0)))}
   ${line('Απόθεμα ρόστερ',exactMoney(f.reserve||0),`${exactMoney(MINP)} για κάθε κενή θέση ως τους ${cfg().reserveTo||SQT}`)}
   ${line('Ανανεώσεις που έρχονται',exactMoney(renew),ends.length?`${ends.length} συμβόλαια λήγουν`:'κανένα συμβόλαιο δεν λήγει')}
   <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="sbtn" data-act="clubGo" data-id="finance">Αναλυτικά οικονομικά ${ico('chev')}</button></div></div>`}
/* ---- φιλικά και ενστάσεις στη σελίδα Αγώνες ---- */
/* prod104: έσοδα φιλάθλων (εισιτήρια και φανέλες) ανά φιλικό · ίδιος τύπος με efel_fan_gate */
function fanGate(fans){const c=cfg();return Math.min(c.fanMax||0,(c.fanBase||0)+(c.fanPer10||0)*Math.floor((fans||0)/10))}
function friendlyRow(f,mt){const id=mt?.id,mine=id&&(f.home===id||f.away===id),me=id;let act='';
  const sc=f.hg!=null?`<b>${f.hg} - ${f.ag}</b>`:'<span class="muted">vs</span>';
  if(mine){
    if(f.status==='proposed'&&f.proposed_by!==me)act=`${(f.slots||[]).map(x=>`<button data-act="frPick" data-id="${f.id}|${esc(x)}">${fmtDT(x)} ✓</button>`).join('')}<button class="ghost" data-act="frSlots" data-id="${f.id}">Άλλες ώρες</button><button class="ghost" data-act="frCancel" data-id="${f.id}">Όχι</button>`;
    else if(f.status==='proposed')act=`<span class="small muted">Πρότεινες ${(f.slots||[]).map(x=>fmtDT(x)).join(' / ')} · περιμένεις απάντηση</span><button class="ghost" data-act="frCancel" data-id="${f.id}">Ακύρωση</button>`;
    else if(f.status==='scheduled'||f.status==='disputed')act=`${f.status==='disputed'?'<span class="tag n">Διαφωνία</span> ':''}<span class="small"><b>${fmtDT(f.time_agreed)}</b></span>${stepper('fh_'+f.id,'Γκολ γηπεδούχου')}<span class="sep">-</span>${stepper('fa_'+f.id,'Γκολ φιλοξενούμενου')}<label class="proofbtn"><input type="file" id="fp_${f.id}" accept="image/png,image/jpeg,image/webp" hidden><span>📷 Screenshot <b>*</b></span></label><button data-act="frReport" data-id="${f.id}">Δήλωση σκορ</button>${f.status==='scheduled'?`<button class="ghost" data-act="frCancel" data-id="${f.id}">Ακύρωση</button>`:''}`;
    else if(f.status==='reported')act=f.reported_by!==me?`<span class="small muted">Το δήλωσε η ${tname(f.reported_by)}. Είναι σωστό;</span><button data-act="frConfirm" data-id="${f.id}">Επιβεβαίωση</button><button class="ghost" data-act="frDispute" data-id="${f.id}">Λάθος</button>`:'<span class="small muted">Περιμένει επιβεβαίωση από τον αντίπαλο</span>';
    else if(f.status==='final'){const p=f.paid||{},my=f.home===me?p.h:p.a,fan=f.home===me?p.fh:p.fa;act=`<span class="small">${my?`Έσοδα <b>+${exactMoney(my)}</b>`:'Χωρίς αμοιβή (όριο του μισού της σεζόν)'}${fan?` · Εισιτήρια και φανέλες <b>+${exactMoney(fan)}</b>`:''}</span>`}
    if(['scheduled','reported','final','disputed'].includes(f.status))act+=`<button class="ghost" data-act="cpNew" data-id="f|${f.id}" title="Ένσταση για παράβαση κανονισμού">Ένσταση</button>`}
  if(S.owner&&['reported','disputed','scheduled'].includes(f.status))act+=`<button class="ghost" data-act="frAdmin" data-id="${f.id}|${f.hg??0}|${f.ag??0}">Επικύρωση (admin)</button><button class="ghost" data-act="frAdmin" data-id="${f.id}||">Ακύρωση (admin)</button>`;
  if(f.proof_url&&httpsURL(f.proof_url))act+=`<a class="small" href="${esc(httpsURL(f.proof_url))}" target="_blank" rel="noopener">📷</a>`;
  const lab={proposed:'Πρόσκληση',scheduled:'Κλεισμένο',reported:'Σκορ προς επιβεβαίωση',final:'Ολοκληρώθηκε',declined:'Απορρίφθηκε',cancelled:'Ακυρώθηκε',disputed:'Διαφωνία'}[f.status];
  return `<div class="match fr"><div class="h">${tlink(f.home)} ${crest(team(f.home),42)}</div><div class="score">${sc}</div><div class="a">${crest(team(f.away),42)}${tlink(f.away)}</div><div class="mact"><span class="tag">${lab}</span>${f.note?`<span class="small muted">«${esc(f.note)}»</span>`:''}${act}${['scheduled','reported','disputed'].includes(f.status)?liveBox('f',f.id,false,mine):''}</div></div>`}
function friendliesHTML(){const mt=myTeam(),c=cfg(),L=(S.friendlies||[]).filter(f=>!['declined','cancelled'].includes(f.status)||(mt&&(f.home===mt.id||f.away===mt.id)&&Date.now()-Date.parse(f.updated_at)<3*864e5));
  const mine=mt?L.filter(f=>f.home===mt.id||f.away===mt.id):[],other=L.filter(f=>!mine.includes(f)&&f.status==='final').slice(0,6);
  return `<section class="pnl frs"><div class="ph">${ico('cal','gold')}<b>Φιλικά</b><button class="lnk" data-act="help" data-id="friendly" aria-label="Βοήθεια για τα φιλικά">?</button>${mt?`<button class="pbtn sm" style="margin-left:auto" data-act="frNew">+ Νέο φιλικό</button>`:''}</div>
   <div class="friendly-help">${helpBubble('Πώς λειτουργούν τα φιλικά;',`<p class="small muted">Κανονίστε φιλικό με όποιον manager θέλετε. Όταν ο αντίπαλος επιβεβαιώσει το σκορ, παίρνετε και οι δύο <b>${exactMoney(c.frFee??1500)}</b> και ο νικητής <b>+${exactMoney(c.frWin??500)}</b> (ισοπαλία +${exactMoney(Math.floor((c.frWin??500)/2))} ο καθένας). Πληρώνονται έως ${c.frWeek??7} φιλικά ανά σύλλογο σε κάθε μισό της σεζόν (πριν και μετά τη μεταγραφική μεσοπεριόδου) και ${c.frPair??1} ανά ζευγάρι σε κάθε μισό. Τα φιλικά δεν μετρούν στη βαθμολογία.</p>`)}</div>
   ${mt?friendlyProgress(mt):''}
   ${mine.length?frList(mine,mt):'<p class="tempty">Δεν έχεις φιλικά. Πάτα «+ Νέο φιλικό».</p>'}
   ${other.length?`<div class="small muted" style="margin:10px 0 4px">Τελευταία φιλικά της λίγκας</div>${other.map(f=>friendlyRow(f,mt)).join('')}`:''}</section>`}
function complaintsHTML(){const mt=myTeam(),L=S.complaints||[];if(!L.length&&!S.owner)return '';
  const st={open:'Υπό εξέταση',upheld:'Δεκτή',rejected:'Απορρίφθηκε',withdrawn:'Αποσύρθηκε'};
  const links=a=>(a||[]).map((u,i)=>httpsURL(u)?`<a href="${esc(httpsURL(u))}" target="_blank" rel="noopener">Στοιχείο ${i+1} ↗</a>`:'').join(' · ');
  return `<section class="pnl cps"><div class="ph">${ico('target','gold')}<b>Ενστάσεις</b><button class="lnk more" data-act="help" data-id="complaints">Κανόνας</button></div>
   ${L.length?L.map(k=>{const what=k.match_id?(()=>{const m=S.allMatches.find(x=>x.id===k.match_id);return m?`${m.md}η · ${tname(m.home)} - ${tname(m.away)}`:'Αγώνας'})():'Φιλικό';
    let act='';if(k.status==='open'){if(mt&&k.against_club===mt.id)act+=`<button class="pbtn sm" data-act="cpDefend" data-id="${k.id}">${k.defended_at?'Νέα απάντηση':'Απάντηση με αποδεικτικά'}</button>`;if(mt&&k.by_club===mt.id)act+=`<button class="ghost" data-act="cpWithdraw" data-id="${k.id}">Απόσυρση</button>`;if(S.owner)act+=`<button data-act="cpDecide" data-id="${k.id}|1">Δεκτή</button><button class="ghost" data-act="cpDecide" data-id="${k.id}|0">Απόρριψη</button>`}
    return `<article class="cp s-${k.status}"><div class="cp-h"><b>${what}</b><span class="tag">${st[k.status]}</span></div><p class="small">${tname(k.by_club)} κατά ${tname(k.against_club)}: ${esc(k.reason)}</p><p class="small">Αποδεικτικά: ${links(k.evidence)||'—'}</p>
     ${k.defended_at?`<p class="small"><b>Απάντηση:</b> ${esc(k.defence||'')} ${links(k.defence_evidence)?'· '+links(k.defence_evidence):'<span class="muted">(χωρίς αποδεικτικά)</span>'}</p>`:k.status==='open'?'<p class="small muted">Ο αντίπαλος δεν έχει απαντήσει ακόμα.</p>':''}
     ${k.decision?`<p class="small"><b>Απόφαση:</b> ${esc(k.decision)}</p>`:''}<div class="row" style="gap:6px">${act}</div></article>`}).join(''):'<p class="small muted">Καμία ένσταση.</p>'}</section>`}
{const base=vMatches;vMatches=function(){let h=base().replace('<h2>Αγώνες</h2>','<h2>Αγώνες<button class="lnk tofr" data-act="toFr">Φιλικά ↓</button></h2>');return h+friendliesHTML()+complaintsHTML()}}
A.toFr=()=>$('.frs')?.scrollIntoView({behavior:'smooth',block:'start'});
/* καρτέλα αγώνα: κανόνισε ώρα, δήλωσε σκορ, ένσταση */
{const base=matchHTML;matchHTML=function(id){let h=base(id);const m=S.allMatches.find(x=>x.id===id),mt=myTeam();if(!m||!mt||(m.home!==mt.id&&m.away!==mt.id))return h;
  const st=m.status==='final'?null:mState(m,mt);
  const opp=m.home===mt.id?m.away:m.home,ot=team(opp),rep6=st&&(lvl(S.me)>=6||S.owner)&&ot?(()=>{const sd=standings(m.league_id).find(x=>x.id===opp),top=(ot.roster||[]).map(r=>pl(r.pid)).sort((a,b)=>b.price-a.price).slice(0,3);
    return `<div class="opp-report"><div class="ph">${ico('chart','gold')}<b>Αναφορά αντιπάλου</b><small class="muted">level 6</small></div><p class="small">${sd?`Φόρμα: ${(sd.form||[]).slice(-5).map(x=>`<i class="fm ${x}">${x==='W'?'Ν':x==='D'?'Ι':'Η'}</i>`).join('')||'—'} · γκολ ${sd.gf}:${sd.ga}`:''}${xiAvg(ot)?` · ενδεκάδα ${xiAvg(ot)}`:''}</p>${top.length?`<p class="small">Κλειδιά: ${top.map(p=>plink(p.id)).join(', ')}</p>`:''}</div>`})():'';
  const plan=m.status==='final'?'':(st.k==='league'||st.k==='pre')&&!S.owner?`<div class="mplan ms-${st.k}"><div class="ph">${ico('cal','gold')}<b>${st.k==='pre'?'Πριν από τη σεζόν':'Τον κρίνει η λίγκα'}</b></div><p class="small">${st.k==='pre'?'Οι αγώνες πρωταθλήματος ανοίγουν όταν η διοργάνωση ξεκινήσει τη σεζόν.':st.lab+'. Σκορ δηλώνεται μόνο με σύλλογο που έχει manager· '+(cfg().forfeitMode==='walkover'?'ο αγώνας κατακυρώνεται 3-0 υπέρ σου.':'ο αγώνας κρίνεται με προσομοίωση από τα ρόστερ.')}</p></div>`:`<div class="mplan"><div class="ph">${ico('cal','gold')}<b>Κανόνισε τον αγώνα</b></div><ol class="small"><li>Συμφωνήστε ώρα: ${m.tagreed&&!tStale(m)?`<b>${fmtDT(m.tagreed)}</b> ✓`:'στείλε μία ώρα ή αποδέξου την πρόταση του αντιπάλου.'}</li><li>Παίξτε στο eFootball (φιλικός αγώνας με τον αντίπαλο) με τα ρόστερ της EFEL.</li><li>Ένας από τους δύο δηλώνει το σκορ με screenshot· ο άλλος το επιβεβαιώνει.</li></ol><div class="row" style="gap:6px">${timeUI(m,mt)}<button class="pbtn sm" data-act="gomd" data-id="${m.id}">Δήλωση σκορ ${ico('chev')}</button></div></div>`;
  const cp=['final','reported','disputed'].includes(m.status)&&!m.sim?`<div class="row" style="justify-content:flex-end;margin-top:8px"><button class="ghost" data-act="cpNew" data-id="m|${m.id}">Ένσταση για παράβαση κανονισμού</button></div>`:'';
  return h.replace(/<\/div>\s*$/,rep6+plan+cp+'</div>')}}

{const base=mapNews;mapNews=function(n){if(n.type!=='friendly')return base(n);const p=n.payload||{};return {type:'friendly',ts:Date.parse(n.ts),league:sid(n.league_id),home:sid(p.home),away:sid(p.away),hg:p.hg,ag:p.ag,pay:p.pay}}}
async function loadExtras(user){if(!sb)return;
  const own=myTeam();
  const [fr,cp,relations,pending]=await Promise.all([sb.from('friendlies').select('*').order('id',{ascending:false}).limit(200),sb.from('complaints').select('*').order('id',{ascending:false}).limit(100),sb.from('efel_friendly_relationships').select('*'),own?sb.from('friendlies').select('*').or(`home.eq.${+own.id},away.eq.${+own.id}`).in('status',['scheduled','proposed','reported','disputed']):{data:[]}]);
  if(S.me!==user)return;
  S.relationships=relations.error?null:relations.data;
  S.friendlies=[...new Map([...(fr.data||[]),...(pending.data||[])].map(row=>[row.id,row])).values()].map(f=>({...f,home:sid(f.home),away:sid(f.away),proposed_by:sid(f.proposed_by),reported_by:sid(f.reported_by)}));
  S.complaints=(cp.data||[]).map(k=>({...k,by_club:sid(k.by_club),against_club:sid(k.against_club),match_id:sid(k.match_id)}))}
{const base=A.help;A.help=function(k,el){if(k!=='complaints')return base.call(this,k,el);openM(`<div class="box"><div class="bh">Ενστάσεις και αποδεικτικά</div>${RULE_COMPLAINTS}</div>`)}}
const RULE_COMPLAINTS=`<ul><li>Όποιος κάνει ένσταση για παράβαση κανονισμού (π.χ. χρήση smart assist ή οτιδήποτε κακόβουλο) <b>οφείλει να υποστηρίξει τους ισχυρισμούς του με υλικό</b>: καταγραφή αγώνα, live link, screenshot.</li><li>Η διοργάνωση εξετάζει τα στοιχεία. Αν η κρίση γέρνει εις βάρος του κατηγορούμενου και εκείνος <b>δεν έχει υλικό για να αποδείξει το αντίθετο</b> (π.χ. καταγραφή όπου φαίνεται ότι μπήκε στον αγώνα με το smart assist κλειστό), η απόφαση βγαίνει υπέρ του παίκτη που έκανε την ένσταση.</li><li>Κατηγορίες και υπερασπίσεις μόνο με τη βαρύτητα του λόγου σας <b>δεν λαμβάνονται υπόψη</b>, βάσει πρωτοκόλλου. Οφείλετε να μπορείτε να υπερασπιστείτε τον εαυτό σας με αποδεικτικά στοιχεία: κρατάτε καταγραφή ή screenshot από τους αγώνες σας.</li><li>Η ένσταση υποβάλλεται από την καρτέλα του αγώνα ή του φιλικού («Ένσταση»), με τουλάχιστον έναν σύνδεσμο https. Ο κατηγορούμενος απαντά από τη σελίδα Αγώνες. Τελική απόφαση έχει η διοργάνωση.</li></ul>`;

/* ================= v6 (26/11): συμμετοχές, κυρώσεις, κίνητρα για φιλικά ================= */
const appsOf=pid=>S.apps?.[pid]||{starts:0,bench:0,fr:0,frb:0};
{const base=loadExtras;loadExtras=async function(user){await base(user);if(!sb||S.me!==user)return;
  const sn=cfg().seasonNo||1;
  const [ap,sa]=await Promise.all([sb.from('efel_player_apps').select('player_id,club_id,starts,bench,fr_starts,fr_bench').eq('season_no',sn),sb.from('sanctions').select('*').order('id',{ascending:false}).limit(100)]);
  if(S.me!==user)return;const M={};
  for(const r of ap.data||[]){const k=spid(r.player_id),x=M[k]||(M[k]={starts:0,bench:0,fr:0,frb:0});x.starts+=+r.starts;x.bench+=+r.bench;x.fr+=+r.fr_starts;x.frb+=+r.fr_bench}
  S.apps=M;S.sanctions=(sa.data||[]).map(s=>({...s,club_id:sid(s.club_id)}))}}
/* στοιχεία παίκτη: συμμετοχές */
{const base=playerHTML;playerHTML=function(pid){const h=base(pid),a=appsOf(pid);
  return h.replace('<div class="kv">',`<div class="apps-row"><div><b>${a.starts}</b><span>βασικός</span></div><div><b>${a.bench}</b><span>πάγκος</span></div><div><b>${a.fr}</b><span>φιλικά</span></div><div><b>${a.starts+a.bench+a.fr+a.frb}</b><span>σύνολο</span></div><small>Συμμετοχές σεζόν ${cfg().seasonNo||1} στην EFEL</small></div><div class="kv">`)}}
/* λίστα ρόστερ: συμμετοχές δίπλα στο OVR */
{const base=squadRow;squadRow=function(mt,p,num,kind){const a=appsOf(p.id);return base(mt,p,num,kind).replace('<span class="sqo">',`<span class="sqa" title="Συμμετοχές ως βασικός">${a.starts}</span><span class="sqo">`)}}
function clubStats(mt){const ros=(mt.roster||[]).map(r=>({p:pl(r.pid),a:appsOf(r.pid)})).sort((x,y)=>y.a.starts-x.a.starts||y.a.bench-x.a.bench||y.p.ovr-x.p.ovr);
  return `<p class="small muted">Οι συμμετοχές καταγράφονται αυτόματα με την <b>αποθηκευμένη ενδεκάδα και τον πάγκο</b> τη στιγμή που επιβεβαιώνεται κάθε αγώνας ή φιλικό. Αποθήκευε την ενδεκάδα πριν παίξεις.</p>
   <div class="stt"><table class="st"><thead><tr><th></th><th>Παίκτης</th><th class="num" title="Βασικός σε αγώνα λίγκας">Β</th><th class="num" title="Στον πάγκο σε αγώνα λίγκας">Π</th><th class="num" title="Φιλικά (βασικός)">Φ</th><th class="num">Σύν.</th></tr></thead><tbody>
   ${ros.map(({p,a})=>`<tr class="zm"><td><span class="pos ${grp(p.pos)}">${esc(p.pos)}</span></td><td class="n">${plink(p.id)}</td><td class="num"><b>${a.starts}</b></td><td class="num">${a.bench}</td><td class="num">${a.fr}</td><td class="num">${a.starts+a.bench+a.fr+a.frb}</td></tr>`).join('')}</tbody></table></div>`}
/* κυρώσεις */
const SKIND={warning:'Προειδοποίηση',fine:'Πρόστιμο',expel:'Απομάκρυνση από τη λίγκα',ban:'Απομάκρυνση και μόνιμος αποκλεισμός'};
Object.assign(A,{
  cpDecide(v){const [id,up]=v.split('|'),k=(S.complaints||[]).find(x=>String(x.id)===id);
    openM(`<div class="box"><div class="bh">${up==='1'?'Δεκτή ένσταση':'Απόρριψη ένστασης'}</div>
     <label class="small">Αιτιολόγηση (τη βλέπουν και οι δύο σύλλογοι)<textarea id="cx_t" rows="3"></textarea></label>
     ${up==='1'&&k?`<div class="small" style="margin-top:10px"><b>Κύρωση στην ${tname(k.against_club)}</b></div><div class="sanc">${[['none','Καμία (μόνο απόφαση)'],['warning','Προειδοποίηση'],['fine','Χρηματικό πρόστιμο'],['expel','Απομάκρυνση από τη λίγκα'],['ban','Απομάκρυνση και μόνιμος αποκλεισμός']].map(([k2,l],i)=>`<label><input type="radio" name="cx_k" value="${k2}" ${i?'':'checked'}> ${l}</label>`).join('')}</div><label class="small">Ποσό προστίμου (€)${euroInput('cx_a',0)}</label><p class="small muted">Η απομάκρυνση αφήνει τον σύλλογο χωρίς manager. Ο αποκλεισμός εμποδίζει τον λογαριασμό να αναλάβει σύλλογο σε όλες τις επόμενες διοργανώσεις (αναιρείται μόνο από τη διοργάνωση). Οι κυρώσεις φαίνονται στα νέα της λίγκας.</p>`:''}
     <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="ghost" data-act="closeM">Άκυρο</button><button class="pbtn" data-act="cpDecideDo" data-id="${id}|${up}">Οριστικό</button></div></div>`)},
  async cpDecideDo(v){const [id,up]=v.split('|'),t=$('#cx_t').value,kind=document.querySelector('input[name=cx_k]:checked')?.value||'none',amt=kind==='fine'?readEuros('cx_a'):0,k=(S.complaints||[]).find(x=>String(x.id)===id);
    if(amt===null)return;if(kind==='fine'&&!amt)return toast('Βάλε ποσό προστίμου');
    if((kind==='expel'||kind==='ban')&&!confirm(`${SKIND[kind]} για τον manager της ${team(k.against_club)?.name||''}. Σίγουρα;`))return;
    closeM();await w(async()=>{await rpc('efel_admin_complaint',{p_id:+id,p_upheld:up==='1',p_note:t});if(up==='1'&&kind!=='none')await rpc('efel_admin_sanction',{p_club:+k.against_club,p_kind:kind,p_amount:amt/EUR_PER_UNIT,p_note:t,p_complaint:+id})},'Η απόφαση καταχωρήθηκε')},
  async frCfg(){const fee=readEuros('fc_fee'),win=readEuros('fc_win');if(fee===null||win===null)return;const g=id=>Math.max(0,Math.round(+$('#'+id).value||0));
    const ex={};for(const id of ['fc_fb','fc_f10','fc_fmax','fc_bb'])if($('#'+id)){const v=readEuros(id);if(v===null)return;ex[id]=v/EUR_PER_UNIT}
    await w(async()=>{for(const [k,id] of [['friendly_fee','fc_fee'],['friendly_win','fc_win'],['friendly_half_max','fc_wk'],['friendly_pair_half_max','fc_pair']])await rpc('efel_set_config',{p_key:k,p_value:id==='fc_fee'?fee/EUR_PER_UNIT:id==='fc_win'?win/EUR_PER_UNIT:g(id)});
      for(const [k,id] of [['fan_gate_base','fc_fb'],['fan_gate_per10','fc_f10'],['fan_gate_max','fc_fmax'],['board_bonus','fc_bb']])if(id in ex)await rpc('efel_set_config',{p_key:k,p_value:ex[id]})},'Οι ρυθμίσεις των φιλικών αποθηκεύτηκαν')},
  async unban(uid){await w(()=>rpc('efel_admin_unban',{p_user:uid}),'Ο αποκλεισμός αναιρέθηκε')}
});
{const base=complaintsHTML;complaintsHTML=function(){let h=base();const L=S.sanctions||[];if(!L.length)return h;
  const list=`<div class="small muted" style="margin:10px 0 4px">Κυρώσεις</div>${L.slice(0,12).map(s=>`<div class="sanc-row"><span class="tag n">${SKIND[s.kind]}</span> ${tname(s.club_id)}${s.amount?` · −${exactMoney(s.amount)}`:''}<span class="small muted"> · ${new Date(s.created_at).toLocaleDateString('el-GR')}</span>${s.note?`<div class="small">${esc(s.note)}</div>`:''}${S.owner&&s.kind==='ban'&&s.user_id?`<button class="ghost" style="min-height:32px" data-act="unban" data-id="${esc(s.user_id)}">Αναίρεση αποκλεισμού</button>`:''}</div>`).join('')}`;
  return h?h.replace(/<\/section>\s*$/,list+'</section>'):`<section class="pnl cps"><div class="ph"><b>Κυρώσεις</b></div>${list}</section>`}}
{const base=mapNews;mapNews=function(n){if(n.type!=='sanction')return base(n);const p=n.payload||{};return {type:'sanction',ts:Date.parse(n.ts),tid:sid(p.club),kind:p.kind,amount:p.amount}}}
{const base=newsLine;newsLine=function(n){if(n.type!=='sanction')return base(n);return {tag:'<span class="tag n">Κύρωση</span>',h:`${SKIND[n.kind]||'Κύρωση'}: ${tname(n.tid)}${n.amount?` (−${exactMoney(n.amount)})`:''}`,b:'Απόφαση της διοργάνωσης μετά από ένσταση με αποδεικτικά.'}}}
NTAG.sanction='Κύρωση';NBG.sanction='paper';
/* φιλικά: πόσα πληρωμένα σου μένουν σε αυτό το μισό της σεζόν (όριο ανά μισό, όχι ανά εβδομάδα) */
const frHalf=()=>+(S.sched?.half)||1;
function frUsed(mt,k){if(!mt)return 0;const a=k==='season'?'paid_a_season':'paid_a_half',b=k==='season'?'paid_b_season':'paid_b_half';
  return (S.relationships||[]).reduce((sum,r)=>sum+(String(r.club_a)===mt.id?+r[a]||0:String(r.club_b)===mt.id?+r[b]||0:0),0)}
function frLeft(mt){
  if(!mt)return 0;
  const lv=lvl(S.me)>=4?1:0;
  return Math.max(0,(cfg().frWeek??7)+lv-frUsed(mt,'half'));
}
{const base=friendliesHTML;friendliesHTML=function(){let h=base();const mt=myTeam(),c=cfg();if(!mt)return h;
  const left=frLeft(mt),max=(c.frFee??1500)+(c.frWin??500),opp=S.all.filter(t=>t.id!==mt.id&&t.manager&&!t.is_auto);
  const bar=`<div class="frbonus"><div><b>${left?`Σου μένουν ${left} πληρωμένα φιλικά σε αυτό το μισό της σεζόν`:'Συμπλήρωσες τα πληρωμένα φιλικά αυτού του μισού'}</b><span>${left?`έως +${exactMoney(left*max)} για τον σύλλογό σου`:`Μπορείς να παίξεις κι άλλα, χωρίς έσοδα. ${frHalf()===1?'Νέα πληρωμένα μετά τη μεταγραφική μεσοπεριόδου.':'Νέα πληρωμένα την επόμενη σεζόν.'}`}</span></div></div>
   ${opp.length?`<div class="frquick">${opp.map(t=>`<button class="frq" data-act="frNew" data-id="${esc(t.id)}">${crest(t,26)}<span>${esc(t.name)}</span><small>${esc(S.names[t.manager]||'')}</small></button>`).join('')}</div>`:''}`;
  return h.replace('<div class="friendly-help">',bar+'<div class="friendly-help">')}}
/* «Το επόμενο βήμα σου»: όταν δεν εκκρεμεί τίποτα, πρόταση για φιλικό */
{const base=nextStepCard;nextStepCard=function(mt){if(myTodoItems(mt).length)return base(mt);const left=frLeft(mt),opp=S.all.some(t=>t.id!==mt.id&&t.manager&&!t.is_auto);
  if(!left||!opp)return base(mt);const c=cfg();
  return `<section class="pnl ns"><div class="ph">${ico('clip')}<b>Το επόμενο βήμα σου</b></div>${goTo('#matches',`${ico('clip')}<span class="ns-t"><b>Παίξε ένα φιλικό</b><small>έως +${exactMoney((c.frFee??1500)+(c.frWin??500))} για τον σύλλογό σου</small></span><span class="home-cta">Δες τα φιλικά</span>`,'ns-row')}</section>`}}
/* Διαχείριση: ποσά και όρια φιλικών */
{const base=vAdmin;vAdmin=function(){const c=cfg();return base()+`<section class="card"><h2>Φιλικά: έσοδα και όρια</h2><p class="small muted">Τα φιλικά πληρώνονται όταν ο αντίπαλος επιβεβαιώσει το σκορ. Άλλαξε τα ποσά όποτε θέλεις· ισχύουν από το επόμενο φιλικό.</p>
  <div class="fgrid"><label class="small">Συμμετοχή (€ σε κάθε σύλλογο)${euroInput('fc_fee',c.frFee??1500)}</label><label class="small">Μπόνους νίκης (€, μισό σε ισοπαλία)${euroInput('fc_win',c.frWin??500)}</label><label class="small">Πληρωμένα φιλικά ανά σύλλογο / μισό σεζόν<input id="fc_wk" type="number" min="0" max="14" value="${c.frWeek??7}"></label><label class="small">Πληρωμένα ανά ζευγάρι / μισό σεζόν<input id="fc_pair" type="number" min="0" max="7" value="${c.frPair??1}"></label>
  <label class="small">Εισιτήρια και φανέλες: βάση (€ ανά φιλικό)${euroInput('fc_fb',c.fanBase||0)}</label><label class="small">+ ανά 10 φιλάθλους (€)${euroInput('fc_f10',c.fanPer10||0)}</label><label class="small">Ανώτατο ανά φιλικό (€)${euroInput('fc_fmax',c.fanMax||0)}</label><label class="small">Πριμ στόχου διοίκησης (€, τέλος σεζόν)${euroInput('fc_bb',c.boardBonus||0)}</label></div>
  <div class="row" style="justify-content:flex-end;margin-top:10px"><button data-act="frCfg">Αποθήκευση</button></div></section>`}}
/* ================= v7 (26/11 βράδυ): μετά τη δοκιμαστική σεζόν ================= */
const isOverdue=m=>cfg().reportDays>0&&cfg().phase==='season'&&m.status!=='final'&&Date.now()>mdDate(m.md).getTime()+cfg().reportDays*DAYMS;
/* διπλά ονόματα στον κατάλογο: θέση και OVR δίπλα στο όνομα */
function dupTag(pid){if(!S._dup||S._dupN!==S.cat.length){const by={};for(const p of S.cat)(by[p.name]=by[p.name]||[]).push(p);S._dup={};
  for(const k in by)if(by[k].length>1){const L=by[k].sort((a,b)=>b.ovr-a.ovr||a.id.localeCompare(b.id)),seen={};for(const p of L){const kk=p.pos+p.ovr;seen[kk]=(seen[kk]||0)+1;S._dup[p.id]=`${p.pos} ${p.efhubBase??p.ovr}${seen[kk]>1?' · κάρτα '+seen[kk]:''}`}}S._dupN=S.cat.length}
  const t=S._dup[pid];return t?` <small class="dupt">(${esc(t)})</small>`:''}
/* κρυφές προσφορές: τι θα γίνει αν τις κερδίσεις όλες */
function bidSim(mt,mb){const bad=new Set();if(!mt||!mb.length)return {bad,html:''};let bud=mt.budget,n=(mt.roster||[]).length;const rt=cfg().reserveTo||SQT;
  for(const b of [...mb].sort((a,c)=>c.amt-a.amt)){const need=Math.max(0,rt-n-1)*MINP;if(bud-b.amt<need){bad.add(b.pid);continue}bud-=b.amt;n++}
  return {bad,html:`<div class="bidsim ${bad.size?'warn':'ok'}">${bad.size?'⚠':'✓'} Αν κερδίσεις ${bad.size?'όσες χωράνε':'όλες'}: μένεις με <b>${exactMoney(bud)}</b> και <b>${n}</b> παίκτες.${bad.size?` <b>${bad.size} ${bad.size>1?'προσφορές δεν θα μετρήσουν':'προσφορά δεν θα μετρήσει'}</b>, γιατί πρέπει να μένουν ${exactMoney(MINP)} για κάθε κενή θέση ως τους ${rt}. Μείωσε ποσά ή βγάλε μία.`:''}</div>`}}
/* φιλικά: ενεργά και τα 5 τελευταία */
function frList(mine,mt){const act=mine.filter(f=>!['final','declined','cancelled'].includes(f.status)),done=mine.filter(f=>!act.includes(f)).sort((a,b)=>Date.parse(b.updated_at||0)-Date.parse(a.updated_at||0)),k=S.frAll?done.length:5;
  return act.map(f=>friendlyRow(f,mt)).join('')+(done.length?`<div class="small muted" style="margin:10px 0 4px">Ολοκληρωμένα (${done.length})</div>`:'')+done.slice(0,k).map(f=>friendlyRow(f,mt)).join('')+(done.length>5?`<button class="ghost" data-act="frAll">${S.frAll?'Λιγότερα':'Όλα τα φιλικά ('+done.length+')'}</button>`:'')}
A.frAll=()=>{S.frAll=!S.frAll;render(true)};
/* header: τα ελεύθερα GP με ετικέτα */
{const base=renderHeader;renderHeader=function(){base();const mt=myTeam(),el=$('#gpchip');if(el&&mt){el.innerHTML=`<small class="gpl">Ελεύθερα</small>${euroLabel(S.fin?.free??mt.budget)}`;el.parentElement.title='Διαθέσιμα χρήματα: ό,τι μένει μετά από προσφορές, προτάσεις και απόθεμα ρόστερ. Πάτα για ανάλυση.'}}}
/* αποκάλυψη γύρου: όχι για άδειο γύρο */
{const base=momentsCheck;momentsCheck=function(){const r=S.news.find(n=>n.type==='round');if(r&&!(r.items||[]).length&&!(r.rej||[]).length&&r.ts>LS.get('seenRound_'+S.me,0))LS.set('seenRound_'+S.me,r.ts);return base()}}
/* ζώνες ρόστερ σε σχέση με το ελάχιστο */
function zoneShort(mt){const mz=cfg().minZone;if(!mz||!mt||mt.guest)return [];const c={GK:0,DEF:0,MID:0,FWD:0};for(const r of mt.roster||[])c[grp(pl(r.pid).pos)]++;
  for(const o of S.offers.filter(o=>o.status==='agreed')){if(o.to===mt.id)c[grp(pl(o.pid).pos)]--;if(o.from===mt.id)c[grp(pl(o.pid).pos)]++}
  return Object.keys(mz).filter(g=>c[g]<mz[g]).map(g=>({g,have:c[g],need:mz[g]}))}
/* «Το επόμενο βήμα σου»: εκπρόθεσμοι, κατακυρώσεις, προσυμφωνίες, ενδεκάδα, ελάχιστο ρόστερ */
{const base=myTodoItems;myTodoItems=function(mt){const L=base(mt),B='style="min-height:34px;padding:0 10px"',c=cfg();
  for(const m of S.allMatches.filter(m=>(m.home===mt.id||m.away===mt.id)&&m.status!=='final'&&isOverdue(m))){const opp=m.home===mt.id?m.away:m.home;
    L.unshift({t:`Εκπρόθεσμος: ${m.md}η αγωνιστική`,s:`Με ${esc(team(opp)?.name||'')} · η προθεσμία ήταν ${fmtD(new Date(mdDate(m.md).getTime()+(c.reportDays||4)*DAYMS))}`,a:`data-act="gomd" data-id="${m.id}"`,
      row:officeAlert('cal','Εκπρόθεσμος αγώνας',`${tname(opp)} · δήλωση σκορ`,`data-act="gomd" data-id="${m.id}"`,{warning:true})})}
  {const m=c.phase!=='season'?null:S.allMatches.filter(m=>(m.home===mt.id||m.away===mt.id)&&m.status!=='final').sort((a,b)=>a.md-b.md).find(m=>{const o=team(m.home===mt.id?m.away:m.home);return o&&!o.is_auto&&!o.manager});
   if(m){const opp=m.home===mt.id?m.away:m.home,d=new Date(mdDate(m.md).getTime()+((c.forfeitDays||3)+1)*DAYMS);
    L.push({t:`Ο αντίπαλος της ${m.md}ης δεν έχει manager`,s:`Αν δεν βρεθεί ως ${fmtD(d)}, ${c.forfeitMode==='walkover'?'κατακύρωση 3-0 υπέρ σου':'ο αγώνας προσομοιώνεται από τα ρόστερ'}`,a:`data-act="gomd" data-id="${m.id}"`,
      row:officeAlert('managerOff',tname(opp),`Χωρίς manager · ${c.forfeitMode==='walkover'?'κατακύρωση':'προσομοίωση'} από ${fmtD(d)}`,`data-act="gomd" data-id="${m.id}"`,{club:team(opp)})})}}
  const out=S.offers.filter(o=>o.status==='agreed'&&o.to===mt.id);
  if(out.length){const w=nextWindow();L.push({t:`${out.length} ${out.length>1?'παίκτες φεύγουν':'παίκτης φεύγει'} στο άνοιγμα της μεταγραφικής`,s:`${out.slice(0,3).map(o=>esc(pl(o.pid).name)).join(', ')}${out.length>3?'…':''}${w&&!w.open?' · '+w.txt:''}`,a:'#transfers',
    row:officeAlert('swap','Προσυμφωνίες',`Αποχώρηση στο άνοιγμα · ${out.map(o=>esc(pl(o.pid).name)).join(', ')}`,'#transfers',{count:out.length})})}
  for(const z of zoneShort(mt))L.push({t:`Λίγοι ${GNAME[z.g].toLowerCase()}: ${z.have}/${z.need}`,s:c.squadMin?'Χωρίς αυτούς δεν δηλώνεις σκορ πρωταθλήματος ούτε πουλάς σε αυτή τη θέση· τα φιλικά παίζονται κανονικά':'Το ελάχιστο ρόστερ μπλοκάρει πωλήσεις σε αυτή τη ζώνη',a:c.squadMin?'data-act="emGo"':'#transfers',
    row:officeAlert('shirt',GNAME[z.g],`${z.have} από ${z.need} απαιτούμενους · ${c.squadMin?'σκορ πρωταθλήματος και πωλήσεις':'πωλήσεις'} σε αναμονή · τα φιλικά παίζονται`,c.squadMin?'data-act="emGo"':'#transfers',{warning:true})});
  if(c.phase==='season'&&!(mt.lineup?.xi||[]).filter(Boolean).length&&(mt.roster||[]).length>=11)L.push({t:'Αποθήκευσε την ενδεκάδα σου',s:'Οι συμμετοχές μετρούν από την αποθηκευμένη ενδεκάδα',a:'#squad',
    row:officeAlert('pitch','Ενδεκάδα','Αποθήκευσε σχηματισμό για τις συμμετοχές','#squad')});
  return L}}
/* τέλος σεζόν: ανασκόπηση στο Γραφείο */
function seasonRecap(mt){const c=cfg(),sn=(c.seasonNo||1)-1;if(!mt||sn<1)return '';if(c.phase!=='offseason'&&S.allMatches.some(m=>m.status==='final'&&(m.home===mt.id||m.away===mt.id)))return '';
  const A=(S.archive||[]).filter(a=>a.season_no===sn);if(!A.length)return '';const me=A.find(a=>sid(a.club_id)===mt.id);const lg=me?sid(me.league_id):S.leagues.find(l=>l.kind==='human')?.id;
  const T=A.filter(a=>sid(a.league_id)===lg).sort((a,b)=>a.position-b.position),ch=T[0];
  const medal=i=>i<3?`<img src="m${i+1}.jpg" alt="${i+1}" width="22" height="22">`:`<b>${i+1}</b>`;
  return `<section class="pnl recap"><div class="ph">${ico('star','gold')}<b>Σεζόν ${sn}: τελικός απολογισμός</b></div>
   <div class="rc-top">${ch?`<div class="rc-ch">${crest(team(sid(ch.club_id)),64)}<div><small>Πρωταθλήτρια ${esc(leagueName(lg))}</small><b>${tname(sid(ch.club_id))}</b><span>${ch.points} βαθμοί · ${ch.w}-${ch.d}-${ch.l}</span></div></div>`:''}
   ${me?`<div class="rc-me"><small>${esc(mt.name)}</small><b>${me.position===1?'🏆 Πρωταθλητές!':me.position+'η θέση'}</b><span>${me.points} β · ${me.w}Ν ${me.d}Ι ${me.l}Η · γκολ ${me.gf}-${me.ga}</span><span>Έπαθλο θέσης <b>${exactMoney(me.prize)}</b></span></div>`:''}</div>
   <table class="rc-t"><tbody>${T.map((a,i)=>`<tr class="${sid(a.club_id)===mt.id?'me':''}"><td>${medal(i)}</td><td>${crest(team(sid(a.club_id)),18)} ${tname(sid(a.club_id))}</td><td class="num">${a.w}-${a.d}-${a.l}</td><td class="num">${a.gf-a.ga>0?'+':''}${a.gf-a.ga}</td><td class="num pts">${a.points}</td><td class="num small">${exactMoney(a.prize)}</td></tr>`).join('')}</tbody></table>
   <p class="small muted">${c.phase==='offseason'?'Η νέα σεζόν ξεκινά μόλις τη στήσει η διοργάνωση. Έλεγξε τα συμβόλαια που λήγουν.':''}</p></section>`}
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
      cell.insertAdjacentHTML('beforeend','<small class="cal-availability" aria-label="Δηλωμένη διαθεσιμότητα">● <span>Διαθέσιμοι</span></small>');
      cell.setAttribute('aria-label',cell.getAttribute('aria-label')+' · Διαθεσιμότητα');
    }
  }
}
function localDay(value){
  const d=new Date(value);
  return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
function readFutureTime(id){
  const field=document.getElementById(id), stamp=Date.parse(field.value);
  if(!Number.isFinite(stamp)||stamp<=Date.now()){toast('Διάλεξε μελλοντική ημέρα και ώρα');field.focus();return null}
  return new Date(stamp).toISOString();
}
async function submitCalendar(save,notice){
  const panel=$('#mb').firstElementChild;
  try{
    await save();
    if(panel===$('#mb').firstElementChild&&!$('#ov').hidden)closeM();
    toast(notice);
    await loadAll();
  }catch(error){toast(error.message||'Η αποστολή απέτυχε. Δοκίμασε ξανά.')}
}
function leagueTimeForm(id,date){
  const match=S.allMatches.find(m=>m.id===id),mt=myTeam();
  if(!mt||!match||match.status!=='open'||![match.home,match.away].includes(mt.id))return;
  const opp=team(match.home===mt.id?match.away:match.home);
  openM(`<div class="box planner"><div class="bh">Πρόταση ώρας<small>${esc(opp?.name||'')} · ${match.md}η αγωνιστική</small></div>
    <label>Ημέρα και ώρα<input type="datetime-local" id="league-time" value="${date?esc(date)+'T21:00':''}"></label>
    <label>Ιδιωτικό μήνυμα (προαιρετικό)<input id="league-note" maxlength="500"></label>
    <button data-act="sendSlots" data-id="${esc(id)}">Αποστολή πρότασης</button></div>`);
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
  return `<button class="${trigger?'fan-trigger':'help-trigger'}${iconOnly?' day-help icon-help':''}" type="button" popovertarget="${id}" aria-label="${label}">${iconOnly?'ⓘ':trigger||label+' ⓘ'}</button>
    <aside id="${id}" class="office-bubble" popover="auto" aria-label="${label}"><header><b>${label}</b><button type="button" popovertarget="${id}" popovertargetaction="hide" aria-label="Κλείσιμο επεξήγησης">×</button></header>${body}</aside>`;
}
function friendlyProgress(mt){
  if(!Array.isArray(S.relationships))return '<p class="small">Τα στοιχεία φιλάθλων δεν είναι διαθέσιμα.</p>';
  const pairs=S.relationships.filter(r=>[String(r.club_a),String(r.club_b)].includes(mt.id));
  const total=pairs.reduce((n,r)=>n+r.played,0),next=10*(1+Math.floor(total/10));
  const variety=pairs.length>=5?'Πρεσβευτές της λίγκας':pairs.length>=3?'Ανοιχτοί ορίζοντες':'';
  const rows=pairs.sort((a,b)=>b.played-a.played).map(r=>{
    const opponent=String(r.club_a)===mt.id?r.club_b:r.club_a;
    const badge=r.played>=30?'Αδελφοποιημένοι σύλλογοι':r.played>=10?'Φιλικά σωματεία':r.played>=5?'Γνώριμοι σύλλογοι':'';
    return `<li>${tname(String(opponent))} · ${r.played} φιλικά${badge?' · '+badge:''}</li>`;
  });
  const trigger=`${ico('fans')}<strong>Φίλαθλοι</strong><b>${total}</b><span class="fan-meter" aria-hidden="true"><i style="width:${100*total/next}%"></i></span><span aria-hidden="true">ⓘ</span>`;
  const c=cfg(),gNow=fanGate(total+1);const body=`<p>Κάθε επιβεβαιωμένο φιλικό προσθέτει έναν φίλαθλο, ακόμη και μετά το όριο πληρωμών.</p>${c.fanMax?`<p><b>Εισιτήρια και φανέλες:</b> κάθε φιλικό (πληρωμένο ή όχι) φέρνει ${exactMoney(c.fanBase)} + ${exactMoney(c.fanPer10)} ανά 10 φιλάθλους, έως ${exactMoney(c.fanMax)}. Στο επόμενο φιλικό σου: <b>+${exactMoney(gNow)}</b>.</p>`:''}
    <p><b>${total} φίλαθλοι · ${pairs.length} διαφορετικοί αντίπαλοι</b>${variety?' · '+variety:''}</p>
    ${rows.length?'<ul>'+rows.join('')+'</ul>':''}<p>Σχέσεις συλλόγων στα 5, 10 και 30 φιλικά. Διακρίσεις στους 3 και 5 διαφορετικούς αντιπάλους.</p>`;
  return `<div class="supporter-panel">${helpBubble('Φίλαθλοι · '+total,body,trigger)}</div>`;
}
async function calendarDay(day){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return;
  const mt=myTeam(), future=day>=localDay(Date.now()),md=S.matches.find(m=>isoD(mdDate(m.md))===day)?.md;
  const matches=mt?S.allMatches.filter(m=>m.status==='open'&&[m.home,m.away].includes(mt.id)):[];
  const bookings=calendarBookings(day,mt);
  const entries=bookings.map(({record,time,friendly,agreed})=>{
    const opponent=record.home===mt.id?record.away:record.home,club=team(opponent);
    const clock=new Date(time).toLocaleTimeString('el-GR',{hour:'2-digit',minute:'2-digit'});
    return `<article class="day-booking">${crest(club,38)}<div class="day-booking-main"><strong>${tname(opponent)}</strong><span>${friendly?'Φιλικό':'Πρωτάθλημα'} · ${esc(clock)}</span></div><div class="day-booking-end"><span class="day-status ${agreed?'confirmed':''}">${agreed?'Συμφωνήθηκε':'Πρόταση'}</span><button class="ghost" data-act="${friendly?'friendlyDetail':'mcard'}" data-id="${esc(record.id)}">Προβολή</button></div></article>`;
  }).join('');
  const availabilityHelp=helpBubble('Διαθεσιμότητες','<p>Δήλωσε πότε μπορείς να παίξεις. Οι άλλοι managers βλέπουν το διάστημα και μπορούν να σου στείλουν πρόσκληση για φιλικό.</p>',null,true);
  openM(`<div class="box planner calendar-day-dialog"><div class="bh">${fmtD(new Date(day+'T12:00:00Z'))}</div>
    <section class="day-section"><div class="day-heading"><div><span class="day-kicker">ΤΟ ΠΡΟΓΡΑΜΜΑ ΣΟΥ</span><h3>Αγώνες ημέρας</h3></div><span class="day-count">${bookings.length}</span></div>
      <div class="day-bookings">${entries||'<p class="day-empty">Δεν έχεις αγώνες ή προτάσεις για αυτή την ημέρα.</p>'}</div>
      ${md?`<button class="ghost day-schedule" data-act="calday" data-id="${md}">Πρόγραμμα ${md}ης αγωνιστικής</button>`:''}</section>
    ${mt&&future?`<section class="day-section day-actions"><div class="day-heading"><div><span class="day-kicker">ΠΑΙΞΕ ΜΑΖΙ</span><h3>Κανόνισε παιχνίδι</h3></div></div>
      <button class="day-primary" data-act="calendarFriendly" data-id="${day}"><span aria-hidden="true">＋</span> Νέο φιλικό</button>
      ${matches.length?`<details class="day-disclosure"><summary>Πρότεινε ώρα για αγώνα πρωταθλήματος</summary><div class="day-disclosure-content"><label>Εκκρεμής αγώνας<select id="calendar-match">${matches.map(m=>`<option value="${m.id}">${m.md}η · ${tname(m.home===mt.id?m.away:m.home)}</option>`).join('')}</select></label><button class="ghost" data-act="calendarLeague" data-id="${day}">Επιλογή ώρας</button></div></details>`:''}</section>`:''}
    <section class="day-section"><div class="day-heading"><div><span class="day-kicker">ΒΡΕΣ ΑΝΤΙΠΑΛΟ</span><h3>Διαθεσιμότητες</h3></div>${availabilityHelp}</div><div id="availability-list" aria-live="polite" class="day-availability">Φόρτωση…</div>
    ${mt&&future?`<details class="day-disclosure day-own-availability"><summary>Δήλωσε πότε είσαι διαθέσιμος</summary><div class="day-disclosure-content"><div class="availability-times"><label>Από<input type="time" id="available-from" value="20:00"></label><label>Έως<input type="time" id="available-to" value="22:00"></label></div><button class="ghost" data-act="addAvailability" data-id="${day}">Δήλωση διαθεσιμότητας</button></div></details>`:''}</section></div>`);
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
      return `<article class="day-available">${crest(club,34)}<div class="day-available-main"><strong>${tname(String(row.club_id))}${own?' · Εσύ':''}</strong><span>${esc(fmtDT(row.starts_at))} – ${esc(localDay(row.starts_at)===localDay(row.ends_at)?time(row.ends_at):fmtDT(row.ends_at))}</span></div>
      ${own?`<button class="ghost" data-act="removeAvailability" data-id="${row.id}|${day}">Αφαίρεση</button>`:mt&&future?`<button class="ghost" data-act="calendarFriendly" data-id="${day}|${row.club_id}|${esc(row.starts_at)}">Πρόσκληση</button>`:''}</article>`;
    }).join('')||'<p class="day-empty">Κανένας διαθέσιμος ακόμη.</p>';
  }catch(error){list.textContent=error.message||'Η φόρτωση απέτυχε.'}
}
async function inbox(){
  openM('<div class="box planner manager-messages"><div class="bh">Μηνύματα managers</div><div id="manager-contacts">Φόρτωση…</div></div>');
  const target=$('#manager-contacts'),mt=myTeam();
  try{
    const {data,error}=await sb.from('manager_messages').select('sender,recipient,body').order('id',{ascending:false}).limit(100);
    if(error)throw error;
    const contacts=new Map();
    for(const m of data){const other=m.sender===S.me?m.recipient:m.sender;if(!contacts.has(other))contacts.set(other,m.body)}
    if(mt)for(const club of S.all)if(club.manager&&club.manager!==S.me&&!contacts.has(club.manager))contacts.set(club.manager,'');
    target.innerHTML=[...contacts].map(([id,last])=>`<p><button class="ghost" data-act="thread" data-id="${esc(id)}">${esc(S.names[id]||'Manager')}</button> ${esc(last.slice(0,70))}</p>`).join('')||'Καμία συζήτηση προς το παρόν.';
  }catch(error){target.textContent=error.message||'Η φόρτωση απέτυχε.'}
}
async function thread(id){
  if(!/^[a-f0-9-]{36}$/i.test(id))return;
  openM(`<div class="box planner manager-messages"><div class="bh">${esc(S.names[id]||'Manager')}<small>Ιδιωτική συνομιλία</small></div><div id="conversation" aria-live="polite">Φόρτωση…</div>
    <button class="ghost" data-act="refreshThread" data-id="${id}">Ανανέωση</button>
    ${myTeam()&&S.all.some(t=>t.manager===id)?`<label>Μήνυμα<textarea id="message-body" maxlength="1000"></textarea></label><button data-act="sendMessage" data-id="${id}">Αποστολή</button>`:''}
    <button class="ghost" data-act="inbox">Όλες οι συνομιλίες</button></div>`);
  await refreshThread(id);
}
async function refreshThread(id){
  if(!/^[a-f0-9-]{36}$/i.test(id))return;
  const target=$('#conversation');
  if(!target)return;
  try{
    const {data,error}=await sb.from('manager_messages').select('sender,body,created_at').or(`sender.eq.${id},recipient.eq.${id}`).order('id',{ascending:false}).limit(50);
    if(error)throw error;
    target.innerHTML=data.reverse().map(m=>`<p><small>${m.sender===S.me?'Εσύ':esc(S.names[id]||'Manager')} · ${fmtDT(m.created_at)}</small><br>${chatBody(m.body)}</p>`).join('')||'Στείλε το πρώτο μήνυμα.';
    target.scrollTop=target.scrollHeight;
  }catch(error){target.textContent=error.message||'Η φόρτωση απέτυχε.'}
}
Object.assign(A,{
  calendarDay,inbox,thread,refreshThread,
  calendarFriendly(v){const [day,opp,time]=v.split('|');A.frNew(opp,day);const input=$('#fr_t0');if(input&&time&&Date.parse(time)>Date.now()){const d=new Date(time);input.value=new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}},
  calendarLeague(day){leagueTimeForm($('#calendar-match').value,day)},
  friendlyDetail(id){const f=S.friendlies.find(x=>String(x.id)===id);if(f)openM(`<div class="box"><div class="bh">Φιλικό</div>${friendlyRow(f,myTeam())}</div>`)},
  async addAvailability(day){
    const start=new Date(day+'T'+$('#available-from').value),end=new Date(day+'T'+$('#available-to').value);
    if(!(start>Date.now()&&end>start))return toast('Διάλεξε μελλοντικό διάστημα μέσα στην ημέρα');
    const panel=$('#availability-list');
    const {error}=await sb.from('manager_availability').insert({club_id:+myTeam().id,starts_at:start.toISOString(),ends_at:end.toISOString()});
    if(error)return toast(error.code==='23505'?'Το διάστημα υπάρχει ήδη':error.message);
    monthAvailability=null;whoPlaysCache=null;render(true);
    if(panel.isConnected&&!$('#ov').hidden){S.modalReplace=true;await calendarDay(day)}
  },
  async removeAvailability(value){
    const [id,day]=value.split('|'),panel=$('#availability-list');
    const {error}=await sb.from('manager_availability').delete().eq('id',+id);
    if(error)return toast(error.message);
    monthAvailability=null;whoPlaysCache=null;render(true);
    if(panel.isConnected&&!$('#ov').hidden){S.modalReplace=true;await calendarDay(day)}
  },
  async sendMessage(id){
    const field=$('#message-body'),body=field.value.trim();if(!body)return toast('Γράψε ένα μήνυμα');
    const {error}=await sb.from('manager_messages').insert({recipient:id,body});
    if(error)return toast(error.message);
    if(field.isConnected){field.value='';await refreshThread(id)}
  }
});

/* ---------- «Ποιος παίζει»: διαθεσιμότητες σήμερα και αύριο (ώρα Ελλάδας) ----------
   Πηγή: ο πίνακας manager_availability που γράφει η «Δήλωση διαθεσιμότητας» του Ημερολογίου.
   Το ίδιο αποτέλεσμα (whoPlaysData) το χρησιμοποιούν το πλαίσιο του Ημερολογίου και ο Μάκης. */
const ATH='Europe/Athens';
function athParts(v){const p={};for(const x of new Intl.DateTimeFormat('en-US',{timeZone:ATH,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).formatToParts(new Date(v)))p[x.type]=x.value;return p}
const athDay=v=>{const p=athParts(v);return `${p.year}-${p.month}-${p.day}`};
const athTime=v=>{const p=athParts(v);return `${p.hour}:${p.minute}`};
const athAddDay=(day,n)=>{const [y,m,d]=day.split('-').map(Number);return new Date(Date.UTC(y,m-1,d+n)).toISOString().slice(0,10)};
/* η στιγμή (ms) που στην Αθήνα δείχνει day hh:mm, με σωστή θερινή/χειμερινή ώρα */
function athAt(day,hh=0,mm=0){const [y,m,d]=day.split('-').map(Number),want=Date.UTC(y,m-1,d,hh,mm);let g=want;
  for(let i=0;i<3;i++){const p=athParts(g),shown=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute);if(shown===want)break;g+=want-shown}return g}
const athDayLabel=day=>new Date(day+'T12:00:00Z').toLocaleDateString('el-GR',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const dtLocalValue=ms=>{const d=new Date(ms);return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,16)};
/* efel-prod318 (Billy 13/12): «θα είμαι διαθέσιμος σήμερα 21:00–23:00 και αύριο» → μέρες και ώρες για δήλωση διαθεσιμότητας.
   Καθαρή συνάρτηση. t: το κείμενο σε λατινικά χωρίς τόνους (ASTX.T). Μέρες σε ώρα Ελλάδας.
   Ώρα 1–11 χωρίς «πρωί» = απόγευμα/βράδυ (όπως παντού στον βοηθό). Τέλος πριν από την αρχή = μετά τα μεσάνυχτα. */
const AVD_DAYS=[['kiriaki','kyriaki'],['deftera','devtera'],['triti'],['tetarti'],['pempti','pebti'],['paraskevi'],['savvato','sabbato','savato']];
function availDeclareParse(t,now){
  t=String(t||'');const w=t.split(' ').filter(Boolean),today=athDay(now),dow=new Date(today+'T12:00:00Z').getUTCDay(),days=[];
  const add=d=>{if(!days.includes(d))days.push(d)};
  for(const x of w){
    if(['simera','apopse','today','tonight'].includes(x))add(today);
    else if(['avrio','tomorrow'].includes(x))add(athAddDay(today,1));
    else if(x==='methavrio')add(athAddDay(today,2));
    else{const i=AVD_DAYS.findIndex(a=>a.some(k=>x.startsWith(k)));if(i>=0)add(athAddDay(today,(i-dow+7)%7))}
    const m=x.match(/^(\d{1,2})\/(\d{1,2})$/);
    if(m&&+m[2]>=1&&+m[2]<=12&&+m[1]>=1&&+m[1]<=31){const y=+today.slice(0,4),d=`${y}-${String(m[2]).padStart(2,'0')}-${String(m[1]).padStart(2,'0')}`;add(d<today?`${y+1}${d.slice(4)}`:d)}
  }
  const am=/(^| )(proi|am)( |$)/.test(t),H='(\\d{1,2})(?:[:.](\\d{2}))?',ART='(?:(?:tis|tin|ta|stis|sti) )?';
  const hm=(h,m)=>{h=+h;m=+(m||0);return h>24||m>59||h===24&&m?null:[h,m]};
  let from=null,to=null,r;
  const PD='(?: to (?:proi|vradi|apogevma))?';
  if((r=t.match(new RegExp('(?:^| )(?:apo )?'+ART+H+PD+'(?: ?- ?| (?:eos|os|mehri|me|until|till|to) '+ART+'| )'+H+'(?= |$)')))&&(r[2]||r[4]||/-| (eos|os|mehri|me|until|till|to) /.test(r[0]))){from=hm(r[1],r[2]);to=hm(r[3],r[4])}
  else if((r=t.match(new RegExp('(?:^| )(?:apo|meta|after|from) '+ART+H+'(?= |$)'))))from=hm(r[1],r[2]);
  else if((r=t.match(new RegExp('(?:^| )(?:eos|os|mehri|until|till|prin) '+ART+H+'(?= |$)'))))to=hm(r[1],r[2]);
  else if((r=t.match(/(?:^| )(?:(?:stis|at) )?(\d{1,2})[:.](\d{2})(?= |$)/)))from=hm(r[1],r[2]);
  if(from&&from[0]===24)from=null;
  if(from&&!am&&from[0]>=1&&from[0]<=11)from[0]+=12;
  let next=false;
  if(to){if(to[0]===24){to=[0,0];next=true}
    else if(from){const a=from[0]*60+from[1];let b=to[0]*60+to[1];if(b<=a&&to[0]<=12&&b+720>a){if(to[0]===12){to=[0,0];next=true}else{to[0]+=12;b+=720}}if(b<=a)next=true}
    else if(!am&&to[0]>=1&&to[0]<=11)to[0]+=12}
  return {days,from,to,next};
}
/* από το αποτέλεσμα του availDeclareParse (ή του έξυπνου βοηθού) → διαστήματα [a,b] σε ms, χωρίς ό,τι έχει περάσει */
function availDeclareSlots(list,now){
  const out=[],soon=Math.ceil((now+60e3)/3e5)*3e5;
  for(const x of list){let a=athAt(x.day,x.from[0],x.from[1]);const b=athAt(x.next?athAddDay(x.day,1):x.day,x.to[0],x.to[1]);
    if(b<=a||b-a>864e5||b<=soon+15*6e4){out.push({...x,a,b,past:b<=soon+15*6e4,bad:b<=a||b-a>864e5});continue}
    if(a<soon)a=soon;out.push({...x,a,b})}
  return out;
}
/* Καθαρή συνάρτηση: από τις γραμμές διαθεσιμότητας → λίστες σήμερα/αύριο χωρίς τον δικό μου σύλλογο */
function whoPlaysLists(rows,now,myId){
  const today=athDay(now),tomorrow=athAddDay(today,1),mine={today:false,tomorrow:false};
  const build=(key,which)=>{const s=athAt(key),e=athAt(athAddDay(key,1)),by=new Map();
    for(const r of rows||[]){const a=Date.parse(r.starts_at),b=Date.parse(r.ends_at),cid=String(r.club_id);
      if(!(a<e&&b>s&&b>now))continue;
      if(myId&&cid===myId){mine[which]=true;continue}
      const club=team(cid);if(!club||club.is_auto)continue;
      if(!by.has(cid))by.set(cid,{cid,club,slots:[]});
      by.get(cid).slots.push({a,b,from:Math.max(a,s),to:Math.min(b,e),id:r.id})}
    const list=[...by.values()];for(const x of list)x.slots.sort((p,q)=>p.from-q.from||p.b-q.b);
    return list.sort((p,q)=>p.slots[0].from-q.slots[0].from||p.club.name.localeCompare(q.club.name))};
  return {now,today,tomorrow,lists:{today:build(today,'today'),tomorrow:build(tomorrow,'tomorrow')},mine};
}
/* «19:00 – 23:00», με σημείωση όταν το διάστημα περνά τα μεσάνυχτα */
function whoSlotLabel(slot,key,today){
  const da=athDay(slot.a),endMid=slot.b===athAt(athAddDay(key,1)),db=endMid?key:athDay(slot.b);
  const start=da<key?`από ${da===today?'απόψε':'χθες'} ${athTime(slot.a)}`:athTime(slot.a);
  return `${start} – ${endMid?'24:00':athTime(slot.b)}${db>key?' (μετά τα μεσάνυχτα)':''}`;
}
/* προτεινόμενη ώρα μέσα στο διάστημα: η αρχή του, ή το επόμενο τέταρτο αν έχει ήδη ξεκινήσει· τουλάχιστον 30' πριν το τέλος */
function whoSuggest(slots,now,after=0){
  const soon=Math.ceil((now+10*6e4)/9e5)*9e5;
  const order=[...slots.filter(s=>s.a>=s.from),...slots.filter(s=>s.a<s.from)];   // πρώτα όσα ξεκινούν μέσα στη μέρα
  for(const s of order){const t=Math.max(s.from,soon,after?Math.ceil(after/9e5)*9e5:0);if(t+30*6e4<=s.b)return t}
  return null;
}
/* ο αγώνας πρωταθλήματος με αυτόν τον σύλλογο που δεν έχει ακόμα συμφωνημένη ώρα */
function whoLeagueMatch(mt,cid){
  if(!mt)return null;
  return S.allMatches.filter(m=>m.status==='open'&&!m.tagreed&&(m.home===mt.id&&m.away===cid||m.away===mt.id&&m.home===cid)).sort((a,b)=>a.md-b.md)[0]||null;
}
let whoPlaysCache=null,whoPlaysTimer=null;
async function whoPlaysData(force){
  if(!sb||!S.me)throw Error('Χρειάζεται σύνδεση.');
  const now=Date.now(),today=athDay(now),key=S.me+'|'+today;
  if(force||!whoPlaysCache||whoPlaysCache.key!==key||whoPlaysCache.until<now){
    const end=new Date(athAt(athAddDay(today,2))).toISOString();
    whoPlaysCache={key,until:now+30000,load:Promise.resolve(sb.from('manager_availability').select('id,manager_id,club_id,starts_at,ends_at')
      .gt('ends_at',new Date(now).toISOString()).lt('starts_at',end).order('starts_at'))};
  }
  const {data,error}=await whoPlaysCache.load.catch(e=>({error:e}));
  if(error){whoPlaysCache=null;throw error}
  return whoPlaysLists(data||[],Date.now(),myTeam()?.id||null);
}
function whoPlaysShell(){
  if(!S.me)return '';
  queueMicrotask(fillWhoPlays);
  return `<section class="card who-plays" id="who-plays" aria-labelledby="who-plays-title"><h2 id="who-plays-title"><span>Ποιος παίζει</span><small class="who-tz">ώρα Ελλάδας</small></h2><div class="who-body" aria-live="polite"><p class="who-empty">Φόρτωση…</p></div></section>`;
}
function whoListHTML(R,which){
  const key=R[which],L=R.lists[which],title=which==='today'?'Διαθέσιμοι σήμερα':'Διαθέσιμοι αύριο';
  const rows=L.map(x=>{const times=x.slots.map(s=>whoSlotLabel(s,key,R.today)).join(' · '),mgr=x.club.manager?S.names[x.club.manager]||'':'';
    return `<li><button type="button" class="who-club" data-act="whoPlaysClub" data-id="${which}|${esc(x.cid)}" aria-label="${esc(x.club.name)}, ${esc(times)}. Γρήγορες ενέργειες">${crest(x.club,28)}<span class="who-name"><b>${esc(x.club.name)}</b>${mgr?`<small>${esc(mgr)}</small>`:''}</span><span class="who-time">${esc(times)}</span></button></li>`}).join('');
  return `<div class="who-day" data-day="${which}"><h3>${title} <small>${esc(athDayLabel(key))}</small></h3>${rows?`<ul class="who-list">${rows}</ul>`:`<p class="who-empty">Κανείς δεν έχει δηλώσει ακόμα για ${which==='today'?'σήμερα':'αύριο'}.</p>`}</div>`;
}
async function fillWhoPlays(){
  const box=$('#who-plays .who-body');if(!box)return;
  clearTimeout(whoPlaysTimer);
  let R;try{R=await whoPlaysData()}catch(e){if(box.isConnected)box.innerHTML=`<p class="who-empty">${esc(e?.message||'Η φόρτωση απέτυχε.')}</p>`;return}
  if(!box.isConnected)return;
  const mt=myTeam(),need=mt&&(!R.mine.today?'today':!R.mine.tomorrow?'tomorrow':null);
  box.innerHTML=(need?`<button type="button" class="pbtn who-declare" data-act="whoDeclare" data-id="${R[need]}">Δήλωσε τη διαθεσιμότητά σου<small>${need==='today'?'για σήμερα':'για αύριο'}</small></button>`:'')
    +whoListHTML(R,'today')+whoListHTML(R,'tomorrow');
  /* ανανέωση: στα μεσάνυχτα Ελλάδας το «αύριο» γίνεται «σήμερα» και τα διαστήματα που έληξαν φεύγουν */
  const ends=[...R.lists.today,...R.lists.tomorrow].flatMap(x=>x.slots.map(s=>s.b)).filter(b=>b>Date.now());
  const next=Math.min(athAt(R.tomorrow),...ends,Date.now()+5*6e4);
  whoPlaysTimer=setTimeout(()=>{if($('#who-plays'))fillWhoPlays()},Math.max(1000,next-Date.now()+500));
}
function whoFind(R,which,cid){return R.lists[which]?.find(x=>x.cid===cid)||null}
Object.assign(A,{
  async whoPlaysClub(v){
    const [which,cid]=String(v).split('|');let R;try{R=await whoPlaysData()}catch(e){return toast(e?.message||'Η φόρτωση απέτυχε.')}
    const x=whoFind(R,which,cid),mt=myTeam();if(!x)return toast('Η διαθεσιμότητα δεν ισχύει πια'),fillWhoPlays();
    const key=R[which],times=x.slots.map(s=>whoSlotLabel(s,key,R.today)).join(' · '),t=whoSuggest(x.slots,Date.now()),m=whoLeagueMatch(mt,cid);
    const when=t?`${athDay(t)===R.today?'σήμερα':athDay(t)===R.tomorrow?'αύριο':athDayLabel(athDay(t))} στις ${athTime(t)}`:'';
    openM(`<div class="box who-actions"><div class="bh">${esc(x.club.name)}<small>${which==='today'?'Διαθέσιμος σήμερα':'Διαθέσιμος αύριο'} · ${esc(times)}</small></div>
      <div class="who-card">${crest(x.club,52)}<div><b>${esc(x.club.name)}</b>${x.club.manager?`<span>${esc(S.names[x.club.manager]||'')}</span>`:''}</div></div>
      ${mt?`<div class="who-quick">
        <button class="pbtn" data-act="whoFriendly" data-id="${esc(cid)}|${t||''}">Πρόσκληση σε φιλικό${when?`<small>${esc(when)}</small>`:''}</button>
        ${m?`<button data-act="whoLeague" data-id="${esc(m.id)}|${t||''}">Κανόνισε τον αγώνα<small>${m.md}η αγωνιστική${when?' · '+esc(when):''}</small></button>`:''}
      </div><p class="small muted">Ανοίγει η φόρμα με την ώρα συμπληρωμένη. Τίποτα δεν στέλνεται πριν πατήσεις «Αποστολή».</p>`:'<p class="small muted">Οι γρήγορες ενέργειες είναι για managers με σύλλογο.</p>'}
      ${mt&&x.club.manager?`<button class="ghost" data-act="thread" data-id="${esc(x.club.manager)}">Μήνυμα στον manager</button>`:''}</div>`);
  },
  whoFriendly(v){const [cid,t]=String(v).split('|');A.frNew(cid);const i=$('#fr_t0');if(i&&+t>Date.now())i.value=dtLocalValue(+t)},
  whoLeague(v){const [id,t]=String(v).split('|');leagueTimeForm(id);const i=$('#league-time');if(i&&+t>Date.now())i.value=dtLocalValue(+t)},
  async whoDeclare(day){
    await calendarDay(day);
    const d=$('#mb .day-own-availability');if(!d)return;d.open=true;
    const from=$('#available-from'),now=Date.now();
    if(from&&day===athDay(now)){const soon=Math.ceil((now+10*6e4)/9e5)*9e5,to=$('#available-to');
      if(athDay(soon)===day&&athTime(soon)>=from.value){from.value=dtLocalValue(soon).slice(11);if(to&&to.value<=from.value)to.value='23:59'}}
    d.scrollIntoView({block:'nearest'});from?.focus({preventScroll:true});
  }
});

A.economyLab=function(){
  if(!S.owner)return;
  const matchdays=Math.max(1,...S.allMatches.map(m=>m.md));
  const weeks=Math.min(20,Math.max(1,Math.ceil(matchdays*(cfg().mdEvery||3)/7)));
  openM(`<div class="box planner"><div class="bh">Προσομοίωση σε ευρώ<small>Πρόβλεψη τριών σεζόν · οι συναλλαγές της λίγκας γίνονται σε ευρώ</small></div>
    <p>Αρχικό ταμείο 28 εκατ. €. Το μοντέλο αγοράζει 23 παίκτες των 500 χιλ. € και δύο αστέρες 77 MAX των 6 εκατ. €. Ετήσιος μισθός 60 χιλ. € και 450 χιλ. € αντίστοιχα.</p>
    <label>Τελική θέση κάθε σεζόν<select id="model-place">${Array.from({length:8},(_,i)=>`<option value="${i+1}">${i+1}η</option>`).join('')}</select></label>
    <label>Πληρωμένα φιλικά ανά εβδομάδα<input type="number" min="0" max="8" value="6" id="model-weekly"></label>
    <label>Εβδομάδες ανά σεζόν<input type="number" min="1" max="20" value="${weeks}" id="model-weeks"></label>
    <label>Αγορές 82 MAX στο τέλος της πρώτης σεζόν<select id="model-upgrades"><option>0</option><option>1</option><option>2</option></select></label>
    <small>Κάθε αγορά 82 MAX κοστίζει 35 εκατ. € και αντικαθιστά βασικό παίκτη με ετήσιο μισθό 2 εκατ. € για τη νέα κάρτα. Υποθέτουμε μηδενικό τίμημα πώλησης.</small>
    <button data-act="modelForecast">Υπολογισμός</button><div id="model-output" aria-live="polite"></div></div>`);
  A.modelForecast();
};
A.modelForecast=function(){
  const value=id=>{const el=document.getElementById(id);return el.value===''?NaN:Number(el.value)};
  const number=n=>new Intl.NumberFormat('el-GR',{maximumFractionDigits:2}).format(n/1000000)+' εκατ. €';
  const output=$('#model-output');
  try{
    const model=projectClubEconomy({place:value('model-place'),weekly:value('model-weekly'),weeks:value('model-weeks'),upgrades:value('model-upgrades')});
    output.innerHTML=`<p>Ετήσια έσοδα <b>${number(model.income)}</b> από ολοκλήρωση πρωταθλήματος (28 εκατ. €), θέση και φιλικά (1 εκατ. € το καθένα).</p>
      ${model.seasons.map(s=>`<p><b>Τέλος ${s.season}ης σεζόν</b> · Ταμείο ${number(s.cash)} · μισθολόγιο επόμενης σεζόν ${number(s.payroll)}.
      ${!s.upgradeFunded?'Το ταμείο δεν καλύπτει τις επιλεγμένες αγορές και τους μισθούς.':s.affordable?'Καλύπτεις τη μεταγραφή κορυφαίου παίκτη και τους μισθούς.':'Απομένουν '+number(model.target+s.payroll-s.cash)+' για κορυφαίο παίκτη και μισθούς.'}</p>`).join('')}
      <small>Στόχος 200 εκατ. € για αγορά και 6 εκατ. € μισθός. Το μοντέλο συγκεντρώνει το ταμείο μέχρι την υπογραφή. Δεν προσθέτει κέρδη από πωλήσεις.</small>`;
  }catch(error){output.textContent='Έλεγξε τα όρια των πεδίων.'}
};

/* ---------- efel-prod92 · Βοηθός προπονητή ----------
   Floating κουμπί + συνομιλία. Οι περισσότερες εντολές λύνονται εδώ, χωρίς δίκτυο (ASTX.local).
   Μόνο ό,τι δεν καταλαβαίνει ο τοπικός αναλυτής πηγαίνει στην Edge Function «coach-assistant»,
   που επιστρέφει μόνο δομημένη πρόθεση· την ενέργεια την κάνει πάντα ο ίδιος κώδικας εδώ.
   Ενέργειες που αλλάζουν κάτι (ενδεκάδα, φιλικό) θέλουν πάντα πάτημα του manager. */
/* 06/12 (Claude): ο διαχειριστής δοκιμάζει τον Μάκη «σαν» έναν σύλλογο (επιλογή στην κεφαλίδα του βοηθού).
   Ο Μάκης διαβάζει τα στοιχεία εκείνου του συλλόγου και μιλά στον manager του· ενέργειες και κουμπιά δεν εκτελούνται. */
S.astAs=null;S.astFin=null;
const astAsClub=()=>S.owner&&S.astAs?S.all.find(t=>String(t.id)===String(S.astAs))||null:null;
const astTest=()=>!!astAsClub();
const astTeam=()=>astAsClub()||myTeam();
const astUid=()=>astTest()?astAsClub().manager||null:S.me;
const astFin=()=>astTest()?S.astFin:S.fin;
const ASTX=(()=>{
  const myTeam=astTeam;
  const DI=[['ου','u'],['μπ','b'],['ντ','d'],['γκ','g'],['γγ','g'],['τσ','ts'],['τζ','tz'],['αι','e'],['ει','i'],['οι','i'],['υι','i'],['αυ','av'],['ευ','ev']];
  const SI={α:'a',β:'v',γ:'g',δ:'d',ε:'e',ζ:'z',η:'i',θ:'th',ι:'i',κ:'k',λ:'l',μ:'m',ν:'n',ξ:'x',ο:'o',π:'p',ρ:'r',σ:'s',ς:'s',τ:'t',υ:'i',φ:'f',χ:'h',ψ:'ps',ω:'o'};
  // T: ελληνικά → λατινικά (και τα greeklish μένουν περίπου ίδια), χωρίς τόνους, κεφαλαία, σημεία στίξης
  const T=s=>{let x=String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/ς/g,'σ');for(const [a,b] of DI)x=x.split(a).join(b);
    return x.replace(/[α-ω]/g,c=>SI[c]||c).replace(/[^a-z0-9:./ -]+/g,' ').replace(/\s+/g,' ').trim()};
  // F: πιο «χαλαρή» μορφή για ονόματα (Carvajal ~ Καρβαχάλ)
  const F=s=>T(s).replace(/ph/g,'f').replace(/ck|c|q/g,'k').replace(/[yj]/g,'i').replace(/w/g,'v').replace(/h/g,'').replace(/nd|nt/g,'d').replace(/mb|mp/g,'b').replace(/gi(?=[aeiou])/g,'i').replace(/(.)\1+/g,'$1').replace(/[^a-z0-9 ]/g,'');
  const bi=s=>{const r=[];for(let i=0;i<s.length-1;i++)r.push(s.slice(i,i+2));return r};
  const dice=(a,b)=>{if(!a||!b)return 0;if(a===b)return 1;const A=bi(a),B=bi(b);if(!A.length||!B.length)return 0;const m=new Map();for(const x of A)m.set(x,(m.get(x)||0)+1);let c=0;for(const x of B){const k=m.get(x);if(k){c++;m.set(x,k-1)}}return 2*c/(A.length+B.length)};
  const K=(...w)=>w.map(T);
  const has=(t,ws)=>ws.some(w=>(' '+t+' ').includes(' '+w)||t.includes(w)&&w.length>4);
  const STOP=new Set(K('βαλε','βαλτε','βαζω','να','μπει','μπαινει','τον','την','το','τη','του','της','στη','στην','στο','στον','σε','θεση','για','με','και','ο','η','οι','τα','ως','σαν','αντι','αντί','δειξε','μου','ποσο','κανει','κοστιζει','ποιος','ποια','εχει','καρτα','βρες','ανοιξε','παιχτη','παικτη','παικτης','πληροφοριες','αξια','ειναι','πες','κανε','φτιαξε','κλεισε','κλεισε','στειλε','προσκληση','put','the','at','as','in','play','show','me','find','card','price','who','has'));
  // θέσεις: φράσεις → κωδικός eFootball
  const POS=[[K('δεξι μπακ','δεξιος μπακ','δεξιο μπακ','δεξι πλαγιο','δεξιος πλαγιος','dexi bak','right back'),'RB'],[K('αριστερο μπακ','αριστερος μπακ','αριστερο πλαγιο','αριστερος πλαγιος','aristero bak','left back'),'LB'],
    [K('στοπερ','κεντρικος αμυντικος','κεντρικο αμυντικο','κεντρικο αμυνας','σεντερ μπακ','stoper','center back','centre back'),'CB'],[K('τερματοφυλακας','τερματοφυλακα','τερμα','γκολκιπερ','πορτιερο','goalkeeper','keeper'),'GK'],
    [K('αμυντικος μεσος','αμυντικο μεσο','αμυντικο χαφ','αμυντικος χαφ','κοπτης','κοπτη','εξαρι','defensive mid'),'DMF'],[K('επιθετικος μεσος','επιθετικο μεσο','επιθετικο χαφ','δεκαρι','οργανωτη','attacking mid'),'AMF'],
    [K('κεντρικος μεσος','κεντρικο μεσο','κεντρικο χαφ','κεντρικος χαφ','οχταρι','central mid'),'CMF'],[K('δεξι εξτρεμ','δεξιος εξτρεμ','δεξι φτερο','δεξι winger','right wing'),'RWF'],
    [K('αριστερο εξτρεμ','αριστερος εξτρεμ','αριστερο φτερο','left wing'),'LWF'],[K('δεξι χαφ','δεξιος χαφ','δεξιος μεσος','δεξι μεσο','right mid'),'RMF'],[K('αριστερο χαφ','αριστερος χαφ','αριστερος μεσος','αριστερο μεσο','left mid'),'LMF'],
    [K('δευτερος επιθετικος','δευτερο επιθετικο','second striker'),'SS'],[K('σεντερ φορ','φορ','κεντρικο επιθετικο','κεντρικος επιθετικος','επιθετικος','επιθετικο','φορβαρ','striker','forward'),'CF']];
  const CODES=['GK','CB','LB','RB','DMF','CMF','AMF','LMF','RMF','LWF','RWF','SS','CF'];
  const findPos=t=>{for(const [ws,c] of POS)for(const w of ws)if((' '+t+' ').includes(' '+w+' ')||(' '+t).includes(' '+w))return {code:c,w};
    const m=t.match(new RegExp('\\b('+CODES.join('|').toLowerCase()+')\\b'));return m?{code:m[1].toUpperCase(),w:m[1]}:null};
  // ημέρες/ώρα
  const DAYS=[K('κυριακη','kiriaki','kyriaki'),K('δευτερα','deftera','devtera'),K('τριτη','triti'),K('τεταρτη','tetarti'),K('πεμπτη','pempti','pembti','pebti'),K('παρασκευη','paraskevi','paraskeui'),K('σαββατο','savvato','sabbato','savato')];
  function parseWhen(t,now=new Date()){let day=null;const base=new Date(now);base.setHours(0,0,0,0);
    if(has(t,K('μεθαυριο','methavrio','meuavrio')))day=2;
    else if(has(t,K('αυριο','avrio')))day=1;
    else if(has(t,K('σημερα','αποψε','simera','apopse','today','tonight')))day=0;
    if(day===null)for(let i=0;i<7;i++)if(DAYS[i].some(w=>(' '+t).includes(' '+w))){day=(i-base.getDay()+7)%7||7;if(has(t,K('αλλη','αλλο','επομενη','επομενο','alli','allo','epomeni'))&&day<7)day+=7;break}
    let m;if(day===null&&(m=t.match(/\bse (\d{1,2}) (meres|mera|imeres|days)\b/)))day=+m[1];
    let date=null;if(day!==null){date=new Date(base);date.setDate(date.getDate()+day)}
    else if((m=t.match(/(?:^|\s)(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\s|$)/))){date=new Date(base);date.setMonth(+m[2]-1,+m[1]);if(date<base)date.setFullYear(date.getFullYear()+1)}
    let hh=null,mm=0,exact=false;
    if((m=t.match(/(?:^|\s)(\d{1,2})[:.](\d{2})(?=\s|$)/))){hh=+m[1];mm=+m[2];exact=true}
    else if((m=t.match(/\b(?:stis|at|ora) (\d{1,2})\b/))||(m=t.match(/\b(\d{1,2}) ?(?:mm|pm|to vradi|vradi|to apogevma|apogevma)\b/)))hh=+m[1];
    const am=has(t,K('πρωι','proi','πμ','am')),pm=has(t,K('βραδυ','απογευμα','μμ','vradi','apogevma','pm'));
    if(hh!==null&&hh>=1&&hh<=11&&!am&&(pm||!exact))hh+=12;
    if(hh!==null&&(hh>23||mm>59))hh=null;
    return {date,hh,mm}}
  const lv=d=>{const x=new Date(d-d.getTimezoneOffset()*6e4);return x.toISOString().slice(0,16)};
  // σύλλογοι
  const ALIAS={'Real Madrid':K('ρεαλ','ρεάλ μαδρίτης','real'),Barcelona:K('μπαρτσελονα','μπαρτσα','barca','mpartsa'),'Manchester City':K('σιτι','μαν σιτι','city','siti'),'Manchester United':K('γιουναιτεντ','μαν γιου','united','giounaitent'),
    'Bayern München':K('μπαγερν','bayern','bagern'),Liverpool:K('λιβερπουλ','liverpool'),Arsenal:K('αρσεναλ','arsenal'),'Paris Saint-Germain':K('παρι','παρις','psg','πσζ','pari'),Inter:K('ιντερ','inter'),Juventus:K('γιουβεντους','γιουβε','juve','giouve'),
    Chelsea:K('τσελσι','chelsea','tselsi'),'Atlético Madrid':K('ατλετικο','atletico'),'AC Milan':K('μιλαν','milan'),Napoli:K('ναπολι','napoli'),'Borussia Dortmund':K('ντορτμουντ','dortmund'),Tottenham:K('τοτεναμ','spurs','totenam'),Benfica:K('μπενφικα','benfica'),'FC Porto':K('πορτο','porto'),Ajax:K('αγιαξ','ajax'),Olympiacos:K('ολυμπιακος','ολυμπιακο','θρυλος','olympiakos','olimpiakos','osfp'),
    Panathinaikos:K('παναθηναικος','παναθηναικο','παο','pao','panathinaikos'),PAOK:K('παοκ','paok'),'AEK Athens':K('αεκ','aek'),Celtic:K('σελτικ','celtic'),'Omonoia Nicosia':K('ομονοια','omonoia','omonia')};
  function findClub(t,{exclude}={}){const teams=S.all.filter(x=>x.id!==exclude);let best=null,bs=0;const ws=t.split(' ').filter(w=>w.length>2&&!STOP.has(w)&&!CHAT.has(w));
    for(const tm of teams){const al=(ALIAS[tm.name]||[]).concat(T(tm.name),T(tm.abbr||''));
      for(const a of al){if(!a)continue;if((' '+t+' ').includes(' '+a+' ')||a.length>4&&t.includes(a)){const s=1+a.length/100;if(s>bs){bs=s;best=tm}continue}
        const fa=F(a);for(let i=0;i<ws.length;i++)for(const g of [ws[i],ws.slice(i,i+2).join(' ')]){const fg=F(g);if(fg.length<4||Math.min(fg.length,fa.length)/Math.max(fg.length,fa.length)<.6)continue;const s=dice(fg,fa);if(s>bs&&s>=.72){bs=s;best=tm}}}}
    return best}
  // παίκτες: πρώτα του ρόστερ μου, μετά όλος ο κατάλογος
  // prod104: κοινές λέξεις που ΔΕΝ είναι ονόματα παικτών (αλλιώς «ποιος είναι ο πιο ακριβός» έβγαζε τυχαίο παίκτη)
  const GEN=new Set(K('ποιος','ποιο','ποιοι','ποιους','ποιον','πιο','ακριβος','ακριβοτερος','ακριβοτερο','ακριβους','φθηνος','φθηνοτερος','φτηνος','καλυτερος','καλυτερο','καλυτερους','καλος','καλο','γρηγορος','γρηγοροτερος','ψηλος','νεος','νεαρος','μεγαλυτερος','μικροτερος','δυνατος','δυνατοτερος','ομαδα','ομαδας','ομαδες','λιγκα','αγωνα','αγωνας','αγωνες','ματς','γκολ','σκορερ','εχω','εχουμε','εχεις','θελω','θελουμε','μπορω','μπορουμε','πρεπει','τωρα','σημερα','αυριο','χθες','πως','γιατι','ποτε','ποσα','ποσοι','ποσες','ποσο','ολους','ολοι','ολα','μας','σου','τους','δικος','δικο','δικη','δικους','εμενα','εσυ','εγω','αυτος','αυτον','αυτο','αυτους','κανενας','καποιος','καποιον','αλλος','αλλον','αλλο','πολυ','λιγο','ακομα','ηδη','οτι','αν','αλλα','παιζει','παιζω','παιζουμε','παιζουν','παιξει','βλεπω','δες','μαθε','χρονια','αξιζει','αγορασω','αγορασουμε','πουλησω','πουλαω','τιμη','κοστος','λεφτα','ευρω','εκατ','εκατομμυρια','βαθμους','επομενος','επομενο','τελευταιος','πρωτος','δευτερος','τριτος','ενδεκαδα','παγκο','παγκος','ρεζερβα','ρεζερβες','αναπληρωματικος','αναπληρωματικους','βασικος','βασικους','βοηθος','βοηθεια','μανατζερ','προπονητη','καλησπερα','καλημερα','γεια','ευχαριστω','ναι','οχι','κανεις','κανω','κανουμε','κανετε','ειμαι','εισαι','ειμαστε','καλα','καλη','ωραια','τελεια','γρηγοροι','γρηγορους','ακριβοι','ακριβους','καλυτεροι','φτηνοι','φθηνοι','νεοι','παικτες','παικτων','ποδοσφαιριστη','ποδοσφαιριστες','αμυντικο','αμυντικους','μεσους','επιθετικους','τερματοφυλακες','λεω','λες','ξερεις','ξερω','θυμασαι','ρωτησα','ρωταω','ρεκορ','συμβολαιο','συμβολαια','μισθος','μισθο','ταμειο','ρόστερ','ροστερ','μεταγραφη','μεταγραφες','προταση','προτασεις','φιλικο','φιλικα','κανονισμος','σεζον','what','why','when','best','cheap','cheapest','expensive','player','players','team','my','you','is','are','how','much','many','top','most'));
  // prod111: λέξεις κουβέντας, ποτέ ονόματα παικτών ή συλλόγων («έλα Μάκη τι κάνεις» έβγαζε κάρτα Kitahara Maki)
  const CHAT=new Set(K('ελα','ρε','φιλε','φιλαρα','φιλος','λεει','λες','λεμε','κανεις','κανετε','καλα','ειμαι','εισαι','εσυ','εγω','εμεις','σημερα','βρεχει','πολυ','λιγο','φερε','καφε','αντε','λολ','οκ','ναι','οχι','δεν','μην','δουλευει','δουλευε','κουμπι','παταω','πατω','πατησα','βρηκα','λιστα','ψαχνω','παιξαμε','κερδισαμε','χασαμε','ισοπαλια','ματσακι','φιλικο','σκορ','αποτελεσμα','ανεβασε','στειλε','κατσε','λεπτο','αληθεια','λοιπον','αφου','γιατι','ομως','αλλα','οπως','κατι','τιποτα','ολα','μαζι','βραδυ','πρωι','ωρα','μερα','μερες','εβδομαδα','πρεπει','μπορεις','ξερεις','θυμασαι','ακους','βλεπεις','βοηθεια','προβλημα','λαθος','σφαλμα','κολλησε','κολλαει','ανοιγει','κλεινει','φαινεται','εμφανιζεται'));
  // το όνομα του βοηθού («Μάκη», «Μάκης») και του πρακτικάριου βγαίνουν από το κείμενο
  const astNames=()=>{try{return [PERS.first(PERS.aname()),PERS.first(PERS.iname())].map(x=>F(x)).filter(x=>x.length>=3)}catch{return []}};
  const isAstName=(w,ns=astNames())=>{const f=F(w);return f.length>=3&&ns.some(n=>f===n||dice(f,n)>=.75)};
  // κάθε λέξη που έμεινε πρέπει να «καλύπτεται» από το όνομα του παίκτη· αλλιώς δεν είναι ερώτηση για παίκτη
  const covered=(p,ws)=>ws.every(w=>F(w).length<3||scoreName(p.name,[w])>=.75);
  function playerWords(t,extra=[]){const drop=new Set([...STOP,...GEN,...CHAT,...extra]);return t.split(' ').filter(w=>w.length>2&&!drop.has(w)&&!/^\d/.test(w))}
  // prod104: αυστηρότερο ταίριασμα· μια κοντή λέξη δεν «πιάνει» μακρύ όνομα και οι κοινές λέξεις αγνοούνται
  function scoreName(name,ws){const alt=String(name).replace(/[ćč]/g,'ts').replace(/j/g,'h').replace(/w/g,'v'),parts=[...new Set([...F(name).split(' '),...F(alt).split(' ')].filter(Boolean).flatMap(p=>[p,p.replace(/k(?=[ie])/g,'s')]))],full=F(name).split(' ').join('');let s=0;
    for(const w of ws){if(GEN.has(w)||STOP.has(w))continue;const fw=F(w);if(fw.length<3)continue;let b=0;
      for(const p of parts){if(fw===p){b=1;break}if(fw.length<4||p.length<3)continue;
        if(p.startsWith(fw)&&fw.length>=4&&fw.length>=p.length*.6)b=Math.max(b,.9);
        const d=dice(fw,p),ratio=Math.min(fw.length,p.length)/Math.max(fw.length,p.length);if(d>=.6)b=Math.max(b,ratio>=.7?d:d*.85)}
      if(fw.length>=6)b=Math.max(b,dice(fw,full)*.9);s=Math.max(s,b)}return s}
  function findPlayer(ws,pool,min=.7){let best=null,bs=0;for(const p of pool){const s=scoreName(p.name,ws)+(p.ovr||0)/10000;if(s>bs){bs=s;best=p}}return bs>=min?best:null}
  const rosterPlayers=mt=>(mt?.roster||[]).map(r=>pl(r.pid));
  async function anyPlayer(ws,strict){ws=ws.filter(w=>!GEN.has(w));if(!ws.length)return null;const mt=myTeam();const mine=findPlayer(ws,rosterPlayers(mt),strict?.82:.76);if(mine)return mine;
    const owned=[...new Set([...rosterOwners.keys()])].map(pl);const o=findPlayer(ws,owned,strict?.86:.8);if(o)return o;
    try{await loadCatalogue()}catch{}const min=cfg().minOvr||0;return S.cat?findPlayer(ws,S.cat.filter(p=>p.ovr>=min||p.disc||ownerOf(p.id)),strict?.92:.86):null}
  // σελίδες
  const PAGES=[[K('ενδεκαδα','αρχικη ενδεκαδα','συνθεση','lineup','endekada'),'squad','Ενδεκάδα'],[K('ροστερ','rost','roster'),'club:roster','Ρόστερ'],[K('συμβολαι','simvolai','contract'),'club:contracts','Συμβόλαια'],
    [K('οικονομικ','ikonomik','finance'),'club:finance','Οικονομικά'],[K('ιστορικ','istorik','history'),'club:history','Ιστορικό'],[K('στατιστικ','statistik','stats'),'club:stats','Στατιστικά'],
    [K('μεταγραφ','προτασει','προτασεις','προσφορες','metagraf','protasi','transfer'),'transfers','Μεταγραφές'],[K('αγορα','αγορές','scouting','σκαουτινγκ','agora','market'),'market','Αγορά'],
    [K('ημερολογ','imerolog','calendar','προγραμμα','programa'),'calendar','Ημερολόγιο'],[K('αγωνες','αγωνα','φιλικα','agones','matches'),'matches','Αγώνες & φιλικά'],[K('βαθμολογ','vathmolog','table','standings'),'table','Βαθμολογία'],
    [K('κανονισμ','kanonism','rules','κανονες'),'rules','Κανονισμός'],[K('εφημεριδ','νεα','efimerid','news'),'paper','Εφημερίδα'],[K('ομαδες','συλλογοι','omades','teams'),'teams','Ομάδες'],
    [K('αρχικη','σπιτι','arxiki','home'),'home','Αρχική'],[K('διαχειρισ','admin'),'admin','Διαχείριση'],[K('μενου','menu','περισσοτερα'),'more','Περισσότερα'],[K('hall of fame','θρυλ','legend','χρυση μπαλα','σκορερ'),'fame','Hall of Fame']];
  const pageFor=t=>{for(const [ws,r,l] of PAGES)if(ws.some(w=>t.includes(w)))return {r,l};return null};
  function go(r){if(r.startsWith('club:'))return A.clubGo(r.slice(5));goHash('#'+r)}

  /* ---------- εκτελεστές (κοινοί για τοπικό αναλυτή και API) ---------- */
  const say=(text,btns=[])=>({text:text.replace(/\.\.(?=\s|$)/g,'.'),btns});
  const nm=()=>esc(PERS.name()),pick=a=>a[Math.floor(Math.random()*a.length)];
  function money(){const mt=myTeam();if(!mt)return say('Δεν έχεις σύλλογο ακόμα.');const f=astFin()||{};
    return say(`${pick([`Κάτσε να σου ανοίξω τα οικονομικά, ${nm()}, ένα λεπτό…`,`Για να δω το ταμείο… Ορίστε, ${nm()}:`,`Ένα λεπτό να βρω τα χαρτιά της διοίκησης… Λοιπόν:`])}<br>Ελεύθερα: <b>${exactMoney(f.free??mt.budget)}</b><br>Σε προσφορές: ${exactMoney(f.in_bids||0)} · Σε προτάσεις: ${exactMoney(f.in_offers||0)} · Απόθεμα ρόστερ: ${exactMoney(f.reserve||0)}`,[['Οικονομικά',()=>go('club:finance')]])}
  /* efel-prod257 (Billy 8/12): ο Μάκης εξηγεί. «Τι είναι / πώς λειτουργεί / γιατί / εξήγησε» για βασικά θέματα απαντιούνται εδώ,
     με τα πραγματικά νούμερα της λίγκας και του συλλόγου· ό,τι δεν καλύπτεται πάει στον έξυπνο βοηθό. */
  const EXQ=K('τι ειναι','τι σημαινει','τι ειναι το','τι ειναι η','τι ειναι οι','πως λειτουργει','πως λειτουργουν','πως δουλευει','πως δουλευουν','πως γινεται','εξηγησε','εξηγησε μου','εξηγηση','γιατι','τι ισχυει','πως παιρνω','πως κανω','πως παει','τι γινεται σε','τι γινεται αν','τι γινεται οταν','τι γινεται με','ποιοι ειναι οι κανονες','κανονας','κανονες','δεν καταλαβαινω','δεν καταλαβα','τι παιζει με','ti einai','giati','pos leitourgei','eksigise','explain','what is','why');
  const isExplain=t=>has(t,EXQ);
  function explainMoney(){const mt=myTeam();if(!mt)return say('Δεν έχεις σύλλογο ακόμα.');const f=astFin()||{},n=rosterPlayers(mt).length,to=cfg().reserveTo||SQT,em=v=>exactMoney(v||0);
    const L=[`Το ταμείο της ${esc(mt.name)} είναι <b>${em(mt.budget)}</b>. Από αυτά κρατιούνται:`];
    if(f.in_bids)L.push(`• <b>${em(f.in_bids)}</b> στις κρυφές προσφορές του γύρου. Αν δεν κερδίσεις τον παίκτη, γυρίζουν πίσω στο κλείσιμο.`);
    if(f.in_offers)L.push(`• <b>${em(f.in_offers)}</b> σε προτάσεις προς άλλους συλλόγους, όσο εκκρεμούν.`);
    if(f.in_sagas)L.push(`• <b>${em(f.in_sagas)}</b> σε συμφωνίες σε εξέλιξη.`);
    L.push(`• <b>${em(f.reserve)}</b> απόθεμα ρόστερ: ${exactMoney(MINP)} για κάθε κενή θέση ως τους ${to} παίκτες. Έχεις ${n}, άρα ${Math.max(0,to-n)} κενές.`);
    L.push(`Έτσι μένουν ελεύθερα <b>${em(f.free??mt.budget)}</b> για νέες κινήσεις, ${nm()}.`);
    return say(L.join('<br>'),[['Οικονομικά',()=>go('club:finance')]])}
  const EXPLAIN=[
    [K('ελευθερα','διαθεσιμα','χρηματα','λεφτα','ταμειο','μπατζετ','budget','εκατ','δεσμευμεν','κλειδωμεν'),()=>explainMoney()],
    [K('scouting','σκαουτινγκ','σκαουτ','ανακαλυψ','φυνταν','ακαδημι'),()=>{const c=cfg();return say(`Το scouting είναι ο τρόπος να πάρεις παίκτη που <b>δεν φαίνεται στην Αγορά</b>, ${nm()}:<br>• Βρίσκεις στο eFootball ελεύθερη κάρτα <b>κάτω από ${c.minOvr||70} OVR</b>.<br>• Στέλνεις <b>screenshot από το παιχνίδι</b> με τιμή και rating (στις Μεταγραφές). Το link του pesdb είναι προαιρετικό.<br>• ${c.scoutAutoHours>0?`Αν περνά τους ελέγχους, εγκρίνεται μόνο του σε ${c.scoutAutoHours} ώρες (ή νωρίτερα από τη διοργάνωση) και`:'Αν το εγκρίνει η διοργάνωση,'} ο παίκτης μπαίνει <b>κατευθείαν στο ρόστερ σου</b>, χωρίς διεκδίκηση από άλλους.<br>• Πληρώνεις το <b>${c.academyPct}% της αξίας του</b> τη στιγμή της έγκρισης, και πρέπει να έχεις τόσα ελεύθερα χρήματα.<br>• Έως <b>${c.academyMax} ανακαλύψεις</b> ανά σύλλογο κάθε σεζόν.`,[['Στείλε ανακάλυψη',()=>{S.discOpen=true;go('transfers')},1]])}],
    [K('κρυφ','γυρο','γυρος','γυρου','γυρους','προσφορ','ισοπαλ','κατακυρωσ'),()=>{const c=cfg();return say(`Οι γύροι κρυφών προσφορών, ${nm()}:<br>• Σε κάθε γύρο κάνεις έως <b>${c.bidsPerRound||8} προσφορές</b> σε ελεύθερους παίκτες (<b>${(c.bidsPerRound||8)+1}</b> για όσους managers είναι Level 3 και πάνω· το δικό σου όριο είναι ${bidLimit()}). Κανείς δεν βλέπει τι έδωσαν οι άλλοι.<br>• Όταν τελειώσεις, πατάς <b>«Ολοκλήρωσα τις προσφορές μου»</b> στην αρχική. Αν το πατήσουν όλοι, ο γύρος κλείνει αμέσως και ανοίγει αυτόματα ο επόμενος.<br>• Στο κλείσιμο κερδίζει η <b>υψηλότερη έγκυρη προσφορά</b>.<br>• Σε ισοπαλία προηγείται όποιος <b>έχει ξοδέψει λιγότερα</b>. Αν έχουν ξοδέψει τα ίδια, ο παίκτης απορρίπτει.<br>• Χρεώνεσαι <b>μόνο αν κερδίσεις</b>. Όσο ο γύρος είναι ανοιχτός, τα ποσά δεσμεύονται.<br>• Συνήθως γίνονται 4 γύροι. Μετά ανοίγει η μεταγραφική για ελεύθερους στη βασική τιμή.${c.biddingOpen?`<br>Τώρα είναι ανοιχτός ο <b>${c.round}ος γύρος</b>${c.deadline?', κλείνει '+esc(c.deadline):''}.`:''}`,[['Μεταγραφές',()=>go('transfers'),1]])}],
    [K('αποθεμα','reserve'),()=>explainMoney()],
    [K('ενεργοποι','activation'),()=>{const c=cfg();return say(`Μετά από κάθε απόκτηση έχεις <b>${c.activationHours||72} ώρες</b> να δηλώσεις ότι έχεις την κάρτα στο eFootball, ${nm()}. Μέχρι τότε ο παίκτης δεν παίζει, ούτε στην ενδεκάδα ούτε στον πάγκο. Αν περάσει η προθεσμία, η ενεργοποίηση κλειδώνει ως την επόμενη μεταγραφική, αλλά ο παίκτης μένει δικός σου. Τα χρήματα δεν επιστρέφονται.`,[['Ρόστερ',()=>go('club:roster')]])}],
    [K('συμβολαι','ανανεωσ','ληξη'),()=>{const c=cfg();return say(`Κάθε νέα απόκτηση έρχεται με συμβόλαιο <b>${c.contractSeasons||2} σεζόν</b>, ${nm()}. Στην τελευταία σεζόν μπορείς να το ανανεώσεις για 1 ή 2 σεζόν, με κόστος <b>${c.renewPct||30}% της αξίας του ανά σεζόν</b>. Αν δεν το ανανεώσεις, στο τέλος της σεζόν ο παίκτης μένει ελεύθερος.`,[['Συμβόλαια',()=>go('club:contracts')]])}],
    [K('ρητρα','clause'),()=>{const c=cfg();return say(`Η ρήτρα αποδέσμευσης ισχύει από την <b>${c.clauseFrom||2}η σεζόν</b>, ${nm()}: κάθε παίκτης συλλόγου manager έχει ρήτρα <b>${c.clauseMult||3}× την αξία του</b> (${c.clauseLast||2}× στο τελευταίο έτος συμβολαίου). Όποιος την πληρώσει τον παίρνει, χωρίς να ρωτήσει. Δεν ισχύει για club legends.`)}],
    [K('legend','λετζεντ','θρυλ'),()=>say(`Ένας παίκτης γίνεται <b>Club Legend</b> αν μείνει <b>3 σεζόν στον ίδιο σύλλογο</b> ή αν πάρει τη <b>Χρυσή Μπάλα</b> (πρώτος σκόρερ της σεζόν), ${nm()}. Παίρνει ειδική κάρτα, μπαίνει στο Hall of Fame και δεν έχει ρήτρα αποδέσμευσης.`)],
    [K('αυτοματ','χωρις manager','npc'),()=>{const c=cfg();return say(`Οι αυτόματοι σύλλογοι χτίζουν ρόστερ μόνοι τους στην έναρξη της σεζόν από τους ελεύθερους που περισσεύουν, ${nm()}. Μέσα στη σεζόν αγοράζουν, πουλάνε και κάνουν προτάσεις: πληρώνουν έως <b>${c.npcPay||120}%</b> της αξίας, δεν ζητούν παίκτη που απέκτησες πριν από λιγότερο από ${c.npcCool||21} μέρες και στέλνουν έως ${c.npcWeek||2} προτάσεις την εβδομάδα σε κάθε manager.`)}],
    [K('μεταγραφικ','παραθυρ','window'),()=>{const c=cfg();return say(`Η μεταγραφική ανοίγει μόνη της, ${nm()}: μία μέρα πριν την πρεμιέρα για ελεύθερους (μετά τους γύρους κρυφών προσφορών) και στη μέση της σεζόν. Με ανοιχτή μεταγραφική αγοράζεις ελεύθερους στη βασική τιμή και κάνεις αποδεσμεύσεις. Προτάσεις σε άλλους συλλόγους στέλνεις όλη τη σεζόν.`,[['Μεταγραφές',()=>go('transfers')]])}]];
  const DEFQ=K('τι ειναι','τι σημαινει','πως λειτουργει','πως λειτουργουν','πως δουλευει','πως δουλευουν','εξηγησε','εξηγηση','τι ισχυει','κανονας','κανονες','ti einai','pos leitourgei','eksigise','explain','what is');
  /* 8/12 (Billy): συγκεκριμένα «γιατί…» (π.χ. «γιατί κάποιοι έχουν 9 προσφορές;») πάνε στον έξυπνο βοηθό· τοπικά μόνο τα χρήματα */
  function explainQ(t){if(!isExplain(t))return null;const why=has(t,K('γιατι','giati','why'))&&!has(t,DEFQ);
    for(const [ws,f] of EXPLAIN)if(has(t,ws)){if(why&&f!==EXPLAIN[0][1]&&ws!==EXPLAIN[3][0])return {remote:1};return f()}return null}
  function nextMatch(){const mt=myTeam();if(!mt)return say('Δεν έχεις σύλλογο ακόμα.');const R=myMatchesRanked(mt),top=R[0];
    if(!top)return say(`Για να δω… Δεν βρίσκω άλλο αγώνα πρωταθλήματος, ${nm()}.`,[['Αγώνες',()=>go('matches')]]);
    const n=top.m,s=top.s,opp=team(s.op),om=opp?.manager?String(S.names[opp.manager]||'').trim().split(/\s+/)[0]:'',av=R.filter(x=>x.s.k==='open'||x.s.k==='agreed').length;
    if(s.k==='pre')return say(`Η σεζόν δεν έχει ξεκινήσει ακόμα, ${nm()}. Ο πρώτος σου αγώνας είναι με την <b>${esc(opp?.name||'—')}</b> (${n.md}η αγωνιστική).`,[['Αγώνες',()=>go('matches')]]);
    if(s.k==='league')return say(`Οι αγώνες που σου μένουν είναι με συλλόγους χωρίς manager, ${nm()}. Αυτούς τους κρίνει η λίγκα, δεν χρειάζεται να κάνεις κάτι.`,[['Αγώνες',()=>go('matches')]]);
    if(['confirm','dispute','time','overdue'].includes(s.k))return say(`Για να δω… Πρώτα αυτό, ${nm()}: <b>${esc(opp?.name||'—')}</b> (${n.md}η), ${s.lab.charAt(0).toLowerCase()+s.lab.slice(1)}.`,[[s.btn,()=>A.gomd(n.id),1],['Αγώνες',()=>go('matches')]]);
    const xa=xiAvg(mt),xb=opp?xiAvg(opp):0,tw=esc(fmtDT(n.tagreed||0));
    const when=s.k==='agreed'?` Είναι κλεισμένο για <b>${tw}</b>${tw.endsWith('.')?'':'.'}`:s.k==='waitTime'?` Περιμένουμε τον ${esc(om||'αντίπαλο')} να απαντήσει για την ώρα.`:s.k==='waitScore'?` Περιμένουμε τον ${esc(om||'αντίπαλο')} να επιβεβαιώσει το σκορ.`:` Δεν έχετε κανονίσει ώρα ακόμα${om?`. Αν θες, στέλνω πρόταση ώρας στον ${esc(om)}`:''}.`;
    const B=[];if(s.k==='open'&&om)B.push([`Πρόταση ώρας στον ${om}`,()=>A.gomd(n.id),1]);B.push(['Αγώνες',()=>go('matches')]);if(opp?.manager)B.push(['Φιλικό με '+opp.name,()=>A.frNew(opp.id),0,'m']);
    return say(`Για να δω… Α, με την <b>${esc(opp?.name||'—')}</b> (${n.md}η αγωνιστική, ${n.home===mt.id?'εντός':'εκτός'}).${when}${av>1?` Έχεις ${av} διαθέσιμους αγώνες, παίζεις όποιον θέλεις.`:''}${xa&&xb?` Ενδεκάδες: εσύ ${xa}, αυτοί ${xb}${xb-xa>=3?' · φαβορί αυτοί':xa-xb>=3?' · φαβορί εμείς':''}.`:''}`,B)}
  /* prod118: «πότε παίζουμε με την Arsenal;» */
  function matchWith(c){const mt=myTeam();if(!mt)return say('Δεν έχεις σύλλογο ακόμα.');const L=S.allMatches.filter(m=>(m.home===mt.id&&m.away===c.id||m.away===mt.id&&m.home===c.id));
    const n=L.filter(m=>m.status!=='final').sort((a,b)=>a.md-b.md)[0];
    if(!n){const f=L.filter(m=>m.status==='final').sort((a,b)=>b.md-a.md)[0];return say(f?`Με την <b>${esc(c.name)}</b> δεν έχουμε άλλο αγώνα πρωταθλήματος, ${nm()}. Τελευταίος: ${esc(tname(f.home))} ${f.hs}-${f.as} ${esc(tname(f.away))}.`:`Δεν βρίσκω αγώνα πρωταθλήματος με την <b>${esc(c.name)}</b>, ${nm()}.`,c.manager?[['Φιλικό με '+c.name,()=>A.frNew(c.id),0,'m']]:[])}
    const om=c.manager?String(S.names[c.manager]||'').trim().split(/\s+/)[0]:'',tw=n.tagreed?esc(fmtDT(n.tagreed)):'';
    return say(`Με την <b>${esc(c.name)}</b> παίζουμε στην ${n.md}η αγωνιστική (${n.home===mt.id?'εντός':'εκτός'})${n.tagreed?`, κλεισμένο για <b>${tw}</b>${tw.endsWith('.')?'':'.'}`:`. Δεν έχετε κανονίσει ώρα ακόμα${om?`· αν θες, στέλνω πρόταση ώρας στον ${esc(om)}`:''}.`}`,
      [!n.tagreed&&om?[`Πρόταση ώρας στον ${om}`,()=>A.gomd(n.id),1]:['Ο αγώνας',()=>A.gomd(n.id),1]])}
  /* prod111: «παίξαμε φιλικό με την Arsenal» → δήλωση σκορ με screenshot */
  function resultQ(club,friendlyWord,t='',raw=''){const mt=myTeam();if(!mt)return say('Δεν έχεις σύλλογο ακόμα.');const id=mt.id,vs=x=>!club||x.home===club.id&&x.away===id||x.away===club.id&&x.home===id;
    const F=(S.friendlies||[]).filter(f=>(f.home===id||f.away===id)&&vs(f)&&['scheduled','reported','disputed'].includes(f.status));
    const M=friendlyWord?[]:S.allMatches.filter(m=>m.status!=='final'&&(m.home===id||m.away===id)&&vs(m)&&!(m.by&&m.by===id)).sort((a,b)=>a.md-b.md);
    const won=has(t,K('κερδισ','νικησ','we won')),lost=has(t,K('χασαμε','εχασα','we lost')),sc=String(raw).match(/(?:^|\s)(\d{1,2})\s*[-:]\s*(\d{1,2})(?=\s|$|[.,!;])/);
    const fill=(home,ph,pa)=>{if(!sc)return;const [us,them]=[sc[1],sc[2]];setTimeout(()=>{const h=$('#'+ph),a=$('#'+pa);if(h&&a&&/^0?$/.test(h.value)&&/^0?$/.test(a.value)){h.value=home?us:them;a.value=home?them:us}},450)};
    const intro=won?`Μπράβο ρε ${nm()}! Έτσι σε θέλω. `:lost?`Κρίμα ρε ${nm()}, την άλλη φορά. `:`Τι κάναμε ρε ${nm()}; Κερδίσαμε; ${pick(['Έτρεχα με τα χαρτιά της ομάδας και δεν το είδα το ματς.','Έτρεχε η γυναίκα με τον μικρό και δεν το είδα το ματς.','Ήμουν στο τηλέφωνο με τη διοίκηση και το έχασα.'])} `;
    const f=F[0],m=M[0];
    if(f&&f.status==='reported'&&f.reported_by!==id)return say(intro+`Ο αντίπαλος έχει ήδη δηλώσει σκορ στο φιλικό${club?' με την '+esc(club.name):''}. Δες το και επιβεβαίωσέ το.`,[['Το φιλικό',()=>A.friendlyDetail(String(f.id)),1,'m']]);
    if(f&&['scheduled','disputed'].includes(f.status))return say(intro+'Ανέβασέ μου το screenshot με το τελικό σκορ και γράψε το σκορ να το στείλω στην EFEL.',[['Δήλωση σκορ φιλικού',()=>{A.friendlyDetail(String(f.id));fill(f.home===id,'fh_'+f.id,'fa_'+f.id)},1,'m']]);
    if(m)return say(intro+`Ανέβασέ μου το screenshot και το σκορ του ${esc(tname(m.home))} - ${esc(tname(m.away))} να το στείλω στην EFEL.`,[['Δήλωση σκορ',()=>{A.gomd(m.id);fill(m.home===id,'hs_'+m.id,'as_'+m.id);setTimeout(()=>$('#hs_'+m.id)?.scrollIntoView({block:'center'}),500)},1]]);
    if(f)return say(`Αυτό το φιλικό είναι ήδη δηλωμένο, ${nm()}. Περιμένουμε τον αντίπαλο να το επιβεβαιώσει.`,[['Το φιλικό',()=>A.friendlyDetail(String(f.id)),0,'m']]);
    return say(`Δεν βρίσκω ${friendlyWord?'κανονισμένο φιλικό':'αγώνα ή φιλικό'}${club?' με την '+esc(club.name):''} για δήλωση, ${nm()}. Φιλικό μετράει μόνο αν η πρόσκληση έγινε δεκτή πριν από το ματς.`,[['Αγώνες & φιλικά',()=>go('matches')],['Νέο φιλικό',()=>A.frNew(club?.id),0,'m']])}
  /* prod111: «βρήκα τον Robertinho και δεν είναι στη λίστα» → αίτημα ανακάλυψης (scouting) */
  function scoutQ(name){const mt=myTeam();if(!mt)return say('Χρειάζεσαι σύλλογο για να στείλεις αίτημα ανακάλυψης.');const n=String(name||'').trim().slice(0,60);
    return say(`Μπράβο ρε ${nm()}! Πού το βρήκες αυτό το φυντάνι; Στείλε μου τα στοιχεία του (όνομα, screenshot ή link) να τα στείλω στην EFEL, μήπως προλάβουμε να τον χτυπήσουμε κοψοχρονιά.`,
      [['Στείλε τα στοιχεία',()=>{S.discOpen=true;go('transfers');setTimeout(()=>{const d=document.querySelector('.discovery-drawer');if(d){d.open=true;d.scrollIntoView({behavior:'smooth',block:'start'})}const no=$('#scNote');if(no&&n&&!no.value)no.value=n;($('#scLink')||no)?.focus({preventScroll:true})},350)},1]])}
  function table(){const mt=myTeam();if(!mt)return say('Δεν έχεις σύλλογο ακόμα.',[['Βαθμολογία',()=>go('table')]]);const st=standings(mt.league_id),i=st.findIndex(x=>x.id===mt.id),r=st[i];
    return say(r?`${esc(mt.name)}: <b>${i+1}η θέση</b> με ${r.pts} βαθμούς σε ${r.p} αγώνες (${r.w}-${r.d}-${r.l}, γκολ ${r.gf}:${r.ga}).`:'Δεν βρήκα τη θέση σου.',[['Βαθμολογία',()=>go('table')]])}
  function friendly({club,date,hh,mm,miss}){const mt=myTeam();if(!mt)return say('Χρειάζεσαι σύλλογο για φιλικό.');
    if(club&&club.id===mt.id)club=null;
    if(club&&(!club.manager||club.is_auto))return say(`Η ${esc(club.name)} δεν έχει manager, οπότε δεν δέχεται φιλικά.`,[['Νέο φιλικό',()=>A.frNew(),0,'m']]);
    let when=null;if(date||hh!==null){const d=date?new Date(date):new Date(Date.now()+864e5);d.setHours(hh??21,hh!==null?mm:0,0,0);when=d}
    const late=when&&when<=new Date();const desc=`${club?'με <b>'+esc(club.name)+'</b>':miss?'(δεν αναγνώρισα τον αντίπαλο, διάλεξέ τον στη φόρμα)':'(διάλεξε αντίπαλο)'}${when?', '+esc(fmtDT(when)):''}`;
    const open=()=>{A.frNew(club?.id);const i=$('#fr_t0');if(i&&when&&!late)i.value=lv(when)};
    return say(`Φιλικό ${desc}${late?'. Η ώρα έχει ήδη περάσει, διάλεξε άλλη':''}. Ανοίγω τη φόρμα συμπληρωμένη· η πρόσκληση φεύγει όταν πατήσεις «Αποστολή πρόσκλησης».`,[['Άνοιγμα φόρμας',open,1,'m']])}
  /* «ποιος είναι διαθέσιμος σήμερα;», «ποιος παίζει αύριο;», «ποιος είναι ελεύθερος απόψε μετά τις 21:00;»
     Ίδια δεδομένα με το πλαίσιο «Ποιος παίζει» του Ημερολογίου (whoPlaysData). Προτείνει μία ενέργεια και στέλνει μόνο μετά από «Ναι». */
  const AVAIL_WHO=K('ποιος','ποιοι','ποια','ποιον','ποιους','ποιες','κανενας','κανεις','καποιος','καποιοι','κανεναν','καποιον','who','anyone','anybody','somebody','someone');
  const AVAIL_PEOPLE=K('διαθεσιμος','διαθεσιμοι','διαθεσιμους','ελευθερος','ελευθεροι','ελευθερους','available');
  const AVAIL_DAY=K('σημερα','αποψε','αυριο','τωρα','today','tonight','tomorrow');
  const isAvailQ=t=>(words(t).some(w=>AVAIL_WHO.includes(w))||words(t).some(w=>AVAIL_PEOPLE.includes(w))&&has(t,AVAIL_DAY))&&
    has(t,K('διαθεσιμ','ελευθερ','παιζει','παιζουν','παιξει','παιξουν','δηλωσε','δηλωσει','available','free','online'))&&
    !findPos(t)&&!words(t).some(w=>AVAIL_NOT.some(g=>w.startsWith(g)));
  const AVAIL_NOT=K('ενδεκαδ','θεση','θεσεις','ροστερ','βασικ','παγκο','σκορ','γκολ','αγορα','παικτ','παιχτ','μεταγραφ','καρτα','λεφτα','χρηματα','budget','market','player');
  function availHour(t,words){const re=new RegExp('(?:^|\\s)(?:'+words.join('|')+')\\s+(?:(?:tis|tin|ta|to|the)\\s+)?(\\d{1,2})(?:[:.](\\d{2}))?(?=\\s|$)');const m=t.match(re);if(!m)return null;
    let hh=+m[1];const mm=+(m[2]||0);if(hh>=1&&hh<=11&&!has(t,K('πρωι','πμ','am')))hh+=12;return hh<=24&&mm<=59?{hh,mm}:null}
  const plainArt=n=>/^[aeiouαεηιουωάέήίόύώ]/i.test(n)?'στην':'στη';
  async function availQ(t){
    if(has(t,K('μεθαυριο','methavrio')))return say(`Ξέρω μόνο για σήμερα και αύριο, ${nm()}. Για άλλες μέρες άνοιξε το Ημερολόγιο.`,[['Ημερολόγιο',()=>go('calendar')]]);
    let R;try{R=await whoPlaysData()}catch(e){return say(`Δεν μπόρεσα να φέρω τις διαθεσιμότητες, ${nm()}. ${esc(e?.message||'')}`)}
    const wantT=has(t,K('σημερα','αποψε','τωρα','today','tonight','now')),wantA=has(t,K('αυριο','tomorrow'));
    const days=wantA&&!wantT?['tomorrow']:wantT&&!wantA?['today']:['today','tomorrow'];
    const after=availHour(t,['meta','apo','after','from']),before=availHour(t,['prin','mehri','eos','before','until']);
    const mt=myTeam(),cands=[];
    const parts=days.map(which=>{const key=R[which],lo=after?athAt(key,after.hh,after.mm):0,hi=before?athAt(key,before.hh,before.mm):Infinity;
      const L=R.lists[which].map(x=>({...x,slots:x.slots.filter(s=>s.b>lo+15*6e4&&s.a<hi)})).filter(x=>x.slots.length);
      for(const x of L){const tm=whoSuggest(x.slots,Date.now(),lo);if(tm&&tm<hi)cands.push({x,tm,which})}
      const label=(which==='today'?(has(t,K('αποψε','tonight'))?'Απόψε':'Σήμερα'):'Αύριο')+(after?` μετά τις ${String(after.hh).padStart(2,'0')}:${String(after.mm).padStart(2,'0')}`:'')+(before?` πριν τις ${String(before.hh).padStart(2,'0')}:${String(before.mm).padStart(2,'0')}`:'');
      return L.length?`${label}: ${L.map(x=>`<b>${esc(x.club.name)}</b> ${esc(x.slots.map(s=>whoSlotLabel(s,key,R.today)).join(' · '))}`).join(', ')}.`
        :`${label}: κανείς δεν έχει δηλώσει ακόμα.`});
    const B=[];let text=`Για να δω το Ημερολόγιο… ${parts.join('<br>')}`;
    const c=mt&&cands[0];
    if(c){const m=whoLeagueMatch(mt,c.x.cid),art=plainArt(c.x.club.name),at=`${c.which==='tomorrow'?'αύριο ':''}στις ${athTime(c.tm)}`,atFor=`για ${c.which==='tomorrow'?'αύριο στις':'τις'} ${athTime(c.tm)}`;
      const ask=m?`Θες να στείλω πρόταση ώρας για τον αγώνα της ${m.md}ης με την <b>${esc(c.x.club.name)}</b> ${at};`:`Θες να στείλω πρόσκληση για φιλικό ${art} <b>${esc(c.x.club.name)}</b> ${at};`;
      const doSend=async()=>{M.pending=null;
        if(c.tm<=Date.now())return say('Η ώρα πέρασε, δεν έστειλα τίποτα. Ρώτα με ξανά.');
        try{if(m)await rpc('efel_calendar_propose',{p_match:+m.id,p_time:new Date(c.tm).toISOString(),p_note:''});
          else await rpc('efel_calendar_friendly',{p_opp:+c.x.cid,p_home:true,p_time:new Date(c.tm).toISOString(),p_note:''});
          loadAll().catch(()=>{});
          return say(m?`Έστειλα την πρόταση ώρας ${atFor}. Περιμένουμε απάντηση από την ${esc(c.x.club.name)}.`:`Έστειλα την πρόσκληση ${art} ${esc(c.x.club.name)} ${atFor}. Θα σου πω όταν απαντήσει.`)}
        catch(e){return say(`Δεν στάλθηκε: ${esc(e?.message||'κάτι πήγε στραβά')}.`)}};
      const send=async()=>{S.ast.log.push(await doSend());astOpen(true)};
      const form=()=>{M.pending=null;if(m){leagueTimeForm(m.id);const i=$('#league-time');if(i)i.value=dtLocalValue(c.tm)}else{A.frNew(c.x.cid);const i=$('#fr_t0');if(i)i.value=dtLocalValue(c.tm)}};
      const doNo=()=>{M.pending=null;return say('Εντάξει, δεν στέλνω τίποτα.')},no=()=>{S.ast.log.push(doNo());astOpen(true)};
      M.pending={yes:doSend,no:doNo};
      text+=`<br>${ask}`;B.push(['Ναι, στείλε',send,1,'m'],['Άλλαξε ώρα',form,0,'m'],['Όχι',no,0,'m']);
    }else if(mt&&!days.some(d=>R.mine[d]))B.push(['Δήλωσε τη διαθεσιμότητά σου',()=>A.whoDeclare(R[days[0]]),1]);
    if(!c)B.push(['Ημερολόγιο',()=>go('calendar')]);
    return say(text,B)}
  /* efel-prod318 (Billy 13/12): «θα είμαι διαθέσιμος σήμερα 21:00–23:00 και αύριο» → δήλωση διαθεσιμότητας.
     Ο Μάκης δείχνει τι κατάλαβε και καταχωρεί μόνο μετά από «Ναι». Στη δοκιμή του διαχειριστή δεν καταχωρεί τίποτα. */
  const AVD_SELF=new Set(K('ειμαι','θα','ειμαστε','μπορω','μπορουμε','δηλωσε','δηλωσεις','δηλωσετε','δηλωσε με','καταχωρησε','γραψε','βαλε','eimai','eimaste','available','free'));
  const AVD_NOT=K('χρηματα','λεφτα','ταμειο','budget','μπατζετ','παικτ','παιχτ','θεση','ενδεκαδ','καρτα','αγορα','πως','γιατι','τι ειναι');
  function isAvailDeclare(t){const ws=words(t);
    if(ws.some(w=>AVAIL_WHO.includes(w))||AVD_NOT.some(n=>n.includes(' ')?(' '+t+' ').includes(' '+n+' '):ws.some(w=>w.startsWith(n))))return false;
    const av=ws.some(w=>/^(diathesim|elevther)/.test(w)&&!['diathesima','elevthera'].includes(w))||/(^| )(boro|borume) (na )?(pexo|pexume|paizo|paizume)( |$)/.test(t);
    if(!av)return false;const p=availDeclareParse(t,Date.now());
    return ws.some(w=>AVD_SELF.has(w))&&(p.days.length>0||!!p.from||!!p.to)||!!(p.from&&p.to)}
  const avdLabel=(x,today)=>{const tm=athTime(x.a),end=x.b===athAt(athAddDay(x.day,1))?'24:00':athTime(x.b),day=x.day===today?'Σήμερα':x.day===athAddDay(today,1)?'Αύριο':athDayLabel(x.day);
    return `${day}${x.day===today||x.day===athAddDay(today,1)?' ('+athDayLabel(x.day)+')':''} <b>${tm}–${end}</b>${end!=='24:00'&&athDay(x.b)>x.day?' (μετά τα μεσάνυχτα)':''}`};
  /* list: [{day:'YYYY-MM-DD', from:[h,m], to:[h,m], next}] */
  async function declareQ(list,{guessedEnd=false}={}){const mt=myTeam();if(!mt)return say('Χρειάζεσαι σύλλογο για να δηλώσεις διαθεσιμότητα.');
    const now=Date.now(),today=athDay(now),S0=availDeclareSlots(list,now),ok=S0.filter(x=>!x.past&&!x.bad),past=S0.filter(x=>x.past);
    if(!ok.length)return say(past.length?`Αυτή η ώρα έχει ήδη περάσει, ${nm()}. Πες μου άλλη, π.χ. «αύριο 21:00–23:00».`:`Δεν κατάλαβα το διάστημα, ${nm()}. Γράψε π.χ. «σήμερα 21:00–23:00».`,[['Ημερολόγιο',()=>go('calendar')]]);
    // ό,τι έχει ήδη δηλωθεί και καλύπτει το ίδιο διάστημα δεν ξαναμπαίνει
    let mine=[];try{const {data}=await sb.from('manager_availability').select('club_id,starts_at,ends_at').eq('club_id',+mt.id).gt('ends_at',new Date(now).toISOString());mine=(data||[]).filter(r=>String(r.club_id)===String(mt.id)).map(r=>[Date.parse(r.starts_at),Date.parse(r.ends_at)])}catch{}
    const covered=x=>mine.some(([a,b])=>a<=x.a&&b>=x.b),todo=ok.filter(x=>!covered(x)),dup=ok.filter(covered);
    const L=x=>'• '+avdLabel(x,today);
    if(!todo.length)return say(`Είσαι ήδη δηλωμένος, ${nm()}:<br>${dup.map(L).join('<br>')}`,[['Ημερολόγιο',()=>go('calendar')]]);
    const doYes=async()=>{M.pending=null;
      if(astTest())return say(`Δοκιμή: δεν καταχωρήθηκε τίποτα. Στον manager ${todo.length>1?'τα διαστήματα θα είχαν':'το διάστημα θα είχε'} δηλωθεί τώρα.`);
      const done=[],fail=[];
      for(const x of todo){const a=Math.max(x.a,Math.ceil((Date.now()+60e3)/3e5)*3e5);if(x.b-a<15*6e4){fail.push([x,'η ώρα πέρασε']);continue}
        const {error}=await sb.from('manager_availability').insert({club_id:+mt.id,starts_at:new Date(a).toISOString(),ends_at:new Date(x.b).toISOString()});
        if(error&&error.code!=='23505')fail.push([x,error.message]);else done.push({...x,a})}
      monthAvailability=null;whoPlaysCache=null;if($('#who-plays'))fillWhoPlays();
      const txt=(done.length?`Έγινε, ${nm()}! Σε δήλωσα διαθέσιμο:<br>${done.map(L).join('<br>')}<br>Οι άλλοι managers σε βλέπουν στο «Ποιος παίζει» και μπορούν να σου στείλουν πρόσκληση.`:'')
        +(fail.length?`${done.length?'<br>':''}Δεν δηλώθηκε: ${fail.map(([x,e])=>avdLabel(x,today)+' ('+esc(e)+')').join(', ')}.`:'');
      return say(txt,[['Ημερολόγιο',()=>go('calendar')]])};
    const doNo=()=>{M.pending=null;return say('Εντάξει, δεν δηλώνω τίποτα.')};
    M.pending={yes:doYes,no:doNo};
    const yes=async()=>{S.ast.log.push(await doYes());astOpen(true)},no=()=>{S.ast.log.push(doNo());astOpen(true)};
    const extra=(guessedEnd?`<br><small class="muted">Δεν μου είπες ώρα λήξης· έβαλα δύο ώρες. Αν θες άλλη, γράψ' την.</small>`:'')+(dup.length?`<br><small class="muted">Ήδη δηλωμένο: ${dup.map(x=>avdLabel(x,today)).join(', ')}.</small>`:'')+(past.length?`<br><small class="muted">Παραλείπω ό,τι έχει περάσει.</small>`:'');
    return say(`Να σε δηλώσω διαθέσιμο, ${nm()};<br>${todo.map(L).join('<br>')}${extra}`,[['Ναι, δήλωσέ το',yes,1,'m'],['Άλλη ώρα',()=>{M.pending=null;A.whoDeclare(todo[0].day)}],['Όχι',no,0,'m']])}
  function declareFromText(t){const now=Date.now(),p=availDeclareParse(t,now);let days=p.days;
    if(!days.length&&M.avail&&M.avail.until>now)days=M.avail.days;
    if(!p.from){M.avail={days:days.length?days:[athDay(now)],until:now+10*6e4};remember('avail');
      return say(`Τι ώρες, ${nm()}; Γράψε π.χ. «${days.length&&days[0]!==athDay(now)?'21:00–23:00':'σήμερα 21:00–23:00'}».`,[['Δήλωση στο Ημερολόγιο',()=>A.whoDeclare(days[0]||athDay(now))]])}
    let to=p.to,next=p.next,guessedEnd=false;if(!to){const e=p.from[0]*60+p.from[1]+120;to=[Math.floor(e/60)%24,e%60];next=e>=1440;guessedEnd=true}
    if(!days.length){const today=athDay(now),end=athAt(next?athAddDay(today,1):today,to[0],to[1]);days=[end>now+15*6e4?today:athAddDay(today,1)]}
    M.avail=null;return declareQ(days.map(day=>({day,from:p.from,to,next})),{guessedEnd})}
  function ensureLU(mt){if(!S.lu||S.lu.t!==mt.id){S.lu={...getLU(mt),t:mt.id,dirty:0};S.sel=null}if(!S.lu.bench)S.lu.bench=benchInit(mt);return S.lu}
  function lineup({player,pos}){const mt=myTeam();if(!mt)return say('Δεν έχεις σύλλογο ακόμα.');if(!player)return say('Ποιον παίκτη να βάλω; Γράψε το όνομά του όπως φαίνεται στο ρόστερ.');
    if(!(mt.roster||[]).some(r=>r.pid===player.id))return say(`Ο ${esc(player.name)} δεν είναι στο ρόστερ σου.`,[['Κάρτα παίκτη',()=>A.pinfo(player.id),0,'m']]);
    const L=ensureLU(mt),slots=FORM[L.f].map(([p],i)=>({p,i}));pos=pos||player.pos;
    let cand=slots.filter(s=>s.p===pos);const near=!cand.length;if(near)cand=slots.filter(s=>grp(s.p)===grp(pos));
    if(!cand.length)return say(`Το ${esc(L.f)} δεν έχει θέση ${esc(pos)}. Θέσεις: ${slots.map(s=>s.p).join(', ')}.`,[['Ενδεκάδα',()=>go('squad')]]);
    if(cand.some(s=>L.xi[s.i]===player.id))return say(`Ο ${esc(player.name)} παίζει ήδη ${esc(pos)}.`,[['Ενδεκάδα',()=>go('squad')]]);
    const s=cand.slice().sort((a,b)=>(L.xi[a.i]?pl(L.xi[a.i]).ovr:-1)-(L.xi[b.i]?pl(L.xi[b.i]).ovr:-1))[0],out=L.xi[s.i]?pl(L.xi[s.i]):null,from=L.xi.indexOf(player.id);
    const note=from>=0?` Ο ${out?esc(out.name):'κενός'} πάει στη θέση ${FORM[L.f][from][0]}.`:out?` Βγαίνει ο ${esc(out.name)} (${out.ovr}).`:'';
    return say(`<b>${esc(player.name)}</b> (${player.pos} · ${player.ovr}) στη θέση <b>${s.p}</b>${near?` (το ${esc(L.f)} δεν έχει ${esc(pos)}, αυτή είναι η πιο κοντινή)`:''}.${note}${grp(player.pos)!==grp(s.p)?' Προσοχή: εκτός θέσης.':''}`,[['Εφαρμογή',()=>{ensureLU(mt);A.slot2(s.i,player.id);goHash('#squad');toast('Η ενδεκάδα άλλαξε· αποθηκεύεται αυτόματα')},1],['Άκυρο',()=>astOpen(false),0,'m']])}
  function formation(f){const mt=myTeam();if(!mt)return say('Δεν έχεις σύλλογο ακόμα.');if(!FORM[f])return say(`Διαθέσιμοι σχηματισμοί: ${Object.keys(FORM).join(', ')}.`);
    return say(`Σχηματισμός <b>${esc(f)}</b>;`,[['Εφαρμογή',()=>{const L=ensureLU(mt);L.f=f;L.dirty=1;S.sel=null;goHash('#squad');render(true)},1],['Άκυρο',()=>astOpen(false),0,'m']])}
  function playerInfo(p){if(!p)return say('Δεν βρήκα τον παίκτη. Δοκίμασε με το επώνυμο όπως γράφεται στο παιχνίδι.');const own=ownerOf(p.id);
    return say(`<b>${esc(p.name)}</b> · ${esc(p.pos)} · ${p.efhubBase??p.ovr} · αξία ${exactMoney(p.price||MINP)}${own?' · στη '+esc(own.name):' · ελεύθερος'}.`,[['Κάρτα παίκτη',()=>A.pinfo(p.id),1,'m']])}
  function clubInfo(c){if(!c)return say('Δεν βρήκα τον σύλλογο.',[['Ομάδες',()=>go('teams')]]);
    return say(`<b>${esc(c.name)}</b>${c.manager?' · manager: '+esc(S.names[c.manager]||'—'):' · χωρίς manager'}.`,[['Στοιχεία συλλόγου',()=>A.tinfo(c.id),1,'m']])}
  const HELP=say(`Γράψε με δικά σου λόγια, για παράδειγμα:<br>· «φιλικό με Arsenal μεθαύριο στις 20:00» και μετά «και με την Inter;»<br>· «βάλε τον Carvajal δεξί μπακ»<br>· «πόσα χρήματα έχω;» · «τι πρέπει να κάνω;»<br>· «έχω προτάσεις;» · «ποιοι δεν έχουν ενεργοποίηση;»<br>· «βρες μου στόπερ κάτω από 2 εκατ. πάνω από 78»<br>· «σύγκρινε Haaland με Mbappé» · «ποιος είναι πρώτος;»<br>· «είναι ανοιχτή η μεταγραφική;» · «πώς δηλώνω σκορ;»<br>· «μήνυμα στον manager της Inter»<br>· «παίξαμε φιλικό με την Inter 2-1» · «βρήκα παίκτη που δεν είναι στη λίστα»<br>· «Πρόβλημα: …» για κάτι που δεν δουλεύει`);

  /* ---------- prod98: περισσότερες απαντήσεις χωρίς API ---------- */
  const words=t=>t.split(' ').filter(Boolean);
  // ανεκτικό στα ορθογραφικά: ακριβές κομμάτι ή λέξη ≥6 γραμμάτων με ομοιότητα ≥ .8
  const hasF=(t,ws)=>{if(has(t,ws))return true;const tw=words(t).filter(w=>w.length>=5);return ws.some(w=>w.length>=6&&tw.some(x=>dice(x,w)>=.8||x.length>=6&&w.startsWith(x.slice(0,6))&&dice(x,w)>=.7))};
  const M={intent:null,club:null,player:null,when:null,pending:null,avail:null};   // μνήμη συζήτησης για «και με την Arsenal;», «βάλ' τον αριστερά»
  const remember=(intent,o={})=>{M.intent=intent;if(o.club!==undefined)M.club=o.club;if(o.player!==undefined)M.player=o.player;if(o.when!==undefined)M.when=o.when};
  function rankPlayers(ws,pool){return pool.map(p=>({p,s:scoreName(p.name,ws)+(p.ovr||0)/10000})).sort((a,b)=>b.s-a.s)}
  // αν δύο παίκτες ταιριάζουν σχεδόν το ίδιο, ρωτά με κουμπιά αντί να μαντέψει ή να καλέσει το API
  function pickOrAsk(ws,pool,then,min=.7,cover=false){const r=rankPlayers(ws,pool).filter(x=>x.s>=min&&(!cover||covered(x.p,ws)));if(!r.length)return null;
    if(r[1]&&r[0].s-r[1].s<.04&&r[0].p.name!==r[1].p.name)return say('Ποιον εννοείς;',r.slice(0,3).map(x=>[`${x.p.name} (${x.p.pos} ${x.p.ovr})`,()=>{const o=then(x.p);astPush(o)},0,'m']));
    return then(r[0].p)}
  function todo(){const mt=myTeam();if(!mt)return say('Δεν έχεις σύλλογο ακόμα. Ανάλαβε έναν από τη σελίδα Ομάδες.',[['Ομάδες',()=>go('teams')]]);const L=myTodoItems(mt);
    if(!L.length)return say('Καμία εκκρεμότητα αυτή τη στιγμή. 👌');
    return say(`Έχεις ${L.length} ${L.length>1?'εκκρεμότητες':'εκκρεμότητα'}:<br>${L.slice(0,6).map(x=>'· <b>'+x.t+'</b> <small>'+x.s+'</small>').join('<br>')}`,L.filter(x=>String(x.a||'').startsWith('#')).slice(0,3).map(x=>[String(x.t).replace(/<[^>]+>/g,'').slice(0,28),()=>goHash(x.a)]))}
  function offersQ(){const mt=myTeam();if(!mt)return say('Δεν έχεις σύλλογο ακόμα.');const O=S.offers.filter(o=>(o.status==='open'||o.status==='agreed')&&(o.from===mt.id||o.to===mt.id));
    if(!O.length)return say('Δεν έχεις ανοιχτές προτάσεις.',[['Μεταγραφές',()=>go('transfers')]]);
    const mine=O.filter(o=>o.status==='open'&&o.turn===mt.id);
    return say(`${O.length} ${O.length>1?'προτάσεις σε εξέλιξη':'πρόταση σε εξέλιξη'}${mine.length?`, <b>${mine.length} ${mine.length>1?'περιμένουν':'περιμένει'} δική σου απάντηση</b>`:''}:<br>${O.slice(0,5).map(o=>`· ${esc(pl(o.pid).name)} · ${tname(o.from===mt.id?o.to:o.from)} · ${exactMoney(o.gp||0)}${o.status==='agreed'?' · προσυμφωνία':o.turn===mt.id?' · <b>σειρά σου</b>':''}`).join('<br>')}`,[['Μεταγραφές',()=>go('transfers')]])}
  const GRPW=[[K('τερματοφυλακ','τερματοφυλακες','gk','keepers'),'GK'],[K('αμυντικ','αμυνα','defenders','amintik'),'DEF'],[K('μεσους','μεσοι','χαφ','μεσαιο','midfield','mesous'),'MID'],[K('επιθετικους','επιθετικοι','επιθεση','forwards','epithetik'),'FWD']];
  function squadQ(t){const mt=myTeam();if(!mt)return null;const R=(mt.roster||[]).map(r=>({r,p:pl(r.pid)}));
    /* 06/12: το «άδειο ρόστερ» μόνο σε ερώτηση για το ρόστερ· αλλιώς η φράση συνεχίζει στους άλλους κανόνες και στο AI */
    if(!R.length)return [K('ενεργοποιηση','ενεργοποιησ','ανενεργ','activation','energopoi'),K('συμβολαι','ληγουν','λήξη','ληγει','contract','simvolai'),K('ακριβοτερ','ακριβος','ακριβη','ρεκορ','priciest','akrivoter'),K('καλυτερ','δυνατοτερ','κορυφαι','best','kaliter'),K('ποσους παικτες','ποσοι παικτες','ποσα ατομα','μεγεθος ροστερ','how many players'),K('ροστερ','rost','roster')].some(k=>hasF(t,k))?say('Το ρόστερ σου είναι άδειο.',[['Αγορά',()=>go('market')]]):null;
    const line=x=>`· ${esc(x.p.name)} · ${x.p.pos} · ${x.p.ovr}`;
    if(hasF(t,K('ενεργοποιηση','ενεργοποιησ','ανενεργ','activation','energopoi'))){const X=R.filter(x=>x.r.activation!=='active');
      return say(X.length?`Χωρίς ενεργοποίηση (${X.length}):<br>${X.map(x=>line(x)+(x.r.deadline?` · ως ${esc(fmtDT(x.r.deadline))}`:'')).join('<br>')}<br>Χωρίς ενεργοποίηση δεν παίζουν, ούτε στον πάγκο.`:'Όλες οι κάρτες σου είναι ενεργοποιημένες. ✓',[['Ρόστερ',()=>go('club:roster')]])}
    if(hasF(t,K('συμβολαι','ληγουν','λήξη','ληγει','contract','simvolai'))){const sn=cfg().seasonNo||1,X=R.filter(x=>x.r.cu!=null&&x.r.cu<=sn).sort((a,b)=>b.p.ovr-a.p.ovr);
      return say(X.length?`Συμβόλαια που λήγουν στο τέλος της σεζόν ${sn} (${X.length}):<br>${X.slice(0,8).map(line).join('<br>')}`:'Κανένα συμβόλαιο δεν λήγει φέτος.',[['Συμβόλαια',()=>go('club:contracts')]])}
    if(hasF(t,K('ακριβοτερ','ακριβος','ακριβη','ρεκορ','priciest','akrivoter'))){const x=R.slice().sort((a,b)=>b.r.paid-a.r.paid)[0];return say(`Η ακριβότερη μεταγραφή σου: <b>${esc(x.p.name)}</b> για ${exactMoney(x.r.paid)}.`,[['Κάρτα',()=>A.pinfo(x.p.id),0,'m']])}
    if(hasF(t,K('καλυτερ','δυνατοτερ','κορυφαι','best','kaliter'))){const g=GRPW.find(([w])=>hasF(t,w));const X=R.filter(x=>!g||grp(x.p.pos)===g[1]).sort((a,b)=>b.p.ovr-a.p.ovr).slice(0,5);
      if(!X.length)return say('Δεν έχεις παίκτες σε αυτή τη γραμμή.',[['Αγορά',()=>go('market')]]);return say(`${g?'Οι καλύτεροι στη γραμμή':'Οι καλύτεροί σου'}:<br>${X.map(line).join('<br>')}`,[['Ρόστερ',()=>go('club:roster')]])}
    if(hasF(t,K('ποσους παικτες','ποσοι παικτες','ποσα ατομα','μεγεθος ροστερ','how many players'))){const c={GK:0,DEF:0,MID:0,FWD:0};for(const x of R)c[grp(x.p.pos)]++;
      return say(`Έχεις <b>${R.length}</b> ${R.length===1?'παίκτη':'παίκτες'}: ${c.GK} τερματοφύλακες, ${c.DEF} αμυντικούς, ${c.MID} μέσους, ${c.FWD} επιθετικούς.`,[['Ρόστερ',()=>go('club:roster')]])}
    const g=GRPW.find(([w])=>hasF(t,w));if(g&&hasF(t,K('μου','εχω','δικους μου','mou','my'))){const X=R.filter(x=>grp(x.p.pos)===g[1]).sort((a,b)=>b.p.ovr-a.p.ovr);
      return say(`${X.length} στη γραμμή:<br>${X.map(line).join('<br>')}`,[['Ρόστερ',()=>go('club:roster')]])}
    return null}
  // prod111: «πατάω το κουμπί … και δεν δουλεύει» → καταγραφή και ειδοποίηση προτεραιότητας στη διοργάνωση
  const FBW=K('δεν δουλευ','δε δουλευ','δεν λειτουργ','δε λειτουργ','δεν ανοιγ','δεν φορτων','δεν εμφανιζ','δεν πατιεται','δεν κανει τιποτα','κολλησ','κολλαει','σφαλμα','χαλασ','παραπον','bug','error','feedback','glitch');
  const isFeedback=t=>has(t,FBW)||/^(provlima|parapono|feedback|bug) ?:?/.test(t);
  function feedbackQ(raw){const body=String(raw).trim().slice(0,1000);if(!S.me)return say('Συνδέσου πρώτα για να το στείλω στη διοργάνωση.');
    return say(`Το έγραψα: «${esc(body.slice(0,180))}». Να το στείλω στη διοργάνωση να το δει κατά προτεραιότητα;`,[['Στείλε στη διοργάνωση',async()=>{
      try{await rpc('efel_feedback_send',{p_body:body,p_page:(location.hash||'#home').slice(0,60),p_ua:navigator.userAgent.slice(0,200)});astPush(say('Έφυγε. Η διοργάνωση ειδοποιήθηκε και θα το δει κατά προτεραιότητα· όταν φτιαχτεί, θα σου έρθει ειδοποίηση.'))}
      catch(e){const m=String(e?.message||'');astPush(say(/could not find|does not exist|PGRST202|schema cache/i.test(m)?'Η αναφορά προβλημάτων ενεργοποιείται σε λίγο. Μέχρι τότε γράψε το στη διοργάνωση με ιδιωτικό μήνυμα.':esc(m||'Δεν στάλθηκε. Δοκίμασε ξανά σε λίγο.')))}},1,'m'],['Άκυρο',()=>astOpen(true),0,'m']])}
  function windowQ(){return say(`Μεταγραφική: <b>${esc(windowText())}</b>.${lateUntil()?` Έχεις ειδική περίοδο νέου manager ως ${esc(fmtDT(new Date(lateUntil())))}.`:''}`,[['Αγορά',()=>go('market')],['Πώς λειτουργεί',()=>A.help('window'),0,'m']])}
  function paceQ(){const P=S.pace;if(!P||!P.stage)return say('Αυτή τη στιγμή δεν υπάρχει ψηφοφορία ρυθμού λίγκας. Ισχύουν οι ημερομηνίες.',[['Τι είναι',()=>A.help('pace'),0,'m']]);
    return say(`Ρυθμός λίγκας: <b>${P.votes}/${P.need}</b> πάτησαν «${esc(P.label)}».${P.my_voted?' Έχεις πατήσει.':P.my_why?' Εσύ: '+esc(P.my_why):' Δεν έχεις πατήσει ακόμα.'}`,[['Αρχική',()=>go('home')]])}
  function leaderQ(t){const lg=S.leagues.find(l=>l.kind!=='human'&&t.includes(T(l.name).split(' ')[0]))||S.leagues.find(l=>l.kind==='human');if(!lg)return null;const st=standings(lg.id).slice(0,3);
    return say(`${esc(lg.name)}: ${st.map((s,i)=>`${i+1}. ${tname(s.id)} ${s.pts}β`).join(' · ')}`,[['Βαθμολογία',()=>{S.lg=lg.id;go('table')}]])}
  // «βρες μου στόπερ κάτω από 2 εκατ. πάνω από 80»
  function marketQ(t,raw){const pos=findPos(t),g=GRPW.find(([w])=>hasF(t,w));let m,pmax='',omin='',omax='';
    if((m=raw.replace(',','.').match(/(?:κάτω από|κατω απο|έως|εως|μέχρι|μεχρι|max|<)\s*(\d+(?:\.\d+)?)\s*(εκ|m|μ|εκατ)?/i)))pmax=m[1];
    if((m=raw.match(/(?:πάνω από|πανω απο|από|απο|min|>)\s*(\d{2})(?!\d)\s*(?:ovr|rating|γενικ)?/i))||(m=raw.match(/\b(\d{2})\+/)))omin=m[1];
    if(!omin&&(m=raw.match(/(?:^|\s)([6-9]\d)(?![\d.,]|\s*(?:εκ|m\b|μ\b|εκατ|€))/i)))omin=m[1];
    if(pmax&&+pmax>500)pmax='';
    S.sf={...S.sf,q:'',pos:pos?.code||'',g:pos?'':(g?.[1]||''),pmax,omin,omax,offset:0,av:hasF(t,K('ελευθερ','free','eleuther'))?'free':(S.sf?.av||'free')};
    const d=[pos?.code||(g?{GK:'τερματοφύλακες',DEF:'αμυντικοί',MID:'μέσοι',FWD:'επιθετικοί'}[g[1]]:''),pmax?`έως ${pmax} εκατ.`:'',omin?`${omin}+`:''].filter(Boolean).join(' · ');
    return {...say(`Ανοίγω την Αγορά με φίλτρα${d?': '+esc(d):''}.`),run:()=>{go('market');render(true)}}}
  const RULES=[[K('screenshot','σκρινσοτ','δηλωση σκορ','δηλωνω σκορ','πως δηλωνω','σκορ','προθεσμια'),'score','Δήλωση σκορ'],[K('φιλικ','friendly'),'friendly','Φιλικά'],[K('ρυθμος','ομοφωνι','προχωρα','ολοκληρωσα'),'pace','Ρυθμός λίγκας'],
    [K('μεταγραφικ','παραθυρ','window'),'window','Μεταγραφική'],[K('συνομιλ','ειδοποιησ','notification','καμπανακι'),'talk','Συνομιλία και ειδοποιήσεις'],[K('ενεργοποι','activation'),'activation','Ενεργοποίηση κάρτας'],
    [K('αντιπροτασ','πως κανω προταση','προτασεις','offer'),'offers','Προτάσεις'],[K('αξια','τιμες','τιμη παικτη','tier'),'tiers','Αξία παίκτη'],[K('αποθεμα','reserve'),'reserve','Απόθεμα ρόστερ'],[K('ενσταση','καταγγελ','complaint'),'complaints','Ενστάσεις']];
  function rulesQ(t){for(const [ws,k,l] of RULES)if(hasF(t,ws))return {...say(`Ανοίγω τη βοήθεια: ${l}.`),run:()=>A.help(k)};return null}
  function astPush(o){if(!o)return;S.ast.log.push(o);if(o.run){if(astShown())closeM();o.run();return}astOpen(true)}
  const SMALL=[[K('γεια','καλησπερα','καλημερα','καλησπερα σου','hello','hi','geia','kalispera','kalimera'),()=>say(`Γεια σου${S.names[S.me]?', '+esc(PERS.name()):''}! Τι να κάνουμε;`)],
    [K('τι κανεις','τι κανετε','τι λεει','τι λες','τι γινεται','πως εισαι','πως παει','ολα καλα'),()=>say(PERS.pick([`Τι να κάνω${S.names[S.me]?', '+esc(PERS.name()):''}, τρέχω με τις εκκρεμότητες της ομάδας. Θες κάτι;`,'Όλα καλά εδώ, δουλεύουμε. Πες μου τι χρειάζεσαι.','Μια χαρά, με τα χαρτιά της ομάδας μέχρι το λαιμό. Τι να κοιτάξω;']))],
    [K('ευχαριστω','thanks','thank you','efxaristo','ευχαριστουμε','merci'),()=>say('Να ’σαι καλά! Ό,τι άλλο χρειαστείς, εδώ είμαι.')],[K('μπραβο','τελειο','ωραιος','bravo'),()=>say('😊')]];

  /* ---------- τοπικός αναλυτής ---------- */
  async function local(raw){const ns=astNames();const t=words(T(raw)).filter(w=>!isAstName(w,ns)).join(' ');if(!t)return null;const mt=myTeam();const n=words(t).length;
    // ό,τι έχει ήδη απαντήσει το API για την ίδια φράση
    if(M.pending){const p=M.pending;M.pending=null;if(n<=3&&has(t,K('ναι','ναι στειλε','στειλε','οκ','ok','yes','βεβαιως','φυσικα','nai')))return await p.yes();if(n<=3&&has(t,K('οχι','οχι ευχαριστω','ασ το','no','ohi')))return p.no()}
    const learned=LS.get('ast_learn',{})[t];if(learned)return fromIntent(learned);
    if(/^(help|voithia|ti mporis|ti kanis|\?)/.test(t)||has(t,K('βοηθεια','τι μπορεις','τι ξερεις')))return HELP;
    if(isAvailDeclare(t))return declareFromText(t);
    if(M.intent==='avail'&&M.avail?.until>Date.now()){const p=availDeclareParse(t,Date.now());if(p.from&&n<=8)return declareFromText(t)}
    {const ex=explainQ(t);if(ex?.remote)return null;if(ex)return ex}
    for(const [ws,f] of SMALL)if(n<=4&&ws.some(w=>(' '+t+' ').includes(' '+w+' ')||t===w))return f();
    if(isAvailQ(t))return availQ(t);
    if(isFeedback(t))return feedbackQ(String(raw).replace(/^\s*(πρόβλημα|προβλημα|παράπονο|παραπονο)\s*:\s*/i,'')||raw);
    // συνέχεια συζήτησης: «και με την Arsenal;», «και ο Vinicius;», «βάλ' τον αριστερό μπακ»
    const follow=/^(kai|ke|ki|and|ok ke|me|with) /.test(t)||n<=2&&/ (me|with) /.test(' '+t);
    if(follow&&M.intent==='friendly'){const c=findClub(t,{exclude:mt?.id});if(c){const w=parseWhen(t),keep=w.date||w.hh!==null?w:M.when||{};remember('friendly',{club:c,when:keep});return friendly({club:c,...keep})}}
    if(M.player&&/\b(ton|afton|ton idio|him)\b/.test(t)){const pos=findPos(t);if(pos)return lineup({player:M.player,pos:pos.code})}
    if(has(t,K('συγκρινε','συγκριση','σε σχεση με','vs','compare','sigkrine'))){const parts=t.replace(/sigkrine|sigkrisi|compare|se sxesi me/g,' ').split(/ (?:me|vs|kai|with|and|ή|i) /).map(s=>playerWords(s)).filter(x=>x.length);
      if(parts.length>=2){const a=await anyPlayer(parts[0]),b=await anyPlayer(parts[1]);if(a&&b&&a.id!==b.id){remember('player',{player:b});return {...say(`Σύγκριση ${esc(a.name)} – ${esc(b.name)}.`),run:()=>openM(compareHTML(a.id,b.id))}}}}
    const past=has(t,K('παιξαμε','παιξαμε','επαιξα','επαιξαμε','κερδισαμε','κερδισα','χασαμε','εχασα','φεραμε ισοπαλια','ηρθαμε ισοπαλια','τελειωσε','τελειωσαμε','νικησαμε','νικησα','played','we won','we lost'));
    if(past&&!has(t,K('ποτε','θα ','αυριο','μεθαυριο','αποψε')))return resultQ(findClub(t,{exclude:mt?.id}),hasF(t,K('φιλικ','filik','friendly')),t,raw);
    if(has(t,K('δεν ειναι στη λιστα','δεν υπαρχει στη λιστα','δεν τον βρισκω','δεν το βρισκω','δεν ειναι στην αγορα','δεν υπαρχει στην αγορα','δεν εμφανιζεται στην αγορα','ανακαλυψη','ανακαλυψα','scouting','σκαουτινγκ'))||has(t,K('βρηκα'))&&has(t,K('παικτη','παιχτη','φυνταν','ταλεντ','λιστα'))){
      const nmx=String(raw).match(/(?:βρήκα|βρηκα|ανακάλυψα|ανακαλυψα)\s+(?:τον|την|το|έναν|εναν|ένα|ενα)?\s*([A-Za-zÀ-ÿĀ-žΑ-Ωα-ωάέήίόύώϊϋΐΰ'.-]+(?:\s+[A-ZÀ-ÞΑ-ΩΆ-Ώ][A-Za-zÀ-ÿĀ-ž'.-]+)?)/);return scoutQ(nmx?.[1])}
    if(hasF(t,K('φιλικ','filik','friendly'))){const w=parseWhen(t),c=findClub(t,{exclude:mt?.id});remember('friendly',{club:c,when:w});return friendly({club:c,miss:/(^| )(me|with) /.test(t),...w})}
    const fm=raw.match(/\b([345])\s*-\s*(\d)\s*-\s*(\d)(?:\s*-\s*(\d))?\b/);if(fm&&has(t,K('σχηματισμ','παιξε','παιζουμε','βαλε','formation','sxima','σχημα','συστημα')))return formation(fm.slice(1).filter(Boolean).join('-'));
    if(hasF(t,K('μηνυμα','γραψε στον','στειλε στον','message','minima'))&&!hasF(t,K('συνομιλ','ολους','chat'))){const c=findClub(t,{exclude:mt?.id});if(c?.manager)return {...say(`Ανοίγω τη συζήτηση με τον manager της ${esc(c.name)}.`),run:()=>dmOpen(c.manager)};if(c)return say(`Η ${esc(c.name)} δεν έχει manager.`)}
    if(hasF(t,K('συνομιλ','σε ολους','στους υπολοιπους','chat'))&&hasF(t,K('γραψε','στειλε','πες','ανοιξε','write','send'))){const msg=raw.replace(/^.*?(?:συνομιλία|συνομιλια|όλους|ολους|chat)\s*[:,-]?\s*/i,'').trim();
      return {...say('Ανοίγω τη Συνομιλία.'),run:()=>{S.hubTab='chat';LS.set('hub','chat');astOpen(false);setTimeout(()=>{const q=$('#chat_q');if(q&&msg&&msg!==raw)q.value=msg.slice(0,500)},60)}}}
    const pos=findPos(t);
    if(pos&&(has(t,K('βαλε','βαλτε','βαζω','να παιξει','παιξε','μπει','vale','put','play'))||mt&&playerWords(t,pos.w.split(' ')).length)&&!hasF(t,K('βρες','ψαχνω','θελω','αγορα','find','search','κατω απο','εκατ'))){
      const ws=playerWords(t.replace(pos.w,' '),[]);if(!ws.length&&M.player)return lineup({player:M.player,pos:pos.code});
      const verb=has(t,K('βαλε','βαλτε','vale','put'));const r=pickOrAsk(ws,rosterPlayers(mt),p=>{remember('lineup',{player:p});return lineup({player:p,pos:pos.code})},.72,!verb);if(r)return r;
      if(has(t,K('βαλε','βαλτε','vale','put')))return lineup({player:ws.length?await anyPlayer(ws):null,pos:pos.code})}
    if((pos||GRPW.some(([w])=>hasF(t,w)))&&hasF(t,K('βρες','ψαχνω','θελω','χρειαζομαι','αγορα','find','search','looking','vres','psaxno','κατω απο','εκατ')))return marketQ(t,raw);
    if(hasF(t,K('εκκρεμοτητ','τι πρεπει να κανω','τι εχω να κανω','τι μενει','todo','ekkremot','pending')))return todo();
    if(hasF(t,K('προτασ','προσφορ','offers','protasi'))&&!hasF(t,K('πως','κανονισμ','πως λειτουργ')))return offersQ();
    if(hasF(t,K('ρυθμος λιγκας','ψηφοφορια','ποσοι πατησαν','pace')))return paceQ();
    if(hasF(t,K('μεταγραφικ','παραθυρο','window','metagrafik'))&&hasF(t,K('ανοιχτ','ανοιγει','κλεινει','ποτε','ειναι','open','πότε')))return windowQ();
    const sq=squadQ(t);if(sq)return sq;
    if(hasF(t,K('χρημα','λεφτα','ταμειο','μπατζετ','budget','xrimata','lefta','money','κεφαλαιο','προυπολογισμ'))||words(t).includes('diathesima'))return money();
    if(has(t,K('ποτε','pote','when'))&&has(t,K('παιζουμε','παιζω','παιξουμε','παιξω','αγων','ματς','paizoume','paizo','mats'))&&!hasF(t,K('φιλικ'))){const c=findClub(t,{exclude:mt?.id});if(c)return matchWith(c)}
    if(has(t,K('επομεν','ποτε παιζουμε','ποιον παιζουμε','ποιον παιζω','next','epomen'))&&has(t,K('αγων','ματς','αντιπαλ','παιζουμε','παιζω','match','agon','mats')))return nextMatch();
    if(hasF(t,K('πρωτος','πρωτη','κορυφη','ποιος ηγειται','leader','protos'))&&!hasF(t,K('σκορερ')))return leaderQ(t);
    if(has(t,K('θεση','σε ποια','vathmo','βαθμους','ποσους βαθμους'))&&has(t,K('βαθμολογ','θεση μας','θεση μου','βαθμους','ειμαστε','vathmolog')))return table();
    if(hasF(t,K('πως','τι ισχυει','κανονας','κανονισμ','επιτρεπεται','γινεται να','how','pos'))){const r=rulesQ(t);if(r)return r}
    if(has(t,K('manager','μανατζερ','προπονητ'))){const c=findClub(t);if(c)return clubInfo(c)}
    const pg=pageFor(t),nav=has(t,K('ανοιξε','παμε','δειξε','πηγαινε','θελω','open','go','anixe','pame'));
    if(pg&&(nav||n<=3))return {...say(`Ανοίγω: ${pg.l}.`),run:()=>go(pg.r)};
    const c=findClub(t);if(c&&n<=4&&words(t).filter(w=>w.length>2&&!STOP.has(w)&&!CHAT.has(w)).length<=2){remember('club',{club:c});return clubInfo(c)}
    const ask=has(t,K('δειξε','βρες','ποσο','καρτα','ποιος εχει','αξια','show','find','dixe','vres','poso'));
    const ws=playerWords(t);if(ws.length&&ws.length<=(ask?4:2)){const mine=rankPlayers(ws,rosterPlayers(mt))[0];
      if(mine&&mine.s>=.8&&covered(mine.p,ws)){remember('player',{player:mine.p});return playerInfo(mine.p)}
      const p=await anyPlayer(ws,!ask);if(p&&covered(p,ws)){remember('player',{player:p});return playerInfo(p)}}
    if(pg)return {...say(`Ανοίγω: ${pg.l}.`),run:()=>go(pg.r)};
    const r=rulesQ(t);if(r)return r;
    return null}
  // πότε αξίζει να ρωτήσουμε το API: όχι για μία-δύο άγνωστες λέξεις ή ασυναρτησίες
  function worthRemote(raw,fu){const t=T(raw),ws=words(t).filter(w=>w.length>2&&!STOP.has(w));if(fu)return t.length>=4&&/[a-z]{2}/.test(t);/* 06/12: συνέχεια συζήτησης με το AI → πάντα στο AI */return ws.length>=2&&t.length>=8&&/[a-z]{3}/.test(t)}
  function learn(raw,intent){if(!intent||!intent.intent||['help','unknown','chat','other','feedback','scout'].includes(intent.intent)||intent.date||intent.time)return;
    const L=LS.get('ast_learn',{}),k=T(raw);L[k]=intent;const ks=Object.keys(L);if(ks.length>150)delete L[ks[0]];LS.set('ast_learn',L)}

  /* 06/12 (Claude): σύντομα πραγματικά στοιχεία της λίγκας για τον βοηθό (μόνο ό,τι βλέπει ήδη ο manager) */
  function facts(){const c=cfg(),mt=myTeam(),F=[],strip=h=>String(h||'').replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim(),eu=u=>strip(exactMoney(u));
    try{F.push(`Φάση: ${({draft:'χτίσιμο ομάδων',season:'σεζόν',offseason:'εκτός σεζόν'})[c.phase]||c.phase||'—'} · σεζόν ${c.seasonNo??1} · μεταγραφική: ${c.phase==='draft'?'κλειστή, ανοίγει 24 ώρες με την έναρξη της σεζόν':strip(windowText())}`);
      F.push(c.biddingOpen?`Γύρος κρυφών προσφορών ${c.round} ανοιχτός ως ${c.deadline}, έως ${c.bidsPerRound} προσφορές ανά γύρο`:'Κανένας ανοιχτός γύρος κρυφών προσφορών');
      F.push(`Όριο κρυφών προσφορών: ${c.bidsPerRound||8} ανά γύρο, ${(c.bidsPerRound||8)+1} για managers Level 3 και πάνω (προνόμιο Level). Ο δικός μου manager: Level ${lvl(S.me)||1}, όριο ${bidLimit()}. Levels: ${Object.entries(LV_PERK).slice(0,4).map(([k,v])=>'L'+k+' '+v).join('· ')}`);
      if(c.phase==='draft')F.push(`Έναρξη σεζόν: αυτόματα μόλις κλείσει ο 4ος (τελευταίος) γύρος του χτισίματος${c.biddingOpen&&c.deadline?' (κλείνει '+c.deadline+' ή νωρίτερα αν πατήσουν «Ολοκλήρωσα» και οι 8)':''}. Την ίδια μέρα: 1η αγωνιστική, προτεινόμενες ημερομηνίες για όλη τη σεζόν (αγωνιστική κάθε ${c.mdEvery||2} μέρες) και μεταγραφική 24 ωρών. Οι παλιές ημερομηνίες (μεταγραφική Δευ 14/12, πρεμιέρα Τρί 15/12) δεν ισχύουν.`);
      else if(c.seasonStart)F.push(`1η αγωνιστική (προτεινόμενη): ${fmtD(new Date(c.seasonStart+'T12:00:00Z'))}`);
      F.push(`Ρόστερ: όριο ${MAXR}, στο χτίσιμο έως ${c.buildMax||SQT}, για να δηλώσεις σκορ τουλάχιστον ${c.squadMin||23}${c.minZone?`, ελάχιστα GK ${c.minZone.GK} DEF ${c.minZone.DEF} MID ${c.minZone.MID} FWD ${c.minZone.FWD}`:''}, μέγιστα GK ${QUOTA.GK} DEF ${QUOTA.DEF} MID ${QUOTA.MID} FWD ${QUOTA.FWD}`);
      F.push(`Έσοδα: νίκη ${eu(c.winBonus)}, ισοπαλία ${eu(c.drawBonus)}, φιλικό ${eu(c.frFee)} + νίκη ${eu(c.frWin)}, έως ${c.frWeek} πληρωμένα φιλικά ανά μισό`);
      const st=mt?standings(mt.league_id):standings(S.lg);if(st[0])F.push(`Πρώτος: ${S.all.find(t=>t.id===st[0].id)?.name||'—'} με ${st[0].pts??0} β.`);
      if(mt){const f=astFin()||{},R=rosterPlayers(mt),z={GK:0,DEF:0,MID:0,FWD:0};R.forEach(p=>z[grp(p.pos)]=(z[grp(p.pos)]||0)+1);
        const i=st.findIndex(x=>x.id===mt.id);F.push(`Ο σύλλογός μου: ${mt.name}, θέση ${i+1}/${st.length}, ${st[i]?.pts??0} βαθμοί`);
        F.push(`Ελεύθερα χρήματα: ${eu(f.free??mt.budget)} (σε προσφορές ${eu(f.in_bids||0)}, σε προτάσεις ${eu(f.in_offers||0)}, απόθεμα ${eu(f.reserve||0)})`);
        F.push(`Ρόστερ μου: ${R.length} παίκτες (GK ${z.GK}, DEF ${z.DEF}, MID ${z.MID}, FWD ${z.FWD})`);
        const nx=myMatchesRanked(mt)[0]?.m;if(nx){const o=S.all.find(t=>t.id===(nx.home===mt.id?nx.away:nx.home));F.push(`Επόμενος αγώνας: ${nx.md}η αγωνιστική με ${o?.name||'—'} ${nx.home===mt.id?'(εντός)':'(εκτός)'}, προτεινόμενη ${fmtD(mdDate(nx.md))}${nx.tagreed?', ώρα '+fmtDT(nx.tagreed):''}`)}
        const td=myTodoItems(mt);if(td?.length)F.push(`Εκκρεμότητες: ${td.length}`)}
    }catch(e){}
    try{const H=S.all.filter(t=>!t.is_auto&&!t.guest),M=H.filter(t=>t.manager);
      F.push(`Σύλλογοι με manager: ${M.length} από ${H.length}${M.length?': '+M.map(t=>t.name+' ('+(S.names[t.manager]||'manager')+')').join(', '):''}${H.length>M.length?'. Χωρίς manager: '+H.filter(t=>!t.manager).map(t=>t.name).join(', '):''}`)}catch(e){}
    return F.join('\n').slice(0,2400)}
  /* σύντομος κανονισμός για τον Μάκη (efel-prod257): να απαντά σε κανόνες αντί να παραπέμπει. Οι αριθμοί έρχονται από τις ρυθμίσεις. */
  function rules(){const c=cfg(),strip=h=>String(h||'').replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim(),eu=u=>strip(exactMoney(u)),mz=c.minZone||{GK:2,DEF:5,MID:6,FWD:4},cl=c.sagaClaim||35,df=c.sagaDefend||15;
    return [
     `ΧΡΗΜΑΤΑ: «Ελεύθερα» είναι όσα ξοδεύεις τώρα. Δεσμεύονται όσα είναι σε κρυφές προσφορές γύρου, σε προτάσεις που έστειλες και σε συμφωνίες σε εξέλιξη· επιστρέφουν αν χάσεις ή ακυρώσεις. «Απόθεμα»: για κάθε κενή θέση ως τους ${c.reserveTo||23} παίκτες κρατιέται ${eu(MINP)}, για να μπορείς πάντα να συμπληρώσεις ρόστερ· λιγοστεύει όσο γεμίζει το ρόστερ και φεύγει όταν φτάσεις τους ${c.reserveTo||23}.`,
     `ΡΟΣΤΕΡ: όριο ${MAXR}, στο χτίσιμο και στη μεταγραφική της έναρξης έως ${c.buildMax||25}. Για αγώνα πρωταθλήματος τουλάχιστον ${c.squadMin||23} και ελάχιστα GK ${mz.GK}, DEF ${mz.DEF}, MID ${mz.MID}, FWD ${mz.FWD}· αλλιώς δεν δηλώνεις σκορ, παίρνεις προειδοποίηση και μετά μπαίνει δωρεάν παίκτης έκτακτης ανάγκης στη θέση που λείπει.`,
     `ΧΤΙΣΙΜΟ: 4 γύροι κρυφών προσφορών, ${c.bidsPerRound||8} προσφορές ανά γύρο (Level 3+: μία παραπάνω), κερδίζει η υψηλότερη. Κουμπί «Ολοκλήρωσα τις προσφορές μου»: όταν το πατήσουν και οι 8, ο γύρος κλείνει αμέσως. Ο 4ος γύρος είναι διορθωτικός: επιτρέπεται αποδέσμευση, ακόμα και κάτω από το ελάχιστο ανά θέση, αρκεί να καλυφθεί ως το τέλος της μεταγραφικής της έναρξης.`,
     `ΠΩΛΗΣΗ: δεν υπάρχει «βάζω παίκτη προς πώληση». (1) Άλλος manager σού στέλνει πρόταση στις Μεταγραφές· αποδοχή, απόρριψη ή αντιπρόταση. Αν δεχτείς, γίνεται συμφωνία σε εξέλιξη (Ρουφιάνο). (2) Οι αυτόματοι σύλλογοι στέλνουν προτάσεις μόνοι τους (έως 2 την εβδομάδα σε κάθε σύλλογο, όχι για παίκτη που αγόρασες τις τελευταίες ${c.npcCool||5} μέρες) και πληρώνουν περισσότερα για παίκτες σε φόρμα· η αποδοχή κλείνει αμέσως. (3) Αποδέσμευση: παίρνεις πίσω το 50% από όσα πλήρωσες· μόνο με ανοιχτή μεταγραφική ή στον 4ο γύρο. (4) Ρήτρα αποδέσμευσης (${c.clauseMult||3}× την αξία) από τη 2η σεζόν.`,
     `ΑΓΟΡΑ: ελεύθερο παίκτη από την Αγορά μόνο με ανοιχτή μεταγραφική· παίκτη άλλου manager με πρόταση: όταν ο πωλητής τη δεχτεί, η συμφωνία κλείνει (με ανοιχτή μεταγραφική αμέσως, με κλειστή ως προσυμφωνία)· όσο είναι ανοιχτή, άλλοι managers μπορούν να κάνουν δική τους πρόταση και διαλέγει ο πωλητής. Ελεύθερος παίκτης μέσα στη σεζόν: συμφωνία σε εξέλιξη (Ρουφιάνο), κλείνει σε 24 ώρες αν δεν τον διεκδικήσει κανείς, αλλιώς σε 48· τις πρώτες 24 άλλοι μπορούν να τον διεκδικήσουν με +${cl}%· ο πρώτος αγοραστής απαντά με +${df}%, ο διεκδικητής επιμένει με +${cl}%, ο καθένας ανεβάζει μία φορά· έως 3 ενεργές διεκδικήσεις· τα ονόματα των συλλόγων δεν φαίνονται ως το κλείσιμο. Στη μεταγραφική 24 ωρών της έναρξης όλες κλείνουν μαζί μισή ώρα πριν το τέλος, κερδίζει η υψηλότερη, και στο τελευταίο μισάωρο η αγορά γίνεται αμέσως. Νέος παίκτης θέλει επιβεβαίωση ότι έχεις την κάρτα στο eFootball μέσα σε ${c.activationHours||72} ώρες.`,
     `ΑΝΑΚΑΛΥΨΕΙΣ: παίκτης που δεν είναι στον κατάλογο· αίτημα με screenshot από το παιχνίδι (τιμή και rating)· ${c.scoutAutoHours>0?`αν περνά τους ελέγχους εγκρίνεται μόνο του σε ${c.scoutAutoHours} ώρες (ή νωρίτερα από τον διοργανωτή), κι αν δεν φτάνουν τα ελεύθερα χρήματα μένει ανοιχτό και ξαναδοκιμάζεται μόνο του`:'έγκριση από τον διοργανωτή'}· μπαίνει στο ${c.academyPct||70}% της τιμής, έως ${c.academyMax||5} τη σεζόν.`,
     `ΦΟΡΜΑ: από τους 5 τελευταίους αγώνες πρωταθλήματος, με τουλάχιστον 3 συμμετοχές ή 3 γκολ (συμμετοχή: βασικός, ή από τον πάγκο με γκολ). +1% ανά συμμετοχή, +4% ανά γκολ, τερματοφύλακας +4% ανά clean sheet, αμυντικοί +3% ανά clean sheet και +1% ανά νίκη, μέσοι +3% ανά νίκη (DMF +2% όταν η ομάδα δέχτηκε ως 1 γκολ, AMF +2% όταν έβαλε 3+, CMF το μισό). Ταβάνι +25%. Η τιμή στο παιχνίδι δεν αλλάζει· οι αυτόματοι πληρώνουν τόσο % παραπάνω. Από +15% ο παίκτης παίρνει φόντο «Σε φόρμα».`,
     `ΦΟΝΤΑ ΣΤΗΝ ΚΑΡΤΑ: Χρυσή Μπάλα (νικητής προηγούμενης σεζόν), Χρυσό Παπούτσι (πρώτος σκόρερ), Χρυσό Γάντι (περισσότερα clean sheets), Τείχος (άμυνα με λιγότερα παθητικά), Μαέστρος (καλύτερος μέσος), Μεταγραφή χρονιάς, Club Legend, Σε φόρμα, Ανακάλυψη.`,
     `ΑΓΩΝΕΣ: αγωνιστική κάθε ${c.mdEvery||2} μέρες· οι δύο managers κανονίζουν ώρα, ο ένας δηλώνει σκορ με screenshot, ο άλλος επιβεβαιώνει· σκόρερ προαιρετικοί. Έσοδα: νίκη ${eu(c.winBonus)}, ισοπαλία ${eu(c.drawBonus)}, φιλικό ${eu(c.frFee)} + νίκη ${eu(c.frWin)}, έως ${c.frWeek||7} πληρωμένα φιλικά ανά μισό σεζόν. Κύπελλο: 8 σύλλογοι, νοκ άουτ, κλήρωση από τον διοργανωτή.`,
     `LIVE ΜΕΤΑΔΟΣΗ: πρώτα βάζεις το link του καναλιού σου (Twitch, YouTube ή Kick) στο Προφίλ, πεδίο «Κανάλι για live». Μετά: Αγώνες → καρτέλα Πρωτάθλημα ή Φιλικά → στην κάρτα του αγώνα σου πάτα «🔴 Παίζω live», πριν ξεκινήσεις. Το κουμπί υπάρχει σε κάθε αγώνα σου που δεν έχει τελικό σκορ, όχι μόνο την ώρα που παίζεις· σε φιλικό εμφανίζεται αφού γίνει δεκτή η πρόσκληση. Όλοι παίρνουν ειδοποίηση και βλέπουν τη μετάδοση από τη γραμμή «LIVE» πάνω στη σελίδα. Η μετάδοση δίνει πόντους και πριμ όταν το σκορ γίνει τελικό. Παλιές μεταδόσεις: Αγώνες → «📺 Μεταδόσεις»· εκεί όποιος μετέδωσε μπορεί να βάλει «Link βίντεο» για το ιστορικό, που ΔΕΝ ξεκινά live.`,
     `ΚΑΡΤΕΛΕΣ ΑΓΩΝΩΝ: η σελίδα Αγώνες έχει καρτέλες ⚽ Πρωτάθλημα, 🤝 Φιλικά και, όταν γίνει κλήρωση, 🏆 Κύπελλο. Το σκορ δηλώνεται στην καρτέλα του είδους του αγώνα· φιλικό που δηλώνεται στο Πρωτάθλημα μπαίνει λανθασμένα στη βαθμολογία.`,
     `ΣΥΜΒΟΛΑΙΑ: ανανέωση στο τέλος του συμβολαίου στο ${c.renewPct||30}% της αξίας.`
    ].join('\n').slice(0,3600)}
  function hist(){return S.ast.log.slice(-7,-1).map(m=>(m.me?'Manager: ':'Βοηθός: ')+String(m.text||m.html||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim().slice(0,220)).filter(x=>x.length>10).slice(-6)}
  /* ---------- fallback στο API: στέλνει το κείμενο, ελάχιστο πλαίσιο και σύντομα στοιχεία της λίγκας ---------- */
  /* efel-prod344: απάντηση συζήτησης: απλή μορφοποίηση (**έντονο**, «- » λίστα, αλλαγές γραμμής) και κουμπιά από τις προτάσεις του Μάκη */
  function chatFmt(t){const L=esc(String(t||'')).replace(/\*\*([^*\n]+)\*\*/g,'<b>$1</b>').split(/\n/);let h='',ul=false;
    for(const l of L){const m=/^\s*[-•]\s+(.*)$/.exec(l);if(m){if(!ul){h+='<ul class="ast-ul">';ul=true}h+='<li>'+m[1]+'</li>'}else{if(ul){h+='</ul>';ul=false}h+=l.trim()?l+'<br>':'<br>'}}
    if(ul)h+='</ul>';return h.replace(/(<br>)+$/,'').replace(/(<br>){3,}/g,'<br><br>')}
  function chatBtn(a){const id=a.player_id!=null?spid(a.player_id):null,lab=String(a.label||'').slice(0,48)||'Άνοιξε',test=astTest(),has=id&&pl(id);
    const viaIntent=i=>[lab,async()=>{const r=await fromIntent(i);astPush(r)}];
    switch(a.type){
      case 'open_player':return has?[lab,()=>A.pinfo(id)]:null;
      case 'buy_free':return has?(test?['Κάρτα: '+pl(id).name,()=>A.pinfo(id)]:[lab,()=>A.buy(id),1]):null;
      case 'make_offer':return has?(test?['Κάρτα: '+pl(id).name,()=>A.pinfo(id)]:[lab,()=>{A.offer(id);const v=a.amount_m?Math.round(a.amount_m*1000)*1000:null;if(v)setTimeout(()=>{const el=document.querySelector('#ov:not([hidden]) #ogp')||$('#ogp');if(el){el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))}},60)},1]):null;
      case 'open_page':return a.page?[lab,()=>go(a.page)]:null;
      case 'compare':return a.player&&a.player2?viaIntent({intent:'compare',player:a.player,player2:a.player2}):null;
      case 'friendly':return test?null:viaIntent({intent:'friendly',club:a.club,date:a.date,time:a.time});
      case 'lineup':return test?null:viaIntent({intent:'lineup',player:a.player,position:a.position});
      case 'formation':return test||!a.formation?null:viaIntent({intent:'formation',formation:a.formation});
      case 'message_manager':return test||!a.club?null:viaIntent({intent:'message',club:a.club});
    }return null}
  function chatReply(c){const btns=(Array.isArray(c.actions)?c.actions:[]).map(chatBtn).filter(Boolean).slice(0,3);return {text:chatFmt(c.reply),btns,plain:String(c.reply||'').slice(0,3000),chat:1}}
  async function remote(raw){const mt=myTeam();
    const ctx={today:new Date().toLocaleDateString('el-GR',{weekday:'long',year:'numeric',month:'2-digit',day:'2-digit'}),club:mt?.name||null,
      clubs:S.all.map(t=>t.name),formation:(astTest()?null:S.lu?.f)||(mt?getLU(mt).f:null),me:PERS.name(),ast:PERS.aname(),roster:rosterPlayers(mt).map(p=>p.name+' '+p.pos+' '+(p.ovr??'')).slice(0,32),facts:facts(),rules:rules(),history:hist(),role:astTest()?'admin_as_club':S.owner&&!myTeam()?'admin':'manager',style:PERS.vip()?.style||null,litsa:PERS.vip()?.litsa?1:null};
    if(!sb?.functions)throw new Error('Δεν το κατάλαβα. Δοκίμασε πιο απλά.');
    /* efel-prod344 (Billy 17/12): «πανέξυπνος Μάκης»: συζήτηση (mode chat) με ιστορικό, εργαλεία βάσης στον server και κουμπιά-προτάσεις */
    const tc=astAsClub();if(tc)ctx.as_club=+tc.id;
    const convo=S.ast.log.slice(0,-1).filter(m=>!m.system).slice(-14).map(m=>({role:m.me?'user':'assistant',text:String(m.plain||m.text||'').replace(/<br\s*\/?>/g,'\n').replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/[ \t]+/g,' ').trim().slice(0,1500)})).filter(m=>m.text);
    const {data,error}=await sb.functions.invoke('coach-assistant',{body:{mode:'chat',text:String(raw).slice(0,1200),convo,ctx}});
    if(error){let m='';try{m=(await error.context?.json?.())?.error||''}catch{}throw new Error(m||'Ο βοηθός δεν απάντησε. Δοκίμασε πιο απλά, π.χ. «επόμενος αγώνας».')}
    S.ast.left=data?.left??S.ast.left;S.ast.tier=data?.tier||'main';if(data?.chat)return chatReply(data.chat);learn(raw,data?.intent);const r=await fromIntent(data?.intent||{});return r&&typeof r==='object'?{...r,ai:1}:r}
  async function fromIntent(i){const mt=myTeam();const club=i.club?findClub(T(i.club),{}):null;
    switch(i.intent){
      case 'friendly':{let date=null;if(i.date&&/^\d{4}-\d{2}-\d{2}$/.test(i.date)){const [y,m,d]=i.date.split('-').map(Number);date=new Date(y,m-1,d)}const tm=/^(\d{1,2}):(\d{2})$/.exec(i.time||'');return friendly({club:club&&club.id!==mt?.id?club:null,date,hh:tm?+tm[1]:null,mm:tm?+tm[2]:0})}
      case 'lineup':{const p=i.player?findPlayer(T(i.player).split(' '),rosterPlayers(mt),.72):null;return lineup({player:p,pos:CODES.includes(i.position)?i.position:null})}
      case 'formation':return formation(String(i.formation||''));
      case 'availability':{const hm=v=>{const m=/^(\d{1,2}):(\d{2})$/.exec(v||'');return m&&+m[1]<=24&&+m[2]<=59?[+m[1],+m[2]]:null};
        const L=(Array.isArray(i.slots)?i.slots:[]).map(x=>{const f=hm(x.from),to=hm(x.to);if(!/^\d{4}-\d{2}-\d{2}$/.test(x.date||'')||!f||!to)return null;
          const next=to[0]===24||to[0]*60+to[1]<=f[0]*60+f[1];return {day:x.date,from:f,to:to[0]===24?[0,0]:to,next}}).filter(Boolean);
        if(!L.length){M.avail={days:[],until:Date.now()+10*6e4};remember('avail');return say(`Τι μέρα και τι ώρες, ${nm()}; Γράψε π.χ. «σήμερα 21:00–23:00».`,[['Ημερολόγιο',()=>go('calendar')]])}
        return declareQ(L)}
      case 'money':return money();case 'next_match':return nextMatch();case 'standings':return table();
      case 'player':return playerInfo(i.player?await anyPlayer(T(i.player).split(' ')):null);
      case 'club':return clubInfo(club);
      case 'page':{const pg=PAGES.find(p=>p[1]===i.page);return pg?{...say(`Ανοίγω: ${pg[2]}.`),run:()=>go(pg[1]),nav:1}:HELP}
      case 'help':return HELP;
      case 'feedback':return feedbackQ(i.reply||i.text||'');
      case 'scout':return scoutQ(i.player);
      case 'result':return resultQ(club&&club.id!==mt?.id?club:null,false);
      case 'todo':return todo();case 'offers':return offersQ();case 'window':return windowQ();case 'pace':return paceQ();case 'leader':return leaderQ('');
      case 'market':return marketQ(T([i.position||'',i.max_price?'κατω απο '+i.max_price+' εκ':'',i.min_ovr?'πανω απο '+i.min_ovr:''].join(' ')),[i.position||'',i.max_price?'κάτω από '+i.max_price+' εκ':'',i.min_ovr?'πάνω από '+i.min_ovr:''].join(' '));
      case 'rule':{const k=i.topic||'score';/* 09/12: απάντηση από τον κανονισμό, η βοήθεια ως κουμπί */if(i.reply)return say(esc(i.reply),[['Βοήθεια',()=>A.help(k)]]);return {...say('Ανοίγω τη βοήθεια.'),run:()=>A.help(k)}}
      case 'squad':return squadQ(T({best:'καλυτεροι',priciest:'ακριβοτερη',count:'ποσους παικτες',inactive:'ενεργοποιηση',contracts:'συμβολαια'}[i.squad]||'καλυτεροι'))||HELP;
      case 'compare':{const a=i.player?await anyPlayer(T(i.player).split(' ')):null,b=i.player2?await anyPlayer(T(i.player2).split(' ')):null;return a&&b?{...say(`Σύγκριση ${esc(a.name)} – ${esc(b.name)}.`),run:()=>openM(compareHTML(a.id,b.id))}:say('Δεν βρήκα και τους δύο παίκτες.')}
      case 'message':return club?.manager?{...say(`Ανοίγω τη συζήτηση με τον manager της ${esc(club.name)}.`),run:()=>thread(club.manager)}:say('Δεν βρήκα manager για αυτόν τον σύλλογο.');
      default:{/* 06/12: αν η απάντηση παραπέμπει σε σελίδα, κουμπί για εκεί */const pg=i.page&&PAGES.find(p=>p[1]===i.page);const r=say(esc(i.reply||'Δεν το κατάλαβα. Δοκίμασε κάτι σαν «φιλικό με Arsenal αύριο στις 21:00».'),pg?[[pg[2],()=>go(pg[1]),1]]:[]);return pg?{...r,nav:1}:r}}}

  return {local,remote,worthRemote,HELP,T,F,parseWhen,findClub,findPos}})();

/* ---------- UI ---------- */
S.ast={log:[],busy:false,left:null};S.chat={list:[],loaded:false,busy:false};S.online=new Set();S.notes=S.notes||[];S.hubTab=LS.get('hub','chat');
function chatUnread(){const seen=LS.get('chat_seen_'+S.me,0);return S.chat.list.filter(m=>m.id>seen&&m.user_id!==S.me).length}
function chatMarkSeen(){const last=S.chat.list.at(-1);if(last)LS.set('chat_seen_'+S.me,last.id);astSync()}
async function chatLoad(){if(!sb||!S.me)return;const {data,error}=await sb.from('league_chat').select('id,user_id,body,created_at').order('id',{ascending:false}).limit(60);
  if(!error){S.chat.list=(data||[]).reverse();S.chat.loaded=true}astSync()}
function chatIncoming(row){if(!row||row.deleted){S.chat.list=S.chat.list.filter(m=>m.id!==row?.id);if(astShown()&&S.hubTab==='chat')astOpen(true);return}
  if(!S.chat.list.some(m=>m.id===row.id)){S.chat.list.push(row);if(S.chat.list.length>80)S.chat.list.shift()}
  if(astShown()&&S.hubTab==='chat'){astOpen(true);chatMarkSeen()}else astSync()}
const AST_SUGG=['Τι πρέπει να κάνω;','Ποιος παίζει σήμερα;','Πόσα χρήματα έχω;','Επόμενος αγώνας','Έχω προτάσεις;','Φιλικό αύριο στις 21:00','Θέση στη βαθμολογία'];
function hubTabs(){const u=chatUnread();return `<div class="hub-tabs seg" role="tablist"><button type="button" role="tab" aria-selected="${S.hubTab==='chat'}" class="${S.hubTab==='chat'?'on':''}" data-act="hubTab" data-id="chat">Συνομιλία${u?` <em class="hub-badge">${u}</em>`:''}</button><button type="button" role="tab" aria-selected="${S.hubTab!=='chat'}" class="${S.hubTab!=='chat'?'on':''}" data-act="hubTab" data-id="ast">Βοηθός</button></div>`}
function chatPeople(){const rows=S.all.filter(t=>t.manager).map(t=>({t,u:t.manager})).sort((a,b)=>(S.online.has(b.u)-S.online.has(a.u))||((S.prof[b.u]?.last_seen?Date.parse(S.prof[b.u].last_seen):0)-(S.prof[a.u]?.last_seen?Date.parse(S.prof[a.u].last_seen):0)));
  const adm=Object.keys(S.prof||{}).filter(u=>isAdm(u)&&u!==S.me&&!rows.some(r=>r.u===u));
  return `<div class="chat-people">${adm.map(u=>{const on=S.online.has(u);return `<button type="button" class="chat-person adm ${on?'on':''}${S.dm===u?' sel':''}" data-act="dmOpen" data-id="${esc(u)}" title="${esc(S.names[u]||'')} · Διοργανωτής · πάτα για ιδιωτικά" aria-label="Ιδιωτική συνομιλία με τον διοργανωτή ${esc(S.names[u]||'')}"><img src="logo.jpg" alt="" width="26" height="26" style="border-radius:50%"><i></i><small>EFEL</small></button>`}).join('')}${rows.map(({t,u})=>{const on=S.online.has(u),ls=S.prof[u]?.last_seen,me=u===S.me,tip=`${esc(t.name)} · ${esc(S.names[u]||'')} · ${on?'συνδεδεμένος τώρα':ls?'ενεργός '+ago(Date.parse(ls)):'δεν έχει μπει ακόμα'}`;
    return `<button type="button" class="chat-person ${on?'on':''}${S.dm===u?' sel':''}" ${me?'disabled':`data-act="dmOpen" data-id="${esc(u)}"`} title="${tip}${me?'':' · πάτα για ιδιωτικά'}" aria-label="${me?tip:'Ιδιωτική συνομιλία με '+tip}">${crest(t,26)}<i></i><small>${me?'εσύ':on?'τώρα':ls?ago(Date.parse(ls)):'—'}</small></button>`}).join('')}</div>`}
/* prod104: ιδιωτική συνομιλία μέσα στο ίδιο παράθυρο (ταπ σε σύλλογο πάνω στη λίστα) */
S.dm=null;S.dmList=[];S.dmLoaded=false;S.dmBusy=false;let dmTimer=null;
async function dmLoad(u){if(!sb||!S.me||!u)return;const {data,error}=await sb.from('manager_messages').select('id,sender,recipient,body,created_at').or(`sender.eq.${u},recipient.eq.${u}`).order('id',{ascending:false}).limit(60);
  if(S.dm!==u)return;if(!error){S.dmList=(data||[]).reverse();S.dmLoaded=true}}
function dmStop(){clearInterval(dmTimer);dmTimer=null}
function dmHTML(){const u=S.dm,t=S.all.find(x=>x.manager===u),on=S.online.has(u),L=S.dmList,canSend=(!!myTeam()||S.owner)&&(!!t||isAdm(u)),card=S.dmCard&&!!t;
  const bar=`<div class="dm-bar"><button type="button" class="ghost sm" data-act="dmBack" aria-label="Πίσω στη συνομιλία όλων">‹ Όλοι</button>${t?crest(t,22):''}<div><b>${esc(S.names[u]||'Manager')}</b><small>${t?esc(t.name)+' · ':''}${isAdm(u)?'Διοργανωτής · ':''}${on?'συνδεδεμένος τώρα':'ιδιωτικά'}</small></div>${t?`<button type="button" class="dm-cardbtn ${card?'on':''}" data-act="dmCard" aria-pressed="${card}" aria-label="${card?'Πίσω στα μηνύματα':'Καρτέλα: αγώνας, φιλικά, σχέση συλλόγων'}">${card?'Μηνύματα':'Καρτέλα'}</button>`:''}</div>`;
  if(card)return bar+relHTML(t);
  return `${bar}
   <div class="ast-log chat-log" id="chat_log" aria-live="polite">${!S.dmLoaded?'<div class="ast-msg ast-wait">Φόρτωση…</div>':L.length?L.map(m=>{const me=m.sender===S.me;return `<div class="ast-msg chat-msg ${me?'me':''}"><small>${esc(fmtDT(m.created_at))}</small>${chatBody(m.body)}</div>`}).join(''):'<div class="ast-msg">Κανένα μήνυμα ακόμα. Γράψε πρώτος· τα βλέπετε μόνο εσείς οι δύο.</div>'}</div>
   ${canSend?`<form class="ast-in" id="dm_form" autocomplete="off"><input id="dm_q" maxlength="1000" placeholder="Ιδιωτικό μήνυμα" aria-label="Ιδιωτικό μήνυμα" enterkeyhint="send"><button class="ast-send" aria-label="Στείλε" ${S.dmBusy?'disabled':''}>${AST_ICON.send}</button></form>`:`<p class="small muted ast-left">${t?'Ιδιωτικά γράφουν μόνο οι managers.':'Ο manager δεν είναι πια ενεργός.'}</p>`}`}
/* 05/12 (Claude): καρτέλα σχέσης μέσα στην ιδιωτική συνομιλία — αγώνας πρωταθλήματος, φιλικό, ιστορικό μεταξύ των δύο συλλόγων */
function relHTML(t){const mt=myTeam();
  if(!mt)return `<div class="ast-log chat-log rel"><div class="rel-sec"><p class="muted small">Η καρτέλα δείχνει τη σχέση με τον σύλλογό σου. Διάλεξε σύλλογο για να τη δεις.</p><button type="button" class="ghost sm" data-act="tinfo" data-id="${esc(t.id)}">Στοιχεία ${esc(t.name)}</button></div></div>`;
  const pair=x=>(x.home===mt.id&&x.away===t.id)||(x.home===t.id&&x.away===mt.id),opp=x=>x.home===mt.id?x.away:x.home;
  const rec=(L,h,a)=>L.reduce((r,x)=>{const my=x.home===mt.id?x[h]:x[a],op=x.home===mt.id?x[a]:x[h];if(my==null||op==null)return r;r[my>op?0:my===op?1:2]++;return r},[0,0,0]);
  const ms=S.allMatches.filter(pair).sort((a,b)=>a.md-b.md),next=ms.find(m=>m.status!=='final'),lg=rec(ms.filter(m=>m.status==='final'),'hs','as');
  const frs=(S.friendlies||[]).filter(pair),frOn=frs.filter(f=>['proposed','open','scheduled','reported','disputed','seen'].includes(f.status)).sort((a,b)=>Date.parse(b.created_at||0)-Date.parse(a.created_at||0))[0],fr=rec(frs.filter(f=>f.status==='final'),'hg','ag');
  const trs=(S.offers||[]).filter(o=>o.status==='done'&&((o.from===mt.id&&o.to===t.id)||(o.from===t.id&&o.to===mt.id))).length;
  const wdl=r=>r[0]+r[1]+r[2]?`<b class="rel-w">${r[0]}</b>-<b class="rel-d">${r[1]}</b>-<b class="rel-l">${r[2]}</b>`:'<span class="muted">—</span>';
  const mStat=m=>m.status==='reported'?'περιμένει επιβεβαίωση σκορ':m.tagreed?'ώρα: '+esc(fmtDT(m.tagreed)):m.slots?.length?'έχει γίνει πρόταση ώρας':'δεν έχει κανονιστεί ώρα';
  const fStat={proposed:'πρόσκληση σε αναμονή',open:'ανοιχτό',scheduled:'κανονισμένο',reported:'περιμένει επιβεβαίωση σκορ',disputed:'σε διαφωνία',seen:'σε αναμονή'};
  return `<div class="ast-log chat-log rel">
   <div class="rel-vs">${crest(mt,34)}<span>vs</span>${crest(t,34)}</div>
   <div class="rel-sec"><h4>ΠΡΩΤΑΘΛΗΜΑ</h4>${next?`<p><b>${next.md}η αγωνιστική</b> · ${next.home===mt.id?'έδρα σου':'έδρα του'}<br><small class="muted">προτεινόμενη ${esc(fmtD(mdDate(next.md)))} · ${mStat(next)}</small></p><button type="button" class="pbtn sm" data-act="mcard" data-id="${esc(next.id)}">Κανόνισε τον αγώνα</button>`:`<p class="muted small">${ms.length?'Οι αγώνες σας φέτος έχουν παιχτεί.':'Δεν παίζετε στο ίδιο πρωτάθλημα.'}</p>`}</div>
   <div class="rel-sec"><h4>ΦΙΛΙΚΟ</h4>${frOn?`<p>${fStat[frOn.status]||'σε εξέλιξη'}${frOn.time_agreed?` · <small class="muted">${esc(fmtDT(frOn.time_agreed))}</small>`:''}</p><button type="button" class="ghost sm" data-act="frGo" data-id="${esc(frOn.id)}">Άνοιγμα φιλικού</button>`:`<p class="muted small">Δεν έχετε ανοιχτό φιλικό.</p><button type="button" class="pbtn sm" data-act="frNew" data-id="${esc(t.id)}">Πρόσκληση σε φιλικό</button>`}</div>
   <div class="rel-sec"><h4>Η ΣΧΕΣΗ ΣΑΣ</h4><div class="rel-grid"><span>Πρωτάθλημα</span><span>${wdl(lg)}</span><span>Φιλικά</span><span>${wdl(fr)}</span><span>Μεταγραφές μεταξύ σας</span><span>${trs||'<span class="muted">—</span>'}</span></div><small class="muted">Νίκες-ισοπαλίες-ήττες από τη δική σου πλευρά, φετινή σεζόν.</small></div>
   <div class="rel-sec rel-foot"><button type="button" class="ghost sm" data-act="tinfo" data-id="${esc(t.id)}">Στοιχεία ${esc(t.name)}</button></div></div>`}
async function dmOpen(u){if(!/^[0-9a-f-]{36}$/i.test(u)||u===S.me)return;if(S.dm!==u){S.dmList=[];S.dmLoaded=false}S.dm=u;S.hubTab='chat';
  if(astShown())astOpen(true);else astOpen();await dmLoad(u);astOpen(true);
  dmStop();dmTimer=setInterval(async()=>{if(!S.dm||!astShown()||S.hubTab!=='chat')return dmStop();const n=S.dmList.length;await dmLoad(S.dm);if(S.dmList.length!==n)astOpen(true)},10000)}
function chatHTML(){const L=S.chat.list,myClub=u=>S.all.find(t=>t.manager===u);
  if(S.dm)return chatPeople()+dmHTML();
  return `${chatPeople()}<div class="ast-log chat-log" id="chat_log" aria-live="polite">${!S.chat.loaded?'<div class="ast-msg ast-wait">Φόρτωση…</div>':L.length?L.map(m=>{const me=m.user_id===S.me,t=myClub(m.user_id);return `<div class="ast-msg chat-msg ${me?'me':''}"><small>${me?'':(t?crest(t,16)+' ':'')+esc(S.names[m.user_id]||'Manager')+(isAdm(m.user_id)?' <span class="adm-tag">Διοργανωτής</span>':'')+' · '}${me&&isAdm(m.user_id)?'<span class="adm-tag">Διοργανωτής</span> · ':''}${esc(fmtDT(m.created_at))}${me||S.owner?` <button type="button" class="chat-del" data-act="chatDel" data-id="${m.id}" aria-label="Διαγραφή">×</button>`:''}</small>${chatBody(m.body)}</div>`}).join(''):'<div class="ast-msg">Κανένα μήνυμα ακόμα. Γράψε πρώτος: κανονίστε αγώνες, φιλικά, ανταλλαγές.</div>'}</div>
   ${myTeam()||S.owner?`<form class="ast-in" id="chat_form" autocomplete="off"><input id="chat_q" maxlength="500" placeholder="Μήνυμα σε όλους" aria-label="Μήνυμα σε όλους" enterkeyhint="send"><button class="ast-send" aria-label="Στείλε" ${S.chat.busy?'disabled':''}>${AST_ICON.send}</button></form>`:''}
   <p class="small muted ast-left">Τα βλέπουν όλοι οι managers. Για ιδιωτικά: πάτα το έμβλημα ενός συλλόγου πάνω. <button class="lnk" data-act="help" data-id="talk">Βοήθεια</button></p>`}
// prod101: παράθυρο τύπου Messenger/WhatsApp — σταθερή κεφαλίδα, κυλάνε μόνο τα μηνύματα, πεδίο γραφής πάντα κάτω.
const AST_ICON={
  send:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.4 20.4 21 12 3.4 3.6v6.6L15 12 3.4 13.8z" fill="currentColor"/></svg>',
  tips:'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/></svg>'};
const astTyping='<div class="ast-msg ast-wait" aria-label="Γράφει…"><span class="ast-typing"><i></i><i></i><i></i></span></div>';
function astHTML(){const L=S.ast.log;
  if(S.hubTab==='chat')return `<div class="box coach-ast hub hub-chat"><div class="hub-top"><img class="hub-av" src="icon-192.png" alt=""><div><b>EFEL</b><small>${S.dm?'Ιδιωτική συνομιλία':'Συνομιλία με όλους τους managers'}</small></div></div>${hubTabs()}${chatHTML()}</div>`;
  {const wb=PERS.welcomeBack();if(wb)L.push(wb)}
  const sugg=S.ast.sugg!==false;
  return `<div class="box coach-ast hub">${astPersonaHead()}${hubTabs()}
   <div class="ast-log" id="ast_log" aria-live="polite">${L.length?L.map((m,k)=>`<div class="ast-msg ${m.me?'me':''}">${m.me?esc(m.text):m.text}${m.btns?.length?`<div class="ast-btns">${m.btns.map(([l,,p],j)=>`<button type="button" class="${p?'pbtn sm':'ghost sm'}" data-act="astBtn" data-id="${k}|${j}" ${m.used?'disabled':''}>${esc(l)}</button>`).join('')}</div>`:''}</div>`).join(''):`<div class="ast-msg">${ASTX.HELP.text}</div>`}
   ${S.ast.busy?astTyping:''}</div>
   ${sugg?`<div class="ast-sugg" id="ast_sugg" role="group" aria-label="Προτεινόμενες ερωτήσεις">${AST_SUGG.map(s=>`<button type="button" class="ast-chip" data-act="astSay" data-id="${esc(s)}">${esc(s)}</button>`).join('')}</div>`:''}
   <form class="ast-in" id="ast_form" autocomplete="off"><button type="button" class="ast-tips ${sugg?'on':''}" data-act="astSugg" aria-pressed="${sugg}" aria-controls="ast_sugg" aria-label="${sugg?'Κρύψε':'Δείξε'} τις προτεινόμενες ερωτήσεις" title="Προτεινόμενες ερωτήσεις">${AST_ICON.tips}</button><input id="ast_q" maxlength="1000" placeholder="Γράψε μήνυμα…" aria-label="Μήνυμα στον βοηθό" enterkeyhint="send"><button class="ast-send" aria-label="Στείλε" ${S.ast.busy?'disabled':''}>${AST_ICON.send}</button></form>
   ${S.ast.left!=null?`<p class="small muted ast-left">${PERS.st().resigned?'Απαντήσεις Στελάκη σήμερα':'Έξυπνες απαντήσεις σήμερα'}: ${S.ast.left}</p>`:''}</div>`}
const astShown=()=>!$('#ov').hidden&&!!$('#mb .coach-ast');
function astOpen(replace){const open=astShown();if(replace&&!open)return;const keep=document.activeElement?.id;if(S.hubTab==='chat'&&S.chat.loaded){const last=S.chat.list.at(-1);if(last)LS.set('chat_seen_'+S.me,last.id)}openM(astHTML(),replace&&open?{replace:true}:undefined);
  const log=$('#ast_log')||$('#chat_log');if(log)log.scrollTop=log.scrollHeight;if(S.hubTab==='chat'){chatMarkSeen();if(!S.chat.loaded)chatLoad().then(()=>astOpen(true))}
  if(!matchMedia('(pointer: coarse)').matches||keep==='chat_q'||keep==='ast_q')$(S.hubTab==='chat'?'#chat_q':'#ast_q')?.focus({preventScroll:true})}
/* ---------- prod99: Μήτσος ο Έτσι και Στελάκης ο πρακτικάριος ---------- */
const PERS={limit:30,
  NAMES:['Μήτσος ο Έτσι','Τάκης ο Μπαμπέσης','Σπύρος η Σφυρίχτρα','Λάκης ο Τακτικός','Βαγγέλης ο Αγχωμένος','Σούλης ο Σκάουτερ','Μάκης ο Μαγκούφης','Θανάσης ο Θεωρητικός'],
  /* 06/12 (Billy): ένας αντικαταστάτης, ο Στελάκης ο Πρακτικάριος, με φωτογραφία (assets/ui/stelakis.webp) */
  seed(){let h=0;for(const c of String(S.me||'x'))h=(h*31+c.charCodeAt(0))>>>0;return h},
  aname(){const name=LS.get('ast_name_'+S.me,null);return !name||name==='Μάκης ο Μαγκούφης'?'Μάκης':name},
  iname(){return 'Στελάκης ο Πρακτικάριος'},
  first(n){return String(n).split(' ')[0]},
  kyr(){const n=PERS.aname();return /^κυρ/i.test(n)?'ο '+n.split(' ').slice(0,2).join(' '):'ο κυρ-'+PERS.first(n)},
  rename(text){const m=String(text).match(/^(?:σε λένε|σε λενε|θα σε λέω|θα σε λεω|σε βαφτίζω|σε βαφτιζω|το όνομά σου (?:θα )?είναι|το ονομα σου ειναι|λέγεσαι|λεγεσαι)\s+(.{2,30})$/i);if(!m)return null;
    const n=m[1].replace(/[<>"'`]/g,'').replace(/[.!;]+$/,'').trim();if(n.length<2)return null;LS.set('ast_name_'+S.me,n);
    return {text:`Από σήμερα με λένε <b>${esc(n)}</b>. Ωραίο όνομα. Δεν μου ανεβάζεις και τον μισθό τώρα που είσαι;`,btns:[]}},
  /* 06/12: η ημέρα κατά ώρα Αθήνας, όπως το όριο στη βάση· με τη νέα ημέρα γυρνάει ο Μάκης (back) */
  st(){const day=new Date().toLocaleDateString('sv',{timeZone:'Europe/Athens'});let s=LS.get('ast_mood_'+S.me,null);if(!s||s.day!==day){const back=!!(s&&s.resigned);s={day,n:0,resigned:false,out:false,back,quips:0};LS.set('ast_mood_'+S.me,s)}return s},
  save(s){LS.set('ast_mood_'+S.me,s)},
  who(){return PERS.st().resigned?'stelakis':'mitsos'},
  /* prod113: ξανά χαβαλές (απόφαση Billy 1/12: η δοκιμή γίνεται με φίλους που σηκώνουν πείραγμα) */
  mood(){const s=PERS.st();return s.resigned?'intern':s.n>=Math.ceil(PERS.limit*.7)?'angry':s.n>=3?'bored':'happy'},
  /* 06/12 (Claude, ζήτημα Billy): προσωπικό ύφος του Μάκη για συγκεκριμένους managers, με το uid τους.
     voc: πώς τον φωνάζει · style 'funny': πιο πειραχτικό ύφος στις απαντήσεις του API.
     Το χιούμορ είναι μόνο ύφος: οι ατάκες δεν λένε ποτέ αριθμούς, αποτελέσματα ή στοιχεία της λίγκας. */
  /* 06/12 (Billy): litsa = ο Μάκης του Maverick ξέρει τη Λίτσα (φανταστική γειτόνισσα, πλάκα της παρέας). Την αναφέρει η function πολύ αραιά ή όταν ρωτηθεί· ποτέ στον χαιρετισμό. */
  VIP:{'228ca255-7067-46e7-8ffa-b32e74c6d104':{voc:'Μανώλη',style:'funny',litsa:1}},
  vip(){return PERS.VIP[astUid()]||null},
  name(){{const v=PERS.vip();if(v?.voc)return v.voc}const n=(S.names[astUid()]||'').trim().split(/\s+/)[0];return n?PERS.voc(n):'προπονητή'},
  /* prod125: κλητική ελληνικών ονομάτων: Βασίλης→Βασίλη, Κώστας→Κώστα, Γιώργος→Γιώργο, Αλέξανδρος→Αλέξανδρε (και Vasilis→Vasili) */
  voc(n){const w=String(n);
    if(/[ηή]ς$/.test(w)||/[αά]ς$/.test(w)||/[ώ]ς$/.test(w))return w.slice(0,-1);
    if(/ος$|ός$/.test(w)){const v=(w.normalize('NFD').match(/[αεηιουω](?:\u0301)?/gi)||[]);const acc=v.findIndex(x=>/\u0301/.test(x));
      return acc>=0&&v.length>=3&&acc===v.length-3?w.slice(0,-2)+'ε':w.slice(0,-1)}
    if(/^[A-Za-z]+(is|as|os)$/i.test(w)&&w.length>3)return w.slice(0,-1);
    return w},
  pick(a){return a[Math.floor(Math.random()*a.length)]},
  Q:{bored:[n=>`Ρε ${n}, και αυτό εγώ θα το κάνω; Με έχεις τεντώσει ρε φίλε.`,n=>`Ρε ${n}, άλλη δουλειά δεν έχεις από το να με βάζεις σε αγγαρείες;`,n=>`Πάλι εσύ, ${n}; Ούτε καφέ δεν πρόλαβα να πιω.`,n=>`Το κάνω, ${n}, το κάνω… αλλά να ξέρεις ότι το σημειώνω.`,n=>`Στα χρόνια μου, ${n}, οι προπονητές τα έβρισκαν μόνοι τους.`,n=>`Μισό να τελειώσω το κουλούρι μου και είμαι όλος δικός σου, ${n}.`],
     angry:[n=>`${n}, σου το λέω με αγάπη: άλλη μία και παραιτούμαι.`,n=>`Έχω κάνει περισσότερες δουλειές σήμερα από τον μάγειρα της αποστολής, ${n}.`,n=>`Θα πάω στη διοίκηση, ${n}. Σοβαρά τώρα.`,n=>`Το σωματείο βοηθών προπονητή θα ενημερωθεί, ${n}.`],
     intern:[()=>'Ε… νομίζω ότι είναι αυτό; '+PERS.kyr()+' θα ήξερε σίγουρα.',()=>'Το βρήκα! Νομίζω. Μη με μαρτυρήσεις στη διοίκηση.',()=>'Πρώτη μου μέρα είναι, συγχωρέστε με.',()=>'Το σημειώνω στο μπλοκάκι μου, μη σας ξεχάσω.']},
  // 06/12 (Billy): χωρίς τις κίτρινες ατάκες κάτω από τις απαντήσεις· το χιούμορ μένει μέσα στο κείμενο.
  quip(res){return res},
  /* 06/12 (Billy): όταν τελειώσει το όριο του Μάκη στη βάση, αναλαμβάνει ο Στελάκης (φθηνότερο μοντέλο, δικό του όριο) ως τα μεσάνυχτα.
     Η μεγάλη ανακοίνωση (εικόνα + OK) βγαίνει μία φορά σε κάθε συσκευή· τις επόμενες φορές μόνο σημείωμα στη συζήτηση. */
  resign(){const s=PERS.st();if(s.resigned)return null;s.resigned=true;PERS.save(s);
    if(!LS.get('stk_seen_'+S.me,0)){LS.set('stk_seen_'+S.me,1);setTimeout(stkShow,300)}
    return {text:`<div class="ast-letter memo"><b>Ο Μάκης αποχωρεί προσωρινά</b><br>Έφτασες το σημερινό όριο του Μάκη. Αναλαμβάνει ο <b>${esc(PERS.iname())}</b> ως τα μεσάνυχτα· μετά γυρνάει ο Μάκης.</div>`,btns:[],system:1}},
  welcomeBack(){const s=PERS.st();if(!s.back)return null;s.back=false;PERS.save(s);
    return {text:`<div class="ast-letter memo"><b>Ο Μάκης επέστρεψε</b><br>Νέα μέρα, νέο όριο. Ο Στελάκης γύρισε στα χαρτιά του.</div>${esc(PERS.pick(['Ξεκουράστηκα. Τι θέλεις πάλι;','Γύρισα. Ελπίζω ο μικρός να μη σου τα έκανε μαντάρα.','Ήρθα. Μην αρχίσεις πάλι τα πολλά, ε;']))}<br><small class="muted">— ${esc(PERS.aname())}</small>`,btns:[],system:1}},
  internFail(){return {text:esc(PERS.pick(['Φίλε, για σήμερα έφτασα κι εγώ το όριό μου. Τα απλά τα κάνω άνετα, π.χ. «επόμενος αγώνας». Αύριο γυρνάει ο Μάκης.','Τέλος οι δύσκολες για σήμερα, φίλε. Ρώτα με κάτι σαν «πόσα χρήματα έχω;» και σε καλύπτω. Αύριο ο Μάκης.'])),btns:[]}}};
function stkShow(){if($('#stkOv'))return;const d=document.createElement('div');d.id='stkOv';d.className='stk-ov';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-labelledby','stk_t');
  d.innerHTML=`<div class="stk-card"><img src="assets/ui/stelakis-takeover.webp?v=efel-prod370" width="1000" height="316" alt="Ο Μάκης αποχωρεί προσωρινά. Αναλαμβάνει ο Στελάκης ο Πρακτικάριος!"><div class="stk-box"><h3 id="stk_t"><span aria-hidden="true">⚠️</span> Υπερβολική χρήση του Έξυπνου Βοηθού</h3><p>Έχεις φτάσει το όριο χρήσης του Μάκη για σήμερα. Στη θέση του έρχεται ο Στελάκης ο Πρακτικάριος, ο εναλλακτικός βοηθός του EFEL.</p></div><button type="button" class="pbtn stk-ok" data-act="stkOk">OK</button></div>`;
  document.body.appendChild(d);d.querySelector('.stk-ok').focus()}
const FACE={
  mitsos(m){const brow=m==='angry'?'M27 34l12 4M73 34l-12 4':m==='bored'?'M27 37h12M61 37h12':'M27 35q6-4 12 0M61 35q6-4 12 0';
    const mouth=m==='angry'?'M38 72q12-8 24 0':m==='bored'?'M39 71h22':'M37 68q13 12 26 0';const cheek=m==='angry'?'#e8705a':'#f2a38c';const lid=m==='bored'?'<path d="M28 43h12M60 43h12" stroke="#7a4b2a" stroke-width="3"/>':'';
    return `<svg viewBox="0 0 100 100" class="ast-face" role="img" aria-label="${esc(PERS.aname())}, ${m==='angry'?'αγανακτισμένος':m==='bored'?'βαριεστημένος':'χαρούμενος'}"><circle cx="50" cy="56" r="34" fill="#f1c9a5"/><path d="M16 40q34-34 68 0v-6q-34-22-68 0z" fill="#1f3a5f"/><rect x="14" y="34" width="72" height="8" rx="4" fill="#173052"/><path d="M48 20h4v14h-4z" fill="#ffcf4c"/>
     <ellipse cx="34" cy="46" rx="4" ry="${m==='bored'?2:4}" fill="#2b2b2b"/><ellipse cx="66" cy="46" rx="4" ry="${m==='bored'?2:4}" fill="#2b2b2b"/>${lid}<path d="${brow}" stroke="#5a3a22" stroke-width="3.5" fill="none" stroke-linecap="round"/>
     <circle cx="27" cy="60" r="5" fill="${cheek}" opacity=".6"/><circle cx="73" cy="60" r="5" fill="${cheek}" opacity=".6"/><path d="M34 62q16-8 32 0q-8 6-16 3q-8 3-16-3z" fill="#5a3a22"/><path d="${mouth}" stroke="#7a2e22" stroke-width="3.5" fill="none" stroke-linecap="round"/>
     <path d="M70 76l14 10" stroke="#c9ced6" stroke-width="3"/><circle cx="86" cy="88" r="5" fill="#c9ced6"/>${m==='angry'?'<path d="M80 18l4 8M88 22l-6 6M76 26l6-2" stroke="#e5484d" stroke-width="3" stroke-linecap="round"/>':''}</svg>`},
  stelakisSvg(){return `<svg viewBox="0 0 100 100" class="ast-face" role="img" aria-label="${esc(PERS.iname())}, αγχωμένος"><circle cx="50" cy="56" r="32" fill="#f6d5b8"/><path d="M20 44q4-26 30-26t30 26q-10-10-30-10t-30 10z" fill="#3b2a1e"/>
     <circle cx="36" cy="50" r="9" fill="#fff" stroke="#2b2b2b" stroke-width="3"/><circle cx="64" cy="50" r="9" fill="#fff" stroke="#2b2b2b" stroke-width="3"/><path d="M45 50h10" stroke="#2b2b2b" stroke-width="3"/><circle cx="37" cy="51" r="3" fill="#2b2b2b"/><circle cx="65" cy="51" r="3" fill="#2b2b2b"/>
     <path d="M40 72q5-3 10 0t10 0" stroke="#7a2e22" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M80 34q4 6 0 10q-4-4 0-10z" fill="#7fc6ff"/><rect x="40" y="86" width="20" height="10" rx="2" fill="#ffcf4c"/><text x="50" y="94" font-size="7" text-anchor="middle" fill="#172739" font-family="Arial">TRAINEE</text></svg>`}};
function astPersonaHead(){const w=PERS.who(),m=PERS.mood(),s=PERS.st();
  const line=w==='stelakis'?`${PERS.iname()} · αντικαθιστά τον Μάκη ως τα μεσάνυχτα`:`${PERS.aname()} · Βοηθός προπονητή`;
  const tip=w==='mitsos'?'Γράψε «σε λένε …» για άλλο όνομα':'';
  return `<div class="hub-top ast-head ${w} ${m}"${tip?` title="${tip}"`:''}>${w==='stelakis'?`<img class="ast-face ast-photo" src="assets/ui/stelakis.webp?v=efel-prod370" width="64" height="64" alt="${esc(PERS.iname())}">`:`<img class="ast-face ast-photo" src="assets/ui/makis.webp?v=efel-prod370" width="64" height="64" alt="${esc(PERS.aname())}${m==='angry'?', αγανακτισμένος':m==='bored'?', βαριεστημένος':''}">`}<div><b>${esc(line.split(' · ')[0])}</b><small>${esc(line.split(' · ')[1])}</small></div>${S.owner?astAsHTML():''}</div>`}
function astAsHTML(){const L=[...S.all].filter(t=>!t.is_auto).sort((a,b)=>(!!b.manager-!!a.manager)||a.name.localeCompare(b.name));
  return `<select id="astAs" class="ast-as" aria-label="Δοκιμή του βοηθού σαν σύλλογος" title="Δοκιμή σαν σύλλογος"><option value="">Ως διαχειριστής</option>${L.map(t=>`<option value="${esc(t.id)}" ${String(S.astAs)===String(t.id)?'selected':''}>${esc(t.name)}${t.manager?' · '+esc(S.names[t.manager]||'manager'):''}</option>`).join('')}</select>`}
document.addEventListener('change',async e=>{if(e.target.id!=='astAs'||!S.owner)return;await vaSet(e.target.value||null);
  const t=astAsClub();
  S.ast.log.push({text:t?`<div class="ast-letter memo"><b>Δοκιμή</b><br>Μιλάς σαν <b>${esc(t.name)}</b>${t.manager?` (manager ${esc(S.names[t.manager]||'—')})`:''}. Τα κουμπιά ανοίγουν σελίδες και κάρτες όπως στον manager· αλλαγές στην ενδεκάδα δεν εκτελούνται.</div>`:'<div class="ast-letter memo"><b>Τέλος δοκιμής</b><br>Ξανά ως διαχειριστής.</div>',btns:[],system:1});astOpen(true)});
async function astAsk(text){text=String(text||'').trim();if(!text||S.ast.busy)return;S.ast.sugg=false;S.ast.log.push({me:1,text});S.ast.busy=true;astOpen(true);
  {const rn=PERS.rename(text);if(rn){S.ast.busy=false;S.ast.log.push(rn);astOpen(true);return}}
  const st=PERS.st();st.n++;PERS.save(st);const intern=st.resigned;let resignNow=false;S.ast.tier=null;
  /* prod125: ο βοηθός «γράφει» 1–2,7 δευτ. (τυχαία) πριν απαντήσει */const t0=Date.now(),think=1000+Math.round(Math.random()*7)*250;
  const litsaQ=!!PERS.vip()?.litsa&&/litsa|giton/.test(ASTX.T(text));
  /* efel-prod344: κουβέντα πάει κατευθείαν στον Μάκη (Opus)· οι σύντομες εντολές μένουν τοπικές */
  const nw=text.split(/\s+/).filter(Boolean).length,prevChat=!!S.ast.log[S.ast.log.length-2]?.chat,talk=!!(sb&&S.me&&!st.out&&(prevChat&&nw>=2||nw>=7));
  let res=null;try{res=litsaQ&&sb&&S.me||talk?null:await ASTX.local(text);if(!res){if(st.out)res=intern?PERS.internFail():{text:`Για σήμερα φτάσαμε το όριο, ${esc(PERS.name())}. Δοκίμασε απλή εντολή, π.χ. «επόμενος αγώνας».`,btns:[]};else if(!sb||!S.me||!talk&&!litsaQ&&!ASTX.worthRemote(text,S.ast.log.slice(-6,-1).some(m=>m.ai)))res={...ASTX.HELP,text:`Δεν σε κατάλαβα ρε ${esc(PERS.name())}. Πες το μου πιο απλά. `+ASTX.HELP.text};else{res=await ASTX.remote(text);if(S.ast.tier==='backup')resignNow=true}}}
  /* όριο Μάκη χωρίς Στελάκη (π.χ. πριν μπει η βάση του) ή όριο και του Στελάκη: μόνο απλές εντολές ως τα μεσάνυχτα */
  catch(e){const msg=String(e?.message||'');if(/όριο|limit|429/i.test(msg)&&lvl(S.me)>=7&&!S.owner){st.out=true;PERS.save(st);res={text:`Ρε ${esc(PERS.name())}, για σήμερα φτάσαμε το ανώτατο όριο. Οι απλές εντολές δουλεύουν κανονικά, π.χ. «επόμενος αγώνας». Τα λέμε αύριο.`,btns:[]}}
    else if(/όριο|limit|429/i.test(msg)){resignNow=true;st.out=true;PERS.save(st);res=PERS.internFail()}else res={text:esc(msg||'Κάτι πήγε στραβά.'),btns:[]}}
  if(sb&&S.me&&!astTest())sb.rpc('efel_xp_assistant').then(()=>{},()=>{});
  if(st.n===1&&!intern&&res&&!res.run&&!res.system&&!/(γει|καλημ|καλησπ|καλησπέ|χαίρ|χαιρ|hello|hi\b|yo\b|έλα|ελα|καλώς|καλως|τι κάνεις|τι κανεις|τι λέει|τι λεει)/i.test(text))res={...res,text:`Έλα ${esc(PERS.name())}, πες και μια καλησπέρα ρε φίλε… `+res.text};
  {const left=think-(Date.now()-t0);if(left>0)await new Promise(r=>setTimeout(r,left))}
  /* 06/12 (Billy): στη δοκιμή η πλοήγηση και τα κουμπιά δουλεύουν όπως στον manager (ανοίγουν σελίδες, κάρτες, φόρμες).
     Κόβονται μόνο τα κουμπιά που αλλάζουν κάτι αμέσως («Εφαρμογή» στην ενδεκάδα/σχηματισμό). */
  if(astTest()&&res?.btns?.some(b=>b[0]==='Εφαρμογή'))res={...res,btns:res.btns.filter(b=>b[0]!=='Εφαρμογή'),text:res.text+'<br><small class="muted">Δοκιμή: η αλλαγή στην ενδεκάδα δεν εκτελείται.</small>'};
  res=PERS.quip(res);S.ast.busy=false;if(resignNow){const r=PERS.resign();if(r)S.ast.log.push(r)}S.ast.log.push(res);if(S.ast.log.length>40)S.ast.log.splice(0,S.ast.log.length-40);
  if(res.run){if(astShown())closeM();res.run();return}astOpen(true)}
Object.assign(A,{
  astOpen(){astOpen(false)},
  stkOk(){$('#stkOv')?.remove();$('#ast_q')?.focus({preventScroll:true})},
  astSay(v){astAsk(v)},
  astSugg(){S.ast.sugg=S.ast.sugg===false;astOpen(true);const log=$('#ast_log');if(log)log.scrollTop=log.scrollHeight;$('#mb .ast-tips')?.focus({preventScroll:true})},
  hubTab(v){S.hubTab=v==='chat'?'chat':'ast';if(v==='chat'&&S.hubTab==='chat')S.dm=null;LS.set('hub',S.hubTab);astOpen(true)},
  dmOpen(u){S.dmCard=false;dmOpen(u)},dmBack(){S.dm=null;S.dmCard=false;dmStop();astOpen(true)},dmCard(){S.dmCard=!S.dmCard;astOpen(true)},
  async chatDel(id){try{await rpc('efel_chat_delete',{p_id:+id});S.chat.list=S.chat.list.filter(m=>String(m.id)!==String(id));astOpen(true)}catch(e){toast(e?.message||'Δεν σβήστηκε')}},
  astBtn(v){const [k,j]=String(v).split('|').map(Number),m=S.ast.log[k];const b=m?.btns?.[j];if(!b||m.used)return;m.used=1;if(b[3]==='m'){if(b[0]==='Άκυρο'){astOpen(true);return}b[1]()}else{closeM();b[1]()}}});
document.addEventListener('submit',async e=>{if(e.target.id!=='chat_form')return;e.preventDefault();const q=$('#chat_q'),v=q.value.trim();if(!v||S.chat.busy)return;
  S.chat.busy=true;try{await rpc('efel_chat_send',{p_body:v});q.value=''}catch(err){toast(err?.message||'Δεν στάλθηκε')}finally{S.chat.busy=false}
  if(!S.chat.list.length)await chatLoad();});
document.addEventListener('submit',async e=>{if(e.target.id!=='dm_form')return;e.preventDefault();const q=$('#dm_q'),v=q.value.trim(),u=S.dm;if(!v||S.dmBusy||!u)return;
  S.dmBusy=true;try{const {error}=await sb.from('manager_messages').insert({recipient:u,body:v});if(error)throw error;q.value='';await dmLoad(u);astOpen(true)}catch(err){toast(err?.message||'Δεν στάλθηκε')}finally{S.dmBusy=false}});
document.addEventListener('submit',e=>{if(e.target.id!=='ast_form')return;e.preventDefault();const q=$('#ast_q');const v=q.value;q.value='';astAsk(v)});
(function astFab(){if($('#astFab'))return;const b=document.createElement('button');b.id='astFab';b.type='button';b.className='ast-fab';b.dataset.act='astOpen';b.hidden=true;
  b.setAttribute('aria-label','Συνομιλία και βοηθός');b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4h0A2.5 2.5 0 0 1 4 13.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 9.5h.01M12 9.5h.01M15.5 9.5h.01" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
  document.body.appendChild(b)})();
// Το κουμπί φαίνεται μόνο σε συνδεδεμένους managers (όχι σε επισκέπτες)
const astSync=()=>{const b=$('#astFab');if(!b)return;b.hidden=!(S.me&&(myTeam()||S.owner));const u=chatUnread();let em=b.querySelector('em');if(u){if(!em){em=document.createElement('em');b.appendChild(em)}em.textContent=u>9?'9+':u}else em?.remove()};

/* ================= prod153 (3/12): μορφή δοκιμαστικής λίγκας =================
   Δύο μισά με τη μεταγραφική μεσοπεριόδου ανάμεσα (Παρασκευή βράδυ – Δευτέρα πρωί), προτεινόμενες ημερομηνίες χωρίς
   προθεσμίες, 23άδα για αγώνα, λίστα έκτακτης ανάγκης, φιλικά ανά μισό. Οι κανόνες ζουν στη βάση (40_trial_format.sql). */
const fmtAth=t=>new Date(t).toLocaleString('el-GR',{weekday:'short',day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Europe/Athens'});
const DOW_GR=['Κυριακή','Δευτέρα','Τρίτη','Τετάρτη','Πέμπτη','Παρασκευή','Σάββατο'];
function midWinDays(){const w=cfg().midWin||{},od=(+w.open_dow||5)%7,oh=+(w.open_hour??20),len=+(w.len_hours??60),ct=oh+len,hh=h=>String(h%24).padStart(2,'0')+':00';
  return [DOW_GR[od],hh(oh),DOW_GR[(od+Math.floor(ct/24))%7],hh(ct)]}
function midWinText(){const d=midWinDays();return `${d[0]} ${d[1]} – ${d[2]} ${d[3]}`}
function winRange(x){return x.from_ts&&x.label==='Μεσοπερίοδος'?`${fmtAth(x.from_ts)} – ${fmtAth(x.to_ts)}`:`${fmtD(new Date(x.from+'T12:00:00Z'))} – ${fmtD(new Date(x.to+'T12:00:00Z'))}`}
/* efel-prod352 (Billy 19/12): μπάρα που γεμίζει ως το κλείσιμο της μεταγραφικής, με αντίστροφη μέτρηση, στην Αρχική και στις Μεταγραφές.
   Μετά από παράταση της διοργάνωσης (config.pace.mid_ext) η μπάρα μετρά από τη στιγμή της παράτασης. */
function winClock(){if(!cfg().windowOpen)return null;const w=winNow();if(!w||!w.to_ts)return null;let a=Date.parse(w.from_ts);const b=Date.parse(w.to_ts);
  const e=Date.parse((S.C||{}).pace?.mid_ext?.at||'');if(e&&e>a&&e<b)a=e;return b>a?{a,b}:null}
function winLeft(ms){const m=Math.max(0,Math.floor(ms/6e4)),d=Math.floor(m/1440),h=Math.floor(m%1440/60),mm=m%60;
  return d?`${d} ${d===1?'μέρα':'μέρες'} ${h}ω`:h?`${h}ω ${String(mm).padStart(2,'0')}′`:`${mm}′`}
function winClockHTML(){const c=winClock();if(!c)return '';const now=Date.now(),pct=Math.min(100,Math.max(0,(now-c.a)/(c.b-c.a)*100)),left=c.b-now;
  return `<div class="win-clock${left<36e5?' hot':''}" data-a="${c.a}" data-b="${c.b}"><div class="wc-top"><span>⏳ Η μεταγραφική κλείνει σε <b class="wc-left">${winLeft(left)}</b></span><small>${esc(fmtAth(c.b))}</small></div><div class="wc-bar"><i style="width:${pct.toFixed(1)}%"></i></div></div>`}
setInterval(()=>{try{document.querySelectorAll('.win-clock').forEach(el=>{const a=+el.dataset.a,b=+el.dataset.b,now=Date.now();
  if(now>=b){el.querySelector('.wc-left').textContent='λίγα δευτερόλεπτα';el.querySelector('.wc-bar i').style.width='100%';return}
  el.querySelector('.wc-left').textContent=winLeft(b-now);el.querySelector('.wc-bar i').style.width=Math.min(100,(now-a)/(b-a)*100).toFixed(1)+'%';
  el.classList.toggle('hot',b-now<36e5)})}catch(e){}},20000);
function winNow(){const t=Date.now();return (S.windows||[]).find(w=>w.from_ts&&Date.parse(w.from_ts)<=t&&t<Date.parse(w.to_ts))||null}
function winNext(){const t=Date.now();return (S.windows||[]).filter(w=>w.from_ts&&w.state!=='closed'&&Date.parse(w.from_ts)>t).sort((a,b)=>Date.parse(a.from_ts)-Date.parse(b.from_ts))[0]||null}
{const base=windowText;windowText=function(){if(!(S.windows||[]).some(w=>w.from_ts))return base();
  if(cfg().windowOpen){const w=winNow();return w?`Ανοιχτή ως ${fmtAth(w.to_ts)}`:'Ανοιχτή'}
  const n=winNext();return n?`Ανοίγει ${fmtAth(n.from_ts)}`:'Κλειστή'}}
{const base=nextWindow;nextWindow=function(){if(!(S.windows||[]).some(w=>w.from_ts))return base();const now=Date.now();
  if(cfg().windowOpen){const w=winNow();if(!w)return base();const a=winClock()?.a||Date.parse(w.from_ts),b=Date.parse(w.to_ts);
    return {open:true,txt:`Ανοιχτή · κλείνει ${fmtAth(w.to_ts)}`,pct:Math.min(100,Math.max(0,(now-a)/(b-a)*100)),w}}
  const nx=winNext();if(!nx)return {open:false,txt:'Δεν έχει οριστεί',pct:0};const d=Math.max(0,Math.ceil((Date.parse(nx.from_ts)-now)/864e5));
  return {open:false,txt:`${nx.label} ${fmtAth(nx.from_ts)} · σε ${d} ${d===1?'μέρα':'μέρες'}`,pct:Math.max(3,100-d/30*100),d,w:nx}}}
/* 1ο / 2ο μισό: πότε δηλώνεται ένας αγώνας */
function halfBlock(m){const mp=S.sched?.mid,k=+(mp?.after_md)||0;if(!mp||!k||!cfg().windowAuto||cfg().phase!=='season')return null;
  if(m.md<=k&&(mp.state==='open'||mp.state==='closed'))return {h:1,txt:'Δεν δηλώθηκε ως τη μεταγραφική μεσοπεριόδου · τον κρίνει η διοργάνωση'};
  if(m.md>k&&mp.state!=='closed')return {h:2,txt:`2ο μισό · δηλώνεται μετά τη μεταγραφική μεσοπεριόδου (${fmtAth(mp.close_at)})`};
  return null}
{const base=mState;mState=function(m,mt){const r=base(m,mt);if(!['open','dispute','agreed','time','waitTime','overdue'].includes(r.k))return r;
  const hb=halfBlock(m);if(!hb)return r;
  if(hb.h===1&&(m.status==='open'||m.status==='disputed'))return {k:'league',op:r.op,lab:hb.txt,who:'Διοργάνωση',act:0};
  if(hb.h===2&&r.k==='open')return {...r,lab:hb.txt};
  return r}}
/* μπάρες αρχικής: σεζόν και πληρωμένα φιλικά, με σημάδι στη μεταγραφική μεσοπεριόδου */
function midMark(total){const k=+(S.sched?.mid?.after_md)||cfg().windowMid||0;return k>0&&k<total?k:0}
function markBar(v,max,mark,title){const pc=x=>max?Math.max(0,Math.min(100,x/max*100)):0;
  return `<div class="pbar mbar"><i style="width:${v?Math.max(2,pc(v)):0}%"></i>${mark?`<em class="pmark ${v>=mark?'on':''}" style="left:${pc(mark)}%" title="${esc(title)}" aria-label="${esc(title)}">${ico('swap')}</em>`:''}</div>`}
function frSeasonFoot(mt){const c=cfg(),per=c.frWeek??7;if(!mt||!per||c.phase==='draft')return '';const tot=per*2,used=Math.min(tot,frUsed(mt,'season'));
  return `<div class="home-club-foot home-fr-foot"><span>Φιλικά <b>${used}/${tot}</b></span>${markBar(used,tot,per,'Μεταγραφική μεσοπεριόδου: νέα πληρωμένα φιλικά')}<a class="home-goal" href="#matches" title="Πληρωμένα φιλικά">${ico('coins')} <span>${frLeft(mt)?`${frLeft(mt)} ακόμα`:'Συμπληρώθηκαν'}</span></a></div>`}
/* 23άδα και λίστα έκτακτης ανάγκης */
function squadInfo(mt){const c=cfg(),need=c.squadMin||0;if(!mt||!need||mt.is_auto)return null;const cnt={GK:0,DEF:0,MID:0,FWD:0};
  for(const r of mt.roster||[])cnt[grp(pl(r.pid).pos)]++;
  const zones=Object.keys(c.minZone||{}).filter(g=>cnt[g]<c.minZone[g]).map(g=>({g,have:cnt[g],need:c.minZone[g]}));
  const n=(mt.roster||[]).length;return {n,need,zones,short:n<need||zones.length>0}}
const emCan=mt=>{const s=squadInfo(mt);return !!(s&&s.short&&cfg().phase==='season'&&!buyOpen())};
const emAutoAt=mt=>mt?.shortSince&&cfg().emAutoHours?new Date(Date.parse(mt.shortSince)+cfg().emAutoHours*36e5):null;
function emergencyHTML(mt){const L=S.emList||[];if(!L.length)return '<p class="small muted">Η λίστα δεν είναι διαθέσιμη αυτή τη στιγμή.</p>';
  const s=squadInfo(mt),can=emCan(mt),need=new Set((s?.zones||[]).map(z=>z.g));
  const rows=L.filter(x=>!need.size||need.has(x.zone)).map(x=>{const pid=spid(x.player_id),p=pl(pid),g=x.zone,ok=can&&(!need.size||need.has(g));
    return `<div class="em-row"><button class="lnk" data-act="pinfo" data-id="${esc(pid)}"><b>${esc(x.name)}</b></button><span class="tag">${esc(x.pos)}</span><span>${x.ovr}</span>
      <span class="muted small">${exactMoney(p.price||0)}</span>${ok?`<button class="pbtn" data-act="emSign" data-id="${esc(pid)}" aria-label="Υπογραφή ${esc(x.name)} για ${esc(euroLabel(MINP))}">Υπογραφή</button>`:''}</div>`}).join('');
  const at=emAutoAt(mt),poor=(mt.budget||0)<MINP;
  const head=!s?'':`<p class="small"><b>Έχεις ${s.n}/${s.need} παίκτες${s.zones.length?` · λείπουν ${s.zones.map(z=>`${z.need-z.have} ${GNAME[z.g].toLowerCase()}`).join(', ')}`:''}.</b> Χωρίς πλήρη αποστολή δεν δηλώνεις ούτε επιβεβαιώνεις σκορ. Παίρνεις παίκτη από εδώ στην κατώτατη τιμή (${euroLabel(MINP)})${need.size?', πρώτα στη θέση που λείπει':''}.${poor?' Δεν σου φτάνουν τα χρήματα: ο παίκτης μπαίνει <b>δανεικός</b> χωρίς χρέωση και φεύγει όταν ανοίξει η μεταγραφική.':''}${at?` <b>Αν δεν συμπληρώσεις ως ${esc(fmtAth(at))}, μπαίνουν αυτόματα.</b>`:''}</p>`;
  return head+`<div class="em-list">${rows}</div>`}
{const base=vMarket;vMarket=function(){const h=base(),mt=myTeam();if(!mt||!emCan(mt))return h;const s=squadInfo(mt);
  return `<details class="pnl em-panel" open id="emPanel"><summary><b>Λίστα έκτακτης ανάγκης</b><span class="tag n">${s.n}/${s.need}</span></summary>${emergencyHTML(mt)}</details>`+h}}
{const base=loadExtras;loadExtras=async function(user){await base(user);if(S.me!==user)return;try{S.emList=(await rpc('efel_emergency_list'))||[]}catch(e){S.emList=[]}}}
{const base=myTodoItems;myTodoItems=function(mt){const L=base(mt),s=squadInfo(mt);if(!s||s.n>=s.need||cfg().phase!=='season')return L;
  const what=`${s.n}/${s.need} παίκτες`;
  const at=emAutoAt(mt);
  L.unshift({t:`Συμπλήρωσε την ${s.need}άδα`,s:`${what} · χωρίς αυτό δεν δηλώνεις σκορ${at&&!buyOpen()?` · αυτόματα ${fmtAth(at)}`:''}`,a:buyOpen()?'href="#market"':'data-act="emGo"',
    row:officeAlert('shirt','Αποστολή αγώνα',`${what} · δήλωση σκορ σε αναμονή`,'data-act="emGo"',{warning:true})});
  return L}}
/* η λίστα έκτακτης ανάγκης στα νέα */
{const base=mapNews;mapNews=function(n){const r=base(n);if(r&&n.type==='buy'&&n.payload?.emergency){r.em=true;r.loan=!!n.payload.loan;r.auto=!!n.payload.auto}return r}}
{const base=newsLine;newsLine=function(n){const r=base(n);if(r&&n.type==='buy'&&n.em)r.b=(n.loan?'Δανεικός χωρίς χρέωση':exactMoney(n.price))+(n.auto?' · αυτόματα':'')+' από τη λίστα έκτακτης ανάγκης';return r}}
/* παίκτες έκτακτης ανάγκης στο ρόστερ */
{const base=actChip;actChip=function(r){const t=r?.via==='emergency_loan'?'<span class="tag n" title="Μπήκε χωρίς χρέωση για να συμπληρωθεί η αποστολή. Δεν πουλιέται ούτε αποδεσμεύεται, φεύγει όταν ανοίξει η μεταγραφική.">Δανεικός · ως τη μεταγραφική</span> ':r?.via==='emergency'?'<span class="tag" title="Από τη λίστα έκτακτης ανάγκης">Έκτακτης ανάγκης</span> ':r?.via==='academy'?'<span class="tag t" title="Παίκτης από το εξωτερικό που ανακάλυψε ο σύλλογος">Ανακάλυψη</span> ':'';return t+base(r)}}
Object.assign(A,{
  emGo(){if(location.hash!=='#market'){S._afterRender=()=>{const d=$('#emPanel');if(d){d.open=true;d.scrollIntoView({behavior:'smooth',block:'start'})}};goHash('#market')}
    else{const d=$('#emPanel');if(d){d.open=true;d.scrollIntoView({behavior:'smooth',block:'start'})}}},
  async emSign(pid){const p=pl(pid),mt=myTeam(),poor=(mt?.budget||0)<MINP;
    if(!confirm(poor?`Ο ${p.name} μπαίνει δανεικός χωρίς χρέωση, γιατί δεν σου φτάνουν τα χρήματα. Δεν πουλιέται ούτε αποδεσμεύεται και φεύγει όταν ανοίξει η μεταγραφική. Συνέχεια;`:`Υπογραφή έκτακτης ανάγκης: ο ${p.name} για ${exactMoney(MINP)}. Η απόκτηση είναι οριστική και θέλει ενεργοποίηση όπως κάθε κάρτα. Συνέχεια;`))return;
    await w(()=>rpc('efel_emergency_sign',{p_player:npid(pid)}),poor?`Ο ${p.name} μπήκε δανεικός ως τη μεταγραφική.`:`Ο ${p.name} είναι δικός σου. Ενεργοποίησέ τον για να παίξει.`)}
});
// GIF στη συνομιλία: όταν φορτώσει εικόνα κοντά στο τέλος, η συνομιλία μένει κάτω· αν η εικόνα δεν φορτώσει, φαίνεται το link ως κείμενο.
document.addEventListener('load',e=>{const im=e.target;if(!(im instanceof HTMLImageElement)||!im.closest('.chat-img'))return;const log=im.closest('.chat-log');if(log&&log.scrollHeight-log.scrollTop-log.clientHeight<im.offsetHeight+160)log.scrollTop=log.scrollHeight},true);
document.addEventListener('error',e=>{const im=e.target;if(!(im instanceof HTMLImageElement))return;const a=im.closest('.chat-img');if(a){a.classList.remove('chat-img');a.textContent=a.href}},true);
/* ---------- 06/12 (Claude) · Προβολή ως σύλλογος (διαχειριστής) ----------
   Ο διαχειριστής βλέπει όλη τη σελίδα όπως τη βλέπει ο manager του συλλόγου που διαλέγει. Από προεπιλογή μόνο ανάγνωση:
   1) οι εγγραφές (RPC εκτός από αναγνώσεις, insert/update/upsert/delete) κόβονται εδώ, πριν φύγουν προς τη βάση,
   2) τα κουμπιά ενεργειών απενεργοποιούνται με ένδειξη.
   Δεν φαίνονται όσα ο server δίνει μόνο στον ίδιο τον manager (κρυφές προσφορές, ειδοποιήσεις, μηνύματα). */
const VA_MSG='Προβολή ως σύλλογος: μόνο ανάγνωση, η ενέργεια δεν εκτελέστηκε. Γύρνα «Ως διαχειριστής» για κανονική χρήση.';
const VA_READ=new Set(['efel_pita_status','efel_manager_badges','efel_gift_status','efel_form_all','efel_player_badges','efel_trophy_cabinet','efel_finance','efel_schedule','efel_window_dates','efel_top_scorers','efel_levels','efel_saga_view','efel_pace_status','efel_emergency_list','efel_vapid_public','efel_seen','efel_admin_identities','efel_admin_health','efel_notifications_read','efel_push_subscribe','efel_push_unsubscribe','efel_admin_act_as']);
const VA_BLOCK=new Set(['pitaCut','pitaPlayer','giftOpen','accept','bid','bidAsk','unbid','buy','clause','counter','release','renew','offer','offerM','sendOffer','scout','scoutSend','scoutWithdraw','sagaBid','sagaBidGo','sagaChoose','sagaOut','sagaCancel','emGo','emSign','frNew','frSlots','slot','slot2','slotEdit','pick','sqPick','save','autoLU','bench','editScore','postMatch','cpNew','cpDefend','fbNew','leaveAsk','rq','paceGo','paceVote','reopen','confirmAct','actConfirm']);
S.viewAs=null;S.vaAct=null;
/* 06/12 (Claude) · διακόπτης «Ενέργειες ως σύλλογος» (supabase/42_admin_act_as.sql): μόνο αν τον ανοίξει ρητά ο διαχειριστής,
   η efel_my_club() του γυρίζει τον σύλλογο της προβολής για 2 ώρες, και ο φρουρός εδώ αφήνει τις ενέργειες να περάσουν. */
const vaActOn=()=>!!(S.vaAct&&vaSel()&&String(S.vaAct.club)===String(S.viewAs)&&Date.parse(S.vaAct.until)>Date.now());
const vaRO=()=>!!vaClub()&&!vaActOn();
async function vaActSet(on){if(!S.owner)return;const c=on&&vaSel()?+vaSel().id:null;
  try{const r=await rpc('efel_admin_act_as',{c});S.vaAct=r&&r.club!=null?r:null;toast(S.vaAct?`Ενέργειες ως ${team(String(S.vaAct.club))?.name||'σύλλογος'} ως τις ${fmtAth(S.vaAct.until)}`:'Ενέργειες ως σύλλογος: κλειστές')}
  catch(e){S.vaAct=null;toast(e?.message||'Δεν άλλαξε')}
  await loadAll();render(true)}
async function vaSet(id){if(!S.owner)return;if(S.vaAct&&String(id||'')!==String(S.vaAct.club)){try{await rpc('efel_admin_act_as',{c:null})}catch(e){}S.vaAct=null}S.viewAs=id||null;S.astAs=S.viewAs;S.astFin=null;S.lu=null;
  const t=vaSel()||myTeam();S.fin=null;
  if(t){try{S.fin=await rpc('efel_finance',{c:+t.id})}catch(e){}}if(vaSel())S.astFin=S.fin;
  render(true)}
function vaBarHTML(){if(!S.owner||!S.me||!S.all.length||route()==='admin')return '';const t=vaSel();
  const L=[...S.all].filter(x=>!x.is_auto).sort((a,b)=>(!!b.manager-!!a.manager)||a.name.localeCompare(b.name));
  return `<section class="va-bar${t?' on':''}${vaActOn()?' act':''}" id="vaBar" aria-label="Προβολή ως σύλλογος"><label>${ico('search')}<span>Προβολή</span><select id="vaSel" aria-label="Δες τη σελίδα όπως τη βλέπει ο manager ενός συλλόγου"><option value="">Ως διαχειριστής</option>${L.map(x=>`<option value="${esc(x.id)}" ${String(S.viewAs)===String(x.id)?'selected':''}>${esc(x.name)}${x.manager?' · '+esc(S.names[x.manager]||'manager'):' · χωρίς manager'}</option>`).join('')}</select></label>
   ${t?`<label class="va-act"><input type="checkbox" id="vaAct" ${vaActOn()?'checked':''}><span>Ενέργειες ως σύλλογος</span></label>
   ${vaActOn()?`<p><b>Ενέργειες ανοιχτές:</b> ό,τι πατάς γίνεται για λογαριασμό της <b>${esc(t.name)}</b>, με τους ίδιους κανόνες με τον manager, και γράφεται στο audit με το όνομά σου. Κλείνει μόνο του στις ${esc(fmtAth(S.vaAct.until))}.</p>`
   :`<p>Βλέπεις ό,τι βλέπει ${t.manager?`ο manager <b>${esc(S.names[t.manager]||'—')}</b>`:'ένας manager'} της <b>${esc(t.name)}</b>. <b>Μόνο ανάγνωση:</b> τα κουμπιά ενεργειών είναι κλειστά και τίποτα δεν γράφεται. Δεν φαίνονται τα προσωπικά του (κρυφές προσφορές, ειδοποιήσεις, μηνύματα).</p>`}`:''}</section>`}
function vaLock(root){if(!vaRO()||!root)return;for(const b of root.querySelectorAll('[data-act]')){if(!VA_BLOCK.has(b.dataset.act))continue;b.disabled=true;b.classList.add('va-ro');b.title='Προβολή ως σύλλογος: μόνο ανάγνωση'}
  for(const x of root.querySelectorAll('input[type=file]'))x.disabled=true}
{const base=render;render=function(force){base(force);const v=$('#view');if(!v)return;const old=$('#vaBar');const h=vaBarHTML();
  if(old){if(!h)old.remove();else if(force||!old.contains(document.activeElement))old.outerHTML=h}else if(h)v.insertAdjacentHTML('afterbegin',h);vaLock(v)}}
{const base=openM;openM=function(...a){const r=base(...a);vaLock($('#ov'));return r}}
{const base=renderHeader;renderHeader=function(){base();const t=vaClub();if(t){const el=$('#lsub');if(el)el.textContent=`${vaActOn()?'Ενέργειες':'Προβολή'} · ${t.manager?S.names[t.manager]||'manager':'χωρίς manager'}`}}}
document.addEventListener('change',e=>{if(e.target.id!=='vaSel'||!S.owner)return;vaSet(e.target.value||null)});
document.addEventListener('change',e=>{if(e.target.id!=='vaAct'||!S.owner)return;vaActSet(e.target.checked)});
/* Στο άνοιγμα της σελίδας ο διακόπτης ξεκινά κλειστός και στη βάση (αν έμεινε ανοιχτός από πριν). */
{const base=loadAll;loadAll=async function(...a){const r=await base(...a);if(S.owner&&!S.vaAct&&!S._vaClr&&sb){S._vaClr=1;sb.rpc('efel_admin_act_as',{c:null}).then(()=>{},()=>{})}return r}}
document.addEventListener('click',e=>{if(!vaRO())return;const el=e.target.closest?.('[data-act]');if(!el||!VA_BLOCK.has(el.dataset.act))return;e.preventDefault();e.stopImmediatePropagation();toast(VA_MSG)},true);
/* Προβολή ως σύλλογος: φρουρός. Όσο είναι ενεργή, καμία εγγραφή δεν φεύγει προς τη βάση. */
if(sb){const err={message:VA_MSG,code:'efel_view_as'};
  const stub=()=>{const p=new Proxy(function(){},{get:(_,k)=>k==='then'?(ok,ko)=>Promise.resolve({data:null,error:err}).then(ok,ko):()=>p,apply:()=>p});return p};
  const rpc0=sb.rpc.bind(sb);sb.rpc=(fn,...a)=>vaRO()&&!VA_READ.has(fn)?stub():rpc0(fn,...a);
  const from0=sb.from.bind(sb);sb.from=t=>{const b=from0(t);if(vaRO())for(const m of ['insert','update','upsert','delete'])b[m]=()=>stub();return b}}
/* prod180 (Billy 06/12): στο κρεμ φόντο της εφημερίδας τα λευκά σήματα (-light.png: ΠΑΟΚ, Τότεναμ, Γιουβέντους) δεν διαβάζονται· εκεί μπαίνει το σκούρο πρωτότυπο. */
function paperCrests(h){return h.replace(/(assets\/crests\/[a-z0-9-]+\/[a-z0-9-]+)-light\.png/g,'$1.png')}
{const base=vPaper;vPaper=function(){return paperCrests(base())}}
/* efel-prod260 (Billy 9/12): ο Ρουφιάνο γράφει μόνος του. Τα πρόχειρα φύλλα (paper_editions) τα βλέπει μόνο η διοργάνωση, πάνω από την εφημερίδα:
   προεπισκόπηση, δημοσίευση τώρα, κράτημα (όχι αυτόματη δημοσίευση), ξαναγράψιμο, απόρριψη. Χωρίς ενέργεια, δημοσιεύεται μόνο του στην ώρα που γράφει. */
function paperKeyLabel(k){const [b,t]=String(k||'').split('#'),a=b.split(':'),x=a[0]==='round'?`${a[2]}ος γύρος χτισίματος`:a[0]==='kickoff'?'Έναρξη σεζόν':a[0]==='md'?`${a[2]}η αγωνιστική`:a[0]==='window'?'Κλείσιμο μεταγραφικής':a[0]==='day'?`Ημερήσιο φύλλο · τα νέα της ${a[2].split('-').reverse().slice(0,2).join('/')}`:b;return x+(t?' (δοκιμή)':'')}
function paperDraftHTML(){if(!S.owner)return '';const L=(S.paperDrafts||[]).filter(d=>['draft','writing','failed'].includes(d.status));if(!L.length)return '';
  return `<section class="card pdrafts"><h2>Πρόχειρα φύλλα</h2><p class="small muted">Τα βλέπεις μόνο εσύ.</p>${L.map(d=>{const lab=esc(paperKeyLabel(d.key)),id=esc(String(d.id));
    if(d.status==='writing')return `<div class="pdraft"><p class="small"><b>${lab}</b> · γράφεται τώρα…</p><div class="row"><button class="ghost" data-act="paperDiscard" data-id="${id}">Ακύρωση</button></div></div>`;
    if(d.status==='failed')return `<div class="pdraft"><p class="small"><b>${lab}</b> · δεν γράφτηκε${d.error?': '+esc(d.error):''}</p><div class="row"><button data-act="paperRewrite" data-id="${id}">Γράψ' το ξανά</button><button class="ghost" data-act="paperDiscard" data-id="${id}">Απόρριψη</button></div></div>`;
    return `<div class="pdraft"><p class="small" style="margin:0 0 4px">${lab} · ${d.publish_at?`δημοσιεύεται μόνο του ${esc(fmtDT(d.publish_at))}`:'περιμένει εσένα'}</p><h3 style="margin:0 0 8px">${esc(d.front?.head||'')}</h3><div class="row" style="gap:6px;flex-wrap:wrap"><button class="ghost" data-act="paperDraft" data-id="${id}">Προεπισκόπηση</button><button data-act="paperPub" data-id="${id}">Δημοσίευση τώρα</button>${d.publish_at?`<button class="ghost" data-act="paperHold" data-id="${id}">Κράτα το</button>`:''}<button class="ghost" data-act="paperRewrite" data-id="${id}">Γράψ' το ξανά</button><button class="warn" data-act="paperDiscard" data-id="${id}">Απόρριψη</button></div></div>`}).join('')}</section>`}
{const base=vPaper;vPaper=function(){return paperDraftHTML()+base.apply(this,arguments)}}
A.paperDraft=function(id){const d=(S.paperDrafts||[]).find(x=>String(x.id)===String(id));if(!d||!d.front)return;
  openM(`<div class="box paper-old"><div class="bh">Προεπισκόπηση · ${esc(paperKeyLabel(d.key))}</div><section class="card paper"><div class="mast">Η ΕΦΗΜΕΡΙΔΑ ΤΗΣ EFEL</div>${paperFrontHTML(d.front)}${d.briefs&&Array.isArray(d.briefs.items)?paperBriefsHTML(d.briefs):''}</section></div>`)};
{const act=(a,ok)=>async function(id){S.paperDrafts=null;await w(()=>rpc('efel_admin_paper',{p_id:+id,p_action:a}),ok)};
 A.paperPub=act('publish','Το φύλλο δημοσιεύτηκε');A.paperDiscard=act('discard','Το πρόχειρο απορρίφθηκε');A.paperHold=act('hold','Το φύλλο περιμένει εσένα');A.paperRewrite=act('rewrite','Ο Ρουφιάνο το ξαναγράφει: θα φανεί σε 1-2 λεπτά')}
/* ---- γήπεδο (Billy 07/12): η επιλογή «Πρόσωπα» γίνεται «Κάρτες» — κάθε θέση δείχνει μικρή κάρτα EFEL και από κάτω, μεγάλα, τη θέση του παίκτη.
   Οι θέσεις του σχηματισμού (y 15–90) πυκνώνουν στο 10–80% του ύψους, για να μένουν κάρτα και ετικέτα μέσα στο γήπεδο. ---- */
const pcY=y=>Math.round((10+(y-15)*.93)*10)/10;
/* πλάτος κάρτας ανά οθόνη: δίνεται στην efelCard (όχι με CSS), ώστε και το sprite του προσώπου να υπολογίζεται στο σωστό μέγεθος */
/* efel-prod286 (Billy 10/12): στον υπολογιστή οι κάρτες του γηπέδου ξεκινούν μεγαλύτερες (84 αντί για 65 στην «Ομάδα μου» και αντί για 54 στην αρχική)· αν ένα σύστημα δεν τις χωράει, τις μικραίνει το fitPitchCards */
function pcW(club){const mq=q=>window.matchMedia?.(q).matches;return club?(mq('(max-width:760px)')?78:84):(mq('(max-width:560px)')?78:mq('(max-width:760px)')?72:84)}
/* efel-prod363 (Billy 20/12): το ταμπελάκι δείχνει μόνο τη θέση που παίζει (π.χ. LMF), όχι «CMF→LMF»· κόκκινο μόνο αν παίζει εκτός γραμμής (π.χ. CB στη μεσαία) */
function pitchCard(p,slot,w){const s=slot||p.pos,off=s!==p.pos,bad=off&&grp(s)!==grp(p.pos);return `<span class="pcx">${efelCard(p.id,w||54)}</span><b class="pc-pos${bad?' off':''}" ${off?`title="Φυσική θέση ${esc(p.pos)} · παίζει ${esc(s)}"`:''}>${esc(s)}</b>`}
lineup=function(mt){const L=getLU(mt),slots=FORM[L.f];
  return `<div class="pitch faces cards">${slots.map(([pos0,x,y],i)=>{const pos=slotPos(L,i);const p=L.xi[i]?pl(L.xi[i]):null,st=`left:${x}%;top:${pcY(y)}%`;return p?`<button class="pcs" style="${st}" data-act="pinfo" data-id="${esc(p.id)}" title="${esc(p.name)} · ${esc(p.pos)}">${pitchCard(p,pos,pcW(false))}</button>`:`<a class="pf e" href="#squad" style="${st}" aria-label="Κενή θέση ${pos}"><i>+</i><span>${pos}</span></a>`}).join('')}</div>`};
{const base=squadPitch;squadPitch=function(mt){const html=base(mt);if(pitchStyle()==='pes')return html;
  const L=S.lu,sel=S.sel;return `<div class="pitch big club4 cards">${FORM[L.f].map(([pos0,x,y],i)=>{const pos=slotPos(L,i);const id=L.xi[i],p=id?pl(id):null,bad=p&&grp(p.pos)!==grp(pos);
    return `<button class="${p?'pcs':'slot e'} ${bad?'bad':''} ${sel&&sel.k==='x'&&sel.i===i?'sel':''}" style="left:${x}%;top:${pcY(y)}%" data-act="slot" data-id="${i}" ${p?`data-drag-pid="${esc(p.id)}" data-drag-name="${esc(p.name)}"`:''} aria-label="${pos}${p?': '+esc(p.name):''}">${p?pitchCard(p,pos,pcW(true)):`<b>+</b><span>Κενό</span><i>${pos}</i>`}</button>`}).join('')}</div>`}}
/* efel-prod261 (Billy 9/12): «Έλεγχος ομάδας». Σχεδόν ολόκληρη οθόνη με το γήπεδο του συλλόγου, αλλά με τις πρωτότυπες κάρτες του eFootball
   (όπως φαίνονται στο παιχνίδι) αντί για τις κάρτες της EFEL, για να ελέγχει ο manager ότι έχει στο παιχνίδι τις σωστές. Ανοίγει για τη δική του
   ομάδα από την Ενδεκάδα, και για κάθε ομάδα από την καρτέλα ομάδας και την καρτέλα αγώνα (για να βλέπει αν ο αντίπαλος παίζει με τις σωστές κάρτες). Πάνω αριστερά το κουμπί
   «Αλλαγές» ανοίγει πλαίσιο με τους αναπληρωματικούς και το υπόλοιπο ρόστερ, πάλι σε πρωτότυπες κάρτες. Αν η κάρτα του efHUB δεν φορτώσει,
   μπαίνει η δική μας μικρογραφία (sprite) ή το πρόσωπο.
   efel-prod263 (Billy 9/12): το ανάγλυφο εφέ του prod262 αφαιρέθηκε, οι κάρτες είναι ξανά επίπεδες. */
function origMini(p,w){const st=STANDARD_CARD_DISPLAY[p.id],id=st?st.cardId:(EFHUB_IDS.has(p.id)?String(p.id).slice(1):null),h=Math.round(w*17/12),ok=id!=null&&/^\d+$/.test(String(id));
  const spr=p.img&&!st?cardImg(p,w,'tc-spr'):'',fb=spr||`<span class="tc-noart">${faceImg(p,Math.round(w*.82))}</span>`;
  return `<span class="tc-card${spr?' spr':''}${ok?'':' fb'}" style="width:${w}px;height:${h}px">${ok?`<img src="https://efimg.com/efootballhub22/images/player_cards/${esc(String(id))}_l.png" alt="" width="${w}" height="${h}" referrerpolicy="no-referrer" decoding="async" onerror="this.parentNode.classList.add('fb');this.remove()">`:''}<span class="tc-fb">${fb}</span><span class="tc-ovr"><b>${p.efhubBase??p.ovr}</b><small>${esc(p.pos)}</small></span><span class="tc-name">${esc(p.name.split(' ').slice(-1)[0])}</span></span>`}
function teamCheckHTML(mt){const L=S.lu&&S.lu.t===mt.id?S.lu:getLU(mt),mob=window.matchMedia?.('(max-width:560px)').matches,w=mob?78:92,ws=mob?66:80;
  const inXI=new Set(L.xi.filter(Boolean)),ids=(mt.roster||[]).map(r=>r.pid),saved=(L.bench||mt.lineup?.bench||[]).map(String).filter(id=>ids.includes(id)&&!inXI.has(id));
  const rest=ids.filter(id=>!inXI.has(id)&&!saved.includes(id)).map(pl).sort((a,b)=>ZORD(a.pos)-ZORD(b.pos)||b.ovr-a.ovr),bench=saved.map(pl);
  /* efel-prod320 (Billy 13/12): διακόπτης eFootball / EFEL· προεπιλογή eFootball, στο EFEL οι κάρτες της λίγκας με τα φόντα τους */
  const efel=S.tcMode==='efel',card=(p,wd)=>efel?efelCard(p.id,wd):origMini(p,wd);
  const sub=p=>`<button class="tc-sub${efel?' efel':''}" data-act="pinfo" data-id="${esc(p.id)}" title="${esc(p.name)} · ${esc(p.pos)}">${card(p,ws)}</button>`;
  const sw=`<div class="tc-mode" role="group" aria-label="Εμφάνιση καρτών"><button type="button" data-act="tcMode" data-id="ef" aria-pressed="${!efel}" class="${efel?'':'on'}">eFootball</button><button type="button" data-act="tcMode" data-id="efel" aria-pressed="${efel}" class="${efel?'on':''}">EFEL</button></div>`;
  return `<div class="box tcheck${efel?' tc-efel':''}" data-tc="${esc(mt.id)}"><div class="bh">Έλεγχος ομάδας<small>${esc(mt.name)} · ${esc(L.f)} · ${efel?'κάρτες EFEL':'όπως είναι οι κάρτες στο παιχνίδι'}</small></div>
   <div class="pitch faces cards tcp"><button type="button" class="tc-subs-btn" data-act="tcSubs" aria-expanded="false">Αλλαγές${bench.length+rest.length?` · ${bench.length+rest.length}`:''}</button>${sw}
    ${FORM[L.f].map(([pos0,x,y],i)=>{const pos=slotPos(L,i),p=L.xi[i]?pl(L.xi[i]):null,st=`left:${x}%;top:${pcY(y)}%`,off=p&&pos!==p.pos;
      return p?`<button class="pcs" style="${st}" data-act="pinfo" data-id="${esc(p.id)}" title="${esc(p.name)} · ${esc(p.pos)}"><span class="pcx">${card(p,efel?Math.round(w*.92):w)}</span><b class="pc-pos${off?' off':''}">${esc(p.pos)}${off?`<small>→${esc(pos)}</small>`:''}</b></button>`:`<span class="pf e" style="${st}" aria-label="Κενή θέση ${esc(pos)}"><i>+</i><span>${esc(pos)}</span></span>`}).join('')}
    <div class="tc-subs" hidden><div class="tc-subs-h"><b>Αλλαγές</b><button type="button" class="tc-x" data-act="tcSubs" aria-label="Κλείσιμο">×</button></div>
     ${bench.length?`<div class="tc-grid">${bench.map(sub).join('')}</div>`:'<p class="small muted">Δεν έχεις ορίσει αναπληρωματικούς.</p>'}
     ${rest.length?`<div class="tc-subs-h"><b>Υπόλοιπο ρόστερ</b></div><div class="tc-grid">${rest.map(sub).join('')}</div>`:''}</div>
   </div></div>`}
A.teamCheck=function(id){const mt=id?team(id):myTeam();if(!mt)return;openM(teamCheckHTML(mt))};
A.tcMode=function(k){S.tcMode=k==='efel'?'efel':'ef';const box=$('#mb .box.tcheck'),mt=box&&team(box.dataset.tc);if(!box||!mt)return;const open=!$('#ov .tc-subs')?.hidden;box.outerHTML=teamCheckHTML(mt);if(open)A.tcSubs()};
A.tcSubs=function(){const b=$('#ov .tc-subs'),t=$('#ov .tc-subs-btn');if(!b)return;b.hidden=!b.hidden;t?.setAttribute('aria-expanded',String(!b.hidden))};
pitchToggle=function(){const s=pitchStyle();return `<span class="ptog" role="group" aria-label="Εμφάνιση γηπέδου"><button class="${s==='pes'?'on':''}" data-act="pstyle" data-id="pes">PES</button><button class="${s==='faces'?'on':''}" data-act="pstyle" data-id="faces">Κάρτες</button></span>`};
/* efel-prod257 (Billy 8/12): ιστορίες μεταγραφών. Πάτημα σε νέο μεταγραφής ή ανακάλυψης ανοίγει καρτέλα με την κάρτα και 3 προτάσεις.
   Εθνικότητα και skills από το assets/player-extra.json ({"s<id>":{"n":"Cameroon","s":["Double Touch",…]}}), όταν υπάρχει. */
const NAT_GR={'Côte d\'Ivoire':'Ιβοριανό','Malaysia':'Μαλαισιανό','Cabo Verde':'Πρασινοακρωτηριανό','Syria':'Σύρο','The Gambia':'Γκαμπιανό','IR Iran':'Ιρανό','United Arab Emirates':'Εμιρατιανό','Mauritania':'Μαυριτανό','Uganda':'Ουγκαντέζο','Malta':'Μαλτέζο','Thailand':'Ταϊλανδό','Azerbaijan':'Αζέρο','Moldova':'Μολδαβό','Guatemala':'Γουατεμαλτέκο','Dominican Republic':'Δομινικανό','Tanzania':'Τανζανό','Madagascar':'Μαδαγασκαριανό','Philippines':'Φιλιππινέζο','Luxembourg':'Λουξεμβούργιο','El Salvador':'Σαλβαδοριανό','Vietnam':'Βιετναμέζο','Turkmenistan':'Τουρκμένο','Bangladesh':'Μπαγκλαντεσιανό','Palestine':'Παλαιστίνιο','Latvia':'Λετονό','Andorra':'Ανδορρανό','India':'Ινδό','Lithuania':'Λιθουανό','Trinidad and Tobago':'Τρινιδαδιανό',Afghanistan:'Αφγανό',Albania:'Αλβανό',Algeria:'Αλγερινό',Angola:'Αγκολέζο',Argentina:'Αργεντινό',Armenia:'Αρμένιο',Australia:'Αυστραλό',Austria:'Αυστριακό',Belgium:'Βέλγο',Benin:'Μπενινέζο',Bolivia:'Βολιβιανό','Bosnia and Herzegovina':'Βόσνιο',Brazil:'Βραζιλιάνο',Bulgaria:'Βούλγαρο','Burkina Faso':'Μπουρκινέζο',Cameroon:'Καμερουνέζο',Canada:'Καναδό','Cape Verde':'Πρασινοακρωτηριανό',Chile:'Χιλιανό',China:'Κινέζο','China PR':'Κινέζο',Colombia:'Κολομβιανό',Congo:'Κονγκολέζο','DR Congo':'Κονγκολέζο','Congo DR':'Κονγκολέζο','Costa Rica':'Κοσταρικανό',Croatia:'Κροάτη',Cyprus:'Κύπριο','Czech Republic':'Τσέχο',Czechia:'Τσέχο',Denmark:'Δανό',Ecuador:'Ισημερινό',Egypt:'Αιγύπτιο',England:'Άγγλο',Estonia:'Εσθονό',Finland:'Φινλανδό',France:'Γάλλο',Gabon:'Γκαμπονέζο',Gambia:'Γκαμπιανό',Georgia:'Γεωργιανό',Germany:'Γερμανό',Ghana:'Γκανέζο',Greece:'Έλληνα',Guinea:'Γουινέο','Guinea-Bissau':'Γουινέο',Haiti:'Αϊτινό',Honduras:'Ονδουρανό',Hungary:'Ούγγρο',Iceland:'Ισλανδό',Indonesia:'Ινδονήσιο',Iran:'Ιρανό',Iraq:'Ιρακινό',Ireland:'Ιρλανδό','Republic of Ireland':'Ιρλανδό',Israel:'Ισραηλινό',Italy:'Ιταλό','Ivory Coast':'Ιβοριανό',"Côte d'Ivoire":'Ιβοριανό',Jamaica:'Τζαμαϊκανό',Japan:'Ιάπωνα',Jordan:'Ιορδανό',Kazakhstan:'Καζάχο',Kenya:'Κενυάτη',Korea:'Νοτιοκορεάτη','Korea Republic':'Νοτιοκορεάτη','South Korea':'Νοτιοκορεάτη',Kosovo:'Κοσοβάρο',Mali:'Μαλιανό',Mexico:'Μεξικανό',Montenegro:'Μαυροβούνιο',Morocco:'Μαροκινό',Mozambique:'Μοζαμβικανό',Netherlands:'Ολλανδό','New Zealand':'Νεοζηλανδό',Nigeria:'Νιγηριανό','North Macedonia':'Βορειομακεδόνα','Northern Ireland':'Βορειοϊρλανδό',Norway:'Νορβηγό',Panama:'Παναμέζο',Paraguay:'Παραγουανό',Peru:'Περουβιανό',Poland:'Πολωνό',Portugal:'Πορτογάλο',Qatar:'Καταριανό',Romania:'Ρουμάνο',Russia:'Ρώσο','Saudi Arabia':'Σαουδάραβα',Scotland:'Σκωτσέζο',Senegal:'Σενεγαλέζο',Serbia:'Σέρβο',Slovakia:'Σλοβάκο',Slovenia:'Σλοβένο','South Africa':'Νοτιοαφρικανό',Spain:'Ισπανό',Suriname:'Σουριναμέζο',Sweden:'Σουηδό',Switzerland:'Ελβετό',Togo:'Τογκολέζο',Tunisia:'Τυνήσιο',Turkey:'Τούρκο','Türkiye':'Τούρκο',Ukraine:'Ουκρανό','United States':'Αμερικανό',USA:'Αμερικανό',Uruguay:'Ουρουγουανό',Uzbekistan:'Ουζμπέκο',Venezuela:'Βενεζουελάνο',Wales:'Ουαλό',Zambia:'Ζάμπιο',Zimbabwe:'Ζιμπάμπουε'};
const POS_GR={GK:'τερματοφύλακα',CB:'κεντρικό αμυντικό',LB:'αριστερό μπακ',RB:'δεξί μπακ',DMF:'αμυντικό χαφ',CMF:'κεντρικό χαφ',AMF:'επιθετικό μέσο',LMF:'αριστερό χαφ',RMF:'δεξί χαφ',LWF:'αριστερό εξτρέμ',RWF:'δεξί εξτρέμ',SS:'δεύτερο επιθετικό',CF:'σέντερ φορ'};
const LINE_GR={GK:'στην εστία',DEF:'στην άμυνα',MID:'στη μεσαία γραμμή',FWD:'στην επίθεση'};
const LINE_ADJ={GK:'ασφαλή εστία',DEF:'ισχυρή άμυνα',MID:'δυνατή μεσαία γραμμή',FWD:'ισχυρή επίθεση'};
/* efel-prod257 (Billy 8/12): σημαία εθνικότητας σε κύκλο (assets/flags, flag-icons MIT) στη δεξιά πλευρά της κάρτας EFEL και στα στοιχεία παίκτη */
const NAT_CODE={"Afghanistan":"af","Albania":"al","Algeria":"dz","Andorra":"ad","Angola":"ao","Argentina":"ar","Armenia":"am","Australia":"au","Austria":"at","Azerbaijan":"az","Bangladesh":"bd","Belgium":"be","Benin":"bj","Bolivia":"bo","Bosnia and Herzegovina":"ba","Brazil":"br","Bulgaria":"bg","Burkina Faso":"bf","Burundi":"bi","Cabo Verde":"cv","Cameroon":"cm","Canada":"ca","Central African Rep.":"cf","Chile":"cl","China PR":"cn","Colombia":"co","Comoros":"km","Congo":"cg","Congo DR":"cd","Costa Rica":"cr","Croatia":"hr","Curaçao":"cw","Cyprus":"cy","Czechia":"cz","Côte d'Ivoire":"ci","Denmark":"dk","Dominican Republic":"do","Ecuador":"ec","Egypt":"eg","El Salvador":"sv","England":"gb-eng","Equatorial Guinea":"gq","Estonia":"ee","Faroe Islands":"fo","Finland":"fi","France":"fr","Gabon":"ga","Georgia":"ge","Germany":"de","Ghana":"gh","Greece":"gr","Guatemala":"gt","Guinea":"gn","Guinea-Bissau":"gw","Guyana":"gy","Haiti":"ht","Honduras":"hn","Hong Kong, China":"hk","Hungary":"hu","IR Iran":"ir","Iceland":"is","India":"in","Indonesia":"id","Iraq":"iq","Israel":"il","Italy":"it","Jamaica":"jm","Japan":"jp","Jordan":"jo","Kenya":"ke","Korea Republic":"kr","Korea DPR":"kp","Kosovo":"xk","Latvia":"lv","Liberia":"lr","Lithuania":"lt","Luxembourg":"lu","Madagascar":"mg","Malaysia":"my","Mali":"ml","Malta":"mt","Mauritania":"mr","Mexico":"mx","Moldova":"md","Montenegro":"me","Morocco":"ma","Mozambique":"mz","Netherlands":"nl","New Zealand":"nz","Niger":"ne","Nigeria":"ng","North Macedonia":"mk","Northern Ireland":"gb-nir","Norway":"no","Palestine":"ps","Panama":"pa","Paraguay":"py","Peru":"pe","Philippines":"ph","Poland":"pl","Portugal":"pt","Qatar":"qa","Republic of Ireland":"ie","Romania":"ro","Russia":"ru","Saint Lucia":"lc","Saudi Arabia":"sa","Scotland":"gb-sct","Senegal":"sn","Serbia":"rs","Sierra Leone":"sl","Slovakia":"sk","Slovenia":"si","South Africa":"za","Spain":"es","St Kitts and Nevis":"kn","Suriname":"sr","Sweden":"se","Switzerland":"ch","Syria":"sy","Tanzania":"tz","Thailand":"th","The Gambia":"gm","Togo":"tg","Trinidad and Tobago":"tt","Tunisia":"tn","Turkmenistan":"tm","Türkiye":"tr","Uganda":"ug","Ukraine":"ua","United Arab Emirates":"ae","United States":"us","Uruguay":"uy","Uzbekistan":"uz","Venezuela":"ve","Vietnam":"vn","Wales":"gb-wls","Zambia":"zm","Zimbabwe":"zw"};
function natFlagImg(n,cls){const c=n&&NAT_CODE[n];return c?`<img class="${cls}" src="assets/flags/${c}.webp" alt="${esc(n)}" title="${esc(n)}" loading="lazy" decoding="async">`:''}
function natFlag(pid){const n=loadPX()[pid]?.n;const f=natFlagImg(n,'');return f?`<span class="e5d-flag">${f}</span>`:''}
let PX=null;function loadPX(){if(!PX){PX={};fetchJson('assets/player-extra.json?v=efel-prod370').then(d=>{PX=d||{};PXN=PXS=null;if(Object.keys(PX).length&&(location.hash.startsWith('#market')||document.querySelector('.nc-fd')))render(true)}).catch(()=>{})}return PX}
let PXN=null,PXS=null;
/* efel-prod257 (Billy 8/12): εθνικότητα και skills στην κάρτα παίκτη, από το player-extra.json (pesdb). Χωρίς δεδομένα δεν εμφανίζεται τίποτα. */
function pxNatRow(pid){const x=loadPX()[pid];return x&&x.n?`<div>Εθνικότητα<b class="nat-b">${natFlagImg(x.n,'nat-flag')}${esc(x.n)}</b></div>`:''}
function pxSkillsRow(pid){const x=loadPX()[pid],L=x&&Array.isArray(x.s)?x.s:[];if(!L.length)return '';
  return `<div class="px-skills">${helpBubble('Skills',`<div class="sks">${L.map(s=>`<span>${esc(s)}</span>`).join('')}</div><p class="small muted px-note">Τα skills προέρχονται από το pesdb.net και μπορεί να περιέχουν λάθη. Έλεγξε την κάρτα στο παιχνίδι.</p>`,`Skills (${L.length})`)}</div>`}
const pxNations=()=>PXN||(PXN=[...new Set(Object.values(PX||{}).map(x=>x.n).filter(Boolean))].sort((a,b)=>a.localeCompare(b)));
const pxSkills=()=>PXS||(PXS=[...new Set(Object.values(PX||{}).flatMap(x=>x.s||[]))].sort((a,b)=>a.localeCompare(b)));
/* άρθρο συλλόγου: οι ελληνικοί σύλλογοι που είναι αρσενικού γένους */
const MASC_CLUB=/^(PAOK|ΠΑΟΚ|Olympiacos|Ολυμπιακός|Aris|Άρης|OFI|ΟΦΗ|Panathinaikos|Παναθηναϊκός|Atromitos|Ατρόμητος|Panionios|Πανιώνιος|Asteras|Αστέρας)/i;
const cG=id=>MASC_CLUB.test(team(id)?.name||'')?'του':'της';
function cArt(id,c){const n=tname(id),m=MASC_CLUB.test(team(id)?.name||'');const A=m?{n:'Ο',g:'του',a:'τον'}:{n:'Η',g:'της',a:'την'};return `${A[c]} <b>${n}</b>`}
const lcf=s=>s.charAt(0).toLowerCase()+s.slice(1);
function storyHash(s){let h=7;for(const ch of String(s))h=(h*31+ch.charCodeAt(0))>>>0;return h}
function storyPartner(tid,pid,excl){const t=team(tid),p=pl(pid),g=grp(p.pos);
  const mates=(t?.roster||[]).map(r=>pl(r.pid)).filter(x=>x.id!==pid&&x.id!==excl&&grp(x.pos)===g).sort((a,b)=>(b.efhubBase??b.ovr)-(a.efhubBase??a.ovr));return mates[0]||null}
/* e = {pid, to, from?, price, kind:'discovery'|'round'|'buy'|'transfer'|'clause'|'agreed', bids?} */
function storyText(e){const p=pl(e.pid),x=loadPX()[e.pid]||{},h=storyHash(e.pid+'|'+e.to),pick=a=>a[h%a.length],pick2=a=>a[(h>>>3)%a.length],pick3=a=>a[(h>>>6)%a.length];
  const nat=x.n&&NAT_GR[x.n]?NAT_GR[x.n].toLowerCase()+' ':'',who=`τον ${nat}${POS_GR[p.pos]||'παίκτη'} <b>${esc(p.name)}</b>`;
  /* efel-prod300 (Billy 12/12): η προσυμφωνία γράφεται ως προσυμφωνία, ο παίκτης της ανταλλαγής μετρά στο τίμημα και δεν βγαίνει ποτέ «συμπαίκτης» */
  const sw=e.swap?pl(e.swap):null,swName=sw?`τον <b>${esc(sw.name)}</b>`:'',swPct=e.ts&&new Date(e.ts).getTime()<Date.parse('2026-12-11T11:00:00Z')?100:(cfg().swapPct||100),swVal=sw?Math.floor((sw.price||0)*swPct/100):0;
  const g=grp(p.pos),mate=storyPartner(e.to,e.pid,e.swap),val=pl(e.pid).price,money=exactMoney(e.price||0),tot=(e.price||0)+swVal,deal=sw?(e.price?`${swName} και ${money}`:swName):money;
  let s1;
  if(e.kind==='discovery')s1=pick([`${cArt(e.to,'n')} έφερε από το εξωτερικό ${who}, μια ανακάλυψη του δικού ${cG(e.to)} σκάουτινγκ.`,`Το σκάουτινγκ ${cArt(e.to,'g')} εντόπισε ${who} και ο σύλλογος δεν έχασε χρόνο: ο παίκτης έρχεται από το εξωτερικό.`,`${cArt(e.to,'n')} κατάφερε να κλείσει ${who}, έναν παίκτη που έμενε κρυμμένος από τους υπόλοιπους.`]);
  else if(e.kind==='round')s1=pick([`${cArt(e.to,'n')} κατάφερε να έρθει σε συμφωνία με ${who}, δίνοντας ${money} στον γύρο κρυφών προσφορών${e.bids>1?` και αφήνοντας πίσω ${e.bids-1} ακόμα ${e.bids-1>1?'μνηστήρες':'μνηστήρα'}`:''}.`,`Με ${money} στον φάκελο, ${lcf(cArt(e.to,'n'))} πήρε ${who}${e.bids>1?` σε μια μάχη ${e.bids} συλλόγων`:''}.`,`${cArt(e.to,'n')} άνοιξε το πορτοφόλι για ${who}: ${money} και ο παίκτης είναι δικός ${cG(e.to)}.`]);
  else if(e.kind==='agreed')s1=pick([`${cArt(e.to,'n')} προσυμφώνησε με ${lcf(cArt(e.from,'a'))} για ${who}${sw||e.price?`, δίνοντας ${deal}`:''}.`,`${cArt(e.to,'n')} και ${lcf(cArt(e.from,'n'))} έδωσαν τα χέρια για ${who}${sw||e.price?`, με ${lcf(cArt(e.to,'a'))} να δίνει ${deal}`:''}.`]);
  else if(sw&&(e.kind==='transfer'||e.kind==='clause'))s1=pick([`${cArt(e.to,'n')} απέσπασε ${who} από ${lcf(cArt(e.from,'a'))}, δίνοντας ${deal}.`,`${cArt(e.from,'n')} αποχαιρετά ${who}, που μετακομίζει ${MASC_CLUB.test(team(e.to)?.name||'')?'στον':'στην'} <b>${tname(e.to)}</b> με αντάλλαγμα ${deal}.`]);
  else if(e.kind==='transfer'||e.kind==='clause')s1=pick([`${cArt(e.to,'n')} απέσπασε ${who} από ${lcf(cArt(e.from,'a'))}${e.price?` έναντι ${money}`:''}.`,`${cArt(e.from,'n')} αποχαιρετά ${who}, που μετακομίζει ${MASC_CLUB.test(team(e.to)?.name||'')?'στον':'στην'} <b>${tname(e.to)}</b>${e.price?` για ${money}`:''}.`]);
  else s1=`${cArt(e.to,'n')} απέκτησε ${who} από τους ελεύθερους για ${money}.`;
  const sk=(x.s||[]).slice(0,2);
  let s2=mate?pick2([`Μαζί με τον <b>${esc(mate.name)}</b> αφήνει υπόσχεση για ${LINE_ADJ[g]}.`,`Έρχεται να δέσει με τον <b>${esc(mate.name)}</b> και να δώσει άλλη ταχύτητα ${LINE_GR[g]}.`,`Δίπλα στον <b>${esc(mate.name)}</b> θα διεκδικήσει θέση βασικού από την πρώτη μέρα.`]):`Έρχεται να καλύψει το κενό ${LINE_GR[g]}, όπου ${lcf(cArt(e.to,'n'))} έψαχνε λύση.`;
  if(sk.length)s2=s2.replace(/\.$/,'')+`, με όπλα όπως ${sk.map(s=>'«'+esc(s)+'»').join(' και ')}.`;
  if(e.kind==='agreed')s2=`Η μεταγραφή ολοκληρώνεται με το άνοιγμα της μεταγραφικής (${windowText()}). Ως τότε ο <b>${esc(p.name)}</b> παίζει κανονικά για ${lcf(cArt(e.from,'a'))}${sw?` και ο <b>${esc(sw.name)}</b> για ${lcf(cArt(e.to,'a'))}`:''}.`;
  let s3;
  if(e.kind==='agreed')s3=sw?`Ο ${esc(sw.name)} μετρά στη συμφωνία ${swPct<100?`στο ${swPct}% της αξίας του, `:'με όλη την αξία του, '}${exactMoney(swVal)}${e.price?`, άρα το συνολικό αντίτιμο είναι ${exactMoney(tot)}`:''} για παίκτη αξίας ${exactMoney(val)}.`:`Το αντίτιμο, ${money}, κλειδώνει από τώρα για παίκτη αξίας ${exactMoney(val)}.`;
  else if(e.kind==='discovery')s3=pick3([`Το κόστος, ${money}, είναι μόλις το ${cfg().academyPct}% της αξίας του: από τα πιο έξυπνα deals της σεζόν.`,`Με ${p.efhubBase??p.ovr} OVR και κόστος ${money}, μοιάζει με κελεπούρι.`]);
  else if(sw)s3=`Μαζί με τον ${esc(sw.name)}, το αντίτιμο φτάνει περίπου τα ${exactMoney(tot)} για παίκτη αξίας ${exactMoney(val)}.`;
  else if(e.price&&val&&e.price>=val*1.3)s3=pick3([`Το τίμημα ξεπέρασε αισθητά την αξία του (${exactMoney(val)}): η διοίκηση τον ήθελε πάση θυσία.`,`Πλήρωσαν ${money} για παίκτη αξίας ${exactMoney(val)}. Μένει να αποδείξει ότι άξιζε κάθε ευρώ.`]);
  else if(e.price&&val&&e.price<=val*1.05&&e.price>=val*0.95)s3=pick3([`Στα ${money}, σχεδόν όσο η αξία του, μοιάζει με καθαρή και έξυπνη κίνηση.`,`Η τιμή, ${money}, ήταν σχεδόν όση η αξία του: κανείς δεν μπορεί να μιλήσει για υπερβολή.`]);
  else if(e.price&&val&&e.price<val*0.95)s3=`Στα ${money} για παίκτη αξίας ${exactMoney(val)}, η τιμή βγήκε χαμηλότερη από την αξία του.`;
  else s3=pick3([`Με ${p.efhubBase??p.ovr} OVR, οι οπαδοί περιμένουν να δουν άμεσα τι μπορεί να κάνει στο γήπεδο.`,`Μένει να φανεί αν θα κερδίσει αμέσως φανέλα βασικού.`]);
  return [s1,s2,s3]}
function storyEvents(n){if(!n)return [];
  if(n.type==='round')return n.items.map(i=>({pid:i[1],to:i[0],price:i[2],bids:i[3],kind:'round'}));
  if(n.type==='buy')return [{pid:n.pid,to:n.tid,price:n.price,kind:n.academy?'discovery':'buy'}];
  if(n.type==='transfer'||n.type==='clause'||n.type==='agreed')return [{pid:n.pid,to:n.to,from:n.from,price:n.gp,swap:n.swap||null,ts:n.ts,kind:n.type}];
  return []}
const storyAble=n=>storyEvents(n).length>0;
function storyBlock(e){const p=pl(e.pid),[s1,s2,s3]=storyText(e);
  return `<article class="story"><div class="story-card">${efelCard(e.pid,120)}</div><div class="story-b"><div class="story-k">${crest(team(e.to),22)} ${e.kind==='discovery'?'Ανακάλυψη':e.kind==='agreed'?'Προσυμφωνία':'Μεταγραφή'} · ${tname(e.to)}</div><h3>${esc(p.name)}</h3><p>${s1} ${s2} ${s3}</p></div></article>`}
A.story=id=>{const [ni,ii]=String(id).split(':').map(Number),n=S.news[ni],ev=storyEvents(n);if(!ev.length)return;const list=Number.isInteger(ii)?[ev[ii]]:ev;loadPX();
  openM(`<div class="box story-box"><div class="bh">${n.type==='round'?`Γύρος ${n.round} · ${ev.length} μεταγραφές`:list[0].kind==='discovery'?'Ανακάλυψη':list[0].kind==='agreed'?'Προσυμφωνία':'Μεταγραφή'}<small>${ago(n.ts)}</small></div>${list.map(storyBlock).join('')}<div class="row" style="justify-content:flex-end"><button data-act="closeM">Κλείσιμο</button></div></div>`)};
/* efel-prod257: ταπ σε παίκτη του γηπέδου → μενού όπως στο eFootball: θέση στην ενδεκάδα, αλλαγή παίκτη, κάρτα */
const POS_NAME={GK:'Τερματοφύλακας',LB:'Αριστερό μπακ',CB:'Κεντρικός αμυντικός',RB:'Δεξί μπακ',LMF:'Αριστερό χαφ',DMF:'Αμυντικό χαφ',CMF:'Κεντρικό χαφ',AMF:'Επιθετικός μέσος',RMF:'Δεξί χαφ',LWF:'Αριστερό εξτρέμ',SS:'Δεύτερος επιθετικός',CF:'Σέντερ φορ',RWF:'Δεξί εξτρέμ'};
function slotPosChips(L,i,p){const base=FORM[L.f][i][0],cur=slotPos(L,i),opts=POS_LINE[grp(base)];if(opts.length<2)return '';
  return `<div class="slotpos"><div class="sq-pick-h">Θέση στην ενδεκάδα <small>όπως θα τον έχεις στο ματς</small></div><div class="slotpos-l">${opts.map(o=>`<button type="button" class="slotpos-b${o===cur?' on':''}" aria-pressed="${o===cur}" data-act="slotPosSet" data-id="${i}|${o}"><b>${o}</b><small>${POS_NAME[o]}${p&&p.pos===o?' · φυσική θέση':''}${o===base&&o!==cur?' · του σχηματισμού':''}</small></button>`).join('')}</div></div>`}
function slotMenu(i){const L=S.lu,pid=L?.xi[i];if(!pid)return;const p=pl(pid),pos=slotPos(L,i),off=grp(p.pos)!==grp(pos);
  openM(`<div class="box slot-menu"><div class="bh">${esc(p.name)}<small>${esc(p.pos)} · ${p.efhubBase??p.ovr} OVR · παίζει ${esc(pos)}${off?' · εκτός γραμμής':''}</small></div>
   <div class="slot-menu-g"><div class="slot-menu-c">${efelCard(pid,120)}</div><div>${slotPosChips(L,i,p)}
   <div class="row slot-menu-a"><button data-act="slotChange" data-id="${i}">Αλλαγή παίκτη</button><button class="ghost" data-act="pinfo" data-id="${esc(pid)}">Κάρτα παίκτη</button></div></div></div></div>`)}
{const base=squadPickSlot;squadPickSlot=function(i){base(i);const L=S.lu;if(!L||L.xi[i])return;const h=slotPosChips(L,i,null);if(!h)return;const b=$('#mb .squad-picker .bh');if(b)b.insertAdjacentHTML('afterend',h)}}
Object.assign(A,{
  slotPosSet(v){const [i,o]=String(v).split('|'),L=S.lu;if(!L)return;const k=+i,base=FORM[L.f]?.[k]?.[0];if(!base||!POS_LINE[grp(base)].includes(o))return;
    const a=(L.pos||Array(11).fill(null)).slice();a[k]=o===base?null:o;L.pos=cleanPos(L.f,a);L.dirty=1;closeM();render(true);toast(`Η θέση ${k+1} παίζει πλέον ${o}`)},
  slotChange(i){closeM();squadPickSlot(+i)}
});
{const base=A.slot;A.slot=function(i){const k=+i,pid=S.lu?.xi[k];if(pid&&!S.sel)return slotMenu(k);return base.call(this,i)}}
/* efel-prod257: ομαλές μεταβάσεις στο γήπεδο (FLIP): όταν αλλάζει σχηματισμός ή θέσεις, οι κάρτες γλιστρούν στη νέα τους θέση */
/* efel-prod363 (Billy 20/12): σε σειρά σχεδιάσεων μέσα στο ίδιο καρέ (αυτόματη αποθήκευση, φόρτωση) κρατιέται η θέση που φάνηκε τελευταία στην οθόνη,
   και οι κάρτες τακτοποιούνται (fitPitchCards) πριν μετρηθούν· αλλιώς όλες «τινάζονταν» σε κάθε αποθήκευση */
{const base=render;let pend=null;render=function(force){if(!pend&&(S.route==='squad'||/^#(squad|club)/.test(location.hash))){const snap=new Map();for(const el of document.querySelectorAll('#view .pitch [data-drag-pid],#view .pes [data-drag-pid]')){const r=el.getBoundingClientRect();snap.set(el.dataset.dragPid,[r.left+r.width/2,r.top+r.height/2])}
    if(snap.size){pend=snap;requestAnimationFrame(()=>{const sn=pend;pend=null;if(!sn||matchMedia('(prefers-reduced-motion: reduce)').matches)return;try{fitPitchCards()}catch{}
      for(const el of document.querySelectorAll('#view .pitch [data-drag-pid],#view .pes [data-drag-pid]')){const o=sn.get(el.dataset.dragPid);if(!o)continue;const r=el.getBoundingClientRect(),dx=o[0]-(r.left+r.width/2),dy=o[1]-(r.top+r.height/2);if(Math.abs(dx)+Math.abs(dy)<2)continue;try{el.animate([{translate:`${dx}px ${dy}px`},{translate:'0 0'}],{duration:320,easing:'cubic-bezier(.2,.8,.2,1)'})}catch{}}})}}
  return base.apply(this,arguments)}}
/* ---------- Κύπελλο EFEL και Τροπαιοθήκη (54_cup.sql, 55_trophy_cabinet.sql · αποφάσεις Billy 9/12) ----------
   Αν η βάση δεν έχει ακόμα τους πίνακες/συναρτήσεις, δεν φαίνεται τίποτα (S.cupOK=false, S.cab={}). */
S.cup=[];S.cupAll=[];S.cupCfg={};S.cupOK=false;S.cab={};
const CUP_RN={1:'Προημιτελικοί',2:'Ημιτελικοί',3:'Τελικός'},CUP_R1={1:'Προημιτελικός',2:'Ημιτελικός',3:'Τελικός'};
async function loadCup(){if(!sb)return;
  try{const [t,c]=await Promise.all([sb.from('cup_ties').select('*').order('season_no').order('round').order('slot'),sb.from('config').select('key,value').in('key',['season_no','cup_win_bonus','cup_prize_winner','cup_prize_finalist'])]);
    if(t.error)throw t.error;const k={};for(const r of c.data||[])k[r.key]=r.value;S.cupCfg=k;
    S.cupAll=(t.data||[]).map(x=>({...x,home:sid(x.home),away:sid(x.away),winner:sid(x.winner),pens:sid(x.pens),reported_by:sid(x.reported_by)}));
    S.cup=S.cupAll.filter(x=>x.season_no===(+k.season_no||1));S.cupOK=true}catch(e){S.cupOK=false;S.cup=[];S.cupAll=[]}
  try{const d=await rpc('efel_trophy_cabinet');const m={};for(const r of d||[])m[r.user_id]=r;S.cab=m}catch(e){S.cab={}}
  if(S.loaded)render(true)}
{const base=loadHonours;loadHonours=async function(){await base.apply(this,arguments);await loadCup()}}
function cupSide(c,home){if(!c||!team(c))return '<span class="small muted">Νικητής προηγούμενου γύρου</span>';return home?`${tlink(c)} ${crest(team(c),42)}`:`${crest(team(c),42)}${tlink(c)}`}
function cupTieRow(t,mt){const id=mt?.id,ready=t.home&&t.away,mine=id&&ready&&(t.home===id||t.away===id);let act='';
  const sc=t.hg!=null?`<b>${t.hg} - ${t.ag}</b>`:'<span class="muted">vs</span>';
  const through=t.hg!=null&&t.hg===t.ag&&t.pens?`<span class="small muted">Στα πέναλτι πέρασε η ${tname(t.pens)}</span>`:'';
  if(mine){
    if(t.status==='open'||t.status==='disputed')act=`${t.status==='disputed'?'<span class="tag n">Διαφωνία</span> ':''}${stepper('ch_'+t.id,'Γκολ γηπεδούχου')}<span class="sep">-</span>${stepper('ca_'+t.id,'Γκολ φιλοξενούμενου')}<select id="cw_${t.id}" class="cup-pens" aria-label="Ποια ομάδα πέρασε, αν ο αγώνας κρίθηκε στα πέναλτι"><option value="">Αν πήγε στα πέναλτι: ποιος πέρασε;</option><option value="${esc(t.home)}">${tname(t.home)}</option><option value="${esc(t.away)}">${tname(t.away)}</option></select><label class="proofbtn"><input type="file" id="cp_${t.id}" accept="image/png,image/jpeg,image/webp" hidden><span>📷 Screenshot <b>*</b></span></label><button data-act="cupReport" data-id="${t.id}">Δήλωση σκορ</button>`;
    else if(t.status==='reported')act=t.reported_by!==id?`<span class="small muted">Το δήλωσε η ${tname(t.reported_by)}. Είναι σωστό;</span><button data-act="cupConfirm" data-id="${t.id}">Επιβεβαίωση</button><button class="ghost" data-act="cupDispute" data-id="${t.id}">Λάθος</button>`:'<span class="small muted">Περιμένει επιβεβαίωση από τον αντίπαλο</span>';
    else if(t.status==='final'){const my=(t.paid||{})[id];act=my?`<span class="small">Έσοδα <b>+${exactMoney(my)}</b></span>`:''}}
  if(S.owner&&ready){
    if(t.status==='reported')act+=`<button class="ghost" data-act="cupConfirm" data-id="${t.id}">Επικύρωση (admin)</button>`;
    if(['open','reported','disputed'].includes(t.status))act+=`<button class="ghost" data-act="cupAdmin" data-id="${t.id}">Ορισμός σκορ (admin)</button>`;
    if(t.status==='final')act+=`<button class="ghost" data-act="cupReopen" data-id="${t.id}">Άνοιγμα ξανά (admin)</button>`}
  if(t.proof_url&&httpsURL(t.proof_url))act+=`<a class="small" href="${esc(httpsURL(t.proof_url))}" target="_blank" rel="noopener">📷</a>`;
  const lab={pending:'Περιμένει ομάδες',open:'Προς διεξαγωγή',reported:'Σκορ προς επιβεβαίωση',disputed:'Διαφωνία',final:t.by_admin?'Απόφαση διοργάνωσης':'Ολοκληρώθηκε'}[t.status];
  return `<div class="match fr cup-tie${t.status==='final'?' done':''}"><div class="h">${cupSide(t.home,true)}</div><div class="score">${sc}</div><div class="a">${cupSide(t.away,false)}</div><div class="mact"><span class="tag">${lab}</span>${through}${act}</div></div>`}
function cupHTML(){if(!S.cupOK||!S.cup.length)return '';const mt=myTeam(),k=S.cupCfg||{},fin=S.cup.find(t=>t.round===3),champ=fin&&fin.status==='final'?fin.winner:null;
  const rules=`<p class="small muted">Νοκ άουτ με τους 8 συλλόγους, μονός αγώνας. Ένας δηλώνει το σκορ με screenshot και ο αντίπαλος το επιβεβαιώνει, όπως στο πρωτάθλημα. Αν ο αγώνας έρθει ισόπαλος, παίζεται παράταση και πέναλτι μέσα στο παιχνίδι: δηλώνετε το τελικό σκορ και, αν κρίθηκε στα πέναλτι, ποια ομάδα πέρασε. Κάθε πρόκριση δίνει <b>${exactMoney(+k.cup_win_bonus||0)}</b>, ο κυπελλούχος παίρνει επιπλέον <b>${exactMoney(+k.cup_prize_winner||0)}</b> και ο φιναλίστ <b>${exactMoney(+k.cup_prize_finalist||0)}</b>. Το Κύπελλο δεν μετρά στη βαθμολογία.</p><p class="small muted"><b>Χωρίς προθεσμίες:</b> κάθε ζευγάρι παίζεται όποτε το κανονίσουν οι δύο. Ο επόμενος αγώνας ανοίγει μόλις βγουν και οι δύο αντίπαλοί του, και ο γύρος κλείνει όταν παιχτούν όλοι οι αγώνες του.</p><p class="small muted"><b>Σκόρερ:</b> μετά τον αγώνα κάθε προπονητής δηλώνει τους δικούς του (κανονικός χρόνος και παράταση, όχι τα πέναλτι της διαδικασίας). Έχουν δική τους κατάταξη, δεν μετράνε στο πρωτάθλημα ούτε στη φόρμα, και ο πρώτος σκόρερ παίρνει το φόντο «Σκόρερ Κυπέλλου».</p>`;
  return `<section class="pnl cup" id="cupSec"><div class="ph">${ico('star','gold')}<b>Κύπελλο EFEL</b><span class="small muted cup-season">Σεζόν ${S.cup[0].season_no}</span></div>
   <div class="friendly-help">${helpBubble('Πώς λειτουργεί το Κύπελλο;',rules)}</div>
   ${champ?`<div class="cup-champ">🏆 Κυπελλούχος: ${tlink(champ)}</div>`:''}
   ${[1,2,3].map(r=>`<div class="cup-round"><h3>${CUP_RN[r]}</h3>${S.cup.filter(t=>t.round===r).map(t=>cupTieRow(t,mt)).join('')}</div>`).join('')}</section>`}
{const base=vMatches;vMatches=function(){const h=base.apply(this,arguments),c=cupHTML();if(!c)return h;const at='<section class="pnl frs">';return h.includes(at)?h.replace(at,c+at):h+c}}
{const base=myTodoItems;myTodoItems=function(mt){const L=base.apply(this,arguments),id=mt?.id;if(!id)return L;
  for(const t of cupLegsCur()){if(!t.home||!t.away||(t.home!==id&&t.away!==id))continue;const op=team(t.home===id?t.away:t.home)?.name||'';
    if(t.status==='reported'&&t.reported_by!==id)L.push({t:`Επιβεβαίωσε το σκορ Κυπέλλου ${t.hg}-${t.ag}`,s:`${esc(team(t.home)?.name||'')} - ${esc(team(t.away)?.name||'')}`,a:'#matches',row:`<div><span>Επιβεβαίωσε το σκορ Κυπέλλου <b>${tname(t.home)} ${t.hg}-${t.ag} ${tname(t.away)}</b></span><button style="min-height:34px;padding:0 10px" data-act="cupConfirm" data-id="${t.id}">Σωστό</button></div>`});
    else if(t.status==='open'||t.status==='disputed')L.push({t:`Κύπελλο EFEL: ${cupLegLabel(t)} με ${op}`,s:t.status==='disputed'?'Διαφωνία στο σκορ: δηλώστε το ξανά':'Κανονίστε ώρα, παίξτε και δηλώστε το σκορ',a:'#matches'})}
  return L}}
function cupAdminHTML(){if(!S.cupOK)return '';const n=r=>S.cup.filter(t=>t.round===r),d=r=>n(r).filter(t=>t.status==='final').length;
  return `<section class="card" id="cupAdmin"><h2>Κύπελλο EFEL</h2>${S.cup.length?`<p class="small">Προημιτελικοί ${d(1)}/4 · Ημιτελικοί ${d(2)}/2 · Τελικός ${d(3)}/1</p><p class="small muted">Τα ζευγάρια και τα σκορ είναι στους Αγώνες. Εκεί ορίζεις σκορ για αγώνα που δεν παίχτηκε ή ξανανοίγεις αγώνα που έκλεισε λάθος.</p><button class="ghost" data-act="cupGo">Στους αγώνες του Κυπέλλου</button>`:`<p class="small">Η κλήρωση βγάζει τυχαία 4 προημιτελικούς με τους 8 συλλόγους της λίγκας και στέλνει ειδοποίηση σε όλους. Γίνεται μία φορά τη σεζόν.</p><button data-act="cupDraw">Κλήρωση Κυπέλλου</button>`}</section>`}
{const base=vAdmin;vAdmin=function(){const h=base.apply(this,arguments);if(!S.owner)return h;const c=cupAdminHTML(),at='<section class="card"><h2>Οικονομία τριών σεζόν</h2>';return !c?h:h.includes(at)?h.replace(at,c+at):h+c}}
Object.assign(A,{
  cupGo(){S.mtab='cup';goHash('#matches');render(true);setTimeout(()=>$('#cupSec')?.scrollIntoView({behavior:'smooth',block:'start'}),60)},
  async cupDraw(){if(!confirm('Κλήρωση Κυπέλλου EFEL για αυτή τη σεζόν; Γίνεται μία φορά και ειδοποιούνται όλοι οι managers.'))return;await w(()=>rpc('efel_admin_cup_draw'),'Η κλήρωση έγινε')},
  async cupReport(id){const hs=$('#ch_'+id)?.value,as=$('#ca_'+id)?.value;if(hs===''||as===''||hs==null||as==null)return toast('Συμπλήρωσε και τα δύο σκορ');
    const t=(S.cup||[]).find(x=>String(x.id)===String(id)),pw=$('#cw_'+id)?.value||'';
    if(+hs===+as&&!pw)return toast('Ισόπαλο σκορ: διάλεξε ποια ομάδα πέρασε στα πέναλτι.');
    const file=$('#cp_'+id)?.files?.[0];if(!file&&!t?.proof_url)return toast('Ανέβασε πρώτα το screenshot του τελικού σκορ (📷). Χωρίς αυτό η δήλωση δεν γίνεται δεκτή.');
    await w(async()=>{const proof=await uploadProof(file,'c'+id);await rpc('efel_cup_report',{p_tie:+id,p_hg:+hs,p_ag:+as,p_pens:+hs===+as?+pw:null,p_proof:proof})},'Το σκορ και το screenshot στάλθηκαν στον αντίπαλο')},
  async cupConfirm(id){await w(()=>rpc('efel_cup_confirm',{p_tie:+id}),'Ο αγώνας Κυπέλλου επιβεβαιώθηκε')},
  async cupDispute(id){await w(()=>rpc('efel_cup_dispute',{p_tie:+id}),'Καταγράφηκε η διαφωνία. Δηλώστε ξανά το σωστό σκορ')},
  cupAdmin(id){const t=(S.cup||[]).find(x=>String(x.id)===String(id));if(!t)return;
    openM(`<div class="box"><div class="bh">Ορισμός σκορ<small>${CUP_R1[t.round]} Κυπέλλου</small></div><p class="small">${tname(t.home)} – ${tname(t.away)}. Το σκορ μπαίνει ως απόφαση διοργάνωσης και ο νικητής προκρίνεται αμέσως.</p>
      <div class="row" style="align-items:center;gap:8px">${stepper('cah_'+t.id,'Γκολ γηπεδούχου')}<span class="sep">-</span>${stepper('caa_'+t.id,'Γκολ φιλοξενούμενου')}</div>
      <select id="caw_${t.id}" class="cup-pens" style="margin-top:10px" aria-label="Ποια ομάδα πέρασε, αν ο αγώνας κρίθηκε στα πέναλτι"><option value="">Αν πήγε στα πέναλτι: ποιος πέρασε;</option><option value="${esc(t.home)}">${tname(t.home)}</option><option value="${esc(t.away)}">${tname(t.away)}</option></select>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="ghost" data-act="closeM">Άκυρο</button><button data-act="cupAdminGo" data-id="${t.id}">Καταχώριση</button></div></div>`)},
  async cupAdminGo(id){const h=$('#cah_'+id)?.value,a=$('#caa_'+id)?.value,pw=$('#caw_'+id)?.value||'';if(h===''||a===''||h==null||a==null)return toast('Συμπλήρωσε και τα δύο σκορ');
    if(+h===+a&&!pw)return toast('Ισόπαλο σκορ: διάλεξε ποια ομάδα πέρασε στα πέναλτι.');
    if(await w(()=>rpc('efel_admin_cup_set',{p_tie:+id,p_hg:+h,p_ag:+a,p_pens:+h===+a?+pw:null}),'Καταχωρήθηκε'))closeM()},
  async cupReopen(id){if(!confirm('Ο αγώνας ανοίγει ξανά: τα πριμ επιστρέφουν και ο νικητής βγαίνει από τον επόμενο γύρο. Συνέχεια;'))return;await w(()=>rpc('efel_admin_cup_reopen',{p_tie:+id}),'Ο αγώνας άνοιξε ξανά')}
});
/* Τροπαιοθήκη: τρόπαια και ρεκόρ καριέρας κάθε manager, από όλες τις σεζόν */
const TROPHY={champion:['🏆','Πρωτάθλημα'],cup:['🥇','Κύπελλο EFEL'],golden_ball:['⚽','Χρυσή Μπάλα'],runner_up:['🥈','2η θέση'],cup_finalist:['🥈','Φιναλίστ Κυπέλλου'],most_played:['🔥','Πιο δραστήριος'],board:['🎯','Στόχος διοίκησης']};
function recLine(r){const opp=r.opp!=null?tname(sid(r.opp)):'',where=r.comp==='cup'?'Κύπελλο':'πρωτάθλημα',ssn=r.season?`, σεζόν ${r.season}`:'';
  switch(r.kind){
    case 'biggest_win':return `⚽ Μεγαλύτερη νίκη: <b>${r.f}-${r.a}</b> με ${opp} (${where}${ssn})`;
    case 'most_goals':return `🎯 Περισσότερα γκολ σε αγώνα: <b>${r.f}</b> (${r.f}-${r.a} με ${opp}${ssn})`;
    case 'win_streak':return `🔥 Σερί νικών: <b>${r.value}</b>`;
    case 'unbeaten':return `🛡️ Αήττητο σερί: <b>${r.value} αγώνες</b>`;
    case 'best_season':return `📊 Καλύτερη σεζόν: <b>${r.position}η θέση</b>, ${r.value} β. (σεζόν ${r.season})`;
    case 'record_signing':return `💰 Ακριβότερη αγορά: ${plink(spid(r.player))} · <b>${exactMoney(r.value)}</b>`;
    case 'record_sale':return `💸 Ακριβότερη πώληση: ${plink(spid(r.player))} · <b>${exactMoney(r.value)}</b>`;
    default:return ''}}
function cabinetHTML(uid){const c=S.cab?.[uid];if(!c)return '';const T=c.trophies||[],R=(c.records||[]).map(recLine).filter(Boolean),k=c.career||{};
  return `<div class="cab"><div class="small muted cab-h">Τροπαιοθήκη</div>
    ${T.length?`<div class="cab-t">${T.map(t=>{const d=TROPHY[t.kind]||['🏅',t.kind];return `<span class="cab-trophy k-${esc(t.kind)}" title="${esc(d[1])} · σεζόν ${t.season}${team(sid(t.club))?' · '+tname(sid(t.club)):''}"><i>${d[0]}</i><b>${esc(d[1])}</b><small>Σεζόν ${t.season}</small></span>`}).join('')}</div>`:'<p class="small muted cab-empty">Κανένα τρόπαιο ακόμα. Η πρώτη σεζόν γράφεται τώρα.</p>'}
    ${R.length?`<div class="small muted cab-h">Ρεκόρ καριέρας (όλες οι σεζόν)</div>${R.map(x=>`<div class="hli">${x}</div>`).join('')}`:''}
    ${k.n?`<p class="small muted cab-car">Καριέρα: ${k.n} αγώνες · ${k.w}-${k.d}-${k.l} · γκολ ${k.gf}:${k.ga} (πρωτάθλημα και Κύπελλο)</p>`:''}</div>`}
/* Η ομάδα μου: ποιοι παίκτες είναι σε φόρμα (οι βασικοί είναι στο γήπεδο, όχι στη λίστα) */
{const base=squadBench;squadBench=function(mt){const h=base.apply(this,arguments),L=(S.form||[]).filter(f=>mt&&String(f.club_id)===String(mt.id).replace(/^s/,'')&&f.pct>0).sort((a,b)=>b.pct-a.pct);if(!L.length)return h;
  const line=`<div class="form-list small"><b>🔥 Σε φόρμα</b> ${L.map(f=>`<button class="lnk" data-act="pinfo" data-id="${esc(spid(f.player_id))}">${esc(pl(spid(f.player_id)).name)} +${f.pct}%</button>`).join(' · ')}<span class="muted"> · οι αυτόματοι σύλλογοι πληρώνουν παραπάνω για αυτούς</span></div>`,at='<div class="sqh"><b>Αναπληρωματικοί</b>';
  return h.includes(at)?h.replace(at,line+at):h+line}}
{const base=mgrCard;mgrCard=function(uid){const h=base.apply(this,arguments),x=cabinetHTML(uid);return x?h.replace(/<\/div>\s*$/,x+'</div>'):h}}
function fameCupHTML(){const W=(S.cupAll||[]).filter(t=>t.round===3&&t.status==='final'&&t.winner).sort((a,b)=>b.season_no-a.season_no);
  const sec=(t,body,empty)=>`<section class="card fame-sec"><h2>${t}</h2>${body||`<p class="small muted">${empty}</p>`}</section>`;
  const cups=S.cupOK?sec('🥇 Κυπελλούχοι',W.map(t=>{const l=t.winner===t.home?t.away:t.home;return `<div class="fame-row">${crest(team(t.winner),34)}<div><b>Σεζόν ${t.season_no}</b> · ${tlink(t.winner)}<small>Τελικός ${t.hg}-${t.ag} με ${tname(l)}${t.hg===t.ag?' (στα πέναλτι)':''}</small></div></div>`}).join(''),'Το πρώτο Κύπελλο δεν έχει κριθεί ακόμα.'):'';
  const LAB={biggest_win:'Μεγαλύτερη νίκη',most_goals:'Περισσότερα γκολ σε αγώνα',win_streak:'Σερί νικών',unbeaten:'Αήττητο σερί',record_signing:'Ακριβότερη αγορά',record_sale:'Ακριβότερη πώληση'};
  const best={};for(const [uid,c] of Object.entries(S.cab||{}))for(const r of c.records||[]){if(!LAB[r.kind])continue;const b=best[r.kind];if(!b||r.value>b.r.value||(r.value===b.r.value&&(r.f||0)>(b.r.f||0)))best[r.kind]={uid,r}}
  const val=r=>r.kind==='biggest_win'?`${r.f}-${r.a} με ${tname(sid(r.opp))}`:r.kind==='most_goals'?`${r.f} γκολ (${r.f}-${r.a} με ${tname(sid(r.opp))})`:r.kind==='win_streak'?`${r.value} νίκες`:r.kind==='unbeaten'?`${r.value} αγώνες`:`${esc(pl(spid(r.player)).name)} · ${exactMoney(r.value)}`;
  const rows=Object.keys(LAB).filter(k=>best[k]).map(k=>{const {uid,r}=best[k];return `<div class="fame-row">${avatar(uid,34)}<div><b>${LAB[k]}</b> · ${val(r)}<small><button class="lnk" data-act="mgr" data-id="${esc(uid)}">${esc(S.names[uid]||'Manager')}</button></small></div></div>`}).join('');
  return cups+(Object.keys(S.cab||{}).length?sec('📈 Ρεκόρ της EFEL',rows,'Τα ρεκόρ γράφονται με τους πρώτους αγώνες.'):'')}
{const base=vFame;vFame=function(){const h=base.apply(this,arguments),x=fameCupHTML();if(!x)return h;const at='<section class="card fame-sec"><h2>⚽ Χρυσές Μπάλες</h2>';return h.includes(at)?h.replace(at,x+at):h+x}}
/* efel-prod286 (Billy 10/12): η γραμμή «Παίζεται τώρα» πατιέται και ανοίγει παράθυρο με τον αγώνα: μετάδοση αν υπάρχει,
   οι δύο ομάδες με τους managers και την ενδεκάδα τους, «Έλεγχος ομάδας» και καρτέλα αγώνα. */
Object.assign(A,{liveNow(v){const [raw,pick]=String(v).split('|'),fr=raw[0]==='f',cu=raw[0]==='c',id=fr||cu?raw.slice(1):raw,m=cu?cupLegById(id):fr?(S.friendlies||[]).find(x=>String(x.id)===id):S.allMatches.find(x=>String(x.id)===id);if(!m)return;
  const L=liveOf(cu?'c':fr?'f':'m',m.id),x=L.find(y=>String(y.club_id)===String(pick))||livePrimary(L),e=x?liveEmbed(x.url):null;
  const side=cid=>{const t=team(cid);if(!t)return '';const G=getLU(t),xi=G.xi.filter(Boolean).map(pl).sort((a,b)=>ZORD(b.pos)-ZORD(a.pos)||b.ovr-a.ovr),mg=t.manager?(S.names?.[t.manager]||''):'';
    return `<div class="ln-team"><div class="ln-th">${crest(t,40)}<div><b>${tlink(cid)}</b><small>${mg?esc(mg)+' · ':''}${esc(G.f)}${xi.length?' · Μ.Ο. '+xiAvg(t):''}</small></div></div>
     ${xi.length?`<ol class="ln-xi">${xi.map(p=>`<li><span class="ln-pos">${esc(p.pos)}</span><button class="lnk" data-act="pinfo" data-id="${esc(p.id)}">${esc(p.name)}</button><b>${p.ovr}</b></li>`).join('')}</ol>`:'<p class="small muted">Δεν έχει δηλωμένη ενδεκάδα.</p>'}
     ${(t.roster||[]).length?`<button class="ghost sm" data-act="teamCheck" data-id="${esc(t.id)}">Έλεγχος ομάδας</button>`:''}</div>`};
  const stream=x?`${e?`<div class="live-frame"><iframe src="${esc(e)}" allow="autoplay; fullscreen" allowfullscreen title="Live μετάδοση"></iframe></div>`:'<p class="small muted">Αυτό το κανάλι δεν παίζει μέσα στην εφαρμογή. Άνοιξέ το με το κουμπί.</p>'}
     <div class="row ln-src">${L.length>1?L.map(y=>`<button class="${y===x?'':'ghost '}sm" data-act="liveNow" data-id="${esc(raw+'|'+y.club_id)}">Μετάδοση · ${esc(tname(sid(y.club_id)))}</button>`).join(''):`<small class="muted">Μετάδοση από ${esc(tname(sid(x.club_id)))}</small>`}${httpsURL(x.url)?`<a class="btnlike sm" href="${esc(httpsURL(x.url))}" target="_blank" rel="noopener">Άνοιγμα στο κανάλι</a>`:''}</div>`
    :'<p class="small muted ln-none">Δεν υπάρχει live μετάδοση για αυτόν τον αγώνα.</p>';
  openM(`<div class="box live-view live-now"><div class="bh">${m.status==='final'?`Τελικό ${fr||cu?m.hg+'-'+m.ag:m.hs+'-'+m.as}`:['open','scheduled'].includes(m.status)&&L.some(y=>Date.now()-Date.parse(y.started_at)<30*6e4)?'🔴 Παίζεται τώρα':'Αγώνας'}<small>${fr?'Φιλικό':cu?'Κύπελλο EFEL · '+esc(cupLegLabel(m)):esc(leagueName(m.league_id))+' · '+m.md+'η αγωνιστική'}</small></div>
   ${stream}<div class="ln-teams">${side(m.home)}<div class="ln-vs">VS</div>${side(m.away)}</div>
   <div class="row" style="justify-content:flex-end"><button class="ghost" data-act="liveLog">Όλες οι μεταδόσεις</button>${fr||cu?'':`<button class="ghost" data-act="mcard" data-id="${esc(m.id)}">Καρτέλα αγώνα</button>`}<button data-act="closeM">Κλείσιμο</button></div></div>`)},
 /* efel-prod286 (Billy 10/12): ιστορικό μεταδόσεων με σύνδεσμο. Μία γραμμή ανά μετάδοση, οι πιο πρόσφατες πρώτα. */
 liveLog(){const mt=myTeam(),rows=liveGroups().map(({x,L})=>{const cu=x.cup_leg_id!=null,fr=x.friendly_id!=null||cu,g=cu?cupLegById(x.cup_leg_id):fr?(S.friendlies||[]).find(f=>String(f.id)===String(x.friendly_id)):S.allMatches.find(m=>String(m.id)===String(x.match_id));
    const h=g?team(g.home):null,a=g?team(g.away):null,sc=g&&g.status==='final'?(fr?`${g.hg}-${g.ag}`:`${g.hs}-${g.as}`):'',now=g&&['open','scheduled'].includes(g.status)&&Date.now()-Date.parse(x.started_at)<30*6e4,u=httpsURL(x.url),vx=[x,...L].find(y=>isYT(y.video_url||''))||[x,...L].find(y=>y.video_url),v=httpsURL(vx?.video_url||''),me=mt&&L.find(y=>String(y.club_id)===String(mt.id)),ed=me||(S.owner?vx||x:null),ch=liveCh(x.url),oth=L.filter(y=>y!==x);
    const tm=(t)=>`<span class="lv-tm">${crest(t,36)}<i>${esc(t.name)}</i></span>`,when=`${esc(fmtD(new Date(x.started_at)))} · ${esc(new Date(x.started_at).toLocaleTimeString('el-GR',{hour:'2-digit',minute:'2-digit'}))}`;
    return `<div class="lv-row lv2"><${g?`button type="button" data-act="${fr?'liveNow':'mcard'}" data-id="${esc(cu?'c'+g.id:fr?'f'+g.id:g.id)}" title="${cu?'Άνοιγμα αγώνα Κυπέλλου':fr?'Άνοιγμα φιλικού':'Καρτέλα αγώνα'}"`:'div'} class="lv-what">
      <span class="lv-top"><span class="lv-tag ${cu?'cu':fr?'fr':'lg'}">${cu?'ΚΥΠΕΛΛΟ':fr?'ΦΙΛΙΚΟ':g?`ΠΡΩΤΑΘΛΗΜΑ · ${g.md}η`:'ΑΓΩΝΑΣ'}</span>${now?'<span class="lv-now">🔴 τώρα</span>':''}<span class="lv-date">${when}</span></span>
      ${h&&a?`<span class="lv-match">${tm(h)}<b class="lv-score${sc?'':' none'}">${sc?esc(sc):'–'}</b>${tm(a)}</span>`:'<b>Αγώνας που δεν υπάρχει πια</b>'}
      <small>${g&&cu?esc(cupLegLabel(g))+' · ':g&&!fr?esc(leagueName(g.league_id))+' · ':''}μετάδοση από ${[x,...oth].map(y=>esc(tname(sid(y.club_id)))).join(' και ')}</small>${ch?`<small class="lv-ch">${esc(ch)}</small>`:''}</${g?'button':'div'}>
     <div class="lv-act">${v?`<a class="btnlike sm" href="${esc(v)}" target="_blank" rel="noopener"><span class="lv-ic">▶</span><span>Ολόκληρος<br>ο αγώνας</span></a>`:''}${u?`<a class="${v?'btnlike ghost':'btnlike'} sm" href="${esc(u)}" target="_blank" rel="noopener">Κανάλι</a>`:''}${oth.map(y=>httpsURL(y.url)?`<a class="lv-alt" href="${esc(httpsURL(y.url))}" target="_blank" rel="noopener" title="${esc(liveCh(y.url))}">και στο ${liveSrc(y.url)}</a>`:'').join('')}${ed&&ed.id!=null?`<button class="lnk sm" data-act="liveVideo" data-id="${esc(ed.id)}">${ed.video_url?'Αλλαγή link':'+ Link αγώνα'}</button>`:''}</div></div>`}).join('');
  openM(`<div class="box live-log"><div class="bh">📺 Μεταδόσεις<small>${liveGroups().length} συνολικά</small></div>
   <p class="small muted">Πάτα πάνω στον αγώνα για να ανοίξει η καρτέλα του. «Κανάλι» ανοίγει το κανάλι του manager. Αν έχει βάλει και link για το συγκεκριμένο βίντεο, φαίνεται το «▶ Ολόκληρος ο αγώνας». Το link το βάζει όποιος έκανε τη μετάδοση, όποτε θέλει.</p>
   ${rows||'<p class="small muted">Δεν έχει γίνει ακόμα καμία μετάδοση.</p>'}<div class="row" style="justify-content:flex-end"><button data-act="closeM">Κλείσιμο</button></div></div>`)},
 /* Billy 10/12 22:58: link του συγκεκριμένου βίντεο πάνω στη μετάδοση (live_streams.video_url, efel_live_video) */
 liveVideo(id){const x=(S.lives||[]).find(y=>String(y.id)===String(id));if(!x)return;
  openM(`<div class="box"><div class="bh">Link βίντεο<small>YouTube, Twitch ή Kick</small></div>
   <p class="small muted">Βάλε τον σύνδεσμο του βίντεο αυτού του αγώνα, για να μείνει στο ιστορικό. Άδειο πεδίο σβήνει το link.</p>
   <label>Σύνδεσμος<input id="lvurl" type="url" inputmode="url" maxlength="300" placeholder="https://youtu.be/…" value="${esc(x.video_url||'')}" style="width:100%"></label>
   <div class="row" style="justify-content:flex-end"><button class="ghost" data-act="liveLog">Άκυρο</button><button data-act="liveVideoGo" data-id="${esc(id)}">Αποθήκευση</button></div></div>`)},
 async liveVideoGo(id){const v=($('#lvurl')?.value||'').trim();if(v&&!/^https:\/\/((www|m|clips)\.)?(youtube\.com|youtu\.be|twitch\.tv|kick\.com)\/\S+$/i.test(v))return toast('Βάλε σύνδεσμο https από YouTube, Twitch ή Kick.');
  if(await w(()=>rpc('efel_live_video',{p_id:+id,p_url:v}),v?'Το link αποθηκεύτηκε':'Το link σβήστηκε')){const x=(S.lives||[]).find(y=>String(y.id)===String(id));if(x)x.video_url=v||null;A.liveLog()}}});
/* efel-prod286 (Billy 10/12): η έλλειψη παικτών φαίνεται πάνω στην κάρτα του αγώνα και σταματά τη δήλωση πριν ανέβει το screenshot.
   Η επιβεβαίωση σκορ του αντιπάλου δεν κόβεται (η βάση ελέγχει την 23άδα μόνο στη δήλωση). Ως τώρα ο manager ανέβαζε την εικόνα και μετά έβλεπε το μήνυμα της βάσης, οπότε νόμιζε ότι έφταιγε το screenshot. */
function squadWarnText(mt){const s=squadInfo(mt);if(!s||!s.short||cfg().phase!=='season')return '';
  const how=buyOpen()?'Πάρε παίκτη από την Αγορά και μετά δήλωσε.':'Πάρε παίκτη από τη Λίστα έκτακτης ανάγκης στην Αγορά και μετά δήλωσε.';
  if(s.n<s.need)return `Για αγώνα πρωταθλήματος χρειάζεσαι ${s.need} παίκτες και έχεις ${s.n}. ${how}`;
  const z=s.zones[0];return `Για αγώνα πρωταθλήματος χρειάζεσαι ${z.need} ${GNAME[z.g].toLowerCase()} και έχεις ${z.have}. ${how}`}
function squadWarn(mt){const t=squadWarnText(mt);return t?`<b>Δεν μπορείς να δηλώσεις σκορ πρωταθλήματος.</b> ${esc(t)} Τα φιλικά παίζονται κανονικά.`:''}
/* efel-prod286 (Billy 10/12): οι managers δήλωναν φιλικά ως αγώνες πρωταθλήματος και το ανάποδο, γιατί ήταν όλα σε μία σελίδα.
   Η σελίδα Αγώνες χωρίζεται σε καρτέλες: Πρωτάθλημα, Φιλικά και, όταν υπάρχει κλήρωση, Κύπελλο. Κάθε καρτέλα δείχνει μόνο τα δικά της
   και έχει από πάνω λωρίδα που λέει τι δηλώνεις εκεί. Η επιλογή μένει στο S.mtab· οι σύνδεσμοι gomd/frGo/cupGo ανοίγουν τη σωστή καρτέλα. */
{const base=vMatches;vMatches=function(){const h=base.apply(this,arguments),at='<section class="pnl frs">';if(!h.includes(at))return h;
  const hasCup=h.includes('id="cupSec"'),mt=myTeam(),hl=S.leagues.find(l=>l.kind==='human')?.id;let tab=['league','friendly','cup'].includes(S.mtab)?S.mtab:'league';if(tab==='cup'&&!hasCup)tab='league';
  const n={league:mt?S.allMatches.filter(m=>m.league_id===hl&&(m.home===mt.id||m.away===mt.id)&&m.status==='reported'&&m.by!==mt.id).length:0,
    friendly:mt?(S.friendlies||[]).filter(f=>(f.home===mt.id||f.away===mt.id)&&((f.status==='proposed'&&f.proposed_by!==mt.id)||(f.status==='reported'&&f.reported_by!==mt.id))).length:0,
    cup:mt&&hasCup?cupLegsCur().filter(t=>(t.home===mt.id||t.away===mt.id)&&t.status==='reported'&&t.reported_by!==mt.id).length:0};
  const T=[['league','⚽','Πρωτάθλημα'],['friendly','🤝','Φιλικά']].concat(hasCup?[['cup','🏆','Κύπελλο']]:[]),
    note={league:['Αγώνες πρωταθλήματος','Εδώ δηλώνεις μόνο αγώνες του προγράμματος. Μετράνε στη βαθμολογία, στους σκόρερ και στη φόρμα.'],
      friendly:['Φιλικά','Εδώ δηλώνεις μόνο φιλικά. Θέλουν πρόσκληση που έχει γίνει δεκτή. Δεν μετράνε στη βαθμολογία ούτε στους σκόρερ.'],
      cup:['Κύπελλο EFEL','Εδώ δηλώνεις μόνο αγώνες Κυπέλλου. Μέσα-έξω με σύνολο, χρυσό γκολ στο ισόπαλο σύνολο, τελικός μονός· χωρίς προθεσμίες. Οι σκόρερ μετράνε στη δική τους κατάταξη.']}[tab];
  return `<div class="mtabs" data-mtab="${tab}"><div class="mtabbar" role="tablist" aria-label="Είδος αγώνα">${T.map(([k,ic,lab])=>`<button type="button" role="tab" aria-selected="${k===tab}" class="mtab mtab-${k}${k===tab?' on':''}" data-act="mtab" data-id="${k}"><i aria-hidden="true">${ic}</i>${lab}${n[k]?`<b class="mtab-n" title="Περιμένουν εσένα">${n[k]}</b>`:''}</button>`).join('')}</div>
   <div class="mtab-note mtab-note-${tab}"><b>${note[0]}</b><span>${note[1]}</span></div><div class="mtab-live"><button type="button" class="ghost sm" data-act="liveLog">📺 Μεταδόσεις${liveGroups().length?' · '+liveGroups().length:''}</button></div>${h}</div>`}}
Object.assign(A,{mtab(v){S.mtab=v;render(true)}});
/* efel-prod286 (Billy 10/12 23:53: «έχουν παιχτεί αλλά παραμένουν live»): η σελίδα δεν ξέρει πότε τελειώνει ένας αγώνας, το μαντεύει.
   Αγώνας με δηλωμένο σκορ (ακόμα κι αν περιμένει επιβεβαίωση) έχει παιχτεί και δεν φαίνεται. Οι υπόλοιποι φαίνονται για λίγο:
   μετάδοση = 30 λεπτά από την έναρξή της, κλεισμένη ώρα = από 5 λεπτά πριν έως 30 λεπτά μετά (Billy 10/12 23:57: «60 είναι πολλά, κάνε το 30»). */
function liveNowItems(){const now=Date.now(),fresh=(k,id)=>liveOf(k,id).some(x=>now-Date.parse(x.started_at)<30*6e4),nm=id=>{const t=team(id);return t?.name||''},
    at=t=>t&&now>Date.parse(t)-5*6e4&&now<Date.parse(t)+30*6e4;
  const M=S.allMatches.filter(m=>m.status==='open'&&(fresh('m',m.id)||at(m.tagreed))).map(m=>({id:String(m.id),fr:false,on:fresh('m',m.id),c:[String(m.home),String(m.away)],t:Math.max(Date.parse(m.tagreed)||0,...liveOf('m',m.id).map(x=>Date.parse(x.started_at))),h:nm(m.home),a:nm(m.away),sub:`${leagueName(m.league_id)} · ${m.md}η αγωνιστική`}));
  const F=(S.friendlies||[]).filter(f=>['scheduled','reported','disputed'].includes(f.status)&&fresh('f',f.id)).map(f=>({id:'f'+f.id,fr:true,on:true,c:[String(f.home),String(f.away)],t:Math.max(0,...liveOf('f',f.id).map(x=>Date.parse(x.started_at))),h:nm(f.home),a:nm(f.away),sub:'Φιλικό'}));
  const C=(S.cup?.length?cupLegsCur():[]).filter(l=>['open','reported','disputed'].includes(l.status)&&fresh('c',l.id)).map(l=>({id:'c'+l.id,fr:true,cup:true,on:true,c:[String(l.home),String(l.away)],t:Math.max(0,...liveOf('c',l.id).map(x=>Date.parse(x.started_at))),h:nm(l.home),a:nm(l.away),sub:`Κύπελλο · ${cupLegLabel(l)}`}));
  /* ένας σύλλογος δεν παίζει δύο αγώνες μαζί: κρατάμε τον αγώνα με μετάδοση, αλλιώς αυτόν που ξεκίνησε πιο πρόσφατα (Billy 11/12 00:08) */
  const busy=new Set();return M.concat(F,C).sort((x,y)=>y.on-x.on||y.t-x.t).filter(x=>{if(x.c.some(c=>busy.has(c)))return false;x.c.forEach(c=>busy.add(c));return true})}
Object.assign(A,{liveList(){const L=liveNowItems();
  openM(`<div class="box live-list"><div class="bh">Παίζονται τώρα<small>${L.length} ${L.length===1?'αγώνας':'αγώνες'}</small></div>
   ${L.map(x=>`<button type="button" class="ll-row${x.on?' on':''}" data-act="liveNow" data-id="${esc(x.id)}"><span class="ll-b">${x.on?'🔴 LIVE':'Σε εξέλιξη'}</span><span class="ll-t"><b>${esc(x.h)} – ${esc(x.a)}</b><small>${esc(x.sub)}</small></span><span class="ll-go">›</span></button>`).join('')||'<p class="small muted">Δεν παίζεται κάτι αυτή τη στιγμή.</p>'}
   <div class="row" style="justify-content:flex-end"><button class="ghost" data-act="liveLog">📺 Όλες οι μεταδόσεις</button><button data-act="closeM">Κλείσιμο</button></div></div>`)}});
/* efel-prod288 (Billy 11/12): Highlights αγώνων. Τα βίντεο μένουν στο YouTube· η λίγκα κρατά τον σύνδεσμο (πίνακας highlights, τα βάζει η διοργάνωση).
   Αρχική: μία λεπτή γραμμή με το πιο πρόσφατο. Καρτέλα αγώνα: κουμπί «▶ Highlights». Αγώνες: κουμπί «🎬 Highlights» με όλη τη λίστα. */
function hlOf(kind,id){return (S.hls||[]).filter(h=>String(kind==='f'?h.friendly_id:h.match_id)===String(id)&&(kind==='f'?h.friendly_id:h.match_id)!=null)}
function hlRow(){const h=(S.hls||[])[0];/* efel-prod330 (Billy 13/12): η λωρίδα δείχνει νέο highlight μόνο για 24 ώρες· μετά μένει στη λίστα */if(!h||Date.now()-new Date(h.created_at).getTime()>864e5)return '';const n=(S.hls||[]).length;
  return `<div class="hl-row"><button type="button" class="hl-btn" data-act="hlPlay" data-id="${esc(h.id)}"><span class="hl-ic">🎬</span><span class="hl-tx"><small>HIGHLIGHTS</small><b>${esc(h.title)}</b></span><span class="hl-go">▶</span></button>${n>1?`<button type="button" class="hl-all" data-act="hlList" title="Όλα τα highlights">+${n-1}</button>`:''}</div>`}
{const base=kickoffBanner;kickoffBanner=function(){return base.apply(this,arguments)+hlRow()}}
Object.assign(A,{hlPlay(id){const h=(S.hls||[]).find(x=>String(x.id)===String(id));if(!h)return;const e=liveEmbed(h.url),u=httpsURL(h.url);
  openM(`<div class="box live-view hl-view"><div class="bh">🎬 Highlights<small>${esc(fmtD(new Date(h.created_at)))}</small></div><h3 class="hl-title">${esc(h.title)}</h3>
   ${e?`<div class="live-frame"><iframe src="${esc(e)}" allow="autoplay; fullscreen" allowfullscreen title="Highlights"></iframe></div>`:'<p class="small muted">Το βίντεο δεν παίζει μέσα στην εφαρμογή. Άνοιξέ το στο YouTube.</p>'}
   <div class="row" style="justify-content:flex-end;flex-wrap:wrap">${S.owner?`<button class="warn sm" data-act="hlDel" data-id="${esc(h.id)}">Σβήσιμο</button>`:''}${u?`<a class="btnlike ghost sm" href="${esc(u)}" target="_blank" rel="noopener">Άνοιγμα στο YouTube</a>`:''}${h.match_id!=null?`<button class="ghost" data-act="mcard" data-id="${esc(h.match_id)}">Καρτέλα αγώνα</button>`:''}<button class="ghost" data-act="hlList">Όλα τα highlights</button><button data-act="closeM">Κλείσιμο</button></div></div>`)},
 hlList(){const L=S.hls||[];
  /* efel-prod303 (Billy 13/12): η λίστα highlights όπως οι Μεταδόσεις: ετικέτα, σήματα, σκορ */
  const row=x=>{const fr=x.friendly_id!=null,g=fr?(S.friendlies||[]).find(f=>String(f.id)===String(x.friendly_id)):x.match_id!=null?S.allMatches.find(m=>String(m.id)===String(x.match_id)):null;
    const hm=g?team(g.home):null,aw=g?team(g.away):null,sc=g&&g.status==='final'?(fr?`${g.hg}-${g.ag}`:`${g.hs}-${g.as}`):'',tm=t=>`<span class="lv-tm">${crest(t,36)}<i>${esc(t.name)}</i></span>`,when=esc(fmtD(new Date(x.created_at)));
    return `<div class="lv-row lv2"><button type="button" class="lv-what" data-act="hlPlay" data-id="${esc(x.id)}">
      <span class="lv-top"><span class="lv-tag ${fr?'fr':g?'lg':'hlv'}">${fr?'ΦΙΛΙΚΟ':g?`ΠΡΩΤΑΘΛΗΜΑ · ${g.md}η`:'ΒΙΝΤΕΟ ΛΙΓΚΑΣ'}</span><span class="lv-date">${when}</span></span>
      ${hm&&aw?`<span class="lv-match">${tm(hm)}<b class="lv-score${sc?'':' none'}">${sc?esc(sc):'–'}</b>${tm(aw)}</span>`:`<b class="hl-solo">${esc(x.title)}</b>`}
      ${g&&!fr?`<small>${esc(leagueName(g.league_id))}</small>`:''}</button>
     <div class="lv-act"><button class="btnlike sm" data-act="hlPlay" data-id="${esc(x.id)}"><span class="lv-ic">▶</span><span>Δες τα<br>highlights</span></button></div></div>`};
  openM(`<div class="box live-log hl-list"><div class="bh">🎬 Highlights<small>${L.length} συνολικά</small></div>
   <p class="small muted">Πάτα πάνω στον αγώνα ή στο κουμπί για να παίξει το βίντεο.</p>
   ${L.length?L.map(row).join(''):'<p class="small muted">Δεν έχει ανέβει ακόμα βίντεο.</p>'}
   <div class="row" style="justify-content:flex-end">${S.owner?'<button class="ghost" data-act="hlNew">+ Νέο highlight</button>':''}<button data-act="closeM">Κλείσιμο</button></div></div>`)},
 hlNew(v){const [k,id]=String(v||'').split(':'),m=k==='m'?S.allMatches.find(x=>String(x.id)===id):null;if(!S.owner)return;
  openM(`<div class="box"><div class="bh">🎬 Νέο highlight${m?`<small>${esc(tname(m.home))} – ${esc(tname(m.away))}</small>`:''}</div>
   <label class="small">Σύνδεσμος YouTube<input id="hlurl" type="url" inputmode="url" placeholder="https://youtu.be/…" maxlength="300" autocomplete="off"></label>
   <label class="small" style="margin-top:8px;display:block">Τίτλος${m?' (άδειο = ομάδες και σκορ)':''}<input id="hltitle" type="text" maxlength="120" autocomplete="off"></label>
   <p class="small muted">Μόλις το αποθηκεύσεις, ειδοποιούνται όλοι οι managers.</p>
   <div class="row" style="justify-content:flex-end"><button class="ghost" data-act="${m?'mcard':'hlList'}" ${m?`data-id="${esc(m.id)}"`:''}>Άκυρο</button><button data-act="hlSave" data-id="${esc(v||'')}">Αποθήκευση</button></div></div>`)},
 async hlSave(v){const [k,id]=String(v||'').split(':'),u=($('#hlurl')?.value||'').trim(),t=($('#hltitle')?.value||'').trim();
  if(!/^https:\/\/((www|m)\.)?(youtube\.com|youtu\.be)\/\S+$/i.test(u)){toast('Βάλε σύνδεσμο https από YouTube.');return}
  if(k!=='m'&&!t){toast('Γράψε τίτλο.');return}
  if(await w(()=>rpc('efel_highlight_add',{p_url:u,p_title:t||null,p_match:k==='m'?+id:null,p_friendly:null}),'Το highlight ανέβηκε'))A.hlList()},
 async hlDel(id){if(!S.owner)return;if(await w(()=>rpc('efel_highlight_del',{p_id:+id}),'Το highlight σβήστηκε'))A.hlList()}});
{const base=matchHTML;matchHTML=function(id){const h=base.apply(this,arguments);if(!h)return h;const L=hlOf('m',id),x=(L.length||S.owner)?`<div class="row hl-mrow" style="justify-content:center;margin-top:10px;flex-wrap:wrap">${L.map(y=>`<button class="hl-play" data-act="hlPlay" data-id="${esc(y.id)}">▶ Highlights</button>`).join('')}${S.owner?`<button class="ghost sm" data-act="hlNew" data-id="m:${esc(id)}">+ Highlight</button>`:''}</div>`:'';
  return x?h.replace(/<\/div>\s*$/,x+'</div>'):h}}
{const base=vMatches;vMatches=function(){const h=base.apply(this,arguments),n=(S.hls||[]).length,at='<div class="mtab-live">';return (n||S.owner)&&h.includes(at)?h.replace(at,at+`<button type="button" class="ghost sm" data-act="hlList">🎬 Highlights${n?' · '+n:''}</button>`):h}}

/* efel-prod297 (Billy 11/12 14:46): (1) βελάκι «πίσω» σε κάθε παράθυρο που άνοιξε μέσα από άλλο, δίπλα στο ×.
   (2) Στην καρτέλα παίκτη, πάτημα στον κύκλο του προσώπου δείχνει τα φόντα που έχει ο παίκτης, σκέτα, με εξήγηση·
   το «?» εκεί ανοίγει όλα τα φόντα και πώς κερδίζεται το καθένα. */
A.backM=function(){if(mStack.length)history.back();else closeM()};
new MutationObserver(()=>{const b=$('#mback');if(b)b.hidden=!mStack.length||$('#ov').hidden}).observe($('#mb'),{childList:true});
const BG_INFO={coin:['Φλουρί 2027','Ο σύλλογός του βρήκε το φλουρί στη βασιλόπιτα της EFEL και του χάρισε το χρυσό φόντο της σεζόν.'],
 xmas:['Χριστούγεννα','Το χριστουγεννιάτικο δώρο της διοργάνωσης: ο σύλλογός του τον διάλεξε για το γιορτινό φόντο της σεζόν.'],
 golden_ball:['Χρυσή Μπάλα','Πήρε τη Χρυσή Μπάλα την προηγούμενη σεζόν.'],
 boot:['Χρυσό Παπούτσι','Είναι ο πρώτος σκόρερ του πρωταθλήματος αυτή τη στιγμή.'],
 glove:['Χρυσό Γάντι','Ο τερματοφύλακας με τους περισσότερους αγώνες χωρίς γκολ παθητικό.'],
 wall:['Τείχος','Βασικός αμυντικός της ομάδας με τα λιγότερα γκολ παθητικό ανά αγώνα.'],
 maestro:['Μαέστρος','Ο μέσος με τους περισσότερους πόντους στη σεζόν, από νίκες και καλή δουλειά στον ρόλο του.'],
 transfer:['Μεταγραφή της χρονιάς','Η ακριβότερη μεταγραφή ελεύθερου με διεκδίκηση της σεζόν.'],
 legend:['Club Legend','Ο σύλλογός του τον έχει ανακηρύξει θρύλο.'],
 form:['Σε φόρμα','Φόρμα +15% και πάνω στους τελευταίους 5 αγώνες πρωταθλήματος, ή γκολ σε 3 συνεχόμενους αγώνες.'],
 disc:['Ανακάλυψη','Μπήκε στη λίγκα ως ανακάλυψη ενός συλλόγου.']};
function bgDisc(k,sz,hot){return `<span class="fdisc bgk-${k}${hot?' hotfx':''} bg-plain" style="width:${sz}px;height:${sz}px"></span>`}
function playerBgs(p,o){const id=String(p.id).replace(/^s/,''),cid=o?String(o.id).replace(/^s/,''):null,mine=(S.badges||[]).filter(b=>String(b.player_id)===id&&(!cid||String(b.club_id)===cid)),has=k=>mine.some(b=>b.badge===k),f=formOf(p.id),hot=has('streak')||(f&&f.pct>=(+cfg().badgeFormPct||15));
  const L=FACE_BADGES.map(x=>x[0]).filter(k=>k==='form'?hot:k==='legend'?!!(o&&isLegend(p.id,o.id)):k==='disc'?!!S.disc?.[p.id]:has(k));
  return {L,hot,ft:hot?(has('streak')?'Γκολ σε 3 συνεχόμενους αγώνες':`Φόρμα +${f.pct}%`):''}}
Object.assign(A,{faceBg(pid){const p=pl(pid);if(!p)return;const o=ownerOf(pid),{L,hot,ft}=playerBgs(p,o),shown=faceBadge(p,o),others=L.filter(k=>k!=='form');
  const row=k=>`<div class="bgi-row">${bgDisc(k,84)}<div><b>${esc(BG_INFO[k][0])}</b>${k==='form'&&ft?`<span class="bgi-now">${esc(ft)}</span>`:''}<p>${esc(BG_INFO[k][1])}</p></div></div>`;
  openM(`<div class="box bgi"><div class="bh">Φόντα παίκτη<small>${esc(p.name)}</small></div>
   <div class="bgi-top"><div><b>${esc(p.name)}</b><p class="small muted">${L.length?(L.length>1?`Έχει ${L.length} φόντα. Στην κάρτα φαίνεται ${shown&&shown.k!=='form'?'το «'+esc(BG_INFO[shown.k][0])+'»':'η φόρμα'}${hot&&others.length?' με φωτιά γύρω γύρω, γιατί είναι και σε φόρμα':''}.`:'Έχει ένα φόντο.'):'Δεν έχει ειδικό φόντο αυτή τη στιγμή.'}</p></div><button type="button" class="bgi-q" data-act="faceBgAll" aria-label="Όλα τα φόντα και τι σημαίνουν" title="Όλα τα φόντα">?</button></div>
   ${L.length?L.map(row).join(''):'<p class="small muted">Τα φόντα κερδίζονται με διακρίσεις μέσα στη σεζόν. Πάτα το «?» για να δεις ποια υπάρχουν και πώς τα παίρνει ένας παίκτης.</p>'}
   <div class="row" style="justify-content:flex-end"><button class="ghost" data-act="faceBgAll">Όλα τα φόντα</button><button data-act="backM">Πίσω</button></div></div>`)},
 faceBgAll(){const order=FACE_BADGES.map(x=>x[0]).filter(k=>k!=='form').concat('form');
  openM(`<div class="box bgi"><div class="bh">Όλα τα φόντα<small>τι σημαίνει το καθένα</small></div>
   <p class="small muted">Το φόντο στον κύκλο του προσώπου δείχνει μια διάκριση του παίκτη. Εμφανίζεται στην κάρτα EFEL και σε όλες τις λίστες.</p>
   ${order.map(k=>`<div class="bgi-row">${bgDisc(k,72)}<div><b>${esc(BG_INFO[k][0])}</b><p>${esc(BG_INFO[k][1])}</p></div></div>`).join('')}
   <div class="bgi-row">${bgDisc('boot',72,true)}<div><b>Διάκριση και φόρμα μαζί</b><p>Όποιος έχει διάκριση και είναι και σε φόρμα κρατά το φόντο της διάκρισης, με φωτιά γύρω γύρω. Στο παράδειγμα: Χρυσό Παπούτσι σε φόρμα.</p></div></div>
   <p class="small muted">Αν ένας παίκτης έχει πάνω από μία διάκριση, στην κάρτα φαίνεται η πρώτη με τη σειρά που βλέπεις εδώ. Πάτα τον κύκλο του στην καρτέλα του για να τις δεις όλες.</p>
   <div class="row" style="justify-content:flex-end"><button data-act="backM">Πίσω</button></div></div>`)}});
{const base=playerHTML;playerHTML=function(pid){const h=base.apply(this,arguments);return h?h.replace('<div class="box player-detail">',`<div class="box player-detail" data-pp="${esc(pid)}">`):h}}
document.addEventListener('click',e=>{const f=e.target.closest?.('#mb [data-pp] .e5d-face, #mb [data-pp] .fdisc');if(!f||e.target.closest('[data-act]'))return;const pp=f.closest('[data-pp]');if(pp)A.faceBg(pp.dataset.pp)});

/* efel-prod299 (ιδέα Πέτρου, απόφαση Billy 11/12): Ομάδα του Α΄ γύρου και Ομάδα της Σεζόν. Πίνακας best_xi (85), 4-3-3, αυτόματα από τα νούμερα.
   Παρουσίαση: παράθυρο με σκούρο γήπεδο και τις 11 κάρτες EFEL που «πέφτουν» μία μία, με το νούμερο που έφερε τον καθένα.
   Αρχική: λεπτή γραμμή για 10 μέρες. Hall of Fame: μόνιμη λίστα. Κάρτα: φόντα xi_season / xi_half. */
FACE_BADGES.splice(1,0,['xi_season','Ομάδα της Σεζόν']);FACE_BADGES.splice(FACE_BADGES.findIndex(x=>x[0]==='legend'),0,['xi_half','Ομάδα του Α΄ γύρου']);
BG_INFO.xi_season=['Ομάδα της Σεζόν','Μπήκε στην καλύτερη ενδεκάδα της προηγούμενης σεζόν. Το κρατά όλη την επόμενη.'];
BG_INFO.xi_half=['Ομάδα του Α΄ γύρου','Μπήκε στην καλύτερη ενδεκάδα του Α΄ γύρου. Το κρατά ως το τέλος της σεζόν.'];
const BX_T={half:'Ομάδα του Α΄ γύρου',season:'Ομάδα της Σεζόν'};
function bxSets(){const m={};(S.bxi||[]).forEach(r=>{const k=r.kind+'|'+r.season_no;(m[k]=m[k]||[]).push(r)});return Object.entries(m).map(([k,L])=>({k,kind:L[0].kind,season:L[0].season_no,at:L[0].created_at,L})).sort((a,b)=>b.season-a.season||(a.kind==='season'?-1:1))}
function bxStat(r){const st=r.stats||{},g=+st.goals||0,cs=+st.cs||0,w=+st.wins||0;
  return r.zone==='GK'?`🧤 ${cs}`:r.zone==='FWD'?`⚽ ${g}`:r.zone==='DEF'?(g?`🧤 ${cs} · ⚽ ${g}`:`🧤 ${cs}`):(g?`🏆 ${w} · ⚽ ${g}`:`🏆 ${w}`)}
/* efel-prod363 (Billy 21/12): η Ομάδα του Α΄ γύρου φεύγει από την Αρχική· μένει στο Hall of Fame («⭐ Ενδεκάδες»). Στην Αρχική μόνο η Ομάδα της Σεζόν, για 10 μέρες */
function bxRow(){const x=bxSets().find(s=>s.kind==='season'&&Date.now()-Date.parse(s.at)<10*864e5);if(!x)return '';
  return `<div class="hl-row bx-row"><button type="button" class="hl-btn" data-act="bestXI" data-id="${esc(x.k)}"><span class="hl-ic">⭐</span><span class="hl-tx"><small>${x.kind==='half'?'ΜΟΛΙΣ ΒΓΗΚΕ':'ΤΕΛΟΣ ΣΕΖΟΝ'}</small><b>${BX_T[x.kind]} · σεζόν ${esc(x.season)}</b></span><span class="hl-go">▶</span></button></div>`}
{const base=kickoffBanner;kickoffBanner=function(){return base.apply(this,arguments)+bxRow()}}
function bxHTML(kind,season,L,preview){const F=FORM['4-3-3'],by=z=>L.filter(r=>r.zone===z).sort((a,b)=>a.slot-b.slot),ord=(A2,pref)=>A2.slice().sort((a,b)=>pref(pl(spid(a.player_id))?.pos||'')-pref(pl(spid(b.player_id))?.pos||''));
  const D=ord(by('DEF'),q=>q==='LB'?0:q==='RB'?3:1),M=ord(by('MID'),q=>q==='DMF'?1:q==='AMF'?1:q==='LMF'?0:q==='RMF'?2:1),Fw=ord(by('FWD'),q=>q==='LWF'?0:q==='RWF'?2:q==='CF'?1:1),rows=[...by('GK'),...D,...M,...Fw];
  const w=window.matchMedia?.('(max-width:560px)').matches?60:80,clubs={},ROW={GK:85,DEF:62,MID:39,FWD:16},arc={DEF:[3,-2,-2,3],MID:[-2,2,-2],FWD:[2,-2,2],GK:[0]},cnt={};rows.forEach(r=>clubs[r.club_id]=(clubs[r.club_id]||0)+1);
  return `<div class="box bx bx-${kind}"><div class="bx-head"><span class="bx-star">⭐</span><div><small>EFEL PREMIER · ΣΕΖΟΝ ${esc(season)}${preview?' · ΠΡΟΕΠΙΣΚΟΠΗΣΗ':''}</small><h2>${BX_T[kind]}</h2></div></div>
   <div class="pitch faces cards bx-pitch">${rows.map((r,i)=>{const sp=spid(r.player_id),p=pl(sp),[pos,x]=F[i]||F[0],j=cnt[r.zone]=(cnt[r.zone]??-1)+1,y=ROW[r.zone]+((arc[r.zone]||[])[j]||0);if(!p)return '';
     return `<button class="pcs bx-c" style="left:${x}%;top:${y}%;--d:${(i*0.11).toFixed(2)}s" data-act="pinfo" data-id="${esc(sp)}" title="${esc(p.name)}">${pitchCard(p,p.pos,w).replace(/<b class="pc-pos[^]*?<\/b>/,'')}<b class="bx-stat">${esc(bxStat(r))}</b></button>`}).join('')}</div>
   <div class="bx-clubs">${Object.entries(clubs).sort((a,b)=>b[1]-a[1]).map(([c,n])=>{const t=team(sid(c));return t?`<span>${crest(t,26)}<b>${n}</b></span>`:''}).join('')}</div>
   <p class="small bx-leg"><span>🧤 αγώνες χωρίς γκολ παθητικό</span><span>🏆 νίκες ως βασικός</span><span>⚽ γκολ</span></p>
   <p class="small muted bx-how">Η ενδεκάδα βγαίνει αυτόματα από τα νούμερα του πρωταθλήματος: αγώνες χωρίς γκολ παθητικό για τερματοφύλακα και άμυνα, πόντοι μέσου για τη μεσαία γραμμή, γκολ για την επίθεση. Μετρούν όσοι ήταν βασικοί στους μισούς αγώνες της ομάδας τους, το πολύ 4 από κάθε σύλλογο.</p>
   <div class="row" style="justify-content:flex-end">${S.owner&&preview?`<button class="ghost" data-act="bxAward" data-id="${esc(kind)}">Ανακήρυξη τώρα</button>`:''}<button data-act="closeM">Κλείσιμο</button></div></div>`}
Object.assign(A,{bestXI(k){const x=bxSets().find(s=>s.k===k)||bxSets()[0];if(!x)return toast('Δεν έχει βγει ακόμα ενδεκάδα.');openM(bxHTML(x.kind,x.season,x.L,false))},
 async bxPreview(kind){if(!S.owner)return;try{const L=await rpc('efel_admin_best_xi',{p_kind:kind,p_action:'preview'});if(!L||L.length<11)return toast(`Δεν φτάνουν ακόμα τα στοιχεία: βγαίνουν ${L?L.length:0} από 11 παίκτες.`);openM(bxHTML(kind,cfg().seasonNo||1,L,true))}catch(e){toast(e?.message||'Δεν φορτώθηκε η προεπισκόπηση.')}},
 async bxAward(kind){if(!S.owner)return;if(await w(()=>rpc('efel_admin_best_xi',{p_kind:kind,p_action:'award'}),'Η ενδεκάδα ανακηρύχθηκε'))closeM()}});
{const base=vFame;vFame=function(){const h=base.apply(this,arguments),X=bxSets();
  const sec=`<section class="card fame-sec"><h2>⭐ Ενδεκάδες</h2>${X.length?X.map(x=>`<div class="fame-row"><div><b>${BX_T[x.kind]}</b> · Σεζόν ${esc(x.season)}<small>${x.L.length} παίκτες · ${new Set(x.L.map(r=>r.club_id)).size} σύλλογοι</small></div><button class="sm" data-act="bestXI" data-id="${esc(x.k)}">Δες την</button></div>`).join(''):'<p class="small muted">Η Ομάδα του Α΄ γύρου βγαίνει μόλις κλείσει η 7η αγωνιστική και η Ομάδα της Σεζόν στο τέλος.</p>'}${S.owner?`<div class="row" style="margin-top:8px;flex-wrap:wrap"><button class="ghost sm" data-act="bxPreview" data-id="half">Προεπισκόπηση Α΄ γύρου (μόνο εσύ)</button><button class="ghost sm" data-act="bxPreview" data-id="season">Προεπισκόπηση Σεζόν</button></div>`:''}</section>`;
  return h+sec}}

/* efel-prod302 (Billy 13/12): στην Αρχική, διακριτικά δίπλα δίπλα, τα κουμπιά «Μεταδόσεις» και «Highlights», όπως στους Αγώνες */
function homeMediaBtns(){const nl=liveGroups().length,nh=(S.hls||[]).length;
  return `<div class="mtab-live home-media"><button type="button" class="ghost sm" data-act="liveLog">📺 Μεταδόσεις${nl?' · '+nl:''}</button><button type="button" class="ghost sm" data-act="hlList">🎬 Highlights${nh?' · '+nh:''}</button>${S.me?`<button type="button" class="ghost sm av-today" data-act="availToday">🟢 Διαθέσιμοι σήμερα<span class="av-n"></span></button>`:''}</div>`}
{const base=kickoffBanner;kickoffBanner=function(){if(S.me)queueMicrotask(availTodayCount);return homeMediaBtns()+base.apply(this,arguments)}}
/* efel-prod318 (Billy 13/12): κουμπί «Διαθέσιμοι σήμερα» δίπλα στις Μεταδόσεις και τα Highlights· ανοίγει καρτέλα με τις διαθεσιμότητες
   σήμερα και αύριο (ίδια δεδομένα με το «Ποιος παίζει»). Πάτημα σε σύλλογο → φιλικό, αγώνας ή μήνυμα. */
async function availTodayCount(){const L=document.querySelectorAll('.av-today .av-n');if(!L.length)return;
  let R;try{R=await whoPlaysData()}catch{return}const n=R.lists.today.length+(R.mine.today?1:0);L.forEach(x=>{x.textContent=n?' · '+n:''})}
async function availTodayFill(){const box=$('#avt-body');if(!box)return;
  let R;try{R=await whoPlaysData(true)}catch(e){if(box.isConnected)box.innerHTML=`<p class="who-empty">${esc(e?.message||'Η φόρτωση απέτυχε.')}</p>`;return}
  if(!box.isConnected)return;const mt=myTeam();
  const own=w=>R.mine[w]?`<p class="small muted avt-own">✔ Έχεις δηλώσει για ${w==='today'?'σήμερα':'αύριο'}.</p>`:'';
  box.innerHTML=whoListHTML(R,'today')+own('today')+whoListHTML(R,'tomorrow')+own('tomorrow')
    +(mt?`<div class="row avt-act">${!R.mine.today?`<button class="pbtn" data-act="whoDeclare" data-id="${R.today}">Δήλωσε ότι είσαι διαθέσιμος σήμερα</button>`:''}${!R.mine.tomorrow?`<button class="ghost" data-act="whoDeclare" data-id="${R.tomorrow}">Δήλωση για αύριο</button>`:''}</div>
      <p class="small muted">Πάτα έναν σύλλογο για πρόσκληση σε φιλικό ή για να κανονίσετε τον αγώνα σας. Ή γράψε στον βοηθό: «θα είμαι διαθέσιμος σήμερα 21:00–23:00».</p>`:'')}
Object.assign(A,{availToday(){
  openM(`<div class="box who-plays avt"><div class="bh">🟢 Διαθέσιμοι<small>ώρα Ελλάδας</small></div><div class="who-body" id="avt-body" aria-live="polite"><p class="who-empty">Φόρτωση…</p></div>
    <div class="row" style="justify-content:flex-end"><button class="ghost" data-act="calendarGo">Ημερολόγιο</button><button data-act="closeM">Κλείσιμο</button></div></div>`);
  availTodayFill()},
  calendarGo(){closeM();goHash('#calendar')}});

/* efel-prod303 (Billy 13/12): μετάδοση από κανάλι YouTube → «Ολόκληρος ο αγώνας» συμπληρώνεται μόνο του. Όσο η μετάδοση είναι φρέσκια,
   η σελίδα ανοίγει αθόρυβα έναν κρυφό player του καναλιού, διαβάζει τον κωδικό του βίντεο που μεταδίδεται και τον στέλνει
   (efel_live_autovideo, 88). Ο σύνδεσμος του live μένει ο ίδιος και για το βίντεο μετά το τέλος. */
const YTC={done:new Set(),q:[],busy:false};
function ytChanEmbed(url){try{const u=new URL(url),h=u.hostname.replace(/^www\.|^m\./,''),parts=u.pathname.split('/').filter(Boolean);if(h!=='youtube.com')return null;
  const ch=parts[0]==='channel'&&/^UC[\w-]{22}$/.test(parts[1]||'')?parts[1]:parts[0]?.[0]==='@'?(S.ytch||{})[decodeURIComponent(parts[0]).slice(1).toLowerCase()]:null;return ch||null}catch(e){return null}}
function ytApi(){return window.YT&&window.YT.Player?Promise.resolve(window.YT):new Promise(res=>{const prev=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{try{prev&&prev()}catch(e){}res(window.YT)};
  if(!document.getElementById('yt-api')){const sc=document.createElement('script');sc.id='yt-api';sc.src='https://www.youtube.com/iframe_api';sc.async=true;document.head.appendChild(sc)}})}
async function ytGrab(x){const ch=ytChanEmbed(x.url);if(!ch)return;let YT;try{YT=await Promise.race([ytApi(),new Promise((_,r)=>setTimeout(()=>r(),15000))])}catch(e){return}
  await new Promise(done=>{const box=document.createElement('div'),el=document.createElement('div');box.appendChild(el);box.style.cssText='position:fixed;left:-9999px;top:-9999px;width:2px;height:2px;opacity:0;pointer-events:none';document.body.appendChild(box);
    let pl,fin=false,t0=Date.now();const end=()=>{if(fin)return;fin=true;try{pl&&pl.destroy()}catch(e){}box.remove();done()};
    const tryId=async()=>{let v='';try{v=pl.getVideoData()?.video_id||''}catch(e){}
      if(/^[\w-]{11}$/.test(v)&&v!=='live_stream'){try{const ok=await rpc('efel_live_autovideo',{p_id:+x.id,p_vid:v});if(ok){x.video_url='https://www.youtube.com/watch?v='+v}}catch(e){}end();return true}return false};
    try{pl=new YT.Player(el,{width:2,height:2,videoId:'live_stream',host:'https://www.youtube.com',playerVars:{channel:ch,autoplay:0,mute:1,controls:0,playsinline:1,origin:location.origin},events:{
      onReady:async()=>{if(await tryId())return;try{pl.mute();pl.playVideo()}catch(e){}const iv=setInterval(async()=>{if(fin){clearInterval(iv);return}if(await tryId()||Date.now()-t0>20000){clearInterval(iv);end()}},1500)},
      onError:end}});
}catch(e){end()}
    setTimeout(end,30000)})}
function ytQueue(){const now=Date.now();(S.lives||[]).filter(x=>x&&x.id!=null&&!x.video_url&&!YTC.done.has(x.id)&&now-Date.parse(x.started_at)<6*36e5&&ytChanEmbed(x.url)).forEach(x=>{YTC.done.add(x.id);YTC.q.push(x)});
  if(YTC.busy||!YTC.q.length)return;YTC.busy=true;(async()=>{while(YTC.q.length){await ytGrab(YTC.q.shift())}YTC.busy=false})()}
setInterval(()=>{try{if(S.me&&!document.hidden)ytQueue()}catch(e){}},60000);setTimeout(()=>{try{ytQueue()}catch(e){}},8000);

/* efel-prod304 (Billy 13/12): στα αποτελέσματα της αρχικής, όταν το όνομα δεν χωράει στη σειρά, συντομεύεται (Man. United, Atl. Paranaense) */
function tshort(n){n=String(n||'');const w=n.split(/\s+/);if(w.length<2)return n;const SP={manchester:'Man.',athletico:'Atl.',atletico:'Atl.',athletic:'Ath.',borussia:'Bor.',olympique:'Ol.',sporting:'Sp.',internazionale:'Inter',inter:'Inter',real:'Real',fc:'',cf:'',ac:'AC',as:'AS',sc:''};
  const k=w[0].toLowerCase();if(k in SP){const a=SP[k];return (a?a+' ':'')+w.slice(1).join(' ')}return w[0].length>4?w[0].slice(0,3)+'. '+w.slice(1).join(' '):n}
function tlinkS(id){const t=team(id);if(!t)return '—';const f=tname(id),sh=tshort(t.name);return `<button class="lnk pres-n" data-act="tinfo" data-id="${esc(id)}" title="${esc(t.name)}"><span class="pn-f">${f}</span><span class="pn-s">${esc(sh)}</span></button>`}
function fitPres(){document.querySelectorAll('.pres2').forEach(r=>{r.classList.remove('short');if(r.scrollWidth>r.clientWidth+1||[...r.querySelectorAll('.pres-n')].some(n=>n.scrollWidth>n.clientWidth+1))r.classList.add('short')})}
{let q=0;const go=()=>{if(q)return;q=requestAnimationFrame(()=>{q=0;try{fitPres()}catch(e){}})};try{new MutationObserver(m=>{if(m.some(x=>[...x.addedNodes].some(n=>n.nodeType===1&&(n.matches?.('.pres2')||n.querySelector?.('.pres2')))))go()}).observe(document.body,{childList:true,subtree:true})}catch(e){}addEventListener('resize',go)}

/* efel-prod313 (Αντώνης/Billy 13/12): «📊 Στατιστικά» στην καρτέλα παίκτη (efel_player_stats, 90) και καρτέλα «Παίκτες» στη Βαθμολογία
   με πρώτους σκόρερ, μέσους, αμυντικούς και τερματοφύλακες (efel_player_leaders, 90· ίδιοι πόντοι με την Ομάδα της Σεζόν). */
const PL_CATS=[
 {k:'FWD',ic:'⚽',t:'Σκόρερ',sub:'Γκολ στο πρωτάθλημα',val:r=>r.goals,unit:r=>r.goals===1?'γκολ':'γκολ',ok:r=>r.goals>0,ord:(a,b)=>b.goals-a.goals||a.starts-b.starts,chips:r=>[`${r.starts} βασικός`]},
 {k:'MID',ic:'🎼',t:'Μέσοι',sub:'Πόντοι κέντρου: νίκες, δουλειά στον ρόλο, γκολ',val:r=>+r.score,unit:()=>'πόντοι',ok:r=>r.zone==='MID'&&+r.score>0,ord:(a,b)=>b.score-a.score||b.goals-a.goals||b.starts-a.starts,chips:r=>[`${r.wins} νίκες`,`${r.goals} γκολ`,`${r.starts} βασικός`]},
 {k:'DEF',ic:'🧱',t:'Αμυντικοί',sub:'Πόντοι άμυνας: clean sheets, λίγα γκολ παθητικά, νίκες, γκολ',val:r=>+r.score,unit:()=>'πόντοι',ok:r=>r.zone==='DEF'&&+r.score>0,ord:(a,b)=>b.score-a.score||b.cs-a.cs||b.starts-a.starts,chips:r=>[`${r.cs} clean sheets`,`${r.wins} νίκες`,`${r.starts} βασικός`]},
 {k:'GK',ic:'🧤',t:'Τερματοφύλακες',sub:'Clean sheets και νίκες',val:r=>r.cs,unit:r=>'clean sheets',ok:r=>r.zone==='GK'&&r.starts>0,ord:(a,b)=>b.cs-a.cs||b.wins-a.wins||b.starts-a.starts,chips:r=>[`${r.wins} νίκες`,`${r.starts} βασικός`]}];
async function loadLeaders(force){if(!force&&S.leaders&&Date.now()-S.leadersAt<120000)return S.leaders;
  try{S.leaders=await rpc('efel_player_leaders',{});S.leadersAt=Date.now()}catch(e){S.leaders=S.leaders||[]}return S.leaders}
function plRank(L,c){const R=L.filter(c.ok).sort(c.ord);let last=null,rk=0;return R.map((r,i)=>{const v=c.val(r);if(v!==last){rk=i+1;last=v}return {...r,rk}})}
function leadersHTML(){const L=S.leaders;if(!L)return '<p class="small muted">Φορτώνει…</p>';
  /* efel-prod314 (Billy): κάθε κατηγορία σαν κατάταξη, με στήλες στατιστικών */
  const COLS={FWD:[['Συμ',r=>r.apps],['Βασ',r=>r.starts],['Γκολ',r=>r.goals,1]],
   MID:[['Αγ',r=>r.starts],['Ν',r=>r.wins],['Γκ',r=>r.goals],['Π',r=>fmtNum(r.score),1]],
   DEF:[['Αγ',r=>r.starts],['CS',r=>r.cs],['Ν',r=>r.wins],['Π',r=>fmtNum(r.score),1]],
   GK:[['Αγ',r=>r.starts],['Ν',r=>r.wins],['CS',r=>r.cs,1]]};
  const cat=c=>{const R=plRank(L,c).slice(0,10);if(!R.length)return '';const cols=COLS[c.k];
    const row=(r,i)=>{const p=pl(spid(r.player_id));if(!p)return '';return `<tr class="${i===0?'lead':''}" data-act="pinfo" data-id="${esc(p.id)}"><td class="rk"><span>${r.rk}</span></td><td class="who"><div>${faceDisc(p,i===0?48:34)}<span><b>${esc(p.name)}</b><small>${crest(team(sid(r.club_id)),13)} ${esc(tname(sid(r.club_id)))}</small></span></div></td>${cols.map(([h,f,main])=>`<td class="num${main?' main':''}">${f(r)}</td>`).join('')}</tr>`};
    return `<section class="ldr-cat ldr-${c.k}"><div class="ldr-h"><span class="ldr-ic">${c.ic}</span><div><b>${c.t}</b><small>${esc(c.sub)}</small></div></div>
     <table class="ldr-t"><thead><tr><th>#</th><th>Παίκτης</th>${cols.map(([h,,main])=>`<th class="num${main?' main':''}">${h}</th>`).join('')}</tr></thead><tbody>${R.map(row).join('')}</tbody></table></section>`};
  const body=PL_CATS.map(cat).join('');
  return body?`<div class="ldr-grid">${body}</div><p class="small muted">Συμ: συμμετοχές (βασικός ή από τον πάγκο) · Βασ/Αγ: αγώνες ως βασικός · Ν: νίκες ως βασικός · Γκ: γκολ · CS: clean sheets · Π: πόντοι (ίδιοι με την Ομάδα της Σεζόν). Μετράνε μόνο επιβεβαιωμένοι αγώνες πρωταθλήματος. Πάτα έναν παίκτη για την καρτέλα του.</p>`:'<p class="small muted">Δεν υπάρχουν ακόμα στατιστικά για τη σεζόν.</p>'}
function fmtNum(v){v=+v;return Number.isInteger(v)?String(v):v.toFixed(1).replace('.',',')}
{const base=vTable;vTable=function(){const tab=S.tblTab||'teams';
  const tabs=`<div class="seg tbl-tabs" role="tablist"><button type="button" role="tab" aria-selected="${tab==='teams'}" class="${tab==='teams'?'on':''}" data-act="tblTab" data-id="teams">Ομάδες</button><button type="button" role="tab" aria-selected="${tab==='players'}" class="${tab==='players'?'on':''}" data-act="tblTab" data-id="players">Παίκτες</button></div>`;
  if(tab!=='players')return base.apply(this,arguments).replace('<section class="card"><h2>Βαθμολογία</h2>','<section class="card"><h2>Βαθμολογία</h2>'+tabs);
  if(!S.leaders)loadLeaders().then(()=>{if((S.tblTab||'teams')==='players')render(true)});
  return leagueBar()+`<section class="card"><h2>Βαθμολογία</h2>${tabs}${leadersHTML()}</section>`}}
Object.assign(A,{tblTab(k){S.tblTab=k==='players'?'players':'teams';if(S.tblTab==='players')loadLeaders().then(()=>render(true));render(true)},
 async pstats(pid){const p=pl(pid);if(!p)return;const id=String(pid).replace(/^s/,'');let d;
  try{[d]=await Promise.all([rpc('efel_player_stats',{p_player:+id}),loadLeaders()])}catch(e){return toast('Δεν φόρτωσαν τα στατιστικά.')}
  const c=d.cur||{},k=d.career||{},o=ownerOf(pid),f=formOf(pid),z=grp(p.pos);
  const tile=(v,l,cls='')=>`<div class="pst-t ${cls}"><b>${v}</b><small>${l}</small></div>`;
  const ranks=PL_CATS.map(cat=>{const R=plRank(S.leaders||[],cat),r=R.find(x=>String(x.player_id)===id);return r&&r.rk<=10?`<span class="pst-rk">${cat.ic} ${r.rk}ος ${cat.k==='FWD'?'σκόρερ':cat.k==='MID'?'μέσος':cat.k==='DEF'?'αμυντικός':'τερματοφύλακας'}</span>`:''}).filter(Boolean).join('');
  const res=x=>x.gf>x.ga?'w':x.gf<x.ga?'l':'d';
  const log=(d.log||[]).slice(0,12).map(x=>`<button type="button" class="pst-m" data-act="mcard" data-id="${esc(x.m)}"><span class="pst-md">${esc(x.md)}η</span><span class="pst-res ${res(x)}">${res(x)==='w'?'Ν':res(x)==='l'?'Η':'Ι'}</span><span class="pst-op">${crest(team(sid(x.opp)),18)} ${x.h?'':'@ '}${esc(tname(sid(x.opp)))}</span><span class="pst-sc">${x.gf}-${x.ga}</span><span class="pst-k">${x.k==='xi'?'Βασικός':'Πάγκος'}${x.g?` · ${'⚽'.repeat(Math.min(x.g,4))}`:''}</span></button>`).join('');
  openM(`<div class="box pst"><div class="bh">Στατιστικά<small>${esc(p.name)}</small></div>
   <div class="pst-head">${faceDisc(p,64)}<div><b>${esc(p.name)}</b><small>${esc(p.pos)} · ${o?crest(o,14)+' '+esc(o.name):'Ελεύθερος'}</small>${ranks?`<div class="pst-rks">${ranks}</div>`:''}</div></div>
   <h4 class="pst-sub">Σεζόν ${esc(d.season)} · πρωτάθλημα</h4>
   <div class="pst-grid">${tile(c.starts||0,'Βασικός')}${tile(c.g||0,'Γκολ','gold')}${tile(`${c.w||0}-${c.d||0}-${c.l||0}`,'Ν-Ι-Η ως βασικός')}${z==='GK'||z==='DEF'?tile(c.cs||0,'Clean sheets'):tile(c.bench||0,'Στον πάγκο')}${f?tile('+'+f.pct+'%','Φόρμα','hot'):tile('—','Φόρμα')}${z==='GK'||z==='DEF'?tile(c.bench||0,'Στον πάγκο'):tile((c.starts||0)+(c.bench||0)?fmtNum((c.g||0)/((c.starts||0)+(c.bench||0))):'0','Γκολ / συμμετοχή')}</div>
   ${(k.seasons||0)>1?`<h4 class="pst-sub">Καριέρα στην EFEL · ${k.seasons} σεζόν</h4><div class="pst-grid">${tile(k.starts,'Βασικός')}${tile(k.g,'Γκολ','gold')}${tile(`${k.w}-${k.d}-${k.l}`,'Ν-Ι-Η')}</div>`:''}
   <h4 class="pst-sub">Αγώνες</h4>${log||'<p class="small muted">Δεν έχει αγωνιστεί ακόμα σε επιβεβαιωμένο αγώνα πρωταθλήματος.</p>'}
   <p class="small muted">Μετράνε οι αγώνες πρωταθλήματος με επιβεβαιωμένο σκορ. «Πάγκος» σημαίνει ότι δηλώθηκε στους αναπληρωματικούς.</p>
   <div class="row" style="justify-content:flex-end"><button data-act="backM">Πίσω</button></div></div>`)}});

/* efel-prod317 (Billy 13/12): η σύγκριση δείχνει και τα νούμερα της σεζόν (efel_player_stats/leaders, 90) */
S.pstC=S.pstC||{};
async function pstatsOf(pid){const id=String(pid).replace(/^s/,'');const c=S.pstC[id];if(c&&Date.now()-c.t<120000)return c.d;
  const d=await rpc('efel_player_stats',{p_player:+id});S.pstC[id]={t:Date.now(),d};return d}
function cmpSeasonHTML(a,b){const P=[pl(a),pl(b)],ids=P.map(p=>String(p.id).replace(/^s/,'')),Sx=ids.map(i=>S.pstC[i]?.d);
  if(!Sx[0]||!Sx[1])return '<p class="small muted cmp-load">Φορτώνουν τα νούμερα της σεζόν…</p>';
  const C=Sx.map(d=>d.cur||{}),F=P.map(p=>formOf(p.id)),O=P.map(p=>ownerOf(p.id)),R=P.map((p,i)=>O[i]&&(O[i].roster||[]).find(r=>r.pid===p.id));
  const apps=c=>(c.starts||0)+(c.bench||0),gk=P.some(p=>['GK','DEF'].includes(grp(p.pos)));
  const LD=P.map((p,i)=>(S.leaders||[]).find(r=>String(r.player_id)===ids[i]));
  const rankTxt=i=>{const out=PL_CATS.map(cat=>{const r=plRank(S.leaders||[],cat).find(x=>String(x.player_id)===ids[i]);return r&&r.rk<=10?`${cat.ic} ${r.rk}ος`:''}).filter(Boolean);return out.length?out.join(' · '):'—'};
  const bgs=i=>{const {L}=playerBgs(P[i],O[i]);const n=L.filter(k=>k!=='form').map(k=>BG_INFO[k]?.[0]).filter(Boolean);return n.length?esc(n.join(', ')):'—'};
  const row=(lab,va,vb,num,low)=>{let hi=-1;if(num){const x=Number(va),y=Number(vb);if(Number.isFinite(x)&&Number.isFinite(y)&&x!==y)hi=(low?x<y:x>y)?0:1}return `<tr><td class="${hi===0?'hi':''}"><b>${va??'—'}</b></td><td>${lab}</td><td class="${hi===1?'hi':''}"><b>${vb??'—'}</b></td></tr>`};
  const gpa=c=>apps(c)?fmtNum((c.g||0)/apps(c)):'0';
  return `<h4 class="pst-sub">Σεζόν ${esc(Sx[0].season)} · πρωτάθλημα</h4><table class="cmp"><tbody>
   ${row('Βασικός',C[0].starts||0,C[1].starts||0,1)}${row('Από τον πάγκο',C[0].bench||0,C[1].bench||0)}
   ${row('Γκολ',C[0].g||0,C[1].g||0,1)}${row('Γκολ / συμμετοχή',gpa(C[0]),gpa(C[1]),1)}
   ${row('Νίκες ως βασικός',C[0].w||0,C[1].w||0,1)}${gk?row('Clean sheets',C[0].cs||0,C[1].cs||0,1):''}
   ${LD[0]||LD[1]?row('Πόντοι κατάταξης',LD[0]?fmtNum(LD[0].score):'0',LD[1]?fmtNum(LD[1].score):'0',grp(P[0].pos)===grp(P[1].pos)):''}
   ${row('Φόρμα',F[0]?'+'+F[0].pct+'%':'—',F[1]?'+'+F[1].pct+'%':'—')}
   ${row('Στις λίστες',rankTxt(0),rankTxt(1))}${row('Διακρίσεις',bgs(0),bgs(1))}
   ${row('Κόστος απόκτησης',R[0]?exactMoney(R[0].paid):'—',R[1]?exactMoney(R[1].paid):'—')}</tbody></table>`}
{const base=compareHTML;compareHTML=function(a,b){const h=base.apply(this,arguments);
  const add=`<div class="cmp-season" data-a="${esc(a)}" data-b="${esc(b)}">${cmpSeasonHTML(a,b)}</div>`;
  const out=h.replace('<p class="small muted">Δεν υπάρχουν αναλυτικά στατιστικά για αυτούς τους παίκτες.</p>','').replace(/<\/div>$/,add+'</div>');
  if(!S.pstC[String(a).replace(/^s/,'')]||!S.pstC[String(b).replace(/^s/,'')]||!S.leaders)
    Promise.all([pstatsOf(a),pstatsOf(b),loadLeaders()]).then(()=>{const el=document.querySelector(`#mb .cmp-season[data-a="${CSS.escape(String(a))}"][data-b="${CSS.escape(String(b))}"]`);if(el)el.innerHTML=cmpSeasonHTML(a,b)}).catch(()=>{const el=document.querySelector('#mb .cmp-season .cmp-load');if(el)el.textContent='Δεν φόρτωσαν τα νούμερα της σεζόν.'});
  return out}}

/* prod321: ραντεβού που πέρασε χωρίς σκορ (3 ώρες) ξανακανονίζεται· αγώνας που κλειδώνει το μισό της σεζόν δεν κανονίζεται */
const tStale=m=>m.status==='open'&&!!m.tagreed&&Date.now()>Date.parse(m.tagreed)+3*36e5;
{const base=timeUI;timeUI=function(m,mt){if(m.status!=='open')return '';const hb=halfBlock(m);
  if(hb)return `<span class="small muted">${esc(hb.h===2?hb.txt.replace('δηλώνεται','κανονίζεται και παίζεται'):hb.txt)}</span>`;
  if(tStale(m))return `<span class="small muted">Το ραντεβού ${fmtDT(m.tagreed)} πέρασε χωρίς σκορ</span><button class="ghost" data-act="slotEdit" data-id="${m.id}">Νέα ώρα</button>`;
  return base(m,mt)}}
{const base=mState;mState=function(m,mt){return base(tStale(m)?{...m,tagreed:null,tprop:null,tpropBy:null,slots:[]}:m,mt)}}
whoLeagueMatch=function(mt,cid){
  if(!mt)return null;
  return S.allMatches.filter(m=>m.status==='open'&&(!m.tagreed||tStale(m))&&!halfBlock(m)&&(m.home===mt.id&&m.away===cid||m.away===mt.id&&m.home===cid)).sort((a,b)=>a.md-b.md)[0]||null;
};
/* efel-prod326 (Billy 14/12): οι αυτόματοι ζητούν περισσότερα όσο ανεβαίνει το OVR, και στη μεσοπερίοδο οι ελεύθεροι ακριβαίνουν
   όσο περνούν οι ώρες (βάση: 95_market_premiums). Κάθε τιμή που αλλάζει έχει «?» με την εξήγηση. */
const NPC_TIERS_DEF=[[0,100],[75,110],[78,120],[80,135],[82,150]],MIDP_DEF=[[0,10],[24,15],[48,20]];
function npcTiers(){const t=S.C?.npc_ask_tiers;return Array.isArray(t)&&t.length?t:NPC_TIERS_DEF}
function npcAskPct(o){let pct=+(S.C?.npc_sell_pct)||100;for(const [m,x] of npcTiers())if(+o>=+m)pct=+x;return pct}
function npcAsk(pid){const p=pl(pid),o=ownerOf(pid),r=(o?.roster||[]).find(x=>String(x.pid)===String(pid));return Math.ceil(Math.max(+(r?.paid)||0,+p.price||0)*npcAskPct(p.ovr)/100/1000)*1000}
function midPremSteps(){const s=S.C?.mid_premium?.steps;return Array.isArray(s)&&s.length?s:MIDP_DEF}
function midPremPct(at){const mp=S.sched?.mid;if(!cfg().windowOpen||!mp||mp.state!=='open'||!mp.open_at)return 0;const h=((at||Date.now())-Date.parse(mp.open_at))/36e5;let r=0;for(const [a,x] of midPremSteps())if(h>=+a)r=+x;return r}
function freePrice(p){const x=midPremPct();return x?Math.ceil((+p.price)*(100+x)/100/1000)*1000:+p.price}
const helpQ=k=>`<button type="button" class="qhelp" data-act="help" data-id="${k}" aria-label="Εξήγηση">?</button>`;
function midPremNext(){const mp=S.sched?.mid;if(!mp?.open_at)return null;const o=Date.parse(mp.open_at),h=(Date.now()-o)/36e5;const n=midPremSteps().find(([a])=>+a>h);return n?{at:o+(+n[0])*36e5,pct:+n[1]}:null}
{const base=A.help;A.help=function(k){
  const sw=cfg().swapPct||70;
  const X={
    midprem:['Προσαύξηση μεσοπεριόδου',`<p>Στη μεταγραφική μεσοπεριόδου οι <b>ελεύθεροι παίκτες</b> κοστίζουν περισσότερο από την τιμή καταλόγου, και η προσαύξηση μεγαλώνει όσο περνά η ώρα:</p><table class="lv-t"><tr><th>Από το άνοιγμα</th><th>Προσαύξηση</th></tr>${midPremSteps().map(([a,x],i,L)=>`<tr><td>${i<L.length-1?`${a}–${L[i+1][0]} ώρες`:`από ${a} ώρες ως το κλείσιμο`}</td><td>+${x}%</td></tr>`).join('')}</table><ul><li>Όποιος αποφασίζει νωρίς, πληρώνει λιγότερα.</li><li>Δεν ισχύει για ανακαλύψεις, για συμφωνίες μεταξύ managers, για τους γύρους κρυφών προσφορών ούτε για τις άλλες μεταγραφικές.</li><li>Η τιμή κλειδώνει τη στιγμή που πατάς «Αγορά»· αν άλλος manager διεκδικήσει τον παίκτη, το +${cfg().sagaClaim||35}% μετρά πάνω σε αυτή.</li></ul>${(()=>{const x=midPremPct(),n=midPremNext();return x?`<p><b>Τώρα: +${x}%</b>${n?` · +${n.pct}% από ${fmtDT(new Date(n.at))}`:''}</p>`:''})()}`],
    npcask:['Τι ζητούν οι αυτόματοι σύλλογοι',`<p>Ένας αυτόματος σύλλογος πουλά μόνο αν η πρότασή σου φτάσει το ποσό που ζητά: ένα ποσοστό πάνω στην αξία του παίκτη (ή σε όσα πλήρωσε ο σύλλογος, αν είναι περισσότερα), που <b>μεγαλώνει με το OVR</b>:</p><table class="lv-t"><tr><th>OVR</th><th>Ζητά</th></tr>${npcTiers().map(([m,x],i,L)=>`<tr><td>${i<L.length-1?(i?`${m}–${L[i+1][0]-1}`:`ως ${L[i+1][0]-1}`):`${m} και πάνω`}</td><td>${x}% της αξίας</td></tr>`).join('')}</table><ul><li>Στο ποσό μετρούν τα χρήματα και ο παίκτης ανταλλαγής, στο ${sw}% της αξίας του.</li><li>Αν φτάσεις τουλάχιστον το 75% του ποσού, ο σύλλογος σού κάνει αντιπρόταση· πιο κάτω την απορρίπτει.</li><li>Στις συμφωνίες μεταξύ managers την τιμή την ορίζουν οι ίδιοι.</li></ul>`]};
  const h=X[k];if(!h)return base.call(this,k);
  openM(`<div class="box help-detail"><div class="bh">${h[0]}</div>${h[1]}<div class="row" style="justify-content:flex-end"><button data-act="closeM">Κατάλαβα</button></div></div>`)}}
/* λωρίδα στην Αγορά όσο ισχύει η προσαύξηση */
{const base=vMarket;vMarket=function(){const h=base.apply(this,arguments),x=midPremPct();if(!x)return h;const n=midPremNext();
  return `<div class="midprem-bar">Ελεύθεροι: <b>+${x}%</b> πάνω στον κατάλογο${n?` · +${n.pct}% από ${fmtDT(new Date(n.at))}`:''} ${helpQ('midprem')}</div>`+h}}
/* efel-prod327 (Billy 15/12): ασημένια και χάλκινα φόντα για τη 2η και 3η θέση σε Παπούτσι, Γάντι, Τείχος και Μαέστρο (βάση: 97).
   Στην κάρτα προηγούνται όλες οι πρώτες θέσεις, μετά οι δεύτερες, μετά οι τρίτες. */
{const M=[['boot','Παπούτσι','σκόρερ'],['glove','Γάντι','τερματοφύλακας σε αγώνες χωρίς γκολ παθητικό'],['wall','Τείχος','άμυνα της λίγκας (γκολ παθητικό ανά αγώνα)'],['maestro','Μαέστρος','μέσος σε πόντους σεζόν']];
  const at=FACE_BADGES.findIndex(x=>x[0]==='transfer')+1;
  const add=[2,3].flatMap(n=>M.map(([k,t,w])=>{const m=n===2?(k==='maestro'?'Ασημένιος':'Ασημένιο'):(k==='maestro'?'Χάλκινος':'Χάλκινο');return [k+n,`${m} ${t}: ${n}ος ${w}`]}));
  FACE_BADGES.splice(at>0?at:FACE_BADGES.length,0,...add);
  for(const [k,t,w] of M)for(const n of [2,3]){const m=n===2?(k==='maestro'?'Ασημένιος':'Ασημένιο'):(k==='maestro'?'Χάλκινος':'Χάλκινο');
    BG_INFO[k+n]=[`${m} ${t}`,`${n===2?'Δεύτερη':'Τρίτη'} θέση: ${k==='boot'?`${n}ος σκόρερ του πρωταθλήματος αυτή τη στιγμή.`:k==='glove'?`${n}ος τερματοφύλακας σε αγώνες χωρίς γκολ παθητικό.`:k==='wall'?`βασικός αμυντικός της ${n}ης καλύτερης άμυνας (γκολ παθητικό ανά αγώνα).`:`${n}ος μέσος σε πόντους σεζόν.`} Όσοι ισοβαθμούν μοιράζονται τη θέση.`]}}
/* efel-prod328 (Πέτρος 16/12): αναίρεση απόρριψης ή απόσυρσης πρότασης. Το μήνυμα μένει 30″ με κουμπί «Αναίρεση»·
   η βάση (99) δέχεται αναίρεση για 10 λεπτά από τον ίδιο χρήστη. */
A.reject=async function(id){const o=(S.offers||[]).find(x=>x.id===id),mine=o&&o.from===myTeam()?.id,
  ok=await w(()=>rpc('efel_respond_offer',{p_offer:+id,p_accept:false,p_terms:false}),null);
  if(!ok)return;
  toastAct(mine?'Η πρόταση αποσύρθηκε':'Η πρόταση απορρίφθηκε','Αναίρεση',()=>w(()=>rpc('efel_offer_undo',{p_offer:+id}),'Η πρόταση άνοιξε ξανά, όπως ήταν'));
  clearTimeout(tt);tt=setTimeout(()=>$('#toast').classList.remove('on'),30000)};
/* efel-prod330 (Billy 16/12): Κύπελλο EFEL μέσα-έξω (βάση: 100). prod331: το βίντεο της κλήρωσης σε λωρίδα-κουμπί (Αρχική 24 ώρες, Κύπελλο πάντα).
   Προημιτελικοί και ημιτελικοί σε δύο αγώνες με σύνολο· ισόπαλο σύνολο → αγώνας χρυσού γκολ· τελικός μονός.
   Χωρίς προθεσμίες. Σκόρερ ανά αγώνα με δική τους κατάταξη και φόντο «Σκόρερ Κυπέλλου». Κάρτα κλήρωσης με βίντεο για 24 ώρες. */
S.cupLegs=[];S.cscor=[];S.cscorOK=false;
const CUP_LEG={1:'Α΄ αγώνας',2:'Β΄ αγώνας',3:'Αγώνας χρυσού γκολ'},CUP_VIDEO='assets/video/efel-cup-draw-s1.mp4',CUP_POSTER='assets/video/efel-cup-draw-s1.jpg';
{const base=loadCup;loadCup=async function(){
  if(sb){try{const {data,error}=await sb.from('cup_legs').select('*').order('id');if(error)throw error;S.cupLegs=(data||[]).map(x=>({...x,home:sid(x.home),away:sid(x.away),pens:sid(x.pens),reported_by:sid(x.reported_by)}))}catch(e){S.cupLegs=[]}
    try{const {data,error}=await sb.from('cup_scorers').select('leg_id,club_id,player_id,goals').limit(3000);S.cscorOK=!error;S.cscor=error?[]:(data||[]).map(x=>({...x,club_id:sid(x.club_id)}))}catch(e){S.cscorOK=false;S.cscor=[]}}
  return base.apply(this,arguments)}}
function cupLegsCur(){const sn=S.cup[0]?.season_no;return (S.cupLegs||[]).filter(l=>l.season_no===sn).map(l=>({...l,round:(S.cupAll||[]).find(x=>x.id===l.tie_id)?.round||1}))}
function cupLegLabel(l){return l.round===3?'Τελικός':`${CUP_R1[l.round]} · ${CUP_LEG[l.leg]}`}
function cupLegById(id){return cupLegsCur().find(x=>String(x.id)===String(id))}
function cupLegDec(l){return l.leg===3||l.round===3}
function cupLegRow(l,t,mt){const id=mt?.id,mine=id&&(l.home===id||l.away===id),dec=l.leg===3||t.round===3;let act='';
  const sc=l.hg!=null?`<b>${l.hg} - ${l.ag}</b>`:'<span class="muted">vs</span>';
  const through=l.hg!=null&&l.hg===l.ag&&l.pens?`<span class="small muted">Στα πέναλτι πέρασε η ${tname(l.pens)}</span>`:'';
  if(mine){
    if(l.status==='open'||l.status==='disputed')act=`${l.status==='disputed'?'<span class="tag n">Διαφωνία</span> ':''}${stepper('ch_'+l.id,'Γκολ γηπεδούχου')}<span class="sep">-</span>${stepper('ca_'+l.id,'Γκολ φιλοξενούμενου')}${dec?`<select id="cw_${l.id}" class="cup-pens" aria-label="Ποια ομάδα πέρασε, αν ο αγώνας κρίθηκε στα πέναλτι"><option value="">Αν πήγε στα πέναλτι: ποιος πέρασε;</option><option value="${esc(l.home)}">${tname(l.home)}</option><option value="${esc(l.away)}">${tname(l.away)}</option></select>`:''}<label class="proofbtn"><input type="file" id="cp_${l.id}" accept="image/png,image/jpeg,image/webp" hidden><span>📷 Screenshot <b>*</b></span></label><button data-act="cupReport" data-id="${l.id}">Δήλωση σκορ</button>`;
    else if(l.status==='reported')act=l.reported_by!==id?`<span class="small muted">Το δήλωσε η ${tname(l.reported_by)}. Είναι σωστό;</span><button data-act="cupConfirm" data-id="${l.id}">Επιβεβαίωση</button><button class="ghost" data-act="cupDispute" data-id="${l.id}">Λάθος</button>`:'<span class="small muted">Περιμένει επιβεβαίωση από τον αντίπαλο</span>';
    if(['reported','final'].includes(l.status)&&+(l.home===id?l.hg:l.ag)>0&&l.season_no===S.cup[0]?.season_no){const n=(S.cscor||[]).filter(s=>s.leg_id===l.id&&s.club_id===id).reduce((a,s)=>a+s.goals,0);act+=`<button class="ghost sm" data-act="cupScor" data-id="${l.id}">⚽ Σκόρερ${n?` (${n})`:''}</button>`}}
  if(S.owner){
    if(l.status==='reported')act+=`<button class="ghost" data-act="cupConfirm" data-id="${l.id}">Επικύρωση (admin)</button>`;
    if(['open','reported','disputed'].includes(l.status))act+=`<button class="ghost" data-act="cupAdmin" data-id="${l.id}">Ορισμός σκορ (admin)</button>`;
    if(l.status==='final')act+=`<button class="ghost" data-act="cupReopen" data-id="${l.id}">Άνοιγμα ξανά (admin)</button>`}
  act+=liveBox('c',l.id,l.status==='final',mine);
  if(l.proof_url&&httpsURL(l.proof_url))act+=`<a class="small" href="${esc(httpsURL(l.proof_url))}" target="_blank" rel="noopener">📷</a>`;
  const lab={open:'Προς διεξαγωγή',reported:'Σκορ προς επιβεβαίωση',disputed:'Διαφωνία',final:l.by_admin?'Απόφαση διοργάνωσης':'Ολοκληρώθηκε'}[l.status];
  return `<div class="match fr cup-tie${l.status==='final'?' done':''}"><div class="h">${cupSide(l.home,true)}</div><div class="score">${sc}</div><div class="a">${cupSide(l.away,false)}</div><div class="mact"><span class="tag">${lab}</span>${through}${act}</div></div>`}
function cupTieCard(t,mt){
  if(!t.home||!t.away)return `<div class="cup-tie-card pending" id="ctie_${esc(t.id)}"><div class="match fr cup-tie"><div class="h">${cupSide(t.home,true)}</div><div class="score"><span class="muted">vs</span></div><div class="a">${cupSide(t.away,false)}</div><div class="mact"><span class="tag">Περιμένει ομάδες</span></div></div></div>`;
  const L=(S.cupLegs||[]).filter(l=>l.tie_id===t.id).sort((a,b)=>a.leg-b.leg);
  const agg=t.round<3&&t.hg!=null?`<span class="ctc-agg">Σύνολο <b>${t.hg} - ${t.ag}</b></span>`:'';
  const myPay=mt&&(t.paid||{})[mt.id];
  const res=t.status==='final'?`<div class="ctc-res">${t.round===3?'🏆 Κυπελλούχος η':'✔ Προκρίθηκε η'} ${tlink(t.winner)}${t.round<3&&t.hg===t.ag?' στον αγώνα χρυσού γκολ':''}${myPay?` · Έσοδα <b>+${exactMoney(myPay)}</b>`:''}</div>`:'';
  const next=t.round<3&&t.status!=='final'&&L.length===1?`<div class="small muted ctc-next">Β΄ αγώνας: ${tname(t.away)} – ${tname(t.home)}. Ανοίγει μόλις κλείσει ο Α΄.</div>`:'';
  return `<div class="cup-tie-card${t.status==='final'?' done':''}" id="ctie_${esc(t.id)}"><div class="ctc-top"><span class="ctc-h">${tname(t.home)} <span class="muted">–</span> ${tname(t.away)}</span>${agg}</div>
    ${L.map(l=>`<div class="ctc-leg${l.leg===3?' gg':''}"><div class="ctc-lab">${l.leg===3?'⚡ ':''}${t.round===3?'Μονός αγώνας':CUP_LEG[l.leg]}${l.leg===3?' <small class="muted">· περνά όποιος σκοράρει πρώτος</small>':''}</div>${cupLegRow(l,t,mt)}</div>`).join('')}${next}${res}</div>`}
function cupScorTop(){const fin=new Set(cupLegsCur().filter(l=>l.status==='final').map(l=>l.id)),m={};
  for(const s of S.cscor||[])if(fin.has(s.leg_id)){const k=spid(s.player_id);(m[k]=m[k]||{pid:k,club:s.club_id,g:0}).g+=s.goals}
  return Object.values(m).sort((a,b)=>b.g-a.g)}
function cupScorBlock(){if(!S.cscorOK)return '';const L=cupScorTop().slice(0,8),rk=g=>1+L.filter(x=>x.g>g).length,top=L.length?L[0].g:0;
  return `<div class="cup-round cup-scor"><h3>⚽ Σκόρερ Κυπέλλου</h3>${L.length?L.map(x=>`<div class="cs-row${x.g===top?' lead':''}"><span class="cs-n">${rk(x.g)}</span><span class="cs-p">${plink(x.pid)}<small class="muted">${tname(x.club)}</small></span><b>${x.g}</b></div>`).join(''):'<p class="small muted">Κανένα γκολ ακόμα. Ο πρώτος σκόρερ παίρνει το φόντο «Σκόρερ Κυπέλλου».</p>'}</div>`}
function cupRulesHTML(){const k=S.cupCfg||{};return `<p class="small muted"><b>Μέσα-έξω:</b> προημιτελικοί και ημιτελικοί παίζονται σε δύο αγώνες και μετράει το σύνολο των γκολ. Τον Α΄ αγώνα τον φιλοξενεί ο πρώτος της κλήρωσης και ο Β΄ ανοίγει μόλις κλείσει ο Α΄. Αν το σύνολο έρθει ισόπαλο, παίζεται <b>αγώνας χρυσού γκολ</b>: περνά όποιος σκοράρει πρώτος· αν δεν μπει γκολ, παράταση και πέναλτι μέσα στο παιχνίδι.</p>
  <p class="small muted"><b>Ο τελικός είναι μονός αγώνας</b>· στην ισοπαλία παράταση και πέναλτι μέσα στο παιχνίδι.</p>
  <p class="small muted"><b>Χωρίς προθεσμίες:</b> κάθε αγώνας παίζεται όποτε τον κανονίσουν οι δύο. Το επόμενο ζευγάρι ανοίγει μόλις βγουν και οι δύο αντίπαλοί του· ο γύρος κλείνει όταν παιχτούν όλοι οι αγώνες του.</p>
  <p class="small muted">Κάθε αγώνας δηλώνεται με screenshot και τον επιβεβαιώνει ο αντίπαλος, όπως στο πρωτάθλημα. Κάθε πρόκριση δίνει <b>${exactMoney(+k.cup_win_bonus||0)}</b>, ο κυπελλούχος παίρνει επιπλέον <b>${exactMoney(+k.cup_prize_winner||0)}</b> και ο φιναλίστ <b>${exactMoney(+k.cup_prize_finalist||0)}</b>. Το Κύπελλο δεν μετρά στη βαθμολογία.</p>
  <p class="small muted"><b>Σκόρερ:</b> μετά από κάθε αγώνα ο κάθε προπονητής δηλώνει τους δικούς του (κανονικός χρόνος, παράταση και χρυσό γκολ· όχι τα πέναλτι της διαδικασίας). Έχουν δική τους κατάταξη, δεν μετράνε στο πρωτάθλημα ούτε στη φόρμα, και ο πρώτος σκόρερ παίρνει το φόντο «Σκόρερ Κυπέλλου».</p>`}
function cupDrawTs(){const r1=(S.cup||[]).filter(t=>t.round===1).map(t=>Date.parse(t.created_at)).filter(x=>x>0);return r1.length?Math.min(...r1):0}
function cupDrawCard(where){const ts=cupDrawTs();if(!ts||!S.cup.length)return '';const fresh=Date.now()-ts<24*3600e3,mt=myTeam();
  if(!fresh&&where!=='cup')return '';
  const my=mt&&(S.cup||[]).find(t=>t.round===1&&(t.home===mt.id||t.away===mt.id)),opp=my&&(my.home===mt.id?my.away:my.home);
  const sub=my?`Αντίπαλος: ${esc(team(opp)?.name||'')} (Α΄ ${my.home===mt.id?'εντός':'εκτός'})`:'Δες τα ζευγάρια των προημιτελικών';
  return `<div class="hl-row cupdraw-row"><button type="button" class="hl-btn" data-act="cupVideo"><span class="hl-ic">🏆</span><span class="hl-tx"><small>ΚΛΗΡΩΣΗ ΚΥΠΕΛΛΟΥ EFEL${fresh?' · ΝΕΟ':''}</small><b>${sub}</b></span><span class="hl-go">▶</span></button></div>`}
/* efel-prod369 (Billy 31/12: «οι αγώνες να είναι σε δέντρο, να φαίνεται ωραία ποιος πέρασε»): το δέντρο του Κυπέλλου πάνω από τους αγώνες.
   Σύνολο από τους τελικούς αγώνες του ζευγαριού· όποια θέση δεν έχει κριθεί δείχνει ποιοι τη διεκδικούν. Πάτημα = πάει στον αγώνα. */
function cupFeeder(t,side){return S.cup.find(x=>x.round===t.round-1&&x.slot===(t.slot-1)*2+(side==='home'?1:2))}
function cupTieSum(t){const L=(S.cupLegs||[]).filter(l=>l.tie_id===t.id),F=L.filter(l=>l.status==='final'&&l.leg<3);
  if(t.status==='final'&&t.hg!=null)return {h:t.hg,a:t.ag,L};
  if(!F.length)return {h:null,a:null,L};
  const g=c=>F.reduce((n,l)=>n+(l.home===c?+l.hg:+l.ag),0);return {h:g(t.home),a:g(t.away),L}}
function cupNode(t,mt){const X=cupTieSum(t),fin=t.status==='final',ab=c=>{const k=team(c);return k?.abbr||(k?.name||'').slice(0,3).toUpperCase()};
  const row=(side,g)=>{const c=t[side];if(!c){const f=cupFeeder(t,side),two=f&&f.home&&f.away?`${esc(ab(f.home))} / ${esc(ab(f.away))}`:`Νικητής ${side==='home'?'Α΄':'Β΄'} ημιτελικού`;return `<span class="ct-t tbd"><i class="ct-q" aria-hidden="true">?</i><span class="ct-n">${two}</span></span>`}
    const win=fin&&t.winner===c,out=fin&&!win;return `<span class="ct-t${win?' win':out?' out':''}${mt?.id===c?' me':''}">${crest(team(c),22)}<span class="ct-n"><span class="ct-ab">${esc(ab(c))}</span><span class="ct-full">${tname(c)}</span></span><b>${g??''}</b></span>`};
  const now=Date.now(),live=X.L.some(l=>l.status!=='final'&&liveOf('c',l.id).some(x=>now-Date.parse(x.started_at)<30*6e4)),
    legs=X.L.filter(l=>l.status==='final').sort((a,b)=>a.leg-b.leg),gg=legs.find(l=>l.leg===3),pen=t.round===3&&legs[0]?.pens;
  /* τα επιμέρους σκορ γράφονται με τη σειρά των ομάδων του ζευγαριού, για να διαβάζονται κάτω από το σύνολο */
  const parts=t.round<3?legs.filter(l=>l.leg<3).map(l=>l.home===t.home?`${l.hg}-${l.ag}`:`${l.ag}-${l.hg}`):[];
  const note=live?'<span class="ct-live">🔴 LIVE</span>':gg?`${parts.join(' · ')} · ⚡ χρυσό γκολ`:pen?'στα πέναλτι':fin&&parts.length?parts.join(' · '):!t.home||!t.away?'περιμένει':parts.length?`Α΄ ${parts[0]} · μένει ο Β΄`:t.round===3?'μονός αγώνας':fin?'':'δεν άρχισε';
  const say=`${t.home?team(t.home)?.name:'Εκκρεμεί'} – ${t.away?team(t.away)?.name:'εκκρεμεί'}${X.h!=null?`, σύνολο ${X.h}-${X.a}`:''}${fin?`, πέρασε η ${team(t.winner)?.name||''}`:''}`;
  return `<li class="ct-li${fin?' fin':''}"><button type="button" class="ct-node${fin?' fin':''}${mt&&(t.home===mt.id||t.away===mt.id)?' mine':''}" data-act="cupJump" data-id="${esc(t.id)}" aria-label="${esc(say)}">${row('home',X.h)}${row('away',X.a)}${note?`<small class="ct-note">${note}</small>`:''}</button></li>`}
function cupTree(mt){const R=r=>S.cup.filter(t=>t.round===r).sort((a,b)=>a.slot-b.slot),F=R(3)[0],champ=F?.status==='final'?F.winner:null;
  if(R(1).length!==4||R(2).length!==2||!F)return '';
  const col=(r,h)=>`<div class="ct-col r${r}"><h4>${h}</h4><ul>${R(r).map(t=>cupNode(t,mt)).join('')}</ul></div>`;
  return `<div class="cup-tree" role="group" aria-label="Δέντρο Κυπέλλου">${col(1,'Προημιτελικοί')}${col(2,'Ημιτελικοί')}<div class="ct-col r3"><h4>Τελικός</h4><div class="ct-cup${champ?' won':''}"><span aria-hidden="true">🏆</span>${champ?`${crest(team(champ),40)}<b>${tname(champ)}</b>`:''}</div><ul>${cupNode(F,mt)}</ul></div></div>`}
A.cupJump=id=>{const el=$('#ctie_'+id);if(!el)return;el.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'center'});el.classList.remove('ct-flash');void el.offsetWidth;el.classList.add('ct-flash')};
cupHTML=function(){if(!S.cupOK||!S.cup.length)return '';const mt=myTeam(),fin=S.cup.find(t=>t.round===3),champ=fin&&fin.status==='final'?fin.winner:null;
  return `<section class="pnl cup" id="cupSec"><div class="ph">${ico('star','gold')}<b>Κύπελλο EFEL</b><span class="small muted cup-season">Σεζόν ${S.cup[0].season_no}</span></div>
   <div class="friendly-help">${helpBubble('Πώς λειτουργεί το Κύπελλο;',cupRulesHTML())}</div>${cupTree(mt)}${cupDrawCard('cup')}
   ${champ?`<div class="cup-champ">🏆 Κυπελλούχος: ${tlink(champ)}</div>`:''}
   ${[1,2,3].map(r=>`<div class="cup-round"><h3>${CUP_RN[r]} <small class="muted">· ${r<3?'μέσα-έξω':'μονός αγώνας'}</small></h3>${S.cup.filter(t=>t.round===r).map(t=>cupTieCard(t,mt)).join('')}</div>`).join('')}${cupScorBlock()}</section>`};
{const base=vHome;vHome=function(){const h=base.apply(this,arguments),c=cupDrawCard('home');return c?c+h:h}}
function cupScorAsk(id){const l=cupLegById(id),mt=myTeam();if(!l||!mt||![l.home,l.away].includes(mt.id)||l.hg==null)return;
  const goals=Math.min(15,+(l.home===mt.id?l.hg:l.ag)||0);if(!goals)return toast('Η ομάδα σου δεν σκόραρε σε αυτόν τον αγώνα.');
  const prev=(S.cscor||[]).filter(s=>s.leg_id===l.id&&s.club_id===mt.id),flat=prev.flatMap(x=>Array(x.goals).fill(spid(x.player_id)));
  const R=(mt.roster||[]).map(r=>pl(r.pid)).sort((a,b)=>({FWD:0,MID:1,DEF:2,GK:3}[grp(a.pos)]-{FWD:0,MID:1,DEF:2,GK:3}[grp(b.pos)])||b.ovr-a.ovr);
  const sel=i=>`<label class="small">${i+1}ο γκολ<select id="cs_${l.id}_${i}"><option value="">—</option>${R.map(p=>`<option value="${esc(p.id)}" ${flat[i]===p.id?'selected':''}>${esc(p.name)} · ${esc(p.pos)}</option>`).join('')}</select></label>`;
  openM(`<div class="box post-match"><div class="bh">Σκόρερ Κυπέλλου<small>${esc(cupLegLabel(l))} · ${esc(tname(l.home))} ${l.hg}-${l.ag} ${esc(tname(l.away))}</small></div>
   <p class="small muted">Γκολ κανονικού χρόνου, παράτασης και χρυσού γκολ· τα πέναλτι της διαδικασίας δεν μετράνε. Μπαίνουν στην κατάταξη σκόρερ του Κυπέλλου μόλις το σκορ γίνει τελικό. Δεν μετράνε στο πρωτάθλημα.</p>
   <div class="fgrid">${Array.from({length:goals},(_,i)=>sel(i)).join('')}</div>
   <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="ghost" data-act="closeM">Όχι τώρα</button><button data-act="cupScorSend" data-id="${l.id}|${goals}">Καταχώριση</button></div></div>`)}
Object.assign(A,{
  async cupReport(id){const hs=$('#ch_'+id)?.value,as=$('#ca_'+id)?.value;if(hs===''||as===''||hs==null||as==null)return toast('Συμπλήρωσε και τα δύο σκορ');
    const l=cupLegById(id);if(!l)return;const dec=cupLegDec(l),pw=$('#cw_'+id)?.value||'';
    if(dec&&+hs===+as&&!pw)return toast('Ισόπαλο σκορ: διάλεξε ποια ομάδα πέρασε στα πέναλτι.');
    const file=$('#cp_'+id)?.files?.[0];if(!file&&!l.proof_url)return toast('Ανέβασε πρώτα το screenshot του τελικού σκορ (📷). Χωρίς αυτό η δήλωση δεν γίνεται δεκτή.');
    const ok=await w(async()=>{const proof=await uploadProof(file,'c'+id);await rpc('efel_cup_report',{p_leg:+id,p_hg:+hs,p_ag:+as,p_pens:dec&&+hs===+as?+pw:null,p_proof:proof})},'Το σκορ και το screenshot στάλθηκαν στον αντίπαλο');
    if(ok)await cupAfter(id)},
  async cupConfirm(id){if(await w(()=>rpc('efel_cup_confirm',{p_leg:+id}),'Ο αγώνας Κυπέλλου επιβεβαιώθηκε'))await cupAfter(id)},
  async cupDispute(id){await w(()=>rpc('efel_cup_dispute',{p_leg:+id}),'Καταγράφηκε η διαφωνία. Δηλώστε ξανά το σωστό σκορ');await loadCup()},
  cupAdmin(id){const l=cupLegById(id);if(!l)return;const dec=cupLegDec(l);
    openM(`<div class="box"><div class="bh">Ορισμός σκορ<small>${esc(cupLegLabel(l))}</small></div><p class="small">${tname(l.home)} – ${tname(l.away)}. Το σκορ μπαίνει ως απόφαση διοργάνωσης.</p>
      <div class="row" style="align-items:center;gap:8px">${stepper('cah_'+l.id,'Γκολ γηπεδούχου')}<span class="sep">-</span>${stepper('caa_'+l.id,'Γκολ φιλοξενούμενου')}</div>
      ${dec?`<select id="caw_${l.id}" class="cup-pens" style="margin-top:10px" aria-label="Ποια ομάδα πέρασε, αν ο αγώνας κρίθηκε στα πέναλτι"><option value="">Αν πήγε στα πέναλτι: ποιος πέρασε;</option><option value="${esc(l.home)}">${tname(l.home)}</option><option value="${esc(l.away)}">${tname(l.away)}</option></select>`:''}
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="ghost" data-act="closeM">Άκυρο</button><button data-act="cupAdminGo" data-id="${l.id}">Καταχώριση</button></div></div>`)},
  async cupAdminGo(id){const h=$('#cah_'+id)?.value,a=$('#caa_'+id)?.value,pw=$('#caw_'+id)?.value||'',l=cupLegById(id),dec=l&&cupLegDec(l);if(h===''||a===''||h==null||a==null)return toast('Συμπλήρωσε και τα δύο σκορ');
    if(dec&&+h===+a&&!pw)return toast('Ισόπαλο σκορ: διάλεξε ποια ομάδα πέρασε στα πέναλτι.');
    if(await w(()=>rpc('efel_admin_cup_set',{p_leg:+id,p_hg:+h,p_ag:+a,p_pens:dec&&+h===+a?+pw:null}),'Καταχωρήθηκε')){closeM();await loadCup()}},
  async cupReopen(id){if(!confirm('Ο αγώνας ανοίγει ξανά. Οι επόμενοι αγώνες του ζευγαριού σβήνονται και, αν το ζευγάρι είχε κριθεί, τα πριμ επιστρέφουν και ο νικητής βγαίνει από τον επόμενο γύρο. Συνέχεια;'))return;
    if(await w(()=>rpc('efel_admin_cup_reopen',{p_leg:+id}),'Ο αγώνας άνοιξε ξανά'))await loadCup()},
  cupScor(id){cupScorAsk(id)},
  async cupScorSend(v){const [id,goals]=String(v).split('|'),picks=[];for(let i=0;i<(+goals||0);i++){const x=$(`#cs_${id}_${i}`)?.value;if(x)picks.push(x)}
    if(!picks.length)return toast('Διάλεξε τουλάχιστον έναν σκόρερ ή πάτα «Όχι τώρα»');
    const c={};for(const x of picks)c[x]=(c[x]||0)+1;
    try{await rpc('efel_cup_scorers',{p_leg:+id,p_items:Object.entries(c).map(([p,g])=>({player:+String(p).replace(/^s/,''),goals:g}))});closeM();toast('Οι σκόρερ του Κυπέλλου καταχωρήθηκαν');await loadCup()}
    catch(e){toast(e?.message||'Κάτι πήγε στραβά, δοκίμασε ξανά.')}},
  cupVideo(){openM(`<div class="box"><div class="bh">Κλήρωση Κυπέλλου EFEL<small>Σεζόν ${S.cup[0]?.season_no||''}</small></div><video class="cupdraw-v" src="${CUP_VIDEO}" poster="${CUP_POSTER}" controls playsinline autoplay></video></div>`)}});
async function cupAfter(id){await loadCup();const l=cupLegById(id),mt=myTeam();
  if(l&&mt&&['reported','final'].includes(l.status)&&+(l.home===mt.id?l.hg:l.ag)>0&&!(S.cscor||[]).some(s=>s.leg_id===l.id&&s.club_id===mt.id))cupScorAsk(id)}
{const at=FACE_BADGES.findIndex(x=>x[0]==='transfer')+1;FACE_BADGES.splice(at>0?at:FACE_BADGES.length,0,['cupboot','Σκόρερ Κυπέλλου: ο πρώτος σκόρερ του Κυπέλλου EFEL']);
  BG_INFO.cupboot=['Σκόρερ Κυπέλλου','Πρώτος σκόρερ του Κυπέλλου EFEL αυτή τη σεζόν. Όσοι ισοβαθμούν μοιράζονται το φόντο.']}
{const base=vRules;vRules=function(){const h=base.apply(this,arguments),at='<section class="card"><h2>9. Κόσμος EFEL</h2>';if(!h.includes(at))return h;
  const k=S.cupCfg||{},c=`<section class="card"><h2>Κύπελλο EFEL</h2><ul>
   <li>Παίζουν οι 8 σύλλογοι των managers, νοκ άουτ. Η κλήρωση γίνεται μία φορά τη σεζόν και ορίζει όλο τον πίνακα.</li>
   <li><b>Προημιτελικοί και ημιτελικοί μέσα-έξω:</b> δύο αγώνες, μετράει το σύνολο των γκολ. Τον Α΄ αγώνα τον φιλοξενεί ο πρώτος της κλήρωσης· ο Β΄ ανοίγει μόλις κλείσει ο Α΄.</li>
   <li><b>Ισόπαλο σύνολο:</b> τρίτος αγώνας χρυσού γκολ (έδρα όπως ο Β΄). Περνά όποιος σκοράρει πρώτος· αν δεν μπει γκολ, παράταση και πέναλτι μέσα στο παιχνίδι.</li>
   <li><b>Τελικός:</b> μονός αγώνας, στην ισοπαλία παράταση και πέναλτι μέσα στο παιχνίδι.</li>
   <li><b>Χωρίς προθεσμίες:</b> κάθε αγώνας παίζεται όποτε τον κανονίσουν οι δύο. Το επόμενο ζευγάρι ανοίγει μόλις βγουν και οι δύο αντίπαλοί του.</li>
   <li>Κάθε αγώνας δηλώνεται με screenshot και τον επιβεβαιώνει ο αντίπαλος, όπως στο πρωτάθλημα. Το Κύπελλο δεν μετρά στη βαθμολογία.</li>
   <li>Έπαθλα: <b>${exactMoney(+k.cup_win_bonus||10000)}</b> για κάθε πρόκριση, ο κυπελλούχος επιπλέον <b>${exactMoney(+k.cup_prize_winner||60000)}</b>, ο φιναλίστ <b>${exactMoney(+k.cup_prize_finalist||30000)}</b>.</li>
   <li><b>Σκόρερ Κυπέλλου:</b> κάθε προπονητής δηλώνει τους δικούς του σε κάθε αγώνα (κανονικός χρόνος, παράταση, χρυσό γκολ· όχι τα πέναλτι της διαδικασίας). Δική τους κατάταξη, δεν μετράνε στο πρωτάθλημα ούτε στη φόρμα. Ο πρώτος σκόρερ παίρνει το φόντο «Σκόρερ Κυπέλλου».</li></ul></section>`;
  return h.replace(at,c+at)}}
/* efel-prod332 (Billy 16/12): όταν ανοίγει η μεσοπερίοδος, pop-up μία φορά με την «Ομάδα του Α΄ γύρου» και κουμπί για την ειδική έκδοση
   της εφημερίδας (βάση 101: το φύλλο δημοσιεύεται μόνο του με το άνοιγμα της αγοράς). */
function bxPopHTML(x){const box=bxHTML(x.kind,x.season,x.L,false).replace('<button data-act="closeM">Κλείσιμο</button>','<button class="ghost" data-act="bxPaper">📰 Ειδική έκδοση</button><button data-act="closeM">Κλείσιμο</button>');
  return `<div class="bxpop"><div class="bxpop-fx" aria-hidden="true">${Array.from({length:26},(_,i)=>`<i style="--x:${(i*37+11)%100}%;--d:${((i*7)%10)*.18}s;--r:${(i*53)%360}deg;--s:${(.7+(i%5)*.2).toFixed(2)}"></i>`).join('')}</div>
   <div class="bxpop-rib"><small>ΤΕΛΟΣ Α΄ ΓΥΡΟΥ · ΑΝΟΙΓΕΙ Η ΜΕΣΟΠΕΡΙΟΔΟΣ</small><b>Οι έντεκα του γύρου</b></div>${box}</div>`}
function bxPopMaybe(){try{if(!cfg().windowOpen)return;const x=bxSets().find(s=>s.kind==='half'&&+s.season===+(cfg().seasonNo||S.cup?.[0]?.season_no||1));if(!x)return;
  const k='efel_bxpop_'+x.k;if(localStorage.getItem(k))return;localStorage.setItem(k,'1');
  setTimeout(()=>{if($('#ov')?.hidden!==false)openM(bxPopHTML(x))},900)}catch(e){}}
{const base=vHome;vHome=function(){const h=base.apply(this,arguments);bxPopMaybe();return h}}
Object.assign(A,{bxPaper(){closeM();location.hash='#paper'}});
/* efel-prod334 (Billy 16/12): ακύρωση προσυμφωνίας με ποινή (βάση 102). 24 ώρες από τη στιγμή που έκλεισε· όσες είχαν κλείσει
   πριν από την αλλαγή, ως το άνοιγμα της μεταγραφικής. Με ανοιχτή αγορά δεν ακυρώνεται. */
function preCancelInfo(o){const mt=myTeam();if(!mt||o.status!=='agreed'||(o.from!==mt.id&&o.to!==mt.id)||cfg().windowOpen)return null;
  const C=S.C||{},hrs=+C.preagree_cancel_hours||24,fee=Math.max(+C.preagree_cancel_fee||5000,Math.round((+o.gp||0)*(+C.preagree_cancel_pct||15)/100/100)*100),g=Date.parse(C.preagree_grace_before||'')||0,ts=o.ts||0;
  if(g&&ts<g)return {fee,until:null};const end=ts+hrs*3600e3;return end>Date.now()?{fee,until:end}:null}
function preCancelBox(o){const i=preCancelInfo(o);if(!i)return '';
  return `<div class="precancel"><span class="small muted">Μπορείς να την ακυρώσεις ${i.until?`ως ${esc(fmtDT(new Date(i.until).toISOString()))}`:'ως το άνοιγμα της μεταγραφικής'}, με ποινή <b>${exactMoney(i.fee)}</b>.</span><button class="ghost sm danger" data-act="preCancel" data-id="${esc(o.id)}">Ακύρωση προσυμφωνίας</button></div>`}
Object.assign(A,{async preCancel(id){const o=(S.offers||[]).find(x=>String(x.id)===String(id)),i=o&&preCancelInfo(o);if(!i)return toast('Η προσυμφωνία δεν ακυρώνεται πια.');
  const p=pl(o.pid);if(!confirm(`Ακύρωση της προσυμφωνίας για τον ${p?.name||'παίκτη'};\n\nΘα πληρώσεις ποινή ${exactMoney(i.fee)} και η συμφωνία χάνεται. Δεν αναιρείται.`))return;
  if(await w(()=>rpc('efel_offer_cancel_agreed',{p_offer:+String(id).replace(/^\D+/,'')}),'Η προσυμφωνία ακυρώθηκε'))closeM?.()}});
/* efel-prod335 (Billy 16/12): δύο φόντα μαζί. Όποιος έχει άλλη διάκριση και είναι και στην Ομάδα του γύρου/σεζόν δείχνει
   τον κύκλο μοιρασμένο διαγώνια: αριστερά το κύριο φόντο, δεξιά της ενδεκάδας. Η φωτιά της φόρμας μένει από πάνω όπως πριν. */
{const base=faceBadge;faceBadge=function(p,o){const b=base.apply(this,arguments);if(!b||!p)return b;
  const id=String(p.id).replace(/^s/,''),cid=o?String(o.id).replace(/^s/,''):null,mine=(S.badges||[]).filter(x=>String(x.player_id)===id&&(!cid||String(x.club_id)===cid));
  const k2=['xi_season','xi_half'].find(k=>k!==b.k&&mine.some(x=>x.badge===k));if(!k2||b.k==='form')return b;
  return {...b,k2,t:`${b.t} · ${(BG_INFO[k2]||[k2])[0]}`}}}
/* efel-prod363 (Billy 20/12): οι παίκτες του συλλόγου της διοργάνωσης (EFEL All-Stars) έχουν δικό τους φόντο, μωβ κοσμικό με 11 αστέρια */
BG_INFO.allstars=['EFEL All-Stars','Παίκτης του συλλόγου της διοργάνωσης.'];
{const base=faceBadge;faceBadge=function(p,o){const b=base.apply(this,arguments);return p&&o?.guest?{k:'allstars',t:BG_INFO.allstars[0],hot:!!b?.hot}:b}}
{const base=playerBgs;playerBgs=function(p,o){const r=base.apply(this,arguments);return o?.guest?{...r,L:['allstars',...r.L.filter(k=>k!=='allstars')]}:r}}
/* efel-prod336 (Billy 16/12): έκτακτος παίκτης για το ελάχιστο θέσης (βάση 103). Όταν μια κίνηση κόβεται επειδή ο σύλλογος θα έπεφτε
   κάτω από το ελάχιστο μιας θέσης, προτείνεται έκτακτος παίκτης χαμηλού rating για 5 εκ. και μετά η κίνηση ξαναγίνεται μόνη της. */
const EMC_Z={'τερματοφύλακες':'GK','αμυντικούς':'DEF','μέσους':'MID','επιθετικούς':'FWD'},EMC_N={GK:'τερματοφύλακα',DEF:'αμυντικό',MID:'μέσο',FWD:'επιθετικό'};
let emcRetry=null;
function emcParse(msg){const m=String(msg||'').match(/^(?:(.+?): )?Ο σύλλογος πρέπει να κρατά τουλάχιστον (\d+) (τερματοφύλακες|αμυντικούς|μέσους|επιθετικούς) \(θα έμεναν (\d+)\)/);if(!m)return null;
  const mt=myTeam();if(!mt||(m[1]&&m[1]!==mt.name))return null;return {z:EMC_Z[m[3]],need:+m[2],have:+m[4],n:Math.max(1,Math.min(3,+m[2]-+m[4]))}}
function emcAsk(x){const v2=rulesV2(),mxo=+(S.C||{}).emergency_cover_max_ovr||65,fee=+(S.C||{}).emergency_cover_fee||5000,L=v2?[]:(S.emList||[]).filter(r=>(r.zone||r.z)===x.z).slice(0,x.n),nm=EMC_N[x.z];
  openM(`<div class="box"><div class="bh">Λείπει ${x.n>1?x.n+' ':''}${nm}<small>για να γίνει η κίνηση</small></div>
   <p>Αν γίνει αυτή η κίνηση, θα σου μείνουν <b>${x.have}</b> στη θέση και το ελάχιστο είναι <b>${x.need}</b>.</p>
   <p>Μπορείς να πάρεις τώρα ${x.n>1?x.n+' έκτακτους παίκτες':'έναν έκτακτο παίκτη'} ${v2?`ως ${mxo} OVR, στην αξία ${x.n>1?'τους':'του'}:`:'χαμηλού rating για'} <b>${exactMoney(fee*x.n)}</b>. Μπαίνει${x.n>1?'ουν':''} αμέσως στο ρόστερ σου, ακόμα και με κλειστή αγορά, και η κίνηση ξαναγίνεται μόνη της.</p>
   ${L.length?`<div class="emc-list">${L.map(r=>{const p=pl(spid(r.player_id||r.id));return p?`<div class="emc-p">${faceDisc(p,40)}<span><b>${esc(p.name)}</b><small>${esc(p.pos)} · OVR ${p.ovr}</small></span></div>`:''}).join('')}</div>`:''}
   <p class="small muted">Αν πατήσεις «Όχι», δεν αλλάζει τίποτα: η πρόταση ή η κίνησή σου μένει όπως ήταν και μπορείς να την ξανακάνεις αργότερα.</p>
   <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="ghost" data-act="closeM">Όχι</button><button data-act="emcGo" data-id="${x.z}|${x.n}">Πάρε ${x.n>1?'τους':'τον'} για ${exactMoney(fee*x.n)}</button></div></div>`)}
{const base=w;w=async function(fn,ok){let err=null;const r=await base(async()=>{try{return await fn()}catch(e){err=e;throw e}},ok);
  if(!r&&err){const x=emcParse(err.message);if(x){emcRetry={fn,ok};setTimeout(()=>emcAsk(x),50)}}return r}}
Object.assign(A,{async emcGo(v){const [z,n]=String(v).split('|');let names='';
  try{names=await rpc('efel_emergency_cover',{p_zone:z,p_n:+n||1})}catch(e){return toast(e?.message||'Κάτι πήγε στραβά, δοκίμασε ξανά.')}
  closeM();toast(`Μπήκε${names&&names.includes(',')?'αν':''} στο ρόστερ: ${names}`);await loadAll();
  const r=emcRetry;emcRetry=null;if(r)await w(r.fn,r.ok)}});
/* efel-prod337 (Billy 16/12): Λίστα πώλησης (βάση 104). Ο manager βάζει έως 10 παίκτες· τη βλέπουν όλοι· οι αυτόματοι κάνουν
   προτάσεις με δικό τους όριο· σπάνια δύο αυτόματοι ανεβαίνουν ο ένας πάνω στον άλλον. */
S.slist=[];
{const base=loadExtras;loadExtras=async function(user){await base(user);if(S.me!==user||!sb)return;
  try{const {data,error}=await sb.from('sale_list').select('player_id,club_id,listed_at');S.slist=error?[]:(data||[]).map(x=>({pid:spid(x.player_id),club:sid(x.club_id),at:x.listed_at}))}catch(e){S.slist=[]}}}
function slOn(pid){return (S.slist||[]).find(x=>String(x.pid)===String(pid)&&ownerOf(x.pid)?.id===x.club)}
function slMine(){const mt=myTeam();return mt?(S.slist||[]).filter(x=>x.club===mt.id&&ownerOf(x.pid)?.id===mt.id):[]}
function slAll(){return (S.slist||[]).filter(x=>ownerOf(x.pid)?.id===x.club&&pl(x.pid))}
const SL_HELP='<p>Βάζεις στη λίστα έως 10 παίκτες που θέλεις να πουλήσεις. Τη λίστα τη βλέπουν όλοι οι managers και μπορούν να σου κάνουν πρόταση.</p><p>Οι αυτόματοι σύλλογοι κοιτάζουν τη λίστα και κάνουν προτάσεις, χωριστά από τις κανονικές: έως 1 + όσοι παίκτες είναι στη λίστα την εβδομάδα (το πολύ 5). Η πρώτη πρόταση είναι περίπου στο 85% της αξίας, μαζί με τη φόρμα. Αν ο σύλλογος τον χρειάζεται, στη διαπραγμάτευση ανεβαίνει ως το 110%· αλλιώς μένει κάτω από την αξία.</p><p>Σπάνια ενδιαφέρονται δύο σύλλογοι μαζί, πιο συχνά για παίκτη σε φόρμα ή με διάκριση. Τότε ανεβαίνουν ο ένας πάνω στον άλλον, ως το 130% της αξίας.</p><p>Με ανοιχτή αγορά οι προτάσεις έρχονται πολύ πιο γρήγορα. Με το «Ζήτα πρόταση» παίρνεις αμέσως πρόταση αυτόματου για έναν παίκτη της λίστας σου: μία φορά για κάθε παίκτη σε κάθε μεταγραφική (ή μία φορά τη μέρα με κλειστή αγορά), για να μην πατήσεις «Ολοκλήρωσα» χωρίς να έχεις δει προτάσεις.</p><p>Ο παίκτης μένει στη λίστα ώσπου να τον βγάλεις ή να πουληθεί. Με κλειστή αγορά, η αποδοχή είναι προσυμφωνία.</p>';
function slRow(){const n=slAll().length,m=slMine().length;
  return `<div class="hl-row slist-row"><button type="button" class="hl-btn" data-act="saleList"><span class="hl-ic">📋</span><span class="hl-tx"><small>ΛΙΣΤΑ ΠΩΛΗΣΗΣ</small><b>${n?`${n} ${n===1?'παίκτης':'παίκτες'} προς πώληση${m?` · ${m} δικοί σου`:''}`:'Κανένας παίκτης ακόμα'}</b></span><span class="hl-go">▶</span></button></div>`}
{const base=vTransfers;vTransfers=function(){const h=base.apply(this,arguments),i=h.indexOf('</h1>');return i<0?h:h.slice(0,i+5)+slRow()+h.slice(i+5)}}
{const base=playerHTML;playerHTML=function(pid){const h=base.apply(this,arguments),p=pl(pid),o=ownerOf(pid),mt=myTeam(),on=slOn(pid);if(!p||!o||o.is_auto)return h;
  let b='';if(mt&&o.id===mt.id&&cfg().phase==='season')b=`<div class="slist-ctl${on?' on':''}"><span>${on?`📋 Στη λίστα πώλησης από ${esc(fmtDT(on.at))}`:'📋 Θες να τον πουλήσεις;'}${helpBubble('Λίστα πώλησης',SL_HELP)}</span>${on&&slCanReq(pid)?`<button class="sm" data-act="slistReq" data-id="${esc(pid)}">Ζήτα πρόταση τώρα</button>`:''}<button class="${on?'ghost ':''}sm" data-act="slistToggle" data-id="${esc(pid)}">${on?'Βγάλ’ τον από τη λίστα':'Βάλ’ τον στη λίστα πώλησης'}</button></div>`;
  else if(on)b=`<div class="slist-ctl on"><span>📋 Η ${esc(o.name)} τον έχει στη λίστα πώλησης.</span></div>`;
  if(!b)return h;const k=h.indexOf('<div class="kv">');return k<0?h+b:h.slice(0,k)+b+h.slice(k)}}
function slModal(){const L=slAll(),mt=myTeam(),by={};L.forEach(x=>(by[x.club]=by[x.club]||[]).push(x));
  const row=x=>{const p=pl(x.pid),f=formOf(x.pid),b=faceBadge(p,ownerOf(x.pid)),mine=mt&&x.club===mt.id;
    return `<div class="sl-p"><div class="sl-who" role="button" tabindex="0" data-act="pinfo" data-id="${esc(x.pid)}">${faceDisc(p,44)}<span><b>${esc(p.name)}</b><small>${esc(p.pos)} · OVR ${p.ovr}${f&&f.pct>0?` · 🔥 +${f.pct}%`:''}${b&&b.k!=='form'?` · ${esc((BG_INFO[b.k]||[b.k])[0])}`:''}</small><em class="sl-v">${exactMoney(p.price)}</em></span></div>
      ${mine?`${slCanReq(x.pid)?`<button class="sm" data-act="slistReq" data-id="${esc(x.pid)}">Ζήτα πρόταση</button>`:''}<button class="ghost sm" data-act="slistToggle" data-id="${esc(x.pid)}">Βγάλ’ τον</button>`:mt&&['season','offseason'].includes(cfg().phase)?`<button class="sm" data-act="offer" data-id="${esc(x.pid)}">Πρόταση</button>`:''}</div>`};
  openM(`<div class="box slist"><div class="bh">📋 Λίστα πώλησης<small>${L.length} ${L.length===1?'παίκτης':'παίκτες'}</small></div>
    <div class="friendly-help">${helpBubble('Πώς λειτουργεί η λίστα πώλησης;',slHelp())}</div>
    ${L.length?Object.entries(by).sort((a,b)=>(mt&&+a[0]===mt.id?-1:0)-(mt&&+b[0]===mt.id?-1:0)).map(([c,R])=>{const t=team(sid(c))||team(+c);return `<div class="sl-club"><h3>${t?crest(t,24)+' '+esc(t.name):''}</h3>${R.sort((a,b)=>pl(b.pid).ovr-pl(a.pid).ovr).map(row).join('')}</div>`}).join(''):'<p class="small muted">Κανένας παίκτης στη λίστα. Βάζεις παίκτη από την καρτέλα του, με το «Βάλ’ τον στη λίστα πώλησης».</p>'}
    <div class="row" style="justify-content:flex-end;margin-top:10px"><button data-act="closeM">Κλείσιμο</button></div></div>`)}
Object.assign(A,{saleList(){slModal()},
  async slistToggle(pid){const on=!!slOn(pid);const ok=await w(()=>rpc('efel_sale_list_set',{p_player:npid(pid),p_on:!on}),on?'Βγήκε από τη λίστα πώλησης':'Μπήκε στη λίστα πώλησης. Οι αυτόματοι σύλλογοι θα τον δουν.');
    if(ok&&$('#ov')&&!$('#ov').hidden){if($('.box.slist'))slModal();else openM(playerHTML(pid),{replace:true})}}});
/* efel-prod338 (Billy 16/12): ευέλικτος ρυθμός λίστας (βάση 105). «Ζήτα πρόταση» για παίκτη της λίστας και προειδοποίηση πριν το
   «Ολοκλήρωσα μεταγραφές» όταν υπάρχουν προτάσεις που περιμένουν απάντηση ή παίκτες της λίστας χωρίς πρόταση. */
function slCanReq(pid){const mt=myTeam();if(!mt||cfg().phase!=='season')return false;return !(S.offers||[]).some(o=>String(o.pid)===String(pid)&&['open','agreed'].includes(o.status))}
Object.assign(A,{async slistReq(pid){const ok=await w(async()=>{const n=await rpc('efel_list_request',{p_player:npid(pid)});S._slreq=n},'');
  if(ok){toast(S._slreq>1?'Ήρθαν δύο προτάσεις: δες τις Μεταγραφές.':'Ήρθε πρόταση: δες τις Μεταγραφές.');if($('.box.slist'))slModal();else if($('#ov')&&!$('#ov').hidden)openM(playerHTML(pid),{replace:true})}}});
{const base=A.paceVote;A.paceVote=async function(on){const st=S.pace?.stage,mt=myTeam();
  if(on==='1'&&mt&&['mid','pre','off'].includes(st)){const wait=(S.offers||[]).filter(o=>o.status==='open'&&o.turn===mt.id).length,
    noOff=slMine().filter(x=>!(S.offers||[]).some(o=>String(o.pid)===String(x.pid)&&['open','agreed'].includes(o.status))).length;
    if(wait||noOff){const L=[];if(wait)L.push(`• ${wait} ${wait===1?'πρόταση περιμένει':'προτάσεις περιμένουν'} απάντησή σου. Αν κλείσει η αγορά, η αποδοχή γίνεται προσυμφωνία για την επόμενη μεταγραφική.`);
      if(noOff)L.push(`• ${noOff} ${noOff===1?'παίκτης της λίστας πώλησής σου δεν έχει':'παίκτες της λίστας πώλησής σου δεν έχουν'} πρόταση. Μπορείς να πατήσεις «Ζήτα πρόταση» στη λίστα πώλησης.`);
      if(!confirm('Πριν ολοκληρώσεις τις μεταγραφές:\n\n'+L.join('\n\n')+'\n\nΝα ολοκληρώσω τώρα;'))return}}
  return base.apply(this,arguments)}}
/* efel-prod339 (Billy 17/12): η αποδοχή πρότασης μεταξύ managers κλείνει τη συμφωνία (βάση 109)· ανώνυμος Ρουφιάνο για τους ελεύθερους.
   Αιώνιοι αντίπαλοι (βάση 108) και ανακοίνωση σχέσεων συλλόγων. Οι αιώνιοι βγαίνουν στη μεσοπερίοδο
   από τα δεδομένα του Α΄ γύρου· η νίκη στο ντέρμπι τους στο πρωτάθλημα δίνει +25% στο πριμ νίκης. */
const REL_LV=n=>n>=30?'Αδελφοποιημένοι σύλλογοι':n>=10?'Φιλικά σωματεία':n>=5?'Γνώριμοι σύλλογοι':'';
function rivSeason(){return +(cfg().seasonNo||1)}
function rivPair(a,b){return (S.rivals||[]).find(r=>+r.season_no===rivSeason()&&((String(r.club_a)===a&&String(r.club_b)===b)||(String(r.club_a)===b&&String(r.club_b)===a)))||null}
function rivOf(id){const r=(S.rivals||[]).find(x=>+x.season_no===rivSeason()&&(String(x.club_a)===id||String(x.club_b)===id));return r?{r,other:String(r.club_a)===id?String(r.club_b):String(r.club_a)}:null}
function rivPct(){return +(S.C?.rival_win_pct??25)||25}
function rivWhy(r){const w=r?.why||{},o=[],ab=id=>esc(team(String(id))?.short||team(String(id))?.abbr||team(String(id))?.name||'');
  if(Array.isArray(w.close)&&w.close.length)o.push(`κλειστό ματς στο πρωτάθλημα (${w.close.map(x=>`${ab(x.h)} ${x.hg}-${x.ag} ${ab(x.a)}`).join(', ')})`);
  if(w.near&&Array.isArray(w.pts))o.push(`δίπλα στη βαθμολογία (${w.pts[0]} και ${w.pts[1]} βαθμοί)`);
  if(Array.isArray(w.saga)&&w.saga.length)o.push(`μάχη στον Ρουφιάνο για ${w.saga.map(p=>esc(pl(spid(p))?.name||'')).join(', ')}`);
  if(w.cup)o.push('ζευγάρι στο Κύπελλο');
  if(Array.isArray(w.trade)&&w.trade.length)o.push(`μεταγραφή μεταξύ τους (${w.trade.map(p=>esc(pl(spid(p))?.name||'')).join(', ')})`);
  if(+w.friendly>0)o.push(`${w.friendly} ${+w.friendly===1?'φιλικό':'φιλικά'}`);
  return o.join(' · ')}
function relLevel(a,b){const r=(S.relationships||[]).find(x=>(String(x.club_a)===a&&String(x.club_b)===b)||(String(x.club_a)===b&&String(x.club_b)===a));return r?{n:r.played,lv:REL_LV(r.played)}:{n:0,lv:''}}
{const base=loadExtras;loadExtras=async function(){const out=await base.apply(this,arguments);
  try{const {data,error}=await sb.from('efel_rivals').select('*');S.rivals=error?[]:data||[]}catch(e){S.rivals=[]}return out}}
{const base=derbyTag;derbyTag=function(m){const h=base.apply(this,arguments);if(!m||!rivPair(m.home,m.away)||S.leagues.find(l=>l.id===m.league_id)?.kind!=='human'||+m.md<=+(cfg().windowMid||7))return h;
  const t=m.status==='final'?'⚔ Ντέρμπι αιωνίων':`⚔ Ντέρμπι αιωνίων · +${rivPct()}% πριμ νίκης`;
  return `<div class="derby riv">${t}</div>`+h.replace(/<div class="derby re">[^<]*<\/div>/,'')}}
{const base=relHTML;relHTML=function(t){const h=base.apply(this,arguments),mt=myTeam();if(!mt||!t||mt.id===t.id)return h;
  const rv=rivPair(mt.id,t.id),rl=relLevel(mt.id,t.id),at='<div class="rel-sec"><h4>ΠΡΩΤΑΘΛΗΜΑ</h4>';
  let add='';
  if(rv)add+=`<div class="rel-sec rel-riv"><h4>⚔ ΑΙΩΝΙΟΙ ΑΝΤΙΠΑΛΟΙ</h4><p>${rivWhy(rv)}</p><small class="muted">Νίκη μεταξύ σας στο πρωτάθλημα: +${rivPct()}% στο πριμ νίκης.</small></div>`;
  if(rl.lv)add+=`<div class="rel-sec rel-lv"><h4>🤝 ${esc(rl.lv.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase())}</h4><p>${rl.n} φιλικά μεταξύ σας${rl.n<10?` · «Φιλικά σωματεία» στα 10`:rl.n<30?` · «Αδελφοποιημένοι» στα 30`:''}</p></div>`;
  return add&&h.includes(at)?h.replace(at,add+at):h}}
{const base=friendlyProgress;friendlyProgress=function(mt){const h=base.apply(this,arguments),x=mt&&rivOf(mt.id);if(!x)return h;const o=team(x.other);
  return `<div class="rival-chip" data-act="tinfo" data-id="${esc(x.other)}" role="button" tabindex="0"><span class="rc-k">⚔ Αιώνιος αντίπαλος</span>${o?crest(o,26):''}<b>${tname(x.other)}</b></div>`+h}}
function rivPopHTML(){const L=(S.rivals||[]).filter(r=>+r.season_no===rivSeason()).sort((a,b)=>b.score-a.score),mt=myTeam();
  const row=r=>{const a=String(r.club_a),b=String(r.club_b),me=mt&&(mt.id===a||mt.id===b);
    return `<div class="rp-row${me?' me':''}"><div class="rp-vs"><span>${crest(team(a),40)}<b>${tname(a)}</b></span><i>⚔</i><span>${crest(team(b),40)}<b>${tname(b)}</b></span></div><p>${rivWhy(r)}</p></div>`};
  return `<div class="bxpop rivpop"><div class="bxpop-rib"><small>ΜΕΣΟΠΕΡΙΟΔΟΣ · ΣΕΖΟΝ ${rivSeason()}</small><b>Αιώνιοι αντίπαλοι</b></div>
   <p class="rp-lead">Βγήκαν από όσα έγιναν στον Α΄ γύρο: κλειστά ματς, βαθμολογία, μάχες στον Ρουφιάνο, Κύπελλο, μεταγραφές και φιλικά. Στο 2ο μισό η νίκη στο ντέρμπι των αιωνίων δίνει <b>+${rivPct()}% στο πριμ νίκης</b>.</p>
   ${L.map(row).join('')}<div class="row" style="justify-content:center"><button data-act="closeM">Κλείσιμο</button></div></div>`}
function rivPopMaybe(){try{const L=(S.rivals||[]).filter(r=>+r.season_no===rivSeason());if(!L.length)return;const k='efel_rivpop_'+rivSeason();if(localStorage.getItem(k))return;
  setTimeout(()=>{if($('#ov')?.hidden===false)return;try{localStorage.setItem(k,'1')}catch(e){}openM(rivPopHTML())},1600)}catch(e){}}
function rivStrip(){const mt=myTeam(),x=mt&&rivOf(mt.id);if(!x)return '';
  const left=S.allMatches.some(m=>m.status!=='final'&&+m.md>+(cfg().windowMid||7)&&((m.home===mt.id&&m.away===x.other)||(m.home===x.other&&m.away===mt.id)));if(!left)return '';
  const fresh=Date.now()-Date.parse(x.r.published_at||0)<48*3600e3;
  return `<div class="hl-row rivstrip-row"><button type="button" class="hl-btn" data-act="rivPop"><span class="hl-ic">⚔</span><span class="hl-tx"><small>ΑΙΩΝΙΟΣ ΑΝΤΙΠΑΛΟΣ${fresh?' · ΝΕΟ':''}</small><b>${tname(x.other)} · +${rivPct()}% πριμ νίκης στο ντέρμπι</b></span><span class="hl-go">▶</span></button></div>`}
/* efel-prod340 (Billy 17/12): χωρίς λωρίδα αιωνίων στην Αρχική, μόνο το pop-up μία φορά */
{const base=vHome;vHome=function(){const h=base.apply(this,arguments);rivPopMaybe();return h}}
Object.assign(A,{rivPop(){openM(rivPopHTML())}});
{const base=vRules;vRules=function(){const h=base.apply(this,arguments),at='<section class="card"><h2>9. Κόσμος EFEL</h2>';if(!h.includes(at)||!(S.rivals||[]).length)return h;
  const c=`<section class="card" id="r-rivals"><h2>Αιώνιοι αντίπαλοι και σχέσεις συλλόγων</h2><ul>
   <li><b>Αιώνιοι αντίπαλοι:</b> βγαίνουν αυτόματα στη μεταγραφική μεσοπεριόδου, από τα δεδομένα του Α΄ γύρου. Κάθε σύλλογος έχει έναν, και το ζευγάρι είναι αμοιβαίο.</li>
   <li>Πόντοι ανά ζευγάρι: κλειστό ματς πρωταθλήματος (ισοπαλία ή διαφορά 1 γκολ) +3, ως 3 βαθμούς διαφορά στη βαθμολογία +2, μάχη στον Ρουφιάνο για τον ίδιο παίκτη +3, ζευγάρι στο Κύπελλο +3, μεταγραφή μεταξύ τους +2, κάθε φιλικό +1. Τα ζευγάρια βγαίνουν έτσι ώστε να μαζεύουν όλα μαζί τους περισσότερους πόντους.</li>
   <li>Νίκη στον αγώνα πρωταθλήματος με τον αιώνιο στο 2ο μισό: <b>+${rivPct()}% στο πριμ νίκης</b> (${exactMoney(Math.round((+S.C?.win_bonus||18000)*(1+rivPct()/100)))} αντί για ${exactMoney(+S.C?.win_bonus||18000)}).</li>
   <li><b>Σχέσεις από φιλικά:</b> στα 5 φιλικά μεταξύ δύο συλλόγων γίνονται «Γνώριμοι σύλλογοι», στα 10 «Φιλικά σωματεία», στα 30 «Αδελφοποιημένοι σύλλογοι». Οι δύο managers παίρνουν ειδοποίηση, βγαίνει νέο στη λίγκα και ο τίτλος φαίνεται στην καρτέλα της σχέσης.</li></ul></section>`;
  return h.replace(at,c+at)}}
/* efel-prod341 (Billy 17/12 08:54): λειτουργία συντήρησης. config.maintenance = {on:true, text} κλείνει την πρόσβαση σε όλους τους managers
   με οθόνη πάνω από τη σελίδα· ο διοργανωτής (is_admin) μπαίνει κανονικά με μια λωρίδα ειδοποίησης. Σβήνει μόνο του όταν φύγει το κλειδί. */
function maintOn(){const m=S.C?.maintenance??S.maintPre;return !!(m&&(m===true||m.on))}
function maintText(){const m=S.C?.maintenance??S.maintPre;return (m&&typeof m==='object'&&m.text)||'Η EFEL είναι σε συντήρηση. Η πρόσβαση έχει κλείσει προσωρινά για όλους. Θα ενημερωθείτε μόλις ανοίξει ξανά.'}
function maintApply(){let el=document.getElementById('maint-ov');const on=maintOn();
  if(!on){if(el)el.remove();document.getElementById('maint-bar')?.remove();return}
  if(S.owner){if(el)el.remove();if(!document.getElementById('maint-bar')){const b=document.createElement('div');b.id='maint-bar';b.textContent='🛠 Συντήρηση: οι managers δεν έχουν πρόσβαση. Εσύ βλέπεις κανονικά.';document.body.appendChild(b)}return}
  document.getElementById('maint-bar')?.remove();
  if(!el){el=document.createElement('div');el.id='maint-ov';el.setAttribute('role','alertdialog');document.body.appendChild(el)}
  const html=`<div class="mt-box"><div class="mt-ic">🛠</div><h1>Συντήρηση</h1><p>${esc(maintText())}</p><small>eFootball Evolution League</small></div>`;
  if(el.innerHTML!==html)el.innerHTML=html}
{const base=render;render=function(){const r=base.apply(this,arguments);try{maintApply()}catch(e){}return r}}
(async()=>{try{if(!sb)return;const {data}=await sb.from('config').select('value').eq('key','maintenance').maybeSingle();S.maintPre=data?.value??null;maintApply()}catch(e){}})();
/* efel-prod342 (Billy 17/12, βάση 110): ποινή ακύρωσης 15%, όριο 2 διεκδικήσεων, νίκη-έκπληξη, ανάκαμψη (ισχύουν αμέσως)·
   λίστα πώλησης 75–90% με όριο 4 και έκτακτος ως 65 OVR (από το κλείσιμο της μεσοπεριόδου της 1ης σεζόν). */
function rulesV2(){const C=S.C||{};return (+C.season_no||1)>1||!!((C.pace||{}).mid_close_at)}
const SL_HELP_V2='<p>Βάζεις στη λίστα έως 10 παίκτες που θέλεις να πουλήσεις. Τη λίστα τη βλέπουν όλοι οι managers και μπορούν να σου κάνουν πρόταση.</p><p>Οι αυτόματοι σύλλογοι κοιτάζουν τη λίστα και κάνουν προτάσεις, χωριστά από τις κανονικές. Η πρώτη πρόταση είναι περίπου στο 75% της αξίας και στη διαπραγμάτευση φτάνει ως το 90%. Η φόρμα και οι διακρίσεις μετράνε μέσα στην αξία, άρα ανεβάζουν και τα δύο.</p><p>Σπάνια ενδιαφέρονται δύο σύλλογοι μαζί, πιο συχνά για παίκτη σε φόρμα ή με διάκριση. Τότε ανεβαίνουν ο ένας πάνω στον άλλον, ως το 110% της αξίας.</p><p><b>Έως 4 πωλήσεις από τη λίστα σε κάθε μεταγραφική.</b> Οι συμφωνίες με άλλον manager δεν μετράνε σε αυτό το όριο.</p><p>Με το «Ζήτα πρόταση» παίρνεις αμέσως πρόταση αυτόματου για έναν παίκτη της λίστας σου: μία φορά για κάθε παίκτη σε κάθε μεταγραφική (ή μία φορά τη μέρα με κλειστή αγορά).</p><p>Ο παίκτης μένει στη λίστα ώσπου να τον βγάλεις ή να πουληθεί. Με κλειστή αγορά, η αποδοχή είναι προσυμφωνία.</p>';
function slHelp(){return rulesV2()?SL_HELP_V2:SL_HELP+'<p><b>Από το κλείσιμο αυτής της μεταγραφικής</b> αλλάζουν οι όροι: πρώτη πρόταση 75% της αξίας, ταβάνι 90% (110% όταν ενδιαφέρονται δύο σύλλογοι) και έως 4 πωλήσεις από τη λίστα σε κάθε μεταγραφική.</p>'}
{const base=vRules;vRules=function(){const h=base.apply(this,arguments),at='<section class="card"><h2>9. Κόσμος EFEL</h2>';if(!h.includes(at))return h;
  const C=S.C||{},ub=C.upset_bonus||{},gap=+ub.gap||6,up=+ub.pct||50,fm=+ub.from_md||4,wb=+C.win_bonus||18000,db=+C.draw_bonus||6000,rp=+C.recovery_per_point||3000,
    lt=C.list_terms_v2||{},cp=+C.preagree_cancel_pct||15,cf=+C.preagree_cancel_fee||5000,cl=+C.saga_claims_window_max||2,mxo=+C.emergency_cover_max_ovr||65,v2=rulesV2(),
    when=v2?'Ισχύει.':'Ισχύει από το κλείσιμο της μεταγραφικής μεσοπεριόδου.';
  const c=`<section class="card" id="r-1712"><h2>Αλλαγές της 17/12</h2><ul>
   <li><b>Νίκη-έκπληξη:</b> αν πάρεις αποτέλεσμα από σύλλογο που έχει ${gap} ή περισσότερους βαθμούς πάνω από σένα πριν από το ματς, το πριμ ανεβαίνει κατά ${up}%: νίκη ${exactMoney(Math.round(wb*(1+up/100)))} αντί για ${exactMoney(wb)}, ισοπαλία ${exactMoney(Math.round(db*(1+up/100)))} αντί για ${exactMoney(db)}. Δεν ισχύει στις ${fm-1} πρώτες αγωνιστικές κάθε σεζόν.</li>
   <li><b>Ανάκαμψη:</b> ${exactMoney(rp)} για κάθε βαθμό στον Β΄ γύρο πάνω από όσους έκανες στον Α΄. Ισχύει για όλους και πληρώνεται μαζί με το πριμ του αγώνα, μόλις περάσεις το δικό σου όριο.</li>
   <li><b>Ακύρωση προσυμφωνίας:</b> η ποινή είναι ${cp}% του ποσού της συμφωνίας, με ελάχιστο ${exactMoney(cf)}.</li>
   <li><b>Διεκδικήσεις ελεύθερων:</b> έως ${cl} νέες διεκδικήσεις ανά σύλλογο σε κάθε μεταγραφική. Το +${cfg().sagaClaim||35}% μένει.</li>
   <li><b>Λίστα πώλησης:</b> πρώτη πρόταση ${+lt.first||75}% της αξίας, ταβάνι ${+lt.cap||90}% (${+lt.cap_rival||110}% όταν ενδιαφέρονται δύο αυτόματοι), και έως ${+lt.max_sales||4} πωλήσεις από τη λίστα σε κάθε μεταγραφική. ${when}</li>
   <li><b>Έκτακτος παίκτης:</b> έως ${mxo} OVR, στην αξία του. ${when}</li>
   <li><b>Ελεύθερος χωρίς διεκδίκηση:</b> αν στις 24 ώρες δεν έχει μπει άλλος σύλλογος, η συμφωνία κλείνει αμέσως και ο παίκτης έρχεται στο ρόστερ, χωρίς να περιμένει τις 48 ώρες.</li>
   <li><b>Απόρριψη κατά λάθος:</b> για 10 λεπτά υπάρχει κουμπί «Αναίρεση» πάνω στην ίδια την πρόταση, στις Μεταγραφές.</li></ul></section>`;
  return h.replace(at,c+at)}}
/* efel-prod343 (Billy 17/12, μετά από Βασίλη/Kitchee): η «Αναίρεση» μένει πάνω στην ίδια την πρόταση για όσο τη δέχεται η βάση (10′),
   όχι μόνο στο μήνυμα των 30″. Βάση 111: συμφωνία ελεύθερου χωρίς διεκδίκηση κλείνει στις 24 ώρες. */
function offerUndoBox(o){const mt=myTeam();if(!mt||!o)return '';const mins=+(S.C||{}).offer_undo_min||10,end=(o.ts||0)+mins*60e3;
  const mine=(o.status==='rejected'&&o.to===mt.id)||(o.status==='cancelled'&&o.from===mt.id);
  if(!mine||end<=Date.now()||/ποινή/.test(o.note||''))return '';
  return `<div class="precancel"><span class="small muted">Την έκλεισες κατά λάθος; Ανοίγει ξανά όπως ήταν, ως τις ${esc(new Date(end).toLocaleTimeString('el-GR',{hour:'2-digit',minute:'2-digit'}))}.</span><button class="ghost sm" data-act="offerUndo" data-id="${esc(o.id)}">Αναίρεση</button></div>`}
Object.assign(A,{async offerUndo(id){await w(()=>rpc('efel_offer_undo',{p_offer:+String(id).replace(/^\D+/,'')}),'Η πρόταση άνοιξε ξανά, όπως ήταν')}});
/* efel-prod363 (Billy 20/12): η ειδοποίηση ανοίγει ό,τι αφορά, μέσα στην εφαρμογή ή από το κινητό (push).
   Σύνδεσμοι: #n:<id ειδοποίησης> · #fr:<φιλικό> (παράθυρο φιλικού: ώρα, σκορ, επιβεβαίωση) · #md:<αγώνας> · #offer:<πρόταση>
   · #p:<παίκτης> · #live:f64 / #live:m12 (μετάδοση) · #hl:<highlight>. Οι νέες ειδοποιήσεις της βάσης (121) έχουν ήδη τέτοιο url·
   για τις παλιές βρίσκουμε τον στόχο από το ref ή από τα ονόματα στον τίτλο. */
const DEEP_RE=/^(n|fr|md|offer|p|live|hl):(.+)$/,DEEP_PAGE={fr:'#matches',md:'#matches',live:'#matches',offer:'#transfers',hl:'#home'};
function noteDeep(n){const u=String(n?.url||''),r=String(n?.ref||''),t=`${n?.title||''} ${n?.body||''}`,mt=myTeam();let m;
  if(/^#(fr|md|offer|p|live|hl):/.test(u))return u;
  if((m=r.match(/^live:([fmc]\d+)/)))return '#live:'+m[1];
  if((m=r.match(/^hl:(\d+)/)))return '#hl:'+m[1];
  const nm=id=>(team(id)?.name||'').trim(),has=id=>{const x=nm(id);return x&&t.includes(x)},ts=x=>Date.parse(x.updated_at||x.created_at||0)||0;
  if(mt&&(n.kind==='friendly'||(n.kind==='live'||/live/i.test(n.title||''))&&/φιλικ/i.test(t))){
    const L=(S.friendlies||[]).filter(f=>(f.home===mt.id||f.away===mt.id)&&has(f.home===mt.id?f.away:f.home));
    const want=/Σκορ φιλικού/.test(n.title)?'reported':/Κλείστηκε/.test(n.title)?'scheduled':/Πρόσκληση|Νέα ώρα/.test(n.title)?'proposed':/Διαφωνία/.test(n.title)?'disputed':null;
    const f=L.filter(f=>!want||f.status===want).sort((a,b)=>ts(b)-ts(a))[0]||L.sort((a,b)=>ts(b)-ts(a))[0];if(f)return '#fr:'+f.id}
  if(mt&&n.kind==='match'){const md=+(t.match(/\((\d+)η αγωνιστική\)/)||[])[1]||null;
    const L=S.allMatches.filter(x=>(x.home===mt.id||x.away===mt.id)&&has(x.home)&&has(x.away)&&(!md||x.md===md));
    const x=L.find(x=>x.status!=='final')||L[0];if(x)return '#md:'+x.id}
  if(mt&&n.kind==='offer'&&(m=(n.title||'').match(/για τον (.+?)(?::|$)/))){const who=m[1].trim();
    const o=(S.offers||[]).filter(o=>(o.from===mt.id||o.to===mt.id)&&pl(o.pid)?.name===who).sort((a,b)=>(b.status==='open')-(a.status==='open')||String(b.id).localeCompare(String(a.id),undefined,{numeric:true}))[0];
    if(o)return '#offer:'+o.id}
  return u.startsWith('#')?u:'#home'}
/* ανοίγοντας από push με κλειστή εφαρμογή, τα φιλικά/προτάσεις μπορεί να φορτώνουν ακόμα: περιμένουμε λίγο (ως ~5″) */
async function deepWait(k,v){const ok=()=>k==='fr'||k==='live'&&v[0]==='f'?(S.friendlies||[]).some(f=>String(f.id)===String(v).replace(/^f/,'')):k==='live'&&v[0]==='c'?!!cupLegById(v.slice(1)):k==='md'||k==='live'?S.allMatches.some(x=>String(x.id)===String(v).replace(/^m/,'')):k==='offer'?(S.offers||[]).some(o=>String(o.id)===String(v)):k==='hl'?(S.hls||[]).some(h=>String(h.id)===String(v)):true;
  /* efel-prod363: η πρόσκληση μόλις στάλθηκε και δεν έχει φορτωθεί ακόμα (Billy 20/12, φιλικό 68): ξαναφορτώνουμε πριν την ψάξουμε */
  if(!ok()){try{await loadAll()}catch(e){}}
  for(let i=0;i<15&&!ok();i++)await new Promise(r=>setTimeout(r,400))}
async function deepOpen(k,v){try{if(k!=='n'&&k!=='p')await deepWait(k,v);
  if(k==='n'){let n=(S.notes||[]).find(x=>String(x.id)===String(v));
    if(!n||n.ref===undefined){try{const {data}=await sb.from('notifications').select('id,kind,title,body,url,ref,created_at,read_at').eq('id',+v).maybeSingle();if(data)n=data}catch(e){}}
    if(n&&/^popup:/.test(n.ref||''))return notePopup(n);
    if(!n)return;if(!n.read_at){rpc('efel_notifications_read',{p_id:n.id}).then(()=>{n.read_at=new Date().toISOString();S.notes=(S.notes||[]).map(x=>x.id===n.id?{...x,read_at:n.read_at}:x);updateBell()}).catch(()=>{})}
    for(let i=0;i<12&&(n.kind==='friendly'||n.kind==='live')&&!Array.isArray(S.friendlies);i++)await new Promise(r=>setTimeout(r,400));const to=noteDeep(n);return goHash(to.startsWith('#n:')?'#home':to)}
  if(k==='fr')return A.frGo(v);
  if(k==='md'){const m=S.allMatches.find(x=>String(x.id)===String(v));return m?A.gomd(m.id):goHash('#matches')}
  if(k==='offer'){const o=(S.offers||[]).find(x=>String(x.id)===String(v));return A.goOffer(o?o.id:'turn')}
  if(k==='p')return A.pinfo(v);
  if(k==='live'){S.mtab=v[0]==='c'?'cup':v[0]==='f'?'friendly':'league';return A.liveNow(String(v).replace(/^m/,''))}
  if(k==='hl')return A.hlPlay(v)}catch(e){console.warn('deep link',e)}}
{const base=render;render=function(){const m=route().match(DEEP_RE);
  if(m&&S.loaded&&S.me){const [,k,v]=m;try{history.replaceState(history.state,'',DEEP_PAGE[k]||'#home')}catch(e){}if(k==='live')S.mtab=v[0]==='c'?'cup':v[0]==='m'?'league':'friendly';else if(k==='fr')S.mtab='friendly';
    const out=base.apply(this,arguments);setTimeout(()=>deepOpen(k,v),0);return out}
  return base.apply(this,arguments)}}
/* efel-prod368 (Billy 30/12: «στείλε του παραθυράκι»): προσωπικό μήνυμα της διοργάνωσης σε παράθυρο. Είναι ειδοποίηση με ref «popup:…»·
   ανοίγει μία φορά, μόλις μπει ο manager, και μένει στο καμπανάκι. */
const POPUPS=new Set();
function notePopup(n){if(!n||POPUPS.has(n.id))return;POPUPS.add(n.id);
  openM(`<div class="box pita note-pop"><div class="np-ic" aria-hidden="true">🎄</div><div class="pita-k">Από τη διοργάνωση</div><h2>${esc(n.title)}</h2><p>${esc(n.body||'')}</p><button class="pita-go" data-act="closeM">Κλείσιμο</button></div>`);
  if(!n.read_at)rpc('efel_notifications_read',{p_id:n.id}).then(()=>{const t=new Date().toISOString();S.notes=(S.notes||[]).map(x=>x.id===n.id?{...x,read_at:t}:x);updateBell()}).catch(()=>{})}
function popupCheck(){if(!S.loaded||!S.me||!$('#ov').hidden)return;const n=(S.notes||[]).find(x=>!x.read_at&&/^popup:/.test(x.ref||'')&&!POPUPS.has(x.id));if(n)notePopup(n)}
{const base=render;render=function(){const out=base.apply(this,arguments);setTimeout(popupCheck,600);return out}}
/* από το push: ο service worker στέλνει τον σύνδεσμο στην ανοιχτή εφαρμογή (χωρίς να την ξαναφορτώσει) */
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',e=>{const d=e.data||{};if(d.type!=='efel-open'||typeof d.hash!=='string'||!/^#[\w:.-]+$/.test(d.hash))return;
  try{e.ports?.[0]?.postMessage('ok')}catch(x){}closeM();goHash(d.hash)});
boot();
/* efel-prod257 (Billy 9/12): οι κάρτες στο γήπεδο δεν πέφτουν η μία πάνω στην άλλη. Μετά από κάθε σχεδίαση μετριέται το γήπεδο
   και, αν δύο θέσεις δεν χωράνε, όλες οι κάρτες του μικραίνουν μαζί (--pcz, CSS zoom) όσο χρειάζεται. */
function fitPitchCards(){for(const p of document.querySelectorAll('.pitch.cards')){p.style.removeProperty('--pcz');
  const H=p.clientHeight,W=p.clientWidth,bs=[...p.querySelectorAll('.pcs,.pf.e,.slot.e')];if(!H||!W||bs.length<2)continue;
  /* efel-prod258 (Billy 9/12): και οι κενές θέσεις (+) μετακινούνται μαζί με τις κάρτες, αλλιώς ο κενός GK έμενε ανάμεσα στους στόπερ */
  for(const b of bs){if(b.dataset.y0==null){b.dataset.y0=parseFloat(b.style.top);b.dataset.x0=parseFloat(b.style.left)}else{b.style.top=b.dataset.y0+'%';b.style.left=b.dataset.x0+'%'}}
  let cw=0,ch=0,lh=0;const ws=[];for(const b of bs){if(!b.classList.contains('pcs')){ws.push(b.getBoundingClientRect().width);continue}/* efel-prod363 (Billy 20/12): μέτρηση χωρίς transform (hover/πάτημα/μεγέθυνση στόχου), αλλιώς κάθε σχεδίαση έβγαζε άλλο μέγεθος και οι κάρτες «τινάζονταν» */
  const ce=b.querySelector('.pcx'),le=b.querySelector('.pc-pos');if(!ce||!le){ws.push(0);continue}const c={width:ce.offsetWidth,height:ce.offsetHeight,bottom:ce.offsetTop+ce.offsetHeight},l={width:le.offsetWidth,bottom:le.offsetTop+le.offsetHeight};cw=Math.max(cw,c.width);ch=Math.max(ch,c.height);lh=Math.max(lh,l.bottom-c.bottom);ws.push(Math.max(c.width,l.width))}
  if(!cw||!ch)continue;const n=bs.length,X0=bs.map(b=>+b.dataset.x0/100*W),Y0=bs.map(b=>+b.dataset.y0/100*H),G=6;
  /* 1) όπως είναι: αν χωράνε, δεν αλλάζει τίποτα */
  let ok=true;for(let i=0;i<n&&ok;i++){if(Y0[i]<ch/2+2||H-Y0[i]<ch/2+lh+2||X0[i]<ws[i]/2||W-X0[i]<ws[i]/2)ok=false;
    for(let j=i+1;j<n&&ok;j++)if(Math.abs(X0[i]-X0[j])<(ws[i]+ws[j])/2+G&&Math.abs(Y0[i]-Y0[j])<ch+lh+G)ok=false}
  /* efel-prod261: στον «Έλεγχο ομάδας» το κουμπί «Αλλαγές» κάθεται πάνω αριστερά μέσα στο γήπεδο· καμία κάρτα από κάτω του */
  const sbE=p.querySelector('.tc-subs-btn'),sbR=sbE?.getBoundingClientRect(),pr0=p.getBoundingClientRect(),sb=sbR?{right:sbR.right-pr0.left,bottom:sbR.bottom-pr0.top}:null;
  if(ok&&sb)for(let i=0;i<n;i++)if(X0[i]-ws[i]/2<sb.right+4&&Y0[i]-ch/2<sb.bottom+4){ok=false;break}
  if(ok)continue;
  /* 2) δεν χωράνε: ψάξε το μεγαλύτερο μέγεθος κάρτας που χωράει, απλώνοντας τις θέσεις σε όλο το γήπεδο.
        Οριζόντια ως τις άκρες· κάθετα οι γραμμές απέχουν ολόκληρη κάρτα μόνο όπου δύο παίκτες θα έπεφταν ο ένας στον άλλον */
  const xmin=Math.min(...X0),xmax=Math.max(...X0),lv=[...new Set(Y0.map(y=>Math.round(y)))].sort((a,b)=>a-b),li=Y0.map(y=>lv.indexOf(Math.round(y)));
  const tgE=(p.closest('.xiw')||p.parentElement)?.querySelector('.ptog'),pr=p.getBoundingClientRect(),tr=tgE?.getBoundingClientRect(),tg=tr&&tr.bottom>pr.top&&tr.top<pr.top+60?{left:tr.left-pr.left,bottom:tr.bottom-pr.top}:null;
  /* οι κάρτες μένουν μέσα στις λευκές γραμμές του γηπέδου (.pitch.cards::before, inset 2.5% / 3%) */
  const iy=H*.025+4,ix=W*.03+3;
  let done=false;
  for(let k=1;k>=.5&&!done;k-=.025){const hw=ws.map(w=>w*k/2),BH=k*(ch+lh)+G;
    const aL=Math.max(...hw.filter((_,i)=>X0[i]-xmin<1))+ix,aR=Math.max(...hw.filter((_,i)=>xmax-X0[i]<1))+ix;
    const X=xmax-xmin>1?X0.map(x=>aL+(x-xmin)/(xmax-xmin)*(W-aL-aR)):X0.slice();
    const hit=(a,b)=>Math.abs(X[a]-X[b])<hw[a]+hw[b]+G;let bad=false;
    for(let a=0;a<n&&!bad;a++)for(let b=a+1;b<n;b++)if(li[a]===li[b]&&hit(a,b)){bad=true;break}
    if(bad)continue;
    /* ελάχιστη κάθετη απόσταση ανά ζεύγος γραμμών: ολόκληρη κάρτα όπου δύο παίκτες θα έπεφταν ο ένας στον άλλον, αλλιώς καμία */
    const L=lv.length,need=(a,b)=>{for(let x=0;x<n;x++)if(li[x]===a)for(let y=0;y<n;y++)if(li[y]===b&&hit(x,y))return BH;return 0};
    const N=lv.map((_,a)=>lv.map((_,b)=>b>a?need(a,b):0));
    const top=k*ch/2+iy,bot=k*(ch/2+lh)+iy,lb=lv.map(()=>top);
    /* ο διακόπτης PES/Κάρτες κάθεται πάνω δεξιά: όποια γραμμή έχει κάρτα από κάτω του κατεβαίνει όσο χρειάζεται */
    if(tg)for(let a=0;a<n;a++)if(X[a]+hw[a]>tg.left-4)lb[li[a]]=Math.max(lb[li[a]],tg.bottom+k*ch/2+5);
    if(sb)for(let a=0;a<n;a++)if(X[a]-hw[a]<sb.right+4)lb[li[a]]=Math.max(lb[li[a]],sb.bottom+k*ch/2+5);
    /* ελάχιστες θέσεις: αν δεν χωράνε, δοκίμασε μικρότερη κάρτα */
    const M=lb.slice();for(let b=1;b<L;b++)for(let a=0;a<b;a++)M[b]=Math.max(M[b],M[a]+N[a][b]);
    if(M[L-1]>H-bot)continue;
    /* θέσεις: όσο γίνεται κοντά στο σχήμα του συστήματος (π.χ. οι ακραίοι μπακ κοντά στους στόπερ, οι CMF κοντά στον DMF) */
    const lo=lv[0],hi=lv[L-1],T=lv.map(v=>hi>lo?top+(v-lo)/(hi-lo)*(H-top-bot):top);
    const Y=T.map((t,b)=>Math.max(t,lb[b]));for(let b=1;b<L;b++)for(let a=0;a<b;a++)Y[b]=Math.max(Y[b],Y[a]+N[a][b]);
    Y[L-1]=Math.min(Y[L-1],H-bot);for(let a=L-2;a>=0;a--)for(let b=a+1;b<L;b++)Y[a]=Math.min(Y[a],Y[b]-N[a][b]);
    bs.forEach((b,i)=>{b.style.left=(X[i]/W*100).toFixed(2)+'%';b.style.top=(Y[li[i]]/H*100).toFixed(2)+'%'});
    if(k<.995)p.style.setProperty('--pcz',k.toFixed(3));done=true}
  if(!done)p.style.setProperty('--pcz','.5')}}
{let q=0;const run=()=>{q=0;try{fitPitchCards()}catch(e){}},ask=()=>{if(!q)q=requestAnimationFrame(run)};
 /* κάθε αλλαγή στη σελίδα (όποια συνάρτηση κι αν σχεδίασε το γήπεδο) ξαναμετρά· το fit αλλάζει μόνο style, άρα δεν ξαναπυροδοτείται */
 const watch=()=>{for(const id of ['view','ov']){const el=document.getElementById(id);if(el&&!el._pcz){el._pcz=1;new MutationObserver(ask).observe(el,{childList:true,subtree:true})}}ask()};
 if(document.readyState==='loading')addEventListener('DOMContentLoaded',watch);else watch();
 const base=render;render=function(){const out=base.apply(this,arguments);watch();return out};
 let t;addEventListener('resize',()=>{clearTimeout(t);t=setTimeout(ask,150)})}
/* efel-prod364 (Billy 24/12): Χριστουγεννιάτικο δώρο (βάση 122). Κάθε σύλλογος manager ανοίγει μία φορά ένα κουτί από την Αρχική
   (24/12 ως 6/1): διαλέγει παίκτη για το γιορτινό φόντο της σεζόν και κληρώνει ένα από πέντε δώρα ίδιας περίπου αξίας (~€10 εκ.).
   Η τύχη διαλέγει το είδος, όχι το μέγεθος, και η λίστα είναι δημόσια. Αποδέσμευση/ανανέωση με το δώρο: επιλογή στο παράθυρο. */
const GIFT_ICON={cash:'💶',scout:'🔭',nopremium:'🏷️',release:'🔓',renew:'📝'};
function giftLabel(k){const G=S.gift||{};return {cash:`Χριστουγεννιάτικος χορηγός: ${exactMoney(G.cash||10000)} στο ταμείο`,scout:'Μία επιπλέον ανακάλυψη για τη σεζόν',nopremium:'Μία αγορά ελεύθερου χωρίς την προσαύξηση της μεσοπεριόδου',release:'Μία αποδέσμευση με επιστροφή 100%',renew:'Μία ανανέωση συμβολαίου δωρεάν (1 σεζόν)'}[k]||k}
function giftShort(k){return {cash:`${exactMoney((S.gift||{}).cash||10000)} στο ταμείο`,scout:'+1 ανακάλυψη',nopremium:'μία αγορά χωρίς προσαύξηση',release:'μία αποδέσμευση στο 100%',renew:'μία ανανέωση δωρεάν'}[k]||k}
const GIFT_HOW={cash:'Μπήκε ήδη στο ταμείο σου.',scout:'Το όριο ανακαλύψεων της σεζόν ανέβηκε κατά μία. Ισχύει μόνο του, στις Μεταγραφές → Ανακαλύψεις.',
 nopremium:'Ισχύει στην πρώτη αγορά ελεύθερου που θα ξεκινήσεις με ανοιχτή προσαύξηση μεσοπεριόδου: μόλις κλείσει η συμφωνία υπέρ σου, η προσαύξηση επιστρέφει στο ταμείο σου. Αν τη χάσεις, το δώρο μένει για την επόμενη.',
 release:'Όποτε θέλεις: στο παράθυρο «Αποδέσμευση παίκτη» διαλέγεις αν θα το χρησιμοποιήσεις. Παίρνεις πίσω όλο το ποσό που πλήρωσες, όχι το μισό.',
 renew:'Όποτε θέλεις: στην ανανέωση συμβολαίου διαλέγεις αν θα το χρησιμοποιήσεις. Η πρώτη σεζόν της ανανέωσης είναι δωρεάν.'};
function giftMine(){const G=S.gift;return G&&G.eligible&&G.mine?G.mine:null}
function giftUnused(k){const g=giftMine();return g&&g.kind===k&&!g.used_at&&!g.pending&&!vaSel()?g:null}
function giftScoutBonus(){const g=giftMine();return g&&g.kind==='scout'&&!vaSel()?1:0}
function giftCard(){const G=S.gift;if(!G||!G.active)return '';const adm=!!S.owner,mt=myTeam();if(!G.eligible&&!adm)return '';
  /* efel-prod365 (Billy 29/12): όποιος άνοιξε το δώρο δεν βλέπει πια την κάρτα (μένει μόνο ως την επόμενη φόρτωση, για να δει τι κέρδισε)· ούτε ο διοργανωτής */
  if(!G.eligible||(G.mine&&!S.giftJust))return '';
  const until=new Date(G.until+'T12:00:00');until.setDate(until.getDate()-1);const untilS=until.toLocaleDateString('el-GR',{day:'numeric',month:'long'});
  const all=(G.all||[]),allBox=all.length?`<details class="gall"><summary>Ποιος άνοιξε τι (${all.length}/8)</summary><ul>${all.map(x=>{const t=team(sid(x.club_id)),p=pl(spid(x.player_id));return `<li>${t?crest(t,18):''}<b>${esc(t?.name||'—')}</b><span>${GIFT_ICON[x.kind]||'🎁'} ${esc(giftShort(x.kind))}</span><span class="muted">· φόντο στον ${esc(p?.name||'—')}</span></li>`}).join('')}</ul></details>`:'';
  const kinds=(G.kinds||[]).map(k=>giftShort(k)),list=kinds.length?kinds.slice(0,-1).join(', ')+(kinds.length>1?' ή ':'')+kinds[kinds.length-1]:'';
  const box=(open)=>`<div class="gbox${open?' open':''}" ${open?'':'data-act="giftOpen" role="button" tabindex="0" aria-label="Άνοιξε το δώρο"'}><div class="gb-glow"></div><div class="gb-body"></div><div class="gb-lid"></div><div class="gb-bow"></div></div>`;
  const g=G.mine;
  if(g&&G.eligible){const p=pl(spid(g.player_id)),rev=S.giftReveal;S.giftReveal=false;
    const st=g.used_at?`<b>Χρησιμοποιήθηκε ✓</b>${g.amount&&g.kind!=='cash'?` (+${exactMoney(g.amount)})`:''}`:g.pending?`<b>Σε εξέλιξη:</b> η προσαύξηση για τον ${esc(pl(spid(g.pending.player))?.name||'παίκτη')} (${exactMoney((g.pending.lead||0)-(g.pending.base||0))}) επιστρέφει μόλις κλείσει η συμφωνία υπέρ σου.`:g.kind==='scout'?'<b>Ενεργό για όλη τη σεζόν.</b>':'<b>Δεν έχει χρησιμοποιηθεί ακόμα.</b>';
    return `<section class="gift${rev?' greveal':''}" id="giftCard"><div class="gk">🎄 Το χριστουγεννιάτικο δώρο σου</div>
     <div class="gwrap"><div style="text-align:center">${p?faceDisc(p,118):box(true)}<div class="small" style="margin-top:6px;color:#cfe0f5">${esc(p?.name||'')}<br><span class="muted">γιορτινό φόντο για τη σεζόν</span></div></div>
      <div><div class="gres"><span style="font-size:34px">${GIFT_ICON[g.kind]||'🎁'}</span><div><div class="gres-t">${esc(giftLabel(g.kind))}</div><div class="gres-s">${GIFT_HOW[g.kind]||''}</div></div></div><p class="small" style="margin:6px 0 0">${st}</p></div></div>${allBox}</section>`}
  if(!G.eligible){return `<section class="gift" id="giftCard"><div class="gk">🎄 Χριστουγεννιάτικο δώρο</div><h2>Το κουτί περιμένει τους 8 managers</h2>
    <div class="gwrap">${box(false).replace(' data-act="giftOpen" role="button" tabindex="0"','')}<div><p>Κάθε σύλλογος ανοίγει το κουτί μία φορά από την Αρχική του, ως ${untilS}: διαλέγει παίκτη για το γιορτινό φόντο και κληρώνει ${list}.</p></div></div>${allBox}</section>`}
  const ros=[...(mt?.roster||[])].map(r=>pl(r.pid)).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name,'el'));
  return `<section class="gift" id="giftCard"><div class="gk">🎄 Καλά Χριστούγεννα από την EFEL</div><h2>Ένα δώρο σε περιμένει</h2>
   <div class="gwrap">${box(false)}<div><p>Διάλεξε έναν παίκτη σου: παίρνει το <b>γιορτινό φόντο</b> της σεζόν. Μαζί κληρώνεις ένα από ${kinds.length} δώρα, όλα ίδιας περίπου αξίας: ${list}. Η τύχη διαλέγει το είδος, όχι το μέγεθος, και όλοι βλέπουν ποιος πήρε τι.</p>
    <div class="gsel"><label for="giftSel">Ποιος παίκτης σου φοράει το σκουφάκι;</label><select id="giftSel"><option value="">Διάλεξε παίκτη…</option>${ros.map(p=>`<option value="${esc(p.id)}" ${S.giftPick===p.id?'selected':''}>${esc(p.name)} · ${esc(p.pos)}</option>`).join('')}</select></div>
    <button class="gopen" data-act="giftOpen">Άνοιξε το δώρο 🎁</button><p class="small muted" style="margin:8px 0 0">Ανοίγει μία φορά, ως ${untilS}.</p></div></div>${allBox}</section>`}
function giftConfetti(card){if(!card)return;const c=document.createElement('div');c.className='gconf';const col=['#ffd56a','#e63a52','#2fbf71','#fff','#7cc4ff'];
  for(let i=0;i<46;i++){const k=document.createElement('i');k.style.left=(Math.random()*100)+'%';k.style.background=col[i%col.length];k.style.animationDelay=(Math.random()*.5)+'s';k.style.animationDuration=(1.4+Math.random()*1.2)+'s';k.style.transform=`rotate(${Math.random()*360}deg)`;c.appendChild(k)}
  card.appendChild(c);setTimeout(()=>c.remove(),3200)}
document.addEventListener('change',e=>{if(e.target.id==='giftSel')S.giftPick=e.target.value||null;
  if(e.target.id==='giftUse'){S.giftUse=e.target.checked;const b=document.querySelector('#mb .flow .ar+div b');if(b&&S.giftAlt)b.textContent=exactMoney(S.giftAlt[S.giftUse?1:0])}});
Object.assign(A,{async giftOpen(){const G=S.gift;if(!G?.active||!G.eligible||G.mine)return;const sel=document.getElementById('giftSel'),pid=sel?.value||S.giftPick;
  if(!pid){toast('Διάλεξε πρώτα τον παίκτη που θα πάρει το φόντο.');sel?.focus();return}
  const card=document.getElementById('giftCard'),box=card?.querySelector('.gbox');card?.querySelectorAll('button,select').forEach(b=>b.disabled=true);
  if(box){box.classList.add('open');box.removeAttribute('data-act')}giftConfetti(card);
  try{const r=await rpc('efel_gift_open',{p_player:npid(pid)});await new Promise(res=>setTimeout(res,1100));S.gift=r;S.giftReveal=true;S.giftJust=true;toast('🎁 '+(r?.mine?.label||'Το δώρο σου άνοιξε'));await loadAll();setTimeout(()=>giftConfetti(document.getElementById('giftCard')),150)}
  catch(e){toast(e?.message||'Κάτι πήγε στραβά, δοκίμασε ξανά.');render(true)}}});
/* Φόντο Χριστουγέννων μαζί με άλλη διάκριση: ο κύκλος μοιράζεται, αριστερά τα Χριστούγεννα, δεξιά η διάκριση */
{const base=faceBadge;faceBadge=function(p,o){const b=base.apply(this,arguments);if(!b||b.k!=='xmas'||b.k2)return b;
  const {L}=playerBgs(p,o),k2=L.find(k=>k!=='xmas'&&k!=='form');return k2?{...b,k2,t:`${b.t} · ${(BG_INFO[k2]||[k2])[0]}`}:b}}
/* efel-prod366 (Billy 30/12): βασιλόπιτα σε παράθυρο (βάση 123). Ανοίγει μόνη της 1/1–6/1, μία φορά ανά άνοιγμα της εφαρμογής, ώσπου να κοπεί
   το κομμάτι (ή να δοθεί το φόντο, αν βρέθηκε το φλουρί). Στην Αρχική δεν μένει τίποτα. */
function pitaSVG(cut,coin){const pt=(a,r)=>[120+r*Math.cos(a),120+r*Math.sin(a)].map(n=>n.toFixed(1)).join(' '),st=Math.PI/4,a0=i=>-Math.PI/2-st/2+i*st;
  const slice=i=>`<path d="M120 120 L${pt(a0(i),100)} A100 100 0 0 1 ${pt(a0(i+1),100)} Z" fill="url(#ptg)" stroke="#8a4b16" stroke-width="2"/>`;
  return `<svg class="pita-svg${cut?' cut':''}" viewBox="0 -34 240 274" role="img" aria-label="Βασιλόπιτα με 8 κομμάτια"><defs><radialGradient id="ptg" gradientUnits="userSpaceOnUse" cx="120" cy="120" r="100"><stop offset="0" stop-color="#f7d48a"/><stop offset=".78" stop-color="#e2a24c"/><stop offset="1" stop-color="#a8601f"/></radialGradient></defs>
   <circle cx="120" cy="124" r="112" fill="#e9eef6"/><circle cx="120" cy="124" r="104" fill="#c3cddc"/>
   ${[1,2,3,4,5,6,7].map(slice).join('')}
   ${coin?'<g class="pita-coin"><circle cx="120" cy="66" r="19" fill="#ffd34b" stroke="#a26a00" stroke-width="3"/><text x="120" y="72" text-anchor="middle" font-size="15" font-weight="900" fill="#7a4e00">★</text></g>':''}<g class="pita-mine">${slice(0)}</g>
   ${cut?'':'<text x="120" y="139" text-anchor="middle" font-size="42" font-weight="900" fill="#fffaf0" stroke="#8a4b16" stroke-width="1.5" style="pointer-events:none">2027</text>'}</svg>`}
function pitaHTML(){const P=S.pita||{},g=P.mine,mt=myTeam();
  if(!g)return `<div class="box pita"><div class="pita-k">🎆 Καλή χρονιά από την EFEL</div><h2>Κόψε το κομμάτι σου</h2>${pitaSVG(false)}
    <p>Όλοι παίρνουν το ίδιο: <b>${exactMoney(P.cash||0)}</b> και XP. Σε ένα από τα 8 κομμάτια κρύβεται το <b>φλουρί</b>, που δίνει χρυσό φόντο σε έναν παίκτη.</p>
    <button class="pita-go" data-act="pitaCut">🔪 Κόψε το κομμάτι</button></div>`;
  const need=g.coin&&!g.player_id,ros=need?[...(mt?.roster||[])].map(r=>pl(r.pid)).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name,'el')):[],pp=g.player_id?pl(spid(g.player_id)):null;
  return `<div class="box pita"><div class="pita-k">🎆 Καλή χρονιά από την EFEL</div><h2>${g.coin?'Βρήκες το φλουρί!':'Το κομμάτι σου'}</h2>${pp?`<div class="pita-face">${faceDisc(pp,130)}<b>${esc(pp.name)}</b></div>`:pitaSVG(true,g.coin)}
    <div class="pita-win"><span>+${exactMoney(g.cash)}</span>${g.xp?`<span>+${g.xp} XP</span>`:''}</div>
    ${need?`<p>Ποιος παίκτης σου παίρνει το χρυσό φόντο «Φλουρί 2027» για όλη τη σεζόν;</p><select id="pitaSel" aria-label="Παίκτης για το χρυσό φόντο"><option value="">Διάλεξε παίκτη…</option>${ros.map(p=>`<option value="${esc(p.id)}">${esc(p.name)} · ${esc(p.pos)}</option>`).join('')}</select><button class="pita-go" data-act="pitaPlayer">Δώσ' του το φλουρί</button>`
      :`<p>${pp?'Το χρυσό φόντο φαίνεται ήδη στην κάρτα του.':'Το φλουρί κρύβεται σε άλλο κομμάτι. Τα χρήματα μπήκαν στο ταμείο σου.'}</p><button class="pita-go" data-act="closeM">Καλή χρονιά! 🎉</button>`}</div>`}
const pitaDue=()=>{const P=S.pita;return !!(P&&P.active&&P.eligible&&!vaSel()&&(!P.mine||(P.mine.coin&&!P.mine.player_id)))};
{const base=momentsCheck;momentsCheck=function(){const r=base.apply(this,arguments);if(!S.pitaSeen&&pitaDue()&&$('#ov').hidden){S.pitaSeen=true;openM(pitaHTML())}return r}}
Object.assign(A,{async pitaCut(){if(!pitaDue()||S.pita.mine)return;document.querySelectorAll('.pita-go').forEach(b=>b.disabled=true);
  try{S.pita=await rpc('efel_pita_cut');openM(pitaHTML(),{replace:true});giftConfetti(document.querySelector('.box.pita'));loadAll()}catch(e){toast(e?.message||'Κάτι πήγε στραβά, δοκίμασε ξανά.');document.querySelectorAll('.pita-go').forEach(b=>b.disabled=false)}},
 async pitaPlayer(){const v=$('#pitaSel')?.value;if(!v)return toast('Διάλεξε πρώτα παίκτη.');
  try{S.pita=await rpc('efel_pita_player',{p_player:npid(v)});S.badges=[...(S.badges||[]),{player_id:npid(v),club_id:+String(myTeam().id).replace(/^s/,''),badge:'coin',value:1}];openM(pitaHTML(),{replace:true});giftConfetti(document.querySelector('.box.pita'));loadAll()}catch(e){toast(e?.message||'Κάτι πήγε στραβά, δοκίμασε ξανά.')}}});
/* badges manager στο προφίλ του (πίνακας manager_badges) */
const MGR_BADGE={coop:['🎮','Co-op','Έπαιξε στο πρώτο co-op της EFEL, 29/12/2026']};
{const base=mgrCard;mgrCard=function(uid){const h=base.apply(this,arguments),L=(S.mbad||[]).filter(b=>b.user_id===uid&&MGR_BADGE[b.badge]);if(!L.length)return h;
  const x=`<div class="mbad"><div class="small muted">Badges</div>${L.map(b=>{const d=MGR_BADGE[b.badge];return `<span class="mbad-i k-${esc(b.badge)}"><i>${d[0]}</i><span><b>${esc(d[1])}</b><small>${esc(d[2])}</small></span></span>`}).join('')}</div>`;return h.includes('<div class="lv-box')?h.replace('<div class="lv-box',x+'<div class="lv-box'):h.replace(/<\/div>\s*$/,x+'</div>')}}
}
