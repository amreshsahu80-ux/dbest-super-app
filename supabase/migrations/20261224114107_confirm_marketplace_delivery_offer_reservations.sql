create or replace function public.dbest_confirm_delivery_offer_reservations(p_member text,p_master text,p_keys uuid[])
returns boolean language plpgsql security definer set search_path=public,dbest_checkout_private as $$
declare expected integer; found_count integer; m record;
begin
 select id,payment_method,customer_member_id,order_summary into m from public.marketplace_master_orders_live where id=p_master for update;
 if not found or m.customer_member_id<>p_member or m.payment_method<>'Pay after Delivery' then raise exception 'invalid_delivery_order'; end if;
 select count(distinct k) into expected from unnest(coalesce(p_keys,'{}'::uuid[])) k;
 if expected=0 then return true; end if;
 if coalesce(m.order_summary->'reservationKeys','[]'::jsonb) <> to_jsonb(p_keys) then raise exception 'reservation_keys_mismatch'; end if;
 perform 1 from dbest_checkout_private.offer_orders where member_id=p_member and idempotency_key=any(p_keys) for update;
 select count(*) into found_count from dbest_checkout_private.offer_orders where member_id=p_member and idempotency_key=any(p_keys) and payment_status='unpaid' and (status='confirmed' or (status='reserved' and expires_at>now()));
 if found_count<>expected then raise exception 'reservation_expired'; end if;
 update dbest_checkout_private.offer_orders set status='confirmed' where member_id=p_member and idempotency_key=any(p_keys) and status='reserved' and payment_status='unpaid';
 return true;
end $$;
revoke all on function public.dbest_confirm_delivery_offer_reservations(text,text,uuid[]) from public,anon,authenticated;
grant execute on function public.dbest_confirm_delivery_offer_reservations(text,text,uuid[]) to service_role;