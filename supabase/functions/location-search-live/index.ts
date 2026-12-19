import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store"
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: CORS });
const num = (v: unknown): number | null => v === null || v === undefined || v === "" ? null :
  Number.isFinite(Number(v)) ? Number(v) : null;
const clean = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim();
function distKm(a: number, b: number, c: number, d: number) {
  const r = (x: number) => x * Math.PI / 180;
  const z = Math.sin(r(c-a)/2)**2 + Math.cos(r(a))*Math.cos(r(c))*Math.sin(r(d-b)/2)**2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, z))));
}
function matchRank(label: string, q: string, kind="") {
  const norm = (s: string) => s.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const n=norm(label), t=norm(q);
  if (/^(railway|rail|train) (station|stations)$/.test(t) && /^(railway:station|railway:halt|railway:stop)$/.test(kind)) return 0;
  if (/^(bus|bus stop) (stand|station)$/.test(t) && /^(highway:bus_stop|amenity:bus_station)$/.test(kind)) return 0;
  return n.startsWith(t) ? 0 : n.includes(t) ? 1 : t.split(" ").every(w=>n.includes(w)) ? 2 : 3;
}
type Place = {lat:number;lon:number;label:string;detail:string;source:string;kind?:string;distanceKm?:number};
async function search(q:string, lat:number|null, lon:number|null, radius:number|null):Promise<Place[]> {
  const photon=new URL("https://photon.komoot.io/api/");
  photon.searchParams.set("q",q); photon.searchParams.set("limit","20");
  photon.searchParams.set("lang","en"); photon.searchParams.set("countrycode","IN");
  const nom=new URL("https://nominatim.openstreetmap.org/search");
  for(const [k,v] of Object.entries({format:"jsonv2",addressdetails:"1",limit:"20",countrycodes:"in",dedupe:"1",q})) nom.searchParams.set(k,v);
  if(lat!==null && lon!==null) {
    photon.searchParams.set("lat",String(lat)); photon.searchParams.set("lon",String(lon));
    photon.searchParams.set("zoom","14"); photon.searchParams.set("location_bias_scale","0.05");
    if(radius!==null) {
      const dy=radius/111.2, dx=dy/Math.max(0.2,Math.cos(lat*Math.PI/180));
      const west=Math.max(-180,lon-dx), east=Math.min(180,lon+dx);
      const south=Math.max(-90,lat-dy), north=Math.min(90,lat+dy);
      photon.searchParams.set("bbox",[west,south,east,north].join(","));
      nom.searchParams.set("viewbox",[west,north,east,south].join(","));
      nom.searchParams.set("bounded","1");
    }
  }
  const headers={"Accept-Language":"en","User-Agent":"DBestSuperApp/1.0 (+https://dbest4u.com)"};
  const [pr,nr]=await Promise.allSettled([
    fetch(photon,{headers,signal:AbortSignal.timeout(9500)}),
    fetch(nom,{headers,signal:AbortSignal.timeout(9500)})
  ]);
  const results:Place[]=[];
  if(pr.status==="fulfilled" && pr.value.ok) {
    const j:any=await pr.value.json().catch(()=>({}));
    for(const f of (j.features||[])) {
      const p=f.properties||{}, c=f.geometry?.coordinates||[], a=num(c[1]), b=num(c[0]);
      if(a===null||b===null)continue;
      const parts=[p.name,p.street,p.city||p.town||p.village,p.district,p.state].map(clean).filter(Boolean);
      results.push({lat:a,lon:b,label:parts.slice(0,3).join(", ")||q,detail:[p.district,p.state,p.country].map(clean).filter(Boolean).join(", "),source:"photon",kind:[p.osm_key,p.osm_value].filter(Boolean).join(":")});
    }
  }
  if(nr.status==="fulfilled" && nr.value.ok) {
    const j:any=await nr.value.json().catch(()=>[]);
    for(const x of (Array.isArray(j)?j:[])) {
      const a=num(x.lat), b=num(x.lon); if(a===null||b===null)continue;
      const p=x.address||{};
      results.push({lat:a,lon:b,label:clean(x.display_name)||q,detail:[p.city||p.town||p.village,p.state,p.postcode,p.country].map(clean).filter(Boolean).join(", "),source:"nominatim",kind:[x.category||x.class,x.type].filter(Boolean).join(":")});
    }
  }
  return results;
}
Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:CORS});
  if(req.method!=="POST")return json({error:"method_not_allowed"},405);
  try {
    const body=await req.json().catch(()=>({}));
    const q=clean(body?.q).slice(0,220), lat=num(body?.lat), lon=num(body?.lon??body?.lng);
    if(q.length<2)return json({results:[]});
    const located=lat!==null&&lon!==null&&Math.abs(lat)<=90&&Math.abs(lon)<=180;
    const nearby=body?.nearby===true&&located;
    const limit=Math.max(1,Math.min(500,num(body?.radiusKm)??500));
    let rows=await search(q,located?lat:null,located?lon:null,nearby?Math.min(30,limit):null);
    if(nearby&&rows.length===0&&limit>30) rows.push(...await search(q,lat,lon,limit));
    const seen=new Set<string>();
    const ranked=rows.map(x=>({...x,distanceKm:located?distKm(lat!,lon!,x.lat,x.lon):undefined,rank:matchRank(x.label,q,x.kind)}))
      .filter(x=>!nearby||x.distanceKm!<=limit)
      .filter(x=>{const k=x.lat.toFixed(4)+","+x.lon.toFixed(4);if(seen.has(k))return false;seen.add(k);return true;});
    const band=(d:number)=>d<=30?0:d<=100?1:2;
    ranked.sort((a,b)=>nearby?
      band(a.distanceKm!)-band(b.distanceKm!)||a.rank-b.rank||a.distanceKm!-b.distanceKm!:
      a.rank-b.rank||(located?a.distanceKm!-b.distanceKm!:0));
    return json({results:ranked.slice(0,18).map(({rank,...x})=>x)});
  } catch {return json({error:"location_search_failed"},500);}
});
