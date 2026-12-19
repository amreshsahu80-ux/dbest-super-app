create table public.dbest_tour_quote_limits (
 bucket text not null, minute timestamptz not null, hits integer not null default 1, primary key(bucket,minute)
);
alter table public.dbest_tour_quote_limits enable row level security;
revoke all on public.dbest_tour_quote_limits from public,anon,authenticated;
grant all on public.dbest_tour_quote_limits to service_role;
create index dbest_tour_quote_limits_minute on public.dbest_tour_quote_limits(minute);
create function public.dbest_tour_allow_estimate(p_client_hash text) returns boolean
language plpgsql security definer set search_path=public as $$
declare m timestamptz := date_trunc('minute',now()); n integer; g integer;
begin
 if p_client_hash !~ '^[0-9a-f]{64}$' then return false; end if;
 delete from public.dbest_tour_quote_limits where minute < m - interval '1 hour';
 insert into public.dbest_tour_quote_limits(bucket,minute,hits) values ('client:'||p_client_hash,m,1)
 on conflict(bucket,minute) do update set hits=dbest_tour_quote_limits.hits+1 returning hits into n;
 if n>20 then return false; end if;
 insert into public.dbest_tour_quote_limits(bucket,minute,hits) values ('global',m,1)
 on conflict(bucket,minute) do update set hits=dbest_tour_quote_limits.hits+1 returning hits into g;
 return g<=240;
end; $$;
revoke all on function public.dbest_tour_allow_estimate(text) from public,anon,authenticated;
grant execute on function public.dbest_tour_allow_estimate(text) to service_role;