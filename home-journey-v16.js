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


var copy={"en":{"brand":"India's First Super Platform","journey":"Anything Done With DBest","quick":"Quick access","next":"Next scene","prev":"Previous scene","dots":"Journey scene","titles":["Book a cab","Family travel","Order food & medicines","Book an AC service together","Buy insurance online","Apply for a certificate","Explore banking online","Explore mutual funds","Direct & indirect income"],"desc":["Our journey begins at home with a cab booked through DBest.","The family enjoys a beach holiday at their hotel after booking flights and stay through DBest.","Back home, the couple receives their food and medicine order.","He helps his wife book a local technician to service their AC.","At home, the couple selects and confirms an insurance policy in a few taps.","He applies online and checks the digital certificate status from home. Documents can be downloaded when ready.","Together they compare banking and loan options on their phone.","Compare mutual fund options on your phone. Investments carry market risk.","Share service referrals directly and explore eligible earnings from your team’s activity."],"cta":["Explore cab bookings","Explore travel","Explore marketplace","Explore repairs","Explore insurance","Explore documents","Explore finance","Explore mutual funds","Explore Join N Earn"]},"hi":{"brand":"भारत का पहला सुपर प्लेटफ़ॉर्म","journey":"Anything Done With DBest","quick":"त्वरित पहुँच","next":"अगला दृश्य","prev":"पिछला दृश्य","dots":"यात्रा दृश्य","titles":["कैब बुक करें","परिवार के साथ यात्रा","खाना और दवाइयाँ मँगाएँ","साथ मिलकर AC सेवा बुक करें","ऑनलाइन बीमा खरीदें","प्रमाणपत्र के लिए आवेदन","ऑनलाइन बैंकिंग देखें","म्यूचुअल फंड देखें","प्रत्यक्ष और अप्रत्यक्ष आय"],"desc":["घर से DBest पर कैब बुक करके सफ़र शुरू होता है।","DBest से फ्लाइट और होटल बुक करके परिवार समुद्र किनारे छुट्टियाँ मनाता है।","घर लौटकर दोनों खाना और दवाइयाँ प्राप्त करते हैं।","वे मिलकर स्थानीय तकनीशियन की AC सेवा बुक करते हैं।","दोनों घर से कुछ टैप में बीमा पॉलिसी चुनकर पुष्टि करते हैं।","वे घर से ऑनलाइन आवेदन करके प्रमाणपत्र की स्थिति देखते हैं। तैयार होने पर दस्तावेज़ डाउनलोड कर सकते हैं।","दोनों फ़ोन पर बैंकिंग और लोन विकल्प देखते हैं।","फ़ोन पर म्यूचुअल फंड विकल्प देखें। निवेश में बाज़ार का जोखिम है।","सीधे सेवा रेफ़रल साझा करें और टीम की पात्र गतिविधियों से कमाई के अवसर देखें।"],"cta":["कैब देखें","यात्रा देखें","मार्केटप्लेस देखें","मरम्मत देखें","बीमा देखें","दस्तावेज़ देखें","वित्त देखें","म्यूचुअल फंड देखें","Join N Earn देखें"]},"bn":{"brand":"ভারতের প্রথম সুপার প্ল্যাটফর্ম","journey":"Anything Done With DBest","quick":"দ্রুত অ্যাক্সেস","next":"পরের দৃশ্য","prev":"আগের দৃশ্য","dots":"যাত্রার দৃশ্য","titles":["ক্যাব বুক করুন","পরিবারের ভ্রমণ","খাবার ও ওষুধ আনান","এসি সার্ভিস বুক করুন","অনলাইনে বীমা কিনুন","সার্টিফিকেটের আবেদন","অনলাইন ব্যাংকিং দেখুন","মিউচুয়াল ফান্ড দেখুন","প্রত্যক্ষ ও পরোক্ষ আয়"],"desc":["বাড়ি থেকে DBest-এ ক্যাব বুক করে যাত্রা শুরু।","DBest-এ ফ্লাইট ও হোটেল বুক করে পরিবার সমুদ্রসৈকতে ছুটি কাটায়।","বাড়ি ফিরে দুজনে খাবার ও ওষুধ পান।","দুজন মিলে স্থানীয় টেকনিশিয়ানের সার্ভিস বুক করেন।","বাড়ি থেকে কয়েকটি ট্যাপে তাঁরা বীমা পলিসি বেছে নিশ্চিত করেন।","বাড়ি থেকে অনলাইনে আবেদন করে সার্টিফিকেটের অবস্থা দেখেন। প্রস্তুত হলে ডাউনলোড করা যায়।","দুজন ফোনে ব্যাংকিং ও ঋণের বিকল্প দেখেন।","ফোনে মিউচুয়াল ফান্ডের বিকল্প দেখুন। বিনিয়োগে বাজারের ঝুঁকি আছে।","সরাসরি পরিষেবা রেফার করুন এবং দলের যোগ্য কার্যকলাপ থেকে আয়ের সুযোগ দেখুন।"],"cta":["ক্যাব দেখুন","ভ্রমণ দেখুন","মার্কেটপ্লেস","মেরামত দেখুন","বীমা দেখুন","নথি দেখুন","অর্থসেবা","মিউচুয়াল ফান্ড","Join N Earn দেখুন"]},"or":{"brand":"ଭାରତର ପ୍ରଥମ ସୁପର ପ୍ଲାଟଫର୍ମ","journey":"Anything Done With DBest","quick":"ଶୀଘ୍ର ପ୍ରବେଶ","next":"ପରବର୍ତ୍ତୀ ଦୃଶ୍ୟ","prev":"ପୂର୍ବ ଦୃଶ୍ୟ","dots":"ଯାତ୍ରା ଦୃଶ୍ୟ","titles":["କ୍ୟାବ୍ ବୁକ୍ କରନ୍ତୁ","ପରିବାର ସହ ଯାତ୍ରା","ଖାଦ୍ୟ ଓ ଔଷଧ ମଗାନ୍ତୁ","AC ସେବା ବୁକ୍ କରନ୍ତୁ","ଅନଲାଇନ୍ ବୀମା କିଣନ୍ତୁ","ପ୍ରମାଣପତ୍ର ଆବେଦନ","ଅନଲାଇନ୍ ବ୍ୟାଙ୍କିଂ ଦେଖନ୍ତୁ","ମ୍ୟୁଚୁଆଲ ଫଣ୍ଡ ଦେଖନ୍ତୁ","ପ୍ରତ୍ୟକ୍ଷ ଓ ପରୋକ୍ଷ ଆୟ"],"desc":["ଘରୁ DBest ରେ କ୍ୟାବ୍ ବୁକ୍ କରି ଯାତ୍ରା ଆରମ୍ଭ।","DBest ରେ ଫ୍ଲାଇଟ୍ ଓ ହୋଟେଲ ବୁକ୍ କରି ପରିବାର ସମୁଦ୍ର କୂଳରେ ଛୁଟି କାଟେ।","ଘରେ ଖାଦ୍ୟ ଓ ଔଷଧ ପାଆନ୍ତି।","ଦୁହେଁ ସ୍ଥାନୀୟ AC ସେବା ବୁକ୍ କରନ୍ତି।","ଘରେ କିଛି ଟ୍ୟାପ୍ ରେ ସେମାନେ ବୀମା ପଲିସି ବାଛି ନିଶ୍ଚିତ କରନ୍ତି।","ଘରୁ ଅନଲାଇନ୍ ଆବେଦନ କରି ସ୍ଥିତି ଦେଖନ୍ତି। ପ୍ରସ୍ତୁତ ହେଲେ ଡାଉନଲୋଡ୍ କରନ୍ତି।","ଦୁହେଁ ଫୋନରେ ବ୍ୟାଙ୍କ ଓ ଋଣ ବିକଳ୍ପ ଦେଖନ୍ତି।","ଫୋନରେ ମ୍ୟୁଚୁଆଲ ଫଣ୍ଡ ବିକଳ୍ପ ଦେଖନ୍ତୁ। ନିବେଶରେ ବଜାର ଝୁମ୍ପ ଅଛି।","ସିଧାସଳଖ ସେବା ରେଫର କରନ୍ତୁ ଓ ଦଳର ଯୋଗ୍ୟ କାର୍ଯ୍ୟରୁ ଆୟ ସୁଯୋଗ ଦେଖନ୍ତୁ।"],"cta":["କ୍ୟାବ୍ ଦେଖନ୍ତୁ","ଯାତ୍ରା ଦେଖନ୍ତୁ","ମାର୍କେଟପ୍ଲେସ","ମରାମତି","ବୀମା","ଦସ୍ତାବିଜ","ଆର୍ଥିକ ସେବା","ମ୍ୟୁଚୁଆଲ ଫଣ୍ଡ","Join N Earn ଦେଖନ୍ତୁ"]},"ta":{"brand":"இந்தியாவின் முதல் சூப்பர் பிளாட்ஃபார்ம்","journey":"Anything Done With DBest","quick":"விரைவு அணுகல்","next":"அடுத்த காட்சி","prev":"முந்தைய காட்சி","dots":"பயணக் காட்சி","titles":["கேப் முன்பதிவு","குடும்பப் பயணம்","உணவும் மருந்தும் ஆர்டர்","AC சேவை முன்பதிவு","ஆன்லைனில் காப்பீடு வாங்குங்கள்","சான்றிதழுக்கு விண்ணப்பம்","ஆன்லைன் வங்கி சேவை","மியூச்சுவல் ஃபண்டுகள்","நேரடி மற்றும் மறைமுக வருமானம்"],"desc":["வீட்டிலிருந்து DBest மூலம் கேப் முன்பதிவுடன் பயணம் தொடங்குகிறது.","DBest மூலம் விமானம் மற்றும் ஹோட்டல் முன்பதிவு செய்து குடும்பம் கடற்கரையில் விடுமுறையை ரசிக்கிறது.","வீட்டில் உணவும் மருந்தும் பெறுகிறார்கள்.","இருவரும் உள்ளூர் AC சேவையை முன்பதிவு செய்கிறார்கள்.","வீட்டிலிருந்து சில தட்டல்களில் காப்பீட்டுத் திட்டத்தைத் தேர்ந்து உறுதிசெய்கிறார்கள்.","வீட்டிலிருந்து விண்ணப்பித்து நிலையைப் பார்க்கிறார்கள். தயாரானதும் சான்றிதழைப் பதிவிறக்கலாம்.","இருவரும் தொலைபேசியில் வங்கி மற்றும் கடன் வாய்ப்புகளைப் பார்க்கிறார்கள்.","தொலைபேசியில் மியூச்சுவல் ஃபண்டுகளைப் பாருங்கள். முதலீட்டில் சந்தை அபாயம் உள்ளது.","நேரடியாக சேவைகளைப் பரிந்துரைத்து, குழுவின் தகுதியான செயல்பாடுகளிலிருந்து வருமான வாய்ப்புகளைப் பாருங்கள்."],"cta":["கேப் சேவை","பயணத்தைப் பாருங்கள்","மார்க்கெட்பிளேஸ்","பழுதுபார்ப்பு","காப்பீடு","ஆவணங்கள்","நிதிச் சேவை","மியூச்சுவல் ஃபண்டுகள்","Join N Earn பாருங்கள்"]},"te":{"brand":"భారతదేశపు మొదటి సూపర్ ప్లాట్‌ఫామ్","journey":"Anything Done With DBest","quick":"త్వరిత యాక్సెస్","next":"తదుపరి దృశ్యం","prev":"మునుపటి దృశ్యం","dots":"ప్రయాణ దృశ్యం","titles":["క్యాబ్ బుక్ చేయండి","కుటుంబంతో ప్రయాణం","ఆహారం, మందులు ఆర్డర్","AC సేవ బుక్ చేయండి","ఆన్‌లైన్‌లో బీమా కొనండి","సర్టిఫికెట్‌కు దరఖాస్తు","ఆన్‌లైన్ బ్యాంకింగ్ చూడండి","మ్యూచువల్ ఫండ్లు","ప్రత్యక్ష, పరోక్ష ఆదాయం"],"desc":["ఇంటి నుంచి DBest లో క్యాబ్ బుక్ చేసి ప్రయాణం మొదలు.","DBest లో విమానం, హోటల్ బుక్ చేసి కుటుంబం బీచ్ సెలవులను ఆనందిస్తుంది.","ఇంట్లో ఆహారం, మందులు అందుకుంటారు.","ఇద్దరూ స్థానిక AC సేవ బుక్ చేస్తారు.","ఇంటి నుంచే కొన్ని ట్యాప్‌లతో బీమా పాలసీ ఎంచుకుని నిర్ధారిస్తారు.","ఇంటి నుంచి దరఖాస్తు చేసి స్థితి చూస్తారు. సిద్ధమైనప్పుడు డౌన్‌లోడ్ చేసుకోవచ్చు.","ఇద్దరూ ఫోన్‌లో బ్యాంకింగ్, రుణ ఎంపికలు చూస్తారు.","ఫోన్‌లో మ్యూచువల్ ఫండ్ ఎంపికలు చూడండి. పెట్టుబడికి మార్కెట్ రిస్క్ ఉంటుంది.","సేవలను నేరుగా రిఫర్ చేసి, అర్హత ఉన్న బృంద కార్యకలాపాల నుంచి ఆదాయ అవకాశాలను చూడండి."],"cta":["క్యాబ్‌లు","ప్రయాణం చూడండి","మార్కెట్‌ప్లేస్","మరమ్మతులు","బీమా","పత్రాలు","ఆర్థిక సేవలు","మ్యూచువల్ ఫండ్లు","Join N Earn చూడండి"]}};
var actionDescriptions={"en":["Book a local or outstation cab and choose your pickup and destination.","Book flights and hotels for a family holiday in one place.","Order food, groceries and medicines from local sellers.","Book an AC service or a home repair at your doorstep.","Explore insurance plans and continue to the partner to purchase online.","Apply for certificates online and check your application status.","Explore banking and loan options through our partners.","Explore mutual fund options with our partner. Investments carry market risk.","Share referrals and explore eligible direct and team-based earning opportunities."],"hi":["लोकल या आउटस्टेशन कैब बुक करें और पिकअप व गंतव्य चुनें।","पारिवारिक छुट्टियों के लिए फ्लाइट और होटल बुक करें।","स्थानीय विक्रेताओं से खाना, किराना और दवाइयाँ मँगाएँ।","घर पर AC सर्विस या मरम्मत बुक करें।","बीमा योजनाएँ देखें और ऑनलाइन खरीदने के लिए पार्टनर पर जाएँ।","ऑनलाइन प्रमाणपत्र के लिए आवेदन करें और स्थिति देखें।","पार्टनर के माध्यम से बैंकिंग और लोन विकल्प देखें।","पार्टनर के म्यूचुअल फंड विकल्प देखें। निवेश में बाज़ार का जोखिम है।","रेफ़रल साझा करें और पात्र प्रत्यक्ष व टीम आधारित कमाई के अवसर देखें।"],"bn":["লোকাল বা দূরের ক্যাব বুক করে পিকআপ ও গন্তব্য বেছে নিন।","পারিবারিক ছুটির জন্য ফ্লাইট ও হোটেল বুক করুন।","স্থানীয় বিক্রেতাদের কাছ থেকে খাবার, মুদিপণ্য ও ওষুধ আনান।","বাড়িতে এসি সার্ভিস বা মেরামত বুক করুন।","বীমা পরিকল্পনা দেখে অনলাইনে কিনতে পার্টনারের কাছে যান।","অনলাইনে সার্টিফিকেটের আবেদন করুন ও অবস্থা দেখুন।","পার্টনারের মাধ্যমে ব্যাংকিং ও ঋণের বিকল্প দেখুন।","পার্টনারের মিউচুয়াল ফান্ডের বিকল্প দেখুন। বিনিয়োগে বাজারের ঝুঁকি আছে।","রেফারেল শেয়ার করুন ও যোগ্য সরাসরি এবং দলভিত্তিক আয়ের সুযোগ দেখুন।"],"or":["ଲୋକାଲ୍ ବା ଦୂର ସ୍ଥାନ ପାଇଁ କ୍ୟାବ୍ ବୁକ୍ କରନ୍ତୁ ଓ ଗନ୍ତବ୍ୟ ବାଛନ୍ତୁ।","ପରିବାର ସହ ଛୁଟି ପାଇଁ ଫ୍ଲାଇଟ୍ ଓ ହୋଟେଲ ବୁକ୍ କରନ୍ତୁ।","ସ୍ଥାନୀୟ ବିକ୍ରେତାଙ୍କଠାରୁ ଖାଦ୍ୟ, ଗ୍ରୋସରି ଓ ଔଷଧ ମଗାନ୍ତୁ।","ଘରେ AC ସେବା ବା ମରାମତି ବୁକ୍ କରନ୍ତୁ।","ବୀମା ଯୋଜନା ଦେଖି ଅନଲାଇନ୍ କିଣିବାକୁ ପାର୍ଟନରଙ୍କ ପାଖକୁ ଯାଆନ୍ତୁ।","ଅନଲାଇନ୍ ପ୍ରମାଣପତ୍ର ପାଇଁ ଆବେଦନ କରି ସ୍ଥିତି ଦେଖନ୍ତୁ।","ପାର୍ଟନରଙ୍କ ମାଧ୍ୟମରେ ବ୍ୟାଙ୍କିଂ ଓ ଋଣ ବିକଳ୍ପ ଦେଖନ୍ତୁ।","ପାର୍ଟନରଙ୍କ ମ୍ୟୁଚୁଆଲ୍ ଫଣ୍ଡ ବିକଳ୍ପ ଦେଖନ୍ତୁ। ନିବେଶରେ ବଜାର ଝୁମ୍ପ ଅଛି।","ରେଫରାଲ୍ ସେୟାର କରି ଯୋଗ୍ୟ ସିଧାସଳଖ ଓ ଦଳଭିତ୍ତିକ ଆୟ ସୁଯୋଗ ଦେଖନ୍ତୁ।"],"ta":["உள்ளூர் அல்லது வெளியூர் கேப் முன்பதிவு செய்து இடங்களைத் தேர்ந்தெடுக்கவும்.","குடும்ப விடுமுறைக்கு விமானம் மற்றும் ஹோட்டலை முன்பதிவு செய்யுங்கள்.","உள்ளூர் விற்பனையாளர்களிடமிருந்து உணவு, மளிகை மற்றும் மருந்துகளை ஆர்டர் செய்யுங்கள்.","வீட்டில் ஏசி சேவை அல்லது பழுதுபார்ப்பை முன்பதிவு செய்யுங்கள்.","காப்பீட்டுத் திட்டங்களைப் பார்த்து ஆன்லைனில் வாங்க கூட்டாளரிடம் செல்லுங்கள்.","சான்றிதழுக்கு ஆன்லைனில் விண்ணப்பித்து நிலையைப் பாருங்கள்.","கூட்டாளர்கள் மூலம் வங்கி மற்றும் கடன் விருப்பங்களைப் பாருங்கள்.","கூட்டாளரின் மியூச்சுவல் ஃபண்ட் விருப்பங்களைப் பாருங்கள். முதலீட்டில் சந்தை அபாயம் உண்டு.","பரிந்துரைகளைப் பகிர்ந்து தகுதியான நேரடி மற்றும் குழு வருமான வாய்ப்புகளைப் பாருங்கள்."],"te":["స్థానిక లేదా దూర ప్రయాణానికి క్యాబ్ బుక్ చేసి పికప్, గమ్యాన్ని ఎంచుకోండి.","కుటుంబ సెలవుల కోసం విమానాలు, హోటళ్లు బుక్ చేయండి.","స్థానిక విక్రేతల నుంచి ఆహారం, కిరాణా, మందులు ఆర్డర్ చేయండి.","ఇంట్లో AC సేవ లేదా మరమ్మతు బుక్ చేయండి.","బీమా పథకాలను చూసి ఆన్‌లైన్‌లో కొనడానికి భాగస్వామి వద్దకు వెళ్లండి.","సర్టిఫికెట్లకు ఆన్‌లైన్‌లో దరఖాస్తు చేసి స్థితిని చూడండి.","భాగస్వాముల ద్వారా బ్యాంకింగ్, రుణ ఎంపికలను చూడండి.","భాగస్వామి మ్యూచువల్ ఫండ్ ఎంపికలను చూడండి. పెట్టుబడికి మార్కెట్ రిస్క్ ఉంటుంది.","రిఫరల్స్ పంచుకొని అర్హమైన ప్రత్యక్ష, బృంద ఆదాయ అవకాశాలను చూడండి."]};
Object.keys(actionDescriptions).forEach(function(k){if(copy[k])copy[k].desc=actionDescriptions[k]});
copy.en.titles=["Book a cab","Plan a family holiday","Order food & medicines","Book home repairs","Explore insurance","Apply for certificates","Explore banking & loans","Explore mutual funds","Explore earning opportunities"];
var artworks=['cab','travel','orders','repair','insurance','certificates','finance','mutual','income'];
var quickIds=['car','store','insurance','flights','mf'],slideTargets=['car','flights','store','repair','insurance','govt','loans','mf','join'],active=0,root,quick,grid;
var paused=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches),carouselTimer=null,settleTimer=null;
function reduced(){return !!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)}
function ensureScene(i){
 if(i<0||!canGo(slideTargets[i%artworks.length]))return;
 var name=artworks[(i+artworks.length)%artworks.length];
 root.querySelectorAll('.dbh-frame img[data-story="'+name+'"]').forEach(function(im){if(!im.getAttribute('src'))im.src=(['travel','mutual','income'].includes(name)?'/journey-real-v13/':'/journey-real-v12/')+name+'.webp'});
}
function createTrack(){
 var track=root.querySelector('.dbh-track'),frames=[artworks[artworks.length-1]].concat(artworks,[artworks[0]]);
 frames.forEach(function(name){var f=document.createElement('div');f.className='dbh-frame';var im=document.createElement('img');im.dataset.story=name;im.alt='';im.decoding='async';f.appendChild(im);track.appendChild(f)});
 ensureScene(active);positionTrack(active+1,false);markFrame(active);ensureScene(nextAvailable(active,1));
}
function positionTrack(index,animate){
 var tr=root.querySelector('.dbh-track');tr.style.transition=animate?'transform 950ms cubic-bezier(.45,0,.22,1)':'none';tr.style.transform='translate3d('+(-index*100)+'%,0,0)';
}
function markFrame(i){root.querySelectorAll('.dbh-frame').forEach(function(f,j){f.classList.toggle('is-current',j===i+1)})}
function moveTrack(old,n){
 if(settleTimer){clearTimeout(settleTimer);settleTimer=null;positionTrack(old+1,false)}
 ensureScene(n);ensureScene(n+1);
 var len=artworks.length,adjacent=(n===(old+1)%len||n===(old+len-1)%len),index=n+1;
 if(old===len-1&&n===0)index=len+1;
 if(old===0&&n===len-1)index=0;
 if(adjacent&&!reduced()){
  var tr=root.querySelector('.dbh-track');void tr.offsetWidth;positionTrack(index,true);
  settleTimer=setTimeout(function(){positionTrack(n+1,false);settleTimer=null},1000);
 }else{
  positionTrack(n+1,false);
  if(!reduced()&&root.querySelector('.dbh-track').animate)root.querySelector('.dbh-track').animate([{opacity:.4},{opacity:1}],{duration:350});
 }
 markFrame(n);
}
function nextAvailable(i,step){
 for(var n=1;n<=artworks.length;n++){var k=(i+n*step+artworks.length*2)%artworks.length;if(canGo(slideTargets[k]))return k}
 return -1;
}
function restartCarousel(){
 if(carouselTimer)clearInterval(carouselTimer);
 if(!paused)carouselTimer=setInterval(function(){
  if(document.hidden||!root||root.contains(document.activeElement)||(window.matchMedia&&matchMedia('(hover:hover)').matches&&root.matches(':hover')))return;
  show(nextAvailable(active,1));
 },9000);
}
function syncPause(){var b=root.querySelector('.dbh-pause');b.innerHTML=paused?'▶':'Ⅱ';b.setAttribute('aria-label',paused?'Play slideshow':'Pause slideshow');b.setAttribute('aria-pressed',paused?'true':'false')}
function tile(id){return grid&&Array.from(grid.querySelectorAll('button.tile')).find(function(b){return b.classList.contains('service-'+id)})}
function canGo(id){return !!id&&window.DBEST_HOME_CONFIG_READY===true&&typeof window.serviceVisible==='function'&&window.serviceVisible(id)}
function go(id){if(!id){document.getElementById('services').scrollIntoView({behavior:'smooth',block:'start'});return}var b=tile(id);if(b)b.click();else if(canGo(id))window.openService(id)}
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
 if(!root)return;
 var first=nextAvailable(-1,1);
 if(first<0){root.style.display='none';if(quick)quick.style.display='none';return}
 root.style.display='';if(quick)quick.style.display='';
 if(!canGo(slideTargets[active])){active=first;positionTrack(active+1,false);markFrame(active);ensureScene(active)}
 var t=lang();syncPause();root.querySelector('.dbh-story-step').textContent=t.journey;
 root.querySelector('.dbh-brand').textContent=t.brand;
 root.querySelector('h1').textContent=t.titles[active];
 root.querySelector('.dbh-desc').textContent=t.desc[active];
 var target=slideTargets[active],cta=root.querySelector('.dbh-cta');
 cta.textContent=t.cta[active]+' →';cta.hidden=!!target&&!canGo(target);
 root.dataset.slide=String(active);
 root.querySelector('.dbh-prev').setAttribute('aria-label',t.prev);
 root.querySelector('.dbh-next').setAttribute('aria-label',t.next);
 root.querySelectorAll('.dbh-dot').forEach(function(d,i){d.setAttribute('aria-label',t.dots+' '+(i+1));d.setAttribute('aria-current',i===active?'true':'false');d.hidden=!canGo(slideTargets[i]);d.style.display=d.hidden?'none':''});
 quick.querySelector('h2').textContent=t.quick;
 quick.querySelectorAll('button').forEach(function(b){
  var src=tile(b.dataset.service),label=src&&src.querySelector('.tileBody b');b.hidden=!src;
  if(label)b.querySelector('.dbh-quick-label').textContent=label.textContent;
 });
 quick.hidden=!quickIds.some(function(id){return !!tile(id)});
}
function show(n){if(n<0||!canGo(slideTargets[n]))return;n=((n%artworks.length)+artworks.length)%artworks.length;if(n===active)return;var old=active;active=n;moveTrack(old,n);refresh();restartCarousel()}
function mount(){
 grid=document.getElementById('grid');var services=document.getElementById('services');
 if(!grid||!services||root||!services.parentNode)return;
 active=nextAvailable(-1,1);if(active<0)active=0;
 root=document.createElement('section');root.className='dbh-feature';root.setAttribute('aria-label','DBest highlights');
 root.innerHTML='<div class="dbh-feature-copy"><div class="dbh-feature-badges"><div class="dbh-brand"></div><span class="dbh-deals-stamp"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none"><path d="M12 2.5l7.5 3v5.6c0 4.8-3.1 8.4-7.5 10.4-4.4-2-7.5-5.6-7.5-10.4V5.5z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 11.7l2.5 2.5 4.8-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Best Deals Guaranteed</span></span></div><div class="dbh-message"><div class="dbh-story-step"></div><h1></h1><p class="dbh-desc"></p></div><div class="dbh-feature-actions"><button type="button" class="dbh-cta"></button><div class="dbh-controls"><button type="button" class="dbh-pause"></button><button type="button" class="dbh-prev">‹</button><button type="button" class="dbh-dot" data-slide="0"></button><button type="button" class="dbh-dot" data-slide="1"></button><button type="button" class="dbh-dot" data-slide="2"></button><button type="button" class="dbh-dot" data-slide="3"></button><button type="button" class="dbh-dot" data-slide="4"></button><button type="button" class="dbh-dot" data-slide="5"></button><button type="button" class="dbh-dot" data-slide="6"></button><button type="button" class="dbh-dot" data-slide="7"></button><button type="button" class="dbh-dot" data-slide="8"></button><button type="button" class="dbh-next">›</button></div></div></div><div class="dbh-art" aria-hidden="true"><div class="dbh-track"></div></div>';
 services.parentNode.insertBefore(root,services);createTrack();
 quick=document.createElement('section');quick.className='dbh-quick';quick.innerHTML='<h2></h2><div class="dbh-quick-row">'+quickIds.map(function(id){return '<button type="button" data-service="'+id+'"><span class="dbh-icon dbh-'+id+'">'+icon(id)+'</span><span class="dbh-quick-label"></span><span class="dbh-arrow" aria-hidden="true">↗</span></button>'}).join('')+'</div>';
 services.parentNode.insertBefore(quick,services);
 root.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;if(b.classList.contains('dbh-cta'))go(slideTargets[active]);else if(b.classList.contains('dbh-pause')){paused=!paused;syncPause();restartCarousel()}else if(b.classList.contains('dbh-prev'))show(nextAvailable(active,-1));else if(b.classList.contains('dbh-next'))show(nextAvailable(active,1));else if(b.dataset.slide!==undefined)show(Number(b.dataset.slide))});
 quick.addEventListener('click',function(e){var b=e.target.closest('button[data-service]');if(b)go(b.dataset.service)});
 var select=document.getElementById('lang');if(select)select.addEventListener('change',function(){setTimeout(refresh,0)});
 new MutationObserver(decorate).observe(grid,{childList:true});
 document.body.classList.add('dbh-home-ready');decorate();restartCarousel();
 window.DBEST_HOME_PRESENTATION_READY=true;window.dispatchEvent(new Event('dbest:home-presentation-ready'));
}
function start(){if(!window.DBEST_HOME_CONFIG_READY)return;mount();if(!root){var mountObserver=new MutationObserver(function(){mount();if(root)mountObserver.disconnect()});mountObserver.observe(document.documentElement,{childList:true,subtree:true})}}
 window.addEventListener('dbest:home-config-ready',function(){start();if(root){decorate();refresh()}});
 if(window.DBEST_HOME_CONFIG_READY)start();
 else document.addEventListener('DOMContentLoaded',start,{once:true});
})();