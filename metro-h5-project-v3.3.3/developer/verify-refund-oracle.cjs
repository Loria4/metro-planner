// Independent exhaustive event search. Searches positive refunds on NEW cards
// too (production proves those dominated), arbitrary card closure and quotas.
const assert=require('node:assert/strict'),fs=require('node:fs'),{Metro:M}=require('./dist/engine.js');
const T=(d,t='00:00')=>Date.parse(d+'T'+t+':00+08:00'),DAY=86400000,H=T('2028-01-01')-1;
const key=e=>e.id?'extra:'+e.id:'trip:'+e.date+':'+e.time+':'+e.mode;
function oracle(a,s){
let catalog=[...[35,45,60,90].map(n=>({id:'c'+n,n,price:Math.round(s.prices['c'+n]*100)})),...['d1','d3','l1','l3','l7'].map(id=>({id,h:Number(id.slice(1))*24,all:id[0]==='l',price:Math.round(s.prices[id]*100)}))].filter(x=>!s.disabled.includes(x.id));if(s.metro7>0&&!s.disabled.includes('d7'))catalog.push({id:'d7',h:168,all:false,price:Math.round(s.metro7*100)});
let fixed=[],timeline=a.map((e,i)=>({...e,i,kind:'ride'})),forced=new Map(),base=0,quotas=[s.refundCounts?.['2026']||0,s.refundCounts?.['2027']||0];
for(let c of s.owned||[]){let price=Math.round(c.price*100),end=c.status==='active'?T(c.activation)+s.days*DAY:T(c.purchase)+8*DAY,meta={id:c.id,price,n:Number(c.product.slice(1)),start:c.status==='active'?T(c.activation,c.time):Infinity,end,real:true,manual:!!c.refund,after:c.historyTime||0};base+=price;let used=c.refund?.usedTrips||c.history||[];for(let u of used){let i=a.findIndex(e=>key(e)===u.key);forced.set(i,c.id);}if(c.refund){let amount=Math.max(0,price-used.reduce((v,u)=>v+u.fare,0));base-=amount;meta.end=c.refund.time;if(used.length)quotas[Number(new Date(c.refund.time+8*3600000).toISOString().slice(0,4))-2026]++;}else if(c.status!=='active'&&end<=H)base-=price;fixed.push(meta);timeline.push({kind:'purchase',time:T(c.purchase,c.purchaseTime||'00:00'),date:c.purchase,month:c.purchase.slice(0,7),meta});}
timeline.sort((x,y)=>x.time-y.time||Number(x.kind!=='purchase')-Number(y.kind!=='purchase'));let memo=new Map();
function visit(i,b,card,passes,q){if(i===timeline.length)return close(i,b,card,passes,q,H,timeline.at(-1)?.time||T('2026-12-01'),true);let e=timeline[i];if(i&&e.month!==timeline[i-1].month)b=0;passes=passes.filter(p=>p.end>e.time);let k=JSON.stringify([i,b,card,passes,q]);if(memo.has(k))return memo.get(k);let value=close(i,b,card,passes,q,e.time,i?timeline[i-1].time:T('2026-12-01'),false);memo.set(k,value);return value;}
function close(i,b,card,passes,q,time,prev,terminal){
let options=[{card:card&&card.end>time&&card.left?card:null,q,cash:0}];
if(card&&!card.manual&&Number.isFinite(card.start)&&card.left){let low=Math.max(prev,card.start,card.after||0),high=Math.min(time,card.end-1);let dates=[low];if(low<T('2027-01-01')&&high>=T('2027-01-01'))dates.push(T('2027-01-01'));for(let t of dates)if(t<=high){let yi=Number(new Date(t+8*3600000).toISOString().slice(0,4))-2026,used=card.n-card.left;if(yi<0||yi>1||used&&q[yi]>=3)continue;let next=q.slice();next[yi]+=used?1:0;options.push({card:null,q:next,cash:-Math.max(0,card.price-card.spent)});}}
let best=Infinity;for(let op of options){if(terminal){best=Math.min(best,op.cash);continue;}best=Math.min(best,op.cash+pay(i,b,op.card,passes,op.q));}return best;}
function pay(i,b,card,passes,q){let e=timeline[i];if(e.kind==='purchase'){if(card)return Infinity;return visit(i+1,b,{...e.meta,left:e.meta.n,spent:0},passes,q);}
let lock=forced.get(e.i);if(lock){if(!card||card.id!==lock||e.time<card.start||e.time>=card.end)return Infinity;return visit(i+1,b,{...card,left:card.left-1,spent:card.spent+e.fare},passes,q);}
let cash=e.mode==='metro'&&b>=Math.round(s.threshold*100)?Math.round(e.fare*s.discount):e.fare,best=cash+visit(i+1,e.mode==='metro'?Math.min(Math.round(s.threshold*100),b+cash):b,card,passes,q);
for(let p of passes)if(p.all||e.mode==='metro')best=Math.min(best,visit(i+1,b,card,passes,q));
if(card&&!card.manual&&e.mode==='metro'&&e.time>=card.start&&e.time<card.end&&e.time>=(card.after||0))best=Math.min(best,visit(i+1,b,{...card,left:card.left-1,spent:card.spent+e.fare},passes,q));
for(let p of catalog){if(!p.all&&e.mode!=='metro')continue;if(p.n){if(card)continue;best=Math.min(best,p.price+visit(i+1,b,{id:'new'+i+p.id,price:p.price,n:p.n,left:p.n-1,spent:e.fare,start:e.time,end:T(e.date)+s.days*DAY},passes,q));}else best=Math.min(best,p.price+visit(i+1,b,card,[...passes,{end:e.time+p.h*3600000,all:!!p.all}],q));}return best;}
return base+visit(0,0,null,[],quotas);
}
module.exports={oracle};
if(require.main===module){
let seed=734891;const rand=n=>{seed=(seed+0x6D2B79F5)>>>0;let t=Math.imul(seed^(seed>>>15),seed|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)%n;};
let tested=0,invalid=0;for(let run=0;run<50000;run++){
let s=M.defaults();s.refundCounts={2026:rand(4),2027:rand(4)};s.threshold=[5,90][rand(2)];s.discount=[.5,.9,1][rand(3)];s.disabled=['c60','c90','d3','l3','l7'];if(run%3===0)for(let id of ['c35','c45','d1','l1'])s.prices[id]=1+rand(40);
let a=Array.from({length:3+rand(4)},(_,i)=>{let date=M.date(T('2026-12-29')+[0,0,1,2,3,6,31,32][rand(8)]*DAY);return {date,month:date.slice(0,7),time:T(date,['08:00','12:00','18:00'][rand(3)]),mode:['metro','metro','bus','ferry'][rand(4)],fare:[100,300,800,2000,50000][rand(5)],label:'核验'};}).sort((a,b)=>a.time-b.time);
s.owned=[{id:'a',product:'c45',price:210,purchase:'2026-12-29',purchaseTime:'07:00',activation:'2026-12-29',time:'08:00',status:run%7===0?'pending':'active'}];
if(run%2&&s.owned[0].status==='active'){let chosen=a.find(e=>e.mode==='metro'&&e.date==='2026-12-29'&&e.time>=T(e.date,'08:00')&&e.time<T(e.date,'19:00'));s.owned[0].history=chosen?[{key:key(chosen),fare:chosen.fare}]:[];s.owned[0].historyTime=T('2026-12-29','19:00');}
if(run%4===0)s.owned.push({id:'b',product:'c35',price:190,purchase:'2027-01-02',purchaseTime:'07:00',activation:'2027-01-02',time:'08:00',status:'active'});
try{let expected=oracle(a,s),actual;try{actual=M.solve(a,s);}catch(e){if(expected===Infinity){invalid++;continue;}throw e;}assert.equal(actual.cost,expected);require('./verify-refunds.cjs').audit(a,s,actual);tested++;}catch(error){fs.writeFileSync('REFUND-FAILURE.json',JSON.stringify({run,settings:s,events:a,error:error.stack},null,2));throw error;}}
fs.writeFileSync('REFUND-ORACLE-REPORT.json',JSON.stringify({seed:734891,cases:tested,invalidSingleOwnershipCases:invalid,result:'PASS'},null,2)+'\n');console.log('PASS: '+tested+' independent refund/ownership comparisons; '+invalid+' impossible ownership records rejected.');

}
