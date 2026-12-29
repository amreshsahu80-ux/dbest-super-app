(function(){
'use strict';
const root=document.getElementById('dbestOwnerBoot')||document.body;
const style=document.createElement('style');
style.textContent='*{box-sizing:border-box}body{margin:0;background:#eef3fb;color:#142744;font:16px system-ui,Arial}#dbestOwnerBoot{display:block;min-height:100dvh;padding:0;text-align:left;font:inherit}.ol-head{display:flex;justify-content:space-between;align-items:center;padding:18px 20px;background:linear-gradient(120deg,#10264d,#175cff,#655cff);color:white}.ol-head b{font-size:21px}.ol-head a{color:white;text-decoration:none;border:1px solid #ffffff66;border-radius:12px;padding:9px 13px}.ol-main{max-width:500px;margin:30px auto;padding:0 16px}.ol-card{background:white;border:1px solid #d5dfef;border-radius:20px;padding:22px;box-shadow:0 12px 36px #173a7815}.ol-card h1{font-size:25px;margin:0 0 8px}.ol-card p{line-height:1.5;color:#52647d}.ol-card label{display:block;font-weight:700;margin:18px 0 7px}.ol-card input{width:100%;min-height:48px;padding:12px;border:1px solid #b9c9df;border-radius:12px;font:inherit;background:white;color:#142744}.ol-card button{display:block;width:100%;min-height:48px;margin-top:14px;padding:12px;border:0;border-radius:12px;background:#175cff;color:white;font:700 16px system-ui;cursor:pointer}.ol-card button:disabled{opacity:.65;cursor:wait}.ol-card button.secondary{background:#e8efff;color:#174fae}.ol-status{font-size:14px;min-height:22px;overflow-wrap:anywhere}.ol-status.error{color:#a32020}';
document.head.appendChild(style);
root.id='dbestOwnerBoot';
root.innerHTML='<header class="ol-head"><b>👑 Project Owner</b><a href="/">Home</a></header><main class="ol-main"><section class="ol-card" id="ownerLoginCard"></section></main>';
const card=document.getElementById('ownerLoginCard');
let email='',busy=false,resendTimer;
async function request(path,body){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
 try{
  const action=path==='send-owner-otp'?'send':'verify';
  const r=await fetch('/api/runtime-config?mode=owner-auth',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...body})});
  const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'request_failed');return d;
 }finally{clearTimeout(timer)}
}
function message(text,error=false){const s=card.querySelector('.ol-status');if(s){s.textContent=text;s.classList.toggle('error',error)}}
function errorText(e){
 const m=String(e?.message||'');
 const errors={owner_not_authorized:'This email is not authorized for Owner access.',otp_rate_limited:'Please wait one minute before requesting another code.',invalid_or_expired_otp:'Code invalid or expired. Use the newest email or request another code.',invalid_input:'Enter the complete six-digit code.',invalid_email:'Enter a valid email address.',email_send_failed:'The email service could not send your code. Please retry shortly.',email_service_unavailable:'The email service is temporarily unavailable. Please retry shortly.',otp_issue_failed:'The code could not be created. Please retry shortly.',upstream_unavailable:'The login service is temporarily unavailable. Please retry.',upstream_request_failed:'The login service rejected the request. Please retry.',origin_rejected:'Open the login directly at dbest4u.com/owner and retry.'};
 return errors[m]||(e?.name==='AbortError'?'The request timed out. Please retry.':'Could not reach the login service. Please retry.');
}
function login(){
 clearInterval(resendTimer);busy=false;
 card.innerHTML='<h1>Owner Access</h1><p>Enter your authorized Owner email to receive a secure 6-digit code.</p><form id="olEmailForm"><label for="olEmail">Owner email</label><input id="olEmail" name="email" type="email" autocomplete="username" autocapitalize="none" spellcheck="false" required><button type="submit">Send Secure OTP</button><p class="ol-status" role="status" aria-live="polite"></p></form>';
 const form=card.querySelector('form');
 form.onsubmit=async e=>{
  e.preventDefault();if(busy)return;
  email=form.elements.email.value.trim().toLowerCase();const btn=form.querySelector('button');busy=true;btn.disabled=true;btn.textContent='Sending OTP…';message('Requesting your code…');
  try{await request('send-owner-otp',{email});codeScreen()}catch(err){message(errorText(err),true);btn.disabled=false;btn.textContent='Send Secure OTP'}finally{busy=false}
 };
}
function codeScreen(){
 card.innerHTML='<h1>Verify Owner OTP</h1><p>Enter the latest 6-digit code sent to your email.</p><form id="olCodeForm"><label for="olCode">Email code</label><input id="olCode" name="otp" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required><button type="submit">Verify &amp; Open Owner Console</button><p class="ol-status" role="status" aria-live="polite"></p><button class="secondary" id="olResend" type="button">Resend OTP</button><button class="secondary" id="olBack" type="button">Change email</button></form>';
 const form=card.querySelector('form'),input=form.elements.otp,resend=card.querySelector('#olResend'),back=card.querySelector('#olBack');
 let available=Date.now()+60000;
 function tick(){const n=Math.max(0,Math.ceil((available-Date.now())/1000));resend.disabled=busy||n>0;resend.textContent=n?'Resend OTP in '+n+'s':'Resend OTP'}
 clearInterval(resendTimer);resendTimer=setInterval(tick,1000);tick();
 input.oninput=()=>{input.value=input.value.replace(/[^0-9]/g,'')};
 form.onsubmit=async e=>{
  e.preventDefault();if(busy)return;const code=input.value.trim();if(!/^\d{6}$/.test(code)){message('Enter all six digits.',true);return}
  busy=true;const btn=form.querySelector('button[type=submit]');btn.disabled=true;back.disabled=true;tick();btn.textContent='Verifying…';message('Checking your code…');
  try{
   const d=await request('verify-owner-otp',{email,code});if(!d.ok||!d.ownerToken)throw Error('invalid_or_expired_otp');
   try{sessionStorage.setItem('dbest_owner_session_token',d.ownerToken)}catch(_){throw Error('storage_unavailable')}
   clearInterval(resendTimer);message('Verified. Opening Owner Console…');location.replace('/owner?console=1');
  }catch(err){message(err.message==='storage_unavailable'?'Browser storage is unavailable. Enable it and retry login.':errorText(err),true)}
  finally{busy=false;btn.disabled=false;back.disabled=false;btn.textContent='Verify & Open Owner Console';tick()}
 };
 resend.onclick=async()=>{
  if(busy||Date.now()<available)return;busy=true;back.disabled=true;tick();message('Requesting a new code…');
  try{await request('send-owner-otp',{email});input.value='';available=Date.now()+60000;message('New code sent. Use the newest email.')}catch(err){if(err.message==='otp_rate_limited')available=Date.now()+60000;message(errorText(err),true)}
  finally{busy=false;back.disabled=false;tick()}
 };
 back.onclick=login;message('Code sent. Check your email.');input.focus();
}
login();
})();