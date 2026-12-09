(function(){
'use strict';
const FLOAT_ID='dbestVaahakFloat';
const STYLE_ID='dbest-vaahak-floating-button-hide-style';
function removeFloatingButton(){const b=document.getElementById(FLOAT_ID);if(b)b.remove()}
function install(){if(!document.documentElement)return;removeFloatingButton();if(!document.getElementById(STYLE_ID)){const s=document.createElement('style');s.id=STYLE_ID;s.textContent='#'+FLOAT_ID+'{display:none!important;visibility:hidden!important;pointer-events:none!important}';(document.head||document.documentElement).appendChild(s)}new MutationObserver(removeFloatingButton).observe(document.documentElement,{childList:true,subtree:true});window.addEventListener('pageshow',removeFloatingButton);window.addEventListener('popstate',removeFloatingButton);window.addEventListener('hashchange',removeFloatingButton)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();
