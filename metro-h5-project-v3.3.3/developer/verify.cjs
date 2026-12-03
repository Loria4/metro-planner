const assert=require('node:assert/strict');
const {Metro:M}=require('./dist/engine.js');
function event(d,t='08:00',fare=8,mode='metro'){return {time:M.stamp(d,t),date:d,month:d.slice(0,7),fare:fare*100,mode,label:'测试'};}
let s=M.defaults();
assert.equal(M.workday('2027-02-05',s),false);
assert.equal(M.workday('2027-02-14',s),true);
assert.equal(M.workday('2027-10-09',s),true);
let thirteen=Array.from({length:13},(_,i)=>event('2026-12-01',`${String(i+6).padStart(2,'0')}:00`));
assert.equal(M.wallet(thirteen,s).total,10320); // first 12 rides: 96, ride 13: 7.2
assert.equal(M.wallet([...thirteen,event('2027-01-01')],s).total,11120);
let p={...s,disabled:['c35','c45','c60','c90','d3','l1','l3','l7']};
assert.equal(M.solve([event('2026-12-01','10:00'),event('2026-12-01','12:00'),event('2026-12-01','14:00'),event('2026-12-02','09:59')],p).cost,2400);
assert.equal(M.solve([event('2026-12-01','10:00'),event('2026-12-01','12:00'),event('2026-12-01','14:00'),event('2026-12-02','10:00')],p).cost,3200); // exact expiry excluded
let bus=[event('2026-12-01','08:00',8),event('2026-12-01','10:00',8),event('2026-12-01','12:00',8),event('2026-12-01','14:00',4,'bus')];
assert.equal(M.solve(bus,s).cost,2600);
assert.equal(M.solve([],s).cost,0);
let plan=M.trips(s),r=M.solve(plan,s),q=M.report(plan,s,r);
assert.equal(q.rows.length,13);
assert.equal(r.cost,263600);
assert.equal(q.rows.reduce((v,x)=>v+x.payment,0),r.cost);
assert.equal(q.rows.reduce((v,x)=>v+x.allocated,0),r.cost);
assert.ok(r.cost<=q.base);
let covered=new Set();for(let x of r.actions){for(let k of x.covered){assert.ok(!covered.has(k));covered.add(k);}if(x.ticket?.n){assert.ok(x.covered.length<=x.ticket.n);assert.ok(plan[x.covered.at(-1)].time<x.end);}}
assert.equal(covered.size,plan.length);
// 31st calendar day is eligible; day 32 is not.
let dates=Array.from({length:35},(_,i)=>event('2026-12-01',`${String(6+Math.floor(i/3)).padStart(2,'0')}:${String((i%3)*15).padStart(2,'0')}`));
let countOnly={...s,disabled:['d1','d3','l1','l3','l7','c45','c60','c90']};
let card=M.solve([...dates,event('2026-12-31')],countOnly);assert.equal(card.cost,19800);
console.log('PASS: calendar, threshold, expiry, intermodal fares and every trip charged exactly once.');
