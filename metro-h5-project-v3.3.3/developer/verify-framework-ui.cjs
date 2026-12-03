const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {Metro}=require('./dist/engine.js'),{Expenses}=require('./dist/expenses.js'),{Decisions}=require('./dist/decision.js');
let nodes=new Map(),timers=[],storage=new Map();function node(id){if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',innerHTML:'',hidden:false,checked:false,disabled:false,dataset:{},classList:{toggle(){}},setAttribute(){},checkValidity:()=>true,reportValidity(){}});return nodes.get(id);}
for(let [id,value] of Object.entries({month:'2026-12',metric:'allocated',expenseType:'all',ownedPurchaseTime:'07:00'}))node(id).value=value;
function query(selector){let attr={'[data-refund-trip]':'refund-trip','[data-refund-owned]':'refund-owned','[data-undo-refund]':'undo-refund'}[selector];if(!attr)return [];return [...[...nodes.values()].map(n=>n.innerHTML).join('').matchAll(new RegExp('data-'+attr+'="([^"]+)"','g'))].map(m=>{let x=node(attr+':'+m[1]);x.dataset[attr.replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=m[1];return x;});}
const context=vm.createContext({Metro,Expenses,Decisions,document:{getElementById:node,querySelectorAll:query},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},crypto:require('node:crypto'),setTimeout:f=>timers.push(f),clearTimeout(){},alert:m=>{throw Error(m);},console});
function flush(){while(timers.length)timers.shift()();}vm.runInContext(fs.readFileSync('dist/app.js','utf8'),context);flush();vm.runInContext("s.hasExistingCard='no';compute()",context);flush();


for(let id of ['actualHomeMount','actualPlanMount','refundPlanMount','refundExpenseMount','refundActualMount','predictionTopTools'])node(id).appendChild=child=>{child.parentId=id;};
node('startPlanning').onclick();assert.equal(node('calendar').hidden,false);assert.equal(node('plan').hidden,true);node('seeRecommendation').onclick();assert.equal(node('plan').hidden,false);
node('journeyActual').onclick();assert.equal(node('actual').hidden,false);vm.runInContext("openActual('2026-12-02')",context);assert.equal(node('actualPanel').parentId,'actualHomeMount');assert.equal(node('actualPanel').hidden,false);
node('closeActual').onclick();vm.runInContext("goAdviceDate('2026-12-02')",context);node('dayStoryActual').onclick();assert.equal(node('actualPanel').parentId,'actualPlanMount');assert.equal(node('plan').hidden,false);assert.equal(node('actual').hidden,true);
node('closeActual').onclick();vm.runInContext("goTask('expenses');openForecast(result.actions.findIndex(x=>x.ticket?.n))",context);assert.equal(node('refundPanel').parentId,'predictionTopTools');assert.equal(node('plan').hidden,false);
vm.runInContext("goTask('actual');openForecast(result.actions.findIndex(x=>x.ticket?.n))",context);assert.equal(node('refundPanel').parentId,'predictionTopTools');assert.equal(node('plan').hidden,false);
node('actualMonth').value='2027-01';node('actualMonth').onchange();assert.equal(node('month').value,'2027-01');node('prevActualMonth').onclick();assert.equal(node('month').value,'2026-12');assert.equal(node('prevActualMonth').disabled,true);
console.log('PASS: start/view/correct task navigation, same actual form moves to home or selected-day context, refunds remain in visible task, and actual month switching bounds.');

node('openSettings').onclick();assert.equal(node('settings').hidden,false);assert.equal(node('plan').hidden,true);assert.equal(node('actual').hidden,true);console.log('PASS: header settings entry opens the settings page without a bottom navigation item.');
