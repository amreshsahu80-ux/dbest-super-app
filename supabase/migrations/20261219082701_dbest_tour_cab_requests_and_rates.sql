create table public.dbest_tour_vehicle_rates (
 vehicle_key text primary key, label text not null, seats integer not null check(seats>0),
 rate_per_km numeric(10,2) not null check(rate_per_km>0), min_km_day integer not null check(min_km_day>0),
 driver_day numeric(10,2) not null check(driver_day>=0), night_halt numeric(10,2) not null check(night_halt>=0),
 enabled boolean not null default true, updated_at timestamptz not null default now()
);
alter table public.dbest_tour_vehicle_rates enable row level security;
revoke all on public.dbest_tour_vehicle_rates from public, anon, authenticated;
grant all on public.dbest_tour_vehicle_rates to service_role;
create table public.dbest_tour_requests (
 id uuid primary key default gen_random_uuid(), member_id text not null, request_key uuid not null,
 itinerary jsonb not null, vehicle_key text not null, estimate jsonb not null, internal_cost numeric(12,2) not null,
 status text not null default 'pending_supplier_confirmation' check(status in ('pending_supplier_confirmation','confirmed','declined','cancelled')),
 created_at timestamptz not null default now(), unique(member_id,request_key)
);
create index dbest_tour_requests_member_created on public.dbest_tour_requests(member_id,created_at desc);
alter table public.dbest_tour_requests enable row level security;
revoke all on public.dbest_tour_requests from public, anon, authenticated;
grant all on public.dbest_tour_requests to service_role;
insert into public.dbest_tour_vehicle_rates(vehicle_key,label,seats,rate_per_km,min_km_day,driver_day,night_halt) values
 ('sedan','Sedan',4,12,300,400,500),
 ('ertiga','Ertiga',6,16,300,500,600),
 ('innova','Innova',6,17,300,500,600),
 ('crysta','Innova Crysta',6,19,300,500,700),
 ('traveller','Tempo Traveller',12,27,250,600,700),
 ('urbania','Urbania',13,35,250,800,900),
 ('bus_ac','AC Tourist Bus',35,55,250,1000,1200),
 ('bus_non_ac','Non-AC Tourist Bus',40,45,250,900,1000);