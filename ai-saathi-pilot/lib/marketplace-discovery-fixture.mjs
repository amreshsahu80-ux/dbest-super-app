// Isolated marketplace discovery adapter. No production calls or credentials.
export function discoverFixture({query,products,vendors,limit=5}) {
 if(typeof query!=="string"||!query.trim()||query.length>120) throw new Error("invalid_query");
 if(!Array.isArray(products)||!Array.isArray(vendors)) throw new Error("invalid_fixture");
 const words=query.trim().toLowerCase().split(/\s+/);
 const eligible=new Map(vendors.filter(v=>v.fixture===true&&v.eligible===true&&Number.isFinite(v.distance_km)&&v.distance_km>=0).map(v=>[v.id,v]));
 const matches=products.filter(p=>p.fixture===true&&p.active===true&&Number(p.stock)>0&&Number.isFinite(p.price)&&p.price>=0&&eligible.has(p.vendor_id)&&words.every(w=>String(p.name||"").toLowerCase().includes(w))).map(p=>({id:p.id,name:p.name,vendor_id:p.vendor_id,vendor_name:eligible.get(p.vendor_id).name,price:p.price,distance_km:eligible.get(p.vendor_id).distance_km,stock:p.stock}));
 matches.sort((a,b)=>a.distance_km-b.distance_km||a.price-b.price||String(a.id).localeCompare(String(b.id)));
 const seen=new Set();return {mode:"synthetic-fixture",orderable:false,results:matches.filter(p=>{if(seen.has(p.vendor_id))return false;seen.add(p.vendor_id);return true}).slice(0,Math.min(5,Math.max(1,Number.isInteger(limit)?limit:5)))};
}
