select cron.schedule('dbest-marketplace-dispatch-retry','* * * * *',$dispatch$select net.http_post(
 url := 'https://ydedmotbacnllkijzmvp.supabase.co/functions/v1/vaahak-dispatch-live',
 headers := jsonb_build_object('Content-Type','application/json','apikey','sb_publishable_qWqQExdtL5ddWcK_yLCcNA__-ZUBtox'),
 body := jsonb_build_object('action','tick','jobId',j.id),
 timeout_milliseconds := 15000
) from (
 select j.id from public.vaahak_jobs_live j
 where j.kind='delivery' and j.status='Open' and j.assigned_partner_id is null
 and (j.offered_partner_id is null or j.offer_expires_at<=now()
   or not exists(select 1 from public.push_notifications p where p.recipient_type='Vaahak'
     and p.recipient_id=j.offered_partner_id and p.data->>'eventKey'='vaahak-offer:'||j.id||':'||coalesce(j.offer_attempt,0)::text))
 and exists(select 1 from public.marketplace_orders_live o where o.vaahak_job_id=j.id
   and o.vendor_status='Ready for Pickup' and o.cancelled_at is null and o.completed_at is null)
 order by coalesce(j.dispatch_last_at,j.created_at) asc limit 50
) j;
select net.http_post(
 url := 'https://ydedmotbacnllkijzmvp.supabase.co/functions/v1/native-fcm-events',
 headers := jsonb_build_object('Content-Type','application/json','x-dbest-fcm-scheduler-secret',s.decrypted_secret),
 body := jsonb_build_object('action','enqueue','eventType','vaahak_ride_offer','recordId',j.id),
 timeout_milliseconds := 15000
) from public.vaahak_jobs_live j
cross join lateral (select decrypted_secret from vault.decrypted_secrets where name='native_fcm_scheduler_secret' limit 1) s
where j.kind='delivery' and j.status='Open' and j.offered_partner_id is not null and j.offer_expires_at>now()
and exists(select 1 from public.marketplace_orders_live o where o.vaahak_job_id=j.id and o.vendor_status='Ready for Pickup' and o.cancelled_at is null)
and not exists(select 1 from public.native_fcm_outbox n where n.event_key='vaahak_ride_offer:'||j.id||':'||j.offered_partner_id)
limit 50;
$dispatch$);