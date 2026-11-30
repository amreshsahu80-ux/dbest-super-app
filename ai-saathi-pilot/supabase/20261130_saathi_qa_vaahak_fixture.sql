-- Synthetic-only VAahak prerequisite fixture for the isolated AI Saathi QA branch.
-- The files are placeholders, contain no personal data, and must never be applied to production.
with required(doc_type) as (
  select unnest(array['id_proof','driving_licence','rc','insurance','puc'])
)
insert into public.partner_kyc_documents(
  id,partner_kind,partner_id,doc_type,file_name,storage_path,content_type,size_bytes,created_at,updated_at
)
select gen_random_uuid(),'vaahak','qa-saathi-vaahak',r.doc_type,
       'synthetic-qa-'||r.doc_type||'.pdf',
       'qa-fixtures/saathi-vaahak/'||r.doc_type||'.pdf',
       'application/pdf',0,now(),now()
from required r
where not exists (
  select 1 from public.partner_kyc_documents d
  where d.partner_kind='vaahak'
    and d.partner_id='qa-saathi-vaahak'
    and d.doc_type=r.doc_type
);

insert into public.partner_owner_agreement_signatures(
  partner_kind,partner_id,otp_hash,otp_sent_at,otp_expires_at,otp_attempts,
  signed_at,owner_email,agreement_version,updated_at
)
select 'vaahak','qa-saathi-vaahak','synthetic-qa-only',now(),now(),0,now(),
       'qa-owner@dbest.invalid','qa-synthetic-only',now()
where not exists (
  select 1 from public.partner_owner_agreement_signatures
  where partner_kind='vaahak' and partner_id='qa-saathi-vaahak'
);

update public.vaahak_partners_live
set available=true,current_lat=22.682,current_lng=85.625,
    current_accuracy_m=20,current_location_updated_at=now(),
    agreement_partner_signed_at=coalesce(agreement_partner_signed_at,now()),
    agreement_partner_email=coalesce(agreement_partner_email,'qa-vaahak@dbest.invalid'),
    agreement_partner_version=coalesce(agreement_partner_version,'qa-synthetic-only'),
    updated_at=now()
where id='qa-saathi-vaahak';
