-- Per-customer saved cart for the isolated AI Saathi QA project only.
create table if not exists public.ai_saathi_member_carts (
  member_id text primary key,
  items jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  constraint ai_saathi_member_carts_items_array check (jsonb_typeof(items) = 'array')
);
alter table public.ai_saathi_member_carts enable row level security;
revoke all on public.ai_saathi_member_carts from anon, authenticated;
grant select, insert, update, delete on public.ai_saathi_member_carts to service_role;
