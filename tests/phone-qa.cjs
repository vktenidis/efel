/* Run with Playwright installed and EFEL_BASE_URL pointing to a static checkout. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');

const base = process.env.EFEL_BASE_URL || 'http://127.0.0.1:8765/';
const screenshots = process.env.EFEL_SCREENSHOTS;
const crestFixtures = process.env.EFEL_CREST_FIXTURES;
const baseline = process.env.EFEL_BASELINE === '1';
const fixture = {
  profiles: [{id: 'qa-user', display_name: 'EFEL QA Manager', is_admin: false}],
  config: Object.entries({phase:'draft',season_no:1,window_open:false,bids_per_round:8,
    efel_ratio:3,efb_gp:{"65":7000,"85":450000},budget:600000,win_bonus:10000,draw_bonus:3000,prizes:[],activation_hours:72})
    .map(([key,value])=>({key,value})),
  leagues: [{id:1,name:'EFEL Premier',kind:'human'}],
  players: [...Array.from({length:1000},(_,i)=>({id:i+1,price:6000})),{id:110718,price:65000}],
  clubs: [{id:1,league_id:1,name:'Real Madrid',abbr:'RMA',color:'#d6a72a',budget:600000,status:'active'},
    {id:2,league_id:1,name:'Barcelona',abbr:'BAR',color:'#a50044',budget:600000,status:'active'}],
  club_managers: [{id:1,club_id:1,user_id:'qa-user',started_at:'2026-11-20',ended_at:null},{id:2,club_id:2,user_id:'10000000-0000-4000-8000-000000000002',ended_at:null}],
  roster: [{player_id:110718,club_id:1,paid:65000,activation:'active',contract_until:2}],
  matches: [{id:1,league_id:1,season_no:1,md:1,home:1,away:2,status:'open'}],
  bid_rounds: [{id:1,no:1,status:'open'}],
};
const client = (data, role) => {
  window.supabase = { createClient() {
    const session = role === 'guest' ? null : {user: {id:'qa-user'}};
    return {
      auth: {
        getSession: async () => ({data:{session}}),
        onAuthStateChange() {},
        async signInWithOAuth(options) {window.loginRequest=options; return {error:null}},
      },
      from(table) {
        let rows=data[table]||[];
        const plannerTable=['manager_messages','manager_availability'].includes(table);
        const count=rows.length;
        return {select(){return this},insert(row){
          if(!plannerTable)throw Error('Unexpected write in UI fixture');
          data[table]||=[];
          data[table].push({id:data[table].length+1,manager_id:'qa-user',sender:'qa-user',created_at:new Date().toISOString(),...row});
          return Promise.resolve({error:null});
        },order(){return this},limit(){return this},gt(){return this},
          neq(){return this},lt(){return this},or(){return this},in(){return this},eq(){return this},range(start,end){rows=rows.slice(start,end+1);return this},
          then(resolve){return Promise.resolve({data:rows,count,error:null}).then(resolve)}};
      },
      rpc: async (name,args) => {
        window.qaRequests ||= [];
        window.qaRequests.push([name,args]);
        if(name==='efel_save_squad'&&window.qaDelaySave)await new Promise(r=>setTimeout(r,window.qaDelaySave));
        if(name==='efel_save_squad'&&window.qaFailSave)return {data:null,error:{message:'QA αποτυχία'}};
        if(name==='efel_save_squad'){const c=data.clubs.find(c=>c.id===1);c.lineup={f:args.p_f,xi:args.p_xi,bench:args.p_bench}}
        return {data:name==='efel_finance'?(data.qaFinance??{free:600000}):name==='efel_window_dates'?[]:null,error:null};
      },
      channel() { return {on(){return this},subscribe(){return this}} },
      removeChannel() {},
    };
  }};
};

async function setup(browser, role, width) {
  const page = await browser.newPage({viewport:{width,height:900}});
  const errors = [];
  const requests = [];
  page.on('pageerror', error=>errors.push(error.message));
  page.on('request', request=>requests.push(request.url()));
  await page.addInitScript(({fn, fixture, role}) => {
    const data = structuredClone(fixture);
    data.profiles[0].is_admin = role==='admin';
    for(const [index,name] of ['Arsenal','Chelsea','Inter','Liverpool','Manchester City','Napoli'].entries()){
      data.clubs.push({id:index+3,league_id:1,name,abbr:name.slice(0,3).toUpperCase(),budget:600000,status:'active'});
    }
    (0,eval)(fn)(data,role);
    localStorage.setItem('onb_qa-user','1');
    if(data.qaWatchlist)localStorage.setItem('efel_short_qa-user',JSON.stringify(data.qaWatchlist));
  },{fn:client.toString(),fixture,role});
  await page.route('https://cdn.jsdelivr.net/**', route=>route.fulfill({body:'',contentType:'application/javascript'}));
  await page.route('https://raw.githubusercontent.com/**', route=>{
    if(crestFixtures){
      const id=route.request().url().includes('Real%20Madrid.png')?1:2;
      return route.fulfill({path:crestFixtures+'/efel-crest-'+id+'.png'});
    }
    return route.fulfill({
    contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="gold"/></svg>',
    });
  });
  await page.route('https://fonts.googleapis.com/**', route=>route.fulfill({body:'',contentType:'text/css'}));
  await page.goto(base,{waitUntil:'domcontentloaded'});
  return {page,errors,requests};
}


(async()=>{
 const browser=await chromium.launch({args:['--no-sandbox']});
 try{
  for(const width of [320,375,390,1280]){
   const {page,errors}=await setup(browser,'manager',width);
   await page.locator('.ast-fab').waitFor({state:'visible'});
   await page.locator('.ast-fab').click();
   await page.locator('[data-act=hubTab][data-id=ast]').click();
   const face=page.locator('.hub-top.ast-head .ast-face'), input=page.locator('#ast_q'), dlg=page.locator('.coach-ast');
   await face.waitFor();await input.waitFor();
   assert.equal(await face.isVisible(),true);assert.equal(await input.isVisible(),true);
   assert.equal(await dlg.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
   const frame=await page.locator('.ov .mdl').boundingBox();assert.ok(frame.width<=width&&frame.height<=900);assert.ok(parseFloat(await page.locator('.ov .mdl').evaluate(el=>getComputedStyle(el).borderRadius))>=25);
   const bounds=await input.boundingBox(); assert.ok(bounds.y>=0&&bounds.y+bounds.height<=900);
   await page.locator('[data-act=astSugg]').click();await page.locator('[data-act=astSugg]').click();
   await page.locator('[data-act=hubTab][data-id=chat]').click();await page.locator('[data-act=hubTab][data-id=ast]').click();
   await page.locator('#ast_q').fill('γεια');await page.locator('#ast_form').evaluate(el=>el.requestSubmit());
   await page.getByText('γεια',{exact:true}).waitFor();assert.deepEqual(errors,[]);
   console.log('PASS assistant tablet, tabs, composer and message at',width);
   await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
