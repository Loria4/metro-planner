// Independent exhaustive oracle: arbitrary inventories, arbitrary payment
// switches, and arbitrary overlapping purchases. No EDF or production pruning.
const assert=require('node:assert/strict'),{Metro:M}=require('./dist/engine.js'),{Decisions:D}=require('./dist/decision.js');
function trip(d,time='08:00',fare=8,mode='metro'){return {date:d,month:d.slice(0,7),time:M.stamp(d,time),fare:Math.round(fare*100),mode,label:'验证'};}
function oracle(a,s){
const products=M.products(s),memo=new Map(),threshold=Math.round(s.threshold*100);
const initial=(s.owned||[]).filter(c=>c.status==='active').map(c=>[M.stamp(c.activation)+s.days*M.DAY,Number(c.product.slice(1)),M.stamp(c.activation,c.time)]);
function visit(i,b,cards,passes){if(i===a.length)return 0;let e=a[i];if(i&&a[i-1].month!==e.month)b=0;
cards=cards.filter(c=>c[0]>e.time&&c[1]>0).sort((a,b)=>a[0]-b[0]||a[2]-b[2]||a[1]-b[1]);passes=passes.filter(p=>p[0]>e.time).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
const key=JSON.stringify([i,b,cards,passes]);if(memo.has(key))return memo.get(key);
let cost=e.mode==='metro'&&b>=threshold?Math.round(e.fare*s.discount):e.fare;
let best=cost+visit(i+1,e.mode==='metro'?Math.min(threshold,b+cost):b,cards,passes);
for(let p of passes)if(p[1]||e.mode==='metro')best=Math.min(best,visit(i+1,b,cards,passes));
if(e.mode==='metro')for(let k=0;k<cards.length;k++)if(cards[k][2]<=e.time){let next=cards.map(c=>c.slice());next[k][1]--;best=Math.min(best,visit(i+1,b,next,passes));}
for(let p of products){if(!p.all&&e.mode!=='metro')continue;if(p.n){let next=[...cards,[M.stamp(e.date)+s.days*M.DAY,p.n-1,e.time]];best=Math.min(best,p.price+visit(i+1,b,next,passes));}else best=Math.min(best,p.price+visit(i+1,b,cards,[...passes,[e.time+p.hours*3600000,p.all?1:0]]));}
memo.set(key,best);return best;}
return visit(0,0,initial,[])+(s.owned||[]).reduce((n,c)=>n+Math.round(c.price*100),0);
}
function check(a,s){let r=M.solve(a,s);assert.equal(r.cost,oracle(a,s));assert.equal(r.optimal,true);let q=M.report(a,s,r),days=D.buildDays(a,r,M);assert.equal(q.rows.reduce((n,x)=>n+x.payment,0),r.cost);assert.equal(q.rows.reduce((n,x)=>n+x.allocated,0),r.cost);let all=Object.values(days).flatMap(d=>d.trips);assert.equal(all.length,a.length);assert.equal(new Set(all.map(x=>x.index)).size,a.length);for(let x of r.actions.filter(x=>x.ticket)){assert.ok(x.covered.length<=(x.ticket.n||Infinity));for(let k of x.covered){assert.ok(a[k].time<x.end);if(x.actual)assert.ok(a[k].time>=M.stamp(x.activationDate,x.activationTime));}}return r;}
let s=M.defaults(),a=[];for(let i=0;i<45;i++)a.push(trip(M.date(M.stamp('2026-12-01')+Math.floor(i*30/45)*M.DAY),i%2?'18:00':'08:00'));for(let i=0;i<12;i++){let t=trip('2026-12-15','09:00');t.time+=i*30*60000;a.push(t);}a.sort((a,b)=>a.time-b.time);
let r=M.solve(a,s);assert.equal(r.cost,23400);assert.ok(r.actions.some(x=>x.ticket?.id==='c45'&&x.covered.length===43));assert.ok(r.actions.some(x=>x.ticket?.id==='d1'&&x.covered.length===14));
// Fixed rights must be saved for high-fare rides rather than greedily consumed.
let own={id:'fixed',product:'c35',price:190,purchase:'2026-12-01',activation:'2026-12-01',time:'07:00',status:'active'};
let ownedPlan=[...Array.from({length:35},(_,i)=>{let t=trip('2026-12-01','08:00',1);t.time+=i*5*60000;return t;}),...Array.from({length:35},(_,i)=>trip(M.date(M.stamp('2026-12-02')+Math.floor(i/2)*M.DAY),i%2?'18:00':'08:00',20))];
let onlyCount={...s,owned:[own],disabled:['c35','c45','c60','c90','d1','d3','l1','l3','l7']};r=check(ownedPlan,onlyCount);assert.ok(r.actions.find(x=>x.actual).covered.every(k=>ownedPlan[k].fare===2000));
// Vary fares, discounts, validity, existing/future rights, modes and month edges.
let seed=87231;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
for(let run=0;run<300;run++){
let s=M.defaults();s.threshold=2+rand(20);s.discount=[.5,.9,1][rand(3)];s.days=[30,31][rand(2)];s.disabled=['c60','c90','d3','l3','l7'];for(let k of ['c35','c45','d1','l1'])s.prices[k]=1+rand(25);
// Refund/owned-card policy is validated by the separate official-rule oracle.

let a=Array.from({length:5+rand(3)},()=>trip(M.date(M.stamp('2026-12-29')+[0,1,2,3,5,32,33][rand(7)]*M.DAY),['08:00','12:00','18:00'][rand(3)],1+rand(30),['metro','metro','bus','ferry'][rand(4)])).sort((a,b)=>a.time-b.time);check(a,s);
}
// A cheap ordinary fare under an active pass can unlock a later large fare.
let rebate=M.defaults();rebate.disabled=['c35','c45','c60','c90','d3','l1','l3','l7'];rebate.threshold=9;rebate.prices.d1=10;
check([trip('2026-12-01','07:00',8),trip('2026-12-01','08:00',20),trip('2026-12-01','09:00',1),trip('2026-12-01','10:00',20),trip('2026-12-02','12:00',100)],rebate);
// A metro pass may coexist with a shorter intermodal pass used for bus rides.
let overlap=M.defaults();overlap.disabled=['c35','c45','c60','c90','d1','l3','l7'];overlap.prices.d3=20;overlap.prices.l1=5;
check([trip('2026-12-01','08:00',20),trip('2026-12-02','07:00',10,'bus'),trip('2026-12-02','08:00',20),trip('2026-12-03','09:00',20)],overlap);
console.log('PASS: ¥234 regression, fixed-card allocation, 300 exhaustive randomized comparisons, wallet threshold under a pass, overlapping pass modes, cross-month and exact attribution.');
