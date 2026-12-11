-- Private scheduler credential. It is created inside Vault and is never
-- returned by this migration or exposed to application clients.
do $$
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'native_fcm_scheduler_secret') then
    perform vault.create_secret(encode(gen_random_bytes(32), 'hex'), 'native_fcm_scheduler_secret',
      'Private authentication for the native FCM event queue and worker');
  end if;
end;
$$;

create or replace function public.native_fcm_scheduler_secret()
returns text
language sql
stable
security definer
set search_path = pg_catalog, vault
as $$
  select decrypted_secret from vault.decrypted_secrets
  where name = 'native_fcm_scheduler_secret' limit 1;
$$;
revoke all on function public.native_fcm_scheduler_secret() from public, anon, authenticated;
grant execute on function public.native_fcm_scheduler_secret() to service_role;

create or replace function private.enqueue_native_fcm_event()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private, vault, net
as $$
declare
  event_type text := tg_argv[0];
  record_id text := to_jsonb(new)->>'id';
  scheduler_secret text;
  should_enqueue boolean := true;
begin
  if tg_op = 'UPDATE' then
    if event_type in ('marketplace_customer_status', 'vaahak_ride_status', 'service_customer_job_status') then
      should_enqueue := (to_jsonb(new)->>'status') is distinct from (to_jsonb(old)->>'status');
    elsif event_type = 'marketplace_payment_confirmed' then
      should_enqueue := (to_jsonb(new)->>'payment_status') is distinct from (to_jsonb(old)->>'payment_status')
        and lower(coalesce(to_jsonb(new)->>'payment_status','')) in ('paid','received','verified');
    elsif event_type = 'vaahak_ride_offer' then
      should_enqueue := (to_jsonb(new)->>'status') is distinct from (to_jsonb(old)->>'status')
        or (to_jsonb(new)->>'offered_partner_id') is distinct from (to_jsonb(old)->>'offered_partner_id')
        or (to_jsonb(new)->>'assigned_partner_id') is distinct from (to_jsonb(old)->>'assigned_partner_id');
    elsif event_type = 'service_partner_job_assigned' then
      should_enqueue := (to_jsonb(new)->>'assigned_partner_member_id') is distinct from (to_jsonb(old)->>'assigned_partner_member_id')
        or ((to_jsonb(new)->>'status') is distinct from (to_jsonb(old)->>'status')
          and lower(coalesce(to_jsonb(new)->>'status','')) in ('assigned','accepted','in progress'));
    end if;
  end if;
  if not should_enqueue or record_id is null then return new; end if;

  select decrypted_secret into scheduler_secret from vault.decrypted_secrets
  where name = 'native_fcm_scheduler_secret' limit 1;
  if scheduler_secret is null then return new; end if;

  perform net.http_post(
    url := 'https://ydedmotbacnllkijzmvp.supabase.co/functions/v1/native-fcm-events',
    headers := jsonb_build_object('content-type','application/json',
      'x-dbest-fcm-scheduler-secret',scheduler_secret),
    body := jsonb_build_object('action','enqueue','eventType',event_type,'recordId',record_id),
    timeout_milliseconds := 5000
  );
  return new;
exception when others then
  -- Notification failures must not roll back a legitimate order or job update.
  return new;
end;
$$;
revoke all on function private.enqueue_native_fcm_event() from public, anon, authenticated;

drop trigger if exists trg_native_fcm_marketplace_vendor_new_order on public.marketplace_orders_live;
create trigger trg_native_fcm_marketplace_vendor_new_order after insert on public.marketplace_orders_live
for each row execute function private.enqueue_native_fcm_event('marketplace_vendor_new_order');

drop trigger if exists trg_native_fcm_marketplace_customer_status on public.marketplace_orders_live;
create trigger trg_native_fcm_marketplace_customer_status after update on public.marketplace_orders_live
for each row execute function private.enqueue_native_fcm_event('marketplace_customer_status');

drop trigger if exists trg_native_fcm_marketplace_payment_confirmed on public.marketplace_master_orders_live;
create trigger trg_native_fcm_marketplace_payment_confirmed after update on public.marketplace_master_orders_live
for each row execute function private.enqueue_native_fcm_event('marketplace_payment_confirmed');

drop trigger if exists trg_native_fcm_vaahak_ride_offer on public.vaahak_jobs_live;
create trigger trg_native_fcm_vaahak_ride_offer after insert or update on public.vaahak_jobs_live
for each row execute function private.enqueue_native_fcm_event('vaahak_ride_offer');

drop trigger if exists trg_native_fcm_vaahak_ride_status on public.vaahak_jobs_live;
create trigger trg_native_fcm_vaahak_ride_status after update on public.vaahak_jobs_live
for each row execute function private.enqueue_native_fcm_event('vaahak_ride_status');

drop trigger if exists trg_native_fcm_service_partner_job_assigned on public.hyperlocal_jobs_live;
create trigger trg_native_fcm_service_partner_job_assigned after insert or update on public.hyperlocal_jobs_live
for each row execute function private.enqueue_native_fcm_event('service_partner_job_assigned');

drop trigger if exists trg_native_fcm_service_customer_job_status on public.hyperlocal_jobs_live;
create trigger trg_native_fcm_service_customer_job_status after update on public.hyperlocal_jobs_live
for each row execute function private.enqueue_native_fcm_event('service_customer_job_status');

do $$
declare existing_job bigint;
begin
  select jobid into existing_job from cron.job where jobname = 'native-fcm-events-process-minute';
  if existing_job is not null then perform cron.unschedule(existing_job); end if;
  perform cron.schedule('native-fcm-events-process-minute','* * * * *', $job$
    select net.http_post(
      url := 'https://ydedmotbacnllkijzmvp.supabase.co/functions/v1/native-fcm-events',
      headers := jsonb_build_object('content-type','application/json',
        'x-dbest-fcm-scheduler-secret',(select decrypted_secret from vault.decrypted_secrets where name='native_fcm_scheduler_secret' limit 1)),
      body := '{"action":"process"}'::jsonb,
      timeout_milliseconds := 15000
    );
  $job$);
end;
$$;
