update public.app_settings
set value=coalesce(value,'{}'::jsonb)||'{"grocery_km":15}'::jsonb
where key='marketplace_service_radius_km';