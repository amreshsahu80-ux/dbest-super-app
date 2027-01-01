(function(){
'use strict';
const VERSION='20261112-cab-release-polish-qa';
const cfg=()=>({...window.DBEST_RUNTIME_CONFIG,...window.DBEST_RUNTIME_SECRETS});
const RECENT_KEY='dbest_cab_recent_places_v6';
const IMG={
 bike:'https://www.nicepng.com/png/full/693-6933025_shine-png.png',
 auto:'https://wallpapers.com/images/high/yellow-black-auto-rickshaw-side-view-png-i1udu28purzkrd2x-i1udu28purzkrd2x.png',
 mini:'https://toppng.com/uploads/preview/seat-cars-png-download-11663840844a35f6arz1x.png',
 sedan:'https://toppng.com/uploads/preview/mercedes-cars-png-free-11663106574ofjrkgo0xd.png',
 suv:'https://toppng.com/uploads/preview/mercedes-cars-png-11663106529htsw5otepi.png'
};
// Vehicle amounts are populated from the owner-configured Cab tariff.
const VEH=[
 {id:'bike',name:'Bike',seats:1,base:4,km:5.5,min:4},
 {id:'auto',name:'Auto/E-Rickshaw',seats:3,base:20,km:11.1,min:20},
 {id:'sedan',name:'Sedan',seats:4,base:70,km:18,min:100},
 {id:'suv',name:'SUV',seats:6,base:105,km:23,min:160}
];
let fareConfig=null;
function applyFareConfig(config){
 if(!Array.isArray(config?.vehicles))return false;
 const valid=VEH.every(vehicle=>{const row=config.vehicles.find(v=>v.id===vehicle.id);return row&&['base','perKm','minFare'].every(k=>row[k]!=null&&Number.isFinite(Number(row[k]))&&Number(row[k])>=0)});
 if(!valid)return false;
 for(const vehicle of VEH){
  const row=config.vehicles.find(v=>v.id===vehicle.id);
  if(row)Object.assign(vehicle,{name:String(row.name||vehicle.name),seats:Number(row.seats||vehicle.seats),base:Number(row.base),km:Number(row.perKm),min:Number(row.minFare)});
 }
 fareConfig=config;return true;
}
window.addEventListener('dbest:ride-config-updated',e=>applyFareConfig(e.detail));
try{applyFareConfig(JSON.parse(localStorage.getItem('d2_ride_config')||'null'))}catch(_){}
async function refreshFareConfig(force=false){
 const api=window.DBEST_RIDE_CONFIG_LIVE;
 if(!force&&api?.get()){applyFareConfig(api.get());return true}
 if(!api)return false;
 const config=await api.load();return applyFareConfig(config);
}
const S={p:null,pickupNote:'',destinationScope:'nearby',d:null,stops:[],route:null,mode:'ride',tripType:'oneway',nightHalt:false,schedule:'now',scheduledAt:'',rider:'self',riderName:'',riderMobile:'',riderEmail:'',rentalHours:2,rentalKm:20,selected:'auto',provider:'fallback',map:null,layer:null,entryMap:null,carpoolSeats:1,carpoolVehicle:'Any',carpoolName:'',carpoolMobile:'',carpoolRequestId:''};
// Separate GPS request and manual-input generations stop late async results from
// overwriting a customer's typed/selected pickup, including on page re-entry.
let pickupGpsSeq=0,pickupUserRevision=0,pickupGpsPending=false,entryMapSeq=0;
function pickupStatus(message,warn=false){
 const el=document.getElementById('cab6PickupGpsStatus');if(!el)return;
 const live=S.p?.source==='device-gps';
 if(warn){el.textContent=message||'Location could not be confirmed. Retry or enter pickup.';el.hidden=false;el.style.color='#87551c';return}
 const locating=/locating|finding current gps/i.test(message);
 const text=warn&&!live?'Choose pickup or retry location':live?'● Live location':locating?'Finding live location…':'';if(el.textContent!==text)el.textContent=text;
 el.hidden=!el.textContent;
 el.style.color=warn&&!live?'#87551c':'#26715a';
}
function gpsAccuracyText(m){return Number.isFinite(m)?'±'+Math.round(m)+' m':'accuracy unavailable'}
function pickupDisplayLabel(){
 const address=String(S.p?.label||$('cab6P')?.value||'').trim();
 const detail=String(S.pickupNote||'').trim().slice(0,160);
 return detail?(address?address+' — '+detail:detail):address;
}
function pickupLocationError(e){
 if(e?.code===1)return 'Location denied. Allow precise location for DBest in Android settings, or enter pickup manually.';
 if(e?.code===2)return 'GPS unavailable. Move into an open area, retry, or choose pickup manually.';
 if(e?.code===3)return 'GPS timed out. Tap ◎ to retry or choose pickup manually.';
 return 'Could not get phone location. Choose pickup manually or retry.';
}
const $=id=>document.getElementById(id), q=(s,r=document)=>r.querySelector(s), qa=(s,r=document)=>Array.from(r.querySelectorAll(s));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const say=m=>{try{typeof toast==='function'?toast(m):alert(m)}catch(e){alert(m)}};
function css(){
 if($('dbest-cab-v6-css'))return;
 const x=document.createElement('style');x.id='dbest-cab-v6-css';x.textContent=`
.cab6Page{min-height:100dvh;background:linear-gradient(180deg,#f7f8fb 0%,#fff 38%,#f8fafc 100%);color:#111827}
.cab6Top{position:sticky;top:0;z-index:100;display:grid;grid-template-columns:52px 1fr 52px;align-items:center;gap:8px;min-height:64px;padding:8px 12px;background:rgba(255,255,255,.92);border-bottom:1px solid rgba(226,232,240,.9);backdrop-filter:blur(20px);box-shadow:0 8px 28px rgba(15,23,42,.05)}
.cab6Top button{width:44px;height:44px;border:1px solid #e2e8f0;border-radius:50%;background:#fff;color:#172033;font-weight:900;font-size:0;box-shadow:0 4px 14px rgba(15,23,42,.06)}.cab6Top button:first-child:after{content:'←';font-size:21px}.cab6Top button:last-child:after{content:'⌂';font-size:20px}.cab6TopTitle{text-align:center}.cab6TopTitle b{display:block;font-size:15px;letter-spacing:-.2px}.cab6TopTitle small{display:block;margin-top:2px;color:#8a94a6;font-size:9px;font-weight:750}.cab6Logo{display:none!important}
.cab6Wrap{max-width:720px;margin:auto;padding:12px 10px 34px}.cab6Search{border:1px solid #e6e9ef;border-radius:30px;background:rgba(255,255,255,.96);padding:18px 14px;box-shadow:0 20px 50px rgba(15,23,42,.09)}
.cab6Spark{width:40px;height:40px;margin:0 auto 14px;border-radius:50%;display:grid;place-items:center;background:#fff;border:1px solid #dde1f0;color:#5360d5;font-size:19px}.cab6Title{margin:0 0 4px;font-size:25px;line-height:1.08}.cab6Sub{margin:0 0 14px;color:#777f94;font-size:11px}
.cab6Field{position:relative;margin:9px 0}.cab6Field input,.cab6Field select{box-sizing:border-box;width:100%;min-height:55px;border:1px solid #d8deed;border-radius:18px;background:#fff;padding:12px 15px;font-size:14px;color:#17203b;box-shadow:0 6px 16px #27366b0d}.cab6Field.pick input{border-left:6px solid #2ab779}.cab6Field.drop input{border-left:6px solid #f45361}.cab6Field input:focus,.cab6Field select:focus{outline:none;border-color:#7c83ee;box-shadow:0 0 0 4px #6673e814}
.cab6Suggest{display:none;position:absolute;z-index:250;left:0;right:0;top:calc(100% + 5px);max-height:250px;overflow:auto;background:#fff;border:1px solid #dce2ef;border-radius:16px;box-shadow:0 16px 38px #1d2d6126}.cab6Suggest.show{display:block}.cab6Suggest button{display:block;width:100%;padding:11px 12px;text-align:left;border:0;border-bottom:1px solid #eef1f6;background:#fff;color:#24304e;font-size:11px}
.cab6RecentHead{margin:13px 2px 7px;font-size:11px;font-weight:900}.cab6Recents{display:grid;gap:6px}.cab6Recent{width:100%;min-height:42px;text-align:left;border:1px solid #dfe3ef;border-radius:14px;background:#ffffffc8;padding:9px 11px;color:#566078;font-size:10px;font-weight:850}
.cab6Tools{display:flex;gap:8px;margin:10px 0}.cab6Tools button{min-height:40px;border:1px solid #dce1ef;border-radius:14px;background:#fff;color:#415180;padding:8px 11px;font-size:10px;font-weight:900}.cab6Tools .gps{flex:1;color:#168375}
.cab6StopBar{display:flex;justify-content:flex-end;margin:2px 1px 5px}.cab6AddStop{border:0;background:transparent;color:#315efb;font-size:10px;font-weight:900;padding:4px 2px}.cab6Stops{display:grid;gap:5px}.cab6StopRow{display:grid;grid-template-columns:1fr 34px;gap:6px;align-items:center}.cab6StopRow .cab6Field{margin:0}.cab6StopRemove{height:34px;border:1px solid #e1e5ef;border-radius:11px;background:#fff;color:#9b3340;font-weight:900}.cab6TripType{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin:10px 0}.cab6TripType button{min-height:46px;border:1px solid #dfe3ef;border-radius:15px;background:#fff;color:#344566;font-size:11px;font-weight:900}.cab6TripType button.on{background:#111827;color:#fff;border-color:#111827;box-shadow:0 8px 20px rgba(15,23,42,.14)}.cab6RoundNote{display:none;margin:7px 0 10px;padding:10px 11px;border:1px solid #dfe7fb;border-radius:14px;background:#f4f7ff;color:#43506d;font-size:9.5px;line-height:1.45}.cab6RoundNote.show{display:block}.cab6PoolBox{display:none;margin:7px 0 10px;padding:11px;border:1px solid #dfe7fb;border-radius:14px;background:#f7f9ff}.cab6PoolBox.show{display:block}.cab6PoolGrid{display:grid;grid-template-columns:1fr 1fr;gap:7px}.cab6PoolBox .cab6Field{margin:6px 0}.cab6PoolNote{font-size:9.5px;color:#59647a;line-height:1.45;margin-bottom:6px}.cab6PoolSuccess{padding:18px;border-radius:22px;background:#fff;border:1px solid #e0e7f2;box-shadow:0 16px 38px #20306418}.cab6PoolSuccess h2{margin:0 0 6px}.cab6PoolId{font-size:23px;font-weight:950;color:#1f5cf3;margin:10px 0}.cab6RoundNote label{display:flex;gap:7px;align-items:center;margin-top:8px;font-weight:850}.cab6Quick{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:13px 0}.cab6Quick button{min-height:77px;border:1px solid #dfe3ef;border-radius:18px;background:#fff;padding:8px 4px;color:#17203d;font-size:8.8px;font-weight:900;box-shadow:0 7px 18px #28376e0b}.cab6Quick span{display:grid;place-items:center;width:31px;height:31px;margin:0 auto 6px;border-radius:11px;background:#eef0ff;font-size:15px}.cab6Quick button.on{border-color:#7d84ed;background:#f3f4ff}.cab6Quick button.on span{background:linear-gradient(135deg,#315cf4,#6d4fe8);color:#fff}
.cab6Extra{display:none;margin:8px 0;padding:8px;border:1px solid #e1e5ef;border-radius:15px;background:#ffffffa8}.cab6Extra.show{display:block}.cab6Go,.cab6Book{width:100%;min-height:56px;border:0;border-radius:18px;background:#111827;color:#fff;font-size:15px;font-weight:950;box-shadow:0 14px 30px rgba(15,23,42,.18)}
.cab6MapFrame{position:relative;height:315px;overflow:hidden;border-radius:28px;background:#171d48;box-shadow:0 22px 48px #17204d3c}.cab6Map{position:absolute;inset:0}.cab6MapShade{pointer-events:none;position:absolute;inset:0;z-index:400;background:linear-gradient(180deg,#10163a10,#10163a06 58%,#10163a35)}.cab6RoutePill{position:absolute;z-index:500;left:14px;right:14px;top:14px;padding:8px 11px;border:1px solid #ffffff36;border-radius:999px;background:#10163aaa;color:#fff;font-size:9px;font-weight:850;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;backdrop-filter:blur(8px)}
.cab6Sheet{position:relative;z-index:20;margin:12px 7px 0;border:1px solid #e1e5ef;border-radius:28px;background:#fff;padding:15px 12px 17px;box-shadow:0 18px 40px #202b7126}.cab6SheetHead{display:flex;align-items:end;justify-content:space-between;margin:0 2px 10px}.cab6SheetHead b{font-size:18px}.cab6SheetHead small{font-size:9px;color:#7b8294}.cab6Meta{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px}.cab6Meta div{padding:9px 10px;border:1px solid #e5e7f1;border-radius:14px;background:#f6f7ff}.cab6Meta small{display:block;color:#858c9d;font-size:8.5px}.cab6Meta b{display:block;margin-top:2px;color:#21305d;font-size:13px}
.cab6Vehicles{display:flex;gap:8px;overflow-x:auto;padding:2px 1px 8px;scrollbar-width:none}.cab6Vehicles::-webkit-scrollbar{display:none}.cab6Veh{flex:0 0 118px;min-height:135px;border:1px solid #dfe4ed;border-radius:20px;background:#fff;padding:8px;text-align:left;display:flex;flex-direction:column;color:#1d2747;box-shadow:0 7px 17px #29386e0a}.cab6Veh.on{border-color:#7883ee;background:#f5f5ff;box-shadow:0 0 0 2px #7582ee12}.cab6Veh .photo{height:58px;border-radius:13px;background:linear-gradient(180deg,#fafbff,#eef0ff);display:flex;align-items:center;justify-content:center;overflow:hidden}.cab6Veh img{width:104px;height:56px;object-fit:contain;filter:drop-shadow(0 6px 5px #1c234b28)}.cab6Veh b{font-size:11px;margin-top:6px}.cab6Veh small{font-size:8px;color:#818999}.cab6Veh strong{margin-top:auto;font-size:15px;color:#1e2d61}
.cab6Confirm{position:relative;z-index:20;margin:12px 7px 0;border:1px solid #e1e5ef;border-radius:25px;background:#fff;padding:15px;box-shadow:0 20px 46px #202b7126}.cab6ConfirmMap .cab6MapFrame{height:225px;margin-bottom:0;border-radius:24px}.cab6VehicleHero{display:flex;gap:11px;align-items:center;margin-bottom:8px}.cab6VehicleHero .pic{width:106px;height:62px;border-radius:14px;background:#f2f4ff;display:flex;align-items:center;justify-content:center}.cab6VehicleHero img{width:100px;height:58px;object-fit:contain;filter:drop-shadow(0 6px 5px #1c234b28)}.cab6RouteRow{padding:9px 0;border-bottom:1px solid #edf0f5}.cab6RouteRow small{display:block;color:#8790a2;font-size:8.5px}.cab6RouteRow b{display:block;margin-top:3px;color:#1e2947;font-size:12px}.cab6Fare{display:flex;justify-content:space-between;align-items:end;margin:13px 0 9px}.cab6Fare strong{font-size:27px;color:#172960}.cab6Pay{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px}.cab6Pay label{border:1px solid #dfe3ee;border-radius:14px;background:#fafbff;padding:10px;font-size:10px;font-weight:850;color:#354567}
.cab6Page .leaflet-control-attribution{font-size:7px!important;background:#ffffffb8!important}.cab6Page .leaflet-control-zoom{border:0!important;box-shadow:0 5px 12px #0002!important}.cab6Page .leaflet-control-zoom a{background:#ffffffdf!important;color:#263454!important}.cab6Page .leaflet-marker-icon{filter:drop-shadow(0 4px 5px #0005)}
body:has(.cab6Page) #dbestServicePartnerQuick,body:has(.cab6Page) .floatingServicePartner,body:has(.cab6Page) [data-service-partner-floating],body:has(.cab6Page) .dbcgProvider{display:none!important}

.cab6EntryMapWrap{position:relative;height:260px;margin:0 0 12px;border-radius:24px;overflow:hidden;background:linear-gradient(145deg,#dbe9ff,#edf3ff);box-shadow:0 14px 34px rgba(30,55,120,.12)}
.cab6EntryMap{position:absolute;inset:0}
.cab6EntryMapFallback{position:absolute;inset:0;display:grid;place-items:center;text-align:center;color:#42506c;background:radial-gradient(circle at 25% 25%,rgba(44,177,132,.18),transparent 26%),linear-gradient(135deg,#edf4ff,#e9eefc 50%,#f6f8ff)}
.cab6EntryMapFallback:before{content:'';position:absolute;left:9%;right:8%;top:48%;height:7px;border-radius:999px;background:linear-gradient(90deg,#1bc2dc,#2462ee);transform:rotate(-9deg);box-shadow:0 0 0 2px rgba(255,255,255,.6)}
.cab6EntryMapPin{position:absolute;left:50%;top:45%;transform:translate(-50%,-100%) rotate(-45deg);width:34px;height:34px;border-radius:50% 50% 50% 0;background:#2362ee;box-shadow:0 8px 18px rgba(35,98,238,.3)}
.cab6EntryMapPin:after{content:'';position:absolute;width:12px;height:12px;border-radius:50%;background:#fff;left:11px;top:11px}
.cab6EntryMapBadge{position:absolute;z-index:3;left:14px;top:14px;padding:8px 11px;border-radius:999px;background:rgba(16,30,71,.82);color:#fff;font-size:9px;font-weight:900;backdrop-filter:blur(8px)}
.cab6EntryLocate{position:absolute;z-index:3;right:14px;bottom:58px;width:42px;height:42px;border:0;border-radius:14px;background:#fff;color:#2162ef;font-size:19px;box-shadow:0 8px 20px rgba(28,52,110,.18)}
.cab6Search.cab6EntrySheet{position:relative;z-index:6;margin:0 6px;border-radius:24px;padding:13px 12px 15px;background:rgba(255,255,255,.99);box-shadow:0 18px 40px rgba(29,46,100,.16);border:1px solid #e3e8f3}
.cab6Search.cab6EntrySheet .cab6Spark,.cab6Search.cab6EntrySheet .cab6Title,.cab6Search.cab6EntrySheet .cab6Sub{display:none!important}
.cab6EntryHandle{width:38px;height:4px;border-radius:99px;background:#d6dbe7;margin:0 auto 8px}
.cab6EntryHeading{display:flex;align-items:center;justify-content:space-between;margin:0 2px 6px}
.cab6EntryHeading b{font-size:15px;color:#17203d}.cab6EntryHeading small{font-size:8.5px;color:#8490a4}
.cab6Search.cab6EntrySheet .cab6Field{margin:7px 0}
.cab6Search.cab6EntrySheet .cab6Field input{min-height:48px;border-radius:15px;background:#fbfcff;font-size:13px}
.cab6Search.cab6EntrySheet .cab6RecentHead{margin-top:7px}
.cab6Search.cab6EntrySheet .cab6Quick{margin:8px 0 10px}
.cab6Search.cab6EntrySheet .cab6Quick button{min-height:60px;border-radius:15px}
.cab6Search.cab6EntrySheet .cab6Tools{display:none}
.cab6Search.cab6EntrySheet .cab6Go{position:static;min-height:52px;border-radius:16px;box-shadow:0 10px 24px rgba(51,80,208,.24)}
@media(max-width:480px){.cab6Wrap{padding:8px 8px 18px}.cab6MapFrame{height:235px;margin-bottom:14px;border-radius:22px}.cab6ConfirmMap .cab6MapFrame{height:205px;margin-bottom:0;border-radius:21px}.cab6Confirm{margin:10px 2px 0;padding:13px;border-radius:22px}.cab6Sheet{margin-top:0;clear:both}.cab6EntryMapWrap{height:195px;margin:0 0 8px;border-radius:20px}.cab6EntryMapBadge{left:10px;top:9px;padding:5px 8px}.cab6EntryLocate{right:10px;bottom:9px;width:36px;height:36px;border-radius:12px}.cab6Search.cab6EntrySheet{margin:0 2px;padding:9px 10px 11px;border-radius:21px}.cab6EntryHandle{margin-bottom:6px}.cab6EntryHeading{margin-bottom:4px}.cab6Search.cab6EntrySheet .cab6Field{margin:5px 0}.cab6Search.cab6EntrySheet .cab6Field input{min-height:45px}.cab6StopBar{margin:0 1px 3px}.cab6AddStop{font-size:9.5px;padding:2px}.cab6StopRow{grid-template-columns:1fr 32px;gap:5px}.cab6StopRemove{height:32px}.cab6TripType{margin:7px 0 8px}.cab6TripType button{min-height:39px}.cab6Search.cab6EntrySheet .cab6Quick{margin:7px 0 8px;gap:6px}.cab6Search.cab6EntrySheet .cab6Quick button{font-size:8px;min-height:50px;padding:6px 3px}.cab6Quick span{width:28px;height:28px;margin-bottom:4px}.cab6Tools{margin:5px 0}.cab6Go{min-height:48px!important;margin-top:7px!important}}

@media(max-width:390px){.cab6Top{grid-template-columns:70px 1fr 70px}.cab6Top button{font-size:10px}.cab6Logo{width:100px}.cab6Veh{flex-basis:112px}.cab6MapFrame{height:220px;margin-bottom:14px;border-radius:22px}.cab6Sheet{margin:0 2px 0;border-radius:24px;clear:both}.cab6Meta{margin-top:2px}}

/* Vibrant V5 visual layer — presentation only */
.cab6Page{background:radial-gradient(circle at 12% 4%,rgba(99,102,241,.15),transparent 26%),radial-gradient(circle at 92% 18%,rgba(14,165,233,.13),transparent 25%),linear-gradient(180deg,#f8faff 0%,#f5f7ff 48%,#fff 100%)}
.cab6Top{background:rgba(255,255,255,.86);border-bottom:1px solid rgba(99,102,241,.12);box-shadow:0 10px 30px rgba(46,54,104,.08)}
.cab6Top button{border:1px solid rgba(99,102,241,.16);background:linear-gradient(145deg,#fff,#f3f5ff);color:#4f46e5;box-shadow:0 7px 20px rgba(79,70,229,.10)}
.cab6TopTitle b{font-size:16px;background:linear-gradient(90deg,#111827,#4f46e5);-webkit-background-clip:text;color:transparent}.cab6TopTitle small{color:#8187a2}
.cab6EntryMapWrap,.cab6MapFrame{border:1px solid rgba(99,102,241,.14);box-shadow:0 20px 50px rgba(48,55,112,.16)}
.cab6Search{border:1px solid rgba(99,102,241,.12);background:linear-gradient(145deg,rgba(255,255,255,.98),rgba(247,248,255,.97));box-shadow:0 24px 60px rgba(52,58,120,.14)}
.cab6EntrySheet{backdrop-filter:blur(18px)}
.cab6EntryHandle{background:linear-gradient(90deg,#818cf8,#22d3ee)!important}
.cab6EntryHeading b{background:linear-gradient(90deg,#111827,#4f46e5);-webkit-background-clip:text;color:transparent}
.cab6Field input,.cab6Field select{border:1px solid #e0e4f2;background:rgba(255,255,255,.96);box-shadow:0 7px 20px rgba(42,51,101,.06)}
.cab6Field.pick input{border-left:6px solid #10b981}.cab6Field.drop input{border-left:6px solid #fb4f72}
.cab6Field input:focus,.cab6Field select:focus{border-color:#818cf8;box-shadow:0 0 0 4px rgba(99,102,241,.10),0 8px 22px rgba(79,70,229,.08)}
.cab6TripType{padding:5px;border:1px solid #e5e7f3;border-radius:19px;background:rgba(244,246,255,.88)}
.cab6TripType button{border:0;background:transparent;border-radius:14px}
.cab6TripType button.on{background:linear-gradient(135deg,#4f46e5,#7c3aed 58%,#2563eb);box-shadow:0 10px 24px rgba(79,70,229,.25)}
.cab6Quick button{border:1px solid #e2e5f1;background:linear-gradient(145deg,#fff,#f8f9ff);box-shadow:0 9px 22px rgba(40,48,95,.07);transition:transform .15s ease,box-shadow .15s ease}
.cab6Quick button:active{transform:scale(.97)}.cab6Quick span{background:linear-gradient(145deg,#eef2ff,#e0e7ff);color:#4f46e5}
.cab6Quick button:nth-child(2) span{background:linear-gradient(145deg,#ecfeff,#cffafe);color:#0891b2}.cab6Quick button:nth-child(3) span{background:linear-gradient(145deg,#faf5ff,#ede9fe);color:#7c3aed}
.cab6AddStop{color:#4f46e5}.cab6Tools button{background:rgba(255,255,255,.92);box-shadow:0 6px 16px rgba(42,51,101,.06)}
.cab6Go,.cab6Book{background:linear-gradient(105deg,#4f46e5 0%,#7c3aed 48%,#2563eb 100%);box-shadow:0 16px 34px rgba(79,70,229,.30);letter-spacing:.1px}
.cab6Sheet,.cab6Confirm{border:1px solid rgba(99,102,241,.12);box-shadow:0 22px 54px rgba(48,55,112,.13)}
.cab6Veh.on{border-color:#6366f1;background:linear-gradient(145deg,#f5f3ff,#eef2ff);box-shadow:0 0 0 2px rgba(99,102,241,.10),0 10px 22px rgba(79,70,229,.10)}
@media(max-width:700px){.cab6Wrap{padding-top:9px}.cab6Search{border-radius:29px}.cab6Top{min-height:60px}.cab6Top button{width:42px;height:42px}}

.cab6Nearby{margin:13px 0 3px}.cab6NearbyHead{display:flex;justify-content:space-between;align-items:end;margin:0 3px 8px}.cab6NearbyHead b{font-size:12px;color:#202947}.cab6NearbyHead small{font-size:8.5px;color:#8a93a8}.cab6NearbyRail{display:flex;gap:9px;overflow-x:auto;padding:2px 2px 8px;scrollbar-width:none}.cab6NearbyRail::-webkit-scrollbar{display:none}.cab6Place{position:relative;flex:0 0 128px;height:88px;border:0;border-radius:17px;overflow:hidden;padding:0;background:linear-gradient(135deg,#6366f1,#22c1c3);box-shadow:0 9px 22px rgba(40,49,100,.13);text-align:left}.cab6Place img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.cab6Place:after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,transparent 25%,rgba(8,15,38,.82))}.cab6Place span{position:absolute;z-index:2;left:9px;right:8px;bottom:8px;color:#fff;font-size:10px;font-weight:900;text-shadow:0 1px 3px #000}.cab6Place.loading{display:grid;place-items:center;color:#fff;font-size:9px;font-weight:850}.cab6Place.loading:after{display:none}
.cab6Top.cab6IconNav{grid-template-columns:48px 1fr 48px;min-height:58px;padding:6px 16px}.cab6Top.cab6IconNav button{width:44px;height:44px;font-size:0!important}.cab6Top.cab6IconNav button:first-child:after{content:'←';font-size:25px!important}.cab6Top.cab6IconNav button:last-child:after{content:'⌂';font-size:23px!important}.cab6Top.cab6IconNav>div{min-height:1px}
.cab6Top.cab6HeroNav{grid-template-columns:48px 1fr 48px;min-height:78px;padding:8px 16px;background:linear-gradient(105deg,rgba(255,255,255,.96),rgba(246,245,255,.95) 48%,rgba(239,248,255,.96));border-bottom:1px solid rgba(99,102,241,.10)}.cab6HeroCopy{text-align:center;line-height:1.08}.cab6HeroCopy .cab6HeroEyebrow{display:inline-block;margin-bottom:3px;padding:3px 8px;border-radius:999px;background:linear-gradient(90deg,#ede9fe,#e0f2fe);color:#5b4ce6;font-size:7.5px;font-weight:950;letter-spacing:.9px;text-transform:uppercase}.cab6HeroCopy b{display:block;font-size:17px;letter-spacing:-.35px;background:linear-gradient(90deg,#17203d,#6d3df5 55%,#1677ef);-webkit-background-clip:text;color:transparent}.cab6HeroCopy small{display:block;margin-top:4px;color:#8a93a8;font-size:8.5px;font-weight:800}.cab6Top.cab6HeroNav button{background:rgba(255,255,255,.92);border-color:rgba(99,102,241,.14);box-shadow:0 8px 22px rgba(79,70,229,.10)}
.cab6Suggest button b{display:block;font-size:11px;color:#202947}.cab6Suggest button small{display:block;margin-top:3px;color:#8b94a8;font-size:8.5px}.cab6NearbyHead b{font-size:14px}.cab6NearbyRail{gap:11px;padding-bottom:10px}.cab6Place{flex-basis:154px;height:106px;border-radius:19px}.cab6Place span{font-size:11px;bottom:10px}.cab6Nearby{margin-top:16px;margin-bottom:8px}
/* Isolated QA: compact nav overlay; original full-width title removed. */
.cab6Page{position:relative}
.cab6Page>.cab6Top.cab6IconNav.cab6HeroNav{position:absolute;top:14px;left:16px;right:16px;z-index:105;display:flex;align-items:center;justify-content:space-between;min-height:0;height:auto;padding:0;margin:0;background:transparent;border:0;box-shadow:none;backdrop-filter:none;pointer-events:none}
.cab6Page>.cab6Top.cab6IconNav.cab6HeroNav>button{pointer-events:auto;display:grid;place-items:center;width:44px;height:44px;min-height:44px;padding:0;border-radius:50%;background:rgba(255,255,255,.96);box-shadow:0 4px 16px rgba(20,35,74,.16);font-size:0!important}
.cab6Page>.cab6Top.cab6IconNav.cab6HeroNav>button:first-child:after{content:'←';font-size:26px!important}
.cab6Page>.cab6Top.cab6IconNav.cab6HeroNav>button:last-child:after{content:'⌂';font-size:25px!important}
.cab6Page>.cab6Wrap{padding-top:6px}
.cab6Page>.cab6Top.cab6IconNav.cab6HeroNav.cab6InnerNav>button:first-child{width:92px;border-radius:24px;padding:0 10px}
.cab6Page>.cab6Top.cab6IconNav.cab6HeroNav.cab6InnerNav>button:first-child:after{content:'← Back';font-size:14px!important}
/* QA navigation fix: keep controls in document flow above Leaflet panes.
   The previous absolute overlay was hidden beneath the map on mobile. */
.cab6Page>.cab6Top.cab6IconNav.cab6HeroNav{
 position:sticky!important;top:0!important;left:auto!important;right:auto!important;
 z-index:99999!important;display:flex!important;align-items:center!important;
 justify-content:space-between!important;min-height:58px!important;
 padding:7px 14px!important;margin:0!important;box-sizing:border-box!important;
 background:rgba(248,250,255,.97)!important;border-bottom:1px solid #e0e5f1!important;
 box-shadow:0 3px 14px #1e2a5615!important;pointer-events:auto!important;
}
.cab6Page>.cab6Top.cab6IconNav.cab6HeroNav>button{
 position:relative!important;z-index:2!important;display:grid!important;
 visibility:visible!important;opacity:1!important;pointer-events:auto!important;
 width:48px!important;height:44px!important;min-height:44px!important;
 color:#263566!important;background:#fff!important;
}
.cab6Page>.cab6Top.cab6IconNav.cab6HeroNav.cab6InnerNav>button:first-child{
 width:96px!important;border-radius:24px!important;
}
.cab6Page>.cab6Wrap{padding-top:8px!important}

.cab6Search.cab6EntrySheet .cab6Field.pick .cab6PickupNoteRow{margin:5px 0 0}
.cab6Search.cab6EntrySheet .cab6Field.pick .cab6PickupNoteRow input{width:100%;box-sizing:border-box;min-height:40px;font-size:11px;padding:8px 12px;border:1px solid #d5e8e2;border-left:1px solid #d5e8e2;border-radius:12px;background:#f6fbfa;box-shadow:none;color:#164d43}
.cab6Search.cab6EntrySheet .cab6Field.pick .cab6PickupNoteRow input:focus{outline:2px solid #a7dccc;outline-offset:1px}
/* Local-first destination search remains compact under the address field. */
.cab6DestSearchMode{display:flex;gap:10px;align-items:center;justify-content:space-between;min-height:30px;margin:3px 3px 7px;color:#53627c}
.cab6DestSearchMode span{font-size:10px;line-height:1.35}
.cab6DestSearchMode button{flex:0 0 auto;border:0;background:#eef1ff;color:#5144bd;padding:7px 9px;border-radius:999px;font-size:10px;font-weight:800;cursor:pointer}
.cab6DestSearchMode button:focus-visible{outline:2px solid #6559eb;outline-offset:2px}
.cab6Suggest .cab6NoNearby{padding:11px 12px;color:#59677c;font-size:11px;line-height:1.4}


.cab6Search.cab6EntrySheet{margin:0 3px;padding:16px 14px 20px;min-width:0}
.cab6EntryHeading{gap:8px;margin:0 2px 12px}
.cab6EntryHeading b{font-size:21px}
.cab6LocateButton{border:1px solid #d9e3ff;border-radius:999px;background:#eef3ff;color:#234bb6;padding:10px 12px;font-size:13px;font-weight:750;white-space:nowrap}
.cab6Search.cab6EntrySheet .cab6Field input#cab6P,.cab6Search.cab6EntrySheet .cab6Field input#cab6D{min-height:62px;font-size:18px;line-height:1.35;padding:15px 14px;width:100%;box-sizing:border-box}
.cab6Search.cab6EntrySheet .cab6PickupNoteRow input{min-height:48px;font-size:15px}
.cab6FullAddress{display:block;white-space:normal;overflow-wrap:anywhere;color:#405271;font-size:13px;line-height:1.4;padding:5px 8px 2px}
.cab6FullAddress[hidden]{display:none!important}
.cab6Search.cab6EntrySheet .cab6Go{position:static!important;bottom:auto!important}
.cab6RouteSummary{display:grid;gap:8px;margin:12px 2px}
.cab6RouteSummary>div{padding:10px 12px;border:1px solid #e2e8f3;border-radius:14px;background:#f8faff;min-width:0}
.cab6RouteSummary small,.cab6RouteSummary b{display:block}
.cab6RouteSummary small{font-size:11px;color:#59677c;margin-bottom:3px}
.cab6RouteSummary b{font-size:15px;color:#17203b;white-space:normal;overflow-wrap:anywhere}
@media(max-width:480px){.cab6Search.cab6EntrySheet{padding:13px 12px 18px}.cab6EntryHeading b{font-size:19px}}

/* Cab entry */

/* Route entry fields */
.cab6Search.cab6EntrySheet{background:#fff!important;border:1px solid #e3e8ef!important;box-shadow:0 10px 30px rgba(28,45,75,.07)!important;padding:18px!important}
.cab6EntrySheet .cab6EntryHeading{margin:0 0 14px}
.cab6EntrySheet .cab6EntryHeading b{font-size:23px!important;letter-spacing:-.6px}
.cab6EntrySheet .cab6RouteInputs{border:1px solid #dce4ed;border-radius:20px;background:#f7f9fc;position:relative;padding:0 12px}
.cab6Search.cab6EntrySheet .cab6RouteInputs .cab6Field{position:relative;margin:0!important;border:0!important;border-radius:0;background:transparent;box-shadow:none!important;padding:13px 0 11px 37px}
.cab6EntrySheet .cab6RouteInputs .cab6Field:focus-within{box-shadow:none}
.cab6EntrySheet .cab6RouteInputs .drop{border-top:1px solid #dce4ed!important}
.cab6EntrySheet .cab6RouteIcon{position:absolute;left:0;top:17px;width:26px;height:26px;display:grid;place-items:center;border-radius:50%;z-index:1}
.cab6EntrySheet .cab6RouteIcon svg,.cab6EntrySheet .cab6LocateButton svg{width:19px;height:19px}
.cab6EntrySheet .pickupIcon{color:#087b63;background:#e0f4ed}
.cab6EntrySheet .destinationIcon{color:#315ce8;background:#e5ecff}
.cab6EntrySheet .cab6EntryLabel{color:#53667d;font-size:12px;font-weight:700;letter-spacing:.01em;margin:0 0 3px}
.cab6EntrySheet .cab6RouteInputs textarea{font-size:18px!important;font-weight:650;line-height:1.4;color:#15253f;min-height:26px}
.cab6EntrySheet .cab6RouteInputs textarea::placeholder{color:#64758b;font-weight:550}
.cab6EntrySheet .cab6RouteInputs .pick textarea{padding-right:38px;box-sizing:border-box}
.cab6EntrySheet .cab6RouteInputs .cab6LocateButton{position:absolute;top:13px;right:0;display:grid;place-items:center;width:34px;height:34px;min-height:34px;padding:0;border:1px solid #d5e2f7;border-radius:11px;background:#edf3ff;color:#315ce8}
.cab6EntrySheet .cab6RouteInputs #cab6PickupGpsStatus{font-size:12px;margin:4px 0;color:#28735e}
.cab6EntrySheet .cab6RouteInputs .cab6PickupNoteRow{margin:2px 0 0!important}
.cab6EntrySheet .cab6RouteInputs #cab6NoteToggle{font-size:12px;padding:4px 0}
.cab6EntrySheet .cab6RouteInputs .cab6DestSearchMode{justify-content:space-between;margin:6px 0 0}
.cab6EntrySheet .cab6RouteInputs #cab6DestScope{background:#e8eefb;color:#3155ac}
.cab6EntrySheet .cab6TripType{margin:10px 0!important}
.cab6Search.cab6EntrySheet .cab6Quick button{min-height:43px;font-size:13px}
.cab6Search.cab6EntrySheet .cab6Go{background:#315ce8!important;font-size:16px;font-weight:750}
@media(max-width:480px){.cab6Search.cab6EntrySheet{padding:13px!important}.cab6EntrySheet .cab6EntryHeading b{font-size:21px!important}.cab6EntrySheet .cab6RouteInputs textarea{font-size:17px!important}.cab6Search.cab6EntrySheet .cab6Quick button{font-size:11px}}

.cab6Wrap:has(.cab6EntrySheet)>.cab6Nearby{max-width:680px;margin:14px auto 0;padding:12px 8px}
.cab6Wrap:has(.cab6EntrySheet)>.cab6Nearby .cab6NearbyHead b{font-size:16px}
.cab6Wrap:has(.cab6EntrySheet)>.cab6Nearby .cab6NearbyHead small{font-size:12px}

.cab6Search.cab6EntrySheet{background:#fff!important;border:1px solid #e1e7f0!important;box-shadow:0 8px 24px rgba(33,51,91,.07)!important;backdrop-filter:none;padding:16px!important;border-radius:22px!important}
.cab6EntrySheet .cab6EntryHandle{display:none}
.cab6EntrySheet .cab6EntryHeading{margin:0 0 15px;gap:8px}
.cab6EntrySheet .cab6EntryHeading b{background:none!important;color:#182b48!important;font-size:21px;font-weight:750;-webkit-text-fill-color:initial}
.cab6EntrySheet .cab6LocateButton{border:1px solid #dce5f6;background:#f1f6ff;color:#2856ad;border-radius:12px;padding:9px 12px;font-size:13px;font-weight:650;min-height:38px;width:auto;box-shadow:none}
.cab6Search.cab6EntrySheet .cab6Field{margin:8px 0 4px;border:1px solid #dce4ef;border-radius:15px;background:#f8faff;padding:10px 12px;box-shadow:none}
.cab6EntrySheet .cab6EntryLabel{display:block;color:#51647e;font-size:12px;font-weight:700;margin:0 0 4px}
.cab6EntrySheet .cab6Field textarea{display:block;width:100%;box-sizing:border-box;resize:none;border:0!important;outline:0;background:transparent;color:#172b47;font:500 17px/1.4 system-ui,sans-serif;padding:0;min-height:26px;max-height:120px;overflow:auto}
.cab6EntrySheet .cab6Field:focus-within{border-color:#6384df;box-shadow:0 0 0 2px #e5ecff}
.cab6EntrySheet .cab6Field textarea::placeholder{color:#738199}
.cab6EntrySheet #cab6PickupGpsStatus{display:block;margin:5px 0 0;color:#26715a;font-size:12px;font-weight:650}
.cab6EntrySheet #cab6PickupGpsStatus[hidden],.cab6EntrySheet input[hidden]{display:none!important}
.cab6EntrySheet .cab6PickupNoteRow{margin:5px 0 0!important}
.cab6EntrySheet #cab6NoteToggle{border:0;background:none;color:#365fae;font-size:13px;font-weight:650;padding:6px 0;box-shadow:none}
.cab6EntrySheet .cab6PickupNoteRow input{margin-top:5px;min-height:42px!important;font-size:15px!important}
.cab6EntrySheet .cab6DestSearchMode{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin:4px 0}
.cab6EntrySheet #cab6DestScopeLabel{font-size:12px;color:#62718a}
.cab6EntrySheet #cab6DestScope{font-size:12px;border:0;background:#edf2ff;color:#3159af;border-radius:10px;padding:7px 9px}
.cab6EntrySheet .cab6StopBar{display:flex;justify-content:flex-end;margin:0}
.cab6EntrySheet .cab6AddStop{font-size:13px;padding:6px 0;color:#365fae}
.cab6EntrySheet .cab6TripType{margin:8px 0;gap:3px;border-radius:14px;padding:4px}
.cab6EntrySheet .cab6TripType button{min-height:40px;border-radius:10px;font-size:14px}
.cab6EntrySheet .cab6TripType button.on,.cab6EntrySheet .cab6Go{background:#315ce8!important;box-shadow:none!important}
.cab6Search.cab6EntrySheet .cab6Quick{display:flex;gap:8px;margin:8px 0}
.cab6Search.cab6EntrySheet .cab6Quick button{display:flex;align-items:center;justify-content:center;gap:5px;flex:1;min-height:42px;padding:7px 5px;font-size:12px;border-radius:11px;background:#f5f7fb;box-shadow:none;color:#334763}
.cab6EntrySheet .cab6Quick span{display:inline;width:auto;height:auto;margin:0!important;background:none;font-size:15px}
.cab6Search.cab6EntrySheet .cab6Go{min-height:49px!important;margin-top:10px!important;font-size:16px;border-radius:13px}
.cab6EntrySheet .cab6Nearby{border-top:1px solid #e5eaf2;margin-top:16px;padding-top:12px}
@media(max-width:390px){.cab6Search.cab6EntrySheet{padding:12px!important}.cab6EntrySheet .cab6EntryHeading b{font-size:19px}.cab6EntrySheet .cab6Quick button{font-size:11px}}

/* Keep navigation in the header, clear of the map and legacy icon rules. */
.cab6Page>.cab6Top.cab6AccessibleNav{
 display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;
 justify-content:normal!important;align-items:center!important;gap:12px!important;
 width:100%!important;left:auto!important;right:auto!important;position:sticky!important;top:0!important;
 padding:7px 14px!important;min-height:58px!important;box-sizing:border-box!important
}
.cab6Page>.cab6Top.cab6AccessibleNav>button{
 display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:6px!important;
 width:auto!important;min-width:76px!important;height:44px!important;min-height:44px!important;
 padding:0 12px!important;border-radius:14px!important;font:700 14px/1 system-ui,sans-serif!important;
 color:#3730a3!important;white-space:nowrap!important
}
.cab6Page>.cab6Top.cab6AccessibleNav>button:first-child{justify-self:start!important}
.cab6Page>.cab6Top.cab6AccessibleNav>button:last-child{justify-self:end!important}
.cab6Page>.cab6Top.cab6AccessibleNav>button::before,
.cab6Page>.cab6Top.cab6AccessibleNav>button::after{content:none!important;display:none!important}
.cab6AccessibleNav button svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
.cab6HomeRecents{margin:10px 0 0;display:grid;gap:0;min-width:0}
.cab6RecentLabel{font:700 11px/1.3 system-ui,sans-serif;color:#687890;letter-spacing:.025em;padding:5px 4px 7px}
.cab6HomeRecent{display:flex!important;align-items:center;min-width:0;border:0!important;border-top:1px solid #e8edf5!important;background:transparent!important;border-radius:0!important;padding:0!important;gap:4px}
.cab6HomeRecent .cab6RecentSelect{display:flex!important;align-items:center;gap:10px;flex:1;min-width:0;min-height:46px;text-align:left;background:transparent!important;border:0!important;padding:5px 4px!important;color:#182a45;cursor:pointer}
.cab6RecentSelect>span{display:block;min-width:0;flex:1}
.cab6RecentSelect b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:750 15px/1.35 system-ui,sans-serif}
.cab6RecentSelect small{display:none!important}
.cab6RecentSelect>svg{width:20px;height:20px;flex:none;color:#48638b}
.cab6HomeRecent .cab6Heart{flex:none;min-width:38px;min-height:38px;border:0!important;border-radius:12px;background:transparent!important;color:#8392a8;display:grid;place-items:center}
.cab6HomeRecent .cab6Heart.saved{color:#1765ff}
.cab6HomeRecent .cab6Heart svg{width:18px;height:18px}
`;document.head.appendChild(x)}
function header(back){
 const inner=back!=='backHome()';
 const arrow='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m0 0 7-7m-7 7 7 7"/></svg>';
 const home='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10h-6v-7H9v7H3z"/></svg>';
 return `<div class="cab6Top cab6IconNav cab6HeroNav cab6AccessibleNav${inner?' cab6InnerNav':''}" role="navigation" aria-label="Cab navigation"><button type="button" aria-label="${inner?'Back to previous Cab step':'Back to main platform'}" onclick="${back}">${arrow}<span>Back</span></button><button type="button" aria-label="${inner?'Cab Home':'Platform Home'}" onclick="${inner?'DBEST_CAB_SELECTED_UI.goCabHome()':'backHome()'}">${home}<span>Home</span></button></div>`;
}
function screen(body,back='backHome()'){css();destroyMap();sectionScreen(`<div class="cab6Page">${header(back)}<div class="cab6Wrap">${body}</div></div>`)}
function destroyMap(){try{if(S.map&&S.map.remove)S.map.remove()}catch(e){}try{if(S.entryMap&&S.entryMap.remove)S.entryMap.remove()}catch(e){}S.map=null;S.layer=null;S.entryMap=null}
function minLocal(){const d=new Date(Date.now()+15*60000);d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,16)}
function maxLocal(){const d=new Date(Date.now()+90*24*60*60000);d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,16)}
function validCabSchedule(value){
 const t=new Date(String(value||'')).getTime();
 return Number.isFinite(t)&&t>=Date.now()+10*60000&&t<=Date.now()+90*24*60*60000;
}
// Preview deployments share the active Supabase endpoint. Never create or
// pay a real Car Pool request from the public preview hostname.
function cabQaPreview(){return /\.vercel\.app$/i.test(location.hostname)}
function recents(){try{return (JSON.parse(localStorage.getItem(RECENT_KEY)||'[]')||[]).slice(0,4)}catch(e){return[]}}
function saveRecent(v){v=String(v||'').trim();if(!v)return;try{localStorage.setItem(RECENT_KEY,JSON.stringify([v,...recents().filter(x=>x.toLowerCase()!==v.toLowerCase())].slice(0,4)))}catch(e){}}
function renderRecents(){renderCabHomeRecents()}
function nearbyWatchdog(){const rail=$('cab6NearbyRail');if(!rail)return;const current=Number(rail.dataset.nearbyRun||0)+1;rail.dataset.nearbyRun=String(current);setTimeout(()=>{if(!rail.isConnected||Number(rail.dataset.nearbyRun)!==current||!rail.querySelector('.cab6Place.loading'))return;rail.innerHTML='<div style="font-size:12px;color:#687386;padding:12px">Still finding nearby destinations…</div>';},15000)}
const homeIcons={
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
 mic:'<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4m-4 0h8"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v5m10-5v5M3 10h18M8 14h2m4 0h2m-8 4h2"/>',
 person:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
 car:'<path d="m3 13 2-6h13l3 6v5h-3v-2H6v2H3zM3 13h18M7 10h10"/><circle cx="7" cy="15" r="1"/><circle cx="17" cy="15" r="1"/>',
 history:'<path d="M3 12a9 9 0 1 1 3 7M3 6v6h6m3-5v5l4 2"/>',
 heart:'<path d="M20.8 5.8a5 5 0 0 0-7.1 0L12 7.5l-1.7-1.7a5 5 0 0 0-7.1 7.1L12 21l8.8-8.1a5 5 0 0 0 0-7.1Z"/>',
 edit:'<path d="m4 20 4-1 12-12-3-3L5 16zM15 6l3 3"/>',
 back:'<path d="m14 5-7 7 7 7"/>',
 arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
 bus:'<rect x="4" y="3" width="16" height="17" rx="3"/><path d="M4 13h16M7 7h10M7 17h2m6 0h2M7 20v2m10-2v2"/>',
 train:'<rect x="5" y="3" width="14" height="16" rx="4"/><path d="M5 12h14M8 6h8M8 16h1m6 0h1M8 19l-3 3m11-3 3 3"/>'
};
function homeIcon(k){return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+homeIcons[k]+'</svg>'}
function updateCabHome(){
 const label=$('cab6HomeLocationLabel'), page=$('cab6P')?.closest('.cab6EntrySheet');
 const text=S.p?.label||'Choose pickup location';if(label&&label.textContent!==text)label.textContent=text;
 if(page)page.classList.toggle('cab6HomeReady',!!String($('cab6D')?.value||'').trim()||S.tripType==='carpool');
}
function decorateCabHome(){
 const sheet=q('.cab6Search.cab6EntrySheet');if(!sheet)return;
 const wrap=sheet.parentElement;
 if(!wrap||wrap.querySelector('.cab6HomeMap'))return;
 if(!$('cab6HomeDesignCss')){const cssLink=document.createElement('link');cssLink.id='cab6HomeDesignCss';cssLink.rel='stylesheet';cssLink.href='/cab-home-design-v1.css?v=20261229-horizontal-recents';document.head.appendChild(cssLink);}
 const hero=document.createElement('div');hero.className='cab6HomeMap';
 hero.innerHTML='<div class="cab6HomeBrand"><span class="cab6BrandMark" aria-hidden="true"><svg viewBox="0 0 32 28" fill="currentColor"><path d="M2 3h17c8 0 13 4 12 11-1 7-7 11-15 11H4l4-6h9c5 0 8-2 9-6 0-3-2-5-7-5H6z"/><path d="M3 12h13l-4 5H0z"/></svg></span><strong>DBest Cab</strong><button type="button" id="cab6HomeBack" aria-label="Back to platform">'+homeIcon('back')+'</button></div><div class="cab6HomeMapCanvas"><div id="cab6EntryMap"></div><button type="button" class="cab6HomeLocation" id="cab6HomeLocation" aria-label="Edit pickup location"><i></i><span id="cab6HomeLocationLabel">Choose pickup location</span>'+homeIcon('edit')+'</button></div>';
 wrap.insertBefore(hero,sheet);
 const drop=$('cab6DropWrap'),route=q('.cab6RouteInputs',sheet);
 if(drop&&route){sheet.insertBefore(drop,route);drop.classList.add('cab6HomeDestination');}
 const pick=q('.pick',route||sheet);if(pick)pick.classList.add('cab6HomePickup');
 const search=q('#cab6D',sheet);
 if(drop&&search){
  const icon=document.createElement('span');icon.className='cab6HomeSearchIcon';icon.innerHTML=homeIcon('search');drop.prepend(icon);
  const mic=document.createElement('button');mic.type='button';mic.className='cab6HomeMic';mic.setAttribute('aria-label','Speak destination');mic.innerHTML=homeIcon('mic');search.after(mic);
  mic.onclick=()=>speakCabDestination(search,mic);
  search.addEventListener('focus',()=>{drop.classList.add('editing');resizeCabField(search)});
  search.addEventListener('blur',()=>setTimeout(()=>{if(!drop.contains(document.activeElement))drop.classList.remove('editing')},200));
 }
 const rec=document.createElement('div');rec.id='cab6Recents';rec.className='cab6HomeRecents';const quick=q('.cab6Quick',sheet);
 if(quick){
  const tour=$('cab6Tour');if(tour&&drop){sheet.insertBefore(tour,drop);tour.classList.add('cab6TourFeatured');tour.innerHTML='<span class="cab6TourIcon">'+homeIcon('bus')+'</span><span class="cab6TourCopy"><b>Tour Cab</b><small>Plan a trip with multiple destinations</small></span><span class="cab6TourArrow">'+homeIcon('arrow')+'</span>';}
  if(!document.getElementById('cab6TourFeaturedCss')){const style=document.createElement('style');style.id='cab6TourFeaturedCss';style.textContent='.cab6EntrySheet .cab6TourFeatured{display:flex!important;align-items:center;gap:12px;width:100%;text-align:left;border:1px solid #a9b7ff;border-radius:18px;background:linear-gradient(110deg,#182d77,#4340b8 65%,#2865e9);color:white;padding:13px 15px;margin:10px 0;cursor:pointer;box-shadow:0 5px 14px #273fa32b}.cab6TourFeatured .cab6TourIcon{display:grid;place-items:center;background:#ffffff26;border-radius:13px;width:42px;height:42px;flex:none}.cab6TourFeatured svg{width:24px;height:24px}.cab6TourFeatured .cab6TourCopy{display:grid;gap:3px;flex:1}.cab6TourFeatured .cab6TourCopy b{font-size:17px;color:white}.cab6TourFeatured .cab6TourCopy small{font-size:12px;color:#e1e7ff}.cab6TourFeatured .cab6TourArrow{display:flex}.cab6EntrySheet .cab6TripType{grid-template-columns:1fr 1fr!important}.cab6EntrySheet .cab6TripType button{min-height:42px}';document.head.appendChild(style);}
  for(const [selector,kind] of [['[data-q="schedule"]','calendar'],['[data-q="other"]','person'],['#cab6Tour','car']]){
   const span=q(selector+' span',sheet);if(span)span.innerHTML=homeIcon(kind);
  }
  quick.insertAdjacentElement('afterend',rec);
 }
 const hist=document.createElement('button');hist.type='button';hist.id='cab6HomeHistory';hist.className='cab6HomeHistory';hist.innerHTML=homeIcon('history')+'<span>Ride History</span>';wrap.appendChild(hist);hist.onclick=showCabHistory;
 $('cab6HomeBack').onclick=()=>backHome();
 $('cab6HomeLocation').onclick=()=>{
  const on=route.classList.toggle('cab6HomePickupOpen');
  $('cab6HomeLocation').setAttribute('aria-expanded',String(on));
  if(on){$('cab6P').focus();}else{$('cab6D').focus();}
 };
 const done=document.createElement('button');done.type='button';done.className='cab6HomePickupDone';done.textContent='Done';route.appendChild(done);
 done.onclick=()=>{route.classList.remove('cab6HomePickupOpen');$('cab6HomeLocation').setAttribute('aria-expanded','false');updateCabHome()};
 updateCabHome();renderEntryMap();
}
function speakCabDestination(input,button){
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Speech)return say('Voice input is unavailable on this device. Type your destination instead.');
 let rec;try{rec=new Speech()}catch(e){return say('Voice input is unavailable.')}
 const lang=String($('lang')?.value||document.documentElement.lang||'en').toLowerCase();
 const langs={hi:'hi-IN',bn:'bn-IN',or:'or-IN',ta:'ta-IN',te:'te-IN',en:'en-IN'};
 const nativeLang={'हिन्दी':'hi-IN','বাংলা':'bn-IN','ଓଡ଼ିଆ':'or-IN','தமிழ்':'ta-IN','తెలుగు':'te-IN'};
 rec.lang=nativeLang[lang]||langs[Object.keys(langs).find(k=>lang.startsWith(k))||'en'];rec.interimResults=false;rec.maxAlternatives=1;
 button.classList.add('listening');button.setAttribute('aria-label','Listening');
 rec.onresult=e=>{const t=String(e.results?.[0]?.[0]?.transcript||'').trim();if(t){input.value=t;input.focus();input.dispatchEvent(new Event('input',{bubbles:true}));}};
 rec.onerror=()=>say('Voice input could not start. Check microphone permission or type your destination.');
 rec.onend=()=>{button.classList.remove('listening');button.setAttribute('aria-label','Speak destination')};
 try{rec.start()}catch(e){button.classList.remove('listening');say('Voice input could not start.')}
}
const CAB_FAVORITES='dbest_cab_favorite_places_v1';
function cabFavorites(){try{const a=JSON.parse(localStorage.getItem(CAB_FAVORITES)||'[]');return Array.isArray(a)?a.filter(x=>typeof x==='string').slice(0,20):[]}catch(e){return []}}
function renderCabHomeRecents(){
 const h=$('cab6Recents');if(!h)return;
 const favorites=cabFavorites(),all=[...favorites,...recents()].filter((v,i,a)=>a.findIndex(x=>x.toLowerCase()===v.toLowerCase())===i).slice(0,6);
 const parts=v=>String(v).split(',').map(x=>x.trim()).filter(Boolean);
 const shortName=v=>{const p=parts(v);return (/^[A-Z0-9]{4,8}\+[A-Z0-9]{2,3}$/i.test(p[0]||'')&&p[1]?p[1]:p[0])||'Destination'};
 const names=all.map(shortName);
 const label=(v,i)=>{
  const name=names[i],duplicate=names.some((n,j)=>j!==i&&n.toLowerCase()===name.toLowerCase());
  const p=parts(v),idx=p.indexOf(name),area=duplicate?p.slice(idx+1).find(x=>x.toLowerCase()!==name.toLowerCase()):'';
  return area?name+' · '+area:name;
 };
 h.innerHTML=(all.length?'<div class="cab6RecentLabel">'+(favorites.length?'Saved &amp; recent':'Recent destinations')+'</div>':'')+
  (all.length?'<div class="cab6RecentRail" aria-label="Saved and recent places">':'')+all.map((v,i)=>'<div class="cab6HomeRecent"><button type="button" class="cab6RecentSelect" data-recent="'+i+'" aria-label="Select '+esc(v)+'">'+homeIcon('history')+'<span><b>'+esc(label(v,i))+'</b></span></button><button type="button" class="cab6Heart '+(favorites.some(x=>x.toLowerCase()===v.toLowerCase())?'saved':'')+'" data-fav="'+i+'" aria-label="Toggle favorite '+esc(v)+'">'+homeIcon('heart')+'</button></div>').join('')+(all.length?'</div>':'');
 qa('[data-fav]',h).forEach(b=>b.onclick=()=>{
  const v=all[+b.dataset.fav],f=cabFavorites(),exists=f.some(x=>x.toLowerCase()===v.toLowerCase());
  try{localStorage.setItem(CAB_FAVORITES,JSON.stringify(exists?f.filter(x=>x.toLowerCase()!==v.toLowerCase()):[v,...f].slice(0,20)))}catch(e){}
  renderCabHomeRecents();
 });
 qa('[data-recent]',h).forEach(b=>b.onclick=()=>{
  const d=$('cab6D');if(!d)return;
  if(!cabOrigin())S.destinationScope='allIndia';
  const scope=$('cab6DestScope');if(scope)scope.textContent=S.destinationScope==='allIndia'?'Search nearby':'Search all India';
  d.value=all[+b.dataset.recent];d.focus();d.dispatchEvent(new Event('input',{bubbles:true}));
 });
}
async function showCabHistory(){
 screen('<div class="cab6HistoryPage"><h2>Ride History</h2><div id="cab6HistoryBody" role="status">Loading your rides…</div></div>','DBEST_CAB_SELECTED_UI.goCabHome()');
 const box=$('cab6HistoryBody');if(!box)return;
 let token='';try{token=localStorage.getItem('dbest_member_live_token')||''}catch(e){}
 if(!token){box.innerHTML='<p>Sign in to view your ride history.</p><a href="/preview-member-login-v2.html?return=%2F">Sign in to DBest</a>';return}
 try{
  const c=cfg(),key=c.supabasePublishableKey||c.supabaseAnonKey||'';
  const r=await fetch(String(c.supabaseUrl||'').replace(/\/$/,'')+'/functions/v1/member-ride-history',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'content-type':'application/json','x-dbest-member-token':token},body:'{}',signal:AbortSignal.timeout(15000)});
  const data=await r.json();if(!r.ok)throw Error(r.status===401?'Please sign in again to view your rides.':'Ride history is temporarily unavailable.');
  const rides=Array.isArray(data.rides)?data.rides:[];
  if(!box.isConnected)return;
  box.innerHTML=rides.length?rides.map(v=>'<article class="cab6HistoryItem"><b>'+esc(v.vehicle_type||'Cab ride')+'</b><p>'+esc(String(v.pickup||'Pickup'))+' → '+esc(String(v.dropoff||'Destination'))+'</p><small>'+esc(v.status||'')+' · '+esc(v.created_at?new Date(v.created_at).toLocaleDateString('en-IN'):'')+' · ₹'+esc(v.fare||0)+'</small></article>').join(''):'<p>No rides yet.</p>';
 }catch(e){if(box.isConnected)box.textContent=e.message||'Ride history is temporarily unavailable.'}
}

