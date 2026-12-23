(function(){
'use strict';
let browserReady=false,checking=false,lastToken='',lastCheck=0,previous='';
function nativeStatus(){
 const bridge=window.DbestNativePartnerAlert;
 if(!bridge?.getPushStatus)return null;
 try{return JSON.parse(bridge.getPushStatus())}catch(_){return null}
}
function render(){
 const box=document.getElementById('dbestVaahakAlertStatus');if(!box)return;
 const token=localStorage.getItem('dbest_vaahak_live_token')||'';
 if(token!==lastToken){lastToken=token;browserReady=false;lastCheck=0}
 const online=document.getElementById('globalStatus')?.textContent==='ONLINE';
 if(!token||!online){box.classList.add('hidden');return}
 const bridge=window.DbestNativePartnerAlert,st=nativeStatus(),consent=window.DBEST_PARTNER_CONSENT?.pushAllowed();
 if(st&&consent&&st.permission&&st.firebase&&st.enabled&&st.bound){box.classList.add('hidden');previous='';return}
 if(!bridge&&browserReady&&consent&&'Notification'in window&&Notification.permission==='granted'){box.classList.add('hidden');return}
 const key=JSON.stringify([!!bridge,st,!!consent]);
 if(key!==previous||box.classList.contains('hidden')){
  previous=key;box.classList.remove('hidden');box.style.cssText='background:#fff4e5;color:#663d11;border:1px solid #f1cc96;padding:14px;margin-bottom:12px';
  const message=document.createElement('div');
  message.textContent=bridge&&!st?'Check that Vaahak alerts are enabled on this device.':st&&!st.firebase?'Firebase alerts are unavailable in this build.':st&&st.permission&&st.enabled&&!st.bound?'Connecting ride alerts to your account.':'Ride alerts are not connected on this device.';
  const button=document.createElement('button');button.type='button';button.className='btn';button.style.marginTop='10px';button.textContent='Enable / reconnect alerts';button.onclick=enable;
  box.replaceChildren(message,button);
  if(st&&!st.permission){const settings=document.createElement('button');settings.type='button';settings.className='btn soft';settings.style.marginTop='8px';settings.textContent='Android notification settings';settings.onclick=()=>bridge.openNotificationSettings?.();box.append(settings)}
 }
 if(st&&consent&&st.permission&&st.enabled&&!st.bound)bridge.syncAccount?.();
 if(!bridge&&consent&&'Notification'in window&&Notification.permission==='granted'&&!checking&&Date.now()-lastCheck>30000&&window.DBEST_PUSH){
  checking=true;lastCheck=Date.now();window.DBEST_PUSH.ensure().then(r=>{browserReady=!!r?.ok}).catch(()=>{}).finally(()=>{checking=false;render()});
 }
}
async function enable(){
 const bridge=window.DbestNativePartnerAlert;
 try{
  if(bridge){
   window.DBEST_PARTNER_CONSENT?.enablePush();
   if(bridge.reconnectAlerts)bridge.reconnectAlerts();else bridge.syncAccount?.();
  }
  else if('Notification'in window&&window.DBEST_PUSH){
   const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
   if(permission==='granted'){const r=await window.DBEST_PUSH.ensure();if(r?.ok){window.DBEST_PARTNER_CONSENT?.enablePush();browserReady=true}}
   else alert('Allow notifications in your browser settings to receive ride alerts.');
  }else alert('Notifications are unavailable on this device.');
 }catch(e){console.warn('Alert connection failed',e);alert('Could not connect alerts. Please try again.')}
 previous='';render();
}
setInterval(render,3000);window.addEventListener('dbest-vaahak-status',render);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',render,{once:true});else render();
})();