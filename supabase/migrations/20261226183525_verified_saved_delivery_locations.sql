alter table public.dbest_member_delivery_addresses
 add column if not exists delivery_lat double precision,
 add column if not exists delivery_lng double precision,
 add column if not exists delivery_precision text,
 add column if not exists location_verified_at timestamptz;
alter table public.dbest_member_delivery_addresses
 add constraint dbest_saved_delivery_location_valid check (
  (delivery_lat is null and delivery_lng is null and delivery_precision is null and location_verified_at is null)
  or (delivery_lat is not null and delivery_lng is not null and abs(delivery_lat)<=85 and abs(delivery_lng)<=180
      and not (delivery_lat=0 and delivery_lng=0) and delivery_precision in ('pin','geocoded','address') and location_verified_at is not null)
 );
