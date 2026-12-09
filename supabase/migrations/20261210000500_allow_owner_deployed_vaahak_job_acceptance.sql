create or replace function public.dbest_guard_vaahak_job_assignment()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  p public.vaahak_partners_live%rowtype;
  v_owner_deployed boolean := false;
begin
  if new.assigned_partner_id is not null
     and (old.assigned_partner_id is distinct from new.assigned_partner_id
          or new.status in ('Accepted','Trip Started')) then

    select * into p
    from public.vaahak_partners_live
    where id = new.assigned_partner_id;

    if not found then
      raise exception 'vaahak_partner_not_found';
    end if;

    if p.owner_approval <> 'Approved'
       or not coalesce(p.available,false) then
      raise exception 'vaahak_not_approved_or_available';
    end if;

    v_owner_deployed := coalesce(p.owner_assisted_onboarding,false)
                        and p.owner_approval = 'Approved';

    if not v_owner_deployed then
      if lower(coalesce(p.agreement_status,'')) <> 'fully signed' then
        raise exception 'vaahak_fully_signed_agreement_required';
      end if;

      if p.agreement_partner_signed_at is null then
        raise exception 'vaahak_partner_signature_required';
      end if;

      if not exists(
        select 1
        from public.partner_owner_agreement_signatures s
        where s.partner_kind='vaahak'
          and s.partner_id=p.id
          and s.signed_at is not null
      ) then
        raise exception 'vaahak_owner_signature_required';
      end if;
    end if;

    if not public.dbest_vaahak_kyc_complete(p.id,p.vehicle) then
      raise exception 'vaahak_kyc_incomplete';
    end if;

    -- DBest Vaahak Freedom model: no job, no fee.
    -- Daily ride fee accrues only after first completed ride.
  end if;

  return new;
end
$function$;