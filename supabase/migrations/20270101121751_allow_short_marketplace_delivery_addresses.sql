ALTER TABLE public.dbest_member_delivery_addresses
  DROP CONSTRAINT dbest_member_delivery_addresses_address_text_check,
  ADD CONSTRAINT dbest_member_delivery_addresses_address_text_check
  CHECK (char_length(address_text) BETWEEN 4 AND 220);