(function () {
  "use strict";
  var role = "customer", authenticatedContext = null;
  var waiting = false, history = [], modelEligible = false, shoppingItems = new Map(), liveItems = new Map(), lastOffers = [], cartView = null;
  var roleLabels = {customer:"for Customers",partner:"for Partners",owner:"for Owners"};
  var samples = {
    customer:["Live electronics: iPhone","Live medicine: Crocin","Search products: rice","Try sample shopping cart","Find hotels in Puri","How can I book a cab?","Mutual funds: Start a SIP","Explain DBest membership"],
    partner:["Show assigned jobs","How do vendor orders work?","Explain my payout status"],
    owner:["Give an operations overview","Check outreach health","What is needed before launch?"]
  };
  var welcomes = {
    customer:"Namaste! I'm AI Saathi, your DBest customer assistant demo. I can explain how hotel search, cabs, membership and support would work. Actual pilot catalogue searches are available; bookings and checkout remain disabled.",
    partner:"Welcome to the partner workspace demo. I can illustrate job updates, marketplace order flow and partner guidance. No real partner account, earnings or assignments are accessible here.",
    owner:"Welcome to the owner workspace demo. I can explain operational dashboards, launch controls and outreach monitoring. This preview has no access to actual DBest reports, credentials, customers or production controls."
  };
  var conversation=document.getElementById("conversation");
  var suggestions=document.getElementById("suggestions");
  var form=document.getElementById("chatForm");
  var input=document.getElementById("message");
  var send=document.getElementById("send");
  var reset=document.getElementById("reset");
  var workspace=document.getElementById("assistantWorkspace"),launcher=document.getElementById("saathiLauncher"),closeAssistant=document.getElementById("closeAssistant");
  function setAssistantOpen(open){if(!workspace||!launcher)return;workspace.hidden=!open;launcher.setAttribute("aria-expanded",String(open));launcher.setAttribute("aria-label",open?"Close AI Saathi":"Open AI Saathi");if(open&&input)window.setTimeout(function(){input.focus();},0);if(!open&&launcher)launcher.focus();}
  if(launcher)launcher.addEventListener("click",function(){setAssistantOpen(launcher.getAttribute("aria-expanded")!=="true");});
  if(closeAssistant)closeAssistant.addEventListener("click",function(){setAssistantOpen(false);});
  document.addEventListener("keydown",function(event){if(event.key==="Escape"&&workspace&&!workspace.hidden)setAssistantOpen(false);});
  function tokenValue(key,store){try{return (store||localStorage).getItem(key)||"";}catch(_){return "";}}
  function platformSession(){
    var activeRole="";try{activeRole=String(window.session?.role||"").toLowerCase();}catch(_){}
    var owner="";try{owner=window.DBEST_OWNER_AUTH_BRIDGE?.getOwnerToken?.()||tokenValue("dbest_owner_session_token",sessionStorage);}catch(_){}
    if(activeRole==="owner"&&owner)return {header:"x-dbest-owner-token",token:owner};
    if(["vendor","vaahak","partner","service_partner"].includes(activeRole)){
      if(activeRole==="vaahak"){var vaahak=tokenValue("dbest_vaahak_live_token");if(vaahak)return {header:"x-vaahak-token",token:vaahak};}
      if(activeRole==="vendor"){var vendor=tokenValue("dbest_vendor_live_token");if(vendor)return {header:"x-vendor-token",token:vendor};}
      if(activeRole==="partner"||activeRole==="service_partner"){
        var account=tokenValue("dbest_partner_live_token");if(account)return {header:"x-dbest-partner-token",token:account};
        var vtoken=tokenValue("dbest_vendor_live_token");if(vtoken)return {header:"x-vendor-token",token:vtoken};
        var dtoken=tokenValue("dbest_vaahak_live_token");if(dtoken)return {header:"x-vaahak-token",token:dtoken};
      }
    }
    if(["guest","starter","promoter","prime","leader","member","customer"].includes(activeRole)){
      var member=tokenValue("dbest_member_live_token");if(member)return {header:"x-dbest-member-token",token:member};
    }
    return null;
  }
  async function bindAuthenticatedRole(){
    var session=platformSession();if(!session)return false;
    try{var h={"Content-Type":"application/json"};h[session.header]=session.token;var r=await fetch("/api/session-context",{method:"POST",headers:h,body:JSON.stringify({action:"context"}),cache:"no-store",credentials:"same-origin"}),d=await r.json();if(!r.ok||d.ok!==true||!["customer","partner","owner"].includes(d.role))return false;
      authenticatedContext=d;role=d.role;document.querySelectorAll("[data-role]").forEach(function(b){b.hidden=true;});var heading=document.querySelector(".workspace-heading span");if(heading)heading.textContent="Workspace selected from your verified DBest session";rebuild();if(role==="customer")await loadAccountCart();return true;
    }catch(_){return false;}
  }
  var voiceBar=document.createElement("div"),voiceLang=document.createElement("select"),mic=document.createElement("button"),voiceStatus=document.createElement("p"),audioPlayer=document.createElement("audio"),recognition=null,activeAudio=null,activeAudioUrl="";
  voiceBar.className="voice-controls";
  voiceLang.setAttribute("aria-label","Speech language");
  [["en-IN","English"],["hi-IN","हिन्दी"],["or-IN","ଓଡ଼ିଆ"],["bn-IN","বাংলা"],["ta-IN","தமிழ்"],["te-IN","తెలుగు"]].forEach(function(x){var o=document.createElement("option");o.value=x[0];o.textContent=x[1];voiceLang.appendChild(o);});
  mic.type="button";mic.className="voice-mic";mic.textContent="🎙";mic.setAttribute("aria-label","Speak your question");mic.title="Speak your question";
  voiceStatus.className="voice-status";voiceStatus.setAttribute("role","status");voiceStatus.setAttribute("aria-live","polite");
  audioPlayer.className="voice-audio-player";audioPlayer.controls=true;audioPlayer.preload="metadata";audioPlayer.hidden=true;audioPlayer.setAttribute("aria-label","AI Saathi voice reply");
  var readAloud=document.createElement("input"),readLabel=document.createElement("label");readAloud.type="checkbox";readLabel.className="voice-toggle";readLabel.append(readAloud,document.createTextNode(" Natural voice"));
  voiceBar.append(voiceLang,mic,readLabel,voiceStatus);
  var lastSpoken="",playNatural=document.createElement("button"),replay=document.createElement("button"),stopVoice=document.createElement("button");
  playNatural.type=replay.type=stopVoice.type="button";playNatural.className=replay.className=stopVoice.className="voice-icon-button";playNatural.textContent="▶ Play voice";playNatural.setAttribute("aria-label","Play generated natural voice");playNatural.title="Play natural voice";playNatural.hidden=true;replay.textContent="↻";replay.setAttribute("aria-label","Generate and replay last voice reply");replay.title="Replay last reply";stopVoice.textContent="■";stopVoice.setAttribute("aria-label","Stop speaking");stopVoice.title="Stop speaking";
  voiceBar.insertBefore(playNatural,voiceStatus);voiceBar.insertBefore(replay,voiceStatus);voiceBar.insertBefore(stopVoice,voiceStatus);voiceBar.insertBefore(audioPlayer,voiceStatus);
  function stopPlayback(){if(activeAudio){activeAudio.pause();try{activeAudio.currentTime=0;}catch(_){}activeAudio=null;}if(activeAudioUrl){URL.revokeObjectURL(activeAudioUrl);activeAudioUrl="";}audioPlayer.pause();audioPlayer.removeAttribute("src");audioPlayer.hidden=true;audioPlayer.load();if(window.speechSynthesis)window.speechSynthesis.cancel();}
  stopVoice.onclick=function(){stopPlayback();playNatural.hidden=true;voiceStatus.textContent="Speech stopped.";};
  playNatural.onclick=function(){if(!activeAudioUrl){speakReply(lastSpoken,true);return;}activeAudio=audioPlayer;voiceStatus.textContent="Playing natural voice…";audioPlayer.play().catch(function(){voiceStatus.textContent="Playback did not start. Tap the play control inside the audio player.";});};
  replay.onclick=function(){if(lastSpoken)speakReply(lastSpoken,true);};
  readAloud.onchange=function(){if(!readAloud.checked)stopVoice.click();};
  function speakWithDevice(text,lang){
    if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){voiceStatus.textContent="Voice playback is unavailable on this device.";return;}
    var voices=window.speechSynthesis.getVoices(),v=voices.find(function(x){return x.lang.toLowerCase()===lang.toLowerCase();})||voices.find(function(x){return x.lang.toLowerCase().split("-")[0]===lang.split("-")[0];});
    var u=new SpeechSynthesisUtterance(String(text).slice(0,1500));u.lang=lang;if(v)u.voice=v;u.rate=0.96;u.pitch=1.02;
    u.onerror=function(e){if(e.error==="canceled"||e.error==="interrupted")return;voiceStatus.textContent="Device voice playback failed.";};
    window.speechSynthesis.speak(u);voiceStatus.textContent="Speaking with device voice…";u.onend=function(){voiceStatus.textContent="Speech finished.";};
  }
  function speakReply(text,manual){
    lastSpoken=String(text||"").slice(0,1500);
    if((!readAloud.checked&&!manual)||recognition||!lastSpoken)return;
    stopPlayback();playNatural.hidden=true;
    var selectedLanguage=voiceLang.value.split("-")[0];
    if(modelEligible&&consent&&consent.checked){
      playNatural.hidden=false;playNatural.disabled=true;playNatural.textContent="Preparing voice…";
      voiceStatus.textContent="Preparing natural voice…";
      var speechController=new AbortController(),speechTimer=window.setTimeout(function(){speechController.abort();},25000);
      fetch("/api/assist",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"speech",role:role,message:lastSpoken,language:selectedLanguage,aiConsent:true}),cache:"no-store",credentials:"same-origin",signal:speechController.signal})
       .then(function(response){if(!response.ok)throw Error("voice_unavailable");return response.blob();})
       .then(function(blob){if(!blob.type||blob.type.indexOf("audio/")!==0)throw Error("invalid_audio");activeAudioUrl=URL.createObjectURL(blob);audioPlayer.src=activeAudioUrl;audioPlayer.hidden=false;audioPlayer.load();activeAudio=audioPlayer;audioPlayer.onplay=function(){voiceStatus.textContent="Speaking with natural AI voice…";};audioPlayer.onended=function(){voiceStatus.textContent="Voice finished. Use the player to replay.";};audioPlayer.onerror=function(){voiceStatus.textContent="Audio could not be decoded. Try another browser or device.";};playNatural.disabled=false;playNatural.textContent="▶ Play voice";voiceStatus.textContent="Voice is ready. Tap Play voice or use the audio player below.";})
       .catch(function(){if(activeAudioUrl){playNatural.disabled=false;playNatural.textContent="▶ Play voice";voiceStatus.textContent="Voice is ready. Use the audio player below.";return;}playNatural.disabled=false;playNatural.textContent="Retry voice";voiceStatus.textContent="Natural voice could not be generated. Tap Retry voice to try again.";})
       .finally(function(){window.clearTimeout(speechTimer);});
      return;
    }
    speakWithDevice(lastSpoken,voiceLang.value);
  }
  form.insertAdjacentElement("beforebegin",voiceBar);
  var SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SpeechRecognition){mic.disabled=true;voiceStatus.textContent="Speech recognition unavailable in this browser. You can still type.";}
  mic.onclick=function(){
    if(waiting)return;
    if(window.speechSynthesis)window.speechSynthesis.cancel();
    if(recognition){recognition.abort();return;}
    if(!window.confirm("Allow speech recognition? Your browser may send audio to its speech service. Review the transcript before sending. Do not speak private or payment details."))return;
    try{var rec=new SpeechRecognition();recognition=rec;rec.lang=voiceLang.value;rec.continuous=false;rec.interimResults=false;rec.maxAlternatives=3;
    rec.onresult=function(e){if(recognition!==rec)return;input.value=String(e.results[0][0].transcript||"").slice(0,500);voiceStatus.textContent="Review your text, then tap Send.";};
    rec.onerror=function(){voiceStatus.textContent="Speech unavailable or permission denied. Try typing.";};
    rec.onend=function(){if(recognition===rec){recognition=null;mic.textContent="🎙 Speak";}};
    rec.start();mic.textContent="Stop listening";voiceStatus.textContent="Listening…";
    }catch(e){recognition=null;mic.textContent="🎙 Speak";voiceStatus.textContent="Speech recognition could not start.";}
  };
  var consentLabel=document.createElement("label");
  consentLabel.className="qa-consent"; consentLabel.hidden=true;
  var consent=document.createElement("input");
  consent.type="checkbox";consent.id="qaModelConsent";
  consentLabel.append(consent,document.createTextNode(" Send test text and voice to Vercel AI Gateway / Fish Audio. Do not include personal, payment, health or account details."));
  form.insertAdjacentElement("afterend",consentLabel);
  fetch("/api/health",{cache:"no-store"}).then(function(r){return r.ok?r.json():null;})
    .then(function(d){modelEligible=Boolean(d&&d.modelCallsAllowed);consentLabel.hidden=!modelEligible;document.querySelector(".outline-badge").textContent=modelEligible?"AI TEST AVAILABLE":"SIMULATION ONLY";})
    .catch(function(){modelEligible=false;});
  function appendMessage(text,from,spoken){
    var row=document.createElement("div");row.className="message "+(from==="user"?"user":"bot");
    if(from!=="user"){var avatar=document.createElement("span");avatar.className="mini-avatar";avatar.textContent="✦";row.appendChild(avatar);}
    var bubble=document.createElement("div");bubble.className="bubble";bubble.textContent=text;bubble.style.whiteSpace="pre-wrap";row.appendChild(bubble);
    conversation.appendChild(row);conversation.scrollTo({top:conversation.scrollHeight,behavior:"smooth"});
    if(from!=="user")speakReply(spoken||text);
  }
  function showShoppingResults(results){
    var panel=document.createElement("div");panel.className="bubble";
    results.forEach(function(p){
      var line=document.createElement("div"),qty=document.createElement("input"),btn=document.createElement("button");
      qty.type="number";qty.min="1";qty.max=String(p.stock);qty.value="1";qty.setAttribute("aria-label","Quantity for "+p.name);qty.style.width="64px";
      btn.type="button";btn.className="quick";btn.textContent="Add "+p.name;
      btn.onclick=function(){if(waiting||role!=="customer"||!panel.isConnected)return;var n=Number(qty.value);if(!Number.isInteger(n)||n<1||n>p.stock){appendMessage("Choose a valid stock quantity.","bot");return;}shoppingItems.set(JSON.stringify([p.vendor_id,p.id]),{query:p.name,id:p.id,vendor_id:p.vendor_id,quantity:n});appendMessage("Sample cart updated: "+p.name+" × "+n,"bot");};
      line.append(qty,btn);panel.appendChild(line);
    });
    var view=document.createElement("button");view.type="button";view.className="quick";view.textContent="View sample cart";view.onclick=function(){if(!waiting&&panel.isConnected){input.value="View sample cart";sendMessage();}};panel.appendChild(view);conversation.appendChild(panel);conversation.scrollTop=conversation.scrollHeight;
  }
  function cartRows(){return Array.from(liveItems.values()).map(function(x){return {product:{id:x.product.id,vendor_id:x.product.vendor_id,name:x.product.name,market_type:x.product.market_type,vendor_name:x.product.vendor_name,image_url:x.product.image_url,stock:x.product.stock},quantity:x.quantity};});}
  function savePreviewCart(){try{if(role==="customer")localStorage.setItem("dbest-ai-preview-cart-v1",JSON.stringify(cartRows()));}catch(e){}var session=platformSession();if(role==="customer"&&authenticatedContext?.role==="customer"&&session?.header==="x-dbest-member-token")fetch("/api/member-cart",{method:"POST",headers:{"Content-Type":"application/json","x-dbest-member-token":session.token},body:JSON.stringify({action:"replace",items:cartRows()}),cache:"no-store",credentials:"same-origin"}).then(function(r){if(!r.ok)throw Error("cart_save_failed");return r.json();}).catch(function(){appendMessage("Cart saved on this device; account sync is temporarily unavailable.","bot");});}
  async function loadAccountCart(){var session=platformSession();if(!session||session.header!=="x-dbest-member-token")return;try{var r=await fetch("/api/member-cart",{method:"POST",headers:{"Content-Type":"application/json","x-dbest-member-token":session.token},body:JSON.stringify({action:"get"}),cache:"no-store",credentials:"same-origin"}),d=await r.json();if(!r.ok||d.ok!==true||!Array.isArray(d.items))throw Error("cart_load_failed");liveItems.clear();d.items.slice(0,10).forEach(function(x){var p=x?.product;if(p&&typeof p.id==="string"&&typeof p.vendor_id==="string"&&typeof p.name==="string"&&["electronics","medicine","grocery","restaurant"].includes(p.market_type)&&Number.isSafeInteger(x.quantity)&&x.quantity>0&&x.quantity<=100)liveItems.set(JSON.stringify([p.vendor_id,p.id]),x);});localStorage.setItem("dbest-ai-preview-cart-v1",JSON.stringify(cartRows()));if(cartView)cartView.textContent="View saved account cart ("+liveItems.size+")";}catch(_){appendMessage("Could not sync your account cart. Your device cart is still available.","bot");}}
  function restorePreviewCart(){try{var rows=JSON.parse(localStorage.getItem("dbest-ai-preview-cart-v1")||"[]");if(!Array.isArray(rows))return;rows.slice(0,10).forEach(function(x){var p=x?.product;if(p&&typeof p.id==="string"&&typeof p.vendor_id==="string"&&typeof p.name==="string"&&["electronics","medicine","grocery","restaurant"].includes(p.market_type)&&Number.isSafeInteger(x.quantity)&&x.quantity>0&&x.quantity<=10000)liveItems.set(JSON.stringify([p.vendor_id,p.id]),x);});}catch(e){}}
  function installCartView(){if(cartView&&cartView.isConnected)return;
        var view=document.createElement("button");view.type="button";view.className="quick";view.textContent="View saved preview cart";view.onclick=async function(){if(waiting||role!=="customer"||!view.isConnected)return;var items=Array.from(liveItems.values());if(!items.length)return appendMessage("Preview cart is empty.","bot");waiting=true;send.disabled=true;view.disabled=true;try{var loc=await new Promise(function(resolve,reject){navigator.geolocation.getCurrentPosition(resolve,reject,{timeout:25000,maximumAge:60000});});var r=await fetch("/api/live-cart",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({lat:loc.coords.latitude,lng:loc.coords.longitude,items:items.map(function(x){return {id:x.product.id,vendor_id:x.product.vendor_id,name:x.product.name,market_type:x.product.market_type,quantity:x.quantity};})})});var d=await r.json();if(!r.ok||d.orderable!==false||d.paymentEnabled!==false||!Array.isArray(d.items))throw Error(d.error||"invalid_cart");appendMessage("SERVER-REVALIDATED PREVIEW CART\n"+d.items.map(function(x){return x.name+" × "+x.quantity+" — "+x.vendor_name+" — ₹"+(x.line_paise/100).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});}).join("\n")+"\nSubtotal ₹"+(d.subtotal_paise/100).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2})+"\n"+(d.deliveryQuote?.rows||[]).map(function(g){return g.vendorName+" delivery charge ₹"+Number(g.fee).toFixed(2)+" · "+g.distanceKm+" km · current rule";}).join("\n")+"\nCurrent delivery total ₹"+Number(d.deliveryQuote?.total||0).toFixed(2)+"\nTax, prescription approval, checkout and payment remain disabled."+(d.prescriptionReviewPending?" Medicine eligibility review pending.":""),"bot");}catch(e){appendMessage("Cart could not be revalidated. Refresh product availability and confirm delivery rules are reachable.","bot");}finally{waiting=false;send.disabled=false;view.disabled=false;}};cartView=view;conversation.appendChild(view);conversation.scrollTop=conversation.scrollHeight;
  }
  function rebuild(){
    if(window.speechSynthesis)window.speechSynthesis.cancel();
    if(recognition){recognition.abort();recognition=null;mic.textContent="🎙 Speak";}
    shoppingItems.clear(); liveItems.clear();lastOffers=[];cartView=null;lastSpoken="";
    history=[];
    conversation.replaceChildren();
    document.getElementById("roleLabel").textContent=roleLabels[role];
    document.querySelectorAll("[data-role]").forEach(function(button){
      var active=button.dataset.role===role;button.classList.toggle("active",active);button.setAttribute("aria-pressed",String(active));
    });
    suggestions.replaceChildren();
    samples[role].forEach(function(prompt){
      var btn=document.createElement("button");btn.type="button";btn.className="quick";btn.textContent=prompt;
      btn.addEventListener("click",function(){input.value=prompt;sendMessage();});suggestions.appendChild(btn);
    });
    appendMessage(welcomes[role],"bot");if(role==="customer"){restorePreviewCart();installCartView();}
  }
  async function sendMessage(){
    if(waiting)return;
    var message=input.value.trim();
    if(!message)return;
    if(message.length>500){appendMessage("Message too long; please shorten it to 500 characters.","bot");return;}
    var trackIntent=/\b(where is|track|tracking|status of)\s+(?:my\s+)?order\b|\bmy order status\b|ମୋ ଅର୍ଡର କେଉଁଠି|আমার অর্ডার কোথায়|என் ஆர்டர் எங்கே|నా ఆర్డర్ ఎక్కడ|मेरा ऑर्डर कहाँ/iu.test(message);
    if(role==="customer"&&trackIntent){
      input.value="";appendMessage(message,"user");var current=platformSession();
      if(!current||current.header!=="x-dbest-member-token"){appendMessage("Sign in to your DBest customer account to track an order.","bot");return;}
      waiting=true;send.disabled=true;
      try{
        var trackMatch=message.match(/\b(?:order|ऑर्डर)\s+([A-Za-z0-9_-]{4,80})\b/i),headers={"Content-Type":"application/json"};headers[current.header]=current.token;
        var r=await fetch("/api/order-tracking",{method:"POST",headers,body:JSON.stringify({action:"track",orderId:trackMatch?.[1]||undefined}),cache:"no-store",credentials:"same-origin"}),d=await r.json();
        if(!r.ok||d.ok!==true)throw Error(d.error||"tracking_unavailable");
        var statuses={
          placed:{"en-IN":"Order placed","hi-IN":"ऑर्डर दर्ज हो गया","or-IN":"ଅର୍ଡର ଦିଆଯାଇଛି","bn-IN":"অর্ডার করা হয়েছে","ta-IN":"ஆர்டர் பதிவு செய்யப்பட்டது","te-IN":"ఆర్డర్ నమోదు చేయబడింది"},
          accepted:{"en-IN":"Vendor accepted the order","hi-IN":"विक्रेता ने ऑर्डर स्वीकार किया","or-IN":"ବିକ୍ରେତା ଅର୍ଡର ଗ୍ରହଣ କରିଛନ୍ତି","bn-IN":"বিক্রেতা অর্ডার গ্রহণ করেছেন","ta-IN":"விற்பனையாளர் ஆர்டரை ஏற்றுக்கொண்டார்","te-IN":"విక్రేత ఆర్డర్‌ను అంగీకరించారు"},
          preparing:{"en-IN":"Vendor is preparing the order","hi-IN":"विक्रेता ऑर्डर तैयार कर रहा है","or-IN":"ବିକ୍ରେତା ଅର୍ଡର ପ୍ରସ୍ତୁତ କରୁଛନ୍ତି","bn-IN":"বিক্রেতা অর্ডার প্রস্তুত করছেন","ta-IN":"விற்பனையாளர் ஆர்டரைத் தயாரிக்கிறார்","te-IN":"విక్రేత ఆర్డర్ సిద్ధం చేస్తున్నారు"},
          ready_for_pickup:{"en-IN":"Order is ready for pickup","hi-IN":"ऑर्डर लेने के लिए तैयार है","or-IN":"ଅର୍ଡର ନେବା ପାଇଁ ପ୍ରସ୍ତୁତ","bn-IN":"অর্ডারটি সংগ্রহের জন্য প্রস্তুত","ta-IN":"ஆர்டர் எடுத்துச் செல்லத் தயாராக உள்ளது","te-IN":"ఆర్డర్ తీసుకెళ్లడానికి సిద్ధంగా ఉంది"},
          vaahak_assigned:{"en-IN":"A Vaahak has been assigned","hi-IN":"वैहक नियुक्त किया गया है","or-IN":"ବାହକ ନିଯୁକ୍ତ ହୋଇଛନ୍ତି","bn-IN":"একজন বাহক নিয়োগ করা হয়েছে","ta-IN":"வாகாக் நியமிக்கப்பட்டுள்ளார்","te-IN":"వాహక్ కేటాయించబడ్డారు"},
          out_for_delivery:{"en-IN":"Order is out for delivery","hi-IN":"ऑर्डर डिलीवरी के लिए निकल चुका है","or-IN":"ଅର୍ଡର ଡେଲିଭରି ପାଇଁ ବାହାରିଛି","bn-IN":"অর্ডারটি ডেলিভারির পথে","ta-IN":"ஆர்டர் விநியோகத்திற்கு புறப்பட்டுள்ளது","te-IN":"ఆర్డర్ డెలివరీకి బయలుదేరింది"},
          delivered:{"en-IN":"Order has been delivered","hi-IN":"ऑर्डर डिलीवर हो गया है","or-IN":"ଅର୍ଡର ଡେଲିଭରି ହୋଇଛି","bn-IN":"অর্ডার ডেলিভারি হয়েছে","ta-IN":"ஆர்டர் வழங்கப்பட்டது","te-IN":"ఆర్డర్ డెలివరీ చేయబడింది"},
          cancelled:{"en-IN":"Order was cancelled","hi-IN":"ऑर्डर रद्द किया गया","or-IN":"ଅର୍ଡର ବାତିଲ୍ ହୋଇଛି","bn-IN":"অর্ডার বাতিল করা হয়েছে","ta-IN":"ஆர்டர் ரத்து செய்யப்பட்டது","te-IN":"ఆర్డర్ రద్దు చేయబడింది"}
        };
        var phrase=statuses[d.statusCode]?.[voiceLang.value]||statuses.placed[voiceLang.value]||statuses.placed["en-IN"],reply=phrase+". "+(voiceLang.value==="hi-IN"?"विक्रेता: ":voiceLang.value==="or-IN"?"ବିକ୍ରେତା: ":voiceLang.value==="bn-IN"?"বিক্রেতা: ":voiceLang.value==="ta-IN"?"விற்பனையாளர்: ":voiceLang.value==="te-IN"?"విక్రేత: ":"Vendor: ")+d.vendorName+". Order reference: "+d.orderId+(d.vaahakName?". Vaahak: "+d.vaahakName:"");appendMessage(reply,"bot",reply);
      }catch(e){appendMessage(e.message==="member_session_invalid"?"Your DBest customer session has expired. Sign in again to track orders.":e.message==="customer_role_required"?"Only the signed-in customer can track their orders.":"Order tracking is temporarily unavailable.","bot");}
      finally{waiting=false;send.disabled=false;input.focus();}return;
    }
    var targeted=null;
    if(role==="customer"){
      var cmd=message.trim().replace(/[.!?]+$/,"").replace(/\b(?:i\s+phone|eye\s+phone|apple\s+phone)\b/gi,"iPhone").replace(/\bone twenty[- ]eight\b/gi,"128").replace(/\btwo fifty[- ]six\b/gi,"256").replace(/\bfive twelve\b/gi,"512").replace(/^(add|remove)\s+(one|two|three|four|five)\b/i,function(_,a,b){return a+" "+({one:1,two:2,three:3,four:4,five:5})[b.toLowerCase()];}).replace(/^(.+?)\s+(?:कार्ट में जोड़ो|कार्ट में डालो)$/u,"add $1").replace(/^(.+?)\s+(?:हटाओ|निकालो)$/u,"remove $1").replace(/^(?:मेरा कार्ट दिखाओ|कार्ट दिखाओ|कार्ट का कुल बताओ)$/u,"show my cart").replace(/आई\s*फोन/gu,"iPhone").replace(/क्रोसिन/gu,"Crocin"), match=cmd.match(/^(add|remove)\s+(?:(\d+)\s+)?(.+?)(?:\s+(?:to|from)\s+(?:my |the )?cart)?$/i);
      if(/^(?:show |view )?(?:my |the )?cart$|^(?:what is |tell me )?(?:my )?cart total$/i.test(cmd)){
        input.value="";appendMessage(message,"user");if(cartView&&cartView.isConnected)cartView.click();else appendMessage("Your preview cart is empty.","bot");return;
      }
      if(/^(?:proceed to |go to )?checkout$/i.test(cmd)){input.value="";appendMessage(message,"user");appendMessage("Checkout and payment are disabled in this preview.","bot");return;}
      var cheapest=cmd.match(/^(add|at|show(?: me)?|find|what is)\s+(?:the\s+)?cheapest\s+(iphone|crocin|dolo)(?:\s+from\s+([\p{L}\p{N} .&-]+))?$/iu);
      if(!cheapest&&/\b(?:cheapest|lowest[- ]priced?|lowest price|least expensive)\b/i.test(cmd)&&! /\b(?:remove|delete|prescription|dosage|dose|take|side effects)\b/i.test(cmd)){var product=cmd.match(/\b(iphone|crocin|dolo)s?\b/i);if(product){var vendor=cmd.match(/\b(smart\s+telecom|parwati\s+medical)\b/i);if(/\bfrom\b/i.test(cmd)&&!vendor){input.value="";appendMessage(message,"user");appendMessage("Please specify the exact vendor name before I search.","bot");return;}cheapest=[cmd,"show",product[1],vendor?.[1]];}}
      if(!cheapest&&!/\b(?:remove|delete|prescription|dosage|dose|take|side effects|treatment|hotel|flight|cab|insurance|mutual fund)\b/i.test(cmd)){
        var broad=cmd.match(/^(add|at|show(?: me)?|find|what is|search for)\s+(?:the\s+)?(?:cheapest|lowest[- ]priced|least expensive)\s+([\p{L}\p{N} .&-]{1,120}?)(?:\s+from\s+([\p{L}\p{N} .&-]{1,120}))?$/iu);
        if(broad)cheapest=broad;
      }
      if(cheapest){targeted={query:cheapest[2],marketType:/^iphone$/i.test(cheapest[2])?"electronics":/^(crocin|dolo)$/i.test(cheapest[2])?"medicine":"all",vendor:cheapest[3]?.trim().toLowerCase(),confirm: /^(add|at)$/i.test(cheapest[1])};match=null;}
      if(match){
        input.value="";appendMessage(message,"user");var adding=match[1].toLowerCase()==="add",n=Number(match[2]||1),term=match[3].toLowerCase().replace(/^the\s+/,"").replace(/\b(\d+)\s+gb\b/g,"$1gb").trim();
        var pool=adding?lastOffers:Array.from(liveItems.values()).map(function(x){return x.product;});
        var found=pool.filter(function(p){var name=p.name.toLowerCase().replace(/\b(\d+)\s+gb\b/g,"$1gb");return term.split(/\s+/).every(function(t){return name.includes(t);});});
        var ordinal=term.match(/^(?:the )?(first|second|third|fourth|last)(?: one| item)?$/);if(ordinal){var idx=ordinal[1]==="last"?pool.length-1:({first:0,second:1,third:2,fourth:3})[ordinal[1]];found=pool[idx]?[pool[idx]]:[];}
        if(adding&&/^(?:the )?cheapest(?: iphone)?$/.test(term)&&pool.length){var eligible=pool.filter(function(p){return !term.includes("iphone")||/iphone/i.test(p.name);});found=eligible.sort(function(a,b){return a.price-b.price;}).slice(0,1);}
        if(found.length!==1){appendMessage(found.length?"Please specify one product: "+found.map(function(p){return p.name+" from "+p.vendor_name;}).join("; "):"No matching product in "+(adding?"the latest results. Search first.":"your cart."),"bot");return;}
        var p=found[0],key=JSON.stringify([p.vendor_id,p.id]);
        if(adding){if(!Number.isSafeInteger(n)||n<1||n>p.stock){appendMessage("Requested quantity exceeds available stock or is invalid.","bot");return;}if(!liveItems.has(key)&&liveItems.size>=10){appendMessage("Preview cart supports up to ten different offers.","bot");return;}liveItems.set(key,{product:p,quantity:n});savePreviewCart();appendMessage("Preview cart updated: "+n+" × "+p.name+" from "+p.vendor_name+". Quantity set to "+n+".","bot");}
        else{liveItems.delete(key);savePreviewCart();appendMessage("Removed "+p.name+" from your preview cart.","bot");}return;
      }
    }
    var intent=null;if(role==="customer"){try{intent=(await import("./lib/shopping-intent.mjs")).shoppingIntent(cmd);}catch(e){}}
    if(targeted)intent={action:"search",query:targeted.query,marketType:targeted.marketType};
    if(role==="customer" && ( /^Live (electronics|medicine):/i.test(message)||intent?.action==="search")){
      var marketType=intent?.action==="search"?intent.marketType:message.match(/^Live (electronics|medicine):/i)[1].toLowerCase(),query=intent?.action==="search"?intent.query:message.slice(message.indexOf(":")+1).trim();
      if(!query){appendMessage("Enter a product name.","bot");return;}
      if(!navigator.geolocation){appendMessage("Location is required for actual vendor discovery.","bot");return;}
      input.value="";appendMessage(message,"user");waiting=true;send.disabled=true;lastOffers=[];
      try{
        var pos=await new Promise(function(resolve,reject){navigator.geolocation.getCurrentPosition(resolve,function(e){reject(Error("location_"+e.code));},{timeout:25000,maximumAge:60000,enableHighAccuracy:false});});
        var r=await fetch("/api/live-catalogue",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query:query,marketType:marketType,lat:pos.coords.latitude,lng:pos.coords.longitude,sort:targeted?"price":"distance",vendor:targeted?.vendor}),cache:"no-store",credentials:"same-origin"});
        var d=await r.json();if(!r.ok||d.mode!=="live-read-only-preview"||d.orderable!==false)throw Error(d.error||"catalogue");
        if(targeted){d.results=d.results.filter(function(p){return p.stock>0&&(!targeted.vendor||String(p.vendor_name).trim().toLowerCase()===targeted.vendor);}).sort(function(a,b){return a.price-b.price;}).slice(0,1);}
        lastOffers=d.results.slice();
        if(targeted?.confirm&&d.results.length)appendMessage("Cheapest matching eligible offer found. Confirm by tapping Add to preview cart or saying Add the first one.","bot");
        var phrases={
"en-IN":["I found {n} matching offers near you. ","No matching offers near you."," at "," rupees, from ",". Choose an option to add to your preview cart. Ordering is disabled."],
"hi-IN":["आपके पास {n} ऑफर मिले। ","आपके पास कोई ऑफर नहीं मिला।"," की कीमत "," रुपये, विक्रेता ","। कार्ट में जोड़ने के लिए विकल्प चुनें। अभी ऑर्डर नहीं कर सकते।"],
"or-IN":["ଆପଣଙ୍କ ନିକଟରେ {n}ଟି ଅଫର ମିଳିଲା। ","କୌଣସି ଅଫର ମିଳିଲା ନାହିଁ।"," ମୂଲ୍ୟ "," ଟଙ୍କା, ବିକ୍ରେତା ","। କାର୍ଟ ପାଇଁ ବାଛନ୍ତୁ। ଅର୍ଡର ବନ୍ଦ ଅଛି।"],
"bn-IN":["আপনার কাছে {n}টি অফার পাওয়া গেছে। ","কোনো অফার পাওয়া যায়নি।"," দাম "," টাকা, বিক্রেতা ","। কার্টে যোগ করতে বেছে নিন। এখন অর্ডার করা যাবে না।"],
"ta-IN":["அருகில் {n} சலுகைகள் கிடைத்தன. ","அருகில் சலுகைகள் இல்லை."," விலை "," ரூபாய், விற்பனையாளர் ",". கார்ட்டில் சேர்க்க தேர்வு செய்யுங்கள். ஆர்டர் செய்ய முடியாது."],
"te-IN":["మీ దగ్గర {n} ఆఫర్లు ఉన్నాయి. ","మీ దగ్గర ఆఫర్లు లేవు."," ధర "," రూపాయలు, విక్రేత ",". కార్ట్ కోసం ఎంచుకోండి. ఆర్డర్ ప్రస్తుతం అందుబాటులో లేదు."]};
        var words=phrases[voiceLang.value]||phrases["en-IN"],spoken=d.results.length?words[0].replace("{n}",String(d.results.length))+d.results.slice(0,4).map(function(p){return p.name+words[2]+Number(p.price).toLocaleString(voiceLang.value,{maximumFractionDigits:2})+words[3]+p.vendor_name;}).join(". ")+words[4]:words[1];
        appendMessage(d.results.length?"Actual catalogue — read-only preview":"No matching eligible products at your location.","bot",spoken);
        d.results.forEach(function(p){
          var card=document.createElement("div");card.className="bubble";card.style.cssText="display:grid;grid-template-columns:80px 1fr;gap:10px;margin:8px 0;width:100%;box-sizing:border-box";
          var photo=document.createElement("div");photo.style.cssText="width:80px;height:90px;display:grid;place-items:center;font-size:12px;text-align:center";photo.textContent="Image unavailable";
          if(p.image_url){var img=document.createElement("img");img.alt=p.name;img.style.cssText="width:80px;height:90px;object-fit:contain";img.onload=function(){photo.replaceChildren(img);};img.onerror=function(){photo.textContent="Image unavailable";};img.src=p.image_url;}
          var details=document.createElement("div"),name=document.createElement("strong"),meta=document.createElement("div"),price=document.createElement("div");
          name.textContent=p.name;meta.textContent=p.vendor_name+" · "+p.distance_km+" km · Stock "+p.stock;
          price.textContent="₹"+p.price.toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2})+(p.mrp?" | MRP ₹"+p.mrp.toLocaleString("en-IN"):"");
          details.append(name,meta,price);
          var qty=document.createElement("input"),add=document.createElement("button");qty.type="number";qty.min="1";qty.max=String(p.stock);qty.value="1";qty.style.width="60px";qty.setAttribute("aria-label","Quantity");add.type="button";add.className="quick";add.textContent="Add to preview cart";
          add.onclick=function(){if(waiting||role!=="customer"||!card.isConnected)return;var n=Number(qty.value);if(!Number.isSafeInteger(n)||n<1||n>p.stock)return appendMessage("Invalid quantity.","bot");var key=JSON.stringify([p.vendor_id,p.id]);if(!liveItems.has(key)&&liveItems.size>=10)return appendMessage("Preview cart supports up to ten different offers.","bot");liveItems.set(key,{product:p,quantity:n});savePreviewCart();appendMessage("Preview cart updated: "+p.name+" × "+n,"bot");};
          details.append(qty,add);card.append(photo,details);conversation.appendChild(card);
        });
        installCartView();
      }catch(e){appendMessage(({"location_1":"Browser denied location access.","location_2":"Device location unavailable. Check GPS.","location_3":"Device location timed out.","catalogue_not_configured":"Actual catalogue access is not configured.","catalogue_search_failed":"Catalogue server request failed.","catalogue":"Catalogue response invalid."})[e.message]||"Catalogue connection failed.","bot");}finally{waiting=false;send.disabled=false;}return;
    }
    if(role==="customer" && message==="View sample cart"){
      if(!shoppingItems.size){appendMessage("Your sample cart is empty.","bot");return;}
      var items=Array.from(shoppingItems.values());input.value="";appendMessage(message,"user");waiting=true;send.disabled=true;
      try{var r=await fetch("/api/shopping-search",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({queries:Array.from(new Set(items.map(function(p){return p.query;}))),selections:items.map(function(p){return {id:p.id,vendor_id:p.vendor_id,quantity:p.quantity};})}),cache:"no-store",credentials:"same-origin"});var d=await r.json();if(!r.ok||d.cart?.orderable!==false||d.cart.paymentEnabled!==false)throw Error("cart");appendMessage("SIMULATION ONLY\n"+d.cart.items.map(function(p){return p.name+" × "+p.quantity+" — "+p.vendor_id+" — ₹"+(p.subtotal_paise/100).toFixed(2);}).join("\n")+"\nSubtotal ₹"+(d.cart.subtotal_paise/100).toFixed(2)+"\nCheckout disabled.","bot");}catch(e){appendMessage("Sample cart unavailable.","bot");}finally{waiting=false;send.disabled=false;}return;
    }
    if(role==="customer" && /^Search products:/i.test(message)){
      var query=message.slice(message.indexOf(":")+1).trim();
      if(!query){appendMessage("Enter a product name after Search products:","bot");return;}
      input.value="";appendMessage(message,"user");waiting=true;send.disabled=true;
      try{
        var r=await fetch("/api/shopping-search",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({queries:[query]}),cache:"no-store",credentials:"same-origin"});
        var d=await r.json();if(!r.ok||d.discovery?.mode!=="synthetic-fixture"||d.discovery.orderable!==false)throw Error("demo");
        appendMessage("SIMULATION ONLY — "+(d.discovery.results.length?d.discovery.results.map(function(p){return p.name+" — "+p.vendor_name+" — ₹"+p.price+" — "+p.distance_km+" km — stock "+p.stock;}).join("\n"):"No matching sample products."),"bot");if(d.discovery.results.length)showShoppingResults(d.discovery.results);
      }catch(e){appendMessage("Sample product search unavailable.","bot");}finally{waiting=false;send.disabled=false;}return;
    }
    if(role==="customer" && message==="Try sample shopping cart"){
      input.value="";appendMessage(message,"user");waiting=true;send.disabled=true;
      try{var r=await fetch("/api/shopping-demo",{cache:"no-store",credentials:"same-origin"});var d=await r.json();if(!r.ok||d.mode!=="synthetic-fixture"||d.orderable!==false)throw Error("demo");
      appendMessage("SIMULATION ONLY — not real offers\n"+d.items.map(function(p){return p.name+" × "+p.quantity+" — "+p.vendor_id+" — ₹"+(p.subtotal_paise/100).toFixed(2);}).join("\n")+"\nSubtotal ₹"+(d.subtotal_paise/100).toFixed(2)+"\nDelivery and checkout unavailable in this demo.","bot");}
      catch(e){appendMessage("Shopping simulation unavailable.","bot");}finally{waiting=false;send.disabled=false;}return;
    }
    if(modelEligible && !consent.checked){consentLabel.scrollIntoView({behavior:"smooth",block:"nearest"});consent.focus();voiceStatus.textContent="Consent is required before sending a test message.";return;}
    input.value="";appendMessage(message,"user");waiting=true;send.disabled=true;
    var requestedRole=role;
    try{
      var response=await fetch("/api/assist",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({role:requestedRole,message:message,history:history.slice(-6),aiConsent:consent.checked}),cache:"no-store",credentials:"same-origin"});
      var data=await response.json();
      if(requestedRole!==role)return;
      var valid=response.ok&&["simulation","model-preview"].includes(data.mode)&&typeof data.reply==="string";
      var errors={response_incomplete:"The AI response was incomplete. Please try a shorter question.",rate_limit_reached_or_unavailable:"Test request limit reached or temporarily unavailable. Please wait and try again.",sensitive_data_not_accepted:"Please do not share private or payment details.",actions_disabled:"Real actions are disabled in this preview.",private_data_access_disabled:"Private account records are not available in this preview."};
      var reply=valid?data.reply:(errors[data.error]||"The isolated test assistant is unavailable. No DBest services were affected.");
      appendMessage(reply,"bot",valid?reply:undefined);
      if(valid){history.push({role:"user",content:message},{role:"assistant",content:reply.slice(0,500)});history=history.slice(-6);}
    }catch(error){if(requestedRole===role)appendMessage("The isolated demo could not respond. No DBest systems were affected.","bot");}
    finally{waiting=false;send.disabled=false;input.focus();}
  }
  document.querySelectorAll("[data-role]").forEach(function(button){button.addEventListener("click",function(){if(waiting)return;role=button.dataset.role;input.value="";consent.checked=false;if(!authenticatedContext)try{localStorage.removeItem("dbest-ai-preview-cart-v1");}catch(e){}rebuild();});});
  form.addEventListener("submit",function(event){event.preventDefault();sendMessage();});
  reset.addEventListener("click",function(){if(!waiting){input.value="";history=[];consent.checked=false;if(!authenticatedContext)try{localStorage.removeItem("dbest-ai-preview-cart-v1");}catch(e){}rebuild();}});
  rebuild();
  bindAuthenticatedRole();
})();
