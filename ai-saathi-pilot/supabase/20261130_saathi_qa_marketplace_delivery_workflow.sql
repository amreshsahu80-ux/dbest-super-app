-- Synthetic workflow-only schema compatibility for isolated AI Saathi QA branch ezvstlorwizartnukwnk.
-- These production-compatible columns and grants are not to be applied to the production project.
alter table public.vaahak_partners_live
 add column if not exists current_lat double precision,
 add column if not exists current_lng double precision,
 add column if not exists current_accuracy_m double precision,
 add column if not exists current_heading double precision,
 add column if not exists current_speed_kmh double precision,
 add column if not exists current_location_updated_at timestamptz;
alter table public.vaahak_jobs_live
 add column if not exists payment_status text,
 add column if not exists payment_method text,
 add column if not exists payment_received_at timestamptz,
 add column if not exists payment_confirmed_by text,
 add column if not exists order_meta jsonb,
 add column if not exists offered_partner_id text,
 add column if not exists offer_expires_at timestamptz,
 add column if not exists offer_attempt integer,
 add column if not exists rejected_partner_ids text[],
 add column if not exists dispatch_distance_km numeric,
 add column if not exists dispatch_last_at timestamptz,
 add column if not exists dispatch_mode text,
 add column if not exists territory_district text,
 add column if not exists territory_state text,
 add column if not exists territory_zone text,
 add column if not exists territory_basis text;
grant insert,update on table public.vaahak_jobs_live to service_role;
