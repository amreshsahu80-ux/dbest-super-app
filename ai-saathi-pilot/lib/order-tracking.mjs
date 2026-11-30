const validFunction=(value,slug)=>{try{const u=new URL(value);return u.protocol==="https:"&&/^[-a-z0-9]+\.supabase\.co$/i.test(u.hostname)&&u.pathname.endsWith("/functions/v1/"+slug)?u:null}catch(_){return null}};
export async function customerOrderSummary(token,key,request=fetch,{authUrl=process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL,ordersUrl=process.env.DBEST_MARKETPLACE_MEMBER_ORDERS_FUNCTION_URL,orderId=""}={}){
 if(typeof token!=="string"||token.length<16||typeof key!=="string"||!key)throw Error("member_session_required");
 const auth=validFunction(authUrl,"ai-saathi-auth-context"),orders=validFunction(ordersUrl,"marketplace-member-orders");if(!auth||!orders||auth.origin!==orders.origin)throw Error("tracking_not_configured");
 const headers={"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+key,"x-dbest-member-token":token};
 const check=await request(auth.href,{method:"POST",headers,body:JSON.stringify({action:"context"}),signal:AbortSignal.timeout(8000),cache:"no-store"});const context=await check.json().catch(()=>({}));
 if(!check.ok||context.ok!==true||context.role!=="customer")throw Error(check.status===401?"member_session_invalid":"customer_role_required");
 const response=await request(orders.href,{method:"POST",headers,body:"{}",signal:AbortSignal.timeout(10000),cache:"no-store"});const data=await response.json().catch(()=>({}));
 if(!response.ok||data.ok!==true||!Array.isArray(data.orders))throw Error(response.status===401?"member_session_invalid":"orders_unavailable");
 const safeOrders=data.orders.map(o=>({id:String(o.id||""),status:String(o.status||"Order Placed"),vendorName:String(o.vendor?.name||"DBest vendor"),vendorStatus:String(o.vendor_status||""),vaahakName:String(o.vaahak?.name||""),createdAt:String(o.created_at||""),updatedAt:String(o.updated_at||"")})).filter(o=>o.id);
 const selected=orderId?safeOrders.find(o=>o.id===orderId):safeOrders.find(o=>!/(completed|delivered|cancel|reject)/i.test(o.status))||safeOrders[0];
 if(!selected)throw Error("order_not_found");
 const s=(selected.status+" "+selected.vendorStatus).toLowerCase();let statusCode="placed";
 if(/cancel|reject/.test(s))statusCode="cancelled";else if(/delivered|completed/.test(s))statusCode="delivered";else if(/out for delivery|picked up|trip started/.test(s))statusCode="out_for_delivery";else if(/vaahak assigned|assigned/.test(s))statusCode="vaahak_assigned";else if(/ready/.test(s))statusCode="ready_for_pickup";else if(/prepar/.test(s))statusCode="preparing";else if(/accept/.test(s))statusCode="accepted";
 return {orderId:selected.id,statusCode,vendorName:selected.vendorName,vaahakName:selected.vaahakName,updatedAt:selected.updatedAt||selected.createdAt,source:"marketplace-member-orders",productionDataUsed:false};
}
