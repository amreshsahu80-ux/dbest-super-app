function tourReference(id){
 const s=String(id||'').toLowerCase();
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(s))return '';
 const hex=s.replace(/-/g,'');let bits=0,value=0,out='';
 for(const c of hex.slice(0,12)+hex.slice(13,16)){
  value=(value<<4)|parseInt(c,16);bits+=4;
  if(bits>=5){bits-=5;out+='0123456789ABCDEFGHJKMNPQRSTVWXYZ'[(value>>>bits)&31];value&=(1<<bits)-1;}
 }
 return 'TC-'+out.slice(0,4)+'-'+out.slice(4,8)+'-'+out.slice(8,12);
}
module.exports={tourReference};
