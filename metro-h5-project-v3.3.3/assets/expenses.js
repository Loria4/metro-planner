(function(root){
function build(events,result,M){
 const groups=new Map(),entries=[];
 function group(id,name){if(!groups.has(id))groups.set(id,{id,name,payment:0,actualPayment:0,plannedPayment:0,used:0,capacity:0,unused:0,unlimited:false,cards:[],rows:[]});return groups.get(id);}
 const modeName={metro:'地铁',bus:'公交',ferry:'轮渡'};
 const sorted=result.actions.filter(x=>x.kind==='ticket').sort((x,y)=>(x.purchaseDate||events[x.i].date).localeCompare(y.purchaseDate||events[y.i].date)||(events[x.i]?.time||0)-(events[y.i]?.time||0));
 for(let [number,x] of sorted.entries()){
  let g=group(x.ticket.id,x.ticket.name),purchase=x.purchaseDate||events[x.i].date,activation=x.activationDate||(x.actual?'':events[x.i].date);
  let card={actionIndex:result.actions.indexOf(x),key:'ticket-'+number,name:x.ticket.name,product:x.ticket.id,actual:!!x.actual,purchase,activation,activationTime:x.activationTime||(new Date(events[x.i].time+8*3600000).toISOString().slice(11,16)),price:x.ticket.price,capacity:x.ticket.n||null,used:x.covered.length,unused:x.ticket.n?x.ticket.n-x.covered.length:null,status:x.actualStatus||'recommended',end:Number.isFinite(x.end)?x.end:null,refund:x.refund||null,rows:[]};
  let add=row=>{let entry={...row,group:g.id,name:g.name,card:card.key,source:card.actual?'已录入实际购卡':'推荐购买',status:card.status};card.rows.push(entry);g.rows.push(entry);entries.push(entry);};
  add({date:purchase,time:x.actual?'':card.activationTime,action:'购买',cash:card.price,note:card.actual?'实际购卡记录':'待执行的购票建议'});
  if(activation)add({date:activation,time:card.activationTime,action:x.ticket.n?'激活':'启用',cash:0,note:card.actual?'按录入的激活记录':'首次计划乘坐时启用'});
  for(let i of x.covered){let e=events[i];add({date:e.date,time:new Date(e.time+8*3600000).toISOString().slice(11,16),action:e.actual?'实际使用':'预计使用',cash:e.actual?.cash||0,note:e.label,mode:modeName[e.mode],fare:e.fare,index:i});}
  if(x.refund)add({date:x.refund.bookDate,time:new Date(x.refund.time+8*3600000).toISOString().slice(11,16),action:x.refund.actual?(x.refund.received?'已录入退款到账':'已记录退票申请'):x.refund.reason==='auto'?'预计自动退款':x.refund.reason==='forecast'?'计划退票提醒':'建议退票',cash:-x.refund.amount,note:'原价已用 '+(x.refund.usedFare/100).toFixed(2)+'元；使用后退票 '+(x.refund.usedCount?'占用当年1次':'不占已用退票额度')});let extra=x.covered.reduce((n,i)=>n+(events[i].actual?.cash||0),0);g.payment+=extra;g.actualPayment+=extra;card.rows.sort(order);g.cards.push(card);g.payment+=card.price-(x.refund?.amount||0);g[card.actual?'actualPayment':'plannedPayment']+=card.price-(x.refund?.amount||0);g.used+=card.used;g.capacity+=card.capacity||0;g.unused+=card.unused||0;g.unlimited||=!card.capacity;
 }
 for(let x of result.actions){
  const indexes=x.kind==='wallet'?[x.i]:(x.other||[]);
  for(let i of indexes){let e=events[i],metro=e.mode==='metro',g=group(x.actualKind==='exception'?'exception':metro?'wallet':'single',x.actualKind==='exception'?'异常 / 其他实际支付':metro?'普通交通卡':'公交 / 轮渡单次支付'),cash=x.kind==='wallet'?x.cost:e.fare;
   let row={group:g.id,name:g.name,date:e.date,time:new Date(e.time+8*3600000).toISOString().slice(11,16),action:e.actual?'实际使用并支付':'预计使用并支付',cash,mode:modeName[e.mode],fare:e.fare,index:i,note:e.label,source:e.actual?'已记录实际乘车':'已确认计划',status:e.actual?'actual':'planned'};
   g.payment+=cash;g[e.actual?'actualPayment':'plannedPayment']+=cash;g.used++;g.rows.push(row);entries.push(row);
  }
 }
 function order(a,b){return (a.date+(a.time||'00:00')).localeCompare(b.date+(b.time||'00:00'))||rank(a.action)-rank(b.action);}
 function rank(action){return action==='购买'?0:action==='激活'||action==='启用'?1:2;}
 for(let g of groups.values())g.rows.sort(order);entries.sort(order);
 return {groups:[...groups.values()],entries,total:entries.reduce((v,x)=>v+x.cash,0),actualPurchase:sorted.filter(x=>x.actual).reduce((v,x)=>v+x.ticket.price,0),plannedPurchase:sorted.filter(x=>!x.actual).reduce((v,x)=>v+x.ticket.price,0),refundTotal:sorted.reduce((v,x)=>v+(x.refund?.amount||0),0),expectedUses:events.length};
}
root.Expenses={build};
})(typeof module!=='undefined'?module.exports:globalThis);
