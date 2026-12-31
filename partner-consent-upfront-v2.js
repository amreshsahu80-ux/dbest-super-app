(function(){
'use strict';
if(window.DBEST_PARTNER_CONSENT)return;
const KEY='dbest_partner_consent_v1';
const path=location.pathname.toLowerCase();
const role=path.includes('vendor')?'vendor':path.includes('vaahak')?'vaahak':/service-?partner/.test(path)?'service':null;
const home=/^\/partner(?:-onboarding(?:\.html)?)?\/?$/.test(path);
let dialog, saving=false, syncing=false, lastIdentity='', retryAt=0;
function read(){try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(_){return null}}
function pushAllowed(){return read()?.push===true}
function store(p){localStorage.setItem(KEY,JSON.stringify(p));window.DbestNativePartnerAlert?.savePreferences?.(JSON.stringify(p));lastIdentity='';retryAt=0}
function open(settings=false){
  if(dialog?.open)return;
  if(!dialog){
    const style=document.createElement('style');
    style.textContent='#dbestPartnerConsent{box-sizing:border-box;width:min(400px,calc(100vw - 28px));border:1px solid #d9e4f4;border-radius:22px;padding:20px;color:#182c4b;background:white;font:15px/1.45 system-ui;box-shadow:0 20px 65px #15294b44}#dbestPartnerConsent::backdrop{background:#10203c70}#dbestPartnerConsent h2{margin:0;font-size:22px}#dbestPartnerConsent label{display:block;margin:12px 0}#dbestPartnerConsent input{width:18px;height:18px;vertical-align:middle;margin-right:8px}#dbestPartnerConsent button{border:0;border-radius:12px;padding:11px 15px;font-weight:800;cursor:pointer}#dbestPartnerConsent [hidden]{display:none!important}';
    document.head.append(style);
    dialog=document.createElement('dialog');dialog.id='dbestPartnerConsent';
    dialog.innerHTML='<form><h2>Partner alerts</h2><p data-help>Get notified about orders, rides and service requests.</p><label data-push hidden><input type="checkbox" name="push">Push notifications</label><label><input type="checkbox" name="wa">Also send WhatsApp updates</label><label data-marketing hidden><input type="checkbox" name="marketing">WhatsApp offers and marketing</label><p style="font-size:13px;color:#526177">WhatsApp uses your registered mobile number. You can change these choices anytime.</p><p role="status" data-msg></p><div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap"><button type="button" data-later style="background:#eef3fa;color:#203556">Not now</button><button type="submit" style="background:#175cff;color:white"></button></div></form>';
    document.body.append(dialog);
    const form=dialog.querySelector('form'), f=form.elements;
    const decline=()=>{
      if(!read())store({push:false,wa:false,marketing:false,version:2});
      dialog.close();syncRole();
    };
    dialog.querySelector('[data-later]').onclick=decline;
    dialog.addEventListener('cancel',e=>{e.preventDefault();decline()});
    form.onsubmit=async e=>{
      e.preventDefault();if(saving)return;saving=true;
      try{
        let push=dialog._settings?f.push.checked:true;
        if(push){
          if(window.DbestNativePartnerAlert?.setPushConsent)window.DbestNativePartnerAlert.setPushConsent(true);
          else if(!('Notification'in window)||!('PushManager'in window)||!('serviceWorker'in navigator))push=false;
          else if(Notification.permission!=='granted')push=(await Notification.requestPermission())==='granted';
        }else window.DbestNativePartnerAlert?.setPushConsent?.(false);
        store({push,wa:f.wa.checked,marketing:dialog._settings?f.marketing.checked:false,version:2});
        dialog.close();syncRole();
        if(!push&&!dialog._settings)dialog._permissionNotice=true;
        if(dialog._permissionNotice){dialog._permissionNotice=false;alert('Push notifications are unavailable or were declined. You can enable them in notification settings.')}
      }catch(_){dialog.querySelector('[data-msg]').textContent='Unable to save. Please try again.'}
      finally{saving=false}
    };
  }
  const p=read()||{}, f=dialog.querySelector('form').elements;
  dialog._settings=settings;
  dialog.querySelector('h2').textContent=settings?'Notification settings':'Partner alerts';
  dialog.querySelector('[data-push]').hidden=!settings;
  dialog.querySelector('[data-marketing]').hidden=!settings;
  dialog.querySelector('[type=submit]').textContent=settings?'Save settings':'Enable alerts';
  dialog.querySelector('[data-msg]').textContent='';
  f.push.checked=!!p.push;f.wa.checked=!!p.wa;f.marketing.checked=!!p.marketing;
  dialog.showModal();
}
function syncRole(){
  const p=read();if(!p||!role)return;
  const token=localStorage.getItem(role==='vendor'?'dbest_vendor_live_token':role==='vaahak'?'dbest_vaahak_live_token':'dbest_partner_live_token')||'';
  if(!token)return;
  const alertKey='dbest_partner_alert_enabled_v1_'+role;
  if(p.push){localStorage.setItem(alertKey,'1');window.DbestNativePartnerAlert?.syncAccount?.()}
  else localStorage.removeItem(alertKey);
  const identity=role+':'+token+':'+JSON.stringify(p);
  if(identity===lastIdentity||syncing||Date.now()<retryAt)return;
  if(!window.DBEST_PUSH?.setPartnerConsent||!window.DBEST_WHATSAPP?.status)return;
  syncing=true;
  (async()=>{
    await window.DBEST_PUSH.setPartnerConsent(!!p.push);
    if(p.push&&!window.DbestNativePartnerAlert)await window.DBEST_PUSH.ensure();
    if(!p.push&&!window.DbestNativePartnerAlert&&window.DBEST_PUSH.disable)await window.DBEST_PUSH.disable();
    const s=await window.DBEST_WHATSAPP.status();
    if(!s.ok)throw Error('WhatsApp preferences unavailable');
    // Older choices may contain a number explicitly supplied by the partner.
    const mobile=p.phone||s.mobile;
    if(mobile&&(p.wa||p.marketing||s.preferences?.opted_in))
      await window.DBEST_WHATSAPP.saveConsent(mobile,!!p.wa,!!p.marketing);
    else if((p.wa||p.marketing)&&!mobile)throw Error('Registered mobile unavailable');
    lastIdentity=identity;
  })().catch(()=>{retryAt=Date.now()+30000}).finally(()=>{syncing=false});
}
function start(){
  if(home||role){
    const b=document.createElement('button');b.type='button';b.id='dbestPartnerConsentSettings';b.textContent='Notification settings';
    b.style.cssText='display:block;margin:12px auto;padding:8px 12px;border:1px solid #cbd8eb;border-radius:10px;background:#fff;color:#1750b5;font:700 13px system-ui;cursor:pointer';
    b.onclick=()=>window.DbestNativePartnerAlert?.showNotificationOptions?window.DbestNativePartnerAlert.showNotificationOptions():open(true);document.body.append(b);
  }
  // Only the Partner welcome screen asks automatically. Direct role links never interrupt the user.
  if(home&&!window.DbestNativePartnerAlert&&!read())setTimeout(()=>{if(!read())open(false)},350);
  if(role){syncRole();setInterval(syncRole,3000)}
}
function permissionDenied(){
  const p=read();if(!p)return;p.push=false;store(p);syncRole();
}
function enablePush(){
  const p={...(read()||{}),push:true,wa:!!read()?.wa,marketing:!!read()?.marketing,version:2};
  store(p);window.DbestNativePartnerAlert?.setPushConsent?.(true);syncRole();
}
window.DBEST_PARTNER_CONSENT={read,pushAllowed,open:()=>open(true),permissionDenied,enablePush};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
