const fs=require('node:fs'),assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const {Metro:M}=require('./dist/engine.js'),{Decisions:D}=require('./dist/decision.js'),{Expenses:E}=require('./dist/expenses.js');
let seed=Number(process.env.SEED||20261201),initialSeed=seed;
const rand=n=>{seed=(seed+0x6D2B79F5)>>>0;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)%n;};
// Independent catalogue: do not reuse production products, timestamps, expiry
// indexing, dominance rules, or inventory normalization.
function catalogue(s){let c=[...[35,45,60,90].map(n=>({id:'c'+n,n,price:Math.round(s.prices['c'+n]*100)})),...['d1','d3','l1','l3','l7'].map(id=>({id,hours:Number(id.slice(1))*24,all:id[0]==='l',price:Math.round(s.prices[id]*100)}))];if(s.metro7)c.push({id:'d7',hours:168,all:false,price:Math.round(s.metro7*100)});return c.filter(t=>!s.disabled.includes(t.id));}
const ts=(d,t='00:00')=>Date.parse(d+'T'+t+':00+08:00');
function exhaustive(events,s){if(s.owned?.length)return require('./verify-refund-oracle.cjs').oracle(events,s);let cache=new Map(),products=catalogue(s),threshold=Math.round(s.threshold*100);
let cards=(s.owned||[]).filter(c=>c.status==='active').map(c=>[ts(c.activation)+s.days*86400000,Number(c.product.slice(1)),ts(c.activation,c.time)]);
function visit(i,b,cards,passes){if(i===events.length)return 0;let e=events[i];if(i&&e.month!==events[i-1].month)b=0;
cards=cards.filter(c=>c[1]>0&&c[0]>e.time).sort((a,b)=>a[0]-b[0]||a[2]-b[2]||a[1]-b[1]);passes=passes.filter(p=>p[0]>e.time).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);let key=JSON.stringify([i,b,cards,passes]);if(cache.has(key))return cache.get(key);
let cash=e.mode==='metro'&&b>=threshold?Math.round(e.fare*s.discount):e.fare,best=cash+visit(i+1,e.mode==='metro'?Math.min(threshold,b+cash):b,cards,passes);
for(let p of passes)if(p[1]||e.mode==='metro')best=Math.min(best,visit(i+1,b,cards,passes));
if(e.mode==='metro')for(let k=0;k<cards.length;k++)if(cards[k][2]<=e.time){let next=cards.map(c=>c.slice());next[k][1]--;best=Math.min(best,visit(i+1,b,next,passes));}
for(let p of products){if(p.price>=best||!p.all&&e.mode!=='metro')continue; // nonnegative remaining cost
if(p.n)best=Math.min(best,p.price+visit(i+1,b,[...cards,[ts(e.date)+s.days*86400000,p.n-1,e.time]],passes));else best=Math.min(best,p.price+visit(i+1,b,cards,[...passes,[e.time+p.hours*3600000,!!p.all]]));}
cache.set(key,best);return best;}
return visit(0,0,cards,[])+(s.owned||[]).reduce((v,c)=>v+Math.round(c.price*100),0);}
function audit(a,s,r){let seen=new Set(),cashByMonth={},balance=0,month='',sum=0,all=[];let products=catalogue(s);
for(let x of r.actions){if(x.kind==='wallet'){assert.equal(x.covered.length,1);all.push({index:x.i,type:'wallet',cost:x.cost});sum+=x.cost;}else{sum+=x.ticket.price-(x.refund?.amount||0);assert.ok(x.covered.length<=(x.ticket.n||Infinity));let expected=x.actual?Math.round(s.owned.find(c=>c.id===x.recordId).price*100):products.find(p=>p.id===x.ticket.id)?.price;assert.equal(x.ticket.price,expected);
let start=x.actual?(x.actualStatus==='active'?ts(x.activationDate,x.activationTime):Infinity):a[x.i].time;
let expiry=x.actual?(x.actualStatus==='active'?ts(x.activationDate)+s.days*86400000:Infinity):x.ticket.n?ts(a[x.i].date)+s.days*86400000:start+x.ticket.hours*3600000;assert.equal(x.end,expiry);
for(let k of x.covered){assert.ok(a[k].time>=start&&a[k].time<expiry);assert.ok(x.ticket.all||a[k].mode==='metro');all.push({index:k,type:'ticket'});}}}
all.sort((a,b)=>a.index-b.index);assert.equal(all.length,a.length);
for(let x of all){assert.ok(!seen.has(x.index));seen.add(x.index);let e=a[x.index];if(e.month!==month){balance=0;month=e.month;}if(x.type==='wallet'){let expected=e.mode==='metro'&&balance>=Math.round(s.threshold*100)?Math.round(e.fare*s.discount):e.fare;assert.equal(x.cost,expected);if(e.mode==='metro')balance=Math.min(Math.round(s.threshold*100),balance+x.cost);}}
assert.equal(sum,r.cost);let report=M.report(a,s,r),days=D.buildDays(a,r,M);for(let field of ['payment','allocated'])assert.equal(report.rows.reduce((v,x)=>v+x[field],0),sum);assert.equal(Object.values(days).reduce((v,d)=>v+d.payment,0),sum);assert.equal(Object.values(days).flatMap(d=>d.trips).length,a.length);
assert.ok(r.cost<=M.wallet(a,s).total+(s.owned||[]).reduce((v,c)=>v+Math.round(c.price*100),0));
let ledger=E.build(a,r,M);assert.equal(ledger.total,r.cost);assert.equal(ledger.groups.reduce((v,g)=>v+g.payment,0),r.cost);assert.equal(ledger.groups.reduce((v,g)=>v+g.used,0),a.length);for(let g of ledger.groups)if(g.capacity)assert.equal(g.used+g.unused,g.capacity);
return report;}
function event(date,minute,fare,mode){return {date,month:date.slice(0,7),time:ts(date)+minute*60000,fare,mode,label:'合成测试'};}
module.exports={exhaustive,audit,event};
if(require.main===module){
let stats={seed:initialSeed,started:new Date().toISOString(),exhaustiveCases:0,compositeCases:0,longCases:0,metamorphicChecks:0,trips:0,categories:{},maxSolveMs:0,totalMs:0},started=performance.now();
function verify(a,s,category,expected){trackCoverage(a,s);let t=performance.now(),r=M.solve(a,s);stats.maxSolveMs=Math.max(stats.maxSolveMs,performance.now()-t);audit(a,s,r);assert.equal(r.optimal,true);if(expected!==undefined)assert.equal(r.cost,expected);stats.trips+=a.length;stats.categories[category]=(stats.categories[category]||0)+1;return r;}
let current;
function trackCoverage(a,s){let modes=new Set(a.map(x=>x.mode)),fares=new Set(a.map(x=>x.fare));let v=stats.coverage||(stats.coverage={threeModes:0,variableFares:0,subYuanPrecision:0,ownedCards:0,crossMonth:0,minFareFen:Infinity,maxFareFen:0});if(modes.size===3)v.threeModes++;if(fares.size>1)v.variableFares++;if(a.some(x=>x.fare%100))v.subYuanPrecision++;if(s.owned?.length)v.ownedCards++;if(new Set(a.map(x=>x.month)).size>1)v.crossMonth++;for(let x of a){v.minFareFen=Math.min(v.minFareFen,x.fare);v.maxFareFen=Math.max(v.maxFareFen,x.fare);}}

try{
 const option=(key,env,fallback)=>{let arg=process.argv.find(x=>x.startsWith('--'+key+'='));let n=Number(arg?arg.split('=')[1]:process.env[env]??fallback);if(!Number.isInteger(n)||n<(key==='cases'?1:0))throw Error('Invalid '+key);return n;};
 const count=option('cases','CASES',12000),longCount=option('long','LONG_CASES',12);
 for(let run=0;run<count;run++){
   let s=M.defaults(),category=['mixed','metro-only','bus-ferry','decimal-fares','custom-prices','owned-overlap','expiry-boundary','all-tickets'][run%8];
   s.days=rand(2)?30:31;s.threshold=run%3?90:(1+rand(10000))/100;s.discount=[.01,.5,.85,.9,1][rand(5)];
   if(category==='custom-prices'||category==='all-tickets')for(let k in s.prices)s.prices[k]=(1+rand(30000))/100;
   if(run%7===0)s.metro7=(1+rand(20000))/100;
   if(run%5===0&&category!=='all-tickets')s.disabled=Object.keys(s.prices).filter(()=>rand(3)===0);
   const base=['2026-12-30','2027-01-30','2027-02-27','2027-04-29'][rand(4)],offsets=category==='expiry-boundary'?[0,1,29,30,31,32]:[0,0,1,2,3,6,7,8,32];
   let a=Array.from({length:3+rand(6)},()=>{let date=M.date(ts(base)+offsets[rand(offsets.length)]*86400000),mode=category==='metro-only'?'metro':category==='bus-ferry'?['bus','ferry'][rand(2)]:['metro','metro','bus','ferry'][rand(4)],fare=category==='decimal-fares'?1+rand(50000):([100,200,300,400,500,800,1200,1500,3000,10000][rand(10)]);return event(date,[0,480,481,720,1080,1439][rand(6)],fare,mode);}).sort((a,b)=>a.time-b.time);
   if(category==='mixed'){a[0].mode='metro';a[1].mode='bus';a[2].mode='ferry';}
   if(category==='owned-overlap')s.owned=Array.from({length:1},(_,i)=>({id:'owned'+i,product:['c35','c45','c60','c90'][rand(4)],price:[190,210,270,390][rand(4)],purchase:base,activation:run%2?base:M.date(ts(base)+86400000),time:['00:00','08:00','12:00'][rand(3)],status:['active','active','pending','failed'][rand(4)]}));
   current={run,category,settings:s,events:a};let expected=exhaustive(a,s),r=verify(a,s,category,expected);stats.exhaustiveCases++;
   if(run%100===0){let changed={...s,disabled:[]};assert.ok(M.solve(a,changed).cost<=r.cost);stats.metamorphicChecks++;let more=JSON.parse(JSON.stringify(s));for(let k in more.prices)more.prices[k]+=1;assert.ok(M.solve(a,more).cost>=r.cost);stats.metamorphicChecks++;}
   if((run+1)%1000===0)console.log(JSON.stringify({done:run+1,elapsedMs:Math.round(performance.now()-started)}));
 }
 // Independent clusters: >=32-day empty gaps and a month boundary guarantee
 // no count/pass/discount rights cross clusters. Full-year optimum must equal
 // the sum of independent exhaustive solutions, not a heuristic baseline.
 for(let run=0;run<50;run++){
   let s=M.defaults(),full=[],expected=0;
   for(let c=0;c<11;c++){let base=M.date(ts('2026-12-01')+c*36*86400000),cluster=Array.from({length:5+rand(4)},()=>event(M.date(ts(base)+rand(3)*86400000),480+rand(600),[100,300,800,1200,3000][rand(5)],['metro','metro','bus','ferry'][rand(4)])).sort((a,b)=>a.time-b.time);expected+=exhaustive(cluster,s);full.push(...cluster);}
   current={run,category:'full-year-composite',settings:s,events:full};verify(full,s,'full-year-composite',expected);stats.compositeCases++;
 }
 // Capacity boundaries, mixed modes and different fares over long intervals.
 for(let run=0;run<longCount;run++){
   let s=M.defaults(),a=M.trips(s);a=a.map((e,i)=>({...e,fare:[300,500,800,1200][(i+run)%4]}));
   // Regular bus/ferry patterns keep this realistic without tiny-sample bias.
   for(let i=run;i<180;i+=7){let d=M.date(ts('2026-12-01')+i*86400000);a.push(event(d,750,[100,200,400][rand(3)],i%2?'bus':'ferry'));}
   a.sort((a,b)=>a.time-b.time);current={run,category:'long-mixed-variable',settings:s,events:a};let r=verify(a,s,'long-mixed-variable');stats.longCases++;
   // Removing optional products cannot improve the optimum.
   let restricted={...s,disabled:['l1','l3','l7']};assert.ok(M.solve(a,restricted).cost>=r.cost);stats.metamorphicChecks++;
   console.log(JSON.stringify({longDone:run+1,elapsedMs:Math.round(performance.now()-started)}));
 }
 stats.totalMs=Math.round(performance.now()-started);stats.maxSolveMs=Math.round(stats.maxSolveMs);stats.finished=new Date().toISOString();stats.result='PASS';fs.writeFileSync('ACCURACY-REPORT.json',JSON.stringify(stats,null,2)+'\n');console.log(JSON.stringify(stats,null,2));
}catch(error){fs.writeFileSync('ACCURACY-FAILURE.json',JSON.stringify({seed:initialSeed,error:error.stack,current,stats},null,2));throw error;}

}
