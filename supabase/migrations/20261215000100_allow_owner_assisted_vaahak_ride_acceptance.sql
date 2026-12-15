-- Owner-assisted onboarding is explicitly approved by an authenticated Owner.
-- These accounts may accept dispatches without the self-service agreement/KYC upload flow.
-- Normal Vaahak accounts remain subject to all signature and KYC checks.
CREATE OR REPLACE FUNCTION public.dbest_guard_vaahak_job_assignment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  p public.vaahak_partners_live%rowtype;
  v_owner_deployed boolean := false;
BEGIN
  IF NEW.assigned_partner_id IS NOT NULL
     AND (OLD.assigned_partner_id IS DISTINCT FROM NEW.assigned_partner_id
          OR NEW.status IN ('Accepted','Trip Started')) THEN
    SELECT * INTO p
    FROM public.vaahak_partners_live
    WHERE id = NEW.assigned_partner_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'vaahak_partner_not_found';
    END IF;

    IF p.owner_approval <> 'Approved'
       OR NOT COALESCE(p.available, false) THEN
      RAISE EXCEPTION 'vaahak_not_approved_or_available';
    END IF;

    v_owner_deployed := COALESCE(p.owner_assisted_onboarding, false)
                        AND p.owner_approval = 'Approved';

    IF NOT v_owner_deployed THEN
      IF LOWER(COALESCE(p.agreement_status, '')) <> 'fully signed' THEN
        RAISE EXCEPTION 'vaahak_fully_signed_agreement_required';
      END IF;

      IF p.agreement_partner_signed_at IS NULL THEN
        RAISE EXCEPTION 'vaahak_partner_signature_required';
      END IF;

      IF NOT EXISTS (
        SELECT 1
        FROM public.partner_owner_agreement_signatures s
        WHERE s.partner_kind = 'vaahak'
          AND s.partner_id = p.id
          AND s.signed_at IS NOT NULL
      ) THEN
        RAISE EXCEPTION 'vaahak_owner_signature_required';
      END IF;

      IF NOT public.dbest_vaahak_kyc_complete(p.id, p.vehicle) THEN
        RAISE EXCEPTION 'vaahak_kyc_incomplete';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END
$function$;