function returnToSearch(){open(true)}
function goCabHome(){
 // Cab home starts a new booking but keeps accurate GPS pickup if available.
 S.tripType='oneway';S.mode='ride';S.schedule='now';S.scheduledAt='';
 S.d=null;S.stops=[];S.route=null;S.nightHalt=false;S.carpoolRequestId='';
 open(true);
}
function open(restore=false){
 // An in-page Genie handoff uses the same initialization as a URL handoff.
 const pendingGenie=!restore?window.DBEST_GENIE_CAB_HANDOFF:null;
 if(pendingGenie)delete window.DBEST_GENIE_CAB_HANDOFF;
 const saathiParams=pendingGenie?new URLSearchParams(pendingGenie):new URLSearchParams(location.search);
 const saathiDraft=!restore&&saathiParams.get('saathiFindRides')==='1'?(window.rideDraft||{}):null;
 S.route=null;
 // A new booking must not inherit a pickup from an earlier trip.
 if(restore&&S.tripType==='carpool'){S.tripType='oneway';S.schedule='now';}
 if(!restore&&!saathiDraft){S.p=null;S.d=null;S.stops=[];S.pickupNote='';S.destinationScope='nearby';S.tripType='oneway';S.mode='ride';S.schedule='now';S.scheduledAt='';S.rider='self';S.nightHalt=false;}
 // Closing/reopening the Cab screen invalidates old GPS callbacks.
 pickupGpsSeq++;
 screen(`<div class="cab6Search cab6EntrySheet"><div class="cab6Spark">✦</div><h1 class="cab6Title">Enter Your Destination</h1><p class="cab6Sub">Choose pickup, destination and ride preference.</p><div class="cab6EntryHandle"></div><div class="cab6EntryHeading"><b>Book a ride</b></div><div class="cab6RouteInputs"><div class="cab6Field pick"><span class="cab6RouteIcon pickupIcon"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg></span><label class="cab6EntryLabel" for="cab6P">Pickup</label><textarea id="cab6P" rows="1" autocomplete="off" placeholder="Enter pickup location"></textarea><button type="button" id="cab6EntryLocate" class="cab6LocateButton" aria-label="Use my live location" title="Use my live location"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg></button><div id="cab6PS" class="cab6Suggest"></div><small id="cab6PickupGpsStatus" role="status" aria-live="polite">Finding live location…</small><div class="cab6PickupNoteRow"><button type="button" id="cab6NoteToggle" aria-expanded="false">＋ Add landmark</button><input type="text" id="cab6PickupNote" maxlength="160" autocomplete="off" placeholder="Building, house number or landmark" aria-label="Additional pickup address details" hidden></div></div><div id="cab6DropWrap" class="cab6Field drop"><span class="cab6RouteIcon destinationIcon"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg></span><label class="cab6EntryLabel" for="cab6D">Destination</label><textarea id="cab6D" rows="1" autocomplete="off" placeholder="Where are you going?"></textarea><div id="cab6DS" class="cab6Suggest"></div><div class="cab6DestSearchMode"><span id="cab6DestScopeLabel">Nearby search</span><button type="button" id="cab6DestScope" aria-label="Change destination search area">Search all India</button></div></div></div><div id="cab6Stops" class="cab6Stops"></div><div class="cab6StopBar"><button type="button" id="cab6AddStop" class="cab6AddStop">＋ Add Stop</button></div><div class="cab6TripType"><button type="button" class="on" data-trip="oneway">One Way</button><button type="button" data-trip="roundtrip">2 Way</button></div><div id="cab6RoundNote" class="cab6RoundNote"><b>Same vehicle for onward + return</b><br>Sedan ₹15/km • SUV ₹18/km • Tolls extra<br><label><input type="checkbox" id="cab6NightHalt"> Night halt: Sedan ₹1,000 / SUV ₹1,500</label></div><div id="cab6PoolBox" class="cab6PoolBox"><div class="cab6PoolNote"><b>Scheduled shared ride</b><br>Request seats on the same route. Co-passenger mobile numbers stay private.</div><div class="cab6PoolGrid"><div class="cab6Field"><select id="cab6PoolSeats"><option value="1">1 Seat</option><option value="2">2 Seats</option><option value="3">3 Seats</option><option value="4">4 Seats</option><option value="5">5 Seats</option></select></div><div class="cab6Field"><select id="cab6PoolVehicle"><option value="Any">Sedan / SUV</option><option value="Sedan">Sedan</option><option value="SUV">SUV</option></select></div></div><div class="cab6Field"><input id="cab6PoolName" placeholder="Passenger name"></div><div class="cab6Field"><input id="cab6PoolMobile" inputmode="numeric" maxlength="10" placeholder="10-digit mobile"></div></div><div class="cab6Tools"><button type="button" class="gps" id="cab6Gps">◎ Current location</button><button type="button" id="cab6Swap">⇅</button></div><div class="cab6Quick"><button type="button" id="cab6Tour"><span>🚐</span>Tour Cab</button><button type="button" data-q="schedule"><span>🗓</span>Schedule Later</button><button type="button" data-q="other"><span>👥</span>Book for Someone Else</button></div><div id="cab6Schedule" class="cab6Extra"><div class="cab6Field"><input id="cab6At" type="datetime-local" min="${minLocal()}" max="${maxLocal()}"></div></div><div id="cab6Other" class="cab6Extra"><div class="cab6Field"><input id="cab6Name" placeholder="Rider name"></div><div class="cab6Field"><input id="cab6Mobile" inputmode="numeric" maxlength="10" placeholder="10-digit mobile"></div><div class="cab6Field"><input id="cab6Email" type="email" placeholder="Rider email for invoice"></div></div><div id="cab6Rental" class="cab6Extra"><div class="cab6Field"><select id="cab6RentalPkg"><option value="1|10">1 Hour / 10 km</option><option value="2|20" selected>2 Hours / 20 km</option><option value="4|40">4 Hours / 40 km</option><option value="8|80">8 Hours / 80 km</option><option value="12|120">12 Hours / 120 km</option></select></div></div><button type="button" id="cab6Go" class="cab6Go">Search Rides</button></div><div id="cab6Nearby" class="cab6Nearby"><div class="cab6NearbyHead"><b>Popular near you</b><small>Based on your pickup area</small></div><div id="cab6NearbyRail" class="cab6NearbyRail"><div class="cab6Place loading">Finding nearby places…</div></div></div>`);
 decorateCabHome();
 bindSearchPage();
 if(saathiDraft){
  const pickup=String(saathiParams.get('saathiPickup')||saathiDraft.pickup||'').trim();
  const drop=String(saathiParams.get('saathiDrop')||saathiDraft.drop||'').trim();
  if(pickup)$('cab6P').value=pickup;
  if(drop)$('cab6D').value=drop;
  S.p=null;S.d=null;S.stops=[];
  const date=String(saathiParams.get('saathiDate')||saathiDraft.scheduledDate||'').trim();
  const time=String(saathiParams.get('saathiTime')||saathiDraft.scheduledTime||'').trim();
  let handoffMessage='Saathi added your route. Review pickup and destination, then tap Search Rides to see available rides.';
  if(/^\d{4}-\d{2}-\d{2}$/.test(date)&&/^\d{2}:\d{2}$/.test(time)){
   const scheduled=date+'T'+time;
   if(validCabSchedule(scheduled)){
    S.schedule='later';S.scheduledAt=scheduled;
    q('[data-q="schedule"]')?.classList.add('on');
    $('cab6Schedule')?.classList.add('show');
    if($('cab6At'))$('cab6At').value=scheduled;
    handoffMessage='Genie is checking your route and will open the cab review page. Review the suggested Sedan, fare, pickup time, and route; change the vehicle if needed before booking.';
   }else handoffMessage='Saathi added your route, but that pickup time has passed or is too soon. Choose a new time before searching.';
  }
  const hint=document.createElement('div');
  hint.setAttribute('role','status');
  hint.style.cssText='margin:8px 2px;padding:10px 12px;border:1px solid #d8e4ff;border-radius:14px;background:#f5f8ff;color:#31547e;font-size:12px;line-height:1.45';
  hint.textContent=handoffMessage;
  const searchPage=$('cab6P')?.closest('.cab6Search');
  if(searchPage)searchPage.insertBefore(hint,searchPage.querySelector('.cab6EntryHandle')||searchPage.firstChild);
  if(saathiParams.get('saathiCurrentPickup')==='1'&&!pickup){
   handoffMessage='Finding your current pickup location. Allow location access if prompted, then review the pickup and destination before searching.';
   hint.textContent=handoffMessage;
   useGps(false);
  }
  if(pickup&&drop)setTimeout(()=>{const searchButton=$('cab6Go');if(searchButton)searchButton.click()},450);
 }
 const noteInput=$('cab6PickupNote');
 if(noteInput){noteInput.value=S.pickupNote||'';noteInput.oninput=()=>{S.pickupNote=noteInput.value.slice(0,160)};const toggle=$('cab6NoteToggle');const show=on=>{noteInput.hidden=!on;toggle.setAttribute('aria-expanded',String(on));toggle.textContent=on?'− Hide landmark':'＋ Add landmark'};if(toggle){show(!!noteInput.value);toggle.onclick=()=>{show(noteInput.hidden);if(!noteInput.hidden)noteInput.focus()}}}
 if(restore){
  // Restore selected route and trip type without replacing accurate GPS pickup.
  if(S.p)$('cab6P').value=S.p.label||'';
  if(S.d)$('cab6D').value=S.d.label||'';
  qa('[data-trip]').forEach(btn=>btn.classList.toggle('on',btn.dataset.trip===S.tripType));
  const round=S.tripType==='roundtrip',pool=S.tripType==='carpool';
  $('cab6RoundNote')?.classList.toggle('show',round);
  $('cab6PoolBox')?.classList.toggle('show',pool);
  if($('cab6NightHalt'))$('cab6NightHalt').checked=!!S.nightHalt;
  if(pool){
   S.schedule='later';
   if($('cab6Go'))$('cab6Go').textContent='Find / Create Pool';
   if($('cab6AddStop'))$('cab6AddStop').parentElement.style.display='none';
  }
  if(S.schedule==='later'){
   $('cab6Schedule')?.classList.add('show');
   q('[data-q="schedule"]')?.classList.add('on');
   if($('cab6At'))$('cab6At').value=S.scheduledAt||'';
  }
  if(S.rider==='other'){
   $('cab6Other')?.classList.add('show');
   q('[data-q="other"]')?.classList.add('on');
  }
  if($('cab6PoolSeats'))$('cab6PoolSeats').value=String(S.carpoolSeats||1);
  if($('cab6PoolVehicle'))$('cab6PoolVehicle').value=S.carpoolVehicle||'Any';
  if($('cab6PoolName'))$('cab6PoolName').value=S.carpoolName||'';
  if($('cab6PoolMobile'))$('cab6PoolMobile').value=S.carpoolMobile||'';
  if($('cab6Name'))$('cab6Name').value=S.riderName||'';
  if($('cab6Mobile'))$('cab6Mobile').value=S.riderMobile||'';if($('cab6Email'))$('cab6Email').value=S.riderEmail||'';
  if(!pool&&S.stops?.length){
   for(const p of S.stops){
    $('cab6AddStop')?.click();
    const items=qa('.cab6StopInput');
    if(items.length)items[items.length-1].value=p.label||'';
   }
  }
  pickupStatus(S.p?'Pickup retained from previous step. Tap ◎ to refresh GPS.':'Choose a pickup or tap ◎ for GPS.');
  if(S.p&&Number.isFinite(S.p.lat)&&Number.isFinite(S.p.lng))
   loadNearbyPlaces(S.p.lat,S.p.lng).catch(()=>{});
 }else if(!saathiDraft)useGps(false);else if(saathiParams.get('saathiCurrentPickup')!=='1')pickupStatus('Genie filled your route. Tap ◎ if you want to use your current GPS pickup instead.');
 nearbyWatchdog();initSearchProvider().catch(()=>{});$('cab6EntryLocate').onclick=()=>useGps(true);syncCabAddresses();
}
async function openTourCab(){
 const b=$('cab6Tour');if(b)b.disabled=true;
 try{
  if(!window.DBEST_TOUR_CAB)await new Promise((resolve,reject)=>{
   let script=document.querySelector('script[data-dbest-tour-cab]');
   if(!script){script=document.createElement('script');script.dataset.dbestTourCab='1';script.src='/dbest-tour-cab-v2.js?v=20261220-tour-invoice-terms-v1';document.head.appendChild(script);}
   if(window.DBEST_TOUR_CAB)return resolve();
   script.addEventListener('load',resolve,{once:true});script.addEventListener('error',reject,{once:true});
  });
  if(!window.DBEST_TOUR_CAB)throw Error('Tour Cab unavailable');
  window.DBEST_TOUR_CAB.open({search:searchLocations,resolve:resolvePlace,reverse:async(lat,lng)=>await reverseGoogle(lat,lng)||await reverseNominatim(lat,lng),pickup:S.p});
 }catch(e){say('Tour Cab could not load. Please try again.');}
 finally{if(b)b.disabled=false;}
}
function bindSearchPage(){
 const tour=$('cab6Tour');if(tour)tour.onclick=openTourCab;
 renderRecents();const addStop=$('cab6AddStop');if(addStop)addStop.onclick=()=>{const list=$('cab6Stops'),count=list?.querySelectorAll('.cab6StopRow').length||0;if(count>=3)return say('Maximum 3 stops allowed.');const row=document.createElement('div');row.className='cab6StopRow';row.innerHTML='<div class="cab6Field"><input class="cab6StopInput" autocomplete="off" placeholder="Enter stop '+(count+1)+'"></div><button type="button" class="cab6StopRemove" aria-label="Remove stop">✕</button>';row.querySelector('.cab6StopRemove').onclick=()=>row.remove();list.appendChild(row)};qa('[data-trip]').forEach(btn=>btn.onclick=()=>{qa('[data-trip]').forEach(x=>x.classList.toggle('on',x===btn));S.tripType=btn.dataset.trip||'oneway';scheduleCabEstimate();const round=S.tripType==='roundtrip',pool=S.tripType==='carpool';$('cab6RoundNote')?.classList.toggle('show',round);$('cab6PoolBox')?.classList.toggle('show',pool);if(round)S.selected='sedan';if(pool){S.mode='ride';S.schedule='later';if($('cab6Go'))$('cab6Go').textContent='Find / Create Pool';const sch=q('[data-q="schedule"]');if(sch)sch.classList.add('on');$('cab6Schedule')?.classList.add('show');if($('cab6Stops'))$('cab6Stops').innerHTML='';if($('cab6AddStop'))$('cab6AddStop').parentElement.style.display='none'}else{if($('cab6Go'))$('cab6Go').textContent='Search Rides';if($('cab6AddStop'))$('cab6AddStop').parentElement.style.display='';}});const nh=$('cab6NightHalt');if(nh)nh.onchange=e=>S.nightHalt=!!e.target.checked;$('cab6Gps').onclick=()=>useGps(true);$('cab6Swap').onclick=()=>{pickupUserRevision++;pickupGpsSeq++;const a=$('cab6P').value;$('cab6P').value=$('cab6D').value;$('cab6D').value=a;const t=S.p;S.p=S.d;S.d=t;syncCabAddresses()};
 qa('[data-q]').forEach(b=>b.onclick=()=>{const k=b.dataset.q;if(k==='schedule'){S.schedule=S.schedule==='later'?'now':'later';b.classList.toggle('on',S.schedule==='later');$('cab6Schedule').classList.toggle('show',S.schedule==='later')}else if(k==='other'){S.rider=S.rider==='other'?'self':'other';b.classList.toggle('on',S.rider==='other');$('cab6Other').classList.toggle('show',S.rider==='other')}else{S.mode=S.mode==='rental'?'ride':'rental';b.classList.toggle('on',S.mode==='rental');$('cab6Rental').classList.toggle('show',S.mode==='rental');$('cab6DropWrap').style.display=S.mode==='rental'?'none':'';if($('cab6Stops'))$('cab6Stops').style.display=S.mode==='rental'?'none':'';if($('cab6AddStop'))$('cab6AddStop').parentElement.style.display=S.mode==='rental'?'none':''}});
 $('cab6At').onchange=e=>S.scheduledAt=e.target.value;$('cab6Name').oninput=e=>S.riderName=e.target.value.trim();$('cab6Mobile').oninput=e=>{e.target.value=e.target.value.replace(/\D/g,'').slice(0,10);S.riderMobile=e.target.value};$('cab6Email').oninput=e=>S.riderEmail=e.target.value.trim();$('cab6RentalPkg').onchange=e=>{const[h,k]=e.target.value.split('|').map(Number);S.rentalHours=h;S.rentalKm=k};$('cab6PoolSeats').onchange=e=>S.carpoolSeats=Number(e.target.value||1);$('cab6PoolVehicle').onchange=e=>S.carpoolVehicle=e.target.value||'Any';$('cab6PoolName').oninput=e=>S.carpoolName=e.target.value.trim();$('cab6PoolMobile').oninput=e=>{e.target.value=e.target.value.replace(/\D/g,'').slice(0,10);S.carpoolMobile=e.target.value};$('cab6Go').onclick=continueRide;bindSearch('cab6P','cab6PS','p');bindSearch('cab6D','cab6DS','d');
 const scopeButton=$('cab6DestScope');
 if(scopeButton){
   const updateScope=()=>{
     const nearby=S.destinationScope!=='allIndia';
     scopeButton.textContent=nearby?'Search all India':'Search nearby';
     const hint=$('cab6DestScopeLabel');
     if(hint)hint.textContent=nearby?'Nearby search':'All India search';
     const d=$('cab6D');
     if(d?.value.trim().length>=2)d.dispatchEvent(new Event('input',{bubbles:true}));
     else $('cab6DS')?.classList.remove('show');
   };
   scopeButton.onclick=()=>{S.destinationScope=S.destinationScope==='nearby'?'allIndia':'nearby';S.d=null;updateScope()};
   updateScope();
 }
}
let searchProviderPromise=null,leafletPromise=null;
function loadScript(src,id){return new Promise((ok,no)=>{const old=$(id);if(old){if(old.dataset.ready==='1')return ok();old.addEventListener('load',ok,{once:true});old.addEventListener('error',no,{once:true});return}const s=document.createElement('script');s.id=id;s.src=src;s.async=true;s.onload=()=>{s.dataset.ready='1';ok()};s.onerror=no;document.head.appendChild(s)})}
function loadCss(href,id){if($(id))return;const l=document.createElement('link');l.id=id;l.rel='stylesheet';l.href=href;document.head.appendChild(l)}
async function waitGoogleKey(ms=2200){const end=Date.now()+ms;while(Date.now()<end){const k=String(cfg().googleMapsApiKey||'').trim();if(k)return k;await new Promise(r=>setTimeout(r,120))}return String(cfg().googleMapsApiKey||'').trim()}
async function initSearchProvider(){
 if(S.provider==='google'&&window.google?.maps?.Geocoder)return;
 if(searchProviderPromise)return searchProviderPromise;
 searchProviderPromise=(async()=>{
  // Runtime keys can arrive after page paint. Waiting is better than presenting
  // an unrelated village as a precise pickup address.
  const k=await waitGoogleKey(6500);
  if(k){
   try{
    if(!window.google?.maps?.Geocoder)await loadScript('https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(k)+'&libraries=places&v=weekly','cab6-google');
    if(window.google?.maps?.Geocoder){S.provider='google';return}
   }catch(e){console.warn('DBest Google Maps SDK unavailable',e)}
  }
  S.provider=String(cfg().supabaseUrl||'').trim()?'supabase':'osm';
 })();
 try{return await searchProviderPromise}
 finally{if(S.provider!=='google')searchProviderPromise=null}
}
async function initLeaflet(){
 if(window.L)return window.L;if(leafletPromise)return leafletPromise;
 loadCss('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css','cab6-leaflet-css');
 leafletPromise=Promise.race([loadScript('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js','cab6-leaflet'),new Promise((_,reject)=>setTimeout(()=>reject(Error('map_load_timeout')),8000))])
  .then(()=>{if(!window.L)throw Error('map_unavailable');return window.L})
  .catch(e=>{leafletPromise=null;const tag=$('cab6-leaflet');if(tag&&!window.L)tag.remove();throw e});return leafletPromise
}
let cabReverseGoogleStatus='not_checked';
function cabGoogleStatusMessage(){
 const messages={
  browser_key_missing:'Google Maps QA key not received',
  google_sdk_unavailable:'Google Maps SDK not loaded',
  REQUEST_DENIED:'Google Geocoding access denied',
  OVER_QUERY_LIMIT:'Google Geocoding quota reached',
  ZERO_RESULTS:'No mapped Google street address',
  UNKNOWN_ERROR:'Google Geocoding unavailable',
  geocoder_error:'Google Geocoding failed',
  response_timeout:'Google address lookup timed out',
  ERROR:'Google address service unreachable',
  INVALID_REQUEST:'Google address request invalid'
 };
 return messages[cabReverseGoogleStatus]||'Google address lookup: '+cabReverseGoogleStatus;
}
async function reverseGoogle(lat,lng){
 cabReverseGoogleStatus='checking';
 try{
  // Google Maps credentials arrive asynchronously from the existing
  // DBest runtime config. Do not permanently accept an early fallback.
  await initSearchProvider();
  if(!window.google?.maps?.Geocoder){
   const key=await waitGoogleKey(3500);
   if(key){
    await Promise.race([
     loadScript('https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(key)+'&libraries=places&v=weekly','cab6-google').catch(()=>{}),
     new Promise(resolve=>setTimeout(resolve,3500))
    ]);
   }
  }
  if(!window.google?.maps?.Geocoder){
   cabReverseGoogleStatus=String(cfg().googleMapsApiKey||'').trim()?'google_sdk_unavailable':'browser_key_missing';
   return '';
  }
  S.provider='google';
  // Maps JavaScript Geocoder returns a Promise. Earlier callback-based QA
  // calls sometimes timed out silently, leaving the status at "checking".
  const outcome=await Promise.race([
    Promise.resolve().then(()=>new google.maps.Geocoder().geocode({location:{lat,lng},language:'en'}))
      .then(response=>({response}),error=>({error})),
    new Promise(resolve=>setTimeout(()=>resolve({timeout:true}),7500))
  ]);
  if(outcome.timeout){
    cabReverseGoogleStatus='response_timeout';
    return '';
  }
  if(outcome.error){
    const raw=String(outcome.error?.code||outcome.error?.status||outcome.error?.message||outcome.error||'UNKNOWN_ERROR');
    cabReverseGoogleStatus=['REQUEST_DENIED','OVER_QUERY_LIMIT','ZERO_RESULTS','INVALID_REQUEST','UNKNOWN_ERROR','ERROR']
      .find(code=>raw.includes(code))||'geocoder_error';
    console.warn('Google reverse lookup status',cabReverseGoogleStatus);
    return '';
  }
  const rows=outcome.response?.results;
  if(!Array.isArray(rows)||!rows.length){
    cabReverseGoogleStatus='ZERO_RESULTS';
    return '';
  }
  cabReverseGoogleStatus='OK';
  // Prefer mapped road/premise/address over administrative locality.
  // Retain actual device GPS coordinates for all routing.
  const score=r=>{
    const t=Array.isArray(r?.types)?r.types:[];
    if(t.includes('street_address'))return 100;
    if(t.includes('premise')||t.includes('subpremise'))return 95;
    if(t.includes('intersection'))return 90;
    if(t.includes('route'))return 85;
    if(t.includes('plus_code'))return 55;
    if(t.includes('neighborhood')||t.includes('sublocality'))return 35;
    if(t.includes('locality'))return 20;
    return 0;
  };
  const best=rows.filter(r=>String(r?.formatted_address||'').trim())
    .sort((a,b)=>score(b)-score(a))[0];
  return best?.formatted_address||'';
 }catch(e){cabReverseGoogleStatus='geocoder_error';console.warn('Pickup Google reverse geocode failed',e);return ''}
}
async function reverseNominatim(lat,lng){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8500);
 try{
  const r=await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&lat='+encodeURIComponent(lat)+'&lon='+encodeURIComponent(lng),{headers:{Accept:'application/json'},signal:controller.signal});
  if(!r.ok)return '';
  const j=await r.json(),a=j?.address||{};
  const road=String(a.road||a.pedestrian||a.residential||a.footway||'').trim();
  const locality=String(a.suburb||a.neighbourhood||a.village||a.town||a.city||'').trim();
  const district=String(a.city_district||a.county||a.state_district||'').trim();
  const state=String(a.state||'').trim(),postcode=String(a.postcode||'').trim();
  // Display a mapped road first when one is available; never invent one.
  const structured=[road,locality,district,state,postcode].filter(Boolean).filter((x,i,all)=>all.indexOf(x)===i);
  return road&&structured.length?structured.join(', '):String(j.display_name||'').trim();
 }catch(e){console.warn('Pickup OSM reverse geocode failed',e);return ''}finally{clearTimeout(timer)}
}
function placePhotoUrl(lat,lng,name){return 'https://maps.googleapis.com/maps/api/streetview?size=360x220&location='+encodeURIComponent(lat+','+lng)+'&fov=80&pitch=0&key='+encodeURIComponent(googleKey())}
/* Photo overlays are attached to the matching Google Place, never a generic image. */
const CAB_PUBLIC_TYPES=['train_station','transit_station','bus_station','bus_stop','airport','hospital','university','college','school','shopping_mall','supermarket','market','park','tourist_attraction','museum','stadium','government_office','city_hall'];
const CAB_PUBLIC_NAME=/\b(station|railway|airport|airstrip|hospital|medical|clinic|college|university|school|campus|mall|market|bazaar|park|garden|museum|stadium|bus stand|bus stop|terminal|tourist|temple|mandir|fort|zoo|shopping|government|court|district|police|bank|post office)\b/i;
function cabPublicPlace(name,types){
 const n=String(name||'').trim();if(!n||/^(home|house|residence|private|my home|address|plot|flat|room)\b/i.test(n))return false;
 return (types||[]).some(t=>CAB_PUBLIC_TYPES.includes(t))||CAB_PUBLIC_NAME.test(n);
}
function cabPlacePriority(p){
 const t=(p.types||[]).map(x=>String(x).toLowerCase()),n=String(p.name||'').toLowerCase();
 if(t.includes('hospital')||/hospital|medical college hospital|clinic|nursing home/.test(n))return 0;
 if(t.includes('train_station')||/railway station|rail station|junction/.test(n))return 1;
 if(t.some(x=>['bus_station','bus_stop'].includes(x))||/bus stand|bus station|bus terminal|bus depot/.test(n))return 2;
 if(t.includes('airport')||/airport|airstrip|aerodrome/.test(n))return 3;
 if(t.some(x=>['university','college'].includes(x))||/college|university|campus/.test(n))return 4;
 if(t.includes('park')||/park|garden/.test(n))return 5;
 return 6;
}
// Bound provider waits so a stalled SDK cannot leave nearby cards loading indefinitely.
function cabNearbyDeadline(promise,ms){
 let timer;
 return Promise.race([Promise.resolve(promise),new Promise((_,reject)=>{
  timer=setTimeout(()=>reject(Error('nearby_timeout')),ms);
 })]).finally(()=>clearTimeout(timer));
}
const cabNearbyRequests=new Map();
async function loadNearbyPlaces(lat,lng){
 const rail=$('cab6NearbyRail');if(!rail)return;
 if(!Number.isFinite(lat)||!Number.isFinite(lng)){rail.textContent='Select a pickup location to see nearby places.';return}
 const requestId=String(Date.now())+'-'+Math.random();rail.dataset.requestId=requestId;
 const nearbyCombined=[];
 const nearbyKey=p=>String(p.name||'').split(',')[0].normalize('NFKC').toLocaleLowerCase('en').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const placeMatches=(a,b)=>nearbyKey(a)===nearbyKey(b)&&cabDistanceKm(a,b)<=0.5;
 const render=rows=>{
  if(!rail.isConnected||rail.dataset.requestId!==requestId)return false;
  const distance=p=>cabDistanceKm({lat,lng},p);
  for(const p of rows||[]){
   if(!p||!Number.isFinite(p.lat)||!Number.isFinite(p.lng)||!cabPublicPlace(p.name,p.types||[])||distance(p)>15)continue;
   const idx=nearbyCombined.findIndex(old=>placeMatches(old,p));
   if(idx<0)nearbyCombined.push({...p});
   else{
    const prior=nearbyCombined[idx];
    const oldHasPhoto=!!prior.photo,newHasPhoto=!!p.photo;
    nearbyCombined[idx]={...prior,...p,
      photo:newHasPhoto?p.photo:prior.photo,
      attribution:newHasPhoto?String(p.attribution||''):String(prior.attribution||''),
      types:(p.types?.length?p.types:prior.types)||[]};
    if(oldHasPhoto&&!newHasPhoto){
      nearbyCombined[idx].photo=prior.photo;
      nearbyCombined[idx].attribution=prior.attribution||'';
    }
   }
  }
  if(!nearbyCombined.length)return false;
  const ordered=[...nearbyCombined].sort((a,b)=>
   ([2,1,0,3,4,5,6].indexOf(cabPlacePriority(a))-[2,1,0,3,4,5,6].indexOf(cabPlacePriority(b)))||distance(a)-distance(b)).slice(0,6);
  rail.innerHTML=ordered.map((p,i)=>{
   const icon=cabPlacePriority(p)===0?'🏥':cabPlacePriority(p)===1?'🚉':cabPlacePriority(p)===2?'🚌':
     cabPlacePriority(p)===3?'✈️':cabPlacePriority(p)===4?'🎓':cabPlacePriority(p)===5?'🌳':'📍';
   const priority=cabPlacePriority(p);
   const category=priority===1?'Railway Station':priority===2?'Bus Stand':p.name;
   const symbol=priority===1?'train':priority===2?'bus':priority===3?'car':'search';
   const credit=p.photo&&p.attribution?'<small class="cab6PhotoCredit">Photo: '+esc(p.attribution)+'</small>':'';
   const img=p.photo?'<img src="'+esc(p.photo)+'" alt="" loading="lazy" decoding="async" onerror="this.style.display=\'none\'">':'';
   return '<button type="button" class="cab6Place" title="'+esc(p.name)+'" aria-label="Choose '+esc(p.name)+' as destination" data-place="'+esc(p.name)+'" data-lat="'+p.lat+'" data-lng="'+p.lng+'">'+
     '<div class="cab6PlaceMedia"><span class="cab6PlacePhotoFallback">'+homeIcon(symbol)+'</span>'+img+credit+'</div>'+
     '<div class="cab6PlaceCaption"><span>'+esc(category)+'</span>'+homeIcon('arrow')+'</div></button>';
  }).join('');
  qa('.cab6Place',rail).forEach(btn=>btn.onclick=()=>{
   const d=$('cab6D');if(!d)return;
   d.value=btn.dataset.place;
   S.d={label:d.value,lat:Number(btn.dataset.lat),lng:Number(btn.dataset.lng)};syncCabAddresses();
   $('cab6DS')?.classList.remove('show');
  });
  return true;
 };
 const browserGoogleNearby=async()=>{
  const until=Date.now()+10500;
  const remaining=()=>Math.max(0,until-Date.now());
  await cabNearbyDeadline(initSearchProvider(),Math.min(7500,remaining()));
  // The Maps browser configuration can arrive after the first search attempt.
  if(!window.google?.maps?.importLibrary){
   const key=await waitGoogleKey(1600);
   if(key){
    try{
     await Promise.race([
      loadScript('https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(key)+'&libraries=places&v=weekly','cab6-google'),
      new Promise((_,reject)=>setTimeout(()=>reject(Error('Google SDK timed out')),4000))
     ]);
    }catch(e){console.warn('DBest Maps preview SDK still unavailable',e)}
   }
  }
  if(!window.google?.maps?.importLibrary)throw Error('Google Maps JavaScript not loaded');
  const {Place,SearchNearbyRankPreference}=await google.maps.importLibrary('places');
  const seen=new Set(),all=[];
  const add=places=>{for(const p of places||[]){
   const name=String(p.displayName||'').trim();
   const plat=Number(typeof p.location?.lat==='function'?p.location.lat():p.location?.lat);
   const plng=Number(typeof p.location?.lng==='function'?p.location.lng():p.location?.lng);
   const key=name.toLowerCase();
   if(!cabPublicPlace(name,[p.primaryType,...(p.types||[])])||seen.has(key)||!Number.isFinite(plat)||!Number.isFinite(plng))continue;
   const photo=p.photos?.[0];let photoUrl='';try{if(photo?.getURI)photoUrl=photo.getURI({maxWidth:480,maxHeight:320})}catch(e){}const attribution=(photo?.authorAttributions||[]).map(a=>a.displayName).filter(Boolean).join(', ');seen.add(key);all.push({name,lat:plat,lng:plng,types:[p.primaryType,...(p.types||[])],photo:photoUrl,attribution});
  }};
  let lastError;
  for(const radius of [12000,15000]){
   if(remaining()<250)break;
   try{
    const result=await cabNearbyDeadline(Place.searchNearby({fields:['displayName','location','primaryType','types','photos'],includedTypes:['train_station','bus_station','airport','hospital','university','school','shopping_mall','park','tourist_attraction'],locationRestriction:{center:{lat,lng},radius},maxResultCount:20,rankPreference:SearchNearbyRankPreference?.DISTANCE||'DISTANCE'}),Math.min(5000,remaining()));
    add(result.places);
    if(all.length>=6)break;
   }catch(e){lastError=e;console.warn('DBest Places nearby request failed');break}
  }
  if(all.length<5&&typeof Place.searchByText==='function'){
   for(const query of ['railway station bus station airport hospital','college university shopping mall park garden']){
    if(remaining()<250)break;
    try{
     const result=await cabNearbyDeadline(Place.searchByText({textQuery:query,fields:['displayName','location','primaryType','types','photos'],locationRestriction:cabSearchBounds({lat,lng},15),maxResultCount:12}),Math.min(4000,remaining()));
     add(result.places);
     if(all.length>=8)break;
    }catch(e){lastError=e;console.warn('DBest Places text request failed')}
   }
  }
  if(!all.length&&lastError)throw lastError;
  const dist=p=>{const dy=(p.lat-lat)*111.2,dx=(p.lng-lng)*111.2*Math.cos(lat*Math.PI/180);return Math.hypot(dx,dy)};
  return all.filter(p=>dist(p)<=50).sort((a,b)=>cabPlacePriority(a)-cabPlacePriority(b)||dist(a)-dist(b)).slice(0,20);
 };
 const requestKey=lat.toFixed(5)+','+lng.toFixed(5);
 const controller=new AbortController();
 let fallbackTimer,googleRequest=cabNearbyRequests.get(requestKey);
 if(!googleRequest){
  googleRequest=cabNearbyDeadline(browserGoogleNearby(),11000);
  cabNearbyRequests.set(requestKey,googleRequest);
  const forget=()=>{if(cabNearbyRequests.get(requestKey)===googleRequest)cabNearbyRequests.delete(requestKey)};
  googleRequest.then(forget,forget);
 }
 const googlePromise=googleRequest.then(rows=>{
  if(rows.length){render(rows);controller.abort();return true}
  return false;
 }).catch(()=>false);
 const serverPromise=(async()=>{
  // Give the configured browser Places service the first opportunity.
  const early=await Promise.race([googlePromise,new Promise(resolve=>{fallbackTimer=setTimeout(()=>resolve(false),2500)})]);
  clearTimeout(fallbackTimer);
  if(early||controller.signal.aborted)return false;
  const timeout=setTimeout(()=>controller.abort(),9500);
  try{
   const response=await fetch('/api/runtime-config?mode=nearby&lat='+encodeURIComponent(lat)+'&lng='+encodeURIComponent(lng),{signal:controller.signal});
   if(!response.ok)return false;
   const data=await response.json();
   const rows=(data.places||[]).filter(p=>cabPublicPlace(p.name,p.types||[])&&Number.isFinite(p.lat)&&Number.isFinite(p.lng));
   return rows.length?render(rows):false;
  }catch(_){return false}
  finally{clearTimeout(timeout)}
 })();
 try{
  const outcomes=await Promise.all([googlePromise,serverPromise]);
  if(!outcomes.some(Boolean)&&rail.isConnected&&rail.dataset.requestId===requestId){
   rail.innerHTML='<div style="padding:10px 8px;color:#617087;font-size:11px;line-height:1.5">Nearby places are temporarily unavailable. You can still enter a destination above.'+
     '<div style="margin-top:8px"><button type="button" id="cab6NearbyRetry" style="min-height:34px;border:1px solid #cfd8e8;border-radius:10px;background:#fff;color:#354f83;padding:7px 12px;font-size:11px">Try nearby again</button></div></div>';
   const retry=rail.querySelector('#cab6NearbyRetry');
   if(retry)retry.onclick=()=>{rail.innerHTML='<div class="cab6Place loading">Finding nearby places…</div>';loadNearbyPlaces(lat,lng).catch(()=>{})};
  }
 }finally{clearTimeout(fallbackTimer);controller.abort()}

}
async function useGps(noisy){
 const input=$('cab6P'),request=++pickupGpsSeq,revision=pickupUserRevision;
 if(!navigator.geolocation){
   pickupStatus('GPS unavailable on this device; enter pickup manually.',true);
   if(noisy)say('Location is not supported on this device.');
   return;
 }
 pickupGpsPending=true;
 pickupStatus('Finding current GPS position…');
 void renderEntryMap();
 let bestAccuracy=Infinity,fastDone=false,highDone=false,lastError=null;
 const accept=async p=>{
   if(request!==pickupGpsSeq||revision!==pickupUserRevision||!input?.isConnected)return;
   pickupGpsPending=false;
   const lat=Number(p.coords.latitude),lng=Number(p.coords.longitude);
   const accuracy=Number(p.coords.accuracy);
   if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180){
     pickupStatus('GPS returned invalid coordinates. Choose pickup manually.',true);
     return;
   }
   if(Number.isFinite(accuracy)&&accuracy>0&&accuracy>bestAccuracy)return;
   if(Number.isFinite(accuracy)&&accuracy>0)bestAccuracy=accuracy;
   // Fresh physical coordinates are the source of truth for routing even if
   // reverse geocoding produces a nearby landmark or street.
   const fallback='Current location ('+lat.toFixed(5)+', '+lng.toFixed(5)+')';
   const lowAccuracy=!Number.isFinite(accuracy)||accuracy>100;
   S.p={lat,lng,label:fallback,accuracy,timestamp:p.timestamp||Date.now(),source:'device-gps'};
   input.value=fallback;
   updateCabHome();
   pickupStatus('GPS located ('+gpsAccuracyText(accuracy)+'). Finding street address…'+(lowAccuracy?' Confirm the pickup pin if needed.':''),
        lowAccuracy);
   loadNearbyPlaces(lat,lng).catch(e=>console.warn('Nearby lookup failed',e));
   renderEntryMap();
   const destInput=$('cab6D');
   if(S.destinationScope==='nearby'&&destInput?.value.trim().length>=2)
     destInput.dispatchEvent(new Event('input',{bubbles:true}));
   try{
     // The configured Google Maps API is authoritative when available.
     // Do not race it against a lower-detail provider: Google's address may
     // arrive slightly later and should not be thrown away.
     const googleAddress=await reverseGoogle(lat,lng);
     if(request!==pickupGpsSeq||revision!==pickupUserRevision||!input.isConnected)return;
     const label=googleAddress||await reverseNominatim(lat,lng)||fallback;
     if(request!==pickupGpsSeq||revision!==pickupUserRevision||!input.isConnected)return;
     if(S.p&&S.p.lat===lat&&S.p.lng===lng&&S.p.source==='device-gps'){
       S.p.label=label;
       if(input.value===fallback||!input.value.trim())input.value=label;
       updateCabHome();
       pickupStatus('GPS '+gpsAccuracyText(accuracy)+(googleAddress?' · Google road/address':label===fallback?' · '+cabGoogleStatusMessage():' · '+cabGoogleStatusMessage()+' · Approximate address (fallback)')+
         (lowAccuracy?' · Location may be approximate.':' · Address may differ from actual road.'),lowAccuracy||!googleAddress);
     }
   }catch(e){
     console.warn('Pickup reverse geocoding failed',e);
     if(request===pickupGpsSeq&&revision===pickupUserRevision)
       pickupStatus('GPS '+gpsAccuracyText(accuracy)+' · Address unavailable. Confirm pickup manually.',true);
   }
 };
 const failed=e=>{
   if(request!==pickupGpsSeq||revision!==pickupUserRevision||!input?.isConnected)return;
   pickupGpsPending=false;
   const rail=$('cab6NearbyRail');
   if(rail?.querySelector('.cab6Place.loading')){
    rail.innerHTML='<div class="cab6LocationPrompt"><span>Enable location or choose a pickup to see nearby places.</span><button type="button" id="cab6NearbyLocation">Choose pickup</button></div>';
    $('cab6NearbyLocation').onclick=()=>{const b=$('cab6HomeLocation');if(b)b.click();};
   }
   const message=pickupLocationError(e);pickupStatus(message,true);
   if(noisy)say(message);
   renderEntryMap();
   console.warn('DBest pickup GPS unavailable',e?.code);
 };
 const finishFailure=e=>{
   lastError=e||lastError;
   if(fastDone&&highDone&&bestAccuracy===Infinity)failed(lastError);
 };
 // A recent device fix can center the map immediately. A precise fix follows.
 navigator.geolocation.getCurrentPosition(p=>{
   fastDone=true;if(!highDone)void accept(p);
 },e=>{fastDone=true;finishFailure(e)},{enableHighAccuracy:false,timeout:5000,maximumAge:60000});
 navigator.geolocation.getCurrentPosition(p=>{
   highDone=true;void accept(p);
 },e=>{highDone=true;finishFailure(e)},{enableHighAccuracy:true,timeout:15000,maximumAge:0});
}
function entryMapStatus(el,message,retry=false){
 const host=el.parentElement;if(!host)return;
 let box=host.querySelector('.cab6MapStatus');
 if(!box){box=document.createElement('div');box.className='cab6MapStatus';box.setAttribute('role','status');host.appendChild(box)}
 box.replaceChildren();box.style.cssText='position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:42px 12px 8px;text-align:center;background:linear-gradient(140deg,#e9f2ff,#f1f6fa);color:#355578;font:600 13px system-ui';
 const text=document.createElement('span');text.textContent=message;box.appendChild(text);
 if(retry){const b=document.createElement('button');b.type='button';b.textContent='Retry map';b.style.cssText='border:1px solid #b8cae1;background:white;color:#184b86;border-radius:14px;padding:4px 12px;font:600 12px system-ui';b.onclick=()=>renderEntryMap();box.appendChild(b)}
}
function hideEntryMapStatus(el){const box=el.parentElement?.querySelector('.cab6MapStatus');if(box)box.remove()}
async function renderEntryMap(){
 const request=++entryMapSeq,el=$('cab6EntryMap');if(!el)return;
 const pos=cabOrigin();
 if(!pos){
  if(S.entryMap){try{S.entryMap.remove()}catch(e){}S.entryMap=null}
  el.replaceChildren();
  entryMapStatus(el,pickupGpsPending?'Finding your pickup location…':'Choose a pickup location to show the map.');
  return;
 }
 entryMapStatus(el,'Loading pickup map…');
 try{
  const L=await initLeaflet();if(request!==entryMapSeq||!el.isConnected)return;
  if(S.entryMap){try{S.entryMap.remove()}catch(e){}S.entryMap=null}
  el.innerHTML='';
  const map=L.map(el,{zoomControl:false,attributionControl:true,preferCanvas:true,scrollWheelZoom:false}).setView([pos.lat,pos.lng],14);
  S.entryMap=map;
  const tiles=L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'});
  let loaded=false,hasTile=false;
  tiles.on('tileload',()=>{hasTile=true});
  const timeout=setTimeout(()=>{
   if(!loaded&&request===entryMapSeq&&el.isConnected)entryMapStatus(el,'Map is temporarily unavailable. Pickup can still be selected.',true);
  },8000);
  tiles.on('load',()=>{loaded=true;clearTimeout(timeout);if(request!==entryMapSeq||!el.isConnected)return;if(hasTile)hideEntryMapStatus(el);else entryMapStatus(el,'Map is temporarily unavailable. Pickup can still be selected.',true)});
  tiles.addTo(map);
  map.panBy([0,-18],{animate:false});
  const pin=L.divIcon({className:'',html:'<span class="cab6HomePin"></span>',iconSize:[26,26],iconAnchor:[13,25]});
  L.marker([pos.lat,pos.lng],{icon:pin,interactive:false}).addTo(map);
  setTimeout(()=>{if(S.entryMap===map)map.invalidateSize()},120);
 }catch(e){
  if(request===entryMapSeq&&el.isConnected)entryMapStatus(el,'Map is temporarily unavailable. Pickup can still be selected.',true);
  console.warn('Cab home map unavailable',e)
 }
}
const CAB_DESTINATION_NEARBY_KM=500;
let cabDestinationSession=null;
function cabOrigin(){
 const p=S.p;
 return p&&Number.isFinite(+p.lat)&&Number.isFinite(+p.lng)?{lat:+p.lat,lng:+p.lng}:null;
}
function cabDistanceKm(a,b){
 const rad=Math.PI/180,la=+a.lat*rad,lb=+b.lat*rad,dlat=lb-la,dlng=(+b.lng-+a.lng)*rad;
 const h=Math.sin(dlat/2)**2+Math.cos(la)*Math.cos(lb)*Math.sin(dlng/2)**2;
 return 6371*2*Math.atan2(Math.sqrt(Math.max(0,h)),Math.sqrt(Math.max(0,1-h)));
}
function cabSearchBounds(p,km=CAB_DESTINATION_NEARBY_KM){
 const dy=km/111.2;
 const dx=dy/Math.max(.2,Math.cos(p.lat*Math.PI/180));
 return {north:Math.min(90,p.lat+dy),south:Math.max(-90,p.lat-dy),
   east:Math.min(180,p.lng+dx),west:Math.max(-180,p.lng-dx)};
}
function cabDestinationPermitted(p){
 if(S.destinationScope==='allIndia')return true;
 const center=cabOrigin();
 return !!(center&&p&&Number.isFinite(+p.lat)&&Number.isFinite(+p.lng)&&
   cabDistanceKm(center,p)<=CAB_DESTINATION_NEARBY_KM);
}
function cabMatchRank(label,term,kind=''){
 const norm=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const name=norm(label),query=norm(term);
 if(/^(railway|rail|train) (station|stations)$/.test(query)&&/^(railway:station|railway:halt|railway:stop)$/.test(kind))return 0;
 if(/^(bus|bus stop) (stand|station)$/.test(query)&&/^(highway:bus_stop|amenity:bus_station)$/.test(kind))return 0;
 if(!query)return 0;
 if(name.startsWith(query))return 0;
 if(name.includes(query))return 1;
 const words=query.split(' ').filter(Boolean);
 if(words.every(w=>name.includes(w)))return 2;
 return 3;
}
function cabFilterLocal(rows,nearby,origin,term=''){
 const valid=(rows||[]).filter(r=>r&&r.label&&r.lat!=null&&r.lng!=null&&Number.isFinite(+r.lat)&&Number.isFinite(+r.lng));
 const seen=new Set();
 return valid.filter(r=>!nearby||cabDestinationPermitted(r))
   .filter(r=>{const k=String(r.label).toLowerCase()+'|'+(+r.lat).toFixed(4)+'|'+(+r.lng).toFixed(4);if(seen.has(k))return false;seen.add(k);return true})
   .map(r=>({...r,distanceKm:origin?cabDistanceKm(origin,r):undefined,matchRank:cabMatchRank(r.label,term,r.kind||'')}))
   .sort((a,b)=>{
     if(!nearby)return a.matchRank-b.matchRank||((a.distanceKm??Infinity)-(b.distanceKm??Infinity));
     const band=d=>d<=30?0:d<=100?1:2;
     return band(a.distanceKm)-band(b.distanceKm)||a.matchRank-b.matchRank||a.distanceKm-b.distanceKm;
   }).slice(0,8);
}
async function cabGoogleSuggestions(query,origin,nearby){
 const maps=window.google?.maps;
 if(!maps?.places)return [];
 try{
   const places=typeof maps.importLibrary==='function'?await maps.importLibrary('places'):maps.places;
   if(places.AutocompleteSuggestion?.fetchAutocompleteSuggestions){
     if(!cabDestinationSession&&places.AutocompleteSessionToken)
       cabDestinationSession=new places.AutocompleteSessionToken();
     // Search locally first, widening only when the closer area has no predictions.
     for(const km of (nearby&&origin?[30,100,CAB_DESTINATION_NEARBY_KM]:[null])){
       const request={input:query,includedRegionCodes:['in'],region:'in'};
       if(origin){request.origin={lat:origin.lat,lng:origin.lng};if(km)request.locationRestriction=cabSearchBounds(origin,km);}
       if(cabDestinationSession)request.sessionToken=cabDestinationSession;
       const out=await places.AutocompleteSuggestion.fetchAutocompleteSuggestions(request);
       const rows=(out.suggestions||[]).map(s=>{
         const p=s.placePrediction;
         return p?{label:String(p.text?.text||p.mainText?.text||''),googlePrediction:p,
           distanceMeters:p.distanceMeters!=null&&Number.isFinite(+p.distanceMeters)?+p.distanceMeters:undefined}:null;
       }).filter(p=>p&&p.label&&(!nearby||!Number.isFinite(p.distanceMeters)||p.distanceMeters<=CAB_DESTINATION_NEARBY_KM*1000));
       rows.sort((a,b)=>nearby?(a.distanceMeters??Infinity)-(b.distanceMeters??Infinity):0);
       if(rows.length)return rows.slice(0,8);
     }
   }
   if(typeof maps.places.AutocompleteService==='function'){
     return await new Promise(resolve=>{
       const req={input:query,componentRestrictions:{country:'in'}};
       if(origin){req.origin=new maps.LatLng(origin.lat,origin.lng);req.location=req.origin;req.radius=30000;}
       new maps.places.AutocompleteService().getPlacePredictions(req,(preds,status)=>{
         if(status!==maps.places.PlacesServiceStatus.OK)return resolve([]);
         const list=(preds||[]).map(p=>({label:p.description,placeId:p.place_id,
           distanceMeters:p.distance_meters!=null&&Number.isFinite(+p.distance_meters)?+p.distance_meters:undefined}));
         resolve(list.filter(p=>!nearby||(Number.isFinite(p.distanceMeters)&&p.distanceMeters<=CAB_DESTINATION_NEARBY_KM*1000))
           .sort((a,b)=>nearby?(a.distanceMeters??Infinity)-(b.distanceMeters??Infinity):0).slice(0,8));
       });
     });
   }
 }catch(e){console.warn('Cab local Google suggestions unavailable',e)}
 return [];
}
let cabStationIndexPromise=null;
async function cabStationSuggestions(term,origin,nearby){
 if(!nearby||!origin)return [];
 const norm=v=>String(v||'').toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const words=norm(term).split(' '), category=words.some(w=>['station','stations'].includes(w))&&words.some(w=>['railway','rail','train'].includes(w));
 if(!category||words.some(w=>['road','street','market','hospital','colony'].includes(w)))return [];
 const nameTerms=words.filter(w=>!['railway','rail','train','station','stations','junction','jn'].includes(w));
 if(!cabStationIndexPromise)cabStationIndexPromise=fetch('/cab-india-rail-stations-v1.json')
   .then(r=>{if(!r.ok)throw Error('Station index unavailable');return r.json()})
   .then(j=>Array.isArray(j.stations)?j.stations:[])
   .catch(()=>{cabStationIndexPromise=null;return []});
 const rows=await cabStationIndexPromise;
 return rows.map(([name,code,lat,lng,state])=>{
   const n=norm(name+' '+code+' '+state);
   if(!nameTerms.every(w=>n.includes(w)))return null;
   const title=String(name).toLowerCase().replace(/\b\p{L}/gu,c=>c.toUpperCase());
   return {label:title+' Railway Station ('+code+')'+(state?', '+state:''),lat,lng,kind:'railway:station'};
 }).filter(Boolean).filter(p=>cabDestinationPermitted(p))
   .map(p=>({...p,distanceKm:cabDistanceKm(origin,p)}))
   .sort((a,b)=>a.distanceKm-b.distanceKm).slice(0,8);
}
async function searchLocations(term,kind='p'){
 term=String(term||'').trim();if(term.length<2)return [];
 const nearby=kind==='d'&&S.destinationScope!=='allIndia',origin=cabOrigin();
 if(nearby&&!origin)return [];
 // A local station directory keeps common station searches responsive even
 // when the online provider is unavailable.
 if(nearby){
   const stations=await cabStationSuggestions(term,origin,true);
   if(stations.length)return stations;
 }
 await initSearchProvider();
 if(S.provider==='google'&&window.google?.maps?.places){
   const googleRows=await cabGoogleSuggestions(term,origin,nearby);
   if(googleRows.length)return googleRows;
 }
 const base=String(cfg().supabaseUrl||'').replace(/\/$/,'');
 const key=String(cfg().supabasePublishableKey||cfg().supabaseAnonKey||'');
 if(base&&key){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),22000);
   try{
     const r=await fetch(base+'/functions/v1/location-search-live',{method:'POST',
       headers:{'content-type':'application/json',apikey:key},
       body:JSON.stringify({q:term,nearby,...(origin?{lat:origin.lat,lon:origin.lng,lng:origin.lng,radiusKm:CAB_DESTINATION_NEARBY_KM}:{})}),
       signal:controller.signal});
     if(r.ok){
       const j=await r.json();
       const rows=cabFilterLocal((j.results||[]).map(x=>({
         label:String(x.label||x.detail||'').trim(),lat:+x.lat,lng:+(x.lon??x.lng),kind:x.kind||''
       })),nearby,origin,term);
       if(rows.length)return rows;
     }
   }catch(e){console.warn('Cab local backend search unavailable',e)}
   finally{clearTimeout(timer)}
 }
 try{
   const url=new URL('https://nominatim.openstreetmap.org/search');
   url.searchParams.set('format','json');url.searchParams.set('countrycodes','in');
   url.searchParams.set('limit','12');url.searchParams.set('q',term);
   if(nearby){
     const b=cabSearchBounds(origin);
     url.searchParams.set('viewbox',[b.west,b.north,b.east,b.south].join(','));
     url.searchParams.set('bounded','1');
   }
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),4500);
   try{
     const r=await fetch(url.toString(),{headers:{Accept:'application/json'},signal:ctrl.signal});
     if(!r.ok)return [];
     const j=await r.json();
     return cabFilterLocal((Array.isArray(j)?j:[]).map(x=>({
       label:String(x.display_name||'').trim(),lat:+x.lat,lng:+x.lon
     })),nearby,origin,term);
   }finally{clearTimeout(timer)}
 }catch(e){return []}
}
async function resolvePlace(x){
 if(x?.googlePrediction){
   try{
     const place=x.googlePrediction.toPlace();
     await place.fetchFields({fields:['formattedAddress','displayName','location']});
     cabDestinationSession=null;
     const lat=typeof place.location?.lat==='function'?place.location.lat():place.location?.lat;
     const lng=typeof place.location?.lng==='function'?place.location.lng():place.location?.lng;
     if(Number.isFinite(+lat)&&Number.isFinite(+lng))
       return {label:place.formattedAddress||place.displayName||x.label,lat:+lat,lng:+lng};
   }catch(e){console.warn('Cab selected Google location failed',e)}
   return null;
 }
 if(x?.lat!=null&&Number.isFinite(+x.lat)&&Number.isFinite(+x.lng))return x;
 if(S.provider==='google'&&x?.placeId){
   return await new Promise(resolve=>{
     const svc=new google.maps.places.PlacesService(document.createElement('div'));
     svc.getDetails({placeId:x.placeId,fields:['geometry','formatted_address','name']},(p,status)=>{
       const loc=p?.geometry?.location;
       resolve(status===google.maps.places.PlacesServiceStatus.OK&&loc?
         {label:p.formatted_address||p.name||x.label,lat:loc.lat(),lng:loc.lng()}:null);
     });
   });
 }
 return null;
}
async function geocodeText(v,kind='p'){
 v=String(v||'').trim();if(v.length<3)return null;
 if(kind==='d'){
   const candidates=await searchLocations(v,'d');
   for(const x of candidates.slice(0,4)){
     const p=await resolvePlace(x);
     if(p&&cabDestinationPermitted(p))return p;
   }
   return null;
 }
 await initSearchProvider();
 if(S.provider==='google'&&window.google?.maps?.Geocoder){
   try{
     return await new Promise(resolve=>new google.maps.Geocoder().geocode(
       {address:v,componentRestrictions:{country:'IN'}},(rows,status)=>{
         const r=rows?.[0],l=r?.geometry?.location;
         resolve(status==='OK'&&l?{label:r.formatted_address||v,lat:l.lat(),lng:l.lng()}:null);
       }));
   }catch(e){}
 }
 const options=await searchLocations(v,'p');
 return options[0]?resolvePlace(options[0]):null;
}
let cabEstimateTimer=0,cabEstimateKey='',cabEstimateResult=null,cabEstimateSeq=0;
function cabEstimateSignature(){
 if(S.mode==='rental'||!S.p||!S.d||!Number.isFinite(S.p.lat)||!Number.isFinite(S.p.lng)||!Number.isFinite(S.d.lat)||!Number.isFinite(S.d.lng))return '';
 if(qa('.cab6StopInput').some(x=>String(x.value||'').trim()))return '';
 return [S.p.lat,S.p.lng,S.d.lat,S.d.lng,S.tripType].join('|');
}
function scheduleCabEstimate(){
 if($('cab6HomeMap')||$('cab6HomeLocation'))updateCabHome();
 const wrap=$('cab6DropWrap');if(!wrap?.isConnected)return;
 let label=$('cab6RouteEstimate');
 if(!label){label=document.createElement('div');label.id='cab6RouteEstimate';label.setAttribute('role','status');label.style.cssText='margin:8px 2px;color:#3156a4;font-size:13px;font-weight:700';wrap.insertAdjacentElement('afterend',label)}
 const key=cabEstimateSignature();
 if(key===cabEstimateKey)return;
 clearTimeout(cabEstimateTimer);const seq=++cabEstimateSeq;cabEstimateKey=key;cabEstimateResult=null;label.textContent='';
 if(!key)return;
 label.textContent='Calculating road distance and ride time…';
 cabEstimateTimer=setTimeout(async()=>{
  try{
   const route=await routeOSRM([]);
   if(seq!==cabEstimateSeq||key!==cabEstimateSignature()||!label.isConnected)return;
   cabEstimateResult={key,route,at:Date.now()};
   label.textContent=route.km.toFixed(1)+' km · ~'+route.min+' min'+(S.tripType==='roundtrip'?' round trip':'');
  }catch(e){
   if(seq!==cabEstimateSeq||!label.isConnected)return;
   label.textContent='Estimate unavailable. Retry with Search Rides.';cabEstimateKey='';
  }
 },350);
}
const pendingCabResize=new WeakSet();
function resizeCabField(input){
 if(!input||input.tagName!=='TEXTAREA'||pendingCabResize.has(input))return;
 pendingCabResize.add(input);
 requestAnimationFrame(()=>{pendingCabResize.delete(input);if(!input.isConnected)return;
  if(window.CSS?.supports?.('field-sizing','content')){input.style.fieldSizing='content';return}
  input.style.height='auto';const height=Math.min(120,Math.max(26,input.scrollHeight));input.style.height=height+'px';
 });
}
function syncCabAddresses(){
 scheduleCabEstimate();
 for(const id of ['cab6P','cab6D']){
  const old=$(id+'Full');if(old)old.remove();
  resizeCabField($(id));
 }
 const status=$('cab6PickupGpsStatus');
 if(status&&S.p?.source==='device-gps'){status.textContent='● Live location';status.hidden=false}
}
function bindSearch(i,b,k){
 const inp=$(i),box=$(b);let timer=0,seq=0;
 if(inp?.tagName==='TEXTAREA')inp.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing)e.preventDefault()});
 inp.addEventListener('input',e=>resizeCabField(e.currentTarget));inp.addEventListener('change',syncCabAddresses);
 inp.oninput=()=>{
   S[k]=null;scheduleCabEstimate();
   if(k==='p'){
     pickupUserRevision++;pickupGpsSeq++;pickupGpsPending=false;
     pickupStatus('Manual pickup: choose a suggested location to set your pin.');
   }
   clearTimeout(timer);S[k]=null;
   const term=inp.value.trim(),run=++seq;
   if(term.length<2){box.classList.remove('show');box.innerHTML='';return}
   timer=setTimeout(async()=>{
     const rows=await searchLocations(term,k);
     if(run!==seq||!inp.isConnected)return;
     if(!rows.length){
       const noPickup=k==='d'&&S.destinationScope==='nearby'&&!cabOrigin();
       const isNearby=k==='d'&&S.destinationScope==='nearby';
       box.innerHTML='<div class="cab6NoNearby">'+(noPickup?
         'Allow precise GPS or choose pickup to find nearby destinations.':
         isNearby?'No nearby matches within 500 km. Try another name or Search all India.':
         'No matching places found. Try a different name.')+'</div>';
       box.classList.add('show');return;
     }
     box.innerHTML=rows.map((x,j)=>'<button type="button" data-i="'+j+'"><b>'+
       esc(String(x.label||'Location').split(',')[0])+'</b><small>'+
       esc(String(x.label||'').split(',').slice(1,3).join(','))+
       (Number.isFinite(x.distanceKm)?' · '+Math.round(x.distanceKm)+' km away':'')+'</small></button>').join('');
     box.classList.add('show');
     qa('button',box).forEach(btn=>btn.onclick=async()=>{
       if(run!==seq||inp.value.trim()!==term)return;
       const p=await resolvePlace(rows[+btn.dataset.i]);
       if(!p)return say('Could not resolve this location.');
       if(run!==seq||!inp.isConnected)return;
       if(k==='d'&&!cabDestinationPermitted(p))
         return say('Destination is outside the nearby search area. Tap Search all India for an outstation ride.');
       if(k==='p'){
         pickupUserRevision++;pickupGpsSeq++;pickupGpsPending=false;
         pickupStatus('Manual pickup selected. Tap ◎ to use phone GPS instead.');
       }
       S[k]=p;inp.value=p.label;syncCabAddresses();box.classList.remove('show');
       if(k==='p'){q('.cab6RouteInputs')?.classList.remove('cab6HomePickupOpen');$('cab6HomeLocation')?.setAttribute('aria-expanded','false');}
       if(k==='p'){
         renderEntryMap();
         loadNearbyPlaces(p.lat,p.lng).catch(()=>{});
         const d=$('cab6D');
         if(d?.value.trim().length>=2&&S.destinationScope==='nearby')
           d.dispatchEvent(new Event('input',{bubbles:true}));
       }
     });
   },260);
 };
 inp.onblur=()=>setTimeout(()=>box.classList.remove('show'),180);
}

