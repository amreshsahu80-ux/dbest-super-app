(function(){
'use strict';
const cfg=window.DBEST_RUNTIME_CONFIG||{},base=String(cfg.supabaseUrl||'').replace(/\/$/,''),key=String(cfg.supabasePublishableKey||'');
if(!base||!key)return;
const path=location.pathname.toLowerCase(),api=base+'/functions/v1/whatsapp-notification-live';
function ident(){
 try{
  const roles=path.includes('vendor')?['dbest_vendor_live_token','x-vendor-token']:path.includes('vaahak')?['dbest_vaahak_live_token','x-vaahak-token']:/service-?partner/.test(path)?['dbest_partner_live_token','x-dbest-partner-token']:['dbest_member_live_token','x-dbest-member-token'];
  const token=localStorage.getItem(roles[0])||'';return token?{token,header:roles[1]}:null;
 }catch(_){return null}
}
async function call(body){
 const id=ident();if(!id)throw Error('Please sign in to manage WhatsApp updates.');
 const r=await fetch(api,{method:'POST',cache:'no-store',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',[id.header]:id.token},body:JSON.stringify(body)});
 const d=await r.json().catch(()=>({}));if(!r.ok||!d.ok)throw Error(d.error||'Unable to update WhatsApp preferences.');return d;
}
async function status(){try{return await call({action:'status'})}catch(e){return {ok:false,error:e.message}}}
async function saveConsent(mobile,transactional,marketing){
 const digits=String(mobile||'').replace(/\D/g,'');
 if(digits.length!==10&&(digits.length<11||digits.length>15))throw Error('Enter a valid WhatsApp number with country code.');
 return call({action:transactional||marketing?'opt_in':'opt_out',mobile:digits,transactionalEnabled:!!transactional,marketingEnabled:!!marketing,source:'DBest notification settings'});
}
let dialog;
function openSettings(){
 if(!dialog){
  const style=document.createElement('style');style.textContent='.dbwa-dialog{width:min(440px,calc(100vw - 28px));border:1px solid #dce5f4;border-radius:22px;padding:20px;color:#182c4b;background:#fff;font:14px/1.45 system-ui,sans-serif;box-shadow:0 20px 65px #15294b44}.dbwa-dialog::backdrop{background:#10203c70}.dbwa-dialog h2{font-size:21px;margin:0}.dbwa-head{display:flex;justify-content:space-between;align-items:center}.dbwa-dialog button{cursor:pointer}.dbwa-close{border:0;border-radius:50%;background:#edf2fa;color:#203556;width:34px;height:34px;font-size:22px}.dbwa-dialog label{display:block;margin:13px 0}.dbwa-dialog input[type=tel]{display:block;width:100%;padding:10px;border:1px solid #cbd8eb;border-radius:10px;margin-top:5px;font:inherit}.dbwa-dialog input[type=checkbox]{width:18px;height:18px;vertical-align:middle;margin-right:6px}.dbwa-save{background:#176c49;color:white;border:0;border-radius:11px;padding:10px 16px;font-weight:700}.dbwa-msg{color:#536681;overflow-wrap:anywhere}';document.head.append(style);
  dialog=document.createElement('dialog');dialog.className='dbwa-dialog';dialog.setAttribute('aria-label','WhatsApp notification settings');
  dialog.innerHTML='<div class="dbwa-head"><h2>WhatsApp notifications</h2><button type="button" class="dbwa-close" aria-label="Close WhatsApp settings">×</button></div><p class="dbwa-msg" role="status"></p><form hidden><label>WhatsApp number<input type="tel" name="mobile" autocomplete="tel" placeholder="+91"></label><label><input type="checkbox" name="transactional">Order, ride and service updates</label><label><input type="checkbox" name="marketing">Offers and marketing messages (optional)</label><p>You can change these choices anytime.</p><button type="submit" class="dbwa-save">Save preferences</button></form>';
  document.body.append(dialog);dialog.querySelector('.dbwa-close').onclick=()=>dialog.close();
 }
 const form=dialog.querySelector('form'),msg=dialog.querySelector('.dbwa-msg');form.hidden=true;msg.textContent='Loading preferences…';
 if(!dialog.open)dialog.showModal();
 const request=Symbol();dialog._request=request;
 status().then(s=>{
  if(dialog._request!==request||!dialog.open)return;
  if(!s.ok){msg.textContent=s.error||'Unable to load preferences.';return}
  const p=s.preferences||{};form.elements.mobile.value=s.mobile?'+'+String(s.mobile).replace(/^\+/,''):'';
  form.elements.transactional.checked=!!p.opted_in&&p.transactional_enabled!==false;
  form.elements.marketing.checked=!!p.opted_in&&p.marketing_enabled===true;
  msg.textContent=s.configured?'Choose the updates you want to receive.':'WhatsApp delivery is currently unavailable. You can still manage your choices.';
  form.hidden=false;
 });
 form.onsubmit=async e=>{
  e.preventDefault();const b=form.querySelector('button');b.disabled=true;msg.textContent='Saving…';
  try{await saveConsent(form.elements.mobile.value,form.elements.transactional.checked,form.elements.marketing.checked);msg.textContent='WhatsApp preferences saved.';refresh()}
  catch(err){msg.textContent=err.message||'Unable to save preferences.'}finally{b.disabled=false}
 };
}
async function enable(){openSettings()}
async function disable(){openSettings()}
async function refresh(){return status()}
function install(){
 if(document.getElementById('dbestWhatsAppEnable'))return;
 const b=document.createElement('button');b.id='dbestWhatsAppEnable';b.type='button';b.hidden=true;b.style.display='none';b.textContent='WhatsApp';b.onclick=openSettings;document.body.append(b);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
window.DBEST_WHATSAPP={enable,disable,status,refresh,openSettings,saveConsent,version:'hidden-settings-v5'};
})();