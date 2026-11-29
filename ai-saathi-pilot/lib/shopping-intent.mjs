// Conservative pilot intent routing; never places orders or interprets medical symptoms.
export function shoppingIntent(message){
 const s=String(message||"").normalize("NFKC").trim().toLowerCase();
 if(!s||s.length>500)return null;
 if(/^(show|view|open) (my )?cart[.!?]?$|^मेरा कार्ट दिखाओ[।]?$/u.test(s))return {action:"view_cart"};
 if(/\b(buy|order|add|pay|checkout|dose|dosage|symptoms?)\b|खरीद|दवा कैसे|অর্ডার|வாங்க|కొనుగోలు/u.test(s))return null;
 const search=/\b(show|find|search|available|nearby|near me|looking for)\b|दिखा|खोज|ପାଖ|ଦେଖା|দেখাও|খুঁজ|காட்டு|தேடு|చూపించు|వెతుకు/u;
 if(!search.test(s))return null;
 const products=[["iphone",/iphone|आईफोन|ଆଇଫୋନ|আইফোন|ஐபோன்|ఐఫోన్/u,"electronics"],["crocin",/crocin|क्रोसिन|କ୍ରୋସିନ|ক্রোসিন|குரோசின்|క్రోసిన్/u,"medicine"],["dolo",/\bdolo\b|डोलो|ଡୋଲୋ|ডোলো|டோலோ|డోలో/u,"medicine"]];
 const matches=products.filter(p=>p[1].test(s));
 return matches.length===1?{action:"search",query:matches[0][0],marketType:matches[0][2]}:null;
}
