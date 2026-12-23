;(()=>{if(window.DBEST_DOM_WORK)return;
window.DBEST_DOM_WORK={watch(selector,run){
 let queued=false;
 const schedule=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;run()})};
 const matches=n=>n.nodeType===1&&(n.matches(selector)||!!n.querySelector(selector));
 const observer=new MutationObserver(records=>{for(const r of records){if([...r.addedNodes,...r.removedNodes].some(matches)){schedule();break}}});
 observer.observe(document.documentElement,{childList:true,subtree:true});return {observer,schedule};
}};
})();
(function(){
'use strict';
if(window.DBEST_MEMBER_PROFILE_V2)return;
window.DBEST_MEMBER_PROFILE_V2=true;
const C=window.DBEST_RUNTIME_CONFIG||{},base=String(C.supabaseUrl||'').replace(/\/$/,''),key=String(C.supabasePublishableKey||'');
let cached=null,cacheToken='',flight=null,scheduled=false;
const token=()=>{try{return localStorage.getItem('dbest_member_live_token')||''}catch(_){return ''}};
const current=()=>{try{return JSON.parse(localStorage.getItem('d2_session')||'null')||{}}catch(_){return {}}};
const own=id=>!!token()&&String(current().id||'')===String(id||'');
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function merge(m){
 if(typeof users==='undefined'||!Array.isArray(users))return;
 const i=users.findIndex(u=>String(u.id)===String(m.id));
 if(i>=0)users[i]={...users[i],...m};else users.push(m);
 try{localStorage.setItem('d2_users',JSON.stringify(users))}catch(_){}
}
async function request(action,fields={},retry=true){
 const t=token();if(!t||!base||!key)throw Error('Please sign in again to access your live profile.');
 const r=await fetch(base+'/functions/v1/member-profile-live',{method:'POST',cache:'no-store',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json','x-dbest-member-token':t},body:JSON.stringify({action,...fields})});
 const d=await r.json().catch(()=>({}));
 if(r.status===409&&retry)return request(action,fields,false);
 if(!r.ok||!d.member)throw Error(r.status===401||r.status===403?'Please sign in again to access your profile.':r.status===400?'Check your name and 10-digit mobile number.':'Unable to sync your profile. Please try again.');
 if(t!==token())throw Error('Your session changed. Please sign in again.');
 cached=d.member;cacheToken=t;merge(cached);return cached;
}
function hydrate(force=false){
 const t=token();if(!t)return Promise.reject(Error('Please sign in again.'));
 if(!force&&cached&&cacheToken===t)return Promise.resolve(cached);
 if(flight&&flight.token===t)return flight.promise;
 const p=request('get').finally(()=>{if(flight&&flight.promise===p)flight=null});flight={token:t,promise:p};return p;
}
function message(s){if(typeof toast==='function')toast(s);else alert(s)}
function install(){
 for(const name of ['memberDash','memberProfile','card']){
  const old=window[name];if(typeof old!=='function'||old.__profileV2)continue;
  const wrapped=function(id,...args){
   if(!own(id))return old.call(this,id,...args);
   return hydrate(name!=='memberDash').then(()=>{const result=old.call(this,id,...args);schedule();return result}).catch(e=>{if(name==='memberDash')return old.call(this,id,...args);message(e.message)});
  };
  wrapped.__profileV2=true;window[name]=wrapped;
 }
 if(typeof window.editMemberProfile==='function'&&!window.editMemberProfile.__profileV2){
  const old=window.editMemberProfile;
  const wrapped=function(id){
   if(!own(id))return old.call(this,id);
   return hydrate(true).then(m=>{
    sectionScreen(sectionTopBar('Edit Profile',escape(m.id),'backHome()')+
    '<div class="sectionContent fullPageBody"><div class="notice">Your verified email and membership details are protected.</div><form class="form" id="dbestLiveProfileForm">'+
    '<div class="f"><label>Full Name</label><input name="name" autocomplete="name" maxlength="100" required></div>'+
    '<div class="f"><label>Verified Email</label><input name="email" type="email" readonly></div>'+
    '<div class="f"><label>Mobile Number</label><input name="mobile" type="tel" inputmode="numeric" autocomplete="tel" pattern="[0-9]{10}" maxlength="10" required></div>'+
    '<div class="f"><label>City</label><input name="city" autocomplete="address-level2" maxlength="100"></div>'+
    '<div class="f full"><button class="btn" type="submit">Save Profile</button><p id="dbestProfileError" role="alert"></p></div></form></div>');
    const form=document.getElementById('dbestLiveProfileForm');
    for(const k of ['name','email','mobile','city'])form.elements[k].value=m[k]||'';
    form.addEventListener('submit',async e=>{
     e.preventDefault();const b=form.querySelector('button'),err=document.getElementById('dbestProfileError');b.disabled=true;err.textContent='';
     try{await request('update',{name:form.elements.name.value,mobile:form.elements.mobile.value,city:form.elements.city.value});message('Profile updated');window.memberProfile(id)}
     catch(ex){err.textContent=ex.message}finally{b.disabled=false}
    });
   }).catch(e=>message(e.message));
  };
  wrapped.__profileV2=true;window.editMemberProfile=wrapped;
 }
}
async function copyLink(input){
 try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(input.value);message('Joining link copied');return}}
 catch(_){}
 input.focus();input.select();try{if(document.execCommand('copy')){message('Joining link copied');return}}catch(_){}
 message('Select and copy your joining link.');
}
function inject(){
 scheduled=false;install();
 const who=current(),roles=['starter','guest','promoter','prime','leader'];
 if(!who.id||!roles.includes(String(who.role||'').toLowerCase()))return;
 const page=document.querySelector('#m .sectionPage');if(!page)return;
 const title=String(page.querySelector('.sectionTitle')?.textContent||'');
 const dash=page.querySelector('.classicDash');
 const account=!!page.querySelector('#dbestNativeWalletBtn')||/my account/i.test(title);
 const dashboard=!!dash||/member business dashboard/i.test(title);
 if(!account&&!dashboard)return;
 const host=dashboard?(dash||page.querySelector('.sectionContent')):page.querySelector('.sectionContent');
 if(!host||host.querySelector('[data-dbest-join-panel]'))return;
 const panel=document.createElement('section');panel.dataset.dbestJoinPanel='1';
 panel.style.cssText='display:block!important;margin:12px 0;padding:16px;border:1px solid #b9cef4;border-radius:16px;background:#f1f6ff;color:#142b50;position:relative;visibility:visible!important;';
 const titleEl=document.createElement('strong');titleEl.textContent='My Referral Joining Link';titleEl.style.cssText='display:block;font-size:17px;margin-bottom:6px';
 const status=document.createElement('div');status.style.cssText='font-size:13px;line-height:1.5;margin:4px 0 8px';status.textContent='Loading your referral details…';
 const details=document.createElement('div');details.style.cssText='display:grid;gap:8px';
 panel.append(titleEl,status,details);
 const head=dashboard?host.querySelector('.memberMiniHead'):null;
 if(head)head.after(panel);else host.prepend(panel);
 async function fill(){
  try{
   const m=await hydrate();if(String(m.id)!==String(current().id))throw Error('Please sign in again to view your referral link.');
   details.replaceChildren();
   if(!['promoter','prime','leader'].includes(String(m.tier).toLowerCase())){
    status.textContent='Referral joining links are available to active Promoter, Prime and Leader members.';return;
   }
   if(!m.ref)throw Error('Your referral code is still syncing. Please retry.');
   const url='https://dbest4u.com/membership-choose-final.html?ref='+encodeURIComponent(m.ref);
   status.textContent='Referral code: '+m.ref;
   const input=document.createElement('input');input.type='text';input.readOnly=true;input.value=url;input.setAttribute('aria-label','Your referral joining link');
   input.style.cssText='box-sizing:border-box;width:100%;min-width:0;padding:10px;border:1px solid #b9cef4;border-radius:8px;background:white;color:#142b50;font-size:14px';
   const actions=document.createElement('div');actions.style.cssText='display:flex;flex-wrap:wrap;gap:8px';
   const copy=document.createElement('button');copy.type='button';copy.textContent='Copy joining link';copy.className='btn';copy.onclick=()=>copyLink(input);actions.append(copy);
   if(navigator.share){const share=document.createElement('button');share.type='button';share.textContent='Share';share.className='btn';share.onclick=()=>navigator.share({title:'Join DBest',url}).catch(()=>{});actions.append(share)}
   details.append(input,actions);
  }catch(e){
   status.textContent=e.message;details.replaceChildren();
   const retry=document.createElement('button');retry.type='button';retry.className='btn';retry.textContent='Retry referral sync';retry.onclick=()=>{cached=null;cacheToken='';status.textContent='Loading your referral details…';fill()};details.append(retry);
  }
 }
 fill();
}
function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(inject)}}
window.DBEST_DOM_WORK.watch('.classicDash,.memberDashboard,.sectionContent',schedule);
document.addEventListener('DOMContentLoaded',schedule,{once:true});schedule();
window.addEventListener('storage',()=>{cached=null;cacheToken='';schedule()});
})();
