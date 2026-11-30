-- Isolated QA prescription upload constraints and review metadata.
alter table public.marketplace_prescription_reviews_live
  add column if not exists mime_type text,
  add column if not exists declared_size bigint,
  add column if not exists consented_at timestamptz;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'marketplace-prescriptions-private',
  'marketplace-prescriptions-private',
  false,
  10485760,
  array['application/pdf','image/jpeg','image/png']
)
on conflict (id) do update set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
