const fs=require('node:fs'),assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const {Metro:M}=require('./dist/engine.js'),{exhaustive,audit,event}=require('./stress-accuracy.cjs');
const started=performance.now();let report={cases:0,trips:0,ownedCapacityCases:0,newCapacityCases:0,result:'RUNNING'};
for(let run=0;run<48;run++){
 let s=M.defaults(),a=[];s.threshold=[5,9,90][run%3];s.discount=[.5,.9,1][run%3];s.days=run%2?30:31;s.disabled=Object.keys(s.prices);
 if(run<32){s.owned=[{id:'known',product:run%2?'c45':'c35',price:run%2?210:190,purchase:'2026-12-01',activation:'2026-12-01',time:'00:00',status:'active'}];report.ownedCapacityCases++;}
 else{s.disabled=s.disabled.filter(x=>x!=='c35');report.newCapacityCases++;}
 for(let i=0;i<(run<32?70:55);i++){
   let day=M.date(M.stamp('2026-12-01')+Math.floor(i/3)*86400000),mode=(i+run)%7===0?'bus':(i+run)%11===0?'ferry':'metro';a.push(event(day,480+i%3*180,[100,300,800,1200,2000][(i*3+run)%5],mode));
 }
 try{let expected=exhaustive(a,s),actual=M.solve(a,s);assert.equal(actual.cost,expected);audit(a,s,actual);report.cases++;report.trips+=a.length;}catch(e){fs.writeFileSync('CAPACITY-FAILURE.json',JSON.stringify({run,settings:s,events:a,error:e.stack},null,2));throw e;}
 if((run+1)%8===0)console.log(JSON.stringify({capacityDone:run+1,elapsedMs:Math.round(performance.now()-started)}));
}
report.totalMs=Math.round(performance.now()-started);report.result='PASS';fs.writeFileSync('CAPACITY-REPORT.json',JSON.stringify(report,null,2)+'\n');console.log(report);
