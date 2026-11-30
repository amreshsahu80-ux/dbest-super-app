-- Delivery PIN schema and trigger for the isolated AI Saathi QA branch only.
-- The upstream QA clone lacked these production table/trigger objects, so the
-- synthetic workflow cannot create or verify PINs until this is applied there.
create table if not exists public.marketplace_delivery_pins_live (
  order_id text primary key references public.marketplace_orders_live(id) on delete cascade,
  pickup_pin text not null check (pickup_pin ~ '^\d{4}$'),
  delivery_pin text not null check (delivery_pin ~ '^\d{4}$'),
  pickup_verified_at timestamptz,
  delivery_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (pickup_pin <> delivery_pin)
);

create or replace function public.dbest_marketplace_ensure_delivery_pins()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  p text;
  d text;
begin
  if new.vaahak_job_id is not null then
    p := lpad((floor(random() * 9000) + 1000)::int::text, 4, '0');
    loop
      d := lpad((floor(random() * 9000) + 1000)::int::text, 4, '0');
      exit when d <> p;
    end loop;
    insert into public.marketplace_delivery_pins_live(order_id, pickup_pin, delivery_pin)
    values (new.id, p, d)
    on conflict (order_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_dbest_marketplace_ensure_delivery_pins on public.marketplace_orders_live;
create trigger trg_dbest_marketplace_ensure_delivery_pins
after insert or update of vaahak_job_id on public.marketplace_orders_live
for each row execute function public.dbest_marketplace_ensure_delivery_pins();

grant select, insert, update on public.marketplace_delivery_pins_live to service_role;
