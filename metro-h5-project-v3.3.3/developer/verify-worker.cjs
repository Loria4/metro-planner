const {Worker}=require('node:worker_threads'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'dist');
const source=`const {parentPort,workerData}=require('node:worker_threads'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');const context=vm.createContext({self:{postMessage:m=>parentPort.postMessage(m)}});context.importScripts=(...names)=>names.forEach(name=>vm.runInContext(fs.readFileSync(path.join(workerData,name),'utf8'),context));vm.runInContext(fs.readFileSync(path.join(workerData,'solver-worker.js'),'utf8'),context);parentPort.on('message',data=>context.self.onmessage({data}));`;
const {Metro:M}=require('./dist/engine.js');
const worker=new Worker(source,{eval:true,workerData:root});
let progress=0;const timeout=setTimeout(()=>{worker.terminate();throw Error('Worker did not finish');},15000);
worker.on('error',e=>{clearTimeout(timeout);throw e;});
worker.on('message',m=>{if(m.progress){progress++;return;}clearTimeout(timeout);worker.terminate();assert.ok(!m.error,m.error);assert.equal(m.result.cost,263600);assert.equal(m.result.optimal,true);assert.equal(m.trips.length,542);assert.equal(m.report.rows.reduce((v,x)=>v+x.payment,0),m.result.cost);assert.ok(progress>0);console.log('PASS: isolated solver worker returns serializable result, progress and matching monthly totals.');});
worker.postMessage(M.defaults());
