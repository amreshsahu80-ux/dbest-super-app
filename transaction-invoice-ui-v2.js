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
const SUCCESS_RE=/(payment\s*(verified|successful|success)|\bverified\b|\bpaid\b|\bsettled\b|\bcaptured\b|\bsuccessful\b|\bcompleted\b)/i;
const BLOCK_RE=/(payment due|due at delivery|pending|awaiting|processing|failed|cancelled|canceled|rejected|declined|refunded|reversed|unpaid)/i;
function txt(el){return String(el&&el.textContent||'').replace(/\s+/g,' ').trim()}
function pageEligible(){const t=txt(document.body);return /Transaction Details/i.test(t)&&SUCCESS_RE.test(t)&&!BLOCK_RE.test(t)}
function getVal(label){
  const nodes=[...document.querySelectorAll('body *')];
  const lab=nodes.find(n=>n.children.length===0&&new RegExp('^'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$','i').test(txt(n)));
  if(!lab)return '';
  const box=lab.closest('.card,.notice,.orderStatusCard,div');
  if(!box)return '';
  const all=txt(box).replace(new RegExp('^'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i'),'').trim();
  return all;
}
function txId(){const m=txt(document.body).match(/(?:Transaction ID\s*)?(MKT_[A-Za-z0-9_]+|TX\d{6,})/i);return m?m[1]:''}
function buildInvoice(){
 if(!window.DBEST_INVOICE_DOC){alert('Invoice viewer is loading. Please retry.');return}
 let token='';try{token=localStorage.getItem('dbest_member_live_token')||''}catch(_){}
 return window.DBEST_INVOICE_DOC.open('transaction',{transactionId:txId()},token);
}
function inject(){
 if(!pageEligible())return;
 if(document.getElementById('dbestInvoiceReceiptBtn'))return;
 const root=[...document.querySelectorAll('h1,h2,h3,div')].find(e=>/Transaction Details/i.test(txt(e)));
 if(!root)return;
 const btn=document.createElement('button'); btn.id='dbestInvoiceReceiptBtn';btn.type='button';btn.className='btn';btn.textContent='🧾 View Invoice / Receipt';btn.style.cssText='display:block;width:calc(100% - 32px);max-width:680px;margin:16px auto;padding:13px 16px';btn.onclick=buildInvoice;
 const host=document.querySelector('.sectionContent')||root.parentElement||document.body; host.appendChild(btn);
}
window.DBEST_DOM_WORK.watch('.sectionContent,.txDetailCell,.transactionDetails',inject);
setTimeout(inject,300);setTimeout(inject,1200);
window.DBEST_TX_INVOICE_UI={inject,buildInvoice,pageEligible};
})();