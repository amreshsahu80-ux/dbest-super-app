const crypto=require('crypto');
const url=String(process.env.SUPABASE_URL||'https://ydedmotbacnllkijzmvp.supabase.co').replace(/\/+$/,'');
const key=String(process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SUPABASE_SERVICE_KEY||process.env.SUPABASE_SECRET_KEY||'').trim();
const clean=(v,n=180)=>String(v??'').trim().slice(0,n);
async function sb(path){
 const r=await fetch(url+'/rest/v1/'+path,{headers:{apikey:key,Authorization:'Bearer '+key}});
 if(!r.ok)throw Error('database_unavailable');
 return r.json();
}
async function loadRide(token,id){
 token=clean(token,700);id=clean(id,120);
 if(!key)return {status:503};
 if(!token)return {status:401};
 if(!id)return {status:400};
 const hash=crypto.createHash('sha256').update(token).digest('hex');
 const sessions=await sb('member_sessions_live?token_hash=eq.'+hash+'&expires_at=gt.'+encodeURIComponent(new Date().toISOString())+'&select=member_id&limit=1');
 const member=clean(sessions?.[0]?.member_id,80);
 if(!member)return {status:401};
 const rides=await sb('vaahak_jobs_live?id=eq.'+encodeURIComponent(id)+'&customer_member_id=eq.'+encodeURIComponent(member)+'&kind=eq.ride&select=id,tx_id,customer_name,customer_mobile,customer_email,pickup,dropoff,distance_km,fare,vehicle_type,status,assigned_partner_id,completed_at,payment_method,payment_status,order_meta&limit=1');
 const r=rides?.[0];
 if(!r)return {status:404};
 if(r.status!=='Completed')return {status:409};
 const profiles=await sb('onboarding_records?kind=eq.member&external_id=eq.'+encodeURIComponent(member)+'&deleted_at=is.null&select=name,mobile,email&order=updated_at.desc&limit=1');
 const p=profiles?.[0]||{},mobile=v=>clean(v,30).replace(/\D/g,'').slice(-10);
 const different=!!(mobile(r.customer_mobile)&&mobile(p.mobile)&&mobile(r.customer_mobile)!==mobile(p.mobile));
 const customerDetails={name:clean(r.customer_name||p.name,120),mobile:clean(r.customer_mobile||p.mobile,30),
  email:clean(different&&clean(r.customer_email,254).toLowerCase()===clean(p.email,254).toLowerCase()?'':(r.customer_email||(!different?p.email:'')),254)};
 let partners=[];
 if(r.assigned_partner_id){
  const rows=await sb('vaahak_partners_live?id=eq.'+encodeURIComponent(r.assigned_partner_id)+'&select=name,vehicle,vehicle_no,territory_district,territory_state&limit=1');
  const v=rows?.[0];if(v)partners=[{role:'Vaahak',name:clean(v.name),serviceArea:[v.territory_district,v.territory_state].filter(Boolean).join(', '),orderId:clean(v.vehicle_no||v.vehicle,100)}];
 }
 const fare=Number(r.order_meta?.customerPayable??r.fare??0);
 return {status:200,data:{customerDetails,partners,transaction:{id:clean(r.id),date:r.completed_at,
  vehicle:clean(r.vehicle_type),pickup:clean(r.pickup,300),drop:clean(r.dropoff,300),
  distance:Number(r.distance_km)||0,amount:Number.isFinite(fare)?fare:0,
  paymentMethod:clean(r.payment_method),paymentStatus:clean(r.payment_status)}}};
}
module.exports={loadRide};
