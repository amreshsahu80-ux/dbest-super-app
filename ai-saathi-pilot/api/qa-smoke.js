function reply(res,status,body){return res.status(status).json(body)}

module.exports=async function(req,res){
 res.setHeader("Cache-Control","no-store");
 if(process.env.VERCEL_ENV!=="preview"||req.method!=="GET")return reply(res,404,{error:"unavailable"});
 let check=String(req.query?.check||"");if(!check&&req.url){try{check=new URL(req.url,"https://qa.invalid").searchParams.get("check")||""}catch(_){}}
 const key=process.env.DBEST_PUBLIC_CATALOGUE_KEY,catalogueUrl=process.env.DBEST_CATALOGUE_FUNCTION_URL,deliveryUrl=process.env.DBEST_DELIVERY_RULES_FUNCTION_URL;
 if(check==="member-cart"){
  try{
   const tokens=JSON.parse(process.env.DBEST_QA_ROLE_FIXTURE_TOKENS||"{}"),authUrl=process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL;
   if(!key||typeof tokens.customer!=="string"||tokens.customer.length<16||!authUrl)return reply(res,503,{error:"qa_cart_fixtures_not_configured"});
   const auth=new URL(authUrl);if(auth.protocol!=="https:"||!/^[-a-z0-9]+\.supabase\.co$/i.test(auth.hostname)||!auth.pathname.endsWith("/functions/v1/ai-saathi-auth-context"))return reply(res,503,{error:"qa_cart_service_not_configured"});
   const cart=new URL(auth.origin+"/functions/v1/ai-saathi-member-cart"),headers={"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+key,"x-dbest-member-token":tokens.customer};
   const call=async(action,items)=>{const r=await fetch(cart.href,{method:"POST",headers,body:JSON.stringify({action,...(items?{items}:{})}),signal:AbortSignal.timeout(10000),cache:"no-store"});return {status:r.status,data:await r.json().catch(()=>({}))};};
   const fixture=[{product:{id:"qa-saathi-phone-a",vendor_id:"qa-saathi-electronics-a",name:"Saathi QA Phone",market_type:"electronics",vendor_name:"Saathi QA Electronics North",stock:5},quantity:2}];
   const saved=await call("replace",fixture),loaded=await call("get"),cleared=await call("clear");
   const ok=saved.status===200&&saved.data.ok===true&&saved.data.orderable===false&&saved.data.paymentEnabled===false&&loaded.status===200&&loaded.data.items?.length===1&&loaded.data.items[0].quantity===2&&cleared.status===200&&cleared.data.items?.length===0;
   return reply(res,ok?200:502,{ok,mode:"isolated-preview-customer-account-cart",saved:ok,restored:ok,cleared:ok,orderable:false,paymentEnabled:false,productionDataUsed:false});
  }catch(_){return reply(res,502,{error:"qa_member_cart_smoke_failed",productionDataUsed:false})}
 }
 if(check==="auth"){
  try{
   const tokens=JSON.parse(process.env.DBEST_QA_ROLE_FIXTURE_TOKENS||"{}");if(!key||!process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL||!["customer","vendor","vaahak","partner","owner"].every(k=>typeof tokens[k]==="string"&&tokens[k].length>=16))return reply(res,503,{error:"qa_fixtures_not_configured"});
   const u=new URL(process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL);if(u.protocol!=="https:"||!/^[-a-z0-9]+\.supabase\.co$/i.test(u.hostname)||!u.pathname.endsWith("/functions/v1/ai-saathi-auth-context"))return reply(res,503,{error:"auth_service_not_configured"});
   const base={"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+key},cases=[["customer","x-dbest-member-token","customer","catalogue_search"],["vendor","x-vendor-token","partner","own_vendor_orders"],["vaahak","x-vaahak-token","partner","own_delivery_jobs"],["partner","x-dbest-partner-token","partner","own_assigned_work"],["owner","x-dbest-owner-token","owner","owner_overview"]],results=[];
   for(const [name,header,role,capability] of cases){const h={...base,[header]:tokens[name]},r=await fetch(u.href,{method:"POST",headers:h,body:JSON.stringify({action:"context"}),signal:AbortSignal.timeout(8000),cache:"no-store"}),d=await r.json().catch(()=>({}));results.push({fixture:name,ok:r.ok&&d.ok===true&&d.role===role&&Array.isArray(d.capabilities)&&d.capabilities.includes(capability),role:d.role||null,error:d.error||null});}
   const spoof=await fetch(u.href,{method:"POST",headers:base,body:JSON.stringify({action:"context",role:"owner"}),signal:AbortSignal.timeout(8000),cache:"no-store"}),sd=await spoof.json().catch(()=>({}));results.push({fixture:"role-spoof-denied",ok:spoof.status===400&&sd.error==="invalid_request",status:spoof.status});
   const wrong=await fetch(u.href,{method:"POST",headers:{...base,"x-dbest-owner-token":tokens.customer},body:JSON.stringify({action:"context"}),signal:AbortSignal.timeout(8000),cache:"no-store"}),wd=await wrong.json().catch(()=>({}));results.push({fixture:"cross-role-token-denied",ok:wrong.status===401&&wd.error==="session_invalid",status:wrong.status});
   const ok=results.every(x=>x.ok);return reply(res,ok?200:502,{ok,mode:"isolated-preview-auth-read-only",results,productionDataUsed:false,orderWrites:false,paymentEnabled:false});
  }catch(_){return reply(res,502,{error:"qa_auth_smoke_failed"})}
 }
 if(check==="tracking"){
  try{const tokens=JSON.parse(process.env.DBEST_QA_ROLE_FIXTURE_TOKENS||"{}"),{customerOrderSummary}=await import("../lib/order-tracking.mjs"),result=await customerOrderSummary(tokens.customer,key,fetch,{orderId:"QA-SAATHI-ORDER-1"}),ok=result.orderId==="QA-SAATHI-ORDER-1"&&result.statusCode==="out_for_delivery"&&result.vendorName==="Saathi QA Electronics North";return reply(res,ok?200:502,{ok,mode:"isolated-preview-authenticated-read-only",result,orderWrites:false,paymentEnabled:false,productionDataUsed:false});}catch(_){return reply(res,502,{error:"qa_tracking_smoke_failed"})}
 }
 if(check==="prescription-workflow"){
  try{
   const tokens=JSON.parse(process.env.DBEST_QA_ROLE_FIXTURE_TOKENS||"{}"),baseUrl=process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL;
   if(!key||!baseUrl||typeof tokens.customer!=="string"||typeof tokens.owner!=="string")return reply(res,503,{error:"qa_prescription_fixtures_not_configured"});
   const auth=new URL(baseUrl);if(auth.protocol!=="https:"||!/^[-a-z0-9]+\.supabase\.co$/i.test(auth.hostname)||!auth.pathname.endsWith("/functions/v1/ai-saathi-auth-context"))return reply(res,503,{error:"qa_prescription_service_not_configured"});
   const root=auth.origin+"/functions/v1/",headers={"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+key},reviewEndpoint=root+"ai-saathi-prescription-review";
   const invoke=async(action,body,header,token)=>{const r=await fetch(reviewEndpoint,{method:"POST",headers:{...headers,[header]:token},body:JSON.stringify({action,...body}),signal:AbortSignal.timeout(12000),cache:"no-store"}),d=await r.json().catch(()=>({}));if(!r.ok||d.ok!==true)throw Error(action+":"+(d.error||"review_service_failed"));return d};
   const file=new Uint8Array([37,80,68,70,45,49,46,52,10,37,81,65,32,111,110,108,121,10]);
   const requested=await invoke("create_upload",{vendorId:"qa-saathi-medicine-vendor",productId:"qa-saathi-rx-product",contentType:"application/pdf",byteSize:file.length,consent:true},"x-dbest-member-token",tokens.customer);
   const uploaded=await fetch(requested.uploadUrl,{method:"PUT",headers:{"Content-Type":"application/pdf"},body:file,signal:AbortSignal.timeout(12000),cache:"no-store"});
   if(!uploaded.ok)throw Error("upload:storage_upload_failed");
   const reviewed=await invoke("review",{reviewId:requested.reviewId,decision:"approved"},"x-dbest-owner-token",tokens.owner);
   const status=await invoke("status",{reviewId:requested.reviewId},"x-dbest-member-token",tokens.customer);
   const orderUrl=root+"marketplace-master-order-live",trackingToken="qa-saathi-prescription-order-"+requested.reviewId;
   const orderBody={action:"create",parentTxId:"QA-SAATHI-PRESCRIPTION-E2E-"+requested.reviewId,customerName:"AI Saathi QA Customer",customerMobile:"9000000001",deliveryAddress:"QA fixture location, Chakradharpur",dropLat:22.681,dropLng:85.623,paymentMethod:"Online (QA pending)",taxPercent:30,trackingToken,groups:[{vendorId:"qa-saathi-medicine-vendor",marketType:"medicine",items:[{id:"qa-saathi-rx-product",qty:1,prescriptionReviewId:requested.reviewId}]}]};
   const ordered=await fetch(orderUrl,{method:"POST",headers:{...headers,"x-dbest-member-token":tokens.customer},body:JSON.stringify(orderBody),signal:AbortSignal.timeout(15000),cache:"no-store"}),order=await ordered.json().catch(()=>({}));
   const ok=reviewed.status==="approved"&&status.review?.status==="approved"&&ordered.ok&&order.ok===true&&order.paymentPending===true&&order.pricing?.taxAmount===0;
   return reply(res,ok?200:502,{ok,mode:"isolated-preview-private-prescription-review",uploadCreated:true,ownerReviewRecorded:reviewed.status==="approved",customerStatusVerified:status.review?.status==="approved",prescriptionRequiredOrderCreated:order.ok===true,checkoutHttpStatus:ordered.status,checkoutError:order.error||null,orderPendingPayment:order.paymentPending===true,serverTaxAmount:order.pricing?.taxAmount??null,paymentEnabled:false,actualPaymentCaptured:false,productionDataUsed:false});
  }catch(e){const reason=String(e?.message||"prescription_workflow_failed").split(":");return reply(res,502,{error:"qa_prescription_workflow_failed",step:reason[0].slice(0,48),reason:reason[1]?.slice(0,80)||"workflow_unavailable",actualPaymentCaptured:false,productionDataUsed:false})}
 }
 if(check==="prescription-guard"){
  try{
   const tokens=JSON.parse(process.env.DBEST_QA_ROLE_FIXTURE_TOKENS||"{}"),baseUrl=process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL;
   if(!key||!baseUrl||typeof tokens.customer!=="string"||tokens.customer.length<16)return reply(res,503,{error:"qa_prescription_fixtures_not_configured"});
   const auth=new URL(baseUrl);if(auth.protocol!=="https:"||!/^[-a-z0-9]+\.supabase\.co$/i.test(auth.hostname)||!auth.pathname.endsWith("/functions/v1/ai-saathi-auth-context"))return reply(res,503,{error:"qa_prescription_service_not_configured"});
   const endpoint=new URL(auth.origin+"/functions/v1/marketplace-master-order-live"),headers={"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+key,"x-dbest-member-token":tokens.customer};
   const body={action:"create",parentTxId:"QA-SAATHI-PRESCRIPTION-GUARD-20261130",customerName:"AI Saathi QA Customer",customerMobile:"9000000001",deliveryAddress:"QA fixture location, Chakradharpur",dropLat:22.681,dropLng:85.623,paymentMethod:"Online (QA pending)",trackingToken:"qa-saathi-prescription-guard-tracking-20261130-token",groups:[{vendorId:"qa-saathi-medicine-vendor",marketType:"medicine",items:[{id:"qa-saathi-rx-product",qty:1}]}]};
   const r=await fetch(endpoint.href,{method:"POST",headers,body:JSON.stringify(body),signal:AbortSignal.timeout(12000),cache:"no-store"}),d=await r.json().catch(()=>({})),ok=r.status===409&&d.error==="prescription_review_required";
   return reply(res,ok?200:502,{ok,mode:"isolated-preview-prescription-gate",missingApprovalDenied:ok,orderCreated:false,paymentEnabled:false,productionDataUsed:false});
  }catch(_){return reply(res,502,{error:"qa_prescription_smoke_failed",productionDataUsed:false})}
 }
 if(check==="tax-guard"){
  try{
   const tokens=JSON.parse(process.env.DBEST_QA_ROLE_FIXTURE_TOKENS||"{}"),baseUrl=process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL;
   if(!key||!baseUrl||typeof tokens.customer!=="string"||tokens.customer.length<16)return reply(res,503,{error:"qa_tax_fixtures_not_configured"});
   const auth=new URL(baseUrl);if(auth.protocol!=="https:"||!/^[-a-z0-9]+\.supabase\.co$/i.test(auth.hostname)||!auth.pathname.endsWith("/functions/v1/ai-saathi-auth-context"))return reply(res,503,{error:"qa_tax_service_not_configured"});
   const endpoint=new URL(auth.origin+"/functions/v1/marketplace-master-order-live"),headers={"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+key,"x-dbest-member-token":tokens.customer},trackingToken="qa-saathi-tax-guard-tracking-token-20261130";
   const body={action:"create",parentTxId:"QA-SAATHI-TAX-GUARD-20261130",customerName:"AI Saathi QA Customer",customerMobile:"9000000001",deliveryAddress:"QA fixture location, Chakradharpur",dropLat:22.681,dropLng:85.623,paymentMethod:"Online (QA pending)",taxPercent:30,trackingToken,groups:[{vendorId:"qa-saathi-electronics-a",marketType:"electronics",items:[{id:"qa-saathi-phone-a",qty:1}]}]};
   const r=await fetch(endpoint.href,{method:"POST",headers,body:JSON.stringify(body),signal:AbortSignal.timeout(15000),cache:"no-store"}),d=await r.json().catch(()=>({}));
   const tax=Number(d.pricing?.taxAmount??d.master?.tax_amount??NaN),ok=r.ok&&d.ok===true&&Number.isFinite(tax)&&tax===0;
   return reply(res,ok?200:502,{ok,mode:"isolated-preview-server-tax-guard",clientTaxPercent:30,serverTaxAmount:tax,paymentPending:d.paymentPending===true||d.master?.payment_status==="Pending",paymentEnabled:false,actualPaymentCaptured:false,productionDataUsed:false});
  }catch(_){return reply(res,502,{error:"qa_tax_guard_smoke_failed",productionDataUsed:false})}
 }
 if(check==="order"){
  try{
   const tokens=JSON.parse(process.env.DBEST_QA_ROLE_FIXTURE_TOKENS||"{}"),baseUrl=process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL;
   if(!key||typeof tokens.customer!=="string"||tokens.customer.length<16||!baseUrl)return reply(res,503,{error:"qa_order_fixtures_not_configured"});
   const u=new URL(baseUrl);if(u.protocol!=="https:"||!/^[-a-z0-9]+\.supabase\.co$/i.test(u.hostname)||!u.pathname.endsWith("/functions/v1/ai-saathi-auth-context"))return reply(res,503,{error:"qa_order_service_not_configured"});
   u.pathname=u.pathname.replace(/ai-saathi-auth-context$/,"marketplace-master-order-live");
   const headers={"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+key,"x-dbest-member-token":tokens.customer};
   const trackingToken="qa-saathi-order-tracking-token-20261130-fixed-fixture";
   const created=await fetch(u.href,{method:"POST",headers,body:JSON.stringify({action:"create",parentTxId:"QA-SAATHI-MULTI-ORDER-20261130",customerName:"AI Saathi QA Customer",customerMobile:"9000000001",deliveryAddress:"QA fixture location, Chakradharpur",dropLat:22.681,dropLng:85.623,paymentMethod:"Online (QA pending)",taxPercent:0,trackingToken,groups:[{vendorId:"qa-saathi-electronics-a",marketType:"electronics",items:[{id:"qa-saathi-phone-a",qty:1}]},{vendorId:"qa-saathi-electronics-b",marketType:"electronics",items:[{id:"qa-saathi-phone-b",qty:1}]}]}),signal:AbortSignal.timeout(15000),cache:"no-store"});
   const createdBody=await created.json().catch(()=>({})),masterOrderId=String(createdBody.masterOrderId||createdBody.master?.id||"");if(!created.ok||createdBody.ok!==true||!masterOrderId||!Array.isArray(createdBody.children))return reply(res,502,{error:"qa_order_creation_failed",upstreamStatus:created.status,upstreamError:createdBody.error||null});
   const status=await fetch(u.href,{method:"POST",headers,body:JSON.stringify({action:"status",masterOrderId,trackingToken}),signal:AbortSignal.timeout(15000),cache:"no-store"});
   const statusBody=await status.json().catch(()=>({})),children=Array.isArray(statusBody.children)?statusBody.children:[];
   const paymentPending=createdBody.paymentPending===true||createdBody.master?.status==="Payment Pending"||createdBody.master?.payment_status==="Pending"||children.some(x=>x.status==="Payment Pending"||x.payment_status==="Pending");
   const vendorCount=new Set(children.map(x=>String(x.vendor_id||""))).size,ok=status.ok&&statusBody.ok===true&&children.length===2&&vendorCount===2&&paymentPending;
   return reply(res,ok?200:502,{ok,mode:"isolated-preview-multi-vendor-order-pending-payment",masterOrderId,childOrderCount:children.length,vendorCount,childStatuses:children.map(x=>({vendorId:x.vendor_id,status:x.status,vendorStatus:x.vendor_status})),pricing:createdBody.pricing||{productSubtotal:Number(createdBody.master?.product_subtotal||0),deliveryFee:Number(createdBody.master?.delivery_fee||0),taxAmount:Number(createdBody.master?.tax_amount||0),total:Number(createdBody.master?.total_amount||0)},paymentPending,actualPaymentCaptured:false,productionDataUsed:false});
  }catch(_){return reply(res,502,{error:"qa_order_smoke_failed"})}
 }
 if(check==="workflow"){
  try{
   const tokens=JSON.parse(process.env.DBEST_QA_ROLE_FIXTURE_TOKENS||"{}"),baseUrl=process.env.DBEST_AUTH_CONTEXT_FUNCTION_URL;
   if(!key||!baseUrl||!["customer","vendor","vaahak"].every(k=>typeof tokens[k]==="string"&&tokens[k].length>=16))return reply(res,503,{error:"qa_workflow_fixtures_not_configured"});
   const base=new URL(baseUrl);if(base.protocol!=="https:"||!/^[-a-z0-9]+\.supabase\.co$/i.test(base.hostname)||!base.pathname.endsWith("/functions/v1/ai-saathi-auth-context"))return reply(res,503,{error:"qa_workflow_services_not_configured"});
   const root=base.origin+"/functions/v1/",headers={"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+key},runKey=String(Math.floor(Date.now()/60000)),trackingToken="qa-saathi-workflow-tracking-token-"+runKey;
   const invoke=async(step,slug,tokenHeader,token,body)=>{const h={...headers};if(tokenHeader)h[tokenHeader]=token;const r=await fetch(root+slug,{method:"POST",headers:h,body:JSON.stringify(body),signal:AbortSignal.timeout(15000),cache:"no-store"}),d=await r.json().catch(()=>({}));if(!r.ok||d.ok!==true)throw Error(step+":"+(d.error||"upstream_unavailable"));return d};
   const created=await invoke("create_order","marketplace-master-order-live","x-dbest-member-token",tokens.customer,{action:"create",parentTxId:"QA-SAATHI-LIFECYCLE-"+runKey,customerName:"AI Saathi QA Customer",customerMobile:"9000000001",deliveryAddress:"QA fixture location, Chakradharpur",dropLat:22.681,dropLng:85.623,paymentMethod:"Pay after Delivery (QA)",taxPercent:0,trackingToken,groups:[{vendorId:"qa-saathi-electronics-a",marketType:"electronics",items:[{id:"qa-saathi-phone-a",qty:1}]}]});
   // The live order function returns masterOrderId on first create, but its
   // idempotent replay returns the master record under `master`. Normalize
   // both shapes so a retry can safely continue against the same QA fixture.
   const masterOrderId=String(created.masterOrderId||created.master?.id||""),child=created.children?.[0],orderId=String(child?.orderId||child?.id||""),vendorId=String(child?.vendorId||child?.vendor_id||"");if(!masterOrderId||!orderId||!vendorId)throw Error("create_order:qa_order_shape_invalid");
   const vendorAction=async(step)=>invoke("vendor_"+step,"marketplace-live","x-vendor-token",tokens.vendor,{action:"vendor_order_action",orderId,step});
   const initial=await invoke("customer_status_before_vendor_steps","marketplace-master-order-live","x-dbest-member-token",tokens.customer,{action:"status",masterOrderId,trackingToken}),row=initial.children?.find(x=>String(x.id||x.orderId)===orderId)||initial.children?.[0]||{},persistedJobId=String(row.vaahak_job_id||row.vaahakJob?.id||"");let vendorState=String(row.vendor_status||"");
   if(row.status==="Delivery PIN Verified / Customer Handover Confirmed"&&row.vaahakJob?.status==="Trip Started"){
    const gate=await fetch(root+"vaahak-commerce-live",{method:"POST",headers:{...headers,"x-vaahak-token":tokens.vaahak},body:JSON.stringify({action:"complete_delivery",jobId:persistedJobId}),signal:AbortSignal.timeout(15000),cache:"no-store"}),gateBody=await gate.json().catch(()=>({})),blocked=gate.status===409&&gateBody.error==="razorpay_payment_verification_required";
    return reply(res,blocked?200:502,{ok:blocked,mode:"isolated-preview-vendor-vaahak-customer-handover",masterOrderId,orderId,vendorSteps:[vendorState,vendorState,vendorState],jobId:persistedJobId,vaahakId:row.vaahak_partner_id||row.vaahakJob.assigned_partner_id||"qa-saathi-vaahak",jobStatus:row.vaahakJob.status,pickupPinVerified:true,deliveryPinVerified:true,paymentCompletionRejected:blocked,customerVisibleOrderStatus:row.status,paymentStatus:row.payment_status||"Pending",completionBlockedUntilPaymentVerification:blocked,completionGateStatus:gate.status,completionGateError:gateBody.error||null,actualPaymentCaptured:false,productionDataUsed:false});
   }
   const accepted=["New Order","Vendor Notified"].includes(vendorState)?await vendorAction("accept"): {order:{vendor_status:vendorState}};vendorState=String(accepted.order?.vendor_status||vendorState);
   const preparing=vendorState==="Accepted"?await vendorAction("preparing"): {order:{vendor_status:vendorState,vaahak_job_id:row.vaahak_job_id}};vendorState=String(preparing.order?.vendor_status||vendorState);
   const ready=vendorState==="Preparing"?await vendorAction("ready"): {order:{vendor_status:vendorState,vaahak_job_id:row.vaahak_job_id}};
   let jobId=String(ready.order?.vaahak_job_id||row.vaahak_job_id||"");if(!jobId){const afterReady=await invoke("customer_status_after_ready","marketplace-master-order-live","x-dbest-member-token",tokens.customer,{action:"status",masterOrderId,trackingToken});jobId=String(afterReady.children?.find(x=>String(x.id||x.orderId)===orderId)?.vaahak_job_id||afterReady.children?.[0]?.vaahak_job_id||"")}if(!jobId)throw Error("vendor_ready:delivery_job_missing");
   let assigned;if(row.vaahakJob?.assigned_partner_id==="qa-saathi-vaahak"&&["Accepted","Trip Started"].includes(String(row.vaahakJob.status||""))){assigned={job:row.vaahakJob,alreadyAssigned:true}}else{const dispatched=await invoke("dispatch_tick","vaahak-dispatch-live",null,null,{action:"tick",jobId});if(String(dispatched.offeredPartnerId||"")!=="qa-saathi-vaahak")throw Error("dispatch_tick:fixture_vaahak_not_offered");assigned=await invoke("vaahak_accept","vaahak-dispatch-live","x-vaahak-token",tokens.vaahak,{action:"accept_offer",jobId})}
   await invoke("vaahak_arrival","marketplace-live","x-vaahak-token",tokens.vaahak,{action:"vaahak_pickup_arrived",jobId});
   const pickup=await invoke("vendor_pickup_pin","marketplace-delivery-pin-live","x-vendor-token",tokens.vendor,{action:"vendor_pickup_pin",orderId});let pickupVerified;if(pickup.verified===true)pickupVerified={verified:true,alreadyVerified:true};else{if(!/^\d{4}$/.test(String(pickup.pickupPin||"")))throw Error("pickup_pin:fixture_pin_unavailable");pickupVerified=await invoke("pickup_pin_verify","marketplace-delivery-pin-live","x-vaahak-token",tokens.vaahak,{action:"vaahak_verify_pickup",jobId,pin:pickup.pickupPin})}
   await invoke("handover_confirm","marketplace-handover-live","x-vendor-token",tokens.vendor,{action:"vendor_confirm_handover",orderId});
   const started=row.vaahakJob?.status==="Trip Started"?{job:row.vaahakJob,alreadyStarted:true}:await invoke("delivery_start","vaahak-commerce-live","x-vaahak-token",tokens.vaahak,{action:"start_delivery",jobId});
   await invoke("customer_refresh_after_start","marketplace-live","x-dbest-member-token",tokens.customer,{action:"customer_status",orderId,trackingToken});
   const dropPin=await invoke("member_delivery_pin","marketplace-delivery-pin-live","x-dbest-member-token",tokens.customer,{action:"member_delivery_pin",orderId});if(!/^\d{4}$/.test(String(dropPin.deliveryPin||"")))throw Error("delivery_pin:fixture_pin_unavailable");
   const deliveryVerified=await invoke("delivery_pin_verify","marketplace-delivery-pin-live","x-vaahak-token",tokens.vaahak,{action:"vaahak_verify_delivery",jobId,pin:dropPin.deliveryPin});
   const completionResponse=await fetch(root+"vaahak-commerce-live",{method:"POST",headers:{...headers,"x-vaahak-token":tokens.vaahak},body:JSON.stringify({action:"complete_delivery",jobId}),signal:AbortSignal.timeout(15000),cache:"no-store"}),completionBody=await completionResponse.json().catch(()=>({})),paymentCompletionRejected=completionResponse.status===409&&completionBody.error==="razorpay_payment_verification_required";if(!paymentCompletionRejected)throw Error("payment_gate:completion_not_blocked");
   const status=await invoke("customer_status","marketplace-master-order-live","x-dbest-member-token",tokens.customer,{action:"status",masterOrderId,trackingToken}),current=status.children?.[0]||{};
   return reply(res,200,{ok:true,mode:"isolated-preview-vendor-vaahak-customer-handover",masterOrderId,orderId,vendorSteps:[accepted.order?.vendor_status,preparing.order?.vendor_status,ready.order?.vendor_status],jobId,vaahakId:assigned.job?.assigned_partner_id||"qa-saathi-vaahak",jobStatus:started.job?.status||"Trip Started",pickupPinVerified:pickupVerified.verified===true,deliveryPinVerified:deliveryVerified.verified===true,paymentCompletionRejected,customerVisibleOrderStatus:current.status||null,paymentStatus:current.payment_status||"Pending",completionBlockedUntilPaymentVerification:true,actualPaymentCaptured:false,productionDataUsed:false});
  }catch(e){const reason=String(e?.message||"workflow_failed").split(":");return reply(res,502,{error:"qa_workflow_step_failed",step:reason[0].slice(0,48),reason:reason[1]?.slice(0,80)||"workflow_unavailable",actualPaymentCaptured:false,productionDataUsed:false})}
 }
 if(check&&check!=="catalogue")return reply(res,400,{error:"invalid_smoke_check"});
 if(!key||!catalogueUrl||!deliveryUrl)return reply(res,503,{error:"qa_services_not_configured"});
 try{
  const cUrl=new URL(catalogueUrl),dUrl=new URL(deliveryUrl);
  const valid=u=>u.protocol==="https:"&&/^[-a-z0-9]+\.supabase\.co$/i.test(u.hostname);
  if(!valid(cUrl)||!valid(dUrl)||cUrl.origin!==dUrl.origin||!cUrl.pathname.endsWith("/functions/v1/marketplace-local-catalog-live")||!dUrl.pathname.endsWith("/functions/v1/marketplace-delivery-rules"))return reply(res,503,{error:"qa_services_not_configured"});
  const headers={"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+key};
  const productsResponse=await fetch(cUrl.href,{method:"POST",headers,body:JSON.stringify({action:"public_catalog",marketType:"electronics",customerLat:22.681,customerLng:85.623}),signal:AbortSignal.timeout(10000),cache:"no-store"});
  if(!productsResponse.ok)return reply(res,502,{error:"catalogue_unavailable"});
  const catalogue=await productsResponse.json();
  if(catalogue.ok!==true||!Array.isArray(catalogue.products)||!Array.isArray(catalogue.vendors))return reply(res,502,{error:"catalogue_response_invalid"});
  const vendorById=new Map(catalogue.vendors.map(v=>[String(v.id),v]));
  const offers=catalogue.products.filter(p=>String(p.id).startsWith("qa-saathi-")&&String(p.vendor_id).startsWith("qa-saathi-")&&p.active===true&&Number(p.stock)>0&&Number.isFinite(Number(p.price))).map(p=>({id:p.id,name:p.name,vendorId:p.vendor_id,vendorName:vendorById.get(String(p.vendor_id))?.name||"QA vendor",price:Number(p.price),stock:Number(p.stock)})).sort((a,b)=>a.price-b.price);
  if(offers.length<2)return reply(res,409,{error:"synthetic_catalogue_fixtures_missing",offerCount:offers.length});
  const groups=offers.slice(0,2).map(p=>({vendorId:p.vendorId,marketType:"electronics",subtotal:p.price}));
  const quoteResponse=await fetch(dUrl.href,{method:"POST",headers,body:JSON.stringify({action:"quote",dropLat:22.681,dropLng:85.623,groups}),signal:AbortSignal.timeout(10000),cache:"no-store"});
  if(!quoteResponse.ok)return reply(res,502,{error:"delivery_quote_unavailable"});
  const quote=await quoteResponse.json();
  if(quote.ok!==true||!Array.isArray(quote.rows)||quote.rows.length!==groups.length||!Number.isFinite(Number(quote.totalDeliveryFee)))return reply(res,502,{error:"delivery_quote_invalid"});
  return reply(res,200,{ok:true,mode:"isolated-preview-read-only",catalogueOffers:offers,lowestPrice:offers[0].price,deliveryQuote:{total:Number(quote.totalDeliveryFee),rows:quote.rows,rules:quote.rules},orderWrites:false,paymentEnabled:false,productionDataUsed:false});
 }catch(_){return reply(res,502,{error:"qa_smoke_failed"})}
};
