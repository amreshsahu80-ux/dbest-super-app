ALTER TABLE public.dbest_member_delivery_addresses
  DROP CONSTRAINT dbest_saved_delivery_location_valid,
  ADD CONSTRAINT dbest_saved_delivery_location_valid CHECK (
    (delivery_lat IS NULL AND delivery_lng IS NULL AND delivery_precision IS NULL AND location_verified_at IS NULL)
    OR (delivery_lat IS NOT NULL AND delivery_lng IS NOT NULL
      AND abs(delivery_lat) <= 85 AND abs(delivery_lng) <= 180
      AND NOT (delivery_lat = 0 AND delivery_lng = 0)
      AND delivery_precision IN ('pin','geocoded','address','area')
      AND location_verified_at IS NOT NULL)
  );