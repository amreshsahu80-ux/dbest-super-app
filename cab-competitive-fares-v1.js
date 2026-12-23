(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.DBEST_CAB_COMPETITIVE_FARES=api;
})(typeof window!=='undefined'?window:null,function(){
 'use strict';
 // All-inclusive estimates from the supplied Rapido 10.2 km quote.
 // Auto/E-Rickshaw uses the lower comparable E-Rickshaw quote.
 const benchmark=Object.freeze({distanceKm:10.2,discount:2,bike:73,auto:123});
 function fare(id,km){
   const quoted=benchmark[id],distance=Number(km);
   if(!['bike','auto'].includes(id)||!Number.isFinite(distance)||distance<=0)return null;
   return Math.max(1,Math.round(distance*quoted/benchmark.distanceKm)-benchmark.discount);
 }
 return Object.freeze({benchmark,fare});
});
