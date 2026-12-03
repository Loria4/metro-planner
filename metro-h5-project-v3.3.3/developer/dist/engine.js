// All monetary calculations use integer fen. Calendar and timestamps use Shanghai local time.
(function(root){
const DAY=86400000, START='2026-12-01', END='2027-12-31';
const months=Array.from({length:13},(_,i)=>i===0?'2026-12':`2027-${String(i).padStart(2,'0')}`);
const date=t=>new Date(t+8*3600000).toISOString().slice(0,10);
const stamp=(d,t='00:00')=>Date.parse(`${d}T${t}:00+08:00`);
const holidays=new Set();
for(const [a,b] of [['2027-01-01','2027-01-03'],['2027-02-05','2027-02-13'],['2027-04-03','2027-04-05'],['2027-05-01','2027-05-05'],['2027-06-09','2027-06-09'],['2027-09-15','2027-09-15'],['2027-10-01','2027-10-07']])for(let t=stamp(a);t<=stamp(b);t+=DAY)holidays.add(date(t));
const makeup=new Set(['2027-01-31','2027-02-14','2027-05-08','2027-09-26','2027-10-09']);
const defaults=()=>({fare:8,threshold:90,discount:.9,days:31,am:'08:00',pm:'18:00',official:true,refundCounts:{2026:0,2027:0},hasExistingCard:'',refundPlans:[],actualRides:[],actualPasses:[],owned:[],overrides:{},extras:[],disabled:[],prices:{c35:190,c45:210,c60:270,c90:390,d1:24,d3:60,l1:26,l3:62,l7:112},metro7:0});
function workday(d,s){let w=new Date(stamp(d)+8*3600000).getUTCDay();return s.official?(makeup.has(d)||w!==0&&w!==6&&!holidays.has(d)):w!==0&&w!==6;}
function trips(s){let a=[];for(let t=stamp(START);t<=stamp(END);t+=DAY){let d=date(t);let work=s.overrides[d]===undefined?workday(d,s):s.overrides[d];if(work)for(let tm of [s.am,s.pm])a.push({time:stamp(d,tm),date:d,month:d.slice(0,7),mode:'metro',fare:Math.round(s.fare*100),label:'通勤'});}
for(let x of s.extras) a.push({time:stamp(x.date,x.time),date:x.date,month:x.date.slice(0,7),mode:x.mode,fare:Math.round(x.fare*100),label:x.note||'计划出行',id:x.id});
for(let e of a){let r=(s.actualRides||[]).find(r=>r.key===(e.id?'extra:'+e.id:'trip:'+e.date+':'+e.time+':'+e.mode));if(r){e.actual=r;e.fare=r.fare;}}return a.sort((a,b)=>a.time-b.time);}
function products(s){let p=[...[35,45,60,90].map(n=>({id:'c'+n,name:n+'次卡',n,price:s.prices['c'+n]})),{id:'d1',name:'地铁一日票',hours:24,price:s.prices.d1},{id:'d3',name:'地铁三日票',hours:72,price:s.prices.d3},...[1,3,7].map(n=>({id:'l'+n,name:'联程'+['','一','','三','','','','七'][n]+'日票',hours:n*24,all:true,price:s.prices['l'+n]}))];if(s.metro7>0)p.push({id:'d7',name:'地铁七日票',hours:168,price:s.metro7});return p.filter(x=>!s.disabled.includes(x.id)).map(x=>({...x,price:Math.round(x.price*100)}));}
function wallet(a,s){let acc=0,m='',total=0,by={};for(let e of a){if(e.month!==m){acc=0;m=e.month;}let c=e.mode==='metro'&&acc>=Math.round(s.threshold*100)?Math.round(e.fare*s.discount):e.fare;if(e.mode==='metro')acc=Math.min(Math.round(s.threshold*100),acc+c);total+=c;by[m]=(by[m]||0)+c;}return {total,by};}
// Exact per-trip dynamic program. A fare payment, count-card debit and time pass
// are alternatives for each ride; count balances survive time-pass use.
// New count cards need not overlap each other: with identical validity and
// static prices, exchanging debits to earliest expiry and delaying the next
// activation cannot increase cost. Fixed (already purchased) cards may overlap.
function solveMixed(a,s){
const n=a.length,limit=Math.round(s.threshold*100),p=products(s),counts=p.filter(x=>x.n),passes=p.filter(x=>x.hours);
const fixed=(s.owned||[]).map(c=>({kind:'ticket',actual:true,recordId:c.id,purchaseDate:c.purchase,activationDate:c.status==='active'?c.activation:'',activationTime:c.time,actualStatus:c.status,ticket:{id:c.product,name:Number(c.product.slice(1))+'次卡',n:Number(c.product.slice(1)),price:Math.round(c.price*100)},start:c.status==='active'?stamp(c.activation,c.time):Infinity,end:c.status==='active'?stamp(c.activation)+s.days*DAY:Infinity,covered:[],other:[]}));
let sunk=fixed.reduce((v,x)=>v+x.ticket.price,0);
if(!n)return {cost:sunk,actions:fixed,states:1,optimal:true};
function until(time){let lo=0,hi=n;while(lo<hi){let mid=(lo+hi)>>1;if(a[mid].time<time)lo=mid+1;else hi=mid;}return lo;}
const ends=a.map(e=>until(stamp(e.date)+s.days*DAY));
const passEnds=a.map(e=>passes.map(t=>until(e.time+t.hours*3600000)));
const cap=a.map((e,i)=>Math.min(90,a.slice(i,ends[i]).filter(x=>x.mode==='metro').length));
const worthCount=a.map((e,i)=>{let fares=a.slice(i,ends[i]).filter(x=>x.mode==='metro').map(x=>x.fare).sort((a,b)=>b-a);return counts.map(t=>t.price<fares.slice(0,t.n).reduce((v,x)=>v+x,0));});
const worthPass=a.map((e,i)=>passes.map((t,k)=>t.price<a.slice(i,passEnds[i][k]).filter(x=>t.all||x.mode==='metro').reduce((v,x)=>v+x.fare,0)));
const ownedEnds=fixed.map(x=>until(x.end));
let layer=new Map(),states=0;
let initial={b:0,end:0,rem:0,mp:0,ap:0,own:fixed.map(x=>x.activationDate?x.ticket.n:0),cost:0,path:null};
layer.set('initial',initial);
for(let i=0;i<n;i++){
 const e=a[i],next=new Map();
 function put(node,changes,cost,step){
   let z={...node,...changes,cost:node.cost+cost};
   if(i+1<n&&a[i+1].month!==e.month)z.b=0;
   if(z.end<=i+1||!z.rem){z.end=0;z.rem=0;}
   if(z.mp<=i+1)z.mp=0;if(z.ap<=i+1)z.ap=0;
   z.own=z.own.map((r,k)=>ownedEnds[k]<=i+1?0:r);
   let key=[z.b,z.end,z.rem,z.mp,z.ap,...z.own].join(',');
   let old=next.get(key);if(!old||z.cost<old.cost){z.path={prev:node.path,step:{...step,i}};next.set(key,z);}
 }
 for(let node of layer.values()){
   states++;
   // Using an applicable pass is free. Still search wallet payment: a small
   // fare may unlock the monthly discount before a later expensive journey.
   let hasPass=node.ap>i||(e.mode==='metro'&&node.mp>i);
   if(hasPass)put(node,{},0,{type:'pass',all:node.ap>i});
   let cash=e.mode==='metro'&&node.b>=limit?Math.round(e.fare*s.discount):e.fare;
   put(node,{b:e.mode==='metro'?Math.min(limit,node.b+cash):node.b},cash,{type:'wallet',cash});
   if(hasPass)continue;
   if(e.mode==='metro'){
     // Count rights are interchangeable; earliest expiry is weakly dominant.
     let owner=-2,expiry=Infinity;
     if(node.rem&&node.end>i){owner=-1;expiry=node.end;}
     for(let k=0;k<fixed.length;k++)if(node.own[k]&&fixed[k].start<=e.time&&ownedEnds[k]>i&&ownedEnds[k]<=expiry){owner=k;expiry=ownedEnds[k];}
     if(owner===-1)put(node,{rem:node.rem-1},0,{type:'count',owner});
     if(owner>=0){let own=node.own.slice();own[owner]--;put(node,{own},0,{type:'count',owner});}
     // Never buy a new count card while an earlier count right is usable.
     if(owner===-2&&!node.rem)for(let k=0;k<counts.length;k++)if(worthCount[i][k]){let t=counts[k];put(node,{end:ends[i],rem:Math.min(t.n-1,cap[i]-1)},t.price,{type:'buyCount',ticket:t,end:stamp(e.date)+s.days*DAY});}
   }
   for(let k=0;k<passes.length;k++){let t=passes[k];if(!worthPass[i][k]||!t.all&&e.mode!=='metro')continue;put(node,t.all?{ap:passEnds[i][k]}:{mp:passEnds[i][k]},t.price,{type:'buyPass',ticket:t,end:e.time+t.hours*3600000});}
 }
 // Exact dominance, not a beam: with identical other rights, a cheaper count
 // balance with at least as many rides and no earlier expiry subsumes a state.
 let groups=new Map();for(let z of next.values()){let key=[z.b,z.mp,z.ap,...z.own].join(',');let list=groups.get(key)||[];list.push(z);groups.set(key,list);}
 layer=new Map();let serial=0;
 for(let list of groups.values()){
   list.sort((a,b)=>a.cost-b.cost||b.end-a.end||b.rem-a.rem);let kept=[];
   for(let z of list){if(kept.some(x=>x.cost<=z.cost&&x.end>=z.end&&x.rem>=z.rem))continue;kept.push(z);layer.set(serial++,z);}
 }
 if(s.onProgress)s.onProgress({done:i+1,total:n,states:layer.size});
}
let best=[...layer.values()].reduce((a,b)=>a.cost<=b.cost?a:b),steps=[];for(let path=best.path;path;path=path.prev)steps.push(path.step);steps.reverse();
let actions=fixed,activeCount,activeMetro,activeAll;
function create(step){let x={kind:'ticket',ticket:step.ticket,i:step.i,j:step.i+1,end:step.end,covered:[],other:[],cost:step.ticket.price};actions.push(x);return x;}
for(let step of steps){let x;
 if(step.type==='wallet'){actions.push({kind:'wallet',i:step.i,j:step.i+1,cost:step.cash,covered:[step.i]});continue;}
 if(step.type==='buyCount'){activeCount=create(step);x=activeCount;}
 if(step.type==='buyPass'){x=create(step);if(step.ticket.all)activeAll=x;else activeMetro=x;}
 if(step.type==='count')x=step.owner<0?activeCount:fixed[step.owner];
 if(step.type==='pass')x=step.all?activeAll:activeMetro;
 x.covered.push(step.i);x.j=step.i+1;if(x.i===undefined)x.i=step.i;
}
return {cost:sunk+best.cost,actions:actions.sort((x,y)=>(x.i??Infinity)-(y.i??Infinity)),states,optimal:true};
}

function refundAPI(){return typeof module!=='undefined'?require('./refunds.js').Refunds:globalThis.Refunds;}
function solve(a,s){for(let e of a){delete e.actual;let r=(s.actualRides||[]).find(r=>r.key===refundAPI().key(e));if(r)e.actual=r;}let effective=(s.refundPlans||[]).length?refundAPI().withForecasts(a,s):s;let result=((effective.owned||[]).length||(effective.actualRides||[]).length||(effective.actualPasses||[]).length)?refundAPI().solve(a,effective,root.Metro||{DAY,START,END,stamp,date,products}):solveMixed(a,effective);for(let x of result.actions){let card=effective.owned?.find(c=>c.id===x.recordId);if(card?.forecast){x.forecast=true;if(card.forecastPurchase)x.actual=false;if(x.refund){x.refund.actual=false;x.refund.reason='forecast';}}}result.constrained=!!s.refundPlans?.length;return result;}
function report(a,s,result){let base=wallet(a,s),rows=Object.fromEntries(months.map(m=>[m,{month:m,rides:0,commute:0,payment:0,gross:0,refunds:0,allocated:0,base:base.by[m]||0,tickets:[],uses:[]}]));
for(let e of a){if(e.mode==='metro')rows[e.month].rides++;if(e.label==='通勤')rows[e.month].commute++;}
for(let x of result.actions){if(x.kind==='wallet'){let m=a[x.i].month;rows[m].payment+=x.cost;rows[m].gross+=x.cost;rows[m].allocated+=x.cost;}else{let purchase=(x.purchaseDate||a[x.i].date).slice(0,7);rows[purchase].payment+=x.ticket.price;rows[purchase].gross+=x.ticket.price;rows[purchase].tickets.push(x);let net=x.ticket.price-(x.refund?.amount||0);if(x.refund){let rm=x.refund.bookDate.slice(0,7);if(rows[rm]){rows[rm].payment-=x.refund.amount;rows[rm].refunds+=x.refund.amount;}}if(!x.covered.length){rows[purchase].allocated+=net;continue;}let share=Math.floor(net/x.covered.length),rem=net%x.covered.length;
for(let [j,k] of x.covered.entries()){let r=rows[a[k].month],fee=a[k].actual?.cash||0;r.payment+=fee;r.gross+=fee;r.allocated+=fee;r.allocated+=share+(j<rem?1:0);if(!r.uses.includes(x))r.uses.push(x);}
for(let k of x.other){rows[a[k].month].payment+=a[k].fare;rows[a[k].month].gross+=a[k].fare;rows[a[k].month].allocated+=a[k].fare;}}
}return {rows:Object.values(rows),base:base.total};}
root.Metro={DAY,START,END,months,date,stamp,defaults,workday,trips,products,wallet,solve,report,refundQuote:(...args)=>refundAPI().quote(...args),refundForecast:(...args)=>refundAPI().forecastQuote(...args),tripKey:e=>refundAPI().key(e)};
})(typeof module!=='undefined'?module.exports:globalThis);