function realisticRoadMinutes(km,providerMin){
 const k=Math.max(0,Number(km)||0),raw=Math.max(1,Number(providerMin)||1);
 // DBest ETA sanity floor: provider ETA is respected when higher, but never allow
 // implausibly fast road time. Speed bands reflect normal Indian road conditions.
 const avgKmph=k<=10?27:k<=30?32:k<=80?40:48;
 const floor=Math.max(2,Math.ceil((k/avgKmph)*60));
 return Math.max(Math.round(raw),floor)
}
async function routeOSRM(stops=S.stops||[]){
 const round=S.mode!=='rental'&&S.tripType==='roundtrip';
 const outward=[S.p,...stops,S.d].filter(Boolean);
 const journey=async points=>{
  const coords=points.map(x=>`${x.lng},${x.lat}`).join(';');
  const url=`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`;
  const response=await fetch(url,{cache:'no-store'});
  if(!response.ok)throw new Error('Road route HTTP '+response.status);
  const json=await response.json(),route=json.routes?.[0];
  if(json.code!=='Ok'&&json.code!==undefined)throw new Error('Road route '+json.code);
  if(!route||!Number.isFinite(route.distance)||!Number.isFinite(route.duration)||route.distance<=0)
   throw new Error('No valid road route');
  return {km:route.distance/1000,min:Math.max(1,route.duration/60),
   geo:Array.isArray(route.geometry?.coordinates)?route.geometry.coordinates:[]};
 };
 if(!round){
  const leg=await journey(outward);
  const providerMin=Math.max(1,Math.round(leg.min));
  return {km:leg.km,min:realisticRoadMinutes(leg.km,providerMin),
   providerMin,geo:leg.geo,roundTripRouted:false};
 }
 // Asking OSRM to solve P → D → P as one continuous waypoint route can
 // impose a long U-turn detour. Quote both real road directions independently.
 // The return travels from D directly back to P; outward stops stay outward.
 const [onward,back]=await Promise.all([journey(outward),journey([S.d,S.p])]);
 const km=onward.km+back.km,providerMin=Math.max(1,Math.round(onward.min+back.min));
 const geo=onward.geo.concat(back.geo.length?back.geo.slice(1):[]);
 const imbalance=Math.max(onward.km,back.km)/Math.max(.1,Math.min(onward.km,back.km));
 return {km,min:realisticRoadMinutes(km,providerMin),providerMin,geo,
  roundTripRouted:true,legs:{outwardKm:onward.km,returnKm:back.km},
  routeWarning:imbalance>1.5&&Math.abs(onward.km-back.km)>2
   ?'Road distance differs significantly between the outward and return journeys. Verify before booking.'
   :''};
}
async function continueRide(){
 if(S.tripType==='carpool'){S.schedule='later';if(!validCabSchedule(S.scheduledAt))return say('Choose a Car Pool departure at least 10 minutes ahead and within the next 90 days.');if(!S.carpoolName||S.carpoolMobile.length!==10)return say('Please enter passenger name and 10-digit mobile.');if(S.carpoolVehicle==='Sedan'&&S.carpoolSeats>3)return say('Sedan Car Pool supports up to 3 passenger seats.');}
 if(S.schedule==='later'&&!S.scheduledAt)return say('Please select schedule date and time.');if(S.rider==='other'&&(!S.riderName||S.riderMobile.length!==10))return say('Please enter rider name and 10-digit mobile.');if(S.rider==='other'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(S.riderEmail))return say('Please enter a valid rider email for the invoice.');
 const b=$('cab6Go');if(b){b.disabled=true;b.textContent='Checking route…'}
 try{if(!S.p)S.p=await geocodeText($('cab6P')?.value);if(S.mode!=='rental'&&!S.d)S.d=await geocodeText($('cab6D')?.value,'d');if(S.mode!=='rental'){const stopTexts=qa('.cab6StopInput').map(x=>String(x.value||'').trim()).filter(Boolean).slice(0,3);S.stops=[];for(const t of stopTexts){const p=await geocodeText(t);if(!p)return say('Please enter a valid stop location.');S.stops.push(p)}}if(!S.p||S.mode!=='rental'&&!S.d)return say(S.mode==='rental'?'Please enter a valid pickup location.':'Please enter valid pickup and destination.');if(S.mode==='rental'){S.route={km:S.rentalKm,min:S.rentalHours*60,geo:[]};return vehicles()}const estimateKey=cabEstimateSignature();S.route=cabEstimateResult&&cabEstimateResult.key===estimateKey&&Date.now()-cabEstimateResult.at<60000?cabEstimateResult.route:await routeOSRM();saveRecent(S.d?.label||$('cab6D')?.value);if(S.tripType==='carpool')return createCarpoolRequest();const genieReview=new URLSearchParams(location.search).get('saathiConfirm')==='1';if(genieReview){const list=visibleVehicles();S.selected=list.some(v=>v.id==='sedan')?'sedan':(list[0]?.id||'auto');return confirmRide(S.selected)}vehicles()}catch(e){console.warn('Cab route error',e);say('Unable to calculate the route. Please try again.')}finally{if(b){b.disabled=false;b.textContent=S.tripType==='carpool'?'Find / Create Pool':'Search Rides'}}
}
async function carpoolApi(action,extra={}){
 const base=String(cfg().supabaseUrl||'').replace(/\/$/,'');
 const key=String(cfg().supabasePublishableKey||'');
 if(!base||!key)throw new Error('service_unavailable');
 const res=await fetch(base+'/functions/v1/carpool-live',{method:'POST',cache:'no-store',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({action,...extra})});
 const d=await res.json().catch(()=>({}));if(!res.ok)throw new Error(d.error||'carpool_request_failed');return d
}
function poolStatusScreen(d,mobile){
 const pool=d.pool||{},req=d.request||{},job=d.job||{},driver=d.driver||{},poolStatus=d.poolStatus||pool.status||'Forming';
 const perSeat=Number(d.perSeatFare??req.seat_fare??pool.per_seat_fare??0);
 const seats=Number(d.seatsRequested??req.seats_requested??S.carpoolSeats??1);
 const total=Number(d.totalAmount??(perSeat*seats));
 const held=Number(d.heldSeats??pool.held_seats??seats),confirmed=Number(d.confirmedSeats??pool.confirmed_seats??0);
 const totalSeats=Number(d.totalSeats??pool.total_seats??(String(d.vehicleType||pool.vehicle_type)==='SUV'?5:3));
 const minReady=Number(d.minimumConfirmedSeats??(String(d.vehicleType||pool.vehicle_type)==='SUV'?3:2));
 const id=String(d.id||req.id||S.carpoolRequestId||''),vehicle=String(d.vehicleType||pool.vehicle_type||S.carpoolVehicle||'');
 const scheduled=d.scheduledAt||pool.scheduled_at||req.scheduled_at||S.scheduledAt,dt=new Date(scheduled),time=Number.isFinite(dt.getTime())?dt.toLocaleString():String(scheduled||'');
 const paid=String(req.payment_status||d.paymentStatus||'')==='Paid'||d.carpoolPaymentVerified===true;
 const ready=['Ready','Assigned','In Progress','Completed'].includes(String(poolStatus));
 const assigned=!!driver?.name||String(poolStatus)==='Assigned'||String(poolStatus)==='In Progress';
 const pin=d.startPin||'';
 const jobStatus=job?.status||'';
 screen(`<div class="cab6PoolSuccess"><div style="display:flex;justify-content:space-between;gap:10px;align-items:start"><div><div style="display:inline-block;padding:5px 8px;border-radius:999px;background:#eef4ff;color:#1f5cf3;font-size:9px;font-weight:900">CAR POOL</div><h2 style="margin-top:8px">${assigned?'Vaahak Assigned':ready?'Pool Ready':'Pool Forming'}</h2></div><span style="padding:6px 9px;border-radius:999px;background:${ready?'#e9f9ef':'#fff6df'};color:${ready?'#17633f':'#8a5b00'};font-size:9px;font-weight:900">${esc(String(poolStatus).toUpperCase())}</span></div><div class="cab6PoolId">${esc(id)}</div><div class="cab6RouteRow"><small>Route</small><b>${esc(S.p?.label||req.pickup||pool.pickup||'')} → ${esc(S.d?.label||req.dropoff||pool.dropoff||'')}</b></div><div class="cab6RouteRow"><small>Schedule</small><b>${esc(time)}</b></div><div class="cab6Meta" style="margin-top:10px"><div><small>Vehicle</small><b>${esc(vehicle)}</b></div><div><small>Seats held</small><b>${held} / ${totalSeats}</b></div><div><small>Paid seats</small><b>${confirmed}</b></div><div><small>Ready from</small><b>${minReady} seats</b></div></div><div class="cab6Fare"><div><small style="color:#858da0;font-size:9px">Per-seat fare</small><strong>₹${perSeat}</strong></div><div style="text-align:right"><small style="color:#858da0;font-size:9px">Your total</small><div style="font-size:20px;font-weight:950;color:#172960">₹${total}</div></div></div>${paid?'<div class="cab6RouteRow"><small>Payment</small><b style="color:#17633f">✓ Razorpay Verified</b></div>':''}${driver?.name?`<div class="cab6RouteRow"><small>Vaahak</small><b>${esc(driver.name)} • ${esc(driver.vehicle||vehicle)}${driver.vehicleNo?' • '+esc(driver.vehicleNo):''}</b></div>`:''}${pin?`<div style="margin:12px 0;padding:13px;border-radius:16px;background:#f2f6ff;text-align:center"><small style="display:block;color:#667085">POOL START PIN</small><b style="font-size:28px;letter-spacing:6px;color:#174da8">${esc(pin)}</b></div>`:''}${jobStatus?`<div class="cab6RouteRow"><small>Ride status</small><b>${esc(jobStatus)}</b></div>`:''}<p style="font-size:10px;color:#68758b;line-height:1.5">${paid?(ready?'Your paid seat is confirmed. The shared Vaahak job is being handled as one pooled ride.':'Your seat is paid and confirmed. DBest is waiting for enough paid seats to make this pool operational.'):'Paying confirms and reserves your seat. Unpaid seat holds are not counted for Vaahak dispatch.'}</p>${paid?'<button type="button" id="cab6PoolRefresh" class="cab6Book">Refresh Pool Status</button>':'<button type="button" id="cab6PoolPay" class="cab6Book">Pay & Confirm Seat • ₹'+total+'</button><button type="button" id="cab6PoolCancel" class="btn soft wide" style="margin-top:8px">Cancel Request</button>'}</div>`,'DBEST_CAB_SELECTED_UI.returnToSearch()');
 if($('cab6PoolPay'))$('cab6PoolPay').onclick=()=>payCarpoolSeat(id,mobile,total,req.name||S.carpoolName||'DBest Passenger');
 if($('cab6PoolRefresh'))$('cab6PoolRefresh').onclick=()=>refreshCarpool(id,mobile);
 if($('cab6PoolCancel'))$('cab6PoolCancel').onclick=()=>cancelCarpool(id,mobile)
}
async function carpoolJson(url,payload){
 const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}),j=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error(j.error||j.message||('HTTP '+r.status));return j
}
async function payCarpoolSeat(id,mobile,total,name){
 if(cabQaPreview())return say('QA PREVIEW ONLY: Car Pool payments are disabled. No transaction created.');
 const btn=$('cab6PoolPay');if(btn){btn.disabled=true;btn.textContent='Opening Razorpay…'}
 try{
  const order=await carpoolJson('/api/razorpay/create-order',{kind:'carpool_seat',dbestRef:id,mobile,section:'Cab',sub:'Car Pool'});
  if(Number(order.amount)!==Math.round(Number(total)*100))throw new Error('Secure Car Pool amount mismatch');
  if(!window.Razorpay)await loadScript('https://checkout.razorpay.com/v1/checkout.js','cab6-razorpay');
  await new Promise((resolve,reject)=>{
   let settled=false;const done=(fn,v)=>{if(settled)return;settled=true;fn(v)};
   const rz=new window.Razorpay({key:order.keyId,amount:order.amount,currency:order.currency||'INR',name:'DBest',description:'DBest Car Pool Seat',order_id:order.orderId,prefill:{name:name||'',contact:mobile||''},notes:{dbest_ref:id},handler:async response=>{try{const verified=await carpoolJson('/api/razorpay/verify-payment',{...response,dbestRef:id,kind:'carpool_seat'});if(!verified?.verified)throw new Error('Payment verification failed');done(resolve,verified)}catch(e){done(reject,e)}},modal:{ondismiss:()=>done(reject,new Error('Payment cancelled'))}});
   rz.on('payment.failed',r=>done(reject,new Error(r?.error?.description||'Payment failed')));rz.open()
  });
  say('Car Pool seat payment verified.');await refreshCarpool(id,mobile)
 }catch(e){say(String(e?.message||'Unable to complete Car Pool payment.'))}
 finally{if(btn){btn.disabled=false;btn.textContent='Pay & Confirm Seat • ₹'+total}}
}
async function createCarpoolRequest(){
 if(cabQaPreview())return say('QA PREVIEW ONLY: Car Pool form verified. Real request creation is disabled to protect active customers.');
 if(!validCabSchedule(S.scheduledAt))return say('Choose a departure within the next 90 days.');
 const b=$('cab6Go');if(b){b.disabled=true;b.textContent='Finding pool…'}
 try{
  const d=await carpoolApi('create',{name:S.carpoolName,mobile:S.carpoolMobile,pickup:pickupDisplayLabel(),dropoff:S.d?.label||'',pickupLat:S.p?.lat,pickupLng:S.p?.lng,dropLat:S.d?.lat,dropLng:S.d?.lng,distanceKm:S.route?.km||0,scheduledAt:S.scheduledAt,seatsRequested:S.carpoolSeats,vehiclePref:S.carpoolVehicle});
  S.carpoolRequestId=d.id||'';try{localStorage.setItem('dbest_carpool_last',JSON.stringify({id:d.id,mobile:S.carpoolMobile}))}catch(_){}
  poolStatusScreen(d,S.carpoolMobile);
 }catch(e){console.warn('Car Pool request failed',e);const m=String(e.message||'');say(m==='recent_request_already_exists'?'A recent Car Pool request already exists for this mobile.':m==='schedule_must_be_future'?'Choose a time at least 10 minutes from now.':m==='seat_limit_for_vehicle'?'Sedan supports up to 3 pooled passenger seats.':'Unable to create Car Pool request. Please retry.')}
 finally{if(b){b.disabled=false;b.textContent='Find / Create Pool'}}
}
async function confirmCarpool(id,mobile){
 if(cabQaPreview())return say('QA PREVIEW ONLY: Confirming Car Pool seats is disabled.');
 try{const d=await carpoolApi('confirm',{id,mobile});d.confirmed=true;poolStatusScreen(d,mobile);say('Your Car Pool seat is confirmed.')}catch(e){const m=String(e.message||'');say(m==='confirmation_expired'?'Seat hold expired. Please create a new Car Pool request.':'Unable to confirm seat. Please retry.')}
}
async function refreshCarpool(id,mobile){
 try{const d=await carpoolApi('status',{id,mobile});poolStatusScreen(d,mobile)}catch(e){say('Unable to refresh Car Pool status.')}
}
async function cancelCarpool(id,mobile){
 try{await carpoolApi('decline',{id,mobile});try{localStorage.removeItem('dbest_carpool_last')}catch(_){}say('Car Pool request cancelled.');open()}catch(e){say(String(e?.message||'')==='paid_request_refund_required'?'Paid Car Pool cancellation requires a refund workflow. Please contact DBest support.':'Unable to cancel Car Pool request.')}
}
function roundRules(){try{const x=JSON.parse(localStorage.getItem('d2_ride_config')||'null'),r=x?.roundTripRules||{};return{sedan:{perKm:Number(r.sedan?.perKm||15),nightHalt:Number(r.sedan?.nightHalt||1000)},suv:{perKm:Number(r.suv?.perKm||18),nightHalt:Number(r.suv?.nightHalt||1500)}}}catch(e){return{sedan:{perKm:15,nightHalt:1000},suv:{perKm:18,nightHalt:1500}}}}function visibleVehicles(){return S.mode==='rental'||S.tripType!=='roundtrip'?VEH:VEH.filter(v=>v.id==='sedan'||v.id==='suv')}function totalKm(){const k=S.route?.km||S.rentalKm;return S.mode!=='rental'&&S.tripType==='roundtrip'&&!S.route?.roundTripRouted?k*2:k}function totalMin(){if(S.mode==='rental')return S.rentalHours*60;const routeMin=realisticRoadMinutes(Number(S.route?.km||0),Number(S.route?.min||1));return S.tripType==='roundtrip'&&!S.route?.roundTripRouted?routeMin*2:routeMin}function fare(v){
 const k=S.route?.km||S.rentalKm;
 if(S.mode!=='rental'&&S.tripType==='roundtrip'){const rr=roundRules()[v.id];if(!rr)return 0;return Math.round(totalKm()*rr.perKm+(S.nightHalt?rr.nightHalt:0))}
 if(S.mode!=='rental'&&S.tripType!=='roundtrip'){const competitive=window.DBEST_CAB_COMPETITIVE_FARES?.fare(v.id,k);if(competitive!=null)return competitive}
 const subtotal=Math.max(v.min,v.base+v.km*k);
 return Math.round((subtotal*Number(fareConfig?.surge??1)+Number(fareConfig?.platformFee??15))*(1+Number(fareConfig?.taxPercent??0)/100));
}
// No confirmed online Vaahak position is available on this quote screen.
// Never manufacture a pickup ETA from the vehicle type.
function vehCard(v){const rr=S.tripType==='roundtrip'?roundRules()[v.id]:null;return `<button type="button" class="cab6Veh ${S.selected===v.id?'on':''}" data-v="${v.id}"><span class="photo"><img src="${IMG[v.id]}" alt="${esc(v.name)}" loading="eager"></span><b>${esc(v.name)}${S.tripType==='roundtrip'?'<span style="display:block;font-size:7px;color:#315efb;margin-top:2px">ROUND TRIP</span>':''}</b><small>${v.seats} seat${v.seats>1?'s':''}${rr?' • ₹'+rr.perKm+'/km':''}</small><small style="color:#315efb;font-weight:900;margin-top:2px">Pickup ETA after assignment</small><strong>₹${fare(v)}</strong></button>`}
function mapBlock(title,id='cab6Map'){return `<div class="cab6MapFrame"><div id="${id}" class="cab6Map"></div><div class="cab6MapShade"></div><div class="cab6RoutePill">${esc(title)}</div></div>`}
async function renderRealMap(id){
 const el=$(id);if(!el)return;
 try{const L=await initLeaflet();destroyMap();S.map=L.map(el,{zoomControl:true,attributionControl:true,preferCanvas:true});L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(S.map);
 if(S.mode==='rental'){S.map.setView([S.p.lat,S.p.lng],14);L.circleMarker([S.p.lat,S.p.lng],{radius:8,weight:4,color:'#fff',fillColor:'#56dfea',fillOpacity:1}).addTo(S.map);return}
 const pts=(S.route?.geo||[]).map(c=>[c[1],c[0]]);if(pts.length){S.layer=L.polyline(pts,{weight:5,opacity:1,color:'#55ddea',lineCap:'round'}).addTo(S.map);S.map.fitBounds(S.layer.getBounds(),{padding:[42,42]})}else S.map.setView([(S.p.lat+S.d.lat)/2,(S.p.lng+S.d.lng)/2],13);
 L.circleMarker([S.p.lat,S.p.lng],{radius:8,weight:4,color:'#fff',fillColor:'#56dfea',fillOpacity:1}).addTo(S.map);(S.stops||[]).forEach((p,i)=>L.circleMarker([p.lat,p.lng],{radius:7,weight:3,color:'#fff',fillColor:'#f6a623',fillOpacity:1}).bindTooltip('Stop '+(i+1)).addTo(S.map));L.circleMarker([S.d.lat,S.d.lng],{radius:8,weight:4,color:'#fff',fillColor:'#56dfea',fillOpacity:1}).addTo(S.map);setTimeout(()=>S.map?.invalidateSize?.(),120)
 }catch(e){console.warn('Map render failed',e);el.innerHTML='<div style="height:100%;display:grid;place-items:center;color:#fff;background:linear-gradient(145deg,#171d49,#292f70)"><b>Route ready</b></div>'}
}
async function vehicles(){
 if(!await refreshFareConfig(true)){say('Live Cab rates are unavailable. Please retry before choosing a vehicle.');return}
 const list=visibleVehicles();if(!list.some(v=>v.id===S.selected))S.selected=list[0]?.id||'sedan';const k=totalKm(),m=totalMin(),title=`${pickupDisplayLabel()||'Pickup'} → ${S.mode==='rental'?'Hourly Rental':S.d?.label||'Destination'}${S.tripType==='roundtrip'?' → Return':''}`;
 screen(`<div class="cab6Sheet"><div class="cab6SheetHead"><b>Choose a ride</b><small>${S.tripType==='roundtrip'?'Same vehicle • Return included • Tolls extra':'Upfront fare'}</small></div><div class="cab6Meta"><div><small>${S.tripType==='roundtrip'?'Total round-trip distance':'Road distance'}</small><b>${k.toFixed(1)} km</b></div><div><small>${S.tripType==='roundtrip'?'Total driving time':'Travel time'}</small><b>~${m} min</b></div></div>${S.tripType==='roundtrip'&&S.route?.legs?'<div class="cab6Legs" style="font-size:12px;color:#52627e;margin:12px 4px 4px">Outward: '+S.route.legs.outwardKm.toFixed(1)+' km · Return: '+S.route.legs.returnKm.toFixed(1)+' km'+(S.route.routeWarning?'<div style="font-weight:700;color:#aa5115;margin-top:5px">'+esc(S.route.routeWarning)+'</div>':'')+'</div>':''}<div class="cab6RouteSummary"><div><small>Pickup</small><b>${esc(pickupDisplayLabel()||'Pickup')}</b></div><div><small>${S.mode==='rental'?'Package':'Destination'}</small><b>${esc(S.mode==='rental'?`${S.rentalHours} Hours / ${S.rentalKm} km`:S.d?.label||'Destination')}</b></div></div><div class="cab6Vehicles">${list.map(vehCard).join('')}</div><button type="button" id="cab6Book" class="cab6Book">Continue with ${esc(list.find(v=>v.id===S.selected)?.name||'Ride')}</button></div>`,'DBEST_CAB_SELECTED_UI.returnToSearch()');
 qa('[data-v]').forEach(b=>b.onclick=()=>{S.selected=b.dataset.v;qa('[data-v]').forEach(x=>x.classList.toggle('on',x===b));$('cab6Book').textContent='Continue with '+(list.find(v=>v.id===S.selected)?.name||'Ride')});$('cab6Book').onclick=()=>confirmRide(S.selected)
}
function confirmRide(id){
 const v=VEH.find(x=>x.id===id);if(!v)return;const amt=fare(v),scheduleLabel=S.schedule==='later'&&S.scheduledAt?new Date(S.scheduledAt).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'}):'As soon as possible',title=S.mode==='rental'?`${S.rentalHours} Hours / ${S.rentalKm} km`:`${pickupDisplayLabel()||'Pickup'} → ${S.d?.label||'Destination'}${S.tripType==='roundtrip'?' → '+(S.p?.label||'Pickup'):''}`;
 screen(`<div class="cab6ConfirmMap">${mapBlock(title)}</div><div class="cab6Confirm"><div class="cab6VehicleHero"><div class="pic"><img src="${IMG[v.id]}" alt="${esc(v.name)}"></div><div><b style="font-size:16px">${esc(v.name)}</b><div style="font-size:9px;color:#7d8597">${v.seats} seats • ~${totalMin()} min</div></div></div><div class="cab6RouteRow"><small>Pickup</small><b>${esc(pickupDisplayLabel())}</b></div>${S.mode!=='rental'&&(S.stops||[]).length?`<div class="cab6RouteRow"><small>Stops</small><b>${S.stops.map((s,i)=>`${i+1}. ${esc(s?.label||'')}`).join(' • ')}</b></div>`:''}<div class="cab6RouteRow"><small>${S.mode==='rental'?'Package':'Destination'}</small><b>${esc(S.mode==='rental'?`${S.rentalHours} Hours / ${S.rentalKm} km`:S.d?.label||'')}</b></div>${S.schedule==='later'?`<div class="cab6RouteRow"><small>Pickup time</small><b>${esc(scheduleLabel)}</b></div>`:''}<div class="cab6Fare"><div><small style="color:#858da0;font-size:9px">Estimated fare</small><strong>₹${amt}</strong></div><div style="text-align:right;color:#7c8498;font-size:8px">${totalKm().toFixed(1)} km<br>~${totalMin()} min</div></div><button type="button" id="cab6ChangeVehicle" style="margin:10px 0;width:100%;border:1px solid #d8e1ef;border-radius:12px;background:#fff;color:#2255a4;padding:11px;font-weight:800">Change vehicle</button><div class="cab6Pay"><label><input type="radio" name="cab6pay" value="cash" checked> Cash</label><label><input type="radio" name="cab6pay" value="upi"> UPI</label></div><button type="button" id="cab6ConfirmBook" class="cab6Book">Book ${esc(v.name)}</button></div>`,'DBEST_CAB_SELECTED_UI.vehicles()');
 $('cab6ConfirmBook').onclick=()=>book(id);const changeVehicle=$('cab6ChangeVehicle');if(changeVehicle)changeVehicle.onclick=()=>vehicles();setTimeout(()=>renderRealMap('cab6Map'),40)
}
let bookingFareCheckPending=false;
async function book(id){
 const selected=VEH.find(v=>v.id===id);if(!selected||bookingFareCheckPending)return;
 bookingFareCheckPending=true;
 try{
 const reviewedFare=fare(selected);
 if(!await refreshFareConfig(true)){say('Unable to verify live Cab rates. Please try again.');return}
 if(fare(selected)!==reviewedFare){say('Cab fare changed. Please review the updated amount.');confirmRide(id);return}
 const pay=q('input[name="cab6pay"]:checked')?.value||'cash';try{if(typeof window.bookRide==='function'){window.rideDraft=window.rideDraft||{};const round=S.mode!=='rental'&&S.tripType==='roundtrip';Object.assign(window.rideDraft,{quotedFare:fare(VEH.find(x=>x.id===id)||{base:0,km:0,min:0}),pickup:pickupDisplayLabel(),pickupInstructions:String(S.pickupNote||'').trim(),pickupCoords:(S.p&&Number.isFinite(S.p.lat)&&Number.isFinite(S.p.lng))?{lat:S.p.lat,lng:S.p.lng,label:pickupDisplayLabel()}:null,stops:(S.stops||[]).map(x=>x?.label||'').filter(Boolean),stopCoords:(S.stops||[]).filter(x=>Number.isFinite(x?.lat)&&Number.isFinite(x?.lng)).map(x=>({lat:x.lat,lng:x.lng,label:x.label||''})),drop:S.mode==='rental'?`${S.rentalHours} Hours / ${S.rentalKm} km`:S.d?.label||'',dropCoords:(S.mode!=='rental'&&S.d&&Number.isFinite(S.d.lat)&&Number.isFinite(S.d.lng))?{lat:S.d.lat,lng:S.d.lng,label:S.d.label||''}:null,distance:round?totalKm():S.route.km,roundTripDistance:round?totalKm():null,estimatedMinutes:round?totalMin():S.route.min,selected:id,schedule:S.schedule,scheduledAt:S.scheduledAt,rider:S.rider,riderName:S.riderName,riderMobile:S.riderMobile,riderEmail:S.riderEmail,mode:S.mode,bookingType:S.mode==='rental'?'Rental':(round?'Round Trip':'Ride'),tripType:round?'roundtrip':'oneway',roundTrip:round,sameVehicle:round,returnPickup:round?(S.d?.label||''):null,returnDrop:round?pickupDisplayLabel():null,nightHalt:round&&S.nightHalt,tollsExtra:round,rentalHours:S.rentalHours,rentalKm:S.rentalKm});const f=document.createElement('form');f.innerHTML=`<input name="payment" value="${esc(pay)}">`;return await window.bookRide({preventDefault(){},target:f},id)}}catch(e){console.warn('Booking handoff failed',e)}say('Ride details are ready. Please retry booking.')
 }finally{bookingFareCheckPending=false}
}
// Preserve the actual pins chosen in this search. A displayed address may be
// a short Plus Code and must never replace these coordinates by re-geocoding.
function getSelectedLocations(){
 const point=(p,id)=>{
  const value=String($(id)?.value||'').trim();
  if(!p||!value||value!==String(p.label||'').trim()||
     !Number.isFinite(p.lat)||!Number.isFinite(p.lng)||
     Math.abs(p.lat)>90||Math.abs(p.lng)>180)return null;
  return {lat:p.lat,lng:p.lng,label:p.label,source:p.source||'selected'};
 };
 return {p:point(S.p,'cab6P'),d:point(S.d,'cab6D'),destinationScope:S.destinationScope};
}
const api={version:VERSION,open,vehicles,confirm:confirmRide,returnToSearch,goCabHome,getSelectedLocations};
window.DBEST_CAB_SELECTED_UI=api;window.DBEST_CAB_GOOGLE=api;window.DBEST_CAB_MAPPLS_RENTAL=api;window.DBEST_ACTIVE_CAB_VERSION='SELECTED_REALMAP_V6';window.openRidePlatform=open;css();
})();

