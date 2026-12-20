(function(){
'use strict';
if(window.DBEST_INVOICE_DOC)return;
let host,dialog,status,link,request=0;
function mount(){
 if(host)return;
 host=document.createElement('div');host.id='dbestInvoiceDocumentHost';document.body.appendChild(host);
 const root=host.attachShadow({mode:'open'});
 root.innerHTML='<style>*{box-sizing:border-box}dialog{border:0;border-radius:20px;width:min(420px,calc(100vw - 28px));padding:20px;background:white;color:#14213d;font:15px/1.45 system-ui,sans-serif;box-shadow:0 15px 60px #132b4940}dialog::backdrop{background:#14213d66}.logo{display:block;width:150px;height:auto;max-width:100%;object-fit:contain}h2{font-size:21px;margin:12px 0 4px}p{margin:8px 0;color:#40516a}a,button{font:700 14px system-ui;border:0;border-radius:11px;padding:12px 15px;cursor:pointer;text-decoration:none;display:inline-block}a{background:#075fe9;color:#fff}button{background:#edf2f8;color:#243653}footer{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}[hidden]{display:none!important}</style>'+
 '<dialog aria-label="DBest invoice"><img class="logo" src="/dbest-logo.png" alt="DBest"><h2>DBest invoice</h2><p id="state" role="status"></p><p>Open the downloaded PDF to print or save it.</p><footer><a id="download" hidden rel="noreferrer">Download / print PDF</a><button id="retry" hidden>Retry</button><button id="close">Close</button></footer></dialog>';
 dialog=root.querySelector('dialog');status=root.querySelector('#state');link=root.querySelector('#download');
 root.querySelector('#close').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{request++;link.hidden=true;link.removeAttribute('href');});
}
async function open(kind,refs,token){
 mount();const id=++request,retry=host.shadowRoot.querySelector('#retry');
 link.hidden=true;retry.hidden=true;status.textContent='Preparing your invoice…';
 if(!dialog.open)dialog.showModal();
 const prepare=async()=>{
  const current=++request;link.hidden=true;retry.hidden=true;status.textContent='Preparing your invoice…';
  try{
   if(!token)throw Error('Please sign in to view this invoice.');
   const r=await fetch('/api/marketplace/invoice-details',{method:'POST',cache:'no-store',
    headers:{'Content-Type':'application/json','x-dbest-member-token':token},
    body:JSON.stringify({documentAction:'ticket',kind,...refs})});
   const j=await r.json().catch(()=>({}));if(!r.ok||!j.url)throw Error(r.status===401?'Please sign in again.':'Invoice is unavailable. Please retry.');
   if(current!==request||!dialog.open)return;
   link.href=j.url;link.dataset.readyAt=String(Date.now());link.onclick=e=>{if(Date.now()-Number(link.dataset.readyAt)>140000){e.preventDefault();prepare();}};link.hidden=false;status.textContent='Invoice '+String(j.reference||'')+' is ready.';
  }catch(e){if(current!==request||!dialog.open)return;status.textContent=e.message||'Invoice is unavailable.';retry.hidden=false;}
 };
 retry.onclick=prepare;await prepare();
}
window.DBEST_INVOICE_DOC={open};
})();
