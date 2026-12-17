/* Home presentation. All service actions delegate to the existing service tiles. */
(function(){
'use strict';
var paths={
 car:'<path d="M3 13l2-5 2-2h10l2 2 2 5v5h-2v-2H5v2H3z"/><path d="M3 12h18M7 12l1-4h8l1 4"/><path d="M6 14h2m8 0h2"/>',
 store:'<path d="M4 9l2-5h12l2 5M4 9v2a3 3 0 0 0 5 2 3 3 0 0 0 6 0 3 3 0 0 0 5-2V9H4z"/><path d="M6 14v6h12v-6m-8 6v-5h4v5"/>',
 insurance:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/><path d="M8.5 11.5l2.5 2.5 4.5-5"/>',
 flights:'<path d="M22 3L9 16m13-13-5 18-4-8-8-4z"/><path d="M9 16l-2 5 5-3"/>',
 travel:'<path d="M4 21V5l9-3v19M13 8h7v13M2 21h20M7 8h2m-2 4h2m-2 4h2m7-4h2m-2 4h2"/>',
 govt:'<path d="M6 2h8l5 5v15H6zM14 2v6h5M9 12h7m-7 4h7"/>',
 loans:'<path d="M3 9l9-6 9 6H3zm2 10h14M3 22h18M6 11v6m6-6v6m6-6v6"/>',
 rail:'<rect x="5" y="3" width="14" height="15" rx="4"/><path d="M5 11h14M8 18l-3 4m11-4 3 4M9 15h.1m6 0h.1"/>',
 repair:'<path d="M14 5a6 6 0 0 0-6 8L3 18l3 3 5-5a6 6 0 0 0 8-6l-4 3-4-4z"/>',
 friends:'<circle cx="9" cy="8" r="3"/><path d="M2 20v-2a7 7 0 0 1 14 0v2m1-15a3 3 0 0 1 0 6m2 3a6 6 0 0 1 3 6"/>',
 jobs:'<rect x="3" y="7" width="18" height="14" rx="3"/><path d="M8 7V4h8v3M3 13h18m-10 0v3h2v-3"/>',
 vahan:'<path d="M3 13l2-5 2-2h10l2 2 2 5v5H3zM3 12h18m-15 6v3m12-3v3"/>',
 wallet:'<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 9h18m-5 4h5v4h-5z"/>',
 mf:'<path d="M3 20h18M5 16l5-5 4 3 7-9m-6 0h6v6"/>',
 join:'<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2 21v-2a6 6 0 0 1 12 0v2m2-7a5 5 0 0 1 6 5v2"/>',
 other:'<path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>'
};
function icon(id){var name=Object.prototype.hasOwnProperty.call(paths,id)?id:'other';if(name==='join')name='friends';return '<img src="/home-3d-v5/'+name+'.webp" width="352" height="352" alt="" loading="lazy" decoding="async">'}

var copy={
 en:{brand:"India's First Super Platform",titles:['Your place, connected.','Shop local, easily.','Protection made simple.'],desc:['Rides, shopping, travel and more. Explore your everyday services in one place.','Discover local stores and order the essentials you need.','Explore insurance options for your family, vehicle and travels.'],cta:['Explore services','Explore marketplace','Explore insurance'],quick:'Quick access',all:'Explore services',next:'Next highlight',prev:'Previous highlight',dots:'Highlight'},
 hi:{brand:"भारत का पहला सुपर प्लेटफ़ॉर्म",titles:['आपकी जगह, आपके साथ।','आसानी से लोकल खरीदें।','सुरक्षा अब आसान।'],desc:['राइड, खरीदारी, यात्रा और रोज़मर्रा की सेवाएँ एक जगह।','आसपास की दुकानों से ज़रूरी सामान चुनें।','परिवार, वाहन और यात्रा के लिए बीमा विकल्प देखें।'],cta:['सेवाएँ देखें','मार्केटप्लेस देखें','बीमा देखें'],quick:'त्वरित पहुँच',all:'सेवाएँ खोजें',next:'अगला',prev:'पिछला',dots:'हाइलाइट'},
 bn:{brand:"ভারতের প্রথম সুপার প্ল্যাটফর্ম",titles:['আপনার জায়গা, সংযুক্ত।','সহজে স্থানীয় কেনাকাটা।','সুরক্ষা এখন সহজ।'],desc:['রাইড, কেনাকাটা ও ভ্রমণসহ দৈনন্দিন পরিষেবা এক জায়গায়।','কাছের দোকান থেকে প্রয়োজনীয় জিনিস কিনুন।','পরিবার, গাড়ি ও ভ্রমণের বীমা দেখুন।'],cta:['পরিষেবা দেখুন','মার্কেটপ্লেস দেখুন','বীমা দেখুন'],quick:'দ্রুত অ্যাক্সেস',all:'পরিষেবা দেখুন',next:'পরবর্তী',prev:'আগের',dots:'হাইলাইট'},
 or:{brand:"ଭାରତର ପ୍ରଥମ ସୁପର ପ୍ଲାଟଫର୍ମ",titles:['ଆପଣଙ୍କ ସ୍ଥାନ, ଆପଣଙ୍କ ସହ।','ସହଜରେ ସ୍ଥାନୀୟ କିଣନ୍ତୁ।','ସୁରକ୍ଷା ଏବେ ସହଜ।'],desc:['ରାଇଡ୍, ସପିଂ ଓ ଯାତ୍ରା ସେବା ଏକ ସ୍ଥାନରେ।','ନିକଟସ୍ଥ ଦୋକାନରୁ ଜିନିଷ କିଣନ୍ତୁ।','ପରିବାର, ଗାଡ଼ି ଓ ଯାତ୍ରା ପାଇଁ ବୀମା ଦେଖନ୍ତୁ।'],cta:['ସେବା ଦେଖନ୍ତୁ','ମାର୍କେଟପ୍ଲେସ','ବୀମା ଦେଖନ୍ତୁ'],quick:'ଶୀଘ୍ର ପ୍ରବେଶ',all:'ସେବା ଦେଖନ୍ତୁ',next:'ପରବର୍ତ୍ତୀ',prev:'ପୂର୍ବ',dots:'ହାଇଲାଇଟ୍'},
 ta:{brand:"இந்தியாவின் முதல் சூப்பர் பிளாட்ஃபார்ம்",titles:['உங்கள் இடம், இணைப்பில்.','உள்ளூரில் எளிதாக வாங்குங்கள்.','பாதுகாப்பு எளிதானது.'],desc:['சவாரி, ஷாப்பிங், பயணம் மற்றும் சேவைகள் ஒரே இடத்தில்.','அருகிலுள்ள கடைகளில் தேவையான பொருட்களை வாங்குங்கள்.','குடும்பம், வாகனம், பயணக் காப்பீட்டை பாருங்கள்.'],cta:['சேவைகள்','மார்க்கெட்பிளேஸ்','காப்பீடு'],quick:'விரைவு அணுகல்',all:'சேவைகளைப் பாருங்கள்',next:'அடுத்து',prev:'முந்தைய',dots:'சிறப்பு'},
 te:{brand:"భారతదేశపు మొదటి సూపర్ ప్లాట్‌ఫామ్",titles:['మీ ప్రాంతం, అనుసంధానం.','స్థానికంగా సులభంగా కొనండి.','రక్షణ ఇప్పుడు సులభం.'],desc:['రైడ్లు, షాపింగ్, ప్రయాణం మరియు సేవలు ఒకే చోట.','దగ్గరలోని దుకాణాల నుంచి అవసరమైనవి కొనండి.','కుటుంబం, వాహనం మరియు ప్రయాణ బీమా చూడండి.'],cta:['సేవలు చూడండి','మార్కెట్‌ప్లేస్','బీమా చూడండి'],quick:'త్వరిత యాక్సెస్',all:'సేవలు చూడండి',next:'తదుపరి',prev:'మునుపటి',dots:'హైలైట్'}
};
var extraCopy={"en":[["Car and bike bookings.","Book local rides, outstation trips and airport transfers.","Explore cabs"],["Travel from your place.","Discover flights, hotels and holiday packages.","Explore travel"],["Finance, made clearer.","Explore banking and loan assistance for your needs.","Explore finance"],["Repairs close to home.","Find local technicians for AC and appliance repairs.","Explore repairs"]],"hi":[["हर जगह से राइड।","लोकल राइड, बाहर की यात्रा और एयरपोर्ट ट्रांसफर देखें।","कैब देखें"],["अपनी जगह से यात्रा।","फ्लाइट, होटल और छुट्टियों के पैकेज देखें।","यात्रा देखें"],["वित्तीय सेवाएँ आसान।","बैंकिंग और लोन सहायता देखें।","वित्त देखें"],["घर के पास सहायता।","मरम्मत और स्थानीय सेवाओं की सहायता देखें।","मरम्मत देखें"]],"bn":[["যেকোনো জায়গা থেকে রাইড।","লোকাল রাইড, দূরের ভ্রমণ ও বিমানবন্দর ট্রান্সফার দেখুন।","ক্যাব দেখুন"],["আপনার জায়গা থেকে ভ্রমণ।","ফ্লাইট, হোটেল ও ছুটির প্যাকেজ দেখুন।","ভ্রমণ দেখুন"],["আর্থিক সেবা সহজে।","ব্যাংকিং ও ঋণের সহায়তা দেখুন।","অর্থসেবা দেখুন"],["বাড়ির কাছে সাহায্য।","মেরামত ও স্থানীয় পরিষেবার সহায়তা দেখুন।","মেরামত দেখুন"]],"or":[["ଯେକୌଣସି ସ୍ଥାନରୁ ରାଇଡ୍।","ସ୍ଥାନୀୟ ରାଇଡ୍, ବାହାର ଯାତ୍ରା ଓ ବିମାନବନ୍ଦର ସେବା ଦେଖନ୍ତୁ।","କ୍ୟାବ୍ ଦେଖନ୍ତୁ"],["ଆପଣଙ୍କ ସ୍ଥାନରୁ ଯାତ୍ରା।","ଫ୍ଲାଇଟ୍, ହୋଟେଲ ଓ ପ୍ୟାକେଜ୍ ଦେଖନ୍ତୁ।","ଯାତ୍ରା ଦେଖନ୍ତୁ"],["ଆର୍ଥିକ ସେବା ସହଜ।","ବ୍ୟାଙ୍କ ଓ ଋଣ ସହାୟତା ଦେଖନ୍ତୁ।","ଆର୍ଥିକ ସେବା"],["ଘର ପାଖରେ ସହାୟତା।","ମରାମତି ଓ ସ୍ଥାନୀୟ ସେବା ଦେଖନ୍ତୁ।","ମରାମତି ଦେଖନ୍ତୁ"]],"ta":[["எங்கிருந்தும் சவாரி.","உள்ளூர் சவாரி, வெளியூர் பயணம் மற்றும் விமான நிலைய சேவைகளைப் பாருங்கள்.","கேப் சேவை"],["உங்கள் இடத்திலிருந்து பயணம்.","விமானங்கள், ஹோட்டல்கள் மற்றும் விடுமுறைத் தொகுப்புகளைப் பாருங்கள்.","பயணம்"],["நிதிச் சேவைகள் எளிதாக.","வங்கி மற்றும் கடன் உதவியைப் பாருங்கள்.","நிதிச் சேவை"],["வீட்டிற்கு அருகில் உதவி.","பழுதுபார்ப்பு மற்றும் உள்ளூர் சேவைகளைப் பாருங்கள்.","பழுதுபார்ப்பு"]],"te":[["ఎక్కడి నుంచైనా రైడ్.","స్థానిక రైడ్లు, దూర ప్రయాణాలు, విమానాశ్రయ సేవలు చూడండి.","క్యాబ్‌లు"],["మీ ప్రాంతం నుంచి ప్రయాణం.","విమానాలు, హోటళ్లు, ప్యాకేజీలు చూడండి.","ప్రయాణం"],["ఆర్థిక సేవలు సులభంగా.","బ్యాంకింగ్, రుణ సహాయం చూడండి.","ఆర్థిక సేవలు"],["ఇంటికి దగ్గరలో సహాయం.","మరమ్మతులు, స్థానిక సేవలు చూడండి.","మరమ్మతులు"]]};
Object.keys(extraCopy).forEach(function(k){extraCopy[k].forEach(function(row){copy[k].titles.push(row[0]);copy[k].desc.push(row[1]);copy[k].cta.push(row[2])})});
var certificateCopy={"en":["Certificates made simpler.","Apply for certificates and explore government document services.","Explore documents"],"hi":["प्रमाणपत्र अब आसान।","प्रमाणपत्र के लिए आवेदन करें और सरकारी दस्तावेज़ सेवाएँ देखें।","दस्तावेज़ देखें"],"bn":["সার্টিফিকেট এখন সহজ।","সার্টিফিকেটের আবেদন করুন এবং সরকারি নথির পরিষেবা দেখুন।","নথি দেখুন"],"or":["ପ୍ରମାଣପତ୍ର ଏବେ ସହଜ।","ପ୍ରମାଣପତ୍ର ପାଇଁ ଆବେଦନ କରନ୍ତୁ ଓ ସରକାରୀ ଦସ୍ତାବିଜ ସେବା ଦେଖନ୍ତୁ।","ଦସ୍ତାବିଜ ଦେଖନ୍ତୁ"],"ta":["சான்றிதழ்கள் எளிதாக.","சான்றிதழ்களுக்கு விண்ணப்பித்து அரசு ஆவணச் சேவைகளைப் பாருங்கள்.","ஆவணங்களைப் பாருங்கள்"],"te":["సర్టిఫికెట్లు సులభంగా.","సర్టిఫికెట్లకు దరఖాస్తు చేసి ప్రభుత్వ పత్రాల సేవలను చూడండి.","పత్రాలు చూడండి"]};
Object.keys(certificateCopy).forEach(function(k){var row=certificateCopy[k];copy[k].titles.push(row[0]);copy[k].desc.push(row[1]);copy[k].cta.push(row[2])});
var artworks=['place','market','insurance','cab','travel','finance','local','certificates'];
var artCache={},artRequest=0,carouselTimer=null,paused=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
function loadArt(i){var src='/person-stories-v10/'+artworks[i]+'.webp';if(!artCache[src])artCache[src]=new Promise(function(resolve,reject){var im=new Image();im.onload=function(){resolve(src)};im.onerror=function(){delete artCache[src];reject()};im.src=src});return artCache[src]}
function updateArt(){var img=root.querySelector('.dbh-art img'),i=active,req=++artRequest,src='/person-stories-v10/'+artworks[i]+'.webp';if(img.getAttribute('src')!==src)loadArt(i).then(function(url){if(req!==artRequest||active!==i)return;img.src=url;if(!paused&&!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)&&img.animate)img.animate([{opacity:.55},{opacity:1}],{duration:240})}).catch(function(){});var n=nextAvailable(i,1);if(n!==i&&!(navigator.connection&&navigator.connection.saveData))loadArt(n).catch(function(){})}
function nextAvailable(i,step){for(var n=0;n<artworks.length;n++){i=(i+step+artworks.length)%artworks.length;if(!slideTargets[i]||tile(slideTargets[i]))return i}return 0}
function restartCarousel(){if(carouselTimer)clearInterval(carouselTimer);if(!paused)carouselTimer=setInterval(function(){if(document.hidden||!root||root.matches(':hover')||root.contains(document.activeElement))return;show(nextAvailable(active,1))},10000)}
function syncPause(){var b=root.querySelector('.dbh-pause');b.textContent=paused?'▶':'Ⅱ';b.setAttribute('aria-label',paused?'Play slideshow':'Pause slideshow');b.setAttribute('aria-pressed',paused?'true':'false')}
var quickIds=['car','store','insurance','flights'],slideTargets=['','store','insurance','car','flights','loans','repair','govt'],active=0,root,quick,grid;
function tile(id){return grid&&Array.from(grid.querySelectorAll('button.tile')).find(function(b){return b.classList.contains('service-'+id)})}
function go(id){if(!id){document.getElementById('services').scrollIntoView({behavior:'smooth',block:'start'});return}var b=tile(id);if(b)b.click()}
function lang(){var el=document.getElementById('lang');return copy[el&&el.value]||copy.en}
function decorate(){
 if(!grid)return;
 grid.querySelectorAll('button.tile').forEach(function(b){
  if(b.classList.contains('service-car')){
   var carTitle=b.querySelector('.tileBody b');if(carTitle&&carTitle.textContent!=='Car/Bike Bookings')carTitle.textContent='Car/Bike Bookings';
   if(b.dataset.search&&!b.dataset.dbhBikeSearch){b.dataset.search+=' bike bookings motorcycle scooter';b.dataset.dbhBikeSearch='1'}
  }
  if(b.classList.contains('service-store')){
   var storeDesc=b.querySelector('.tileBody small');
   if(storeDesc&&/digital store/i.test(storeDesc.textContent))storeDesc.textContent=storeDesc.textContent.replace(/digital store/ig,'Medicines & More...');
  }
  var box=b.querySelector('.tileIn');if(!box||box.querySelector('.dbh-icon'))return;
  var id=Object.keys(paths).find(function(k){return b.classList.contains('service-'+k)})||'other';
  var n=document.createElement('span');n.className='dbh-icon dbh-'+id;n.setAttribute('aria-hidden','true');n.innerHTML=icon(id);box.prepend(n);
 });
 refresh();
}
function refresh(){
 if(!root)return;var t=lang();updateArt();syncPause();
 root.querySelector('.dbh-brand').textContent=t.brand;
 root.querySelector('h1').textContent=t.titles[active];
 root.querySelector('.dbh-desc').textContent=t.desc[active];
 var target=slideTargets[active],cta=root.querySelector('.dbh-cta');
 cta.textContent=t.cta[active]+' →';cta.hidden=!!target&&!tile(target);
 root.dataset.slide=String(active);
 root.querySelector('.dbh-prev').setAttribute('aria-label',t.prev);
 root.querySelector('.dbh-next').setAttribute('aria-label',t.next);
 root.querySelectorAll('.dbh-dot').forEach(function(d,i){d.setAttribute('aria-label',t.dots+' '+(i+1));d.setAttribute('aria-current',i===active?'true':'false');d.hidden=!!slideTargets[i]&&!tile(slideTargets[i])});
 quick.querySelector('h2').textContent=t.quick;
 quick.querySelectorAll('button').forEach(function(b){
  var src=tile(b.dataset.service),label=src&&src.querySelector('.tileBody b');b.hidden=!src;
  if(label)b.querySelector('.dbh-quick-label').textContent=label.textContent;
 });
 quick.hidden=!quickIds.some(function(id){return !!tile(id)});
}
function show(n){active=((n%artworks.length)+artworks.length)%artworks.length;refresh();restartCarousel()}
function mount(){
 grid=document.getElementById('grid');var services=document.getElementById('services');
 if(!grid||!services||root||!services.parentNode)return;
 root=document.createElement('section');root.className='dbh-feature';root.setAttribute('aria-label','DBest highlights');
 root.innerHTML='<div class="dbh-feature-copy"><div class="dbh-feature-badges"><div class="dbh-brand"></div><span class="dbh-deals-stamp"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none"><path d="M12 2.5l7.5 3v5.6c0 4.8-3.1 8.4-7.5 10.4-4.4-2-7.5-5.6-7.5-10.4V5.5z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 11.7l2.5 2.5 4.8-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Best Deals Guaranteed</span></span></div><h1></h1><p class="dbh-desc"></p><div class="dbh-feature-actions"><button type="button" class="dbh-cta"></button><div class="dbh-controls"><button type="button" class="dbh-pause"></button><button type="button" class="dbh-prev">‹</button><button type="button" class="dbh-dot" data-slide="0"></button><button type="button" class="dbh-dot" data-slide="1"></button><button type="button" class="dbh-dot" data-slide="2"></button><button type="button" class="dbh-dot" data-slide="3"></button><button type="button" class="dbh-dot" data-slide="4"></button><button type="button" class="dbh-dot" data-slide="5"></button><button type="button" class="dbh-dot" data-slide="6"></button><button type="button" class="dbh-dot" data-slide="7"></button><button type="button" class="dbh-next">›</button></div></div></div><div class="dbh-art" aria-hidden="true"><img src="/person-stories-v10/place.webp" alt="" decoding="async" fetchpriority="high"></div>';
 services.parentNode.insertBefore(root,services);
 quick=document.createElement('section');quick.className='dbh-quick';quick.innerHTML='<h2></h2><div class="dbh-quick-row">'+quickIds.map(function(id){return '<button type="button" data-service="'+id+'"><span class="dbh-icon dbh-'+id+'">'+icon(id)+'</span><span class="dbh-quick-label"></span><span class="dbh-arrow" aria-hidden="true">↗</span></button>'}).join('')+'</div>';
 services.parentNode.insertBefore(quick,services);
 root.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;if(b.classList.contains('dbh-cta'))go(slideTargets[active]);else if(b.classList.contains('dbh-pause')){paused=!paused;syncPause();restartCarousel()}else if(b.classList.contains('dbh-prev'))show(nextAvailable(active,-1));else if(b.classList.contains('dbh-next'))show(nextAvailable(active,1));else if(b.dataset.slide!==undefined)show(Number(b.dataset.slide))});
 quick.addEventListener('click',function(e){var b=e.target.closest('button[data-service]');if(b)go(b.dataset.service)});
 var select=document.getElementById('lang');if(select)select.addEventListener('change',function(){setTimeout(refresh,0)});
 new MutationObserver(decorate).observe(grid,{childList:true});
 document.body.classList.add('dbh-home-ready');decorate();restartCarousel();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();