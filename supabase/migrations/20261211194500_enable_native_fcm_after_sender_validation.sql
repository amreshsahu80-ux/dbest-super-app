-- Explicitly approved production FCM enablement, applied only after confirming
-- the service account project and obtaining a valid Google OAuth access token.
do $$
declare gate_id uuid;
begin
  select id into gate_id from vault.decrypted_secrets where name = 'native_fcm_sending_enabled' limit 1;
  if gate_id is null then
    perform vault.create_secret('true','native_fcm_sending_enabled',
      'Production native FCM delivery gate; enabled after sender validation and owner approval');
  else
    perform vault.update_secret(secret_id := gate_id,new_secret := 'true');
  end if;
end;
$$;

create or replace function public.native_fcm_sending_enabled()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, vault
as $$
  select coalesce((select decrypted_secret = 'true' from vault.decrypted_secrets
    where name = 'native_fcm_sending_enabled' limit 1), false);
$$;
revoke all on function public.native_fcm_sending_enabled() from public, anon, authenticated;
grant execute on function public.native_fcm_sending_enabled() to service_role;
