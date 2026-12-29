(function(){
'use strict';
const V='20260920-owner-floating-actions-v1';
if(window.DBEST_OWNER_FLOATING_ACTIONS?.version===V)return;

const rightStack=[
  ['dbestOwnerReportsFloatingV2',14],
  ['dbestOwnerWhatsAppSetup',72],
  ['dbestOwnerPushBtn',130],
  ['dbestOwnerDeployFloatingV2',188]
];

function isOwner(){
  try{
    return location.pathname.toLowerCase()==='/owner' &&
      !!(sessionStorage.getItem('dbest_owner_session_token') ||
         window.DBEST_OWNER_AUTH_BRIDGE?.getOwnerToken?.() ||
         (typeof session!=='undefined'&&session?.role==='owner'));
  }catch(_){return false}
}

function setStyles(el,styles){for(const [key,value] of Object.entries(styles)){if(el.style[key]!==value)el.style[key]=value}}
function apply(){
  if(!isOwner())return;
  rightStack.forEach(([id,bottom])=>{
    const el=document.getElementById(id);
    if(!el)return;
    setStyles(el,{
      position:'fixed',
      right:'14px',
      left:'auto',
      bottom:bottom+'px',
      zIndex:'2147482000',
      maxWidth:'calc(100vw - 28px)',
      whiteSpace:'nowrap'
    });
  });
  const push=document.getElementById('dbestPushEnable');
  if(push){
    setStyles(push,{
      position:'fixed',
      left:'12px',
      right:'auto',
      bottom:'14px',
      zIndex:'2147482000',
      maxWidth:'calc(50vw - 18px)',
      whiteSpace:'nowrap'
    });
  }

  // Remove known obsolete duplicate launchers if a newer launcher exists.
  if(document.getElementById('dbestOwnerReportsFloatingV2')){
    document.getElementById('dbestOwnerReportsFloating')?.remove();
    document.getElementById('dbestOwnerReportsProminent')?.remove();
  }
}

let scheduled=false;
const mo=new MutationObserver(()=>{
  if(scheduled)return;scheduled=true;
  requestAnimationFrame(()=>{scheduled=false;apply()});
});
// Style changes made by apply() must not trigger another refresh.
mo.observe(document.documentElement,{childList:true,subtree:true});
window.addEventListener('resize',apply);
window.addEventListener('orientationchange',apply);
setInterval(apply,1200);
setTimeout(apply,100);
setTimeout(apply,500);
setTimeout(apply,1500);

window.DBEST_OWNER_FLOATING_ACTIONS={version:V,refresh:apply};
})();