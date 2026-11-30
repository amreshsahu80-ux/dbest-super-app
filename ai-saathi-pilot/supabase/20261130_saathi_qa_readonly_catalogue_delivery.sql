-- Applied only to the isolated AI Saathi QA branch (ezvstlorwizartnukwnk).
-- Read access supports preview search, delivery quotes, and authenticated order status.
-- The final grant is only for the explicit synthetic multi-vendor order smoke.
-- This file must never be applied to production.
GRANT SELECT ON TABLE
  public.marketplace_vendors_live,
  public.marketplace_catalog_live,
  public.marketplace_vendor_promotions_live,
  public.app_settings
TO service_role;

GRANT INSERT ON TABLE public.marketplace_orders_live TO service_role;
