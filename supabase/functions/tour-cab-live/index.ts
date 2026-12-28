import { createClient } from "npm:@supabase/supabase-js@2";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-dbest-member-token, x-dbest-owner-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store"
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
async function hash(s: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(bytes)).map(x => x.toString(16).padStart(2, "0")).join("");
}
function point(p: any) {
  if (!p || typeof p.label !== "string" || !p.label.trim() || p.label.length > 250 ||
      typeof p.lat !== "number" || typeof p.lng !== "number" ||
      !Number.isFinite(p.lat) || !Number.isFinite(p.lng) ||
      p.lat < 5 || p.lat > 38 || p.lng < 67 || p.lng > 98) throw new Error("invalid_location");
  return { label: p.label.trim(), lat: p.lat, lng: p.lng };
}
function itinerary(raw: any) {
  if (!raw || !Array.isArray(raw.stops) || raw.stops.length > 8) throw new Error("invalid_itinerary");
  const pickup = point(raw.pickup), destination = point(raw.destination);
  const stops = raw.stops.map(point);
  const drop = raw.returnToPickup === true ? pickup : (stops.at(-1) || destination);
  const start = String(raw.start || ""), end = String(raw.end || "");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(end)) throw new Error("invalid_dates");
  const a = new Date(start + "+05:30"), b = new Date(end + "+05:30");
  if (!Number.isFinite(+a) || !Number.isFinite(+b) || +b <= +a || +a < Date.now() - 60000 || +b - +a > 31 * 86400000) throw new Error("invalid_dates");
  const passengers = Number(raw.passengers);
  if (!Number.isInteger(passengers) || passengers < 1 || passengers > 60) throw new Error("invalid_passengers");
  const days = Math.round((Date.parse(end.slice(0,10)) - Date.parse(start.slice(0,10))) / 86400000) + 1;
  return { pickup, destination, stops, drop, start, end, passengers, returnToPickup: raw.returnToPickup === true, days };
}
async function route(t: ReturnType<typeof itinerary>) {
  const pts = [t.pickup, t.destination, ...t.stops, ...(t.returnToPickup ? [t.pickup] : [])];
  const coords = pts.map(p => p.lng + "," + p.lat).join(";");
  let res: Response;
  try {
    res = await fetch("https://router.project-osrm.org/route/v1/driving/" + coords + "?overview=false&steps=false", { signal: AbortSignal.timeout(12000) });
  } catch { throw new Error("route_unavailable"); }
  if (!res.ok) throw new Error("route_unavailable");
  const data = await res.json();
  const r = data.routes?.[0];
  if (!r || !Number.isFinite(r.distance) || !Number.isFinite(r.duration) || r.distance <= 0) throw new Error("route_unavailable");
  return { km: Math.ceil(r.distance / 1000), minutes: Math.ceil(r.duration / 60) };
}
function price(t: ReturnType<typeof itinerary>, r: {km:number;minutes:number}, v: any) {
  const billKm = Math.max(r.km, Math.max(250, Number(v.min_km_day)) * t.days);
  const vehicle = round(billKm * Number(v.rate_per_km));
  const driver = round(t.days * Number(v.driver_day));
  const night = round(Math.max(0,t.days - 1) * Number(v.night_halt));
  const cost = round(vehicle + driver + night);
  const total = Math.ceil(cost / 0.95);
  return { internal: cost, public: {
    vehicleKey: v.vehicle_key, label: v.label, seats: v.seats, total,
    routeKm: r.km, driveMinutes: r.minutes, billKm, days: t.days,
    included: ["Vehicle and fuel", "Driver allowance", "Night halt allowance when applicable"],
    extras: ["Tolls", "Parking", "State permits and applicable taxes"],
    note: "Indicative estimate. Supplier availability and any extra charges require confirmation."
  }};
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", {headers});
  if (req.method !== "POST") return reply({error:"method_not_allowed"},405);
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {auth:{persistSession:false,autoRefreshToken:false}});
    const raw = await req.text();
    if (raw.length > 16000) return reply({error:"request_too_large"},413);
    const body = JSON.parse(raw);
    if (["owner_list","owner_update","owner_rates","owner_rate_update"].includes(body.action)) {
      const ownerToken = (req.headers.get("x-dbest-owner-token") || "").trim();
      if (!ownerToken || ownerToken.length > 512) return reply({error:"owner_session_required"},401);
      const {data:owner,error:oe} = await sb.rpc("validate_owner_session",{p_token:ownerToken});
      if (oe || !owner) return reply({error:"owner_session_invalid"},401);
      if (body.action === "owner_list") {
        const {data,error} = await sb.from("dbest_tour_requests").select("id,member_id,itinerary,vehicle_key,estimate,status,created_at,supplier_reference,confirmed_total,confirmation_note,booking_mode,advance_amount,payment_status,invoice_number").neq("status","awaiting_payment").order("created_at",{ascending:false}).limit(200);
        if(error) throw error;
        return reply({ok:true,requests:data});
      }
      if (body.action === "owner_rates") {
        const {data,error} = await sb.from("dbest_tour_vehicle_rates").select("*").order("rate_per_km");
        if(error) throw error;
        return reply({ok:true,rates:data});
      }
      if (body.action === "owner_rate_update") {
        const v=body.rate || {};
        if (!["sedan","ertiga","innova","crysta","traveller","urbania","bus_ac","bus_non_ac"].includes(v.vehicle_key) ||
          !Number.isFinite(Number(v.rate_per_km)) || Number(v.rate_per_km)<=0 || Number(v.rate_per_km)>1000 ||
          !Number.isInteger(Number(v.min_km_day)) || Number(v.min_km_day)<250 || Number(v.min_km_day)>2000 ||
          !Number.isFinite(Number(v.driver_day)) || Number(v.driver_day)<0 || Number(v.driver_day)>50000 ||
          !Number.isFinite(Number(v.night_halt)) || Number(v.night_halt)<0 || Number(v.night_halt)>50000 ||
          typeof v.enabled!=="boolean") return reply({error:"invalid_rate"},400);
        const {error} = await sb.from("dbest_tour_vehicle_rates").update({rate_per_km:Number(v.rate_per_km),min_km_day:Number(v.min_km_day),driver_day:Number(v.driver_day),night_halt:Number(v.night_halt),enabled:v.enabled,updated_at:new Date().toISOString()}).eq("vehicle_key",v.vehicle_key);
        if(error) throw error;
        return reply({ok:true});
      }
      if (!uuid.test(String(body.id||"")) || !["confirmed","declined"].includes(body.status)) return reply({error:"invalid_update"},400);
      const ref=String(body.supplierReference||"").trim().slice(0,120), note=String(body.note||"").trim().slice(0,500);
      const total=Number(body.confirmedTotal);
      if ((body.status==="confirmed" && (!ref || !Number.isFinite(total) || total<=0 || total>10000000)) || (body.status==="declined" && !note)) return reply({error:"invalid_update"},400);
      const {data:prior,error:priorError}=await sb.from("dbest_tour_requests").select("payment_status,advance_amount").eq("id",body.id).maybeSingle();
      if(priorError) throw priorError;
      if(body.status==="confirmed" && total<Number(prior?.advance_amount||0)) return reply({error:"invalid_update"},400);
      const refund=body.status==="declined"&&prior?.payment_status==="paid"?{payment_status:"refund_due"}:{};
      const {data,error} = await sb.from("dbest_tour_requests").update({...refund,status:body.status,supplier_reference:ref||null,confirmed_total:body.status==="confirmed"?total:null,confirmation_note:note||null,updated_at:new Date().toISOString()}).eq("id",body.id).eq("status","pending_supplier_confirmation").select("id").maybeSingle();
      if(error) throw error;
      if(!data) return reply({error:"request_already_updated"},409);
      return reply({ok:true});
    }
    if (body.action === "catalog" || body.action === "estimate" || body.action === "request") {
      const ip = (req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "unknown").split(",")[0].trim().slice(0,100);
      const clientHash = await hash((Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "") + ":" + ip);
      const {data:allowed,error:limitError} = await sb.rpc("dbest_tour_allow_estimate",{p_client_hash:clientHash});
      if (limitError || !allowed) return reply({error:"estimate_rate_limited"},429);
    }
    if (body.action === "catalog") {
      const {data:rates,error} = await sb.from("dbest_tour_vehicle_rates")
        .select("vehicle_key,label,seats,rate_per_km,min_km_day,driver_day")
        .eq("enabled",true);
      if (error || !rates?.length) throw new Error("rates_unavailable");
      return reply({ok:true,vehicles:rates.map(v=>({
        vehicleKey:v.vehicle_key,label:v.label,seats:v.seats,minKmDay:Math.max(250,Number(v.min_km_day)),
        fromDaily:Math.ceil(round(round(Math.max(250,Number(v.min_km_day))*Number(v.rate_per_km))+Number(v.driver_day))/0.95)
      }))});
    }
    if (body.action === "estimate") {
      const t = itinerary(body.itinerary);
      const {data:rates,error} = await sb.from("dbest_tour_vehicle_rates").select("*").eq("enabled",true);
      if (error || !rates?.length) throw new Error("rates_unavailable");
      const r = await route(t);
      return reply({ok:true,quotes:rates.filter(v=>Number(v.seats)>=t.passengers).map(v=>price(t,r,v).public)});
    }
    const token = (req.headers.get("x-dbest-member-token") || "").trim();
    if (!token || token.length > 512) return reply({error:"member_session_required"},401);
    const {data:session,error:se} = await sb.from("member_sessions_live").select("member_id").eq("token_hash",await hash(token)).gt("expires_at",new Date().toISOString()).maybeSingle();
    if (se || !session) return reply({error:"member_session_invalid"},401);
    if (body.action === "history") {
      const {data,error} = await sb.from("dbest_tour_requests").select("id,itinerary,vehicle_key,estimate,status,created_at,supplier_reference,confirmed_total,confirmation_note,booking_mode,advance_amount,payment_status,invoice_number,invoice_issued_at").eq("member_id",String(session.member_id)).order("created_at",{ascending:false}).limit(100);
      if(error) throw error;
      return reply({ok:true,requests:data});
    }
    if (!["estimate","request"].includes(body.action)) return reply({error:"invalid_action"},400);
    const member = String(session.member_id);
    if (body.action === "request") {
      if (!uuid.test(String(body.requestKey || ""))) return reply({error:"invalid_request_key"},400);
      const {data:existing,error} = await sb.from("dbest_tour_requests").select("id,estimate,status,booking_mode,advance_amount,payment_status,invoice_number,invoice_issued_at").eq("member_id",member).eq("request_key",body.requestKey).maybeSingle();
      if(error) throw error;
      if(existing) return reply({ok:true,request:existing});
    }
    const t = itinerary(body.itinerary);
    const {data:rates,error} = await sb.from("dbest_tour_vehicle_rates").select("*").eq("enabled",true);
    if(error || !rates?.length) throw new Error("rates_unavailable");
    const r = await route(t);
    const quotes = rates.filter(v => Number(v.seats) >= t.passengers).map(v => price(t,r,v));
    if (body.action === "estimate") return reply({ok:true,quotes:quotes.map(q=>q.public)});
    const q = quotes.find(q=>q.public.vehicleKey === body.vehicleKey);
    if (!q) return reply({error:"vehicle_unavailable"},400);
    if (Number(body.expectedTotal) !== q.public.total) return reply({error:"estimate_changed",quote:q.public},409);
    const mode=String(body.bookingMode||"zero");
    if(!["zero","advance_5"].includes(mode)) return reply({error:"invalid_booking_mode"},400);
    const advance=mode==="advance_5"?round(q.public.total*0.05):0;
    const bookingId=crypto.randomUUID(), now=new Date().toISOString();
    const {data:created,error:insertError} = await sb.from("dbest_tour_requests").insert({
      id:bookingId,booking_mode:mode,advance_amount:advance,
      status:mode==="advance_5"?"awaiting_payment":"pending_supplier_confirmation",
      payment_status:mode==="advance_5"?"pending":"not_collected",
      invoice_number:mode==="zero"?"DTI-"+bookingId.toUpperCase():null,
      invoice_issued_at:mode==="zero"?now:null,
      member_id:member,request_key:body.requestKey,itinerary:t,vehicle_key:body.vehicleKey,estimate:q.public,internal_cost:q.internal
    }).select("id,estimate,status,booking_mode,advance_amount,payment_status,invoice_number,invoice_issued_at").single();
    if(insertError) {
      if(insertError.code === "23505") {
        const {data:existing} = await sb.from("dbest_tour_requests").select("id,estimate,status,booking_mode,advance_amount,payment_status,invoice_number,invoice_issued_at").eq("member_id",member).eq("request_key",body.requestKey).maybeSingle();
        if(existing) return reply({ok:true,request:existing});
      }
      throw insertError;
    }
    return reply({ok:true,request:created});
  } catch(e) {
    const msg = e instanceof Error ? e.message : "";
    if (["invalid_location","invalid_itinerary","invalid_dates","invalid_passengers"].includes(msg)) return reply({error:msg},400);
    if (msg === "route_unavailable" || msg === "rates_unavailable") return reply({error:msg},503);
    console.error("tour cab request failed", e);
    return reply({error:"tour_service_unavailable"},500);
  }
});
