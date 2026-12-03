importScripts('engine.js','refunds.js');
self.onmessage=({data})=>{
  try {
    const trips=Metro.trips(data);
    const result=Metro.solve(trips,{...data,onProgress:p=>{if(p.done%20===0||p.done===p.total)self.postMessage({progress:p});}});
    self.postMessage({trips,result,report:Metro.report(trips,data,result)});
  } catch(error){self.postMessage({error:error.message||String(error)});}
};
