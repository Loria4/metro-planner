(function(root){
const DAY=86400000;
function key(e){return e.id?'extra:'+e.id:'trip:'+e.date+':'+e.time+':'+e.mode;}
function quote(card,when,used){
 const price=Math.round(card.price*100),raw=used.reduce((v,e)=>v+e.fare,0),n=Number(card.product.slice(1));
 if(card.status!=='active')throw Error('未激活车票按到期自动退款处理，无需手动申请');
 const start=Date.parse(card.activation+'T'+card.time+':00+08:00'),end=Date.parse(card.activation+'T00:00:00+08:00')+(card.days||31)*DAY;
 if(when<start||when>=end)throw Error('退票申请须在激活后、有效期结束前');
 if(new Set(used.map(key)).size!==used.length)throw Error('已用行程重复');
 if(used.length>n)throw Error('已使用次数超过票卡容量');
 if(used.some(e=>e.mode!=='metro'||e.time<start||e.time>=when))throw Error('已用行程必须在激活后且早于退票申请');
 return {amount:Math.max(0,price-raw),usedFare:raw,usedCount:used.length,usedTrips:used.map(e=>({key:key(e),fare:e.fare})),time:when};
}
function solve(a,s,M){
 const H=M.stamp(M.END)+DAY-1,products=M.products(s),limit=Math.round(s.threshold*100),fixed=[],desc=new Map(),forced=new Map(),events=a.map((e,i)=>({...e,index:i,type:'ride'}));
 const actual=new Map(),fixedPasses=[];let asOf=0;for(let r of s.actualRides||[]){let i=a.findIndex(e=>key(e)===r.key);if(i<0||a[i].fare!==r.fare)throw Error('实际乘车行程被删除或改价，请先修正实际记录');if(actual.has(i)||!['wallet','count','pass','exception'].includes(r.kind)||!Number.isInteger(r.cash)||r.cash<0)throw Error('实际乘车记录无效或重复');actual.set(i,r);asOf=Math.max(asOf,a[i].time+60000);}
 let quota=[Number(s.refundCounts?.['2026']||0),Number(s.refundCounts?.['2027']||0)],constant=0;
 const year=t=>M.date(t).startsWith('2026')?0:1;
 for(let [k,c] of (s.owned||[]).entries()){
  const id='fixed:'+c.id,price=Math.round(c.price*100),purchase=M.stamp(c.purchase,c.purchaseTime||'00:00'),start=c.status==='active'?M.stamp(c.activation,c.time):Infinity,expiry=c.status==='active'?M.stamp(c.activation)+s.days*DAY:M.stamp(c.purchase)+8*DAY;
  const action={kind:'ticket',actual:true,recordId:c.id,purchaseTime:c.purchaseTime||'00:00',purchaseDate:c.purchase,activationDate:c.status==='active'?c.activation:'',activationTime:c.time,actualStatus:c.refund?'refunded':c.status,ticket:{id:c.product,name:Number(c.product.slice(1))+'次卡',n:Number(c.product.slice(1)),price},i:undefined,j:0,start,end:c.status==='active'?expiry:Infinity,covered:[],other:[],cost:price};
  let stop=expiry,manual=!!c.refund;if(!manual&&c.history){for(let item of c.history){let index=a.findIndex(e=>key(e)===item.key);if(index<0||a[index].fare!==item.fare)throw Error('已确认扣次历史被删除或改价，请先修正历史记录');if(forced.has(index))throw Error('同一行程不能重复扣次');forced.set(index,id);}quote({...c,days:s.days},c.historyTime,c.history.map(item=>a.find(e=>key(e)===item.key)));}
  if(manual){
   if(c.status!=='active')throw Error('已记录退票的次卡须保留原激活记录');
   let chosen=[];for(let item of c.refund.usedTrips||[]){let index=a.findIndex(e=>key(e)===item.key);if(index<0||a[index].fare!==item.fare)throw Error('已退票的历史行程已被删除或改价，请先修正退票记录');if(forced.has(index))throw Error('同一历史行程不能由两张次卡重复扣次');forced.set(index,id);chosen.push(a[index]);}
   const q=quote({...c,days:s.days},c.refund.time,chosen);stop=q.time;
   action.refund={...q,actual:true,reason:'manual',date:M.date(q.time),bookDate:c.refund.received||M.date(q.time),received:!!c.refund.received};
   if(q.usedCount)quota[year(q.time)]++;
   constant-=q.amount;
  }else if(c.status!=='active'&&expiry<=H){action.refund={amount:price,usedFare:0,usedCount:0,time:expiry,date:M.date(expiry),bookDate:M.date(expiry),reason:'auto',actual:false};constant-=price;}
  fixed.push(action);constant+=price;
  desc.set(id,{id,action,price,n:action.ticket.n,start,end:stop,active:c.status==='active',manual,refundAfter:Math.max(c.historyTime||start,asOf),historyTime:c.historyTime||0,isNew:false});
  events.push({time:purchase,date:c.purchase,month:c.purchase.slice(0,7),type:'purchase',id});
 }
 for(let c of s.actualPasses||[]){let p=products.find(p=>p.id===c.product)||({d1:{hours:24},d3:{hours:72},d7:{hours:168},l1:{hours:24,all:true},l3:{hours:72,all:true},l7:{hours:168,all:true}}[c.product]);if(!p?.hours)throw Error('实际日票票种错误');let start=M.stamp(c.activation,c.time),x={kind:'ticket',actual:true,recordId:c.id,purchaseDate:c.purchase,activationDate:c.activation,activationTime:c.time,actualStatus:'active',ticket:{...p,id:c.product,name:p.name||c.name||c.product,price:Math.round(c.price*100)},start,end:start+p.hours*3600000,i:undefined,j:0,covered:[],other:[],cost:Math.round(c.price*100)};constant+=x.cost;fixed.push(x);fixedPasses.push(x);}
 for(let [i,r] of actual){let existing=forced.get(i);if(existing&&(r.kind!=='count'||existing!=='fixed:'+r.cardId))throw Error('实际记录与旧版扣次/退票历史冲突');if(r.kind==='count'&&!desc.has('fixed:'+r.cardId))throw Error('实际扣次需要先录入对应次卡购买与激活记录');if(r.kind==='pass'&&!fixedPasses.some(x=>x.recordId===r.cardId))throw Error('实际使用需要对应的日票购买记录');if(r.kind==='count'||r.kind==='pass')constant+=r.cash;}
 if(quota.some(x=>!Number.isInteger(x)||x<0||x>3))throw Error('使用后退票记录与已用次数合计超过每自然年3次');
 events.sort((a,b)=>a.time-b.time||Number(a.type!=='purchase')-Number(b.type!=='purchase'));
 let layer=new Map([['start',{card:'',rem:0,credit:0,free:M.stamp(M.START),b:0,mp:0,ap:0,q0:quota[0],q1:quota[1],claims:[],cost:0,path:null}]]),states=0;
 const clear={card:'',rem:0,credit:0};
 function cardBranches(node,time,previous){
  if(!node.card)return [node];let d=desc.get(node.card),list=[];
  if(d.manual||!d.active){list.push(d.end<=time?{...node,...clear,free:Math.max(node.free,d.end)}:node);return list;}
  list.push(d.end<=time||node.rem===0?{...node,...clear,free:Math.max(node.free,d.end<=time?d.end:previous)}:node);
  if(!node.rem||d.isNew&&node.credit>0)return list; // positive new-card refund is dominated by wallet payment from the outset
  let lo=Math.max(d.start,previous,d.refundAfter||0),hi=Math.min(time,d.end-1,H);if(lo>hi)return list;
  let times=[lo];let jan=M.stamp('2027-01-01');if(lo<jan&&hi>=jan)times.push(jan);
  for(let t of times){let used=d.n-node.rem,qi=year(t)?'q1':'q0';if(used&&node[qi]>=3)continue;
   // A zero refund only helps release ownership for a fixed purchase.
   if(!node.credit&&!events.some(e=>e.type==='purchase'&&e.time>=t&&e.time<d.end))continue;
   let q={amount:node.credit,usedFare:d.price-node.credit,usedCount:used,time:t,date:M.date(t),bookDate:M.date(t),reason:'recommended',actual:false};
   list.push({...node,...clear,free:t,[qi]:node[qi]+(used?1:0),cost:node.cost-node.credit,path:{prev:node.path,step:{type:'refund',id:d.id,refund:q}}});
  }return list;
 }
 function branches(node,time,previous){
  let list=[node];for(let claim of node.claims||[]){let next=[];let d=desc.get(claim.id);for(let z of list){let kept=z.claims.filter(x=>x.id!==claim.id);next.push(d.end<=time?{...z,claims:kept}:z);let lo=Math.max(previous,claim.from,d.refundAfter||0),hi=Math.min(time,d.end-1,H);if(lo>hi)continue;let times=[lo],jan=M.stamp('2027-01-01');if(lo<jan&&hi>=jan)times.push(jan);for(let t of times){let qi=year(t)?'q1':'q0';if(z[qi]>=3)continue;let refund={amount:claim.credit,usedFare:d.price-claim.credit,usedCount:d.n,time:t,date:M.date(t),bookDate:M.date(t),reason:'recommended',actual:false};next.push({...z,claims:kept,[qi]:z[qi]+1,cost:z.cost-claim.credit,path:{prev:z.path,step:{type:'refund',id:d.id,refund}}});}}list=next;}
  return list.flatMap(z=>cardBranches(z,time,previous));
 }
 for(let pos=0;pos<events.length;pos++){
  let remainingCache=new Map();let e=events[pos],next=new Map(),futureFixed=events.slice(pos+1).some(x=>x.type==='purchase'),previous=pos?events[pos-1].time:M.stamp(M.START);let offers=e.type==='ride'?products.map(p=>{let end=p.n?M.stamp(e.date)+s.days*DAY:e.time+p.hours*3600000;let fares=a.slice(e.index).filter(t=>t.time<end&&(p.all||t.mode==='metro')).map(t=>t.fare).sort((a,b)=>b-a);return {p,end,worth:p.price<fares.slice(0,p.n||Infinity).reduce((v,f)=>v+f,0)};}):[];
  function put(node,change,cost,step){let z={...node,...change,cost:node.cost+cost,path:{prev:node.path,step}};if(!z.rem&&z.card){let retired=desc.get(z.card);if(retired&&!retired.isNew&&!retired.manual&&retired.active&&z.credit>0)z.claims=[...z.claims,{id:z.card,credit:z.credit,from:e.time}];Object.assign(z,clear,{free:e.time});}let d=desc.get(z.card);if(!futureFixed&&!z.claims.length&&(!d||d.isNew)){z.q0=0;z.q1=0;z.credit=0;z.free=0;if(d){if(!remainingCache.has(d.end))remainingCache.set(d.end,a.filter((t,index)=>t.mode==='metro'&&t.time<d.end&&(e.type==='purchase'?t.time>=e.time:index>e.index)).length);z.rem=Math.min(z.rem,remainingCache.get(d.end));if(!z.rem)Object.assign(z,clear);}}let identity=z.card;if(!futureFixed&&desc.get(z.card)?.isNew)identity='new-unrestricted:'+desc.get(z.card).end;let state=[identity,z.rem,z.credit,z.b,z.mp>e.time?z.mp:0,z.ap>e.time?z.ap:0,z.q0,z.q1,JSON.stringify(z.claims),futureFixed?z.free:0].join(',');if(!next.has(state)||next.get(state).cost>z.cost)next.set(state,z);}
  for(let base of layer.values())for(let node of branches(base,e.time,previous)){
   states++;if(pos&&events[pos-1].month!==e.month)node={...node,b:0};
   if(e.type==='purchase'){if(node.card)continue;let d=desc.get(e.id);put(node,{card:e.id,rem:d.n,credit:d.price},0,{type:'fixedPurchase',id:e.id});continue;}
   let lock=forced.get(e.index),d=desc.get(node.card),r=actual.get(e.index);
   if(r){if(r.kind==='count'){if(node.card!=='fixed:'+r.cardId||!node.rem||!d.active||e.mode!=='metro'||e.time<d.start||e.time>=d.end)continue;put(node,{rem:node.rem-1,credit:Math.max(0,node.credit-e.fare)},0,{type:'count',id:d.id,index:e.index});}else if(r.kind==='pass'){let pass=fixedPasses.find(x=>x.recordId===r.cardId);if(pass.start<=e.time&&pass.end>e.time&&(pass.ticket.all||e.mode==='metro'))put(node,{},0,{type:'fixedPass',id:pass.recordId,index:e.index});}else put(node,{b:r.kind==='wallet'&&e.mode==='metro'?Math.min(limit,node.b+r.cash):node.b},r.cash,{type:'wallet',index:e.index,cash:r.cash,actualKind:r.kind});continue;}

   if(lock){if(node.card!==lock||!node.rem||e.time<d.start||e.time>=d.end)continue;put(node,{rem:node.rem-1,credit:Math.max(0,node.credit-e.fare)},0,{type:'count',id:lock,index:e.index});continue;}
   const fixedPass=fixedPasses.find(x=>x.start<=e.time&&x.end>e.time&&(x.ticket.all||e.mode==='metro'));if(fixedPass)put(node,{},0,{type:'fixedPass',id:fixedPass.recordId,index:e.index});
   const hasPass=!!fixedPass||node.ap>e.time||(e.mode==='metro'&&node.mp>e.time);
   if(node.ap>e.time||(e.mode==='metro'&&node.mp>e.time))put(node,{},0,{type:'pass',all:node.ap>e.time,index:e.index});
   const cash=e.mode==='metro'&&node.b>=limit?Math.round(e.fare*s.discount):e.fare;
   put(node,{b:e.mode==='metro'?Math.min(limit,node.b+cash):node.b},cash,{type:'wallet',index:e.index,cash});
   if(hasPass)continue;
   if(e.mode==='metro'&&d&&d.active&&!d.manual&&e.time>=(d.historyTime||0)&&node.rem&&d.start<=e.time&&d.end>e.time)put(node,{rem:node.rem-1,credit:Math.max(0,node.credit-e.fare)},0,{type:'count',id:d.id,index:e.index});
   for(let {p,end,worth} of offers){
    if(!worth||!p.all&&e.mode!=='metro')continue;
    if(p.n){if(node.card)continue;let starts=[{start:e.time,end}];for(let f of events.slice(pos+1).filter(x=>x.type==='purchase')){let shorter=M.stamp(f.date),startDay=shorter-s.days*DAY,start=Math.max(startDay,node.free);if(M.stamp(M.date(start))===startDay&&start>=M.stamp(M.START)&&start<=e.time&&shorter>e.time&&shorter<end&&!starts.some(x=>x.end===shorter))starts.push({start,end:shorter});}for(let option of starts){let id='new:'+e.index+':'+p.id+':'+option.start;if(!desc.has(id))desc.set(id,{id,price:p.price,n:p.n,start:option.start,end:option.end,active:true,manual:false,isNew:true});put(node,{card:id,rem:p.n-1,credit:Math.max(0,p.price-e.fare)},p.price,{type:'buyCount',id,ticket:p,end:option.end,start:option.start,preActivated:option.start<e.time,index:e.index});}}
    else put(node,p.all?{ap:end}:{mp:end},p.price,{type:'buyPass',ticket:p,end,index:e.index});
   }
  }
  if(!next.size&&actual.has(e.index))throw Error(e.date+'实际用票无法执行：请核对票卡激活、有效期、余次和退票时间');
  if(!next.size)throw Error('实际次卡购买记录在'+e.date+'冲突：同一身份证只能持有一份。请补充退票记录或修正购卡日期。');
  if(!futureFixed){let groups=new Map(),kept=new Map(),serial=0;for(let z of next.values()){let d=desc.get(z.card);if(d&&!d.isNew){kept.set(serial++,z);continue;}let key=[z.b,z.mp>e.time?z.mp:0,z.ap>e.time?z.ap:0,z.q0,z.q1,JSON.stringify(z.claims)].join(',');let list=groups.get(key)||[];list.push(z);groups.set(key,list);}for(let list of groups.values()){list.sort((x,y)=>x.cost-y.cost);let best=[];for(let z of list){let end=desc.get(z.card)?.end||0;if(best.some(x=>x.cost<=z.cost&&(desc.get(x.card)?.end||0)>=end&&x.rem>=z.rem))continue;best.push(z);kept.set(serial++,z);}}next.clear();for(let [k,v]of kept)next.set(k,v);}layer=next;if(s.onProgress)s.onProgress({done:pos+1,total:events.length,states:layer.size});
 }
 let finals=[];for(let node of layer.values())finals.push(...branches(node,H,events.at(-1)?.time||M.stamp(M.START)));
 let best=finals.reduce((a,b)=>a.cost<=b.cost?a:b),steps=[];for(let path=best.path;path;path=path.prev)steps.push(path.step);steps.reverse();
 let actions=fixed,map=new Map([...desc].filter(([id,d])=>!d.isNew).map(([id,d])=>[id,d.action])),mp,ap;
 for(let st of steps){
  if(st.type==='fixedPurchase')continue;
  if(st.type==='refund'){map.get(st.id).refund=st.refund;continue;}
  if(st.type==='wallet'){actions.push({kind:'wallet',i:st.index,j:st.index+1,cost:st.cash,actualKind:st.actualKind,covered:[st.index]});continue;}
  let x;if(st.type==='buyCount'||st.type==='buyPass'){x={kind:'ticket',ticket:st.ticket,i:st.index,j:st.index+1,end:st.end,covered:[],other:[],cost:st.ticket.price};if(st.preActivated){x.purchaseDate=M.date(st.start);x.activationDate=M.date(st.start);x.activationTime=new Date(st.start+8*3600000).toISOString().slice(11,16);x.preActivated=true;}actions.push(x);if(st.id)map.set(st.id,x);else if(st.ticket.all)ap=x;else mp=x;}
  if(st.type==='fixedPass')x=fixedPasses.find(x=>x.recordId===st.id);if(st.type==='count')x=map.get(st.id);if(st.type==='pass')x=st.all?ap:mp;
  x.covered.push(st.index);x.i??=st.index;x.j=st.index+1;
 }
 for(let x of actions.filter(x=>x.refund)){
  if(x.refund.reason==='recommended')x.refund.usedFare=x.covered.filter(i=>a[i].time<=x.refund.time).reduce((v,i)=>v+a[i].fare,0);
 }
 return {cost:constant+best.cost,actions:actions.sort((a,b)=>(a.i??Infinity)-(b.i??Infinity)),states,optimal:true};
}

// Forecasts are scenario assumptions, never actual purchase/refund transactions.
function forecastQuote(action,when,events,s,result){
 if(!Number.isFinite(when)||when<Date.parse('2026-12-01T00:00:00+08:00')||when>=Date.parse('2028-01-01T00:00:00+08:00'))throw Error('退票时间超出规划期（2026-12-01至2027-12-31）');
 if(!action?.ticket?.n)throw Error('仅计次票支持退票预测');
 const start=action.activationDate?Date.parse(action.activationDate+'T'+(action.activationTime||'00:00')+':00+08:00'):events[action.i]?.time;
 if(!Number.isFinite(start))throw Error('未激活次卡按期限自动退款，无需手动退票');
 const date=t=>new Date(t+8*3600000).toISOString().slice(0,10),clock=t=>new Date(t+8*3600000).toISOString().slice(11,16);
 const card={id:action.recordId||'forecast:'+action.ticket.id+':'+start,product:action.ticket.id,price:action.ticket.price/100,purchase:action.purchaseDate||date(start),purchaseTime:action.purchaseTime||clock(start),activation:date(start),time:clock(start),status:'active',days:s.days};
 let used=action.covered.map(i=>events[i]).filter(e=>e.time<when),q=quote(card,when,used),year=date(when).slice(0,4);
 let taken=Number(s.refundCounts?.[year]||0)+(result?.actions||[]).filter(x=>x!==action&&!(x.recordId&&x.recordId===action.recordId)&&(x.refund?.actual||x.refund?.reason==='forecast')&&x.refund?.usedCount&&date(x.refund.time).startsWith(year)).length;
 if(q.usedCount&&taken>=3)throw Error(year+'年使用后退票已安排'+taken+'次，最多3次，请调整其他退票安排或选择下一年有效日期');
 return {...q,card,taken,remaining:card.product.slice(1)-q.usedCount};
}
function withForecasts(events,s){
 let owned=[...(s.owned||[])];
 for(let p of s.refundPlans||[]){
  let card={...p.card},prior=owned.find(c=>c.id===card.id);if(prior?.refund)throw Error('该卡已有旧版退票记录，请先移除旧记录再设置预测');
  if(prior?.history&&(p.time<prior.historyTime||prior.history.some(t=>!p.usedKeys.includes(t.key))))throw Error('退票预测与旧版已确认扣次历史冲突，请选择历史之后的时间');
  let used=p.usedKeys.map(k=>events.find(e=>key(e)===k)).filter(e=>!e?.actual||(e.actual.kind==='count'&&e.actual.cardId===card.id));for(let e of events)if(e.actual?.kind==='count'&&e.actual.cardId===card.id&&e.time<p.time&&!used.includes(e))used.push(e);if(used.some(e=>!e))throw Error('退票预测涉及的行程已删除，请取消该退票预测后重新选择');
  let q=quote({...card,days:s.days},p.time,used);card.refund=q;card.forecast=true;card.forecastPurchase=!prior;owned=owned.filter(c=>c.id!==card.id);owned.push(card);
 }
 return {...s,owned};
}
root.Refunds={key,quote,solve,forecastQuote,withForecasts};
})(typeof module!=='undefined'?module.exports:globalThis);
