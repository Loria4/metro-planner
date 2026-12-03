const fs=require('node:fs'),assert=require('node:assert/strict'),{Metro:M}=require('./dist/engine.js'),{exhaustive,audit,event}=require('./stress-accuracy.cjs');
let cases=0;
function check(a,s){a.sort((x,y)=>x.time-y.time);let r=M.solve(a,s);assert.equal(r.cost,exhaustive(a,s));audit(a,s,r);cases++;}
for(let id of ['d1','d3','l1','l3','l7','d7'])for(let delta of [-1,0,1])for(let mode of ['metro','bus','ferry']){
 let s=M.defaults();s.disabled=Object.keys(s.prices).filter(k=>k!==id);s.metro7=id==='d7'?10:0;if(id!=='d7')s.prices[id]=10;
 let start=M.stamp('2026-12-20','08:00'),end=start+Number(id.slice(1))*24*3600000+delta;
 let a=[event('2026-12-20',480,2000,mode),event('2026-12-20',540,2000,mode),{date:M.date(end),month:M.date(end).slice(0,7),time:end,fare:2000,mode,label:'到期边界'}];check(a,s);
}
for(let days of [30,31])for(let offset of [-1,0,1]){
 let s=M.defaults();s.days=days;s.owned=[{id:'a',product:'c35',price:190,purchase:'2026-12-01',activation:'2026-12-01',time:'08:00',status:'active'}];let t=M.stamp('2026-12-01')+days*86400000+offset;
 check([event('2026-12-01',479,1,'metro'),event('2026-12-01',480,50000,'metro'),{date:M.date(t),month:M.date(t).slice(0,7),time:t,fare:50000,mode:'metro',label:'次卡到期'}],s);
}
for(let fare of [1,2,99,100,101,8999,9000,9001,50000])for(let discount of [.01,.5,.85,.9,1]){
 let s=M.defaults();s.threshold=1;s.discount=discount;
 check([event('2026-12-31',480,99,'metro'),event('2026-12-31',540,1,'metro'),event('2026-12-31',600,fare,'metro'),event('2027-01-01',480,fare,'metro'),event('2027-01-01',540,200,'bus'),event('2027-01-01',600,100,'ferry')],s);
}
fs.writeFileSync('BOUNDARY-REPORT.json',JSON.stringify({cases,result:'PASS',covers:['24/72/168h ±1ms','30/31 natural days ±1ms','activation before/at timestamp','month reset','one-fen fares','per-trip rounding','mixed modes']},null,2)+'\n');console.log('PASS: '+cases+' independent boundary cases');
