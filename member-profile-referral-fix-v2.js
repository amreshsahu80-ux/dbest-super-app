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
   return hydrate(name!=='memberDash').then(()=>{const result=old.call(this,id,...args);schedule();return result}).catch(e=>message(e.message));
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
 const dash=document.querySelector('.classicDash'),m=cached;
 if(!dash||!m||cacheToken!==token()||!own(m.id)||!m.ref||!['promoter','prime','leader'].includes(m.tier)||dash.querySelector('[data-dbest-referral-v2]'))return;
 const box=document.createElement('div');box.dataset.dbestReferralV2='1';box.className='notice';box.style.cssText='margin:12px 0;display:grid;gap:8px';
 const title=document.createElement('b');title.textContent='Your referral joining link';
 const code=document.createElement('small');code.textContent='Referral code: '+m.ref;
 const input=document.createElement('input');input.readOnly=true;input.setAttribute('aria-label','Referral joining link');input.value='https://dbest4u.com/membership-choose-final.html?ref='+encodeURIComponent(m.ref);input.style.cssText='width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:8px';
 const actions=document.createElement('div');actions.style.cssText='display:flex;gap:8px;flex-wrap:wrap';
 const copy=document.createElement('button');copy.type='button';copy.className='btn';copy.textContent='Copy joining link';copy.onclick=()=>copyLink(input);actions.append(copy);
 if(navigator.share){const share=document.createElement('button');share.type='button';share.className='btn';share.textContent='Share';share.onclick=()=>navigator.share({title:'Join DBest',url:input.value}).catch(()=>{});actions.append(share)}
 box.append(title,code,input,actions);const head=dash.querySelector('.memberMiniHead');if(head)head.after(box);else dash.prepend(box);
}
function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(inject)}}
new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true});
document.addEventListener('DOMContentLoaded',schedule,{once:true});schedule();
window.addEventListener('storage',()=>{cached=null;cacheToken='';schedule()});
})();
