function clean(v,n=500){return String(v??'').trim().slice(0,n);}
function unique(values){return [...new Set(values.map(v=>clean(v,120)).filter(Boolean))];}
function inList(values){return 'in.('+values.map(encodeURIComponent).join(',')+')';}
function addressParts(...values){
 const parts=[];
 for(const value of values){
  const s=clean(value,500);
  if(s&&!parts.some(p=>p.toLowerCase()===s.toLowerCase()||p.toLowerCase().includes(s.toLowerCase())))parts.push(s);
 }
 return parts.join(', ');
}
async function invoicePartners({sb,transactionId,memberId,children=[],vendors=[]}){
 const result=[];
 for(const v of vendors){
  result.push({role:'Vendor',id:clean(v.id,120),name:clean(v.name,180),
   address:addressParts(v.address,v.city,v.pincode),orderId:clean(v.orderId,120),items:v.items||[]});
 }
 const jobIds=unique(children.map(c=>c.vaahak_job_id));
 const direct=transactionId&&memberId?await Promise.all([
  sb('vaahak_jobs_live?tx_id=eq.'+encodeURIComponent(transactionId)+'&customer_member_id=eq.'+encodeURIComponent(memberId)+'&status=not.in.(Cancelled,Canceled,Rejected)&select=id,assigned_partner_id'),
  sb('hyperlocal_jobs_live?transaction_id=eq.'+encodeURIComponent(transactionId)+'&member_id=eq.'+encodeURIComponent(memberId)+'&status=not.in.(Cancelled,Canceled,Rejected)&select=id,assigned_partner_member_id')
 ]):[[],[]];
 const linked=jobIds.length?await sb('vaahak_jobs_live?id='+inList(jobIds)+'&status=not.in.(Cancelled,Canceled,Rejected)&select=id,assigned_partner_id'):[];
 const linkedMap=new Map((linked||[]).map(j=>[String(j.id),j.assigned_partner_id]));
 const orderDrivers=children.map(c=>c.vaahak_job_id?linkedMap.get(String(c.vaahak_job_id)):c.vaahak_partner_id);
 const driverIds=unique([...orderDrivers,...(direct[0]||[]).map(j=>j.assigned_partner_id)]);
 const serviceIds=unique((direct[1]||[]).map(j=>j.assigned_partner_member_id));
 const [drivers,services]=await Promise.all([
  driverIds.length?sb('vaahak_partners_live?id='+inList(driverIds)+'&select=id,name,territory_district,territory_state,territory_zone'):[],
  serviceIds.length?sb('service_partner_profiles_live?member_id='+inList(serviceIds)+'&select=member_id,service_partner_id,name,address,city,pincode'): []
 ]);
 for(const p of drivers||[]){
  result.push({role:'Vaahak',id:clean(p.id,120),name:clean(p.name,180),address:'',
   serviceArea:addressParts(p.territory_district,p.territory_state,p.territory_zone)});
 }
 for(const p of services||[]){
  result.push({role:'Service partner',id:clean(p.service_partner_id||p.member_id,120),name:clean(p.name,180),
   address:addressParts(p.address,p.city,p.pincode)});
 }
 return result;
}
module.exports={invoicePartners,addressParts};
