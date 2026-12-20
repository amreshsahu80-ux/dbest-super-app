(function(){
'use strict';
let pending;
function beforeLogout(){
 const bridge=window.DbestNativePartnerAlert;
 if(!bridge?.prepareLogout)return Promise.resolve();
 if(pending)return pending;
 pending=new Promise(resolve=>{
  let timer;
  const finish=()=>{clearTimeout(timer);window.removeEventListener('dbest-partner-logout-ready',finish);pending=null;resolve()};
  window.addEventListener('dbest-partner-logout-ready',finish,{once:true});
  timer=setTimeout(finish,12000);
  try{bridge.prepareLogout()}catch(_){finish()}
 });
 return pending;
}
window.DBEST_PARTNER_SESSION={beforeLogout};
})();