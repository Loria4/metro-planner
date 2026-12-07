// Exercise real form handlers and solver without a browser dependency.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {Metro}=require('./dist/engine.js');
const {Decisions}=require('./dist/decision.js');
const {Expenses}=require('./dist/expenses.js');
const nodes=new Map(),storage=new Map(),timers=[];
function node(id){if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',innerHTML:'',hidden:false,disabled:false,dataset:{},classList:{toggle(){}},setAttribute(k,v){this[k]=v;},checkValidity:()=>true,reportValidity(){}});return nodes.get(id);}
for(let [k,v] of Object.entries({month:'2026-12',metric:'allocated',edate:'2026-12-05',etime:'10:00',emode:'metro',efare:'8',ecount:'2',egap:'120',enote:'周末办事'}))node(k).value=v;
function query(selector){let attr=({'[data-edit-owned]':'edit-owned','[data-delete-owned]':'delete-owned','[data-list-date]':'list-date','[data-decision-date]':'decision-date','[data-date]':'date','[data-remove]':'remove','[data-price]':'price','[data-enabled]':'enabled','tr[data-month]':'month'})[selector];if(!attr)return [];let html=[...nodes.values()].map(n=>n.innerHTML).join(''),re=new RegExp('data-'+attr+'="([^"]*)"','g');return [...html.matchAll(re)].map(m=>{let n=node(attr+':'+m[1]);n.dataset[attr.replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=m[1];return n;});}
function run(){const context=vm.createContext({Metro,Decisions,Expenses,document:{getElementById:node,querySelectorAll:query},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},crypto:require('node:crypto'),setTimeout:fn=>{timers.push(fn);return timers.length},clearTimeout(){},console,alert:m=>{throw Error(m)}});vm.runInContext(fs.readFileSync('./dist/app.js','utf8'),context);flush();}
function flush(){while(timers.length)timers.shift()();}
run();assert.equal(node('calendar').hidden,false);assert.equal(node('rides').textContent,'');node('hasExistingCard').value='no';node('hasExistingCard').onchange();node('confirmCalc').onclick();flush();assert.equal(node('rides').textContent,'542 次');
assert.equal(node('decisionList').hidden,true);assert.match(node('dayStory').innerHTML,/购买45次卡/);assert.match(node('dayStory').innerHTML,/有2次通勤/);
node('viewList').onclick();assert.equal(node('decisionList').hidden,false);assert.equal(node('decisionCalendar').hidden,true);node('viewCalendar').onclick();
node('decision-date:2026-12-01').onclick();assert.match(node('dayStory').innerHTML,/普通交通卡/);node('decision-date:2026-12-31').onclick();assert.match(node('dayStory').innerHTML,/用尽/);
let baseTrips=Metro.trips(Metro.defaults()),baseResult=Metro.solve(baseTrips,Metro.defaults()),carry=Object.values(Decisions.buildDays(baseTrips,baseResult,Metro)).find(d=>d.trips.some(t=>t.action.kind==='ticket'&&baseTrips[t.action.i].month!==t.trip.month));node('decisionMonth').value=carry.date.slice(0,7);node('decisionMonth').onchange();node('decision-date:'+carry.date).onclick();assert.match(node('dayStory').innerHTML,/沿用/);
node('decisionMonth').value='2026-12';node('decisionMonth').onchange();
let before=node('total').textContent;
node('extraform').onsubmit({preventDefault(){}});
assert.equal(node('rides').textContent,'542 次'); // previous decision retained until confirmation
assert.match(node('calcTitle').textContent,/待确认计算/);assert.equal(node('exportExpenses').disabled,true);
assert.equal(JSON.parse(storage.get('metro-plan-v1')).extras.length,2);
// Reload retains pending changes and the last confirmed result.
run();assert.equal(node('rides').textContent,'542 次');assert.match(node('calcTitle').textContent,/待确认计算/);
node('confirmCalc').onclick();assert.equal(node('confirmCalc').disabled,true);flush();
assert.equal(node('rides').textContent,'544 次');assert.equal(node('exportExpenses').disabled,false);
assert.match(node('calcSummary').textContent,/46 → 48 次/);assert.equal(node('calcSummary').hidden,false);
assert.match(node('calcHelp').textContent,/最近计算/);assert.equal(node('plan').hidden,false);assert.equal(node('calendar').hidden,true);
assert.equal(JSON.parse(storage.get('metro-confirmed-v1')).plan.extras.length,2);
// Deleting a trip and toggling a commute day also waits for confirmation.
query('[data-remove]')[0].onclick();assert.equal(node('rides').textContent,'544 次');assert.match(node('calcTitle').textContent,/待确认计算/);
node('confirmCalc').onclick();flush();assert.equal(node('rides').textContent,'543 次');
node('date:2026-12-01').onclick();assert.equal(node('rides').textContent,'543 次');
node('confirmCalc').onclick();flush();assert.equal(node('rides').textContent,'541 次');
console.log('PASS: add trips → saved pending draft → reload retains previous result → confirm → updated monthly comparison and result; delete/toggle also require confirmation. Initial cost:',before);

// Actual card record form and shared list details.
for(let [k,v] of Object.entries({ownedProduct:'c45',ownedPrice:'210',ownedPurchase:'2026-12-01',ownedStatus:'active',ownedActivation:'2026-12-03',ownedTime:'12:00'}))node(k).value=v;
node('ownedForm').onsubmit({preventDefault(){}});assert.match(node('calcTitle').textContent,/待确认计算/);node('confirmCalc').onclick();flush();
assert.equal(JSON.parse(storage.get('metro-plan-v1')).owned.length,1);assert.match(node('dayStory').innerHTML,/12:00 激活45次卡/);assert.match(node('monthBrief').innerHTML,/较普通卡节省/);
node('viewList').onclick();node('month:2026-12').onclick();assert.equal(node('decisionList').hidden,false);assert.equal(node('decisionCalendar').hidden,true);assert.equal(node('dayStory').hidden,true);assert.equal(node('listDayControls').hidden,false);assert.equal(query('[data-list-date]').length,31);assert.match(node('listDailyRows').innerHTML,/2026-12-01/);assert.match(node('listDailyRows').innerHTML,/2026-12-31/);node('list-date:2026-12-04').onclick();assert.equal(node('dayStory').hidden,false);assert.match(node('dayStory').innerHTML,/2026 \/ 12 \/ 04/);node('viewCalendar').onclick();assert.equal(node('decisionCalendar').hidden,false);assert.equal(node('listDayControls').hidden,true);
let id=JSON.parse(storage.get('metro-plan-v1')).owned[0].id;node('edit-owned:'+id).onclick();node('ownedStatus').value='failed';node('ownedStatus').onchange();node('ownedForm').onsubmit({preventDefault(){}});node('confirmCalc').onclick();flush();
assert.match(node('dayStory').innerHTML,/激活失败/);
console.log('PASS: actual card form, edit activation failure, monthly savings, and list view expands daily summaries first, then shared day details on a date click.');

node('month').value='2026-12';node('month').onchange();assert.equal(node('prevEditMonth').disabled,true);node('nextEditMonth').onclick();assert.equal(node('month').value,'2027-01');assert.equal(node('prevEditMonth').disabled,false);node('prevEditMonth').onclick();assert.equal(node('month').value,'2026-12');node('month').value='2027-12';node('month').onchange();assert.equal(node('nextEditMonth').disabled,true);
assert.match(node('expenseGroups').innerHTML,/预计使用/);assert.match(node('expenseGroups').innerHTML,/已录入实际购卡/);node('expenseType').value='wallet';node('expenseType').onchange();assert.match(node('expenseGroups').innerHTML,/普通交通卡/);assert.doesNotMatch(node('expenseGroups').innerHTML,/class="ticketbadge"[^>]*>[^<]*45次卡/);
console.log('PASS: calendar month navigation bounds and expense categories/source labels.');

for(let [k,v] of Object.entries({ownedProduct:'c35',ownedPrice:'190',ownedPurchase:'2026-12-01',ownedStatus:'active',ownedActivation:'2026-12-08',ownedTime:'08:00'}))node(k).value=v;node('ownedForm').onsubmit({preventDefault(){}});assert.ok(JSON.parse(storage.get('metro-plan-v1')).owned.some(c=>c.activation==='2026-12-08'));node('ownedActivation').value='2026-12-09';assert.throws(()=>node('ownedForm').onsubmit({preventDefault(){}}),/7个自然日/);console.log('PASS: official activation boundary accepts purchase +7 days and rejects +8 days.');
