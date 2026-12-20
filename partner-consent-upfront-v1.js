(function(){
'use strict';
if(window.DBEST_PARTNER_CONSENT)return;
const KEY='dbest_partner_consent_v1', rolePath=/vendor|vaahak|servicepartner|service-partner/i.test(location.pathname);
function read(){try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(_){return null}}
function pushAllowed(){return read()?.push===true}
let dialog, saving=false, syncing=false, lastIdentity='';
function open(){
  if(dialog?.open)return;
  if(!dialog){
    const style=document.createElement('style');
    style.textContent='#dbestPartnerConsent{width:min(440px,calc(100vw - 28px));border:1px solid #d9e4f4;border-radius:22px;padding:22px;color:#182c4b;background:white;font:15px/1.45 system-ui;box-shadow:0 20px 65px #15294b44}#dbestPartnerConsent::backdrop{background:#10203c70}#dbestPartnerConsent h2{margin:0;font-size:23px}#dbestPartnerConsent label{display:block;margin:12px 0}#dbestPartnerConsent input[type=checkbox]{width:18px;height:18px;vertical-align:middle;margin-right:8px}#dbestPartnerConsent input[type=tel]{width:100%;padding:10px;border:1px solid #cbd8eb;border-radius:10px}#dbestPartnerConsent button{border:0;border-radius:12px;padding:11px 15px;font-weight:800;cursor:pointer}';
    document.head.append(style);
    dialog=document.createElement('dialog');dialog.id='dbestPartnerConsent';
    dialog.innerHTML='<form><h2>Partner notification preferences</h2><p>Choose how DBest may contact you about partner activity. You can change these choices anytime.</p><label><input type="checkbox" name="push">Push alerts for orders, rides and service requests</label><label><input type="checkbox" name="wa">WhatsApp updates for orders, rides and service requests</label><label><input type="checkbox" name="marketing">WhatsApp offers and marketing (optional)</label><label data-phone hidden>WhatsApp number<input type="tel" name="phone" autocomplete="tel" placeholder="+91"></label><p role="status" data-msg></p><div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" data-later style="background:#eef3fa;color:#203556">Not now</button><button type="submit" style="background:#175cff;color:white">Save choices</button></div></form>';
    document.body.append(dialog);
    const form=dialog.querySelector('form'), f=form.elements;
    const phone=()=>{dialog.querySelector('[data-phone]').hidden=!(f.wa.checked||f.marketing.checked);f.phone.required=f.wa.checked||f.marketing.checked};
    f.wa.onchange=f.marketing.onchange=phone;
    dialog.querySelector('[data-later]').onclick=()=>{
      if(!read())localStorage.setItem(KEY,JSON.stringify({push:false,wa:false,marketing:false,phone:'',version:1}));
      syncForm();syncRole();dialog.close();
    };
    dialog.addEventListener('cancel',()=>{
      if(!read())localStorage.setItem(KEY,JSON.stringify({push:false,wa:false,marketing:false,phone:'',version:1}));
      syncForm();syncRole();
    });
    form.onsubmit=async e=>{
      e.preventDefault();if(saving)return;
      const number=f.phone.value.replace(/\D/g,'');
      if((f.wa.checked||f.marketing.checked)&&(number.length<10||number.length>15)){
        dialog.querySelector('[data-msg]').textContent='Enter a valid WhatsApp number with country code.';return;
      }
      saving=true;
      try{
        let push=f.push.checked;
        if(push){
          if(window.DbestNativePartnerAlert?.setPushConsent)window.DbestNativePartnerAlert.setPushConsent(true);
          else if(!('PushManager'in window)||!('serviceWorker'in navigator))push=false;
          else if('Notification'in window&&Notification.permission!=='granted'){
            const permission=await Notification.requestPermission();push=permission==='granted';
          } else if(!('Notification'in window))push=false;
        }else window.DbestNativePartnerAlert?.setPushConsent?.(false);
        const value={push,wa:f.wa.checked,marketing:f.marketing.checked,phone:number,version:1};
        localStorage.setItem(KEY,JSON.stringify(value));lastIdentity='';
        syncForm();syncRole();dialog.close();
        if(f.push.checked&&!push)alert('Push permission was not granted. You can enable it in notification preferences.');
      }catch(_){dialog.querySelector('[data-msg]').textContent='Unable to save preferences. Please try again.'}
      finally{saving=false}
    };
  }
  const f=dialog.querySelector('form').elements,p=read()||{};
  f.push.checked=!!p.push;f.wa.checked=!!p.wa;f.marketing.checked=!!p.marketing;f.phone.value=p.phone||'';
  dialog.querySelector('[data-phone]').hidden=!(p.wa||p.marketing);f.phone.required=!!(p.wa||p.marketing);
  dialog.querySelector('[data-msg]').textContent='';dialog.showModal();
}
function syncForm(){
  const p=read();if(!p)return;
  for(const form of document.querySelectorAll('form')){
    const push=form.querySelector('[name="pushConsent"]'),wa=form.querySelector('[name="whatsappConsent"]'),marketing=form.querySelector('[name="whatsappMarketingConsent"]');
    if(!push||!wa||!marketing)continue;
    for(const [el,val] of [[push,p.push],[wa,p.wa],[marketing,p.marketing]]){
      el.checked=!!val;const label=el.closest('label');if(label)label.hidden=true;
      if(label)label.style.display='none';
    }
  }
}
function syncRole(){
  const p=read();if(!p||!rolePath)return;
  const path=location.pathname.toLowerCase(), pair=path.includes('vendor')?['dbest_vendor_live_token','vendor']:path.includes('vaahak')?['dbest_vaahak_live_token','vaahak']:['dbest_partner_live_token','service'];
  const token=localStorage.getItem(pair[0])||'';if(!token)return;
  if(p.push)window.DbestNativePartnerAlert?.syncAccount?.();
  const identity=pair[1]+':'+token+':'+JSON.stringify(p);if(identity===lastIdentity||syncing)return;
  const alertKey='dbest_partner_alert_enabled_v1_'+pair[1];
  if(p.push)localStorage.setItem(alertKey,'1');else localStorage.removeItem(alertKey);
  if(!window.DBEST_PUSH?.setPartnerConsent||!window.DBEST_WHATSAPP?.saveConsent)return;
  syncing=true;
  (async()=>{
    await window.DBEST_PUSH.setPartnerConsent(p.push);
    if(p.push&&!window.DbestNativePartnerAlert)await window.DBEST_PUSH.ensure();
    if(!p.push&&!window.DbestNativePartnerAlert&&window.DBEST_PUSH.disable)await window.DBEST_PUSH.disable();
    if(p.phone)await window.DBEST_WHATSAPP.saveConsent(p.phone,p.wa,p.marketing);
    lastIdentity=identity;
  })().catch(()=>{}).finally(()=>{syncing=false});
}
function start(){
  const b=document.createElement('button');b.type='button';b.id='dbestPartnerConsentSettings';b.textContent='Notification preferences';
  b.style.cssText='display:block;margin:12px auto;padding:9px 14px;border:1px solid #cbd8eb;border-radius:12px;background:#fff;color:#1750b5;font:700 13px system-ui;cursor:pointer';
  b.onclick=open;
  if(!rolePath)document.body.append(b);
  else {b.style.cssText+=';position:fixed;right:12px;top:8px;z-index:2147483644';document.body.append(b)}
  syncForm();syncRole();
  if(!read())setTimeout(open,350);
  const observer=new MutationObserver(()=>syncForm());observer.observe(document.body,{childList:true,subtree:true});
  setInterval(syncRole,3000);
}
function permissionDenied(){
  const p=read();if(!p)return;p.push=false;localStorage.setItem(KEY,JSON.stringify(p));
  lastIdentity='';syncForm();syncRole();
}
window.DBEST_PARTNER_CONSENT={read,pushAllowed,open,permissionDenied};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
