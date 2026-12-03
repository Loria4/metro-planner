(function(root){
const palette={c35:['35','#7160a5'],c45:['45','#087c64'],c60:['60','#2873b5'],c90:['90','#ae5b37'],d1:['1日','#b26508'],d3:['3日','#ae4880'],d7:['7日','#7648a5'],l1:['联1','#137d96'],l3:['联3','#4f61b8'],l7:['联7','#8b529c'],wallet:['普','#5d6c78'],single:['单','#73735b'],exception:['异','#966423']};
function buildDays(events,result,M){let days={};const get=d=>days[d]||(days[d]={date:d,trips:[],buys:[],activations:[],refunds:[],ends:[],payment:0});
for(let action of result.actions){
if(action.kind==='wallet'){let trip=events[action.i],day=get(trip.date);day.trips.push({trip,index:action.i,key:action.actualKind==='exception'?'exception':trip.mode==='metro'?'wallet':'single',action,cash:action.cost});day.payment+=action.cost;continue;}
let purchase=action.purchaseDate||events[action.i].date,day=get(purchase);day.buys.push(action);day.payment+=action.ticket.price;if(action.activationDate)get(action.activationDate).activations.push(action);if(action.refund){get(action.refund.date).refunds.push(action);get(action.refund.bookDate).payment-=action.refund.amount;}if(!action.covered.length)continue;
for(let [pos,index] of action.covered.entries()){let trip=events[index];get(trip.date).trips.push({trip,index,key:action.ticket.id,action,used:pos+1,cash:trip.actual?.cash||0});get(trip.date).payment+=trip.actual?.cash||0;}
for(let index of action.other){let trip=events[index],day=get(trip.date);day.trips.push({trip,index,key:'single',action,cash:trip.fare});day.payment+=trip.fare;}
if(action.refund)continue;
let exhausted=action.ticket.n&&action.covered.length===action.ticket.n;
let endDate=exhausted?events[action.covered.at(-1)].date:M.date(action.end-(action.ticket.n?1:0));
if(endDate>=M.START&&endDate<=M.END)get(endDate).ends.push({action,exhausted});
}
for(let day of Object.values(days))day.trips.sort((a,b)=>a.index-b.index);
return days;}
root.Decisions={palette,buildDays};
})(typeof module!=='undefined'?module.exports:globalThis);
