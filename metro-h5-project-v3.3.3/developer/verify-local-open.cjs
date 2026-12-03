const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const path=require('node:path'),runtime=process.argv[2]?path.resolve(process.argv[2]):path.join(__dirname,'dist');
const {Metro}=require(path.join(runtime,'engine.js')),{Expenses}=require(path.join(runtime,'expenses.js')),{Decisions}=require(path.join(runtime,'decision.js'));
const expectedWorker=path.basename(runtime)==='assets'?'assets/solver-worker.js':'solver-worker.js';
for(const mode of ['file','constructor-blocked','load-blocked','online']){
  let nodes=new Map(),timers=[],storage=new Map(),attempts=0,pageSolves=0,terminated=0;
  function node(id){if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',innerHTML:'',hidden:false,checked:false,disabled:false,dataset:{},classList:{toggle(){}},setAttribute(){},checkValidity:()=>true,reportValidity(){}});return nodes.get(id);}
  for(const [id,value] of Object.entries({month:'2026-12',metric:'allocated',expenseType:'all'}))node(id).value=value;
  class TestWorker{
    constructor(url){assert.equal(url,expectedWorker);attempts++;if(mode==='constructor-blocked'||mode==='file'){let e=new Error("Worker denied from origin null");e.name='SecurityError';throw e;}}
    postMessage(plan){timers.push(()=>{if(mode==='load-blocked'){this.onerror?.({preventDefault(){}});return;}const trips=Metro.trips(plan),result=Metro.solve(trips,plan);this.onmessage?.({data:{trips,result,report:Metro.report(trips,plan,result)}});});}
    terminate(){terminated++;}
  }
  const context=vm.createContext({Metro:{...Metro,solve(...args){pageSolves++;return Metro.solve(...args);}},Expenses,Decisions,Worker:TestWorker,location:{protocol:mode==='file'?'file:':'https:'},document:{getElementById:node,querySelectorAll:()=>[]},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},crypto:require('node:crypto'),setTimeout:f=>timers.push(f),clearTimeout(){},console,alert:m=>{throw Error(m);}});
  const flush=()=>{while(timers.length)timers.shift()();};
  vm.runInContext(fs.readFileSync(path.join(runtime,'app.js'),'utf8'),context);flush();
  vm.runInContext("s.hasExistingCard='no'",context);node('confirmCalc').onclick();assert.equal(node('confirmCalc').disabled,true);flush();
  assert.equal(vm.runInContext('result.cost',context),263600,mode);assert.equal(vm.runInContext('busy',context),false);assert.equal(node('predictionOutput').hidden,false);assert.equal(node('plan').hidden,false);assert.equal(vm.runInContext('calculationError',context),'');assert.equal(storage.has('metro-confirmed-v1'),true);
  assert.equal(attempts,mode==='file'?0:1);assert.equal(pageSolves,mode==='online'?0:1);if(mode==='load-blocked'||mode==='online')assert.equal(terminated,1);
  if(mode==='file'){
    vm.runInContext("s.extras.push({id:'mixed-bus',date:'2026-12-03',time:'12:00',mode:'bus',fare:2,note:'local test'},{id:'mixed-metro',date:'2026-12-03',time:'13:00',mode:'metro',fare:3,note:'local test'});markDirty()",context);
    node('confirmCalc').onclick();flush();
    const state=JSON.parse(storage.get('metro-confirmed-v1')).plan,trips=Metro.trips(state),expected=Metro.solve(trips,state);
    assert.equal(vm.runInContext('result.cost',context),expected.cost);assert.equal(vm.runInContext('report.rows.reduce((n,r)=>n+r.payment,0)',context),expected.cost);assert.equal(attempts,0);assert.equal(pageSolves,2);
  }
  console.log('PASS: '+mode+' predicts successfully; correct execution path, costs, saved result and busy state.');
}
