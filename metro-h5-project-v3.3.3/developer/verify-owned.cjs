const assert=require('node:assert/strict'),{Metro:M}=require('./dist/engine.js'),{Decisions:D}=require('./dist/decision.js');
let s=M.defaults();s.owned=[{id:'real',product:'c45',price:210,purchase:'2026-12-01',activation:'2026-12-03',time:'12:00',status:'active'}];
let a=M.trips(s);let historical=a.find(e=>e.date==='2026-12-03'&&new Date(e.time+8*3600000).getUTCHours()===18);s.owned[0].refund=M.refundQuote({...s.owned[0],days:s.days},M.stamp('2026-12-04','12:00'),[historical]);let r=M.solve(a,s),fixed=r.actions.find(x=>x.actual),q=M.report(a,s,r),days=D.buildDays(a,r,M);
assert.equal(a[fixed.covered[0]].date,'2026-12-03');assert.equal(new Date(a[fixed.covered[0]].time+8*3600000).getUTCHours(),18);
assert.equal(days['2026-12-01'].buys.filter(x=>x.actual).length,1);assert.equal(days['2026-12-03'].activations.length,1);
assert.equal(q.rows.reduce((v,x)=>v+x.payment,0),r.cost);assert.equal(q.rows.reduce((v,x)=>v+x.allocated,0),r.cost);
assert.equal(Object.values(days).reduce((v,x)=>v+x.payment,0),r.cost);
assert.equal(new Set(Object.values(days).flatMap(x=>x.trips.map(t=>t.index))).size,a.length);
assert.equal(Object.values(days).flatMap(x=>x.trips).length,a.length);
for(let status of ['pending','failed']){s.owned[0].status=status;delete s.owned[0].refund;let x=M.solve(a,s);assert.equal(x.actions.find(z=>z.actual).covered.length,0);assert.ok(x.cost>=M.solve(a,{...s,owned:[]}).cost);assert.equal(x.actions.find(z=>z.actual).refund.amount,21000);let report=M.report(a,s,x);assert.equal(report.rows.reduce((v,x)=>v+x.allocated,0),x.cost);D.buildDays(a,x,M);}
let empty=M.solve([],s);assert.equal(empty.cost,0);assert.equal(M.report([],s,empty).rows[0].allocated,0);D.buildDays([],empty,M);
console.log('PASS: purchase and activation on different dates, activation after morning trip, actual cost included once, trip attribution complete, failed/pending cards have no coverage, zero-trip inventory and monthly budget conservation.');
