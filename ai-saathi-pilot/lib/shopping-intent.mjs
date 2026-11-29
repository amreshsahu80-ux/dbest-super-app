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
 if(!matches.length){const m=s.match(/^(?:please )?(?:show(?: me)?|find(?: me)?|search(?: for)?|looking for)\s+(.+?)(?:\s+near me|\s+nearby)?[.!?]?$/u);if(m){const q=m[1].trim();if(q.length<=120&&/^[\p{L}\p{N}][\p{L}\p{N} .&-]*$/u.test(q)&&! /\b(hotel|flight|cab|insurance|mutual fund|doctor|hospital|symptom|medicine for|treatment|prescription|rice|oil)\b/i.test(q))return {action:"search",query:q,marketType:"all"};}}
 return matches.length===1?{action:"search",query:matches[0][0],marketType:matches[0][2]}:null;
}
