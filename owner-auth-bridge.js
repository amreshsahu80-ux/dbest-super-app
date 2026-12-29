(function(){
  const cfg=window.DBEST_RUNTIME_CONFIG||{};
  const url=cfg.supabaseUrl;
  const key=cfg.supabasePublishableKey;
  if(!url||!key)return;

  const OWNER_TOKEN_KEY='dbest_owner_session_token';
  let sending=false,verifying=false;
  async function request(path,body,extraHeaders){
    const r=path==='/functions/v1/owner-live-network'
      ? await fetch('/api/runtime-config?mode=owner-auth',{method:'POST',headers:{'Content-Type':'application/json',...(extraHeaders||{})},body:JSON.stringify({action:'network'})})
      : await fetch(url+path,{method:'POST',headers:{'apikey':key,'Authorization':'Bearer '+key,'Content-Type':'application/json',...(extraHeaders||{})},body:JSON.stringify(body||{})});
    let data={};try{data=await r.json()}catch(e){}
    if(!r.ok){const er=new Error(data.error||data.message||('Request failed '+r.status));er.status=r.status;throw er;}
    return data;
  }
  function saveOwnerToken(token){try{sessionStorage.setItem(OWNER_TOKEN_KEY,String(token||''));}catch(e){}}
  function getOwnerToken(){try{return String(sessionStorage.getItem(OWNER_TOKEN_KEY)||'');}catch(e){return '';}}
  function clearOwnerToken(){try{sessionStorage.removeItem(OWNER_TOKEN_KEY);}catch(e){}}
  function normEmail(v){return String(v||'').trim().toLowerCase()}
  function normMobile(v){let s=String(v||'').replace(/\D/g,'');return s.length>10?s.slice(-10):s}
  function upsertUser(u){
    try{
      if(!Array.isArray(users)||!u)return;
      const uid=String(u.id||''),ue=normEmail(u.email),um=normMobile(u.mobile);
      const i=users.findIndex(x=>String(x.id||'')===uid||(ue&&um&&normEmail(x.email)===ue&&normMobile(x.mobile)===um));
      if(i>=0)users[i]={...users[i],...u};else users.push(u);
    }catch(e){}
  }
  async function hydrateOwnerLiveData(){
    const ownerToken=getOwnerToken(); if(!ownerToken)return;
    try{
      const d=await request('/functions/v1/owner-live-network',{}, {'x-dbest-owner-token':ownerToken});
      (d.members||[]).forEach(upsertUser);
      if(Array.isArray(txs)&&Array.isArray(d.transactions)){
        const seen=new Set(txs.map(x=>String(x.id||'')));
        d.transactions.forEach(x=>{if(!seen.has(String(x.id||''))){txs.push(x);seen.add(String(x.id||''));}});
        txs.sort((a,b)=>new Date(b.createdISO||b.created||0)-new Date(a.createdISO||a.created||0));
      }
      if(typeof save==='function')save();
    }catch(e){console.warn('Owner live network hydration failed',e);}
  }
  function openOwnerConsole(){
    session={role:'owner',id:'OWNER'};ownerOpen=true;
    try{if(typeof save==='function')save();}catch(e){}
    try{if(typeof render==='function')render();}catch(e){}
    try{if(typeof owner==='function'){owner();return true;}}catch(e){console.warn('Owner master console open failed',e)}
    try{if(typeof ownerOperations==='function'){ownerOperations();return true;}}catch(e){console.warn('Owner operations open failed',e)}
    try{if(typeof sectionScreen==='function')sectionScreen('<div class="sectionContent"><div class="notice"><b>Owner login verified.</b><br>Owner Console is loading. Please refresh this page once.</div></div>');}catch(e){}
    return false;
  }

  window.ownerGo=async function(e){
    e.preventDefault();
    if(sending)return;
    const email=String(new FormData(e.target).get('u')||'').trim().toLowerCase();
    if(!email||!/^\S+@\S+\.\S+$/.test(email))return toast('Enter the authorized Owner email address');
    sending=true;const btn=e.submitter||e.target.querySelector('button[type="submit"]');if(btn){btn.disabled=true;btn.textContent='Sending OTP…'}
    try{
      await request('/functions/v1/send-owner-otp',{email});
      window.ownerOtpVerify(email);
      toast('Latest 6-digit Owner OTP sent. Use only the newest DBest Owner login email.');
    }catch(err){
      const m=String(err.message||'');
      if(m==='owner_not_authorized')toast('This email is not authorized for Owner access');
      else toast(m==='otp_rate_limited'?'Please wait about a minute before requesting another Owner OTP.':'Owner OTP error: '+m);
    }finally{sending=false;if(btn){btn.disabled=false;btn.textContent='Send Secure OTP'}}
  };

  window.ownerOtpVerify=function(email){
    const ownerEmail=normEmail(email);
    sectionScreen(sectionTopBar('Verify Owner OTP','Enter the latest code from your DBest email','ownerLogin()')+
      '<div class="sectionContent"><form class="form" id="ownerOtpForm"><div class="f full"><label for="ownerOtpInput">6-digit email code</label><input id="ownerOtpInput" name="otp" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required placeholder="000000"></div><div class="f full"><p id="ownerOtpStatus" role="status" aria-live="polite">Use the newest DBest Owner login email.</p><button class="btn" type="submit">Verify &amp; Open Owner Console</button></div><div class="f full"><button type="button" id="ownerOtpResend" class="btn">Resend OTP</button></div></form></div>');
    const form=document.getElementById('ownerOtpForm'), input=document.getElementById('ownerOtpInput');
    const status=document.getElementById('ownerOtpStatus'), resend=document.getElementById('ownerOtpResend');
    if(!form||!input||!status||!resend)return;
    let availableAt=Date.now()+60000;
    function updateResend(){
      const seconds=Math.max(0,Math.ceil((availableAt-Date.now())/1000));
      resend.disabled=sending||verifying||seconds>0;
      resend.textContent=seconds?'Resend OTP in '+seconds+'s':'Resend OTP';
    }
    updateResend();
    const timer=setInterval(()=>{if(!form.isConnected){clearInterval(timer);return;}updateResend()},1000);
    input.addEventListener('input',()=>{input.value=input.value.replace(/[^0-9]/g,'')});
    resend.addEventListener('click',async()=>{
      if(sending||verifying||Date.now()<availableAt)return;
      sending=true;updateResend();status.textContent='Sending a new code…';
      try{
        await request('/functions/v1/send-owner-otp',{email:ownerEmail});
        input.value='';availableAt=Date.now()+60000;
        status.textContent='New code sent. Use only the newest email.';input.focus();
      }catch(err){
        if(err.message==='otp_rate_limited'){availableAt=Date.now()+60000;status.textContent='Please wait before requesting another code.'}
        else status.textContent='Could not send a code. Please try again.';
      }finally{sending=false;updateResend()}
    });
    form.addEventListener('submit',async e=>{
      e.preventDefault();if(verifying||sending)return;
      const token=input.value.trim();
      if(!/^\d{6}$/.test(token)){status.textContent='Enter all six digits from the latest email.';return;}
      const btn=form.querySelector('button[type="submit"]');
      verifying=true;btn.disabled=true;btn.textContent='Verifying…';updateResend();status.textContent='Checking your code…';
      let verified=false;
      try{
        const data=await request('/functions/v1/verify-owner-otp',{email:ownerEmail,code:token});
        if(!data.ok||!data.ownerToken)throw new Error('invalid_or_expired_otp');
        saveOwnerToken(data.ownerToken);verified=true;
        session={role:'owner',id:'OWNER'};ownerOpen=true;
        openOwnerConsole();
        toast('Owner verified — Owner Console opened');
        const page=document.querySelector('.sectionOverlay');
        void hydrateOwnerLiveData().then(()=>{if(page&&page.isConnected&&session?.role==='owner'){try{if(typeof owner==='function')owner()}catch(e){console.warn('Owner refresh failed',e)}}});
      }catch(err){
        if(!verified)clearOwnerToken();
        status.textContent=err.message==='invalid_or_expired_otp'?'Code invalid, expired or already used. Check the newest email or request a new code.':'Verification could not finish. Please retry or request a new code.';
        input.focus();input.select();
      }finally{verifying=false;btn.disabled=false;btn.textContent='Verify & Open Owner Console';updateResend()}
    });
    input.focus();
  };

  const originalApprovePayment=window.approvePayment;
  if(typeof originalApprovePayment==='function'){
    window.approvePayment=async function(id){
      if(!session||session.role!=='owner')return originalApprovePayment(id);
      const ownerToken=getOwnerToken();
      if(!ownerToken){toast('Owner security session expired. Please log in again.');return ownerLogin();}
      const requestedId=String(id||'');
      const u=typeof users!=='undefined'&&Array.isArray(users)?users.find(x=>String(x.id||'')===requestedId):null;
      if(!u)return toast('Member not found');
      try{
        toast('Approving membership and sending Welcome Mail…');
        const data=await request('/functions/v1/approve-member-and-welcome',{memberId:requestedId},{'x-dbest-owner-token':ownerToken});
        const canonicalId=String(data?.memberId||requestedId);
        if(u&&canonicalId&&canonicalId!==requestedId)u.id=canonicalId;
        try{originalApprovePayment(canonicalId||requestedId)}catch(e){console.warn('Local approval mirror failed',e)}
        await hydrateOwnerLiveData();
        try{if(typeof save==='function')save();if(typeof render==='function')render()}catch(e){}
        if(data.emailSent)toast('Membership activated. Welcome Mail sent successfully.');
        else if(data.alreadySent)toast('Membership activated. Welcome Mail had already been sent.');
        else toast('Membership activated, but Welcome Mail could not be sent. Please retry later.');
      }catch(err){
        if(/owner_session/i.test(String(err.message||''))){clearOwnerToken();toast('Owner security session expired. Please log in again.');return ownerLogin();}
        if(/member_email_not_verified/i.test(String(err.message||'')))return toast('Cannot approve: member email verification is still pending.');
        toast('Approval could not be completed: '+(err.message||'Unknown error'));
      }
    };
  }

  const originalRemoveMember=window.removeMember;
  if(typeof originalRemoveMember==='function'){
    window.removeMember=async function(id){
      if(!session||session.role!=='owner')return originalRemoveMember(id);
      if(!confirm('Remove this member? The member may register again later with the same email, mobile, PAN and Aadhaar.'))return;
      const ownerToken=getOwnerToken();
      if(!ownerToken){toast('Owner security session expired. Please log in again.');return ownerLogin();}
      try{
        await request('/functions/v1/delete-member',{memberId:String(id||'')},{'x-dbest-owner-token':ownerToken});
        if(typeof users!=='undefined'&&Array.isArray(users))users=users.filter(x=>String(x.id||'')!==String(id||''));
        if(typeof txs!=='undefined'&&Array.isArray(txs))txs=txs.filter(x=>String(x.userId||'')!==String(id||''));
        if(typeof save==='function')save();
        toast('Member deleted. The same person can register again without duplicate conflict.');
        if(typeof ownerMemberOnboarding==='function')ownerMemberOnboarding();
      }catch(err){
        if(/owner_session/i.test(String(err.message||''))){clearOwnerToken();toast('Owner security session expired. Please log in again.');return ownerLogin();}
        toast('Member could not be deleted: '+(err.message||'Unknown error'));
      }
    };
  }

  window.DBEST_OWNER_AUTH_BRIDGE={version:'1.6.0',getOwnerToken,hydrateOwnerLiveData,openOwnerConsole};
})();