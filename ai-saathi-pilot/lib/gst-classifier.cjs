'use strict';

function norm(value){return String(value||'').trim().toUpperCase().replace(/[^A-Z0-9]/g,'')}
function dateOnly(value){const d=new Date(value);return Number.isFinite(d.getTime())?d.toISOString().slice(0,10):null}
function money(value){return Math.round((value+Number.EPSILON)*100)/100}

function resolveGst({product={},registry=[],asOf=new Date().toISOString().slice(0,10)}={}){
 const hsn=norm(product.hsnSac||product.hsn_sac),barcode=norm(product.barcode||product.gtin),sku=norm(product.sku);
 const valid=registry.filter(r=>r&&r.reviewed===true&&r.ratePercent!==null&&r.ratePercent!==undefined&&Number.isFinite(Number(r.ratePercent))&&Number(r.ratePercent)>=0&&Number(r.ratePercent)<=100&&dateOnly(r.effectiveFrom)&&dateOnly(r.effectiveFrom)<=asOf&&(!r.effectiveTo||dateOnly(r.effectiveTo)>=asOf));
 const matches=hsn?valid.filter(r=>norm(r.hsnSac)===hsn):barcode?valid.filter(r=>norm(r.barcode)===barcode):sku?valid.filter(r=>norm(r.sku)===sku):[];
 if(!matches.length)return{status:'review_required',reason:'no_verified_tax_classification'};
 const latest=matches.sort((a,b)=>String(b.effectiveFrom).localeCompare(String(a.effectiveFrom)))[0],sameDate=matches.filter(r=>r.effectiveFrom===latest.effectiveFrom);
 if(sameDate.some(r=>Number(r.ratePercent)!==Number(latest.ratePercent)))return{status:'review_required',reason:'conflicting_tax_classifications'};
 const taxInclusive=product.taxInclusive??product.tax_inclusive;
 if(typeof taxInclusive!=='boolean')return{status:'review_required',reason:'tax_inclusive_unknown'};
 return{status:'verified',ratePercent:Number(latest.ratePercent),taxInclusive,hsnSac:latest.hsnSac||null,effectiveFrom:latest.effectiveFrom,source:latest.source||null};
}

function productTax({unitPrice,qty,gstRatePercent,taxInclusive}){
 if(![unitPrice,qty,gstRatePercent].every(Number.isFinite)||unitPrice<0||qty<=0||gstRatePercent<0||gstRatePercent>100)throw Error('invalid_product_tax_configuration');
 if(typeof taxInclusive!=='boolean')throw Error('tax_inclusive_flag_required');
 const amount=money(unitPrice*qty),tax=money(taxInclusive?amount*gstRatePercent/(100+gstRatePercent):amount*gstRatePercent/100);
 return{tax,net:money(taxInclusive?amount-tax:amount),gross:money(taxInclusive?amount:amount+tax)};
}

module.exports={resolveGst,productTax};
