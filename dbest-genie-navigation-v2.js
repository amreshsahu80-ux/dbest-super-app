(function(root,factory){
  if(typeof module==="object"&&module.exports)module.exports=factory;
  else root.DBEST_GENIE_NAV=factory(root);
})(typeof window!=="undefined"?window:globalThis,function(env){
  "use strict";
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function waitFor(check,ms=12000){
    const end=Date.now()+ms;
    do{const value=check();if(value)return value;await delay(100)}while(Date.now()<end);
    throw new Error("The requested section did not finish loading. Please retry.");
  }
  function setField(field,value){
    if(!field)return;
    field.value=value;
    field.dispatchEvent(new env.Event("input",{bubbles:true}));
    field.dispatchEvent(new env.Event("change",{bubbles:true}));
  }
  async function open(url){
    const u=new URL(url,env.location.origin);
    if(u.origin!==env.location.origin)throw new Error("Unsupported destination.");
    const q=u.searchParams,svc=q.get("openService");
    if(!svc){env.location.assign(u.pathname+u.search+u.hash);return}
    await waitFor(()=>typeof env.openService==="function");
    if(svc==="car"){
      const pickup=q.get("saathiPickup"),drop=q.get("saathiDrop"),date=q.get("saathiDate"),time=q.get("saathiTime");
      const currentPickup=q.get("saathiCurrentPickup")==="1"&&!pickup;
      if((!pickup&&!currentPickup)||!drop)throw new Error("Pickup and destination are required.");
      // The active cab screen consumes this handoff when its lazy loader opens.
      // Passing the parameters also prevents automatic GPS from replacing the requested pickup.
      if(env.rideDraft)Object.assign(env.rideDraft,{pickup,drop,pickupCoords:null,dropCoords:null,stops:[],schedule:"Now",scheduledDate:"",scheduledTime:"",scheduledAt:null});
      const cabParams=new URLSearchParams(q);
      cabParams.set("saathiFindRides","1");
      env.DBEST_GENIE_CAB_HANDOFF=cabParams.toString();
      env.openService("car");
      const p=await waitFor(()=>env.document.getElementById("cab6P"));
      const d=await waitFor(()=>env.document.getElementById("cab6D"));
      // The updated cab screen fills and searches itself. Older screens still
      // receive the fields and search click through this compatibility path.
      if(env.DBEST_GENIE_CAB_HANDOFF===undefined){
        if(!["bike","auto","sedan","suv"].includes(q.get("saathiVehicle")))return;
        const card=await waitFor(()=>{
          const button=env.document.querySelector('#cab13Continue');
          return button&&!button.disabled&&env.document.querySelector('#cab13Vehicles [data-v="'+q.get("saathiVehicle")+'"]');
        },45000);
        card.click();
        const next=env.document.getElementById("cab13Continue");
        if(next&&!next.disabled)next.click();
        return;
      }
      delete env.DBEST_GENIE_CAB_HANDOFF;
      if(pickup)setField(p,pickup);setField(d,drop);
      if(currentPickup){const locate=env.document.getElementById("cab6Gps");if(locate)locate.click();return;}
      if(date&&time&&time!=="now"){
        const schedule=await waitFor(()=>env.document.querySelector('[data-q="schedule"]'));
        if(!schedule.classList.contains("on"))schedule.click();
        const at=await waitFor(()=>env.document.getElementById("cab6At"));
        setField(at,date+"T"+time);
      }
      const go=await waitFor(()=>env.document.getElementById("cab6Go"));
      go.click();
      const vehicle=q.get("saathiVehicle");
      if(["bike","auto","sedan","suv"].includes(vehicle)){
        const card=await waitFor(()=>{
          const button=env.document.querySelector('#cab13Continue');
          return button&&!button.disabled&&env.document.querySelector('#cab13Vehicles [data-v="'+vehicle+'"]');
        },45000);
        card.click();
        const next=env.document.getElementById("cab13Continue");
        if(next&&!next.disabled)next.click();
      }
      return;
    }
    if(svc==="store"&&q.get("saathiMarketType")){
      const type=q.get("saathiMarketType"),search=q.get("saathiSearch")||"";
      if(!["grocery","medicine","restaurant","electronics"].includes(type))throw new Error("Unsupported store category.");
      await waitFor(()=>typeof env.DBEST_SAATHI_OPEN_MARKETPLACE==="function");
      let items=[];try{items=JSON.parse(q.get("saathiItems")||"[]")}catch(_){}
      // Fetch all nearby offers for matching multiple requested products.
      env.DBEST_SAATHI_OPEN_MARKETPLACE(type,items.length?"":search);
      if(q.get("saathiCheckout")==="1"&&items.length){
        await waitFor(()=>typeof env.DBEST_SAATHI_PREPARE_CHECKOUT==="function");
        if(!await env.DBEST_SAATHI_PREPARE_CHECKOUT(type,items))
          throw new Error("I couldn’t match every item to available nearby stock. Please check your delivery location and select the items in the Store.");
      }
      return;
    }
    env.openService(svc);
  }
  return Object.freeze({open,waitFor});
});

