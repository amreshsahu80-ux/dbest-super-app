/* Home notification inbox. The existing push subscription and Genie controls remain independent. */
(function(){
'use strict';
var panel,dialog,items=[],scope='',read=new Set(),lastToken='',loading=null,failed=false,rejectedToken='',nextAttempt=0,failures=0;
var bell='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';
function token(){try{return localStorage.getItem('dbest_member_live_token')||''}catch(_){return ''}}
function readKey(){return 'dbest_home_inbox_read_v1:'+scope}
function loadRead(){try{read=new Set(JSON.parse(localStorage.getItem(readKey())||'[]'))}catch(_){read=new Set()}}
function saveRead(){try{localStorage.setItem(readKey(),JSON.stringify(Array.from(read).slice(-500)))}catch(_){}}
function count(){return items.filter(function(n){return !read.has(n.id)}).length}
function badge(){if(!panel)return;var b=panel.querySelector('.dbn-count'),n=count();b.textContent=n>99?'99+':String(n);b.hidden=!n;panel.querySelector('.dbn-caption').textContent=!token()?'Sign in to view your updates':failed==='auth'?'Sign in again to view updates':failed?'Temporarily unavailable':n?n+' unread update'+(n===1?'':'s'):'Your latest updates'}
function elem(tag,cls,txt){var el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el}
function render(){
 if(!dialog)return;dialog.querySelector('.dbn-settings').hidden=!token();var list=dialog.querySelector('.dbn-list');list.replaceChildren();
 dialog.querySelector('.dbn-all').hidden=!count();
 if(!token()){list.append(elem('p','dbn-empty','Sign in to see notifications for your account.'));var login=elem('button','dbn-action','Sign in');login.onclick=function(){dialog.close();if(typeof window.account==='function')window.account();else {var a=document.getElementById('account');if(a)a.click()}};list.append(login);return}
 if(loading){list.append(elem('p','dbn-empty','Loading notifications…'));return}
 if(failed==='auth'){list.append(elem('p','dbn-empty','Your notification session needs verification.'));var sign=elem('button','dbn-action','Sign in again');sign.onclick=function(){dialog.close();if(typeof window.DBEST_PREVIEW_LOGIN==='function')window.DBEST_PREVIEW_LOGIN();else if(typeof window.loginChoice==='function')window.loginChoice();else document.getElementById('account')?.click()};list.append(sign);return}
 if(failed){list.append(elem('p','dbn-empty','Could not load notifications. Please try again.'));var retry=elem('button','dbn-action','Retry');retry.onclick=function(){nextAttempt=0;refresh()};list.append(retry);return}
 if(!items.length){list.append(elem('p','dbn-empty','No notifications yet.'));return}
 items.forEach(function(n){
  var row=elem('article','dbn-item'+(read.has(n.id)?'':' dbn-unread'));
  var top=elem('div','dbn-item-top');top.append(elem('strong','',n.title||'DBest update'));
  var date=new Date(n.sent_at||n.created_at);if(!isNaN(date.getTime()))top.append(elem('time','',date.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})));
  row.append(top,elem('p','dbn-body',n.body||''));
  var controls=elem('div','dbn-controls');
  if(!read.has(n.id)){var mark=elem('button','dbn-link','Mark as read');mark.onclick=function(){read.add(n.id);saveRead();badge();render()};controls.append(mark)}
  try{var u=new URL(n.target_url||'',location.origin);if(n.target_url&&u.origin===location.origin&&/^https?:$/.test(u.protocol)){var link=elem('a','dbn-link','View details');link.href=u.href;link.onclick=function(){read.add(n.id);saveRead();badge();dialog.close()};controls.append(link)}}catch(_){}
  if(controls.childNodes.length)row.append(controls);list.append(row);
 });
}
async function refresh(){
 var t=token();if(t!==lastToken){lastToken=t;items=[];scope='';read=new Set();failed=false;loading=null;rejectedToken='';nextAttempt=0;failures=0;badge()}
 if(!t){render();return}if(loading)return loading;if(rejectedToken===t||Date.now()<nextAttempt)return;
 var cfg=window.DBEST_RUNTIME_CONFIG||{},base=String(cfg.supabaseUrl||'').replace(/\/$/,''),key=String(cfg.supabasePublishableKey||'');
 if(!base||!key){failed=true;badge();render();return}
 failed=false;
 loading=(async function(){
  var controller=new AbortController(),timeout=setTimeout(function(){controller.abort()},8000);
  try{var r=await fetch(base+'/functions/v1/member-notification-inbox-v1',{method:'POST',cache:'no-store',signal:controller.signal,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json','x-dbest-member-token':t},body:'{}'});
   if(r.status===401||r.status===403){if(token()===t){rejectedToken=t;failed='auth';items=[]}return}
   if(!r.ok)throw Error('inbox');var d=await r.json();if(token()!==t)return;scope=d.scope||'';items=Array.isArray(d.items)?d.items:[];failures=0;nextAttempt=0;loadRead()}
  catch(_){if(token()===t){failed='network';items=[];failures++;nextAttempt=Date.now()+Math.min(60000,3000*Math.pow(2,Math.min(failures-1,5)))}}
  finally{clearTimeout(timeout);if(lastToken===t){loading=null;badge();render()}}
 })();
 if(dialog&&dialog.open)render();return loading;
}
function mount(){
 var services=document.getElementById('services');if(!services||!services.parentNode||panel)return;
 panel=elem('section','dbn-panel');panel.setAttribute('aria-label','Notifications');
 var button=elem('button','dbn-entry');button.type='button';
 var icon=elem('span','dbn-icon');icon.innerHTML=bell;
 var label=elem('span','dbn-label');label.append(elem('strong','','Notifications'),elem('small','dbn-caption','Your latest updates'));
 var num=elem('span','dbn-count','0');num.hidden=true;var arrow=elem('span','dbn-arrow','›');arrow.setAttribute('aria-hidden','true');
 button.append(icon,label,num,arrow);panel.append(button);services.parentNode.insertBefore(panel,services.nextSibling);
 dialog=elem('dialog','dbn-dialog');dialog.setAttribute('aria-labelledby','dbn-title');
 var head=elem('div','dbn-head'),title=elem('h2','','Notifications');title.id='dbn-title';
 var close=elem('button','dbn-close','×');close.type='button';close.setAttribute('aria-label','Close notifications');close.onclick=function(){dialog.close()};
 head.append(title,close);var settings=elem('button','dbn-all dbn-settings','Notification preferences');settings.type='button';settings.hidden=!token();settings.onclick=function(){if(window.DBEST_WHATSAPP){dialog.close();window.DBEST_WHATSAPP.openSettings()}else{settings.textContent='Preferences unavailable, please refresh'}};var all=elem('button','dbn-all','Mark all as read');all.type='button';all.onclick=function(){items.forEach(function(n){read.add(n.id)});saveRead();badge();render()};
 var list=elem('div','dbn-list');dialog.append(head,settings,all,list);document.body.append(dialog);
 button.onclick=function(){render();dialog.showModal();refresh()};dialog.addEventListener('close',function(){button.focus({preventScroll:true})});
 badge();refresh();
}
mount();if(!panel){var obs=new MutationObserver(function(){mount();if(panel)obs.disconnect()});obs.observe(document.documentElement,{childList:true,subtree:true})}
window.addEventListener('storage',refresh);window.addEventListener('online',function(){nextAttempt=0;refresh()});document.addEventListener('visibilitychange',function(){if(!document.hidden)refresh()});setInterval(function(){if(!document.hidden)refresh()},60000);
})();