-- Preserve each partner's explicit availability choice across sessions.
alter table public.vaahak_partners_live add column if not exists availability_preference boolean;
alter table public.marketplace_vendors_live add column if not exists availability_preference boolean;
alter table public.service_partner_profiles_live add column if not exists availability_preference boolean;

CREATE OR REPLACE FUNCTION public.dbest_enforce_vendor_activation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  req text[] := array['shop_photo','owner_photo','pan','establishment','bank_proof'];
  missing_count integer := 0;
  partner_signed boolean := false;
  owner_signed boolean := false;
begin
  if lower(coalesce(new.profile_meta->>'ownerAssistedOnboarding','false'))='true'
     and new.owner_approval='Approved' then
    if coalesce(new.operational_hold,false) then new.active := false; end if;
    return new;
  end if;

  if lower(coalesce(new.type,'')) in ('restaurant','medicine') then
    req := array_append(req,'sector_licence');
  end if;

  select count(*) into missing_count
  from unnest(req) as r(doc_type)
  where not exists (
    select 1 from public.partner_kyc_documents d
    where d.partner_kind='vendor'
      and d.partner_id=new.id
      and d.doc_type=r.doc_type
  );

  partner_signed := lower(coalesce(new.profile_meta->>'agreementPartnerSigned','false'))='true';
  select exists(
    select 1 from public.partner_owner_agreement_signatures s
    where s.partner_kind='vendor' and s.partner_id=new.id and s.signed_at is not null
  ) into owner_signed;

  if new.owner_approval='Approved' and coalesce(old.owner_approval,'') is distinct from 'Approved' then
    if missing_count > 0 then
      raise exception 'vendor_kyc_incomplete';
    end if;
    if not partner_signed then
      raise exception 'vendor_partner_signature_required';
    end if;
    new.active := false;
    if not owner_signed then
      new.agreement_status := 'KYC Approved / Owner Signature Pending';
    end if;
  end if;

  if coalesce(new.active,false) then
    if new.owner_approval <> 'Approved' then
      raise exception 'vendor_owner_approval_required';
    end if;
    if missing_count > 0 then
      raise exception 'vendor_kyc_incomplete';
    end if;
    if not partner_signed then
      raise exception 'vendor_partner_signature_required';
    end if;
    if not owner_signed then
      raise exception 'vendor_owner_signature_required';
    end if;
    new.agreement_status := 'Fully Signed';
  end if;

  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.dbest_guard_vendor_activation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if lower(coalesce(new.profile_meta->>'ownerAssistedOnboarding','false'))='true'
     and new.owner_approval='Approved' then
    if coalesce(new.operational_hold,false) then new.active := false; end if;
    return new;
  end if;

  if new.owner_approval='Approved' and old.owner_approval is distinct from 'Approved' then
    if not public.dbest_vendor_kyc_complete(new.id,new.type) then
      raise exception 'vendor_kyc_incomplete';
    end if;
    if coalesce((new.profile_meta->>'agreementPartnerSigned')::boolean,false) is not true then
      raise exception 'vendor_partner_signature_required';
    end if;
  end if;

  if coalesce(new.active,false) then
    if new.owner_approval<>'Approved' then raise exception 'vendor_owner_approval_required'; end if;
    if lower(coalesce(new.agreement_status,''))<>'fully signed' then raise exception 'vendor_fully_signed_agreement_required'; end if;
    if not public.dbest_vendor_kyc_complete(new.id,new.type) then raise exception 'vendor_kyc_incomplete'; end if;
    if coalesce((new.profile_meta->>'agreementPartnerSigned')::boolean,false) is not true then raise exception 'vendor_partner_signature_required'; end if;
    if not exists(select 1 from public.partner_owner_agreement_signatures s where s.partner_kind='vendor' and s.partner_id=new.id and s.signed_at is not null) then
      raise exception 'vendor_owner_signature_required';
    end if;
  end if;
  return new;
end;
$function$
;
