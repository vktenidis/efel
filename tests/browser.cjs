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
    efel_ratio:1,efb_gp:{"65":7000,"85":450000},budget:600000,win_bonus:10000,draw_bonus:3000,prizes:[],activation_hours:72})
    .map(([key,value])=>({key,value})),
  leagues: [{id:1,name:'EFEL Premier',kind:'human'}],
  players: [...Array.from({length:1000},(_,i)=>({id:i+1,price:6000})),{id:110718,price:65000,gp:450000},{id:47287,price:5000,gp:3100},{id:7511,price:5000,gp:null},{id:133543,price:5000,gp:0}],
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

async function test() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
  try {
    if(baseline){
      for(const width of [390,1440]){
        const {page}=await setup(browser,'manager',width);
        await page.locator('.sum').waitFor();
        await page.locator('.club-media').first().evaluate(img=>img.decode());
        if(screenshots)await page.screenshot({path:screenshots+'/before-home-'+width+'.png'});
        await page.close();
      }
      return;
    }

    for(const width of [390,1440]){
      const {page,errors}=await setup(browser,'manager',width);
      await page.evaluate(()=>{location.hash='market'});
      await page.locator('#fav').selectOption('all');
      for(const [name,id,label,league] of [['Kylian Mbappé','s110718','450.000 GP','65.000.000 €'],['Harry Kane','s47287','3.100 GP','5.000.000 €'],['Lionel Messi','s7511','Μη διαθέσιμη τιμή GP','5.000.000 €'],['Erling Haaland','s133543','Μη διαθέσιμη τιμή GP','5.000.000 €']]){
        await page.locator('#fq').fill(name);
        await page.locator('[data-act=pinfo][data-id='+id+']').first().click();
        const dialog=page.getByRole('dialog');
        await dialog.locator('.v-efb').getByText(label,{exact:true}).waitFor();
        await dialog.locator('.v-efel').getByText(league,{exact:true}).waitFor();
        assert.equal(await dialog.locator('.vals').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
        if(screenshots)await dialog.screenshot({path:screenshots+'/gp-'+id+'-'+width+'.png'});
        await page.keyboard.press('Escape');
      }
      assert.deepEqual(errors,[]);await page.close();
    }
    console.log('Passed positive, low, null and zero GP display at 390 and 1440px.');

    const initialMarketConfig=structuredClone(fixture.config);
    for(const width of [390,1440]){
      for(const open of [true,false]){
        fixture.config=initialMarketConfig.map(row=>row.key==='phase'?{...row,value:'season'}:row.key==='window_open'?{...row,value:open}:row);
        const {page,errors}=await setup(browser,'manager',width);
        await page.evaluate(()=>{location.hash='market'});
        const status=page.locator('.market-status');
        await status.getByText(open?'Ανοιχτή μεταγραφική':'Κλειστή μεταγραφική',{exact:true}).waitFor();
        assert.equal(await status.getByText('Μπορείς να στείλεις πρόταση σε σύλλογο.').count(),open?0:1);
        await status.getByRole('button',{name:'Πώς λειτουργεί η μεταγραφική'}).press('Enter');
        await page.locator('.office-bubble:popover-open').getByText(/καταχωρείται προσυμφωνία/).waitFor();
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('.office-bubble:popover-open').count(),0);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
        if(screenshots)await status.screenshot({path:`${screenshots}/market-status-${open?'open':'closed'}-${width}.png`});
        assert.deepEqual(errors,[]);await page.close();
      }
    }
    fixture.config=initialMarketConfig;
    const {page:guest,errors:guestErrors,requests:guestRequests} = await setup(browser,'guest',390);
    await guest.getByRole('button',{name:'Σύνδεση με Google'}).click();
    assert.equal(await guest.evaluate(()=>window.loginRequest.provider),'google');
    if (screenshots) await guest.screenshot({path:screenshots+'/signin-390.png'});
    assert.deepEqual(guestErrors,[]);
    assert.equal(guestRequests.some(url=>/\/(standard|details|media)\.json/.test(url)),false);
    await guest.close();
    const routes=['home','club','squad','table','matches','calendar','market','teams','transfers','paper','rules','more'];
    for (const width of [360,390,430,768,1024,1440,1920]) {
      const {page,errors}=await setup(browser,'manager',width);
      assert.equal(await page.locator('#navAdmin').isVisible(),false);
      for (const route of routes) {
        await page.evaluate(route=>{location.hash=route},route);
        await page.waitForSelector('#view[data-route="'+route+'"]');
        await page.waitForFunction(()=>!document.querySelector('.signin')&&document.querySelector('main').innerText.length>60);
        if(route==='calendar'||route==='matches'){
          const hub=page.locator('.match-hub');
          await hub.waitFor();
          assert.equal(await hub.getByRole('heading',{name:'Αγώνες',exact:true}).count(),1);
          assert.equal(await hub.locator('a[aria-current=page]').getAttribute('href'),'#'+route);
          assert.equal(await hub.locator('a .hub-icon[aria-hidden=true]').count(),2);
          assert.equal(await hub.locator('nav').evaluate(nav=>[...nav.querySelectorAll('a')].every(a=>a.offsetHeight>=44)),true);
          assert.equal(await page.locator('#nav a[href="#calendar"]').getAttribute('aria-current'),'page');
          assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
          if(screenshots&&[390,1440].includes(width))await hub.screenshot({path:screenshots+'/match-hub-'+route+'-'+width+'.png'});
          if(route==='calendar'&&width===390){
            await hub.getByRole('link',{name:'Αγώνες & φιλικά'}).press('Enter');await page.locator('#view[data-route=matches]').waitFor();
            assert.equal(await page.locator('.match-hub a[aria-current=page]').getAttribute('href'),'#matches');
            await page.locator('.match-hub a[href="#calendar"]').click();await page.locator('#view[data-route=calendar]').waitFor();
          }
        }
        if(route==='market'||route==='transfers'){
          const hub=page.locator('.market-hub');
          assert.equal(await hub.getByRole('heading',{name:'Αγορά',exact:true}).count(),1);
          assert.equal(await hub.locator('a[aria-current=page]').getAttribute('href'),'#'+route);
          assert.equal(await hub.locator('a .hub-icon[aria-hidden=true]').count(),2);
          assert.equal(await hub.locator('nav').evaluate(nav=>[...nav.querySelectorAll('a')].every(a=>a.offsetHeight>=44)),true);
          assert.equal(await page.locator('#nav a[href="#market"]').getAttribute('aria-current'),'page');
          assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
          if(screenshots&&[390,1440].includes(width))await hub.screenshot({path:screenshots+'/market-hub-'+route+'-'+width+'.png'});
          if(route==='market'&&width===390){
            await hub.locator('a[href="#transfers"]').click();await page.locator('#view[data-route=transfers]').waitFor();
            assert.equal(await page.locator('.scout-drawer').evaluate(el=>el.open),false);
            await page.locator('[data-act=scout]').click();assert.equal(await page.locator('.scout-drawer').evaluate(el=>el.open),true);
            await page.locator('.market-hub a[href="#market"]').click();await page.locator('#view[data-route=market]').waitFor();
          }
        }
        if(route==='transfers'&&[390,1440].includes(width)){
          const views=page.getByRole('group',{name:'Προβολές μεταγραφών'});
          assert.equal(await views.getByRole('button').count(),5);
          await views.getByRole('button',{name:'Ιστορικό'}).press('Enter');
          const history=views.getByRole('button',{name:'Ιστορικό'});
          assert.equal(await history.getAttribute('aria-pressed'),'true');
          assert.equal(await history.evaluate(el=>el===document.activeElement),true);
          await views.getByRole('button',{name:/Για απάντηση/}).click();
          const status=page.locator('.market-status');
          await status.getByRole('button',{name:'Κανόνες μεταγραφών'}).press('Enter');
          await status.locator('.office-bubble:popover-open').getByText(/1 GP = 1.000 €/).waitFor();
          await page.keyboard.press('Escape');
          assert.equal(await status.locator('.office-bubble:popover-open').count(),0);
          if(screenshots)await views.screenshot({path:`${screenshots}/transfer-views-${width}.png`});
        }
        if(route==='squad'){
          if([390,1440].includes(width)){
            const guide=page.locator('.lineup-guide');
            await guide.getByRole('button',{name:'Αλλαγή θέσης'}).press('Enter');
            await guide.locator('.office-bubble:popover-open').getByText(/Κόκκινο περίγραμμα/).waitFor();
            await page.keyboard.press('Escape');
            assert.equal(await guide.locator('.office-bubble:popover-open').count(),0);
            assert.equal(await page.getByRole('link',{name:/Βρες παίκτη/}).count(),1);
            assert.equal(await page.getByRole('link',{name:/Βρες παίκτη/}).getAttribute('href'),'#transfers');
            if(screenshots)await guide.screenshot({path:screenshots+'/lineup-guide-'+width+'.png'});
          }
          await page.locator('#fsel').selectOption('4-3-3');
          assert.equal(await page.locator('#fsel').inputValue(),'4-3-3');
          await page.locator('[data-act=autoLU]').click();
          assert.equal(await page.locator('[data-act=saveLU]').isEnabled(),true);
        }
        if(route==='club'){
          const clubTabs=page.getByRole('tablist',{name:'Ενότητες συλλόγου'});
          assert.equal(await clubTabs.locator('.club-tab-icon[aria-hidden=true]').count(),7);
          await clubTabs.locator('[data-id=xi]').press('End');
          assert.equal(await clubTabs.locator('[data-id=info]').evaluate(el=>el===document.activeElement),true);
          await clubTabs.locator('[data-id=info]').press('ArrowRight');
          assert.equal(await clubTabs.locator('[data-id=xi]').evaluate(el=>el===document.activeElement),true);
          if(screenshots&&[390,1440].includes(width))await clubTabs.screenshot({path:screenshots+'/club-tabs-'+width+'.png'});
          for(const tab of ['roster','contracts','finance','history','stats','info','xi']){
            const button=page.locator('.seg.club [data-id="'+tab+'"]');
            await button.click();
            assert.equal(await button.getAttribute('aria-selected'),'true');
            assert.equal(await page.getByRole('tabpanel').getAttribute('aria-labelledby'),'club-tab-'+tab);
            assert.equal(await page.locator('.club4 .pitchwrap').count(),tab==='xi'?1:0);
            if(tab==='roster'&&width===390){
              const row=page.locator('.prow').first();
              assert.equal(await row.getByRole('button',{name:'Διαχείριση'}).count(),0);
              await row.locator('[data-act=pinfo]').first().click();
              await page.getByRole('dialog').locator('.player-detail').waitFor();
              await page.keyboard.press('Escape');
            }

            if(screenshots&&[390,1440].includes(width)&&['roster','contracts','xi'].includes(tab))await page.screenshot({path:screenshots+'/club-'+tab+'-'+width+'.png'});
            assert.equal(await page.locator('.seg.club [aria-selected="true"]').count(),1);
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'club '+tab+' overflows at '+width);
          }
        }
        if(route==='calendar'){
          const month=await page.locator('.calwrap h2').first().innerText();
          await page.getByRole('button',{name:'Επόμενος μήνας'}).click();
          assert.notEqual(await page.locator('.calwrap h2').first().innerText(),month);
          await page.getByRole('button',{name:'Προηγούμενος μήνας'}).click();
          assert.equal(await page.locator('.calwrap h2').first().innerText(),month);
          assert.ok(await page.locator('.calg .cday').count()>=28);
        }
        if(route==='table'){
          const region=page.getByRole('region',{name:/Πίνακας βαθμολογίας/});
          await region.waitFor();
          if(width<=430){
            const table=region.locator('.ft');
            const shape=await table.evaluate(el=>{const row=el.querySelector('tbody tr');const team=row.querySelector('.standings-team');const image=team.querySelector('.media-wrap,svg');const name=team.querySelector('button');const a=image.getBoundingClientRect(),b=name.getBoundingClientRect();return {gap:b.left-a.right,vertical:Math.abs((a.top+a.bottom-b.top-b.bottom)/2)}});
            assert.ok(shape.gap>=0&&shape.vertical<20,'crest and name overlap at '+width);
            await region.evaluate(el=>{el.scrollLeft=el.scrollWidth});
            assert.ok(await region.evaluate(el=>el.scrollLeft>0),'statistics must scroll on mobile');
            assert.ok(await page.locator('.standings-scroll-hint').isVisible());
            await region.evaluate(el=>{el.scrollLeft=0});
            if(screenshots)await page.screenshot({path:screenshots+'/standings-'+width+'.png'});
          }

          await region.locator('[data-act=tinfo]').first().click();
          await page.getByRole('dialog').locator('.tbox').waitFor();
          await page.keyboard.press('Escape');
        }
        if(route==='teams'){
          assert.equal(await page.locator('.team-directory-intro h1').innerText(),'Ομάδες');
          const teamDetails=page.locator('.tcard details').first();
          assert.equal(await teamDetails.evaluate(el=>el.open),false);
          await teamDetails.locator('summary').click();assert.equal(await teamDetails.evaluate(el=>el.open),true);
          await teamDetails.locator('summary').click();assert.equal(await teamDetails.evaluate(el=>el.open),false);
          if(screenshots&&width===390)await page.locator('.teams').screenshot({path:screenshots+'/teams-directory-390.png'});
          await page.locator('.tcard [data-act=tinfo]').first().click();
          await page.getByRole('dialog').locator('.tbox').waitFor();
          await page.keyboard.press('Escape');
        }
        if(route==='home'&&width<=430){
          for(const selector of ['.wkc','.xic']){
            const dimensions=await page.locator(selector).evaluate(el=>{const box=el.getBoundingClientRect();const parent=el.parentElement.getBoundingClientRect();return {width:box.width,parent:parent.width}});
            assert.ok(dimensions.width>=dimensions.parent-2,selector+' must span the mobile row');
          }
          assert.equal(await page.locator('.wkc .wt b').evaluateAll(nodes=>nodes.every(el=>el.scrollWidth<=el.clientWidth+1)),true);
          const toggle=page.locator('.xic [data-act=pstyle][data-id=faces]');
          await toggle.click();
          await page.locator('.xic .pitch.faces').waitFor();
          await page.locator('.xic [data-act=pstyle][data-id=pes]').click();
          await page.locator('.xic .pes-field').waitFor();
        }
        if(route==='rules'){
          await page.locator('#rq').fill('συμβόλαι');
          assert.ok(await page.locator('.rules section.card:visible').count()>0);
          assert.ok(await page.locator('.rules section.card[hidden]').count()>0);
          await page.locator('#rq').fill('');
          assert.equal(await page.locator('.rules section.card[hidden]').count(),0);
        }
        if(route==='home'&&[390,1440].includes(width)){
          await page.evaluate(()=>{const b=document.createElement('button');b.dataset.act='onbGo';b.dataset.id='0';b.id='qa-onboarding';document.body.append(b)});
          await page.locator('#qa-onboarding').click();
          const guide=page.getByRole('dialog').locator('.onb');
          await guide.waitFor();
          await guide.locator('[data-act=onbGo]').click();
          await guide.getByText('Η αγορά').waitFor();
          await guide.locator('[data-act=onbEnd]').click();
          await page.evaluate(()=>{const b=document.createElement('button');b.dataset.act='help';b.dataset.id='activation';b.id='qa-help';document.body.append(b)});
          await page.locator('#qa-help').click();
          await page.getByRole('dialog').locator('.help-detail').waitFor();
          assert.equal(await page.getByRole('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
          await page.keyboard.press('Escape');
        }
        if(route==='home'){
          const rank=page.locator('.skp>b');
          assert.equal(await rank.textContent(),'8η');
          const gap=await rank.evaluate(el=>{
            const digit=new Range();digit.selectNodeContents(el.firstChild);
            return el.querySelector('sup').getBoundingClientRect().left-digit.getBoundingClientRect().right;
          });
          assert.ok(gap>0,'rank suffix overlaps the numeral at '+width);
          await page.locator('#bell').click();
          await page.getByRole('dialog').locator('.notification-detail').waitFor();
          assert.equal(await page.getByRole('dialog').locator('.notification-detail').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
          await page.keyboard.press('Escape');
        }
        if(route==='more'){
          const menu=page.locator('.menu-directory');
          assert.equal(await menu.locator('h3').count(),3);
          assert.equal(await menu.locator('a[href="#squad"]').count(),0);
          assert.equal(await menu.locator('a[href="#club"]').count(),1);
          assert.equal(await menu.locator('a[href="#calendar"]').count(),1);
          assert.equal(await menu.locator('a[href="#matches"]').count(),0);
          assert.equal(await menu.locator('a[href="#market"]').count(),1);
          assert.equal(await menu.locator('a[href="#transfers"]').count(),0);
          assert.equal(await menu.locator('a[href="#admin"]').count(),0);
          const settings=menu.locator('.menu-settings');
          assert.equal(await settings.locator('[data-act=logout]').isVisible(),false);
          await settings.locator('summary').press('Enter');
          assert.equal(await settings.locator('[data-act=logout]').isVisible(),true);
          if(width===390){
            await menu.locator('[data-act=installInfo]').click();
            await page.getByRole('dialog').getByText('Εγκατάσταση EFEL').waitFor();
            await page.getByRole('dialog').getByText(/δεν είναι ακόμη διαθέσιμες/).waitFor();
            await page.keyboard.press('Escape');
            await page.evaluate(()=>{Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',configurable:true})});
            await menu.locator('[data-act=installInfo]').click();
            await page.getByRole('dialog').getByText(/Προσθήκη στην οθόνη Αφετηρίας/).waitFor();
            await page.keyboard.press('Escape');
            await page.evaluate(()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=async()=>{window.installCalled=true};e.userChoice=Promise.resolve({outcome:'accepted'});window.dispatchEvent(e)});
            await menu.locator('[data-act=installInfo]').click();await page.getByRole('dialog').getByRole('button',{name:'Εγκατάσταση',exact:true}).click();
            assert.equal(await page.evaluate(()=>window.installCalled),true);
          }
          if(await settings.evaluate(el=>el.open))await settings.locator('summary').press('Enter');
          await menu.locator('[data-act=inbox]').waitFor();
          await menu.locator('[data-act=mgr]').click();
          await page.getByRole('dialog').locator('.mgrcard').waitFor();
          assert.equal(await page.getByRole('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
          await page.keyboard.press('Escape');
          if(width<=430)assert.equal(await page.locator('#nav a:visible').count(),5);
          if(screenshots&&[390,1440].includes(width))await page.screenshot({path:screenshots+'/menu-'+width+'.png'});
          await menu.locator('a[href="#calendar"]').click();
          await page.locator('#view[data-route=calendar]').waitFor();
          await page.locator('#navMore').click();
          await menu.waitFor();
        }
        const overflowing=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
        assert.equal(overflowing,false,route+' overflows at '+width);
        if (screenshots&&[390,1440].includes(width)&&['home','market','transfers'].includes(route)) {
          if(crestFixtures)await page.locator('.club-media').first().evaluate(img=>img.decode());
          await page.screenshot({path:screenshots+'/'+route+'-'+width+'.png'});
        }
      }
      if (process.env.EFEL_CALENDAR_SCREENSHOTS&&[390,1440].includes(width)){
        await page.evaluate(()=>{location.hash='calendar'});
        await page.locator('.calg').waitFor();
        const dir=process.env.EFEL_CALENDAR_SCREENSHOTS;
        fs.mkdirSync(dir,{recursive:true});
        await page.screenshot({path:dir+'/calendar-'+width+'.png'});
      }
      if (width===390) {
        await page.evaluate(()=>{location.hash='market'});
        await page.locator('#fq').waitFor();
        await page.locator('[data-act=fpage]:not(:disabled)').first().click();
        assert.ok((await page.locator('.pager').innerText()).includes('61–120'));
        await page.locator('#fav').selectOption('all');
        await page.locator('#fq').fill('zzzz-no-player-987');
        await page.locator('.market-empty').getByText('Δεν βρέθηκαν παίκτες').waitFor();
        await page.locator('.market-empty [data-act=freset]').click();
        await page.locator('[data-act=fview][data-id=cards]').click();
        assert.equal(await page.locator('[data-act=fview][data-id=cards]').getAttribute('aria-pressed'),'true');
        await page.locator('.cgrid .ecard').first().waitFor();
        await page.locator('[data-act=fview][data-id=list]').click();
        await page.locator('#fav').selectOption('all');
        await page.locator('#fq').fill('Mbappe');
        await page.getByRole('button',{name:'Kylian Mbappé',exact:true}).first().click();
        const dialog=page.getByRole('dialog');
        await dialog.waitFor();
        await dialog.getByText('65.000.000 €',{exact:true}).first().waitFor();
        assert.equal(await dialog.locator('.player-detail .vals').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
        await dialog.locator('.v-efb').getByText('450.000 GP',{exact:true}).waitFor();
        assert.equal(await dialog.locator('.v-efb').getByText('450.000 GP',{exact:true}).count(),1);
        assert.ok((await dialog.locator('.v-efb').innerText()).includes('Η τιμή GP είναι ξεχωριστή.'));
        await dialog.getByText('65 εκατ. €',{exact:true}).first().waitFor();
        await dialog.locator('.e5-face.is-photo img').evaluate(img=>img.decode());
        if(screenshots)await page.screenshot({path:screenshots+'/player-390.png'});
        assert.equal(await page.locator('#view').evaluate(el=>el.inert),true);
        await page.keyboard.press('Escape');
        assert.equal(await page.getByRole('dialog').count(),0);
        await page.locator('#fq').fill('Son Heung-Min');
        await page.locator('[data-act=pinfo][data-id=s43063]').first().click();
        await dialog.getByText('MAX OVR 89',{exact:true}).waitFor();
        assert.ok((await dialog.locator('.v-efb').innerText()).includes('Μη διαθέσιμη τιμή GP'));
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('[data-act=pinfo][data-id=s50374711]').count(),0);
        await page.locator('#fq').fill('Samu Costa');
        await page.locator('button[data-act=pinfo][data-id=s16912601]').first().click();
        await dialog.locator('.e5-face .eface[style*="sp/"]').waitFor();
        await page.keyboard.press('Escape');
        await page.locator('#fq').fill('Harry Kane');
        const bid=page.locator('input[id^=bid_]').first();
        const bidEur=Number(await bid.inputValue());
        await page.locator('[data-act=bid]').first().click();
        await page.locator('[data-act=go]').click();
        await page.waitForFunction(()=>window.qaRequests?.some(([name])=>name==='efel_place_bid_eur'));
        assert.equal(await page.evaluate(()=>window.qaRequests.find(([n])=>n==='efel_place_bid_eur')[1].p_eur),bidEur);
        await page.evaluate(()=>{location.hash='matches'});
        await page.locator('[data-act=mcard][data-id="1"]').first().click();
        await dialog.locator('.match-detail .vs').waitFor();
        const managers=dialog.locator('.match-managers .match-manager');
        assert.equal(await managers.count(),2);
        assert.equal(await managers.locator('[data-act=mgr]').count(),2);
        assert.equal(await managers.locator('.av').count(),2);
        assert.equal(await dialog.locator('.match-managers').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
        assert.equal(await dialog.locator('.match-detail').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
        await dialog.locator('[data-act=slotEdit]').click();
        await dialog.locator('#league-time').fill('2030-03-15T20:00');
        await dialog.locator('#league-note').fill('Calendar QA');
        await dialog.locator('[data-act=sendSlots]').click();
        await page.waitForFunction(()=>window.qaRequests?.some(([name,args])=>name==='efel_calendar_propose'&&args.p_note==='Calendar QA'));
        await page.evaluate(()=>{location.hash='calendar'});
        await page.locator('[data-act=calNav][data-id="1"]').click();
        await page.locator('.cday:not(.out)').last().click();
        await dialog.locator('.day-own-availability summary').click();
        await dialog.locator('[data-act=addAvailability]').click();
        await dialog.locator('[data-act=removeAvailability]').waitFor();
        await dialog.locator('[data-act=calendarFriendly]').click();
        assert.equal(await dialog.locator('input[type=datetime-local]').count(),1);
        await dialog.locator('#fr_t0').fill('2030-03-15T21:30');
        await dialog.locator('#fr_note').fill('Friendly QA');
        await dialog.locator('[data-act=frSend]').click();
        await page.waitForFunction(()=>window.qaRequests?.some(([name,args])=>name==='efel_calendar_friendly'&&args.p_opp===2&&args.p_note==='Friendly QA'));
        await page.locator('[data-act=inbox]').click();
        await dialog.locator('[data-act=thread]').first().click();
        assert.equal(await dialog.locator('.manager-messages').count(),1);
        await dialog.locator('#message-body').fill('Private calendar message');
        await dialog.locator('[data-act=sendMessage]').click();
        await dialog.locator('#conversation').getByText('Private calendar message').waitFor();
        await page.keyboard.press('Escape');
        await page.evaluate(()=>{location.hash='matches'});
        await page.locator('#hs_1').fill('2');
        await page.locator('#as_1').fill('1');
        await page.locator('[data-act=report]').click();
        await page.waitForFunction(()=>window.qaRequests?.some(([name,args])=>name==='efel_report_score'&&args.p_hg===2&&args.p_ag===1));
        await page.evaluate(()=>{location.hash='admin'});
        await page.getByText('Η διαχείριση είναι διαθέσιμη στους διοργανωτές.').waitFor();
      }
      assert.deepEqual(errors,[],JSON.stringify({width,errors}));
      await page.close();
      console.log('Passed 12 manager routes at',width);
    }
    {
      const now=new Date(), chosen=new Date(now.getFullYear(),now.getMonth()+2,0,21,0), dateStr=new Date(chosen-chosen.getTimezoneOffset()*60000).toISOString().slice(0,10);
      const initial=structuredClone(fixture);
      fixture.friendlies=[{id:91,home:1,away:2,proposed_by:2,status:'proposed',slots:[chosen.toISOString()]}];
      fixture.manager_availability=[{id:81,manager_id:'10000000-0000-4000-8000-000000000002',club_id:2,starts_at:chosen.toISOString(),ends_at:new Date(+chosen+3600000).toISOString()}];
      for(const width of [390,1440]){
        const {page,errors}=await setup(browser,'manager',width);await page.evaluate(()=>{location.hash='calendar'});
        await page.locator('[data-act=calNav][data-id="1"]').click();
        await page.locator('[data-act=calendarDay][data-id="'+dateStr+'"]').click();
        const dialog=page.getByRole('dialog'),panel=dialog.locator('.calendar-day-dialog');await panel.waitFor();
        await panel.locator('.day-available').waitFor();
        assert.equal(await panel.locator('.day-booking').count(),1);
        assert.ok((await panel.locator('.day-booking').innerText()).includes('Barcelona'));
        assert.ok((await panel.locator('.day-booking').innerText()).includes('Πρόταση'));
        assert.equal(await panel.locator('.day-booking img,.day-booking svg').count()>0,true);
        assert.equal(await panel.locator('.day-available img,.day-available svg').count()>0,true);
        assert.equal(await panel.locator('.day-disclosure[open]').count(),0);
        assert.equal(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
        if(screenshots)await panel.screenshot({path:screenshots+'/calendar-day-'+width+'.png'});
        await panel.locator('.help-trigger').click();
        assert.equal(await page.locator('.office-bubble:popover-open').count(),1);
        await page.keyboard.press('Escape');assert.equal(await page.locator('.office-bubble:popover-open').count(),0);
        await panel.locator('.day-disclosure summary').first().click();
        await panel.locator('[data-act=calendarLeague]').click();await dialog.locator('#league-time').waitFor();
        assert.ok((await dialog.locator('#league-time').inputValue()).startsWith(dateStr));
        await page.keyboard.press('Escape');await page.locator('[data-act=calendarDay][data-id="'+dateStr+'"]').click();
        await dialog.locator('.day-available [data-act=calendarFriendly]').click();
        assert.equal(await dialog.locator('#fr_opp').inputValue(),'2');
        assert.ok((await dialog.locator('#fr_t0').inputValue()).startsWith(dateStr));
        assert.deepEqual(errors,[]);await page.close();
      }
      Object.assign(fixture,initial);delete fixture.friendlies;delete fixture.manager_availability;
    }
    for(const width of [390,1440]){
      const {page,errors,requests}=await setup(browser,'manager',width);
      await page.evaluate(()=>{location.hash='market'});await page.locator('#fav').selectOption('all');await page.locator('#fq').fill('Kylian Mbappé');
      await page.locator('[data-act=pinfo][data-id=s110718]').first().click();const dialog=page.getByRole('dialog');
      await dialog.locator('.v-efb').getByText('450.000 GP',{exact:true}).waitFor();
      assert.ok((await dialog.locator('.v-efel').innerText()).includes('65.000.000'));
      assert.equal(await dialog.locator('.v-efb').getByText('450.000 GP').count(),1);
      assert.equal(await dialog.locator('.vals').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
      if(screenshots)await dialog.locator('.vals').screenshot({path:screenshots+'/price-availability-'+width+'.png'});
      await page.keyboard.press('Escape');
      await page.evaluate(()=>{location.hash='rules'});await page.locator('#view[data-route=rules]').waitFor();
      assert.ok((await page.locator('#view').innerText()).includes('1 GP = 1.000 €'));
      assert.equal((await page.locator('#view').innerText()).includes('85 →'),false);
      await page.locator('[data-act=help][data-id=tiers]').click();
      assert.ok((await dialog.innerText()).includes('1 GP = 1.000 €'));
      await page.keyboard.press('Escape');
      await page.evaluate(()=>{location.hash='home'});await page.locator('[data-act=gpinfo]').first().click();
      await dialog.locator('.bud').waitFor();assert.equal((await dialog.innerText()).includes('Αξία στο eFootball'),false);
      assert.ok((await dialog.innerText()).includes('Αξία ρόστερ στην EFEL'));
      assert.equal(requests.some(url=>url.includes('standard-prices.json')),false);
      assert.deepEqual(errors,[]);await page.close();
    }
    {
      const saved=structuredClone(fixture.matches);
      fixture.matches=Array.from({length:14},(_,i)=>({id:100+i,league_id:1,season_no:1,md:i+1,home:i%2?2:1,away:i%2?1:2,status:i<8?'final':'open',...(i<8?{hg:2,ag:1,updated_at:'2026-11-28T15:00:00Z'}:{})}));
      fixture.matches[8].time_agreed='2030-03-15T20:30:00+02:00';
      for(const width of [360,390,1440]){
        const {page,errors}=await setup(browser,'manager',width);await page.locator('.office-schedule').waitFor();
        const panel=page.locator('.home4 .cal'),cards=panel.locator('.office-fixture');
        assert.equal(await panel.locator('.office-fixture-group').count(),2);
        assert.equal(await panel.locator('.office-fixture-group').nth(0).locator('.office-fixture').count(),3);
        assert.equal(await panel.locator('.office-fixture-group').nth(1).locator('.office-fixture').count(),2);
        assert.equal(await panel.locator('.office-fixture-more').getAttribute('open'),null);
        assert.equal(await cards.count(),14);assert.equal(await cards.locator('.office-fixture-side').count(),28);
        assert.equal(await cards.locator('.office-fixture-side').evaluateAll(sides=>sides.every(side=>side.querySelector('img,svg'))),true);
        assert.ok((await panel.innerText()).includes('Barcelona'));assert.ok((await panel.innerText()).includes('Real Madrid'));
        assert.ok((await panel.innerText()).includes('2–1'));assert.ok((await panel.innerText()).includes('Ενημέρωση σκορ'));
        const agreed=panel.locator('.office-fixture[data-id="108"] time'),unscheduled=panel.locator('.office-fixture[data-id="109"] time');
        const expectedClock=await page.evaluate(()=>new Date('2030-03-15T20:30:00+02:00').toLocaleTimeString('el-GR',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}));
        assert.ok((await agreed.innerText()).includes(expectedClock));assert.equal(await agreed.getAttribute('title'),'Συμφωνημένη έναρξη');
        assert.equal(await agreed.getAttribute('datetime'),'2030-03-15T18:30:00.000Z');
        assert.equal((await unscheduled.innerText()).includes(':'),false);assert.equal(await unscheduled.getAttribute('title'),'Πρόγραμμα');
        const finalDate=panel.locator('.office-fixture[data-id="107"] time');assert.equal((await finalDate.innerText()).includes(':'),false);
        assert.equal(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        if(screenshots&&width!==360)await panel.screenshot({path:screenshots+'/office-schedule-'+width+'.png'});
        await panel.locator('.office-fixture-more summary').click();
        assert.equal(await panel.locator('.office-fixture-more .office-fixture:visible').count(),9);
        await panel.locator('.office-fixture-more .office-fixture').first().click();
        await page.getByRole('dialog').locator('.match-detail').waitFor();await page.keyboard.press('Escape');
        assert.deepEqual(errors,[]);await page.close();
      }
      fixture.matches=[];
      const {page:empty,errors:emptyErrors}=await setup(browser,'manager',390);
      await empty.locator('.office-fixture-empty').waitFor();assert.deepEqual(emptyErrors,[]);await empty.close();
      fixture.matches=saved;
    }
    for(const width of [390,1440]){
      const {page,errors}=await setup(browser,'manager',width);
      await page.evaluate(()=>{location.hash='market'});
      const status=page.locator('.market-status');
      await status.getByText(/Γύρος .* ανοιχτός/).waitFor();
      await status.getByRole('button',{name:'Κρυφές προσφορές',exact:true}).press('Enter');
      let tip=page.locator('.office-bubble:popover-open');await tip.getByText(/παραμένει κρυφή/).waitFor();
      assert.equal(await tip.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1}),true);
      if(screenshots)await page.screenshot({path:screenshots+'/help-market-'+width+'.png'});
      await page.keyboard.press('Escape');assert.equal(await page.locator('.office-bubble:popover-open').count(),0);
      await page.evaluate(()=>{location.hash='home'});await page.locator('[data-act=gpinfo]').first().click();
      const dialog=page.getByRole('dialog');await dialog.locator('.bud').waitFor();
      await dialog.getByRole('button',{name:'Δεσμεύσεις και απόθεμα',exact:true}).click();tip=dialog.locator('.office-bubble:popover-open');
      await tip.getByText(/κάθε κενή θέση/).waitFor();await page.keyboard.press('Escape');
      assert.equal(await dialog.isVisible(),true);assert.equal(await dialog.locator('.office-bubble:popover-open').count(),0);
      await page.keyboard.press('Escape');await page.evaluate(()=>{location.hash='club'});
      await page.locator('.seg.club [data-id=contracts]').click();await page.locator('.ct [data-act=pinfo][data-id=s110718]').first().click();
      await dialog.getByRole('button',{name:'Βοήθεια συμβολαίου',exact:true}).click();tip=dialog.locator('.office-bubble:popover-open');
      await tip.getByText(/τελευταία σεζόν/).waitFor();
      assert.equal(await tip.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1}),true);
      if(screenshots)await page.screenshot({path:screenshots+'/help-contract-'+width+'.png'});
      await tip.getByRole('button',{name:'Κλείσιμο επεξήγησης'}).click();assert.equal(await dialog.isVisible(),true);
      assert.equal(await page.evaluate(()=>window.qaRequests?.some(([n])=>['efel_renew','efel_release','efel_place_bid_eur'].includes(n))||false),false);
      assert.deepEqual(errors,[]);await page.close();
    }
    {
      const savedRoster=structuredClone(fixture.roster);
      for(const width of [390,1440]){
        fixture.roster=savedRoster.map(r=>({...r,activation:'pending'}));
        const {page,errors}=await setup(browser,'manager',width);await page.evaluate(()=>{location.hash='rules'});
        const activationRule=page.locator('.rules section').filter({hasText:'Ενεργοποίηση κάρτας'});
        await activationRule.waitFor();assert.ok((await activationRule.innerText()).includes('δεν προστίθεται αυτόματα αντικαταστάτης'));
        assert.equal((await activationRule.innerText()).includes('έως OVR'),false);
        await page.evaluate(()=>{location.hash='club'});await page.locator('.seg.club [data-id=contracts]').click();
        await page.locator('.ct [data-act=pinfo][data-id=s110718]').first().click();const dialog=page.getByRole('dialog');
        await dialog.locator('[data-act=actConfirm]').click();
        assert.ok((await dialog.innerText()).includes('άλλον ενεργό παίκτη από το ρόστερ σου'));
        assert.ok((await dialog.innerText()).includes('Δεν προστίθεται αυτόματα αντικαταστάτης'));
        assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
        if(screenshots)await dialog.screenshot({path:screenshots+'/activation-guidance-'+width+'.png'});
        await dialog.locator('[data-act=actUnable]').click();
        await page.waitForFunction(()=>window.qaRequests?.some(([name,args])=>name==='efel_declare_unable'&&args.p_player===110718));
        assert.equal(await page.evaluate(()=>window.qaRequests.some(([name])=>name==='efel_confirm_activation')),false);
        assert.deepEqual(errors,[]);await page.close();
        fixture.roster=savedRoster.map(r=>({...r,activation:'unable'}));
        const state=await setup(browser,'manager',width);await state.page.evaluate(()=>{location.hash='club'});
        await state.page.locator('.seg.club [data-id=contracts]').click();
        await state.page.locator('.ct [data-act=pinfo][data-id=s110718]').first().click();
        const player=state.page.getByRole('dialog');await player.getByText('Κάρτα μη διαθέσιμη · δεν μπορεί να παίξει').waitFor();
        assert.equal((await player.innerText()).includes('έως OVR'),false);assert.deepEqual(state.errors,[]);await state.page.close();
      }
      fixture.roster=savedRoster;
    }
    for(const width of [390,1440]){
      const {page,errors}=await setup(browser,'manager',width);await page.evaluate(()=>{location.hash='market'});
      await page.locator('#fav').selectOption('all');await page.locator('#fq').fill('Mbappe');
      await page.locator('[data-act=pinfo][data-id=s110718]').first().click();const dialog=page.getByRole('dialog');
      let star=dialog.locator('.star-detail');await star.waitFor();
      assert.equal(await star.getAttribute('aria-pressed'),'false');assert.ok((await star.innerText()).includes('Παρακολούθηση παίκτη'));
      await star.focus();const scrollBefore=await star.evaluate(el=>{const values=[];for(let p=el.parentElement;p;p=p.parentElement)if(p.scrollHeight>p.clientHeight)values.push(p.scrollTop);return values});
      await page.keyboard.press('Enter');
      assert.deepEqual(await star.evaluate(el=>{const values=[];for(let p=el.parentElement;p;p=p.parentElement)if(p.scrollHeight>p.clientHeight)values.push(p.scrollTop);return values}),scrollBefore);
      assert.equal(await star.getAttribute('aria-pressed'),'true');assert.ok((await star.innerText()).includes('Αφαίρεση από παρακολούθηση'));
      assert.equal(await star.evaluate(el=>document.activeElement===el),true);
      assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
      if(screenshots)await star.screenshot({path:screenshots+'/watchlist-'+width+'.png'});
      await page.keyboard.press('Escape');await page.locator('[data-act=pinfo][data-id=s110718]').first().click();
      star=dialog.locator('.star-detail');assert.equal(await star.getAttribute('aria-pressed'),'true');
      await star.click();assert.equal(await star.getAttribute('aria-pressed'),'false');
      assert.equal(await star.evaluate(el=>document.activeElement===el),true);
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#view [data-act=star][data-id=s110718]').first().getAttribute('aria-pressed'),'false');
      assert.equal(await page.evaluate(()=>window.qaRequests?.some(([name])=>name==='efel_make_offer_eur'||name==='efel_buy_free')||false),false);
      assert.deepEqual(errors,[]);await page.close();
    }
    for(const width of [390,1440]){
      const {page,errors}=await setup(browser,'manager',width);await page.evaluate(()=>{location.hash='transfers'});
      await page.locator('.scout-drawer').waitFor();
      // An update can render before the browser dispatches the deferred details toggle event.
      await page.evaluate(()=>{const d=document.querySelector('.scout-drawer');d.open=true;const sel=document.querySelector('#sav');sel.value='all';sel.dispatchEvent(new Event('change',{bubbles:true}))});
      assert.equal(await page.locator('.scout-drawer').evaluate(el=>el.open),true);
      assert.equal(await page.locator('#sav').inputValue(),'all');await page.locator('#sq').fill('Kane');
      await page.waitForFunction(()=>document.querySelector('#sq')?.value==='Kane');
      await page.locator('.scout-drawer summary').click();assert.equal(await page.locator('.scout-drawer').evaluate(el=>el.open),false);
      const scoutSummary=page.locator('.scout-drawer summary .market-filter-summary');
      await scoutSummary.getByText('«Kane»',{exact:true}).waitFor();
      await scoutSummary.getByText('Όλοι',{exact:true}).waitFor();
      await page.locator('.scout-drawer summary').click();
      await page.locator('.scout-result-count').getByText(/^\d+ παίκτ/).waitFor();
      await page.locator('.scout-drawer summary').click();
      if(screenshots)await page.screenshot({path:`${screenshots}/active-scout-filters-${width}.png`});
      await page.locator('.scout-drawer summary').click();
      await page.locator('#sav').selectOption('human');
      await page.locator('#sq').fill('zz-no-player-qa');
      const emptyScout=page.locator('.scout-drawer .market-empty');
      await emptyScout.getByText('Δεν βρέθηκαν παίκτες').waitFor();
      await scoutSummary.getByText('«zz-no-player-qa»',{exact:true}).waitFor();
      await scoutSummary.getByText('Σε managers',{exact:true}).waitFor();
      assert.equal(await page.locator('.scout-result-count').count(),0);
      if(screenshots){
        await emptyScout.scrollIntoViewIfNeeded();
        await page.screenshot({path:`${screenshots}/empty-scout-${width}.png`});
      }
      await emptyScout.getByRole('button',{name:'Καθαρισμός φίλτρων'}).press('Enter');
      assert.equal(await page.locator('#sq').inputValue(),'');
      assert.equal(await page.locator('#sav').inputValue(),'all');
      assert.equal(await page.locator('#sq').evaluate(el=>el===document.activeElement),true);
      assert.equal(await emptyScout.count(),0);
      await page.evaluate(()=>{location.hash='market'});await page.locator('.market-filters').waitFor();
      await page.evaluate(()=>{const d=document.querySelector('.market-filters');d.open=true;const sel=document.querySelector('#fg');sel.value='DEF';sel.dispatchEvent(new Event('change',{bubbles:true}))});
      assert.equal(await page.locator('.market-filters').evaluate(el=>el.open),true);
      assert.equal(await page.locator('#fg').inputValue(),'DEF');
      await page.locator('.market-filters summary').click();assert.equal(await page.locator('.market-filters').evaluate(el=>el.open),false);
      const activeFilters=page.locator('.market-filter-summary');
      assert.match(await activeFilters.innerText(),/Αμυν/);
      if(screenshots)await page.screenshot({path:`${screenshots}/active-market-filters-${width}.png`});
      await page.locator('.filters [data-act=freset]').click();
      assert.equal(await activeFilters.count(),0);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      assert.deepEqual(errors,[]);await page.close();
    }
    {
      const oldRoster=structuredClone(fixture.roster);fixture.qaWatchlist=['s133543','s47287'];
      for(const width of [390,1440]){
        for(const scenario of [
          {fin:{free:20000,reserve:85000,reserve_to:18,roster:1,in_bids:0},expected:'20.000.000 €',note:'Ενδεικτικά διαθέσιμα μετά'},
          {fin:{free:20000,reserve:0,reserve_to:1,roster:1,in_bids:0},expected:'10.000.000 €',note:'Ενδεικτικά διαθέσιμα μετά'},
          {fin:{free:20000,reserve:85000,reserve_to:18,roster:1,in_bids:5000},note:'δεν υπολογίζεται όσο υπάρχουν ανοιχτές κρυφές προσφορές'},
          {fin:{free:20000},note:'δεν είναι διαθέσιμο αυτή τη στιγμή'}
        ]){
          fixture.qaFinance=scenario.fin;const {page,errors}=await setup(browser,'manager',width);
          await page.evaluate(()=>{location.hash='market'});const plan=page.locator('.short-plan');await plan.waitFor();
          assert.ok((await plan.innerText()).includes(scenario.note));
          if(scenario.expected)assert.ok((await plan.innerText()).includes(scenario.expected));
          if(!scenario.expected)assert.equal((await plan.innerText()).includes('Ενδεικτικά διαθέσιμα μετά'),false);
          assert.equal((await plan.innerText()).includes('Δεν βγαίνει'),false);
          assert.equal(await plan.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
          if(screenshots&&scenario.fin.reserve===85000&&scenario.fin.in_bids===0)await plan.screenshot({path:screenshots+'/watchlist-plan-'+width+'.png'});
          assert.deepEqual(errors,[]);await page.close();
        }
      }
      const cat=JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'../standard.json'),'utf8'));
      const ids=cat.map(p=>Number(p[0].slice(1))).filter(id=>![133543,47287].includes(id)).slice(0,29);
      fixture.roster=ids.map(player_id=>({player_id,club_id:1,paid:5000,activation:'active',contract_until:2}));
      fixture.qaFinance={free:20000,reserve:0,reserve_to:18,roster:29,in_bids:0};
      const full=await setup(browser,'manager',390);await full.page.evaluate(()=>{location.hash='market'});
      const plan=full.page.locator('.short-plan');await plan.waitFor();assert.ok((await plan.innerText()).includes('Δεν χωρούν όλοι: διαθέσιμες θέσεις 1'));
      assert.equal((await plan.innerText()).includes('Ενδεικτικά διαθέσιμα μετά'),false);assert.deepEqual(full.errors,[]);await full.page.close();
      fixture.roster=oldRoster;delete fixture.qaFinance;delete fixture.qaWatchlist;
    }
    {
      const savedConfig=structuredClone(fixture.config);
      fixture.config=fixture.config.map(r=>r.key==='phase'?{...r,value:'season'}:r.key==='window_open'?{...r,value:true}:r);
      for(const width of [390,1440]){
        for(const scenario of [
          {fin:{free:20000,reserve:5000,reserve_to:18,roster:17},before:'20.000.000 €',after:'20.000.000 €'},
          {fin:{free:20000,reserve:0,reserve_to:18,roster:18},before:'20.000.000 €',after:'15.000.000 €'},
          {fin:{free:20000},before:'20.000.000 €',after:'—'},
          {fin:{},before:'—',after:'—'}
        ]){
          fixture.qaFinance=scenario.fin;const {page,errors}=await setup(browser,'manager',width);
          await page.evaluate(()=>{location.hash='market'});await page.locator('#fq').fill('Kane');
          await page.locator('[data-act=pinfo][data-id=s47287]').first().click();const dialog=page.getByRole('dialog');
          await dialog.locator('[data-act=buy]').click();const confirm=dialog.locator('.transaction-confirm');await confirm.waitFor();
          assert.equal(await confirm.locator('.flow b').nth(0).innerText(),scenario.before);
          assert.equal(await confirm.locator('.flow b').nth(1).innerText(),scenario.after);
          assert.equal(await page.evaluate(()=>window.qaRequests?.some(([n])=>n==='efel_buy_free')||false),false);
          assert.ok((await confirm.innerText()).includes(scenario.after==='—'?'δεν είναι διαθέσιμη':'ενδεικτικό'));
          assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
          if(screenshots&&scenario.fin.reserve===0)await confirm.screenshot({path:screenshots+'/purchase-preview-'+width+'.png'});
          if(width===390&&scenario.fin.reserve===0){await confirm.locator('[data-act=go]').click();await page.waitForFunction(()=>window.qaRequests?.some(([n,a])=>n==='efel_buy_free'&&a.p_player===47287));}
          assert.deepEqual(errors,[]);await page.close();
        }
      }
      delete fixture.qaFinance;fixture.config=savedConfig;
    }
    fixture.config.find(item=>item.key==='phase').value='season';
    fixture.config.find(item=>item.key==='window_open').value=true;
    fixture.roster.push({player_id:47287,club_id:2,paid:55000,activation:'active',contract_until:2});
    fixture.offers=[{id:42,from_club:1,to_club:2,turn:1,round:2,status:'open',gp:60000,
      player_id:47287,created_at:'2026-11-20T10:00:00Z',expires_at:'2030-03-17T10:00:00Z'}];
    const {page:transfer,errors:transferErrors}=await setup(browser,'manager',390);
    await transfer.evaluate(()=>{location.hash='transfers'});
    await transfer.locator('[data-act=counter][data-id="42"]').click();
    assert.equal(await transfer.locator('#cgp').inputValue(),'60000000');
    await transfer.locator('#cgp').fill('65001000');
    await transfer.locator('[data-act=sendCounter]').click();
    await transfer.waitForFunction(()=>window.qaRequests?.some(([name,args])=>name==='efel_counter_offer_eur'&&args.p_offer===42&&args.p_eur===65001000));
    await transfer.locator('.scout-drawer summary').click();
    await transfer.locator('#sav').selectOption('all');
    await transfer.locator('#sq').fill('Harry Kane');
    await transfer.locator('[data-act=offerM][data-id=s47287]').first().click();
    await transfer.locator('#ogp').fill('36000001');
    await transfer.locator('[data-act=sendOffer]').click();
    assert.equal(await transfer.locator('#ogp').evaluate(el=>el.validity.valid),false);
    assert.equal(await transfer.locator('[data-act=go]').count(),0);
    await transfer.locator('#ogp').fill('36000000');
    assert.equal(await transfer.locator('output[for=ogp]').innerText(),'36 εκατ. €');
    await transfer.locator('[data-act=sendOffer]').click();
    const confirmation=transfer.locator('.transaction-confirm');
    await confirmation.waitFor();
    assert.equal(await confirmation.locator('.flow').evaluate(el=>[...el.querySelectorAll('b')].every(b=>b.scrollWidth<=b.clientWidth+1)),true);
    await transfer.locator('[data-act=go]').click();
    await transfer.waitForFunction(()=>window.qaRequests?.some(([name,args])=>name==='efel_make_offer_eur'&&args.p_player===47287&&args.p_eur===36000000));
    assert.deepEqual(transferErrors,[]);
    await transfer.close();
    {
      const previousConfig=structuredClone(fixture.config),previousRoster=structuredClone(fixture.roster);
      fixture.config=fixture.config.map(row=>row.key==='phase'?{...row,value:'season'}:row.key==='window_open'?{...row,value:true}:row);
      fixture.roster=fixture.roster.map(row=>row.player_id===110718?{...row,contract_until:1}:row);
      for(const width of [390,1440]){
        const {page,errors}=await setup(browser,'manager',width);
        await page.evaluate(()=>{location.hash='club'});await page.locator('.seg.club [data-id=contracts]').click();
        const table=page.locator('.ct');assert.equal(await table.locator('[data-act=renew]').count(),0);
        const row=table.locator('[data-id=s110718]');
        assert.equal(await row.count(),1);
        assert.match(await row.innerText(),/Σεζόν 1 · φέτος/);
        assert.match(await row.innerText(),/20.000.000/);
        await page.getByRole('button',{name:'Κανόνες συμβολαίων'}).press('Enter');
        await page.locator('.office-bubble:popover-open').getByText(/Χωρίς ανανέωση/).waitFor();
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('.office-bubble:popover-open').count(),0);
        if(screenshots)await table.screenshot({path:screenshots+'/contract-list-'+width+'.png'});
        await table.locator('[data-act=pinfo][data-id=s110718]').first().click();
        const dialog=page.getByRole('dialog'),panel=dialog.locator('.player-contract');await panel.waitFor();
        assert.equal(await panel.locator('[data-act=renew]').count(),2);
        assert.ok((await panel.locator('[data-act=renew]').nth(0).innerText()).includes('20.000.000'));
        assert.ok((await panel.locator('[data-act=renew]').nth(1).innerText()).includes('39.000.000'));
        assert.equal(await panel.locator('[data-act=release]').count(),1);
        assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
        if(screenshots)await panel.screenshot({path:screenshots+'/player-contract-'+width+'.png'});
        await panel.locator('[data-act=renew]').first().click();await dialog.locator('.transaction-confirm').waitFor();
        assert.equal(await page.evaluate(()=>window.qaRequests?.some(([n])=>n==='efel_renew')||false),false);
        assert.ok((await dialog.innerText()).includes('20.000.000'));
        await dialog.locator('[data-act=go]').click();await page.waitForFunction(()=>window.qaRequests?.some(([n,a])=>n==='efel_renew'&&a.p_player===110718&&a.p_seasons===1));
        await page.keyboard.press('Escape');
        await table.locator('[data-act=pinfo][data-id=s110718]').first().click();
        await dialog.locator('.player-contract [data-act=release]').click();await dialog.locator('.transaction-confirm').waitFor();
        assert.equal(await page.evaluate(()=>window.qaRequests?.some(([n])=>n==='efel_release')||false),false);
        await dialog.locator('[data-act=go]').click();await page.waitForFunction(()=>window.qaRequests?.some(([n,a])=>n==='efel_release'&&a.p_player===110718));
        await page.keyboard.press('Escape');
        await page.evaluate(()=>{location.hash='teams'});await page.locator('.tcard details').first().locator('summary').click();
        assert.equal(await page.locator('.tcard [data-act=release]').count(),0);
        const other=page.locator('.tcard').nth(1);await other.locator('details summary').click();
        await other.locator('[data-act=pinfo][data-id=s47287]').first().click();await dialog.locator('.player-detail').waitFor();
        assert.equal(await dialog.locator('.player-contract').count(),0);
        await dialog.locator('[data-act=cmp]').click();
        await other.locator('[data-act=pinfo][data-id=s47287]').first().click();
        assert.ok((await dialog.locator('[data-act=cmp]').innerText()).includes('Ακύρωση'));
        await dialog.locator('[data-act=cmp]').click();
        assert.ok((await dialog.locator('[data-act=cmp]').innerText()).includes('Σύγκριση'));
        await dialog.locator('[data-act=cmp]').click();
        await page.evaluate(()=>{location.hash='club'});await page.locator('.seg.club [data-id=contracts]').click();
        await page.locator('.ct [data-act=pinfo][data-id=s110718]').first().click();
        await dialog.locator('[data-act=cmp]').click();await dialog.locator('.cmp').waitFor();
        assert.equal(await dialog.locator('.cmp tr').evaluateAll(rows=>rows.every(r=>{const c=r.querySelectorAll('td');return ![...c].some(x=>x.textContent.trim()==='—')||!r.querySelector('.hi')})),true);
        assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
        await page.keyboard.press('Escape');

        assert.deepEqual(errors,[]);await page.close();
      }
      fixture.config=previousConfig.map(row=>row.key==='window_open'?{...row,value:false}:row);fixture.roster=previousRoster;
      {
        const {page,errors}=await setup(browser,'manager',390);await page.evaluate(()=>{location.hash='club'});
        await page.locator('.seg.club [data-id=contracts]').click();await page.locator('.ct [data-act=pinfo][data-id=s110718]').first().click();
        const panel=page.getByRole('dialog').locator('.player-contract');await panel.waitFor();
        assert.equal(await panel.locator('[data-act=renew]').count(),0);assert.equal(await panel.locator('[data-act=release]').count(),0);
        assert.ok((await panel.innerText()).includes('Η ανανέωση ανοίγει στην τελευταία σεζόν'));
        assert.ok((await panel.innerText()).includes('Η αποδέσμευση είναι διαθέσιμη όταν ανοίξει'));
        assert.deepEqual(errors,[]);await page.close();
      }

    }
    fixture.config.find(row=>row.key==='window_open').value=true;
    const savedMatches=fixture.matches;
    fixture.matches=[];
    const {page:emptyPage,errors:emptyErrors}=await setup(browser,'manager',390);
    await emptyPage.evaluate(()=>{location.hash='matches'});
    await emptyPage.locator('#view[data-route=matches] .card.empty').waitFor();
    assert.equal(await emptyPage.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    assert.deepEqual(emptyErrors,[]);
    await emptyPage.close();
    fixture.matches=savedMatches;
    const {page:mobileAdmin,errors:mobileAdminErrors}=await setup(browser,'admin',390);
    await mobileAdmin.evaluate(()=>{location.hash='admin'});
    await mobileAdmin.locator('#view[data-route=admin] #a_budget').waitFor();
    assert.equal(await mobileAdmin.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    assert.equal(await mobileAdmin.locator('[data-act=reprice],[data-act=saveVals],[data-efb]').count(),0);
    assert.ok((await mobileAdmin.locator('#view').innerText()).includes('1 GP = 1.000 €'));
    if(screenshots)await mobileAdmin.locator('#a_hg').locator('xpath=ancestor::section').screenshot({path:screenshots+'/admin-pricing-390.png'});
    assert.equal(await mobileAdmin.locator('#navAdmin').getAttribute('hidden'),null);
    assert.deepEqual(mobileAdminErrors,[]);
    await mobileAdmin.close();
    const {page:admin,errors}=await setup(browser,'admin',1440);
    await admin.evaluate(()=>{location.hash='admin'});
    await admin.locator('#view[data-route=admin] .card').first().waitFor();
    await admin.locator('#navAdmin').waitFor({state:'visible'});
    assert.equal(await admin.locator('[data-act=reprice],[data-act=saveVals],[data-efb]').count(),0);
    if(screenshots)await admin.locator('#a_hg').locator('xpath=ancestor::section').screenshot({path:screenshots+'/admin-pricing-1440.png'});
    await admin.locator('#a_hg').fill('1200000');await admin.locator('[data-act=saveGate]').click();
    await admin.waitForFunction(()=>window.qaRequests.some(([n,a])=>n==='efel_set_config'&&a.p_key==='home_gate'&&a.p_value===1200));
    assert.equal(await admin.evaluate(()=>window.qaRequests.some(([n,a])=>n==='efel_reprice_admin'||(n==='efel_set_config'&&['efb_gp','efel_ratio'].includes(a.p_key)))),false);
    await admin.locator('#a_budget').fill('360000001');
    await admin.locator('[data-act=saveCfg]').click();
    assert.equal(await admin.evaluate(()=>window.qaRequests.filter(([n,a])=>n==='efel_set_config'&&a.p_key==='budget').length),0);
    await admin.locator('#a_budget').fill('600001000');
    await admin.locator('[data-act=saveCfg]').click();
    await admin.waitForFunction(()=>window.qaRequests.some(([n,a])=>n==='efel_set_config'&&a.p_key==='budget'&&a.p_value===600001));
    await admin.locator('[data-act=economyLab]').click();
    await admin.locator('#model-weeks').fill('6');
    await admin.locator('[data-act=modelForecast]').click();
    assert.equal(await admin.locator('#model-output p').filter({hasText:'Τέλος 2ης σεζόν'}).filter({hasText:'Καλύπτεις'}).count(),1);
    assert.deepEqual(errors,[]);
    await admin.close();
    const catalogue=JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'../standard.json'),'utf8'));
    const ids=catalogue.filter(p=>p[3]<72&&p[3]>65).slice(0,12).map(row=>Number(row[0].slice(1)));
    fixture.roster=[110718,...ids].map(player_id=>({club_id:1,player_id,paid:5000,contract_until:1,activation:'active'}));
    fixture.players.push({id:ids[0],price:90000});
    fixture.config.push({key:'min_zone',value:{GK:2}});
    fixture.matches.push({id:21,league_id:1,season_no:1,md:3,home:1,away:3,status:'open'},
      {id:22,league_id:1,season_no:1,md:9,home:2,away:1,hg:3,ag:2,status:'final',updated_at:new Date().toISOString()});
    // The next opponent is unassigned. Profile history includes an away result without an agreed kickoff.
    fixture.club_managers=fixture.club_managers.slice(0,1);
    fixture.clubs[0].lineup={f:'4-4-2',xi:[110718,...ids.slice(0,10)]};
    fixture.efel_friendly_relationships=[{club_a:1,club_b:2,played:5,paid_a_week:2,paid_b_week:2}];
    for(const width of [360,390,430,1440]){
      const {page,errors}=await setup(browser,'manager',width);
      await page.evaluate(()=>{location.hash='squad'});
      const row=page.locator('.sqh:has-text("Βασικοί") + .sql .sqr').first();await row.waitFor();
      const geometry=await row.evaluate(el=>{const a=[el.querySelector('.squad-drag'),el.querySelector('.sqb'),el.querySelector('[data-act=pinfo]')].map(x=>x.getBoundingClientRect());return {a:a.map(x=>({top:x.top,bottom:x.bottom,left:x.left,right:x.right,width:x.width})),overflow:document.documentElement.scrollWidth>innerWidth}});
      assert.equal(geometry.overflow,false);assert.ok(geometry.a[0].width<=40);
      assert.ok(Math.max(...geometry.a.map(x=>x.top))-Math.min(...geometry.a.map(x=>x.top))<10,'controls must share one row');
      assert.ok(geometry.a[0].right<=geometry.a[1].left+1&&geometry.a[1].right<=geometry.a[2].left+1);
      if(screenshots&&[390,1440].includes(width))await row.screenshot({path:screenshots+'/squad-row-'+width+'.png'});
      assert.deepEqual(errors,[]);await page.close();
    }

    for(const [width,mode] of [[390,'pes'],[1440,'faces']]){
      const {page,errors}=await setup(browser,'manager',width);
      await page.evaluate(()=>{location.hash='squad'});
      await page.locator('#view[data-route=squad]').waitFor();
      if(mode==='faces'){await page.evaluate(()=>localStorage.setItem('efel_pitch_qa-user',JSON.stringify('faces')));await page.reload();await page.locator('#view[data-route=squad]').waitFor()}
      const player=page.locator(mode==='pes'?'.pes-field [data-act=slot][data-drag-pid]':'.pitch [data-act=slot][data-drag-pid]').first();
      await player.scrollIntoViewIfNeeded();
      const pid=await player.getAttribute('data-drag-pid');
      await player.click();assert.equal(await player.evaluate(el=>el.classList.contains('sel')),true);
      await player.click();assert.equal(await player.evaluate(el=>el.classList.contains('sel')),false);
      const src=await player.boundingBox(),from={x:Math.round(src.x+src.width/2),y:Math.round(src.y+src.height/2)};
      const bench=page.locator('.sqh:has-text("Αναπληρωματικοί") + .sql [data-act=bench]').first();
      const previous=await bench.getAttribute('data-id');
      let cdp;
      if(width===390){cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true});await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from.x+15,y:from.y+15}]});}
      else{await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(from.x+15,from.y+15,{steps:3})}
      assert.equal(await page.locator('.squad-drag-ghost').isVisible(),true);
      assert.ok((await page.locator('.squad-drag-ghost').innerText()).length>2);
      if(width===390){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from.x,y:880}]});await page.waitForFunction(()=>{const r=document.querySelector('.sqh + .sql [data-act=bench]')?.getBoundingClientRect();const b=[...document.querySelectorAll('.sqh')].find(e=>e.textContent.includes('Αναπληρωματικοί'))?.nextElementSibling?.querySelector('[data-act=bench]')?.getBoundingClientRect();return b&&b.top>100&&b.bottom<810},null,{timeout:12000});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from.x,y:450}]});await page.waitForTimeout(100)}else await bench.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));const box=await bench.boundingBox(),to={x:Math.round(box.x+box.width/2),y:Math.round(box.y+box.height/2)};
      if(width===390)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[to]});else await page.mouse.move(to.x,to.y,{steps:5});
      await page.waitForTimeout(250);
      assert.equal(await bench.evaluate(el=>el.classList.contains('squad-drop-target')),true);
      if(screenshots&&width===390)await page.screenshot({path:screenshots+'/pitch-to-bench-390.png'});
      if(width===390){await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach()}else await page.mouse.up();
      await page.getByText('Δεν υπάρχουν εκκρεμείς αλλαγές.').waitFor();
      assert.equal(await page.locator(mode==='pes'?'.pes-field [data-act=slot][data-id="0"]':'.pitch [data-act=slot][data-id="0"]').getAttribute('data-drag-pid'),previous);
      assert.equal(await bench.getAttribute('data-id'),pid);
      assert.equal(await page.locator('.squad-drag-ghost').count(),0);
      assert.deepEqual(errors,[]);await page.close();
    }
    {
      const {page,errors}=await setup(browser,'manager',390);
      await page.evaluate(()=>{location.hash='squad'});
      await page.locator('#view[data-route=squad]').waitFor();
      const starters=page.locator('.sqh:has-text("Βασικοί") + .sql [data-act=bench]');
      await starters.first().waitFor();
      await page.evaluate(()=>{window.qaFailSave=true});
      const first=await starters.nth(0).getAttribute('data-id');
      const second=await starters.nth(1).getAttribute('data-id');
      await starters.nth(0).click();
      await page.locator('.pes-field [data-act=slot][data-id="1"]').click();
      assert.equal(await starters.nth(0).getAttribute('data-id'),second);
      assert.equal(await starters.nth(1).getAttribute('data-id'),first);
      assert.equal(new Set(await starters.evaluateAll(els=>els.map(e=>e.dataset.id))).size,11);
      const bench=page.locator('.sqh:has-text("Αναπληρωματικοί") + .sql [data-act=bench]');
      const substitute=await bench.first().getAttribute('data-id');
      await bench.first().click();
      await starters.first().click();
      assert.equal(await starters.first().getAttribute('data-id'),substitute);
      assert.ok((await bench.all()).length>0);
      await page.getByText(/QA αποτυχία/).waitFor();
      assert.equal(await page.locator('[data-act=saveLU]').isEnabled(),true);
      await page.evaluate(()=>{window.qaFailSave=false});
      await page.locator('[data-act=saveLU]').click();
      await page.getByText('Δεν υπάρχουν εκκρεμείς αλλαγές.').waitFor();
      const saved=await page.evaluate(()=>window.qaRequests.filter(r=>r[0]==='efel_save_squad'));
      assert.equal(saved.length,2);
      assert.equal(saved[1][1].p_xi.length,11);
      assert.ok(saved[1][1].p_bench.length>0);
      assert.equal(await page.evaluate(()=>window.qaRequests.some(r=>r[0]==='efel_save_lineup'||r[0]==='efel_save_bench')),false);
      // Drag a starter onto another starter, then confirm automatic persistence.
      const sourceRow=page.locator('.sqh:has-text("Βασικοί") + .sql .sqr').first();
      const draggedId=await sourceRow.locator('[data-act=bench]').getAttribute('data-id');
      const grip=sourceRow.locator('[data-drag-pid]'),destination=starters.nth(1);
      await grip.scrollIntoViewIfNeeded();
      const from=await grip.boundingBox(),to=await destination.boundingBox();
      await page.mouse.move(from.x+from.width/2,from.y+from.height/2);await page.mouse.down();
      await page.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:6});
      assert.equal(await page.locator('.squad-drag-ghost').isVisible(),true);
      assert.equal(await destination.evaluate(el=>el.classList.contains('squad-drop-target')),true);
      if(screenshots)await page.screenshot({path:screenshots+'/squad-drag-390.png'});
      await page.mouse.up();
      assert.equal(await page.locator('.squad-drag-ghost').count(),0);
      assert.equal(await starters.nth(1).getAttribute('data-id'),draggedId);
      await page.getByText('Δεν υπάρχουν εκκρεμείς αλλαγές.').waitFor();
      assert.ok((await page.evaluate(()=>window.qaRequests.filter(r=>r[0]==='efel_save_squad'))).length>=3);
      // Edits made while a slow save is running are queued and survive navigation.
      await page.evaluate(()=>{window.qaDelaySave=1400});
      await page.locator('#fsel').selectOption('4-3-3');
      await page.getByText('Αποθήκευση…').waitFor();
      await page.locator('#fsel').selectOption('4-2-3-1');
      await page.evaluate(()=>{location.hash='home'});
      await page.waitForFunction(()=>window.qaRequests.filter(r=>r[0]==='efel_save_squad').some(r=>r[1].p_f==='4-2-3-1'),null,{timeout:8000});
      await page.waitForTimeout(1600);
      await page.evaluate(()=>{window.qaDelaySave=0;location.hash='squad'});
      await page.locator('#view[data-route=squad]').waitFor();
      await page.getByText('Δεν υπάρχουν εκκρεμείς αλλαγές.').waitFor();
      assert.equal(await page.locator('#fsel').inputValue(),'4-2-3-1');
      // Emulated touchscreen drag uses the dedicated grip without disabling page scrolling.
      const mobileStarters=page.locator('.sqh:has-text("Βασικοί") + .sql [data-act=bench]');
      const mobileRow=page.locator('.sqh:has-text("Βασικοί") + .sql .sqr').first();
      const mobileId=await mobileRow.locator('[data-act=bench]').getAttribute('data-id');
      const mobileGrip=mobileRow.locator('[data-drag-pid]');await mobileGrip.scrollIntoViewIfNeeded();
      const touchFrom=await mobileGrip.boundingBox(),touchTo=await mobileStarters.nth(1).boundingBox();
      const cdp=await page.context().newCDPSession(page);
      await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true});
      const point=(box)=>({x:Math.round(box.x+box.width/2),y:Math.round(box.y+box.height/2)});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(touchFrom)]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(touchTo)]});
      assert.equal(await page.locator('.squad-drag-ghost').isVisible(),true);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      assert.equal(await mobileStarters.nth(1).getAttribute('data-id'),mobileId);
      await page.getByText('Δεν υπάρχουν εκκρεμείς αλλαγές.').waitFor();
      await cdp.detach();

      assert.deepEqual(errors,[]);
      await page.close();
    }
    for(const width of [390,1440]){
      const {page,errors}=await setup(browser,'manager',width);
      const dialog=page.getByRole('dialog');
      await page.evaluate(()=>{location.hash='paper'});
      await page.locator('.paper .headline').waitFor();
      if(screenshots)await page.screenshot({path:screenshots+'/paper-'+width+'.png',fullPage:true});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
      await page.locator('.paper .pclose').click();
      await page.locator('#view[data-route=home]').waitFor();
      if(width===390){
        const value=page.locator('.wkc .wt b').last();
        await value.evaluate(el=>{el.textContent='+1.234,56 εκατ. €'});
        assert.equal(await value.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
        assert.equal(await page.locator('.xic .pdot[data-act=pinfo]').count(),11);
        const field=page.locator('.xic .pes-field');
        assert.equal(await field.evaluate(el=>[...el.querySelectorAll('.pdot .pn')].every(n=>{const a=n.getBoundingClientRect(),b=el.getBoundingClientRect();return a.left>=b.left-1&&a.right<=b.right+1})),true);
        if(screenshots)await page.locator('.home4 .pair:has(.xic)').screenshot({path:screenshots+'/lineup-populated-390.png'});
      }
      const todo=page.locator('.ros.todo');
      await todo.locator('[data-id=contracts] .symbol-count').getByText('13',{exact:true}).waitFor();
      await todo.locator('.office-alert').filter({hasText:'Χωρίς manager'}).locator('.club-media').waitFor();
      if(screenshots)await todo.screenshot({path:screenshots+'/office-alerts-'+width+'.png'});
      for(const [tile,title] of [['.wkc','Η εβδομάδα σου'],['.budget-tile','Budget και αξία συλλόγου']]){
        const trigger=page.locator(tile+' .tile-hit');
        await trigger.click({position:{x:12,y:(await trigger.boundingBox()).height-12}});
        await dialog.waitFor();
        assert.ok((await dialog.textContent()).includes(title),title);
        assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
        await page.keyboard.press('Escape');
        await trigger.focus();await page.keyboard.press('Enter');await dialog.waitFor();
        await page.keyboard.press('Escape');
      }
      await page.locator('.sum-crest').click();
      const names=dialog.locator('.value-player');
      assert.equal(await names.count(),5);
      assert.equal(await names.first().getAttribute('data-id'),'s'+ids[0]);
      const match=dialog.locator('.club-result[data-id="22"]');
      assert.equal(await match.locator('.club-media').count(),2);
      assert.equal(await match.locator('.score-chip').innerText(),'3–2');
      assert.equal(await match.locator('time').getAttribute('title'),'Ενημέρωση σκορ');
      const fans=dialog.locator('.fan-trigger');await fans.click();
      await dialog.locator('.office-bubble:popover-open').getByText(/Κάθε επιβεβαιωμένο/).waitFor();
      await page.keyboard.press('Escape');
      assert.ok(await dialog.isVisible());
      assert.equal(await page.evaluate(()=>document.elementFromPoint(innerWidth/2,innerHeight-8).closest('#nav')!==null),false);
      assert.equal(await dialog.locator(':popover-open').count(),0);
      if(screenshots)await page.screenshot({path:screenshots+'/club-'+width+'.png'});
      await match.click();await dialog.getByText(/Τελικό αποτέλεσμα/i).first().waitFor();
      await page.keyboard.press('Escape');
      await page.evaluate(()=>{location.hash='matches'});
      await page.locator('.friendly-help .help-trigger').click();
      await page.locator('.office-bubble:popover-open').getByText(/Κανονίστε φιλικό/).waitFor();
      const bubble=page.locator('.office-bubble:popover-open');
      assert.ok(await bubble.evaluate(el=>{const r=el.getBoundingClientRect();return r.x>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&r.top>=0}));
      if(screenshots&&width===390)await page.screenshot({path:screenshots+'/friendly-help-390.png'});
      await bubble.locator('button').click();
      assert.deepEqual(errors,[]);await page.close();
    }
    console.log('Passed office counters, full-tile mouse and keyboard activation, value order, result crests/dates and friendly popovers.');
    console.log('Passed sign-in wiring, search, pagination, player dialog, isolated bid, transfer and score submissions, and admin gating.');
  } finally { await browser.close(); }
}

if (screenshots) fs.mkdirSync(screenshots,{recursive:true});
test().catch(error=>{console.error(error);process.exitCode=1});
