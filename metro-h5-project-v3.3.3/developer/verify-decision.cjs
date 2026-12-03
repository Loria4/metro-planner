const assert=require('node:assert/strict');
const {Metro:M}=require('./dist/engine.js'),{Decisions:D}=require('./dist/decision.js');
let s=M.defaults(),a=M.trips(s),r=M.solve(a,s),days=D.buildDays(a,r,M);
assert.equal(Object.values(days).reduce((n,d)=>n+d.payment,0),r.cost);
let trips=Object.values(days).flatMap(d=>d.trips);assert.equal(trips.length,a.length);assert.equal(new Set(trips.map(t=>t.index)).size,a.length);
assert.equal(days['2026-12-01'].buys[0].ticket.id,'c45');assert.equal(days['2026-12-01'].trips.length,2);
assert.equal(days['2027-01-07'].buys.length,0);assert.ok(days['2027-01-07'].trips.every(t=>t.action.kind==='ticket'));
assert.equal(days['2027-10-01'],undefined); // holiday, card carried through October
assert.ok(Object.values(days).some(d=>d.trips.some(t=>t.action.kind==='ticket'&&a[t.action.i].month!==t.trip.month))); 
assert.ok(Object.values(days).some(d=>d.trips.some(t=>t.key==='wallet')));
assert.ok(Object.values(days).some(d=>d.ends.some(x=>x.exhausted)));
// Mixed intermodal window: all modes covered and attributed to one day correctly.
let events=[['08:00','metro',800],['10:00','metro',800],['12:00','metro',800],['14:00','bus',400]].map(([time,mode,fare])=>({time:M.stamp('2026-12-05',time),date:'2026-12-05',month:'2026-12',mode,fare,label:'办事'}));
let solved=M.solve(events,s),mixed=D.buildDays(events,solved,M);
assert.equal(mixed['2026-12-05'].payment,2600);assert.equal(mixed['2026-12-05'].buys[0].ticket.id,'l1');assert.ok(mixed['2026-12-05'].trips.every(t=>t.key==='l1'));
assert.equal(mixed['2026-12-06'].ends[0].exhausted,undefined);
assert.deepEqual(D.buildDays([],M.solve([],s),M),{});
console.log('PASS: decision days cover every trip once, purchase dates and cash totals agree, cross-month carryover, count exhaustion, empty days, and intermodal pass narratives have correct source data.');
