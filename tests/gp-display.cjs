const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(__dirname+'/../app.js','utf8');
assert.equal(src.includes('\uFFFD'),false,'app must preserve UTF-8 text');
assert.ok(src.includes("+' €'"),'euro symbol must survive serialization');
const load=src.slice(src.indexOf('let loading=null, priceCache=null;'),src.indexOf('async function loadAll()'));
const pick=src.match(/function pickCat\(\)\{[^\n]+/)[0];
const value=src.slice(src.indexOf('function valueBox(p){'),src.indexOf('function seasonStats('));
const rows=Array.from({length:2001},(_,i)=>({id:i+1,price:5000,gp:i===0?null:i===1?0:i===2?3100:5000}));rows[2000]={id:2001,price:470000,gp:450000};
const requests=[];let fail=false;
const S={me:'fixture',prices:{},gamePrices:{},cat:rows.map(p=>({id:'s'+p.id}))};
const sb={from(t){assert.equal(t,'players');return {select(fields){assert.equal(fields,'id,price,gp');return this;},order(k){assert.equal(k,'id');return this;},range(a,b){requests.push([a,b]);return Promise.resolve(fail&&a===1000?{error:{message:'fixture failure'}}:{data:rows.slice(a,b+1),count:rows.length,error:null});}};}};
const ctx=vm.createContext({S,sb,MINP:5000,exactMoney:n=>(n*1000).toLocaleString('el-GR')+' €'});
vm.runInContext(load+pick+'\n'+value,ctx);
(async()=>{
 const result=await ctx.loadPrices('fixture',[]);assert.equal(result.data.length,2001);assert.equal(requests.length,3);
 for(const p of result.data){S.prices['s'+p.id]=p.price;S.gamePrices['s'+p.id]=p.gp;}
 ctx.pickCat();
 assert.match(ctx.valueBox(S.cat[0]),/Μη διαθέσιμη τιμή GP/);
 assert.match(ctx.valueBox(S.cat[1]),/Μη διαθέσιμη τιμή GP/);
 assert.match(ctx.valueBox(S.cat[2]),/3.100 GP/);
 const expensive=ctx.valueBox(S.cat[2000]);assert.match(expensive,/470.000.000 €/);assert.match(expensive,/450.000 GP/);assert.doesNotMatch(expensive,/470.000 GP/);
 await ctx.loadPrices('fixture',[]);assert.equal(requests.length,3);
 fail=true;const failed=await ctx.loadPrices('fixture',[{key:'min_price',value:5000}]);assert.equal(failed.error.message,'fixture failure');
 console.log('PASS: all GP pages, floor prices, null/zero, separate league/GP values, cache and page errors');
})().catch(e=>{console.error(e);process.exitCode=1;});

