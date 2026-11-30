-- Keep marketplace workflow records backend-only in the isolated AI Saathi QA branch.
-- Edge functions use the service role; browser roles receive no direct table access.
begin;
alter table public.marketplace_vendor_settlements_live enable row level security;
alter table public.marketplace_delivery_pins_live enable row level security;
alter table public.marketplace_handover_events enable row level security;
revoke all on table
  public.marketplace_vendor_settlements_live,
  public.marketplace_delivery_pins_live,
  public.marketplace_handover_events
from anon, authenticated;
grant all on table
  public.marketplace_vendor_settlements_live,
  public.marketplace_delivery_pins_live,
  public.marketplace_handover_events
to service_role;
commit;
