-- Applied only to the isolated AI Saathi QA branch (ezvstlorwizartnukwnk).
-- Required by marketplace-local-catalog-live and marketplace-delivery-rules.
-- Read-only table access for Supabase Edge Functions; this does not apply to production.
GRANT SELECT ON TABLE
  public.marketplace_vendors_live,
  public.marketplace_catalog_live,
  public.marketplace_vendor_promotions_live,
  public.app_settings
TO service_role;
